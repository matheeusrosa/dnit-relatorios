#!/usr/bin/env python3
"""
Motor Automático do Produto RT-08B (ICMNP – Malha Não Pavimentada).

Lê a planilha bruta exportada do ICM Web (ex.: `levantamentos_2026-06_pa_br-230_npav.xlsx`),
divide automaticamente os segmentos por km entre os contratos:
  - Contrato 02 00437/2021 (LCM Construção e Comércio S/A): km 746,60 a km 865,60 (119,00 km)
      CÓDIGO SNV: 230BPA1530 - 230BPA1550
      SNV: FIM DA PAVIMENTAÇÃO - ENTR PA-370 - URUARÁ - PLACAS
  - Contrato 02 00438/2021 (LCM Construção e Comércio S/A): km 865,60 a km 999,60 (134,00 km)
      CÓDIGO SNV: 230BPA1550 - 230BPA1580
      SNV: URUARÁ - PLACAS - PLACAS - ENTR BR-163(A) (RURÓPOLIS)

Para cada contrato e mês:
  1. Calcula com precisão os quilômetros e percentuais (Bom, Regular, Ruim, Péssimo);
  2. Renderiza as 4 figuras/tabelas oficiais em alta resolução:
       - Parte 1 da Planilha ICMNP de Levantamento de Campo
       - Parte 2 da Planilha ICMNP de Levantamento de Campo
       - Diagrama Linear ICMNP colorido por km
       - Painel de Gráficos (Pizza + Comparativo Mês a Mês com tabela histórica) + Quadro Resumo
  3. Gera também a planilha Excel (.xlsx) separada por contrato na pasta `Produto 8B/Gerados_Por_Contrato/`;
  4. Grava os blobs e atualiza o documento `relatorios/08B_YYYY-MM` no banco `rt_local.db` do Elaborador RT.
"""

import datetime
import hashlib
import io
import json
import math
import re
import sqlite3
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as patches
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from PIL import Image, ImageDraw, ImageFont

BASE_DIR = Path(__file__).resolve().parent
DATA_LOCAL_DIR = BASE_DIR / "data_local"
DB_PATH = DATA_LOCAL_DIR / "rt_local.db"
BLOBS_DIR = DATA_LOCAL_DIR / "blobs"
PRODUTO_8B_DIR = BASE_DIR.parent / "Produto 8B"
ONEDRIVE_8B_DIR = Path.home() / "OneDrive" / "COORDENAÇÃO ALTAMIRA" / "2 - ENGENHARIA" / "09 - RELATÓRIO MENSAL - ATM" / "PRODUTO 8B"

MESES_PT = [
    "JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO",
    "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"
]
MESES_ABR = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]

CONTRATOS_8B = {
    "437": {
        "id": "02-00437-2021",
        "numero": "02 00437/2021",
        "curto": "437/2021",
        "empresa": "LCM CONSTRUÇÃO E COMÉRCIO S/A",
        "rodovia": "BR - 230/PA",
        "km_ini": 746.60,
        "km_fim": 865.60,
        "ext_total": 119.00,
        "codigo_snv": "230BPA1530 - 230BPA1550",
        "snv_desc": "FIM DA PAVIMENTAÇÃO - ENTR PA-370 - URUARÁ - PLACAS",
        "cidades": ("URUARÁ", "PLACAS"),
        "onedrive_sub": Path("ICM NÃO PAV") / "4. CC 437 - NP" / "00_2026",
    },
    "438": {
        "id": "02-00438-2021",
        "numero": "02 00438/2021",
        "curto": "02 00438/2021",
        "empresa": "LCM CONSTRUÇÃO E COMÉRCIO S/A",
        "rodovia": "BR - 230/PA",
        "km_ini": 865.60,
        "km_fim": 999.60,
        "ext_total": 134.00,
        "codigo_snv": "230BPA1550 - 230BPA1580",
        "snv_desc": "URUARÁ - PLACAS - PLACAS - ENTR BR-163(A) (RURÓPOLIS)",
        "cidades": ("PLACAS", "RURÓPOLIS"),
        "onedrive_sub": Path("ICM NÃO PAV") / "5. CC 438 - NP" / "00_2026",
    },
}

# Série histórica real extraída dos relatórios anteriores (Jul/25 a Mai/26)
HISTORICO_BASE_8B = {
    "437": {
        "2025-07": {"bom": 3.36, "regular": 0.00, "ruim": 11.76, "pessimo": 84.87},
        "2025-08": {"bom": 3.36, "regular": 0.00, "ruim": 12.94, "pessimo": 83.70},
        "2025-09": {"bom": 3.36, "regular": 0.00, "ruim": 40.67, "pessimo": 55.97},
        "2025-10": {"bom": 3.36, "regular": 0.00, "ruim": 67.23, "pessimo": 29.41},
        "2025-11": {"bom": 3.36, "regular": 0.00, "ruim": 96.64, "pessimo": 0.00},
        "2025-12": {"bom": 3.36, "regular": 0.00, "ruim": 96.64, "pessimo": 0.00},
        "2026-01": {"bom": 3.36, "regular": 0.00, "ruim": 24.03, "pessimo": 72.61},
        "2026-02": {"bom": 3.36, "regular": 0.00, "ruim": 41.18, "pessimo": 55.46},
        "2026-03": {"bom": 0.00, "regular": 0.00, "ruim": 71.43, "pessimo": 28.57},
        "2026-04": {"bom": 3.36, "regular": 0.00, "ruim": 66.72, "pessimo": 29.92},
        "2026-05": {"bom": 16.16, "regular": 82.99, "ruim": 0.85, "pessimo": 0.00},
    },
    "438": {
        "2025-07": {"bom": 19.10, "regular": 0.00, "ruim": 16.42, "pessimo": 64.48},
        "2025-08": {"bom": 19.85, "regular": 0.00, "ruim": 23.88, "pessimo": 56.27},
        "2025-09": {"bom": 19.10, "regular": 0.00, "ruim": 16.42, "pessimo": 64.48},
        "2025-10": {"bom": 23.58, "regular": 0.00, "ruim": 16.42, "pessimo": 60.00},
        "2025-11": {"bom": 16.42, "regular": 0.75, "ruim": 6.27, "pessimo": 76.57},
        "2025-12": {"bom": 22.84, "regular": 0.00, "ruim": 6.27, "pessimo": 70.90},
        "2026-01": {"bom": 22.09, "regular": 0.00, "ruim": 21.19, "pessimo": 56.72},
        "2026-02": {"bom": 22.09, "regular": 0.00, "ruim": 46.57, "pessimo": 31.34},
        "2026-03": {"bom": 22.09, "regular": 0.00, "ruim": 74.93, "pessimo": 2.99},
        "2026-04": {"bom": 22.84, "regular": 0.00, "ruim": 35.82, "pessimo": 41.34},
        "2026-05": {"bom": 38.98, "regular": 59.52, "ruim": 1.50, "pessimo": 0.00},
    },
}

