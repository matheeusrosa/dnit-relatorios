import json
import re
from datetime import datetime
from pathlib import Path
import openpyxl

from database import get_connection, init_db, DB_PATH

ONEDRIVE_DIR = (
    Path.home() / "OneDrive" / "COORDENAÇÃO ALTAMIRA" / "3 - MEDIÇÕES SUPERVISORA" / "02 MEDIÇÕES_EXCEL"
)
WORKSPACE_DIR = Path(__file__).resolve().parent.parent

MESES_PT = [
    "", "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
    "Jul", "Ago", "Set", "Out", "Nov", "Dez"
]

# Official version overrides for measurement numbers that have duplicate files
SUPERSEDED_FILES = {
    "11ª Medição_JUNHO_2023__CONT_393_MAGNAENECON_04_07_2023 .xlsx",
    "17ª Medição_DEZEMBRO_2023__CONT_393_MAGNAENECON_28_12_2023.xlsx",
    "28ª Medição_NOVEMBRO_2024__CONT_393_MAGNAENECON_19_112_2024.xlsx",
    "38ª Medição_SET_2025__CONT_393_MAGNAENECON_15_11_2025.xlsx",
}


def safe_float(v, default=0.0):
    if isinstance(v, (int, float)):
        return float(v)
    return default


def calc_competencia_from_num(num: int):
    # 01ª Medição = Ago/2022 (2022-08)
    total_months = (2022 * 12 + 7) + (num - 1)  # 0-based month: Aug = 7
    year = total_months // 12
    month = (total_months % 12) + 1
    return f"{year:04d}-{month:02d}", f"{MESES_PT[month]}/{year}"


def classify_bloco(desc: str, row_idx: int) -> str:
    u = desc.upper()
    if "ESTORNO" in u:
        return "Estorno"
    if "2ª ADEQUAÇÃO" in u or "2ª ADEQUACAO" in u or row_idx >= 104:
        return "2ª Adequação"
    if "4ª E 5ª ETAPA" in u or (59 <= row_idx <= 103):
        return "4ª e 5ª Etapas"
    return "Etapa Inicial"


def extract_codigo(desc: str) -> str:
    u = desc.strip().upper()
    if u.startswith("ESTORNO"):
        return "ESTORNO"
    m = re.match(r"PRODUTO\s*([0-9]+[A-Z]?)", u)
    if m:
        return f"PRODUTO {m.group(1)}"
    return desc[:24].strip()


def clean_descricao(desc: str) -> str:
    text = re.sub(r"\s+", " ", str(desc)).strip()
    return text


