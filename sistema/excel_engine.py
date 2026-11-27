import json
import re
from datetime import datetime
from pathlib import Path
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

from database import get_connection
from seed_data import parse_boletim_full, calc_competencia_from_num

WORKSPACE_ROOT = Path(__file__).resolve().parent.parent
CONSOLIDADOS_DIR = WORKSPACE_ROOT / "02_CONSOLIDADOS_EXCEL"
AUDITORIAS_DIR = WORKSPACE_ROOT / "03_AUDITORIAS"

EXCEL_ERRORS = {"#REF!", "#VALUE!", "#NAME?", "#DIV/0!", "#N/A", "#NUM!", "#NULL!"}

# Brazilian currency words for rough numeric sanity check of extenso
PALAVRAS_NUM = {
    "zero": 0, "um": 1, "uma": 1, "dois": 2, "duas": 2, "três": 3, "tres": 3,
    "quatro": 4, "cinco": 5, "seis": 6, "sete": 7, "oito": 8, "nove": 9,
    "dez": 10, "onze": 11, "doze": 12, "treze": 13, "catorze": 14, "quatorze": 14,
    "quinze": 15, "dezesseis": 16, "dezessete": 17, "dezoito": 18, "dezenove": 19,
    "vinte": 20, "trinta": 30, "quarenta": 40, "cinquenta": 50, "sessenta": 60,
    "setenta": 70, "oitenta": 80, "noventa": 90,
    "cem": 100, "cento": 100, "duzentos": 200, "duzentas": 200,
    "trezentos": 300, "trezentas": 300, "quatrocentos": 400, "quatrocentas": 400,
    "quinhentos": 500, "quinhentas": 500, "seiscentos": 600, "seiscentas": 600,
    "setecentos": 700, "setecentas": 700, "oitocentos": 800, "oitocentas": 800,
    "novecentos": 900,
}


def parse_extenso_reais(texto: str):
    """Best-effort parser for Portuguese currency extenso to detect mismatches."""
    if not texto or not isinstance(texto, str):
        return None
    clean = texto.lower()
    clean = re.sub(r"[().,;]", " ", clean)
    clean = re.sub(r"\s+", " ", clean).strip()
    parts = re.split(r"\breais?\b", clean)
    if len(parts) < 2:
        return None

    def words_to_int(s):
        tokens = [t for t in s.split() if t not in ("e", "de")]
        total = 0
        current = 0
        for tok in tokens:
            if tok in PALAVRAS_NUM:
                current += PALAVRAS_NUM[tok]
            elif tok == "mil":
                total += (current if current > 0 else 1) * 1000
                current = 0
            elif tok in ("milhão", "milhao", "milhões", "milhoes"):
                total += (current if current > 0 else 1) * 1000000
                current = 0
        return total + current

    reais = words_to_int(parts[0])
    centavos = 0
    if "centavo" in parts[1]:
        c_part = parts[1].split("centavo")[0]
        centavos = words_to_int(c_part)
    return round(reais + centavos / 100.0, 2)