DEFEITOS_GRUPOS = [
    "Panelas",
    "Corrugações",
    "Trilha de Roda",
    "Seção trv. imprópria",
    "Poça d'água",
    "Drenagem",
    "Excesso de Poeira",
]
NIVEIS = ["Bom", "Regular", "Ruim", "Péssimo"]

COR_CONCEITO = {
    "Bom": "#0070C0",
    "Regular": "#FFFF00",
    "Ruim": "#BF8F00",
    "Péssimo": "#FF0000",
    "Vazio": "#BFBFBF",
}


def classificar_icmnp(valor: float) -> str:
    v = float(valor or 0.0)
    if v >= 70.0:
        return "Péssimo"
    if v >= 50.0:
        return "Ruim"
    if v >= 30.0:
        return "Regular"
    return "Bom"


def fmt_br(val: float, casas: int = 2) -> str:
    if val is None or val == "":
        return ""
    s = f"{float(val):,.{casas}f}"
    return s.replace(",", "X").replace(".", ",").replace("X", ".")


def num_relatorio_de_ym(ym: str, mes_base: str = "2022-08") -> int:
    y0, m0 = map(int, mes_base.split("-"))
    y1, m1 = map(int, ym.split("-"))
    return (y1 - y0) * 12 + (m1 - m0) + 1


def rotulo_mes_curto(ym: str) -> str:
    y, m = map(int, ym.split("-"))
    return f"{MESES_ABR[m - 1]} {str(y)[2:]}"


def _get_font(size: int, bold: bool = False):
    candidates = (
        ["arialbd.ttf", "calibrib.ttf", "segoeuib.ttf"]
        if bold
        else ["arial.ttf", "calibri.ttf", "segoeui.ttf"]
    )
    for name in candidates:
        for folder in [Path(r"C:\Windows\Fonts")]:
            p = folder / name
            if p.exists():
                try:
                    return ImageFont.truetype(str(p), size)
                except Exception:
                    pass
    return ImageFont.load_default()


def ler_planilha_icm_web(filepath: Path) -> dict:
    """Lê um arquivo bruto do ICM Web e retorna ym, data_levantamento e lista de linhas."""
    wb = openpyxl.load_workbook(filepath, data_only=True)
    ws = wb[wb.sheetnames[0]]

    # Identificar ym pelo nome do arquivo ou pela coluna Data (col 36)
    m_ym = re.search(r"(20\d{2}-\d{2})", filepath.name)
    ym = m_ym.group(1) if m_ym else None

    raw_rows = []
    first_date_str = ""
    for r in range(4, ws.max_row + 1):
        k_ini = ws.cell(r, 5).value
        k_fim = ws.cell(r, 6).value
        if k_ini is None or k_fim is None:
            continue
        try:
            k_ini_f = float(k_ini)
            k_fim_f = float(k_fim)
        except Exception:
            continue

        ext_val = ws.cell(r, 7).value
        ext_f = float(ext_val) if ext_val is not None else round(k_fim_f - k_ini_f, 2)

        marks = []
        for c in range(8, 36):
            v = ws.cell(r, c).value
            marks.append("X" if v and str(v).strip().upper() == "X" else "")

        dt_val = ws.cell(r, 36).value
        if isinstance(dt_val, (datetime.datetime, datetime.date)):
            dt_str = dt_val.strftime("%d/%m/%Y")
            if not ym:
                ym = dt_val.strftime("%Y-%m")
        else:
            s_dt = str(dt_val or "").strip()
            m_iso = re.match(r"^(\d{4})-(\d{2})-(\d{2})", s_dt)
            if m_iso:
                dt_str = f"{m_iso.group(3)}/{m_iso.group(2)}/{m_iso.group(1)}"
                if not ym:
                    ym = f"{m_iso.group(1)}-{m_iso.group(2)}"
            else:
                dt_str = s_dt[:10]

        if dt_str and not first_date_str:
            first_date_str = dt_str

        lat_val = ws.cell(r, 37).value
        lon_val = ws.cell(r, 38).value
        icm_val = ws.cell(r, 39).value
        obs_val = ws.cell(r, 40).value

        icm_f = float(icm_val or 0.0)
        raw_rows.append({
            "km_ini": k_ini_f,
            "km_fim": k_fim_f,
            "ext": ext_f,
            "marks": marks,  # 28 columns (7 groups x 4 levels)
            "data": dt_str,
            "lat": float(lat_val) if isinstance(lat_val, (int, float)) else (str(lat_val or "").strip()),
            "lon": float(lon_val) if isinstance(lon_val, (int, float)) else (str(lon_val or "").strip()),
            "icmnp": icm_f,
            "conceito": classificar_icmnp(icm_f),
            "obs": str(obs_val or "").strip(),
        })

    raw_rows.sort(key=lambda x: x["km_ini"])
    return {
        "ym": ym or datetime.date.today().strftime("%Y-%m"),
        "data_ref": first_date_str or "",
        "arquivo": filepath.name,
        "rows": raw_rows,
    }


def separar_por_contrato(parsed_icm: dict) -> dict:
    """
    Divide as linhas brutas do ICM Web entre o Contrato 437 (km 746,60 a 865,60)
    e o Contrato 438 (km 865,60 a 999,60), cortando a linha de fronteira 865..866
    em 865,00..865,60 (0,60 km p/ 437) e 865,60..866,00 (0,40 km p/ 438),
    exatamente como no padrão oficial do Produto 8B.
    """
    rows = parsed_icm["rows"]
    out = {}

    for cid, meta in CONTRATOS_8B.items():
        k0 = meta["km_ini"]
        k1 = meta["km_fim"]
        c_rows = []

        for r in rows:
            # Para o 437, o ICM Web começa em 747,00 e vai até 865,60 (corta 865..866 em 865,60)
            # Para o 438, começa em 865,60 (corta 865..866 de 865,60 a 866,00) e vai até 999,00 (ou 999,60)
            s_ini = max(k0, r["km_ini"])
            s_fim = min(k1, r["km_fim"])
            if s_fim - s_ini > 1e-4:
                item = dict(r)
                item["km_ini"] = round(s_ini, 2)
                item["km_fim"] = round(s_fim, 2)
                item["ext"] = round(s_fim - s_ini, 2)
                c_rows.append(item)

        ext_vist = round(sum(x["ext"] for x in c_rows), 2)
        km_por_conc = {c: 0.0 for c in NIVEIS}
        for x in c_rows:
            km_por_conc[x["conceito"]] = round(km_por_conc[x["conceito"]] + x["ext"], 4)

        pct_por_conc = {}
        for c in NIVEIS:
            pct_por_conc[c] = round((km_por_conc[c] * 100.0 / ext_vist), 2) if ext_vist > 0 else 0.0

        # Ajuste fino de centésimo para garantir soma exata de 100,00%
        soma_pct = round(sum(pct_por_conc.values()), 2)
        if ext_vist > 0 and soma_pct != 100.0:
            maior_c = max(NIVEIS, key=lambda c: pct_por_conc[c])
            pct_por_conc[maior_c] = round(pct_por_conc[maior_c] + (100.0 - soma_pct), 2)

        out[cid] = {
            "meta": meta,
            "ym": parsed_icm["ym"],
            "data_ref": c_rows[0]["data"] if c_rows else parsed_icm["data_ref"],
            "rows": c_rows,
            "ext_vistoriada": ext_vist,
            "km_conceito": {c: round(km_por_conc[c], 2) for c in NIVEIS},
            "pct_conceito": pct_por_conc,
        }

    return out


