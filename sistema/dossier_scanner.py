import re
from datetime import datetime
from pathlib import Path

from database import get_connection

RELATORIOS_ROOT = (
    Path.home() / "OneDrive" / "COORDENAÇÃO ALTAMIRA" / "2 - ENGENHARIA" / "09 - RELATÓRIO MENSAL - ATM"
)
PRONTOS_DIR = RELATORIOS_ROOT / "RELÁTORIOS PRONTOS PARA ENTREGA"

# Map product code -> working folder inside RELATORIOS_ROOT
PRODUCT_FOLDERS = {
    "PRODUTO 01": "Relatório RT 01",
    "PRODUTO 02": "PRODUTO RT 02",
    "PRODUTO 05A": "PRODUTO 5A",
    "PRODUTO 05B": "PRODUTO 5B",
    "PRODUTO 06": "PRODUTO 6",
    "PRODUTO 07": "PRODUTO 7",
    "PRODUTO 08A": "PRODUTO 8A",
    "PRODUTO 08B": "PRODUTO 8B",
    "PRODUTO 09": "PRODUTO 9",
    "PRODUTO 13": "PRODUTO 13",
    "PRODUTO 14A": "PRODUTO 14A",
    "PRODUTO 14C": "PRODUTO 14C",
    "PRODUTO 14D": "PRODUTO 14D",
    "PRODUTO 14E": "PRODUTO 14E",
    "PRODUTO 15C": "PRODUTO 15C",
    "PRODUTO 15E": "PRODUTO 15E",
    "PRODUTO 17B": "PRODUTO 17B",
    "PRODUTO 17C": "PRODUTO 17C",
    "PRODUTO 17D": "PRODUTO 17D",
    "PRODUTO 18A": "PRODUTO 18A",
}

MESES_FULL = {
    1: ("JANEIRO", "JAN"), 2: ("FEVEREIRO", "FEV"), 3: ("MARÇO", "MAR"),
    4: ("ABRIL", "ABR"), 5: ("MAIO", "MAI"), 6: ("JUNHO", "JUN"),
    7: ("JULHO", "JUL"), 8: ("AGOSTO", "AGO"), 9: ("SETEMBRO", "SET"),
    10: ("OUTUBRO", "OUT"), 11: ("NOVEMBRO", "NOV"), 12: ("DEZEMBRO", "DEZ"),
}

# Standard monthly recurring products for measurements without an Excel Boletim yet
DEFAULT_MONTHLY_PRODUCTS = [
    {"codigo": "PRODUTO 01", "descricao": "Coordenação-Geral", "valor_mes_pi": 61445.65, "qtd_mes": 0.9672, "unidade": "Relat.", "tipo": "Mensal"},
    {"codigo": "PRODUTO 02", "descricao": "Acompanhamento Técnico e Controle de Obras", "valor_mes_pi": 94164.98, "qtd_mes": 1.0, "unidade": "Relat.", "tipo": "Mensal"},
    {"codigo": "PRODUTO 05A", "descricao": "Supervisão de Conservação — Rodovias Pavimentadas", "valor_mes_pi": 43899.60, "qtd_mes": 451.92, "unidade": "km", "tipo": "Mensal"},
    {"codigo": "PRODUTO 05B", "descricao": "Supervisão de Conservação — Rodovias Não Pavimentadas", "valor_mes_pi": 13036.06, "qtd_mes": 256.0, "unidade": "km", "tipo": "Mensal"},
    {"codigo": "PRODUTO 06", "descricao": "Supervisão de Sinalização e Segurança (BR-Legal)", "valor_mes_pi": 19918.87, "qtd_mes": 451.92, "unidade": "km", "tipo": "Mensal/Demanda"},
    {"codigo": "PRODUTO 07", "descricao": "Supervisão de Reabilitação de OAE (Pontes)", "valor_mes_pi": 77097.84, "qtd_mes": 1.0, "unidade": "unid.", "tipo": "Por Demanda"},
    {"codigo": "PRODUTO 08A", "descricao": "Levantamento do Índice de Condição da Manutenção — ICM", "valor_mes_pi": 3214.02, "qtd_mes": 873.4, "unidade": "km", "tipo": "Mensal"},
    {"codigo": "PRODUTO 08B", "descricao": "Levantamento do Índice de Condição — ICMNP (Não Pav.)", "valor_mes_pi": 2123.34, "qtd_mes": 256.0, "unidade": "km", "tipo": "Mensal"},
]