def audit_excel_medicao(xlsx_path: Path, expected_prev_acum=None):
    """Runs 10 enterprise-grade compliance checks on a DNIT measurement workbook."""
    xlsx_path = Path(xlsx_path)
    if not xlsx_path.exists():
        raise FileNotFoundError(f"Arquivo não encontrado: {xlsx_path}")

    wb = openpyxl.load_workbook(xlsx_path, data_only=True)
    checks = []

    def add_check(codigo, titulo, severidade, detalhes, acao=""):
        checks.append({
            "codigo": codigo,
            "titulo": titulo,
            "severidade": severidade,  # 'CRITICO', 'ALERTA', 'OK'
            "detalhes": detalhes,
            "acao": acao,
        })

    # Detect measurement number from filename
    m_fn = re.match(r"^(\d+)[ªa°]", xlsx_path.name)
    num_arquivo = int(m_fn.group(1)) if m_fn else None

    # 1. Check measurement number consistency across CAPA, RESUMO, Boletim nº 01
    med_nums_found = {}
    periodos_found = {}
    for sn in ["CAPA", "RESUMO", "Boletim nº 01"]:
        if sn in wb.sheetnames:
            ws = wb[sn]
            for r in range(1, min(ws.max_row + 1, 40)):
                for c in range(1, min(ws.max_column + 1, 18)):
                    v = ws.cell(r, c).value
                    if isinstance(v, str):
                        u = v.upper()
                        m_med = re.search(r"(\d+)[ªA°]\s*MEDI[ÇC][ÃA]O", u)
                        if m_med and sn not in med_nums_found:
                            med_nums_found[sn] = int(m_med.group(1))
                        if ("PERÍODO" in u or "PERIODO" in u) and "CONTRATO" not in u and sn not in periodos_found:
                            periodos_found[sn] = v.strip()

    if num_arquivo is not None:
        mismatches = [f"{k}: {v}ª" for k, v in med_nums_found.items() if v != num_arquivo]
        if mismatches:
            add_check(
                "AUD-01",
                "Número da Medição (Arquivo × Abas Internas)",
                "CRITICO",
                f"Nome do arquivo indica {num_arquivo}ª Medição, mas internamente consta: {', '.join(mismatches)}.",
                f"Atualizar o número da medição para '{num_arquivo}ª MEDIÇÃO PARCIAL' na CAPA, RESUMO, Boletim nº 01 e abas de Produto.",
            )
        else:
            add_check(
                "AUD-01",
                "Número da Medição (Arquivo × Abas Internas)",
                "OK",
                f"Todas as abas principais conferem com a {num_arquivo}ª Medição.",
            )
    else:
        add_check(
            "AUD-01",
            "Número da Medição (Arquivo × Abas Internas)",
            "ALERTA",
            f"Não foi possível extrair o nº da medição pelo nome do arquivo. Encontrado internamente: {med_nums_found}.",
            "Padronizar nome do arquivo iniciando com 'XXª Medição_MES_ANO...'",
        )

    # 2. Check Period consistency with measurement number (if known)
    if num_arquivo:
        comp_exp, mes_exp = calc_competencia_from_num(num_arquivo)
        yr_exp, mo_exp = comp_exp.split("-")
        period_issues = []
        for sn, ptxt in periodos_found.items():
            if f"/{mo_exp}/{yr_exp}" not in ptxt:
                period_issues.append(f"{sn} ('{ptxt}')")
        if period_issues:
            add_check(
                "AUD-02",
                "Período de Referência da Medição",
                "CRITICO",
                f"Para a {num_arquivo}ª Medição esperava-se competência {mes_exp} ({mo_exp}/{yr_exp}), mas encontrou: {'; '.join(period_issues)}.",
                f"Corrigir o período de medição em todas as abas visíveis para {mes_exp}.",
            )
        else:
            add_check(
                "AUD-02",
                "Período de Referência da Medição",
                "OK",
                f"Período consistente com {mes_exp} em todas as abas principais.",
            )

    # 3. Scan visible sheets for Excel formula errors (#REF!, #VALUE!, etc.)
    err_cells = []
    for ws in wb.worksheets:
        if ws.sheet_state != "visible":
            continue
        for r in range(1, min(ws.max_row + 1, 200)):
            for c in range(1, min(ws.max_column + 1, 30)):
                v = ws.cell(r, c).value
                if isinstance(v, str) and v.strip().upper() in EXCEL_ERRORS:
                    err_cells.append(f"{ws.title}!{get_column_letter(c)}{r} ({v.strip()})")
    if err_cells:
        add_check(
            "AUD-03",
            "Erros de Fórmula nas Abas Visíveis",
            "CRITICO",
            f"Foram encontrados {len(err_cells)} erro(s) de fórmula: {', '.join(err_cells[:10])}.",
            "Corrigir referências quebradas (#REF!, #VALUE!, etc.) antes de gerar o PDF para assinatura.",
        )
    else:
        add_check(
            "AUD-03",
            "Erros de Fórmula nas Abas Visíveis",
            "OK",
            "Nenhum erro de fórmula (#REF!, #VALUE!, #DIV/0!, #N/A) nas abas visíveis.",
        )

    # 4. Scan visible sheets for legacy/other contract leftovers
    leftovers = []
    for ws in wb.worksheets:
        if ws.sheet_state != "visible":
            continue
        for r in range(1, min(ws.max_row + 1, 45)):
            for c in range(1, min(ws.max_column + 1, 20)):
                v = ws.cell(r, c).value
                if isinstance(v, str):
                    u = v.upper()
                    if "MAIA MELO" in u or "203/2019" in u or "517/2018" in u:
                        leftovers.append(f"{ws.title}!{get_column_letter(c)}{r}: '{v.strip()[:50]}'")
    if leftovers:
        add_check(
            "AUD-04",
            "Resíduos de Outros Contratos / Modelos Antigos",
            "ALERTA",
            f"Encontradas {len(leftovers)} referência(s) a contratos antigos: {'; '.join(leftovers[:8])}.",
            "Limpar células com 'MAIA MELO', '203/2019' ou contratos de obra antigos (ex: 517/2018 → 558/2025).",
        )
    else:
        add_check(
            "AUD-04",
            "Resíduos de Outros Contratos / Modelos Antigos",
            "OK",
            "Nenhuma menção indevida a contratos ou empresas antigas nas abas visíveis.",
        )

    # Deep Boletim checks
    b_name = next((s for s in wb.sheetnames if "boletim" in s.lower()), None)
    val_mes_total = 0.0
    val_ant_total = 0.0
    val_acum_total = 0.0
    extenso_txt = ""
    boletim_items = {}
    neg_saldos = []
    math_issues = []
    sum_mes_lines = 0.0

    if b_name:
        ws = wb[b_name]
        for r in range(13, ws.max_row + 1):
            col_a = str(ws.cell(r, 1).value or "").strip().upper()
            col_b = str(ws.cell(r, 2).value or "").strip()
            u_b = col_b.upper()

            if "TOTAL GERAL" in col_a or "TOTAL GERAL" in u_b:
                val_ant_total = float(ws.cell(r, 10).value or 0)
                val_mes_total = float(ws.cell(r, 12).value or 0)
                val_acum_total = float(ws.cell(r, 14).value or 0)
            elif "VALOR DESTA MEDIÇÃO" in col_a:
                for c in range(2, 15):
                    vv = ws.cell(r, c).value
                    if isinstance(vv, str) and "(" in vv:
                        extenso_txt = vv.strip()
                        break
            elif u_b.startswith("PRODUTO") or u_b.startswith("ESTORNO"):
                q_c = ws.cell(r, 5).value or 0
                q_ant = ws.cell(r, 9).value or 0
                v_ant = ws.cell(r, 10).value or 0
                q_mes = ws.cell(r, 11).value or 0
                v_mes = ws.cell(r, 12).value or 0
                q_ac = ws.cell(r, 13).value or 0
                v_ac = ws.cell(r, 14).value or 0
                s_q = ws.cell(r, 15).value or 0

                if isinstance(v_mes, (int, float)):
                    sum_mes_lines += float(v_mes)
                    if abs(float(v_mes)) > 0.001:
                        m_cod = re.match(r"PRODUTO\s*([0-9]+[A-Z]?)", u_b)
                        cod = m_cod.group(1) if m_cod else col_b[:15]
                        boletim_items[cod] = boletim_items.get(cod, 0.0) + float(q_mes or 0)

                if isinstance(q_ant, (int, float)) and isinstance(q_mes, (int, float)) and isinstance(q_ac, (int, float)):
                    if abs((q_ant + q_mes) - q_ac) > 0.05:
                        math_issues.append(f"L{r} ({col_b[:25]}): Ant({q_ant})+Mês({q_mes})≠Acum({q_ac})")
                if isinstance(s_q, (int, float)) and s_q < -0.01 and not u_b.startswith("ESTORNO"):
                    neg_saldos.append(f"L{r} ({col_b[:30]}): Saldo={s_q:.2f}")

        # 5. Extenso vs Valor Numérico
        parsed_ext = parse_extenso_reais(extenso_txt)
        if extenso_txt:
            if parsed_ext is not None and abs(parsed_ext - round(val_mes_total, 2)) > 0.05:
                add_check(
                    "AUD-05",
                    "Valor por Extenso × Valor da Medição",
                    "CRITICO",
                    f"Boletim calcula R$ {val_mes_total:,.2f}, mas o texto por extenso indica R$ {parsed_ext:,.2f}: \"{extenso_txt}\".",
                    "Atualizar o valor por extenso na linha 'VALOR DESTA MEDIÇÃO' do Boletim nº 01.",
                )
            elif parsed_ext is None:
                add_check(
                    "AUD-05",
                    "Valor por Extenso × Valor da Medição",
                    "ALERTA",
                    f"Texto encontrado: \"{extenso_txt}\" (conferir manualmente com R$ {val_mes_total:,.2f}).",
                    "Validar o texto por extenso manualmente.",
                )
            else:
                add_check(
                    "AUD-05",
                    "Valor por Extenso × Valor da Medição",
                    "OK",
                    f"Valor por extenso confere com R$ {val_mes_total:,.2f}.",
                )
        else:
            add_check(
                "AUD-05",
                "Valor por Extenso × Valor da Medição",
                "ALERTA",
                "Não foi localizado o campo de valor por extenso no Boletim nº 01.",
                "Verificar se a linha de extenso existe antes da assinatura.",
            )

        # 6. Somatório das linhas vs TOTAL GERAL
        if abs(sum_mes_lines - val_mes_total) > 0.10:
            add_check(
                "AUD-06",
                "Conferência do Somatório (Linhas × Total Geral)",
                "CRITICO",
                f"Soma das linhas de produtos (R$ {sum_mes_lines:,.2f}) difere do TOTAL GERAL (R$ {val_mes_total:,.2f}).",
                "Verificar intervalo da fórmula =SUM(L13:L148) no Boletim nº 01.",
            )
        else:
            add_check(
                "AUD-06",
                "Conferência do Somatório (Linhas × Total Geral)",
                "OK",
                f"Somatório das linhas confere exatamente com o TOTAL GERAL (R$ {val_mes_total:,.2f}).",
            )

        # 7. Continuidade com medição anterior aprovada
        if expected_prev_acum is not None:
            diff_ant = abs(val_ant_total - expected_prev_acum)
            if diff_ant > 0.50:
                add_check(
                    "AUD-07",
                    "Continuidade do Acumulado Anterior",
                    "CRITICO",
                    f"Executado Anterior no Boletim (R$ {val_ant_total:,.2f}) difere do Acumulado da medição anterior (R$ {expected_prev_acum:,.2f}) em R$ {diff_ant:,.2f}.",
                    "Conferir transporte dos valores acumulados da medição anterior.",
                )
            else:
                add_check(
                    "AUD-07",
                    "Continuidade do Acumulado Anterior",
                    "OK",
                    f"Transporte do acumulado anterior íntegro (R$ {val_ant_total:,.2f}).",
                )

        # 8. Saldo negativo
        if neg_saldos:
            add_check(
                "AUD-08",
                "Verificação de Estouro de Saldo Contratual",
                "CRITICO",
                f"Produtos com saldo negativo: {'; '.join(neg_saldos[:6])}.",
                "Não é permitido medir acima da quantidade contratada sem aditivo prévio.",
            )
        else:
            add_check(
                "AUD-08",
                "Verificação de Estouro de Saldo Contratual",
                "OK",
                "Nenhum produto apresentou estouro (saldo negativo) neste boletim.",
            )

        # 9. Consistência aritmética linha a linha
        if math_issues:
            add_check(
                "AUD-09",
                "Integridade Matemática (Anterior + Mês = Acumulado)",
                "ALERTA",
                f"{len(math_issues)} divergência(s) encontrada(s): {'; '.join(math_issues[:5])}.",
                "Revisar fórmulas das colunas I, K e M nas linhas apontadas.",
            )
        else:
            add_check(
                "AUD-09",
                "Integridade Matemática (Anterior + Mês = Acumulado)",
                "OK",
                "Todas as linhas respeitam Anterior + Mês = Acumulado.",
            )

        # 10. Cruzamento Memórias de Cálculo (abas Produto XX) vs Boletim nº 01
        sheet_map = {
            "01": "Produto 01", "02": "Produto 02", "5A": "Produto 5A",
            "5B": "Produto 5B", "6": "Produto 6", "7": "Produto 7",
            "8A": "Produto 8A", "8B": "Produto 8B",
        }
        mem_diffs = []
        for cod, sname in sheet_map.items():
            if sname in wb.sheetnames and wb[sname].sheet_state == "visible":
                ws_m = wb[sname]
                a_medir_val = None
                for r in range(1, min(ws_m.max_row + 1, 50)):
                    for c in range(1, min(ws_m.max_column + 1, 14)):
                        vv = ws_m.cell(r, c).value
                        if isinstance(vv, str) and "A MEDIR NESTA MEDI" in vv.upper():
                            nxt = ws_m.cell(r, c + 1).value
                            if isinstance(nxt, (int, float)):
                                a_medir_val = float(nxt)
                bol_key = cod if cod in boletim_items else (f"0{cod}" if f"0{cod}" in boletim_items else cod.lstrip("0"))
                bol_q = boletim_items.get(bol_key, 0.0)
                if a_medir_val is not None and abs(a_medir_val - bol_q) > 0.05:
                    mem_diffs.append(f"{sname}: Memória={a_medir_val:,.2f} vs Boletim={bol_q:,.2f}")

        if mem_diffs:
            add_check(
                "AUD-10",
                "Cruzamento Memórias de Cálculo × Boletim nº 01",
                "CRITICO",
                f"Divergência entre abas de Produto e Boletim: {'; '.join(mem_diffs)}.",
                "Ajustar a memória de cálculo ou o Boletim nº 01 para que os quantitativos sejam idênticos.",
            )
        else:
            add_check(
                "AUD-10",
                "Cruzamento Memórias de Cálculo × Boletim nº 01",
                "OK",
                "Quantitativos das memórias de cálculo visíveis batem com o Boletim nº 01.",
            )

    wb.close()

    criticos = sum(1 for c in checks if c["severidade"] == "CRITICO")
    alertas = sum(1 for c in checks if c["severidade"] == "ALERTA")
    oks = sum(1 for c in checks if c["severidade"] == "OK")

    result = {
        "arquivo_nome": xlsx_path.name,
        "arquivo_caminho": str(xlsx_path),
        "medicao_detectada": f"{num_arquivo}ª Medição" if num_arquivo else "Não identificada",
        "valor_mes_pi": round(val_mes_total, 2),
        "valor_anterior_pi": round(val_ant_total, 2),
        "valor_acumulado_pi": round(val_acum_total, 2),
        "total_erros_criticos": criticos,
        "total_alertas": alertas,
        "total_ok": oks,
        "status_geral": "REPROVADA (CORRIGIR ANTES DO ENVIO)" if criticos > 0 else ("APROVADA COM RESSALVAS" if alertas > 0 else "APROVADA PARA ENVIO"),
        "checks": checks,
        "data_auditoria": datetime.now().strftime("%d/%m/%Y %H:%M:%S"),
    }

    # Save report in 03_AUDITORIAS and DB
    AUDITORIAS_DIR.mkdir(parents=True, exist_ok=True)
    safe_name = re.sub(r"[^a-zA-Z0-9_-]", "_", xlsx_path.stem)[:45]
    report_md = AUDITORIAS_DIR / f"AUDITORIA_{safe_name}_{datetime.now().strftime('%Y%m%d_%H%M')}.md"
    md_lines = [
        f"# Relatório de Auditoria Pré-Envio DNIT — {xlsx_path.name}",
        f"- **Data:** {result['data_auditoria']}",
        f"- **Status Geral:** **{result['status_geral']}**",
        f"- **Resumo:** {criticos} Crítico(s) | {alertas} Alerta(s) | {oks} OK",
        f"- **Valor da Medição (PI):** R$ {val_mes_total:,.2f}",
        "",
        "| Código | Verificação | Status | Detalhes | Ação Recomendada |",
        "| :--- | :--- | :---: | :--- | :--- |",
    ]
    for c in checks:
        md_lines.append(
            f"| {c['codigo']} | {c['titulo']} | **{c['severidade']}** | {c['detalhes']} | {c['acao'] or '-'} |"
        )
    report_md.write_text("\n".join(md_lines), encoding="utf-8")
    result["relatorio_md"] = str(report_md)

    conn = get_connection()
    conn.execute(
        """
        INSERT INTO auditorias (
            arquivo_nome, arquivo_caminho, medicao_detectada,
            total_erros_criticos, total_alertas, total_ok, resultado_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            result["arquivo_nome"], result["arquivo_caminho"], result["medicao_detectada"],
            criticos, alertas, oks, json.dumps(result, ensure_ascii=False),
        ),
    )
    conn.commit()
    conn.close()
    return result


def export_consolidated_excel():
    """Generates an executive multi-sheet Excel master workbook in 02_CONSOLIDADOS_EXCEL/."""
    CONSOLIDADOS_DIR.mkdir(parents=True, exist_ok=True)
    ts = datetime.now().strftime("%Y%m%d_%H%M")
    out_path = CONSOLIDADOS_DIR / f"CONTROLE_MESTRE_CONT_393_2022_ALTAMIRA_{ts}.xlsx"

    conn = get_connection()
    configs = {r["chave"]: r["valor"] for r in conn.execute("SELECT chave, valor FROM configuracoes").fetchall()}
    meds = conn.execute("SELECT * FROM medicoes WHERE oficial=1 ORDER BY numero ASC").fetchall()
    prods = conn.execute("SELECT * FROM catalogo_produtos WHERE ativo=1 ORDER BY linha_boletim ASC").fetchall()
    prat = conn.execute("SELECT * FROM prateleira ORDER BY competencia ASC, id ASC").fetchall()
    emps = conn.execute("SELECT * FROM empenhos ORDER BY id ASC").fetchall()
    csup = conn.execute("SELECT * FROM contratos_supervisionados ORDER BY id ASC").fetchall()
    conn.close()

    wb = openpyxl.Workbook()

    # Executive styles
    NAVY = "0F2942"
    BLUE = "1D4E89"
    LIGHT_BG = "EEF4FA"
    ZEBRA = "F8FAFC"
    RED_BG = "FEE2E2"
    AMBER_BG = "FEF3C7"
    GREEN_BG = "DCFCE7"

    f_title = Font(name="Calibri", size=14, bold=True, color="FFFFFF")
    f_sub = Font(name="Calibri", size=10, italic=True, color="E2E8F0")
    f_head = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
    f_bold = Font(name="Calibri", size=10, bold=True, color="0F172A")
    f_norm = Font(name="Calibri", size=10, color="1E293B")
    fill_navy = PatternFill("solid", fgColor=NAVY)
    fill_blue = PatternFill("solid", fgColor=BLUE)
    fill_light = PatternFill("solid", fgColor=LIGHT_BG)
    fill_zebra = PatternFill("solid", fgColor=ZEBRA)
    thin = Side(style="thin", color="CBD5E1")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)

    def style_header_banner(ws, title, subtitle, max_col):
        ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=max_col)
        ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=max_col)
        c1 = ws.cell(1, 1, title)
        c2 = ws.cell(2, 1, subtitle)
        c1.font, c1.fill = f_title, fill_navy
        c2.font, c2.fill = f_sub, fill_navy
        c1.alignment = Alignment(horizontal="left", vertical="center", indent=1)
        c2.alignment = Alignment(horizontal="left", vertical="center", indent=1)
        ws.row_dimensions[1].height = 28
        ws.row_dimensions[2].height = 20

    def style_table_headers(ws, row_idx, headers):
        ws.row_dimensions[row_idx].height = 24
        for idx, h in enumerate(headers, 1):
            c = ws.cell(row_idx, idx, h)
            c.font = f_head
            c.fill = fill_blue
            c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            c.border = border

    def auto_width(ws, min_w=12, max_w=48):
        for col in ws.columns:
            col_letter = get_column_letter(col[0].column)
            best = min_w
            for cell in col:
                if cell.row <= 2:
                    continue
                val = str(cell.value or "")
                best = max(best, min(len(val) + 3, max_w))
            ws.column_dimensions[col_letter].width = best

    # --- ABA 1: RESUMO EXECUTIVO ---
    ws1 = wb.active
    ws1.title = "Resumo Executivo"
    style_header_banner(
        ws1,
        "SGM-DNIT | CONTROLE EXECUTIVO DE MEDIÇÕES — CONTRATO 393/2022 (LOTE 02)",
        f"DNIT SR-PA / UL Altamira • BR-230/PA • Consórcio Magna/Enecon • Gerado em {datetime.now().strftime('%d/%m/%Y %H:%M')}",
        6,
    )

    aprovadas = [m for m in meds if m["status"] in ("Aprovada", "Zerada")]
    pendentes = [m for m in meds if m["status"] not in ("Aprovada", "Zerada", "Substituida")]
    last_aprov = aprovadas[-1] if aprovadas else None
    global_pi = float(configs.get("valor_global_pi", 28402298.31))
    acum_aprov = last_aprov["valor_acumulado_pi"] if last_aprov else 0.0
    saldo_aprov = round(global_pi - acum_aprov, 2)
    tot_prat_pi = sum(p["valor_pi"] for p in prat if p["status"] != "Medido")
    tot_prat_pir = sum(p["valor_pi_r"] for p in prat if p["status"] != "Medido")
    tot_emp_saldo = sum(e["saldo_disponivel"] for e in emps if e["status"] == "Ativo")

    kpis = [
        ("Contrato / Rodovia", f"{configs.get('contrato_numero')} — {configs.get('rodovia')}", "Vigência", f"{configs.get('inicio_contrato')} a {configs.get('termino_contrato')}"),
        ("Contratada", configs.get("contratada"), "Responsável Relatórios", configs.get("responsavel_relatorios")),
        ("Valor Global Atual (PI)", global_pi, "Última Medição Aprovada", f"{last_aprov['numero']}ª ({last_aprov['mes_label']})" if last_aprov else "-"),
        ("Acumulado Aprovado (PI)", acum_aprov, "% Executado Oficial", acum_aprov / global_pi if global_pi else 0),
        ("Saldo Contratual Aprovado (PI)", saldo_aprov, "Saldo de Empenho Livre (R$)", tot_emp_saldo),
        ("Passivo / Prateleira (PI)", tot_prat_pi, "Passivo / Prateleira Estimado (PI+R)", tot_prat_pir),
    ]
    ws1.cell(4, 1, "INDICADORES DE GOVERNANÇA DO CONTRATO").font = f_bold
    for idx, (k1, v1, k2, v2) in enumerate(kpis, start=5):
        ws1.row_dimensions[idx].height = 22
        c_k1 = ws1.cell(idx, 1, k1)
        c_v1 = ws1.cell(idx, 2, v1)
        c_k2 = ws1.cell(idx, 4, k2)
        c_v2 = ws1.cell(idx, 5, v2)
        c_k1.font, c_k2.font = f_bold, f_bold
        c_k1.fill, c_k2.fill = fill_light, fill_light
        c_v1.font, c_v2.font = f_norm, f_norm
        for cc in (c_k1, c_v1, c_k2, c_v2):
            cc.border = border
        if isinstance(v1, float):
            c_v1.number_format = 'R$ #,##0.00'
        if isinstance(v2, float):
            c_v2.number_format = '0.00%' if idx == 8 else 'R$ #,##0.00'

    auto_width(ws1, 18, 42)
    ws1.views.sheetView[0].showGridLines = True

    # --- ABA 2: HISTORICO MEDICOES ---
    ws2 = wb.create_sheet("Histórico Medições")
    style_header_banner(ws2, "HISTÓRICO OFICIAL DE MEDIÇÕES (01ª A MAIS RECENTE)", "Apenas versões oficiais / ativas — Contrato 393/2022", 12)
    h2 = ["Nº", "Competência", "Período", "Status", "Global (PI)", "Anterior (PI)", "Mês (PI)", "Acumulado (PI)", "Fator Reaj.", "Mês (PI+R)", "Itens", "Observações"]
    style_table_headers(ws2, 4, h2)
    for i, m in enumerate(meds, start=5):
        vals = [
            f"{m['numero']:02d}ª", m["mes_label"], m["periodo_texto"], m["status"],
            m["valor_global_pi"], m["valor_anterior_pi"], m["valor_mes_pi"],
            m["valor_acumulado_pi"], m["fator_reajuste"], m["valor_mes_pi_r"],
            m["qtd_itens_medidos"], m["observacoes"],
        ]
        for j, v in enumerate(vals, 1):
            c = ws2.cell(i, j, v)
            c.font = f_norm
            c.border = border
            if i % 2 == 0:
                c.fill = fill_zebra
            if j in (5, 6, 7, 8, 10):
                c.number_format = '#,##0.00'
            elif j == 9:
                c.number_format = '0.0000'
            if j == 4:
                if v == "Pendente Empenho":
                    c.fill = PatternFill("solid", fgColor=RED_BG)
                elif v == "Zerada":
                    c.fill = PatternFill("solid", fgColor=AMBER_BG)
                elif v == "Aprovada":
                    c.fill = PatternFill("solid", fgColor=GREEN_BG)
    ws2.freeze_panes = "A5"
    auto_width(ws2)

    # --- ABA 3: SALDOS POR PRODUTO ---
    ws3 = wb.create_sheet("Saldos por Produto")
    style_header_banner(ws3, "SALDOS CONTRATUAIS POR PRODUTO E ETAPA", "Base oficial: 46ª Medição Aprovada (Mai/2026) + Projeção 47ª Pendente", 12)
    h3 = ["Bloco", "Código", "Descrição", "Freq.", "Unid.", "Qtde Contr.", "P. Unit (PI)", "Total Contr. (PI)", "Acum. Aprov. (PI)", "Saldo Aprov. (PI)", "Pendente 47ª (PI)", "% Consumido"]
    style_table_headers(ws3, 4, h3)
    for i, p in enumerate(prods, start=5):
        pct = (p["valor_acumulado_aprovado_pi"] / p["valor_contratado_pi"]) if p["valor_contratado_pi"] > 0 else 0
        vals = [
            p["bloco"], p["codigo"], p["descricao"], p["frequencia"], p["unidade"],
            p["qtd_contratada"], p["preco_unitario"], p["valor_contratado_pi"],
            p["valor_acumulado_aprovado_pi"], p["saldo_valor_aprovado_pi"],
            p["valor_pendente_47_pi"], pct,
        ]
        for j, v in enumerate(vals, 1):
            c = ws3.cell(i, j, v)
            c.font = f_norm
            c.border = border
            if i % 2 == 0:
                c.fill = fill_zebra
            if j in (6, 7):
                c.number_format = '#,##0.00'
            elif j in (8, 9, 10, 11):
                c.number_format = '#,##0.00'
            elif j == 12:
                c.number_format = '0.0%'
    ws3.freeze_panes = "A5"
    auto_width(ws3)

    # --- ABA 4: PRATELEIRA E PASSIVO ---
    ws4 = wb.create_sheet("Prateleira e Passivo")
    style_header_banner(ws4, "PRATELEIRA E PASSIVO AGUARDANDO EMPENHO", "Serviços executados/estimados pendentes de faturamento", 10)
    h4 = ["Competência", "Tipo", "Produto", "Descrição", "Qtde", "Valor PI (R$)", "Fator Reaj.", "Valor PI+R (R$)", "Status", "Observações"]
    style_table_headers(ws4, 4, h4)
    for i, p in enumerate(prat, start=5):
        vals = [p["competencia"], p["tipo"], p["produto_codigo"], p["descricao"], p["quantidade"], p["valor_pi"], p["fator_reajuste"], p["valor_pi_r"], p["status"], p["observacoes"]]
        for j, v in enumerate(vals, 1):
            c = ws4.cell(i, j, v)
            c.font = f_norm
            c.border = border
            if j in (6, 8):
                c.number_format = '#,##0.00'
    ws4.freeze_panes = "A5"
    auto_width(ws4)

    # --- ABA 5: EMPENHOS ---
    ws5 = wb.create_sheet("Empenhos")
    style_header_banner(ws5, "CONTROLE DE EMPENHOS ORÇAMENTÁRIOS", "Acompanhamento de Notas de Empenho (NE) — Contrato 393/2022", 8)
    h5 = ["Nota de Empenho", "Data", "Exercício", "Fonte", "Empenhado (R$)", "Utilizado (R$)", "Saldo (R$)", "Status"]
    style_table_headers(ws5, 4, h5)
    for i, e in enumerate(emps, start=5):
        vals = [e["numero_ne"], e["data_emissao"], e["exercicio"], e["fonte"], e["valor_empenhado"], e["valor_utilizado"], e["saldo_disponivel"], e["status"]]
        for j, v in enumerate(vals, 1):
            c = ws5.cell(i, j, v)
            c.font = f_norm
            c.border = border
            if j in (5, 6, 7):
                c.number_format = '#,##0.00'
    auto_width(ws5)

    # --- ABA 6: CONTRATOS SUPERVISIONADOS ---
    ws6 = wb.create_sheet("Contratos Supervisionados")
    style_header_banner(ws6, "CARTEIRA DE CONTRATOS DE OBRA SUPERVISIONADOS (BR-230/PA)", "Contratos que alimentam as memórias de cálculo da Supervisora", 8)
    h6 = ["Contrato", "Construtora", "Serviço", "Segmento", "Extensão (km)", "Produtos", "Última Medição", "Status"]
    style_table_headers(ws6, 4, h6)
    for i, cs in enumerate(csup, start=5):
        vals = [cs["numero_contrato"], cs["construtora"], cs["tipo_servico"], cs["segmento"], cs["extensao_km"], cs["produtos_vinculados"], cs["ultima_medicao_obra"], cs["status"]]
        for j, v in enumerate(vals, 1):
            c = ws6.cell(i, j, v)
            c.font = f_norm
            c.border = border
            if j == 5:
                c.number_format = '#,##0.00'
    auto_width(ws6)

    wb.save(out_path)
    return str(out_path)