def render_planilha_pages(dados_contrato: dict) -> list[bytes]:
    """
    Renderiza a Planilha ICMNP de Levantamento de Campo em 2 páginas JPEG de alta resolução
    (idênticas às páginas 16-17 e 23-24 do relatório oficial RT-08B).
    """
    meta = dados_contrato["meta"]
    rows = dados_contrato["rows"]
    data_ref = dados_contrato["data_ref"]

    # Dividir em 2 páginas (~60-68 linhas por página)
    mid = (len(rows) + 1) // 2
    chunks = [rows[:mid], rows[mid:]] if len(rows) > 65 else [rows]

    W = 2200
    margin_x = 36
    table_w = W - 2 * margin_x

    # Larguras proporcionais das 36 colunas da tabela:
    # [km_ini, km_fim, ext] (3) + 28 colunas de 'X' (7x4) + [data, lat, lon, icmnp, obs] (5) = 36 colunas
    col_weights = (
        [1.35, 1.35, 1.35]
        + [0.72] * 28
        + [1.75, 1.85, 1.85, 1.30, 1.80]
    )
    tot_weight = sum(col_weights)
    col_widths = [int(round(w * table_w / tot_weight)) for w in col_weights]
    col_widths[-1] += table_w - sum(col_widths)

    col_x = [margin_x]
    for cw in col_widths:
        col_x.append(col_x[-1] + cw)

    f_title = _get_font(17, bold=True)
    f_meta_b = _get_font(14, bold=True)
    f_meta = _get_font(14, bold=False)
    f_th = _get_font(12, bold=True)
    f_th_sm = _get_font(11, bold=True)
    f_td = _get_font(11, bold=False)
    f_td_b = _get_font(11, bold=True)

    pages_bytes = []

    def draw_centered(draw, box, text, font, fill="#000000"):
        x0, y0, x1, y1 = box
        if not text:
            return
        bb = draw.textbbox((0, 0), str(text), font=font)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        tx = x0 + (x1 - x0 - tw) / 2
        ty = y0 + (y1 - y0 - th) / 2 - 1
        draw.text((tx, ty), str(text), font=font, fill=fill)

    for p_idx, chunk in enumerate(chunks):
        has_top_header = (p_idx == 0)
        header_h = 128 if has_top_header else 0
        th_h = 74 if has_top_header else 0
        row_h = 22
        H = 36 + header_h + th_h + len(chunk) * row_h + 24

        im = Image.new("RGB", (W, H), "#FFFFFF")
        draw = ImageDraw.Draw(im)
        y = 18

        if has_top_header:
            # Faixa título cinza
            draw.rectangle([margin_x, y, W - margin_x, y + 30], fill="#BDBDBD", outline="#404040", width=1)
            draw_centered(
                draw,
                (margin_x, y, W - margin_x, y + 30),
                "LEVANTAMENTO DE CAMPO - ICM - ÍNDICE DA CONDIÇÃO DA MANUTENÇÃO",
                f_title,
            )
            y += 30

            # Bloco de metadados
            draw.rectangle([margin_x, y, W - margin_x, y + 98], fill="#FFFFFF", outline="#404040", width=1)
            # Linha 1 de metadados
            draw.text((margin_x + 35, y + 12), "RODOVIA:", font=f_meta_b, fill="#000000")
            draw.text((margin_x + 115, y + 12), meta["rodovia"], font=f_meta, fill="#000000")

            draw.text((margin_x + 480, y + 12), "EMPRESA SUPERVISORA:", font=f_meta_b, fill="#000000")
            draw.text((margin_x + 670, y + 12), "Consórcio MAGNA-ENECON", font=f_meta, fill="#000000")

            draw.text((margin_x + 1015, y + 12), "DATA", font=f_meta_b, fill="#000000")
            draw.text((margin_x + 1070, y + 12), data_ref, font=f_meta, fill="#000000")

            # Linha 2 de metadados
            draw.text((margin_x + 20, y + 44), f"CÓDIGO SNV:  {meta['codigo_snv']}", font=f_meta_b, fill="#000000")
            draw.text((margin_x + 475, y + 44), "CONTRATO SUPERVISORA:", font=f_meta_b, fill="#000000")
            draw.text((margin_x + 670, y + 44), "02 00393/2022", font=f_meta, fill="#000000")

            draw.text((margin_x + 950, y + 44), "TRECHO", font=f_meta_b, fill="#000000")
            draw.text((margin_x + 1020, y + 44), f"INÍCIO  KM {fmt_br(meta['km_ini'])}", font=f_meta_b, fill="#000000")

            # Linha 3 de metadados
            draw.text((margin_x + 70, y + 68), f"SNV:  {meta['snv_desc']}", font=f_meta_b, fill="#000000")
            draw.text((margin_x + 1035, y + 68), f"FIM  KM {fmt_br(meta['km_fim'])}", font=f_meta_b, fill="#000000")
            y += 98

            # Cabeçalho de 3 níveis da tabela
            y0, y1, y2, y3 = y, y + 24, y + 48, y + 74
            draw.rectangle([margin_x, y0, W - margin_x, y3], fill="#D9D9D9", outline="#404040", width=1)

            # Colunas que ocupam os 3 níveis (0, 1, 2 e 31..35)
            full_cols = [
                (0, "km inicial"),
                (1, "km final"),
                (2, "Extensão\n(km)"),
                (31, "Data"),
                (32, "Latitude"),
                (33, "Longitude"),
                (34, "ICMNP"),
                (35, "Observação"),
            ]
            for c_idx, label in full_cols:
                box = (col_x[c_idx], y0, col_x[c_idx + 1], y3)
                draw.rectangle(box, fill="#D9D9D9", outline="#555555", width=1)
                if "\n" in label:
                    l1, l2 = label.split("\n")
                    draw_centered(draw, (box[0], y0 + 10, box[2], y0 + 36), l1, f_th)
                    draw_centered(draw, (box[0], y0 + 34, box[2], y3 - 10), l2, f_th)
                else:
                    draw_centered(draw, box, label, f_th)

            # Bloco central: CONDIÇÃO DA PISTA DE ROLAMENTO (colunas 3 a 31)
            box_cond = (col_x[3], y0, col_x[31], y1)
            draw.rectangle(box_cond, fill="#D0D0D0", outline="#555555", width=1)
            draw_centered(draw, box_cond, "CONDIÇÃO DA PISTA DE ROLAMENTO", f_th)

            for g_idx, g_name in enumerate(DEFEITOS_GRUPOS):
                c_start = 3 + g_idx * 4
                c_end = c_start + 4
                g_box = (col_x[c_start], y1, col_x[c_end], y2)
                draw.rectangle(g_box, fill="#D9D9D9", outline="#555555", width=1)
                draw_centered(draw, g_box, g_name, f_th)
                for n_idx, n_name in enumerate(NIVEIS):
                    n_col = c_start + n_idx
                    n_box = (col_x[n_col], y2, col_x[n_col + 1], y3)
                    draw.rectangle(n_box, fill="#E6E6E6", outline="#555555", width=1)
                    draw_centered(draw, n_box, n_name, f_th_sm)

            y = y3

        # Linhas de dados
        for r_idx, row in enumerate(chunk):
            ry0, ry1 = y, y + row_h
            bg = "#FFFFFF" if r_idx % 2 == 0 else "#F9F9F9"
            draw.rectangle([margin_x, ry0, W - margin_x, ry1], fill=bg, outline="#777777", width=1)

            vals = [
                fmt_br(row["km_ini"], 2),
                fmt_br(row["km_fim"], 2),
                fmt_br(row["ext"], 2),
                *row["marks"],
                row["data"],
                fmt_br(row["lat"], 6) if isinstance(row["lat"], float) else str(row["lat"]),
                fmt_br(row["lon"], 6) if isinstance(row["lon"], float) else str(row["lon"]),
                fmt_br(row["icmnp"], 2),
                row["obs"],
            ]
            for c_idx, val in enumerate(vals):
                cx0, cx1 = col_x[c_idx], col_x[c_idx + 1]
                draw.line([(cx0, ry0), (cx0, ry1)], fill="#777777", width=1)
                if val:
                    is_mark = 3 <= c_idx < 31
                    draw_centered(draw, (cx0, ry0, cx1, ry1), val, f_td_b if is_mark else f_td)
            y = ry1

        draw.rectangle([margin_x, 18, W - margin_x, y], outline="#333333", width=2)

        buf = io.BytesIO()
        im.save(buf, format="JPEG", quality=92)
        pages_bytes.append(buf.getvalue())

    return pages_bytes