def _calc_year_month(med_num: int):
    total_months = (2022 * 12 + 7) + (med_num - 1)
    return total_months // 12, (total_months % 12) + 1


def _norm_code(cod: str) -> str:
    u = cod.strip().upper()
    m = re.match(r"PRODUTO\s*0?(\d+[A-Z]?)", u)
    if not m:
        return u
    num_part = m.group(1)
    # Pad single digit numbers like 5A -> 05A, 6 -> 06, 7 -> 07, 8A -> 08A, 1 -> 01
    m2 = re.match(r"^(\d)([A-Z]?)$", num_part)
    if m2:
        return f"PRODUTO 0{m2.group(1)}{m2.group(2)}"
    return f"PRODUTO {num_part}"


def _file_info(p: Path):
    st = p.stat()
    return {
        "nome": p.name,
        "caminho": str(p),
        "tamanho_mb": round(st.st_size / (1024 * 1024), 2),
        "modificado": datetime.fromtimestamp(st.st_mtime).strftime("%d/%m/%Y %H:%M"),
    }


def _matches_med(fname: str, med_num: int, year: int, month: int) -> bool:
    u = fname.upper()
    if u.startswith("~$"):
        return False
    m_full, m_short = MESES_FULL[month]
    yy = str(year)[-2:]
    # Check measurement number prefix/token (e.g., 47_, 47 -, 47º, 47ª)
    has_num = bool(re.search(rf"(^|[^0-9]){med_num}([ªº°_\s-]|$)", u))
    has_month = (m_full in u) or bool(re.search(rf"[^A-Z]{m_short}[-._\s]?{yy}", u)) or bool(re.search(rf"{m_full}\s*[-_]\s*{year}", u))
    if has_num and has_month:
        return True
    # Product 06 uses "Produto 06 - Junho - 2026.pdf" without measurement number
    if has_month and (str(year) in u or f"-{yy}" in u or f"_{yy}" in u or f" {yy}" in u):
        # Ensure it does NOT belong to a different measurement number
        other_num = re.match(r"^(\d{2})[ªº°_\s-]", u)
        if not other_num or int(other_num.group(1)) == med_num:
            return True
    return False