def parse_boletim_full(xlsx_path: Path):
    wb = openpyxl.load_workbook(xlsx_path, data_only=True, read_only=True)
    b_name = next((s for s in wb.sheetnames if "boletim" in s.lower()), None)
    if not b_name:
        wb.close()
        return None
    ws = wb[b_name]

    periodo = ""
    total_row = {}
    pi_reaj = None
    reaj = None
    items_measured = []
    all_rows = []

    for r_idx, row in enumerate(ws.iter_rows(values_only=True), start=1):
        if r_idx <= 12:
            for val in row:
                if isinstance(val, str):
                    u = val.upper()
                    if ("PERÍODO" in u or "PERIODO" in u) and "CONTRATO" not in u and not periodo:
                        periodo = val.strip()

        if len(row) >= 12:
            col_a = str(row[0]).strip() if row[0] is not None else ""
            col_b = str(row[1]).strip() if row[1] is not None else ""
            u_a = col_a.upper()
            u_b = col_b.upper()

            if "TOTAL GERAL" in u_a or "TOTAL GERAL" in u_b:
                total_row = {
                    "contratado_pi": safe_float(row[7]) if len(row) > 7 else 0.0,
                    "anterior_pi": safe_float(row[9]) if len(row) > 9 else 0.0,
                    "mes_pi": safe_float(row[11]) if len(row) > 11 else 0.0,
                    "acumulado_pi": safe_float(row[13]) if len(row) > 13 else 0.0,
                    "saldo_pi": safe_float(row[15]) if len(row) > 15 else 0.0,
                }
            elif r_idx >= 13 and (u_b.startswith("PRODUTO") or u_b.startswith("ESTORNO")):
                qtd_contr = safe_float(row[4]) if len(row) > 4 else 0.0
                unid = str(row[5]).strip() if len(row) > 5 and row[5] is not None else (
                    str(row[3]).strip() if len(row) > 3 and row[3] is not None else "unid."
                )
                p_unit = safe_float(row[6]) if len(row) > 6 else 0.0
                val_contr = safe_float(row[7]) if len(row) > 7 else 0.0
                qtd_ant = safe_float(row[8]) if len(row) > 8 else 0.0
                val_ant = safe_float(row[9]) if len(row) > 9 else 0.0
                qtd_mes = safe_float(row[10]) if len(row) > 10 else 0.0
                val_mes = safe_float(row[11]) if len(row) > 11 else 0.0
                qtd_acum = safe_float(row[12]) if len(row) > 12 else 0.0
                val_acum = safe_float(row[13]) if len(row) > 13 else 0.0
                saldo_qtd = safe_float(row[14]) if len(row) > 14 else 0.0
                saldo_val = safe_float(row[15]) if len(row) > 15 else 0.0
                freq = str(row[2]).strip() if len(row) > 2 and row[2] is not None else ""

                item_obj = {
                    "linha": r_idx,
                    "item_num": col_a,
                    "codigo": extract_codigo(col_b),
                    "bloco": classify_bloco(col_b, r_idx),
                    "descricao": clean_descricao(col_b),
                    "frequencia": freq,
                    "unidade": unid,
                    "qtd_contratada": qtd_contr,
                    "preco_unitario": p_unit,
                    "valor_contratado_pi": val_contr,
                    "qtd_anterior": qtd_ant,
                    "valor_anterior_pi": val_ant,
                    "qtd_mes": qtd_mes,
                    "valor_mes_pi": val_mes,
                    "qtd_acumulada": qtd_acum,
                    "valor_acumulado_pi": val_acum,
                    "saldo_qtd": saldo_qtd,
                    "saldo_valor_pi": saldo_val,
                }
                all_rows.append(item_obj)
                if abs(val_mes) > 0.001 or abs(qtd_mes) > 0.0001:
                    items_measured.append(item_obj)

        if r_idx > 40:
            for i, val in enumerate(row):
                if isinstance(val, str) and "PI + REAJ" in val.upper():
                    if i + 1 < len(row) and isinstance(row[i + 1], (int, float)) and not pi_reaj:
                        pi_reaj = float(row[i + 1])
                    if i + 3 < len(row) and isinstance(row[i + 3], (int, float)) and not reaj:
                        reaj = float(row[i + 3])

    wb.close()
    return {
        "periodo": periodo,
        "total": total_row,
        "pi_reaj": pi_reaj,
        "reaj": reaj,
        "items_measured": items_measured,
        "all_rows": all_rows,
    }