def render_diagrama_linear(dados_contrato: dict) -> bytes:
    """
    Renderiza o Diagrama Linear ICMNP colorido por km (idêntico às páginas 18 e 25 do PDF oficial).
    """
    meta = dados_contrato["meta"]
    rows = dados_contrato["rows"]
    ym = dados_contrato["ym"]
    y_num, m_num = map(int, ym.split("-"))
    mes_ano_str = f"{MESES_PT[m_num - 1]}/{y_num}"

    # Construir a sequência de células do diagrama linear (16 por faixa)
    cells = []
    # Se o contrato começa em km fracionado (ex.: 746,6 ou 865,6), primeira célula é o km inicial
    for idx, r in enumerate(rows):
        if idx == 0 and abs(r["km_ini"] - round(r["km_ini"])) > 0.05:
            lbl = fmt_br(r["km_ini"], 1)
        else:
            lbl = str(int(round(r["km_ini"])))
        cells.append({"label": lbl, "conceito": r["conceito"]})

    # Se o 437 começou em 747 na planilha bruta, incluir a célula 746,6 com o mesmo conceito do 1º segmento
    if meta["km_ini"] == 746.60 and cells and cells[0]["label"] == "747":
        cells.insert(0, {"label": "746,6", "conceito": cells[0]["conceito"]})

    cols_per_strip = 16
    n_strips = math.ceil(len(cells) / cols_per_strip)
    while len(cells) < n_strips * cols_per_strip:
        cells.append({"label": "", "conceito": "Vazio"})

    W = 1800
    strip_gap = 68
    top_area = 165
    bottom_area = 210
    H = top_area + n_strips * strip_gap + bottom_area

    im = Image.new("RGB", (W, H), "#FFFFFF")
    draw = ImageDraw.Draw(im)

    f_title = _get_font(23, bold=True)
    f_meta = _get_font(17, bold=True)
    f_cell = _get_font(13, bold=False)
    f_city = _get_font(18, bold=False)
    f_leg_b = _get_font(17, bold=True)
    f_leg = _get_font(16, bold=False)

    # Moldura externa
    pad = 24
    draw.rectangle([pad, pad, W - pad, H - pad], outline="#222222", width=2)

    # Título centralizado
    title = "ICMNP - ÍNDICE DA CONDIÇÃO DA MANUTENÇÃO DA MALHA RODOVIÁRIA NÃO PAVIMENTADA"
    bb = draw.textbbox((0, 0), title, font=f_title)
    draw.text(((W - (bb[2] - bb[0])) / 2, 46), title, font=f_title, fill="#000000")

    # Metadados
    gx0 = 56
    gx1 = W - 56
    grid_w = gx1 - gx0
    cw = grid_w / cols_per_strip

    draw.text((gx0, 96), "RODOVIA: BR - 230", font=f_meta, fill="#000000")
    draw.text((gx0 + 710, 96), f"DATA:     {mes_ano_str}", font=f_meta, fill="#000000")
    draw.text((gx0 + 1320, 96), f"KM INÍCIO: {fmt_br(meta['km_ini'], 1)}", font=f_meta, fill="#000000")

    draw.text((gx0, 122), "EMPRESA SUPERVISORA: Consórcio MAGNA-ENECON", font=f_meta, fill="#000000")
    draw.text((gx0 + 710, 122), f"CONTRATO : {meta['numero']}", font=f_meta, fill="#000000")
    draw.text((gx0 + 1320, 122), f"KM FIM: {fmt_br(meta['km_fim'], 1)}", font=f_meta, fill="#000000")

    # Desenhar faixas de 16 km
    for s in range(n_strips):
        sy = top_area + s * strip_gap
        h_top = 13
        h_mid = 20
        h_bot = 13

        for c in range(cols_per_strip):
            cell = cells[s * cols_per_strip + c]
            x0 = int(round(gx0 + c * cw))
            x1 = int(round(gx0 + (c + 1) * cw))
            color = COR_CONCEITO.get(cell["conceito"], "#BFBFBF")

            # Barra superior colorida
            draw.rectangle([x0, sy, x1, sy + h_top], fill=color, outline="#333333", width=1)
            # Faixa central com número do km
            draw.rectangle([x0, sy + h_top, x1, sy + h_top + h_mid], fill="#D9D9D9" if cell["label"] else "#BFBFBF", outline="#333333", width=1)
            if cell["label"]:
                cbb = draw.textbbox((0, 0), cell["label"], font=f_cell)
                tw, th = cbb[2] - cbb[0], cbb[3] - cbb[1]
                draw.text((x0 + (x1 - x0 - tw) / 2, sy + h_top + (h_mid - th) / 2 - 1), cell["label"], font=f_cell, fill="#000000")
            # Barra inferior colorida
            draw.rectangle([x0, sy + h_top + h_mid, x1, sy + h_top + h_mid + h_bot], fill=color, outline="#333333", width=1)

    # Setas de cidades (ex.: <--- URUARÁ   PLACAS --->)
    cy = top_area + n_strips * strip_gap + 42
    c_esq, c_dir = meta["cidades"]

    # Seta esquerda
    draw.line([(gx0 + 25, cy), (gx0 + 185, cy)], fill="#222222", width=2)
    draw.line([(gx0 + 25, cy), (gx0 + 37, cy - 7)], fill="#222222", width=2)
    draw.line([(gx0 + 25, cy), (gx0 + 37, cy + 7)], fill="#222222", width=2)

    draw.text((gx0 + 460, cy - 10), c_esq, font=f_city, fill="#000000")
    draw.text((gx0 + 1180, cy - 10), c_dir, font=f_city, fill="#000000")

    # Seta direita
    draw.line([(gx1 - 185, cy), (gx1 - 25, cy)], fill="#222222", width=2)
    draw.line([(gx1 - 25, cy), (gx1 - 37, cy - 7)], fill="#222222", width=2)
    draw.line([(gx1 - 25, cy), (gx1 - 37, cy + 7)], fill="#222222", width=2)

    # Legenda inferior
    ly = cy + 68
    draw.text((gx0, ly + 4), "Legenda:", font=f_leg_b, fill="#000000")

    leg_items = [
        (gx0 + 195, ly, "Bom (ICM<30)", COR_CONCEITO["Bom"]),
        (gx0 + 195, ly + 36, "Regular (30≤ICM<50)", COR_CONCEITO["Regular"]),
        (gx0 + 705, ly, "Ruim (50≤ICM<70)", COR_CONCEITO["Ruim"]),
        (gx0 + 705, ly + 36, "Péssimo (ICM≥70)", COR_CONCEITO["Péssimo"]),
    ]
    for lx, lyy, ltxt, lcol in leg_items:
        draw.rectangle([lx, lyy, lx + 200, lyy + 24], fill=lcol, outline="#333333", width=1)
        draw.text((lx + 212, lyy + 2), ltxt, font=f_leg, fill="#000000")

    buf = io.BytesIO()
    im.save(buf, format="JPEG", quality=93)
    return buf.getvalue()