def scan_dossier(med_num: int = 47):
    year, month = _calc_year_month(med_num)
    m_full, m_short = MESES_FULL[month]
    comp = f"{year:04d}-{month:02d}"

    # 1. Get expected products from DB measurement if it exists, else default recurring list
    conn = get_connection()
    med_row = conn.execute(
        "SELECT * FROM medicoes WHERE numero=? AND oficial=1 LIMIT 1", (med_num,)
    ).fetchone()
    expected = []
    if med_row:
        itens = conn.execute(
            "SELECT * FROM medicao_itens WHERE medicao_id=? ORDER BY linha_boletim ASC",
            (med_row["id"],),
        ).fetchall()
        for it in itens:
            cod = _norm_code(it["codigo"])
            tipo = "Mensal" if cod in ("PRODUTO 01", "PRODUTO 02", "PRODUTO 05A", "PRODUTO 05B", "PRODUTO 08A", "PRODUTO 08B") else "Por Demanda"
            expected.append({
                "codigo": cod,
                "descricao": it["descricao"],
                "valor_mes_pi": it["valor_mes_pi"],
                "qtd_mes": it["qtd_mes"],
                "unidade": it["unidade"],
                "tipo": tipo,
            })
    conn.close()

    if not expected:
        expected = [dict(x) for x in DEFAULT_MONTHLY_PRODUCTS]

    # 2. Check delivery folder in RELÁTORIOS PRONTOS PARA ENTREGA
    pasta_entrega = None
    entrega_files = []
    if PRONTOS_DIR.exists():
        for d in PRONTOS_DIR.iterdir():
            if d.is_dir() and re.match(rf"^{med_num}[ªº°\s]", d.name):
                pasta_entrega = d
                entrega_files = [f for f in d.rglob("*") if f.is_file() and not f.name.startswith("~$")]
                break

    # 3. For each expected product, scan working folder and delivery folder
    items_result = []
    counts = {"entregue": 0, "pronto": 0, "andamento": 0, "falta": 0, "verificar": 0}

    for prod in expected:
        cod = prod["codigo"]
        folder_name = PRODUCT_FOLDERS.get(cod)
        work_dir = (RELATORIOS_ROOT / folder_name) if folder_name else None
        year_dir = (work_dir / f"00_{year}") if (work_dir and (work_dir / f"00_{year}").exists()) else work_dir

        docx_found = []
        pdf_found = []
        entrega_found = []

        if year_dir and year_dir.exists():
            for f in year_dir.rglob("*"):
                if f.is_file() and _matches_med(f.name, med_num, year, month):
                    ext = f.suffix.lower()
                    if ext in (".docx", ".doc"):
                        docx_found.append(_file_info(f))
                    elif ext == ".pdf":
                        pdf_found.append(_file_info(f))

        # Check delivery folder matches by product number token
        cod_short = cod.replace("PRODUTO ", "").lstrip("0")  # e.g. '1', '5A', '8B', '15E'
        cod_pad = cod.replace("PRODUTO ", "")                # e.g. '01', '05A', '15E'
        for ef in entrega_files:
            rel_u = str(ef.relative_to(pasta_entrega)).upper()
            if (f"PRODUTO {cod_pad}" in rel_u or f"PRODUTO {cod_short}" in rel_u or f"PROD.{cod_pad}" in rel_u or f"PROD.{cod_short}" in rel_u):
                entrega_found.append(_file_info(ef))

        # Determine status and next action
        is_special_demand = cod in ("PRODUTO 15E", "PRODUTO 17D", "PRODUTO 15C", "PRODUTO 15D", "PRODUTO 17B", "PRODUTO 17C")
        if entrega_found:
            status = "Pronto na Pasta Final"
            acao = "PDF já organizado na pasta de entrega."
            counts["entregue"] += 1
        elif pdf_found:
            status = "Pronto (Mover p/ Entrega)"
            acao = f"DOCX e PDF prontos em {folder_name}/00_{year}. Criar pasta '{med_num}º MP - {m_short} {str(year)[-2:]}' e copiar o PDF final."
            counts["pronto"] += 1
        elif docx_found:
            status = "Em Andamento (Falta PDF)"
            acao = f"Revisar '{docx_found[0]['nome']}', conferir datas/números e exportar o PDF final."
            counts["andamento"] += 1
        elif is_special_demand:
            status = "Verificar Demanda/Projeto"
            if cod == "PRODUTO 15E":
                acao = "Confirmar com a engenharia qual projeto de Ponto Crítico entra nesta 1 unid. (aba 15-E oculta/zerada na planilha) e anexar PDF."
            elif cod == "PRODUTO 17D":
                acao = "Confirmar PDF do Estudo Geológico/Geotécnico de 39 km (Montante/Jusante erosão km 743,40) e reexibir/atualizar aba Produto 17-D."
            else:
                acao = "Localizar relatório técnico/projeto entregue pela equipe e anexar à pasta da medição."
            counts["verificar"] += 1
        else:
            status = "Falta Fazer"
            base_ref = f"Usar o arquivo da {med_num - 1}ª Medição em '{folder_name}/00_{year}' como modelo base." if folder_name else "Criar relatório do produto."
            acao = f"Elaborar relatório de {m_full.title()}/{year}. {base_ref}"
            counts["falta"] += 1

        # Specific alerts for 47ª
        alerta_planilha = ""
        if med_num == 47:
            if cod == "PRODUTO 06":
                alerta_planilha = "Planilha 47ª: aba Produto 6 soma 713,72 km vs 451,92 km no Boletim."
            elif cod == "PRODUTO 08A":
                alerta_planilha = "Planilha 47ª: célula 'A medir' na aba Produto 8A exibe 10.480,80 km (Boletim usa 873,40 km) e contrato Ethos antigo 517/2018."
            elif cod == "PRODUTO 15E":
                alerta_planilha = "Aba Produto 15-E está oculta e com 'A medir = 0', mas Boletim mede 1 unid. (R$ 35.836,41)."
            elif cod == "PRODUTO 17D":
                alerta_planilha = "Aba Produto 17-D está oculta e com cabeçalho da 46ª; Boletim mede 39 km (R$ 97.649,18)."

        items_result.append({
            "codigo": cod,
            "descricao": prod["descricao"],
            "tipo": prod["tipo"],
            "qtd_mes": prod["qtd_mes"],
            "unidade": prod["unidade"],
            "valor_mes_pi": prod["valor_mes_pi"],
            "pasta_trabalho": str(year_dir) if year_dir else "",
            "status": status,
            "acao": acao,
            "alerta_planilha": alerta_planilha,
            "docx": docx_found,
            "pdf": pdf_found,
            "entrega": entrega_found,
        })

    total = len(items_result)
    concluidos = counts["entregue"] + counts["pronto"]
    pct = round((concluidos / total) * 100, 1) if total else 0.0

    # Sync real status into entregas_relatorios for 47ª if present
    return {
        "medicao_num": med_num,
        "competencia": comp,
        "mes_label": f"{m_short.title()}/{year}",
        "pasta_raiz": str(RELATORIOS_ROOT),
        "pasta_entrega_existe": pasta_entrega is not None,
        "pasta_entrega_caminho": str(pasta_entrega) if pasta_entrega else str(PRONTOS_DIR / f"{med_num}º MP - {m_short} {str(year)[-2:]}"),
        "total_produtos": total,
        "concluidos": concluidos,
        "pct_conclusao": pct,
        "contagem": counts,
        "valor_total_pi": round(sum(i["valor_mes_pi"] for i in items_result), 2),
        "valor_pronto_pi": round(sum(i["valor_mes_pi"] for i in items_result if i["status"] in ("Pronto na Pasta Final", "Pronto (Mover p/ Entrega)")), 2),
        "itens": items_result,
        "sincronizado_em": datetime.now().strftime("%d/%m/%Y %H:%M:%S"),
    }