def seed_all(force_reset=False):
    if force_reset and DB_PATH.exists():
        DB_PATH.unlink()
    init_db()
    conn = get_connection()
    cur = conn.cursor()

    existing = cur.execute("SELECT COUNT(*) FROM medicoes").fetchone()[0]
    if existing > 0 and not force_reset:
        print(f"Database already seeded ({existing} medicoes). Skipping.")
        conn.close()
        return

    # 1. Configuracoes do Contrato
    configs = [
        ("contrato_numero", "393/2022 - Lote 02", "Número do contrato DNIT"),
        ("orgao", "DNIT – Superintendência Regional no Estado do Pará (UL Altamira)", "Órgão contratante"),
        ("contratada", "Consórcio Magna/Enecon", "Empresa / Consórcio supervisor"),
        ("rodovia", "BR-230/PA (Transamazônica)", "Rodovia sob supervisão"),
        ("objeto", "Execução dos Serviços Técnicos Especializados de Supervisão e Apoio à Fiscalização na Execução das Ações de Manutenção e Restauração Rodoviária na Rodovia BR-230/PA, sob a jurisdição da Unidade Local de Altamira.", "Objeto contratual"),
        ("mes_base_proposta", "JUNHO/2022", "Data-base de preços iniciais (PI)"),
        ("inicio_contrato", "16/08/2022", "Data de início da vigência"),
        ("termino_contrato", "14/08/2027", "Vigência com 4ª e 5ª Etapas (+24 meses)"),
        ("valor_global_pi", "28402298.31", "Valor global atual do contrato (PI) após 2ª Adequação"),
        ("fator_reajuste_padrao", "1.225", "Fator de reajustamento padrão (PI → PI+R = +22,50%)"),
        ("ultima_medicao_aprovada", "46", "Última medição oficialmente aprovada (Mai/2026)"),
        ("responsavel_relatorios", "Matheus Nascimento Rosa", "Responsável pela gestão de relatórios e medições"),
        ("pasta_medicoes_excel", str(ONEDRIVE_DIR), "Diretório OneDrive com o histórico de medições Excel"),
        ("situacao_empenho", "SEM EMPENHO DISPONÍVEL – Medições represadas desde Jun/2026 (47ª)", "Alerta de governança financeira"),
    ]
    cur.executemany(
        "INSERT OR REPLACE INTO configuracoes (chave, valor, descricao) VALUES (?, ?, ?)",
        configs,
    )

    # 2. Importar todas as medicoes da pasta OneDrive
    files = sorted([
        p for p in ONEDRIVE_DIR.glob("*.xlsx")
        if re.match(r"^\d+[ªa°]", p.name)
    ])
    print(f"Importing {len(files)} measurement workbooks from OneDrive...")

    rows_46 = None
    rows_47 = None

    for p in files:
        m_num = re.match(r"^(\d+)[ªa°]", p.name)
        num = int(m_num.group(1))
        comp, mes_label = calc_competencia_from_num(num)
        parsed = parse_boletim_full(p)
        if not parsed:
            continue

        tot = parsed["total"]
        val_mes = tot.get("mes_pi", 0.0)
        val_ant = tot.get("anterior_pi", 0.0)
        val_acum = tot.get("acumulado_pi", 0.0)
        val_glob = tot.get("contratado_pi", 0.0)
        val_saldo = tot.get("saldo_pi", 0.0)

        is_superseded = p.name in SUPERSEDED_FILES
        oficial = 0 if is_superseded else 1
        obs = ""

        if is_superseded:
            status = "Substituida"
            obs = "Versão anterior substituída por arquivo revisado/oficial."
        elif num == 47:
            status = "Pendente Empenho"
            obs = "Medição de Jun/2026 elaborada, aguardando liberação de empenho e assinatura do DNIT. Atenção: cabeçalho interno e extenso precisam ser atualizados antes do envio."
        elif abs(val_mes) < 0.01:
            status = "Zerada"
            obs = "Medição formalizada com valor zerado (sem faturamento no mês)."
        else:
            status = "Aprovada"

        # Fix known anomaly in 11ª (06_07_2023) where Anterior already included the month
        if num == 11 and not is_superseded:
            obs = "Versão oficial (R$ 472.001,76). Acumulado real confirmado pela 12ª Medição: R$ 4.342.486,97."
            val_ant = 3870485.22
            val_acum = 4342486.97

        fator = 1.225
        if parsed["pi_reaj"] and val_mes > 0:
            calc_fator = parsed["pi_reaj"] / val_mes
            if 1.0 <= calc_fator <= 1.6:
                fator = round(calc_fator, 5)

        val_pi_r = round(val_mes * fator, 2)
        val_reaj = round(val_pi_r - val_mes, 2)

        cur.execute(
            """
            INSERT INTO medicoes (
                numero, competencia, mes_label, periodo_texto, status, oficial,
                valor_global_pi, valor_anterior_pi, valor_mes_pi, valor_acumulado_pi,
                saldo_pi, fator_reajuste, valor_reajuste, valor_mes_pi_r,
                qtd_itens_medidos, arquivo_origem, observacoes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                num, comp, mes_label, parsed["periodo"], status, oficial,
                round(val_glob, 2), round(val_ant, 2), round(val_mes, 2),
                round(val_acum, 2), round(val_saldo, 2), fator, val_reaj,
                val_pi_r, len(parsed["items_measured"]), str(p), obs,
            ),
        )
        med_id = cur.lastrowid

        for it in parsed["items_measured"]:
            cur.execute(
                """
                INSERT INTO medicao_itens (
                    medicao_id, linha_boletim, codigo, bloco, descricao,
                    unidade, preco_unitario, qtd_mes, valor_mes_pi
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    med_id, it["linha"], it["codigo"], it["bloco"],
                    it["descricao"], it["unidade"], it["preco_unitario"],
                    round(it["qtd_mes"], 4), round(it["valor_mes_pi"], 2),
                ),
            )

        if num == 46 and oficial == 1:
            rows_46 = parsed["all_rows"]
        if num == 47 and oficial == 1:
            rows_47 = parsed["all_rows"]

    # 3. Catalogo de Produtos (base 46ª Aprovada + pendencia 47ª)
    if rows_46:
        map_47 = {r["linha"]: r for r in (rows_47 or [])}
        for r in rows_46:
            # Skip group headers with 0 contract value AND 0 unit price AND 0 accumulated
            if r["valor_contratado_pi"] == 0 and r["valor_acumulado_pi"] == 0 and r["preco_unitario"] == 0:
                continue
            r47 = map_47.get(r["linha"])
            qtd_p47 = r47["qtd_mes"] if r47 else 0.0
            val_p47 = r47["valor_mes_pi"] if r47 else 0.0

            freq = r["frequencia"]
            if not freq:
                if r["codigo"] in ("PRODUTO 01", "PRODUTO 02", "PRODUTO 05A", "PRODUTO 05B", "PRODUTO 08A", "PRODUTO 08B"):
                    freq = "Mensal"
                elif r["codigo"] == "ESTORNO":
                    freq = "Ajuste"
                else:
                    freq = "Por Demanda"

            ativo = 1 if (abs(r["valor_contratado_pi"]) > 0.01 or abs(r["valor_acumulado_pi"]) > 0.01) else 0
            cur.execute(
                """
                INSERT INTO catalogo_produtos (
                    linha_boletim, item_num, codigo, bloco, descricao, frequencia,
                    unidade, qtd_contratada, preco_unitario, valor_contratado_pi,
                    qtd_acumulada_aprovada, valor_acumulado_aprovado_pi,
                    qtd_pendente_47, valor_pendente_47_pi,
                    saldo_qtd_aprovado, saldo_valor_aprovado_pi, ativo
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    r["linha"], r["item_num"], r["codigo"], r["bloco"],
                    r["descricao"], freq, r["unidade"],
                    round(r["qtd_contratada"], 4), r["preco_unitario"],
                    round(r["valor_contratado_pi"], 2),
                    round(r["qtd_acumulada"], 4), round(r["valor_acumulado_pi"], 2),
                    round(qtd_p47, 4), round(val_p47, 2),
                    round(r["saldo_qtd"], 4), round(r["saldo_valor_pi"], 2),
                    ativo,
                ),
            )

    # 4. Contratos Supervisionados na BR-230/PA (extraídos das memórias de cálculo da 46ª/47ª)
    contratos_sup = [
        ("310/2022", "Construtora LCM Engenharia", "Conservação Pavimentada", "BR-230/PA", "km 390,70 - km 570,80", 180.10, "05A, 08A", "36ª", "Ativo", "Manutenção/Conservação pavimento"),
        ("264/2022", "Construtora LCM Engenharia", "Conservação Pavimentada", "BR-230/PA", "km 571,20 - km 745,50", 174.30, "05A, 08A", "37ª", "Ativo", "Manutenção/Conservação pavimento"),
        ("558/2025", "Construtora ETHOS Engenharia", "Conservação Pavimentada", "BR-230/PA", "km 308,40 - km 390,70", 82.30, "05A, 08A", "08ª", "Ativo", "Atenção: na aba Produto 8A ainda constava contrato antigo 517/2018"),
        ("731/2022", "Construtora LCM Engenharia", "Conservação Pavimentada / Sinalização", "BR-230/PA", "km 0,00 - km 15,22", 15.22, "05A, 06", "41ª", "Ativo", "Segmento urbano / acesso"),
        ("437/2021", "Construtora LCM Engenharia", "Conservação Não Pavimentada + OAE", "BR-230/PA", "km 750,90 - km 873,90", 123.00, "05B, 07, 08B", "57ª", "Ativo", "Trecho não pavimentado + reabilitação OAE"),
        ("438/2021", "Construtora LCM Engenharia", "Conservação Não Pavimentada + OAE", "BR-230/PA", "km 873,90 - km 1.006,90", 133.00, "05B, 07, 08B", "57ª", "Ativo", "Trecho não pavimentado"),
        ("709/2021", "Construtora SINALISA", "Sinalização e Segurança (BR-Legal)", "BR-230/PA", "km 308,40 - km 1.006,90", 698.50, "06", "54ª", "Ativo", "Programa BR-Legal — verificar extensão medida no Produto 06"),
        ("424/2024", "Construtora PLENNUS Engenharia LTDA", "Reabilitação de OAE (Pontes)", "BR-230/PA", "km 301,10 - km 999,60", 0.0, "07", "23ª", "Ativo", "Obras de Arte Especiais"),
        ("419/2022", "Construtora Via Oeste", "Conservação / Restauração", "BR-230/PA", "BR-230/PA", 0.0, "05A, 08A", "34ª", "Encerrado/Sem medição no mês", "Listado sem km na 46ª/47ª"),
        ("665/2024", "Construtora LCM Engenharia", "Conservação / Restauração", "BR-230/PA", "BR-230/PA", 0.0, "05A, 08A", "20ª", "Encerrado/Sem medição no mês", "Listado sem km na 46ª/47ª"),
    ]
    cur.executemany(
        """
        INSERT INTO contratos_supervisionados (
            numero_contrato, construtora, tipo_servico, rodovia, segmento,
            extensao_km, produtos_vinculados, ultima_medicao_obra, status, observacoes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        contratos_sup,
    )

    # 5. Empenhos (baseado no histórico da planilha 46ª + solicitação em aberto)
    empenhos_seed = [
        ("NE-2026-INICIAL", "2026-01-15", 2026, "DNIT – Orçamento 2026 (Ref. Rodapé 46ª MP)", 3351470.57, 3351470.57, 0.0, "Esgotado", "Empenho utilizado nas medições de Jan a Mai/2026 (42ª a 46ª). Saldo zerado após aprovação da 46ª Medição."),
        ("NE-2026-REFORÇO (PENDENTE)", "2026-11-23", 2026, "Aguardando Liberação Orçamentária DNIT", 0.0, 0.0, 0.0, "Solicitado", "Reforço necessário para destravar 47ª Medição (Jun/2026) e medições represadas de Jul a Nov/2026."),
    ]
    cur.executemany(
        """
        INSERT INTO empenhos (
            numero_ne, data_emissao, exercicio, fonte, valor_empenhado,
            valor_utilizado, saldo_disponivel, status, observacoes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        empenhos_seed,
    )

    # 6. Prateleira & Passivo (47ª já pronta + projeção mensal Jul-Nov/2026)
    # 47ª (Jun/2026) = R$ 448.385,95 PI
    # Base mensal fixa recorrente (Prod 01 + 02 + 05A + 05B + 06 + 08A + 08B) = R$ 237.802,52 PI
    base_mensal_pi = 237802.52
    prateleira_seed = [
        ("2026-06", "Medição Represada", "47ª MEDIÇÃO", "4ª/5ª + 2ª Adeq.", "47ª Medição Parcial (Jun/2026) — 10 produtos fechados em planilha", "Medição", 1, 448385.95, 448385.95, 1.225, round(448385.95 * 1.225, 2), "Crítica", "Incluído em Medição", "BR-230/PA (Lote 02)", "Planilha pronta, pendente de correção de cabeçalho/extenso e liberação de empenho."),
        ("2026-07", "Mensal", "48ª MEDIÇÃO (EST.)", "4ª e 5ª Etapas", "Pacote mensal recorrente Jul/2026 (Produtos 01, 02, 05A, 05B, 06, 08A, 08B)", "Mês", 1, base_mensal_pi, base_mensal_pi, 1.225, round(base_mensal_pi * 1.225, 2), "Alta", "Em Elaboração", "BR-230/PA (Lote 02)", "Estimativa base mensal sem demandas extras — ajustar ao fechar boletim."),
        ("2026-08", "Mensal", "49ª MEDIÇÃO (EST.)", "4ª e 5ª Etapas", "Pacote mensal recorrente Ago/2026 (Produtos 01, 02, 05A, 05B, 06, 08A, 08B)", "Mês", 1, base_mensal_pi, base_mensal_pi, 1.225, round(base_mensal_pi * 1.225, 2), "Alta", "Em Elaboração", "BR-230/PA (Lote 02)", "Estimativa base mensal sem demandas extras — ajustar ao fechar boletim."),
        ("2026-09", "Mensal", "50ª MEDIÇÃO (EST.)", "4ª e 5ª Etapas", "Pacote mensal recorrente Set/2026 (Produtos 01, 02, 05A, 05B, 06, 08A, 08B)", "Mês", 1, base_mensal_pi, base_mensal_pi, 1.225, round(base_mensal_pi * 1.225, 2), "Alta", "Em Elaboração", "BR-230/PA (Lote 02)", "Estimativa base mensal sem demandas extras — ajustar ao fechar boletim."),
        ("2026-10", "Mensal", "51ª MEDIÇÃO (EST.)", "4ª e 5ª Etapas", "Pacote mensal recorrente Out/2026 (Produtos 01, 02, 05A, 05B, 06, 08A, 08B)", "Mês", 1, base_mensal_pi, base_mensal_pi, 1.225, round(base_mensal_pi * 1.225, 2), "Alta", "Em Elaboração", "BR-230/PA (Lote 02)", "Estimativa base mensal sem demandas extras — ajustar ao fechar boletim."),
        ("2026-11", "Mensal", "52ª MEDIÇÃO (EST.)", "4ª e 5ª Etapas", "Pacote mensal recorrente Nov/2026 (Produtos 01, 02, 05A, 05B, 06, 08A, 08B)", "Mês", 1, base_mensal_pi, base_mensal_pi, 1.225, round(base_mensal_pi * 1.225, 2), "Média", "Em Elaboração", "BR-230/PA (Lote 02)", "Mês corrente em execução — atualizar com produtos por demanda entregues."),
    ]
    cur.executemany(
        """
        INSERT INTO prateleira (
            competencia, tipo, produto_codigo, bloco, descricao, unidade,
            quantidade, preco_unitario, valor_pi, fator_reajuste, valor_pi_r,
            prioridade, status, local_km, observacoes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        prateleira_seed,
    )

    # 7. Entregas de Relatorios (checklist mensal para Jun/2026 e Nov/2026)
    entregas_seed = [
        ("2026-06", "PRODUTO 01", "Relatório de Coordenação-Geral (96,72%)", "Mensal", "Matheus Nascimento Rosa", "2026-07-05", "Em Revisão", "", "Conferir cabeçalho e período da 47ª Medição"),
        ("2026-06", "PRODUTO 02", "Relatório de Acompanhamento Técnico e Controle de Obras", "Mensal", "Matheus Nascimento Rosa", "2026-07-05", "Em Revisão", "", "Equipes Anapu, Altamira e Placas"),
        ("2026-06", "PRODUTO 05A", "Relatório de Supervisão de Conservação — Pavimentadas (451,92 km)", "Mensal", "Matheus Nascimento Rosa", "2026-07-05", "Em Revisão", "", "Contratos LCM 310/22, 264/22, 731/22 e Ethos 558/25"),
        ("2026-06", "PRODUTO 05B", "Relatório de Supervisão de Conservação — Não Pavimentadas (256 km)", "Mensal", "Matheus Nascimento Rosa", "2026-07-05", "Em Revisão", "", "Contratos LCM 437/21 e 438/21"),
        ("2026-06", "PRODUTO 06", "Relatório de Supervisão de Sinalização BR-Legal (451,92 km)", "Por Demanda", "Matheus Nascimento Rosa", "2026-07-05", "Em Revisão", "", "ATENÇÃO: Alinhar divergência 713,72 km vs 451,92 km na memória de cálculo"),
        ("2026-06", "PRODUTO 07", "Relatório de Supervisão de Reabilitação de OAE (1 unid.)", "Por Demanda", "Matheus Nascimento Rosa", "2026-07-05", "Em Revisão", "", "Contratos LCM 437/21, 438/21 e Plennus 424/24"),
        ("2026-06", "PRODUTO 08A", "Levantamento de ICM — Rodovias Pavimentadas (873,40 km)", "Mensal", "Matheus Nascimento Rosa", "2026-07-05", "Em Revisão", "", "Corrigir célula 'A medir nesta medição' na aba Produto 8A"),
        ("2026-06", "PRODUTO 08B", "Levantamento de ICMNP — Não Pavimentadas (256 km)", "Mensal", "Matheus Nascimento Rosa", "2026-07-05", "Em Revisão", "", "Contratos LCM 437/21 e 438/21"),
        ("2026-06", "PRODUTO 15E", "Projeto Básico e Executivo — Pontos Críticos / Localizados (1 unid.)", "Por Demanda", "Matheus Nascimento Rosa", "2026-07-05", "Em Revisão", "", "2ª Adequação — 1 unidade medida"),
        ("2026-06", "PRODUTO 17D", "Estudos Geológicos e Geotécnicos (39 km)", "Por Demanda", "Matheus Nascimento Rosa", "2026-07-05", "Em Revisão", "", "Etapa Inicial — verificar memória de cálculo anexa"),
        # Novembro/2026 (mês corrente)
        ("2026-11", "PRODUTO 01", "Relatório de Coordenação-Geral — Nov/2026", "Mensal", "Matheus Nascimento Rosa", "2026-12-05", "Em Elaboração", "", "Em produção — mês corrente"),
        ("2026-11", "PRODUTO 02", "Relatório de Acompanhamento Técnico e Controle de Obras — Nov/2026", "Mensal", "Matheus Nascimento Rosa", "2026-12-05", "Em Elaboração", "", "Em produção — mês corrente"),
        ("2026-11", "PRODUTO 05A", "Supervisão de Conservação Pavimentadas — Nov/2026", "Mensal", "Matheus Nascimento Rosa", "2026-12-05", "Não Iniciado", "", "Aguardando medições das construtoras"),
        ("2026-11", "PRODUTO 05B", "Supervisão de Conservação Não Pavimentadas — Nov/2026", "Mensal", "Matheus Nascimento Rosa", "2026-12-05", "Não Iniciado", "", "Aguardando medições LCM 437/21 e 438/21"),
        ("2026-11", "PRODUTO 08A", "Levantamento ICM (Pavimentadas) — Nov/2026", "Mensal", "Matheus Nascimento Rosa", "2026-12-05", "Em Elaboração", "", "Coleta de campo mensal"),
        ("2026-11", "PRODUTO 08B", "Levantamento ICMNP (Não Pavimentadas) — Nov/2026", "Mensal", "Matheus Nascimento Rosa", "2026-12-05", "Em Elaboração", "", "Coleta de campo mensal"),
    ]
    cur.executemany(
        """
        INSERT INTO entregas_relatorios (
            competencia, produto_codigo, titulo, categoria, responsavel,
            prazo, status, processo_sei, observacoes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        entregas_seed,
    )

    conn.commit()
    total_meds = cur.execute("SELECT COUNT(*) FROM medicoes").fetchone()[0]
    total_of = cur.execute("SELECT COUNT(*) FROM medicoes WHERE oficial=1").fetchone()[0]
    total_cat = cur.execute("SELECT COUNT(*) FROM catalogo_produtos WHERE ativo=1").fetchone()[0]
    total_itens = cur.execute("SELECT COUNT(*) FROM medicao_itens").fetchone()[0]
    conn.close()
    print(f"Seed complete! Medicoes: {total_meds} ({total_of} oficiais), Catalogo ativo: {total_cat}, Itens historicos: {total_itens}")


if __name__ == "__main__":
    seed_all(force_reset=True)