def render_graficos_e_resumo(dados_contrato: dict, historico_contrato: dict) -> bytes:
    """
    Renderiza o painel superior com os 2 gráficos (Pizza + Comparativo Mês x Mês com tabela de 10 meses)
    e o Quadro Resumo ICMNP inferior (idêntico às páginas 19 e 26 do PDF oficial, mas 100% consistente).
    """
    meta = dados_contrato["meta"]
    ym_atual = dados_contrato["ym"]
    pct = dados_contrato["pct_conceito"]
    km_c = dados_contrato["km_conceito"]
    ext_vist = dados_contrato["ext_vistoriada"]

    # Montar série histórica de até 10 meses até ym_atual
    todos_meses = sorted(k for k in historico_contrato.keys() if k <= ym_atual)
    ultimos_10 = todos_meses[-10:]

    fig = plt.figure(figsize=(16, 10.2), dpi=160, facecolor="#FFFFFF")

    # 1. Card Esquerdo: Gráfico de Pizza
    ax_pie_bg = fig.add_axes([0.03, 0.44, 0.39, 0.50])
    ax_pie_bg.axis("off")
    rect_pie = patches.FancyBboxPatch(
        (0.02, 0.02), 0.96, 0.96,
        boxstyle="round,pad=0.02,rounding_size=0.04",
        facecolor="#C5C5C5", edgecolor="#888888", linewidth=1.2,
        transform=ax_pie_bg.transAxes
    )
    ax_pie_bg.add_patch(rect_pie)
    ax_pie_bg.text(
        0.50, 0.92,
        f"ICM - BR 230/PA - {meta['numero']}",
        ha="center", va="center", fontsize=13.5, fontweight="bold", color="#111111"
    )

    ax_pie = fig.add_axes([0.05, 0.47, 0.27, 0.40])
    vals_pie = [pct["Bom"], pct["Regular"], pct["Ruim"], pct["Péssimo"]]
    cols_pie = [COR_CONCEITO["Bom"], COR_CONCEITO["Regular"], COR_CONCEITO["Ruim"], COR_CONCEITO["Péssimo"]]

    # Se todos forem 0 exceto 1, desenha pizza limpa
    non_zero = [(v, c, l) for v, c, l in zip(vals_pie, cols_pie, NIVEIS) if v > 0]
    if not non_zero:
        non_zero = [(100.0, COR_CONCEITO["Bom"], "Bom")]

    wedges, texts, autotexts = ax_pie.pie(
        [x[0] for x in non_zero],
        colors=[x[1] for x in non_zero],
        startangle=90,
        counterclock=False,
        autopct=lambda p: f"{p:.2f}%".replace(".", ",") if p >= 1.0 else "",
        pctdistance=0.68,
        wedgeprops={"edgecolor": "#555555", "linewidth": 0.8},
        textprops={"fontsize": 9.5, "fontweight": "bold", "color": "#111111"},
    )
    for autotext in autotexts:
        autotext.set_bbox(dict(boxstyle="round,pad=0.2", facecolor="#FFFFFF", edgecolor="#777777", alpha=0.85))
    ax_pie.set_aspect("equal")

    # Legenda da pizza à direita dentro do card cinza
    leg_handles = [
        patches.Patch(facecolor=COR_CONCEITO[n], edgecolor="#444444", label=f"{n} ({fmt_br(pct[n])}%)")
        for n in NIVEIS
    ]
    ax_pie_bg.legend(
        handles=leg_handles,
        loc="center right",
        bbox_to_anchor=(0.97, 0.48),
        frameon=False,
        fontsize=9.5,
    )

    # 2. Card Direito: Gráfico Comparativo Mês x Mês + Tabela Histórica
    ax_bar_bg = fig.add_axes([0.45, 0.42, 0.52, 0.54])
    ax_bar_bg.axis("off")
    rect_bar = patches.FancyBboxPatch(
        (0.01, 0.01), 0.98, 0.98,
        boxstyle="round,pad=0.015,rounding_size=0.03",
        facecolor="#FFFFFF", edgecolor="#888888", linewidth=1.2,
        transform=ax_bar_bg.transAxes
    )
    ax_bar_bg.add_patch(rect_bar)
    ax_bar_bg.text(
        0.50, 0.93,
        f"COMPARATIVO ÍNDICE DE CONSERVAÇÃO E MANUTENÇÃO (MÊS X MÊS)\n{meta['empresa']} - BR 230 - {meta['numero']}",
        ha="center", va="center", fontsize=10.5, fontweight="bold", color="#222222"
    )

    ax_bar = fig.add_axes([0.52, 0.60, 0.43, 0.27])
    ax_bar.patch.set_alpha(0.0)
    x_pos = list(range(len(ultimos_10)))
    labels_x = [rotulo_mes_curto(m) for m in ultimos_10]

    b_vals = [historico_contrato[m]["bom"] for m in ultimos_10]
    r_vals = [historico_contrato[m]["regular"] for m in ultimos_10]
    ru_vals = [historico_contrato[m]["ruim"] for m in ultimos_10]
    p_vals = [historico_contrato[m]["pessimo"] for m in ultimos_10]

    bar_w = 0.44
    ax_bar.bar(x_pos, b_vals, width=bar_w, color=COR_CONCEITO["Bom"], edgecolor="#555555", linewidth=0.4, label="Bom")
    bot1 = [b for b in b_vals]
    ax_bar.bar(x_pos, r_vals, width=bar_w, bottom=bot1, color=COR_CONCEITO["Regular"], edgecolor="#555555", linewidth=0.4, label="Regular")
    bot2 = [a + b for a, b in zip(bot1, r_vals)]
    ax_bar.bar(x_pos, ru_vals, width=bar_w, bottom=bot2, color=COR_CONCEITO["Ruim"], edgecolor="#555555", linewidth=0.4, label="Ruim")
    bot3 = [a + b for a, b in zip(bot2, ru_vals)]
    ax_bar.bar(x_pos, p_vals, width=bar_w, bottom=bot3, color=COR_CONCEITO["Péssimo"], edgecolor="#555555", linewidth=0.4, label="Péssimo")

    ax_bar.set_ylim(0, 100)
    ax_bar.set_yticks([0, 20, 40, 60, 80, 100])
    ax_bar.set_yticklabels(["0,00%", "20,00%", "40,00%", "60,00%", "80,00%", "100,00%"], fontsize=8.5)
    ax_bar.set_xticks(x_pos)
    ax_bar.set_xticklabels([])
    ax_bar.grid(axis="y", linestyle="-", color="#DDDDDD", linewidth=0.7)
    ax_bar.set_axisbelow(True)
    for sp in ["top", "right"]:
        ax_bar.spines[sp].set_visible(False)

    # Tabela de dados acoplada abaixo das barras
    cell_text = [
        [f"{fmt_br(v)}%" for v in p_vals],
        [f"{fmt_br(v)}%" for v in ru_vals],
        [f"{fmt_br(v)}%" for v in r_vals],
        [f"{fmt_br(v)}%" for v in b_vals],
    ]
    row_labels = ["■ Péssimo", "■ Ruim", "■ Regular", "■ Bom"]
    row_colors = [COR_CONCEITO["Péssimo"], COR_CONCEITO["Ruim"], "#B8A000", COR_CONCEITO["Bom"]]

    tbl = ax_bar.table(
        cellText=cell_text,
        rowLabels=row_labels,
        colLabels=labels_x,
        loc="bottom",
        cellLoc="center",
        bbox=[0.0, -0.62, 1.0, 0.58],
    )
    tbl.auto_set_font_size(False)
    tbl.set_fontsize(7.8)
    for (row_i, col_i), cell in tbl.get_celld().items():
        cell.set_edgecolor("#CCCCCC")
        cell.set_linewidth(0.6)
        if row_i == 0:
            cell.set_facecolor("#F3F3F3")
            cell.get_text().set_fontweight("bold")
        elif col_i == -1:
            cell.set_facecolor("#FFFFFF")
            cell.get_text().set_color(row_colors[row_i - 1])
            cell.get_text().set_fontweight("bold")

    # 3. Quadro Resumo Inferior Centralizado
    ax_res = fig.add_axes([0.16, 0.04, 0.68, 0.32])
    ax_res.axis("off")

    # Cabeçalho cinza escuro do Resumo
    hdr_rect = patches.Rectangle((0.0, 0.72), 1.0, 0.26, facecolor="#A6A6A6", edgecolor="#111111", linewidth=1.3, transform=ax_res.transAxes)
    ax_res.add_patch(hdr_rect)
    ax_res.text(
        0.50, 0.89,
        f"RESUMO ICM BR230/PA CONTRATO {meta['numero']}",
        ha="center", va="center", fontsize=13, fontweight="bold", color="#000000",
        transform=ax_res.transAxes
    )
    ax_res.text(
        0.50, 0.78,
        meta["empresa"],
        ha="center", va="center", fontsize=12.5, fontweight="bold", color="#000000",
        transform=ax_res.transAxes
    )

    res_rows = [
        ["Conceito", "Percentual (%)", "Extensão (km)"],
        ["Bom", f"{fmt_br(pct['Bom'])}%", fmt_br(km_c["Bom"])],
        ["Regular", f"{fmt_br(pct['Regular'])}%", fmt_br(km_c["Regular"])],
        ["Ruim", f"{fmt_br(pct['Ruim'])}%", fmt_br(km_c["Ruim"])],
        ["Péssimo", f"{fmt_br(pct['Péssimo'])}%", fmt_br(km_c["Péssimo"])],
        ["Extensão Vistoriada", "100,00%", fmt_br(ext_vist)],
    ]

    col_x_res = [0.0, 0.36, 0.68, 1.0]
    row_h_res = 0.72 / len(res_rows)

    for r_i, r_data in enumerate(res_rows):
        ry = 0.72 - (r_i + 1) * row_h_res
        is_hdr = (r_i == 0)
        is_tot = (r_i == len(res_rows) - 1)
        bg_col = "#D9D9D9" if is_hdr else "#FFFFFF"

        for c_i, val in enumerate(r_data):
            cx0, cx1 = col_x_res[c_i], col_x_res[c_i + 1]
            r_patch = patches.Rectangle(
                (cx0, ry), cx1 - cx0, row_h_res,
                facecolor=bg_col, edgecolor="#111111", linewidth=1.1,
                transform=ax_res.transAxes
            )
            ax_res.add_patch(r_patch)
            ha = "left" if (c_i == 0 and not is_hdr) else "center"
            tx = cx0 + 0.02 if ha == "left" else (cx0 + cx1) / 2
            ax_res.text(
                tx, ry + row_h_res / 2,
                val,
                ha=ha, va="center",
                fontsize=12,
                fontweight="bold" if (is_hdr or is_tot or c_i == 0) else "normal",
                color="#000000",
                transform=ax_res.transAxes
            )

    buf = io.BytesIO()
    fig.savefig(buf, format="jpeg", dpi=160, facecolor="#FFFFFF")
    plt.close(fig)
    return buf.getvalue()