def sync_entregas_from_onedrive(med_num: int = 47):
    """Updates entregas_relatorios table with live statuses discovered in OneDrive."""
    dossier = scan_dossier(med_num)
    comp = dossier["competencia"]
    status_map = {
        "Pronto na Pasta Final": "Entregue DNIT",
        "Pronto (Mover p/ Entrega)": "Em Revisão",
        "Em Andamento (Falta PDF)": "Em Elaboração",
        "Falta Fazer": "Não Iniciado",
        "Verificar Demanda/Projeto": "Não Iniciado",
    }
    conn = get_connection()
    for it in dossier["itens"]:
        st_db = status_map.get(it["status"], "Em Elaboração")
        obs = it["acao"] + (f" | {it['alerta_planilha']}" if it["alerta_planilha"] else "")
        existing = conn.execute(
            "SELECT id FROM entregas_relatorios WHERE competencia=? AND UPPER(produto_codigo)=?",
            (comp, it["codigo"].upper()),
        ).fetchone()
        # Also try unpadded code like PRODUTO 6 / PRODUTO 5A
        if not existing:
            alt = re.sub(r"PRODUTO 0(\d)", r"PRODUTO \1", it["codigo"].upper())
            existing = conn.execute(
                "SELECT id FROM entregas_relatorios WHERE competencia=? AND UPPER(produto_codigo)=?",
                (comp, alt),
            ).fetchone()
        if existing:
            conn.execute(
                "UPDATE entregas_relatorios SET status=?, observacoes=?, atualizado_em=datetime('now','localtime') WHERE id=?",
                (st_db, obs, existing["id"]),
            )
        else:
            conn.execute(
                """
                INSERT INTO entregas_relatorios (competencia, produto_codigo, titulo, categoria, responsavel, status, observacoes)
                VALUES (?, ?, ?, ?, 'Matheus Nascimento Rosa', ?, ?)
                """,
                (comp, it["codigo"], f"{it['descricao']} ({dossier['mes_label']})", it["tipo"], st_db, obs),
            )
    conn.commit()
    conn.close()
    return dossier