def salvar_excel_contrato_8b(dados_contrato: dict, historico_contrato: dict, dest_dir: Path) -> Path:
    """
    Salva uma planilha Excel (.xlsx) formatada do contrato para o mês (com abas Planilha e Resumo/Gráfico),
    para que o usuário também tenha o arquivo Excel pronto em `Produto 8B/Gerados_Por_Contrato/`.
    """
    dest_dir.mkdir(parents=True, exist_ok=True)
    meta = dados_contrato["meta"]
    ym = dados_contrato["ym"]
    y_num, m_num = map(int, ym.split("-"))
    mes_nome = MESES_PT[m_num - 1]
    num_rel = num_relatorio_de_ym(ym)
    cid = "437" if "437" in meta["numero"] else "438"

    filename = f"{num_rel}_08B CC {cid} ICM BR 230 {mes_nome}_{str(y_num)[2:]}.xlsx"
    out_path = dest_dir / filename

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Planilha"

    bold = Font(name="Calibri", size=10, bold=True)
    norm = Font(name="Calibri", size=9)
    center = Alignment(horizontal="center", vertical="center", wrap_text=True)
    fill_hdr = PatternFill("solid", fgColor="D9D9D9")
    thin = Side(border_style="thin", color="555555")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)

    ws["B1"] = "LEVANTAMENTO DE CAMPO - ICM - ÍNDICE DA CONDIÇÃO DA MANUTENÇÃO"
    ws["B1"].font = Font(name="Calibri", size=12, bold=True)
    ws["B3"] = "RODOVIA:"
    ws["D3"] = meta["rodovia"]
    ws["J3"] = "EMPRESA SUPERVISORA:"
    ws["K3"] = "Consórcio MAGNA-ENECON"
    ws["P3"] = "DATA:"
    ws["R3"] = dados_contrato["data_ref"]
    ws["B6"] = "CÓDIGO SNV:"
    ws["D6"] = meta["codigo_snv"]
    ws["J6"] = "CONTRATO SUPERVISORA:"
    ws["K6"] = "02 00393/2022"
    ws["P6"] = "TRECHO:"
    ws["R6"] = f"KM {fmt_br(meta['km_ini'])} a KM {fmt_br(meta['km_fim'])}"
    ws["B7"] = "SNV:"
    ws["D7"] = meta["snv_desc"]

    headers = ["km inicial", "km final", "Extensão (km)"]
    for g in DEFEITOS_GRUPOS:
        for n in NIVEIS:
            headers.append(f"{g} - {n}")
    headers += ["Data", "Latitude", "Longitude", "ICMNP", "Conceito", "Observação"]

    for c_i, h_text in enumerate(headers, start=2):
        cell = ws.cell(10, c_i, h_text)
        cell.font = bold
        cell.fill = fill_hdr
        cell.alignment = center
        cell.border = border

    for r_i, row in enumerate(dados_contrato["rows"], start=11):
        vals = [
            row["km_ini"],
            row["km_fim"],
            row["ext"],
            *row["marks"],
            row["data"],
            row["lat"],
            row["lon"],
            row["icmnp"],
            row["conceito"],
            row["obs"],
        ]
        for c_i, v in enumerate(vals, start=2):
            cell = ws.cell(r_i, c_i, v)
            cell.font = norm
            cell.alignment = center
            cell.border = border

    # Aba Resumo
    ws_res = wb.create_sheet("Resumo_Grafico")
    ws_res["B2"] = f"RESUMO ICM BR230/PA CONTRATO {meta['numero']}"
    ws_res["B2"].font = bold
    ws_res["B3"] = meta["empresa"]
    ws_res["B3"].font = bold
    ws_res.append([])
    ws_res.append(["Conceito", "Percentual (%)", "Extensão (km)"])
    for n in NIVEIS:
        ws_res.append([n, dados_contrato["pct_conceito"][n], dados_contrato["km_conceito"][n]])
    ws_res.append(["Extensão Vistoriada", 100.0, dados_contrato["ext_vistoriada"]])

    try:
        wb.save(out_path)
    except PermissionError:
        pass
    return out_path


def _store_blob_in_db(conn: sqlite3.Connection, img_bytes: bytes, content_type: str = "image/jpeg") -> tuple[str, int, int]:
    """Salva um blob em data_local/blobs/ (sem extensão, compatível com /api/storage/blob/<id>) e registra em rt_blobs_meta."""
    BLOBS_DIR.mkdir(parents=True, exist_ok=True)
    blob_id = "icm8b_" + hashlib.sha256(img_bytes).hexdigest()[:24]
    blob_file = BLOBS_DIR / blob_id
    blob_file.write_bytes(img_bytes)

    with Image.open(io.BytesIO(img_bytes)) as im:
        w, h = im.size

    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    conn.execute(
        """
        INSERT INTO rt_blobs_meta (id, content_type, size, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            content_type = excluded.content_type,
            size = excluded.size,
            updated_at = excluded.updated_at
        """,
        (blob_id, content_type, len(img_bytes), now),
    )
    return blob_id, w, h


def processar_arquivos_icm_8b(filepaths: list[Path], salvar_no_banco: bool = True) -> dict:
    """
    Processa uma lista de planilhas brutas do ICM Web (ordenadas cronologicamente),
    atualiza a série histórica mês a mês, gera as 4 imagens de cada contrato (437 e 438),
    salva as planilhas Excel derivadas e injeta tudo em `relatorios/08B_YYYY-MM` no `rt_local.db`.
    """
    parsed_list = []
    for fp in filepaths:
        if not fp.exists() or fp.name.startswith("~$"):
            continue
        try:
            p = ler_planilha_icm_web(fp)
            if p["rows"]:
                parsed_list.append(p)
        except Exception as e:
            print(f"[ICM-8B] Ignorando {fp.name}: {e}")

    parsed_list.sort(key=lambda x: x["ym"])

    # Clonar histórico base oficial (Jul/25 a Mai/26) e carregar meses >= 2026-06 do banco local
    historico = {
        "437": dict(HISTORICO_BASE_8B["437"]),
        "438": dict(HISTORICO_BASE_8B["438"]),
    }

    conn = sqlite3.connect(DB_PATH) if salvar_no_banco and DB_PATH.exists() else None
    if conn:
        for path, raw_json in conn.execute("SELECT path, data FROM rt_docs WHERE path LIKE 'relatorios/08B_%'"):
            try:
                doc = json.loads(raw_json)
                ym_doc = doc.get("ym")
                if not ym_doc or ym_doc <= "2026-05":
                    continue
                sec = doc.get("sec") or {}
                for cid, meta in CONTRATOS_8B.items():
                    pct = ((sec.get(meta["id"]) or {}).get("consideracoes") or {}).get("pct") or {}
                    if any(pct.get(k) not in (None, "") for k in ("bom", "regular", "ruim", "pessimo")):
                        historico[cid][ym_doc] = {
                            "bom": float(str(pct.get("bom") or 0).replace(",", ".")),
                            "regular": float(str(pct.get("regular") or 0).replace(",", ".")),
                            "ruim": float(str(pct.get("ruim") or 0).replace(",", ".")),
                            "pessimo": float(str(pct.get("pessimo") or 0).replace(",", ".")),
                        }
            except Exception:
                pass

    resultados_meses = []
    pasta_gerados = PRODUTO_8B_DIR / "Gerados_Por_Contrato"

    for parsed in parsed_list:
        ym = parsed["ym"]
        por_contrato = separar_por_contrato(parsed)

        # Atualizar histórico com o mês atual antes de renderizar o gráfico comparativo
        for cid, d_c in por_contrato.items():
            p_c = d_c["pct_conceito"]
            historico[cid][ym] = {
                "bom": p_c["Bom"],
                "regular": p_c["Regular"],
                "ruim": p_c["Ruim"],
                "pessimo": p_c["Péssimo"],
            }

        resumo_mes = {
            "ym": ym,
            "num_relatorio": num_relatorio_de_ym(ym),
            "arquivo_origem": parsed["arquivo"],
            "contratos": {},
        }

        # Carregar relatório existente 08B_ym do banco (ou criar novo)
        doc_path = f"relatorios/08B_{ym}"
        rel_doc = {
            "prod": "08B",
            "ym": ym,
            "inc": ["02-00437-2021", "02-00438-2021"],
            "paginas": "",
            "sec": {},
        }
        if conn:
            row = conn.execute("SELECT data FROM rt_docs WHERE path = ?", (doc_path,)).fetchone()
            if row:
                try:
                    loaded = json.loads(row[0])
                    if isinstance(loaded, dict):
                        rel_doc.update(loaded)
                        rel_doc["prod"] = "08B"
                        rel_doc["ym"] = ym
                        rel_doc["sec"] = rel_doc.get("sec") or {}
                except Exception:
                    pass

        for cid, d_c in por_contrato.items():
            meta = d_c["meta"]
            scope_id = meta["id"]

            # 1. Renderizar as 2 páginas da Planilha ICMNP
            plan_imgs = render_planilha_pages(d_c)
            # 2. Renderizar o Diagrama Linear
            linear_img = render_diagrama_linear(d_c)
            # 3. Renderizar os Gráficos + Quadro Resumo
            graf_img = render_graficos_e_resumo(d_c, historico[cid])
            # 4. Salvar Excel individual do contrato
            xlsx_gerado = salvar_excel_contrato_8b(d_c, historico[cid], pasta_gerados)

            imagens_sec = []
            if conn:
                for idx_p, p_bytes in enumerate(plan_imgs, start=1):
                    b_id, w, h = _store_blob_in_db(conn, p_bytes, "image/jpeg")
                    suf = f" (PARTE {idx_p}/{len(plan_imgs)})" if len(plan_imgs) > 1 else ""
                    imagens_sec.append({
                        "id": b_id,
                        "url": f"/api/storage/blob/{b_id}",
                        "w": w,
                        "h": h,
                        "legenda": f"PLANILHA ICM – DIAGRAMA {meta['numero']}{suf}",
                        "tipo": "Tabela",
                    })

                b_lin, w_l, h_l = _store_blob_in_db(conn, linear_img, "image/jpeg")
                imagens_sec.append({
                    "id": b_lin,
                    "url": f"/api/storage/blob/{b_lin}",
                    "w": w_l,
                    "h": h_l,
                    "legenda": f"DIAGRAMA LINEAR ICMNP – CONTRATO Nº {meta['numero']}",
                    "tipo": "Figura",
                })

                b_grf, w_g, h_g = _store_blob_in_db(conn, graf_img, "image/jpeg")
                imagens_sec.append({
                    "id": b_grf,
                    "url": f"/api/storage/blob/{b_grf}",
                    "w": w_g,
                    "h": h_g,
                    "legenda": f"GRÁFICOS E RESUMO ICMNP – CONTRATO Nº {meta['numero']}",
                    "tipo": "Figura",
                })

            p_c = d_c["pct_conceito"]
            texto_cons = (
                f"Durante o mês de {{mes}}, o {{sigla}} percorreu o trecho não pavimentado pertencente ao "
                f"contrato Nº {meta['numero']}, com início no km {fmt_br(meta['km_ini'])} "
                f"(CÓDIGO SNV {meta['codigo_snv']} – {meta['snv_desc']}) e término no km {fmt_br(meta['km_fim'])}, "
                f"com extensão de {fmt_br(meta['ext_total'])} km na BR-230/PA, da empresa {meta['empresa']}."
            )

            rel_doc["sec"].setdefault(scope_id, {})
            rel_doc["sec"][scope_id]["levantamento"] = {
                "imagens": imagens_sec,
            }
            rel_doc["sec"][scope_id]["consideracoes"] = {
                "texto": texto_cons,
                "pct": {
                    "bom": str(p_c["Bom"]),
                    "regular": str(p_c["Regular"]),
                    "ruim": str(p_c["Ruim"]),
                    "pessimo": str(p_c["Péssimo"]),
                },
            }

            resumo_mes["contratos"][cid] = {
                "id": scope_id,
                "numero": meta["numero"],
                "empresa": meta["empresa"],
                "km_ini": meta["km_ini"],
                "km_fim": meta["km_fim"],
                "codigo_snv": meta["codigo_snv"],
                "snv_desc": meta["snv_desc"],
                "ext_vistoriada": d_c["ext_vistoriada"],
                "km_conceito": d_c["km_conceito"],
                "pct_conceito": p_c,
                "imagens_geradas": len(imagens_sec),
                "imagens": imagens_sec,
                "texto_consideracoes": texto_cons,
                "xlsx_gerado": str(xlsx_gerado),
            }

        if conn:
            now = datetime.datetime.now(datetime.timezone.utc).isoformat()
            rel_doc["atualizadoEm"] = now
            conn.execute(
                """
                INSERT INTO rt_docs (path, data, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(path) DO UPDATE SET
                    data = excluded.data,
                    updated_at = excluded.updated_at
                """,
                (doc_path, json.dumps(rel_doc, ensure_ascii=False), now),
            )
            conn.commit()

        resultados_meses.append(resumo_mes)

    if conn:
        conn.close()

    return {
        "ok": True,
        "pasta_origem": str(PRODUTO_8B_DIR),
        "pasta_gerados": str(pasta_gerados),
        "total_meses": len(resultados_meses),
        "meses": resultados_meses,
    }


def processar_pasta_padrao_8b(ym_filtro: str | None = None) -> dict:
    """Varre `Produto 8B/levantamentos_*.xlsx` e processa todos os meses (ou mantendo foco em ym_filtro)."""
    if not PRODUTO_8B_DIR.exists():
        return {"ok": False, "error": f"Pasta não encontrada: {PRODUTO_8B_DIR}"}
    files = sorted(PRODUTO_8B_DIR.glob("levantamentos_*.xlsx"))
    if not files:
        files = [f for f in sorted(PRODUTO_8B_DIR.glob("*.xlsx")) if not f.name.startswith("~$")]
    if not files:
        return {"ok": False, "error": f"Nenhuma planilha .xlsx encontrada em {PRODUTO_8B_DIR}"}
    res = processar_arquivos_icm_8b(files, salvar_no_banco=True)
    if ym_filtro:
        res["mes_atual"] = next((m for m in res["meses"] if m["ym"] == ym_filtro), None)
    return res


if __name__ == "__main__":
    out = processar_pasta_padrao_8b()
    print(json.dumps(out, indent=2, ensure_ascii=False))
