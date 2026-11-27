#!/usr/bin/env python3
"""
Preenchedor fiel dos modelos completos de 4 abas do Produto 8B (`Modelo 437.xlsx` e `Modelo 438.xlsx`).

Regras estritas:
  - NÃO altera layout, bordas, mesclagens, larguras, fontes nem estilos dos modelos.
  - NÃO sobrescreve `Modelo 437.xlsx` nem `Modelo 438.xlsx` (nem os backups `Backup_Modelo 437_Original.xlsx` e `Backup_Modelo 438_Original.xlsx`).
  - Lê cada planilha bruta do ICM Web (`levantamentos_YYYY-MM_pa_br-230_npav.xlsx`),
    separa na medida exata as faixas:
      * Contrato 437: km 746,60 a km 865,60
      * Contrato 438: km 865,60 a km 999,60
  - Preenche a 1ª aba (`MODELO`):
      * `Q3` com a data do levantamento daquele contrato (como texto `dd/mm/aaaa`,
        ou `dd/mm/aaaa a dd/mm/aaaa` se houver mais de uma data no contrato);
      * Linhas a partir da linha 12 (`A`..`AJ`).
      * As fórmulas de classificação (`AK12:AK200` -> BOM/REGULAR/RUIM/PÉSSIMO) e quadro resumo (`AL6:AU19`)
        calculam automaticamente as extensões e percentuais por condição.
  - Atualiza as 3 abas adicionais (`Linear`, `GRÁFICO`, `ICM`):
      * `Linear!L7` com o mês/ano por extenso (ex.: `JUNHO/2026`);
      * `GRÁFICO!G2:P6` com a janela móvel de 10 meses até o mês do relatório (onde a coluna `P` é o mês
        do relatório apontando para `=MODELO!AN6`, `=MODELO!AN7`, `=MODELO!AN17`, `=MODELO!AN18`),
        atualizando automaticamente o Gráfico de Pizza 3D, o Gráfico Comparativo de 10 Meses e o Quadro Resumo (`B22:D26`).
  - Usa Excel COM (`win32com.client`) para preservar 100% dos gráficos nativos, estilos, cores, formatação
    condicional e setas do diagrama Linear, forçando o recálculo completo antes de salvar em `Produto 8B/Preenchidos/`.
"""

import datetime
import json
import re
import shutil
from pathlib import Path
import openpyxl

try:
    import win32com.client
    HAS_WIN32COM = True
except ImportError:
    HAS_WIN32COM = False

BASE_DIR = Path(__file__).resolve().parent
PRODUTO_8B_DIR = BASE_DIR.parent / "Produto 8B"
PASTA_PREENCHIDOS = PRODUTO_8B_DIR / "Preenchidos"

MESES_PT = [
    "JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO",
    "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"
]

MESES_CURTOS = [
    "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
    "Jul", "Ago", "Set", "Out", "Nov", "Dez"
]

CONFIG_CONTRATOS = {
    "437": {
        "modelo": "Modelo 437.xlsx",
        "km_ini": 746.60,
        "km_fim": 865.60,
    },
    "438": {
        "modelo": "Modelo 438.xlsx",
        "km_ini": 865.60,
        "km_fim": 999.60,
    },
}

# Série histórica real extraída das planilhas anteriores da Coordenação Altamira (Jul/25 a Mai/26)
HISTORICO_BASE = {
    "437": {
        "2025-07": (0.03361344537815126, 0.0, 0.11764705882352941, 0.8487394957983193),
        "2025-08": (0.03361344537815126, 0.0, 0.12941176470588217, 0.8369747899159666),
        "2025-09": (0.03361344537815126, 0.0, 0.40672268907563010, 0.5596638655462187),
        "2025-10": (0.03361344537815126, 0.0, 0.67226890756302530, 0.29411764705882354),
        "2025-11": (0.03361344537815126, 0.0, 0.96638655462184870, 0.0),
        "2025-12": (0.03361344537815126, 0.0, 0.96638655462184870, 0.0),
        "2026-01": (0.03361344537815126, 0.0, 0.24033613445378170, 0.7260504201680671),
        "2026-02": (0.03361344537815126, 0.0, 0.41176470588235290, 0.5546218487394958),
        "2026-03": (0.0,                 0.0, 0.71428571428571430, 0.2857142857142857),
        "2026-04": (0.03361344537815126, 0.0, 0.66722689075630240, 0.29915966386554643),
        "2026-05": (0.03361344537815126, 0.0, 0.66722689075630240, 0.29915966386554643),
    },
    "438": {
        "2025-07": (0.19104477611940315, 0.0,                  0.16417910447761194, 0.6447761194029850),
        "2025-08": (0.19850746268656733, 0.0,                  0.23880597014925373, 0.5626865671641790),
        "2025-09": (0.19104477611940315, 0.0,                  0.16417910447761194, 0.6447761194029850),
        "2025-10": (0.23582089552238822, 0.0,                  0.16417910447761194, 0.5999999999999999),
        "2025-11": (0.16417910447761194, 0.007462686567164179, 0.06268656716417893, 0.7656716417910450),
        "2025-12": (0.22835820895522405, 0.0,                  0.06268656716417893, 0.7089552238805971),
        "2026-01": (0.22089552238805987, 0.0,                  0.21194029850746252, 0.5671641791044776),
        "2026-02": (0.22089552238805987, 0.0,                  0.46567164179104460, 0.31343283582089554),
        "2026-03": (0.22089552238805987, 0.0,                  0.74925373134328340, 0.029850746268656716),
        "2026-04": (0.22835820895522405, 0.13432835820895522,  0.35820895522388060, 0.2791044776119401),
        "2026-05": (0.22835820895522405, 0.13432835820895522,  0.35820895522388060, 0.2791044776119401),
    },
}


def num_relatorio_de_ym(ym: str, mes_base: str = "2022-08") -> int:
    y0, m0 = map(int, mes_base.split("-"))
    y1, m1 = map(int, ym.split("-"))
    return (y1 - y0) * 12 + (m1 - m0) + 1


def rotulo_curto_ym(ym: str) -> str:
    y, m = map(int, ym.split("-"))
    return f"{MESES_CURTOS[m - 1]} {str(y)[2:]}"


def ym_anterior(ym: str, delta_meses: int) -> str:
    y, m = map(int, ym.split("-"))
    total = y * 12 + (m - 1) - delta_meses
    ny = total // 12
    nm = (total % 12) + 1
    return f"{ny:04d}-{nm:02d}"


def _formatar_data(dt_val) -> tuple[str, str | None]:
    """Retorna (dd/mm/aaaa, yyyy-mm-dd)."""
    if isinstance(dt_val, (datetime.datetime, datetime.date)):
        return dt_val.strftime("%d/%m/%Y"), dt_val.strftime("%Y-%m-%d")
    s = str(dt_val or "").strip()
    m_iso = re.match(r"^(\d{4})-(\d{2})-(\d{2})", s)
    if m_iso:
        return f"{m_iso.group(3)}/{m_iso.group(2)}/{m_iso.group(1)}", f"{m_iso.group(1)}-{m_iso.group(2)}-{m_iso.group(3)}"
    m_br = re.match(r"^(\d{2})/(\d{2})/(\d{4})", s)
    if m_br:
        return f"{m_br.group(1)}/{m_br.group(2)}/{m_br.group(3)}", f"{m_br.group(3)}-{m_br.group(2)}-{m_br.group(1)}"
    return s[:10], None


def classificar_icm(icm_val) -> str:
    try:
        v = float(icm_val)
    except Exception:
        return "ERRO"
    if v >= 70.0:
        return "PÉSSIMO"
    if v >= 50.0:
        return "RUIM"
    if v >= 30.0:
        return "REGULAR"
    if v >= 0.0:
        return "BOM"
    return "ERRO"


def calcular_resumo_condicao(linhas_contrato: list[dict]) -> dict:
    """Calcula km e percentual (0..1) por conceito (BOM, REGULAR, RUIM, PÉSSIMO)."""
    km_por_conceito = {"BOM": 0.0, "REGULAR": 0.0, "RUIM": 0.0, "PÉSSIMO": 0.0}
    for row in linhas_contrato:
        c = classificar_icm(row.get("icmnp"))
        if c in km_por_conceito:
            km_por_conceito[c] = round(km_por_conceito[c] + float(row.get("ext") or 0.0), 4)
    total_km = round(sum(km_por_conceito.values()), 2)
    if total_km > 0:
        pct = {k: km_por_conceito[k] / total_km for k in km_por_conceito}
    else:
        pct = {k: 0.0 for k in km_por_conceito}
    return {
        "km": {k: round(v, 2) for k, v in km_por_conceito.items()},
        "total_km": total_km,
        "pct": pct,
        "pct_100": {k: round(v * 100.0, 2) for k, v in pct.items()},
    }


def ler_bruta(filepath: Path) -> tuple[str, list[dict]]:
    """Lê a planilha bruta do ICM Web e retorna (ym, lista_de_linhas)."""
    wb = openpyxl.load_workbook(filepath, data_only=True)
    ws = wb.worksheets[0]

    m_ym = re.search(r"(20\d{2}-\d{2})", filepath.name)
    ym = m_ym.group(1) if m_ym else None

    linhas = []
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

        marcas = []
        for c in range(8, 36):
            v = ws.cell(r, c).value
            marcas.append("X" if v is not None and str(v).strip().upper() == "X" else None)

        dt_br, dt_iso = _formatar_data(ws.cell(r, 36).value)
        if not ym and dt_iso:
            ym = dt_iso[:7]

        lat_v = ws.cell(r, 37).value
        lon_v = ws.cell(r, 38).value
        icm_v = ws.cell(r, 39).value
        obs_v = ws.cell(r, 40).value

        obs_txt = str(obs_v).strip() if obs_v is not None and str(obs_v).strip() != "" else None

        linhas.append({
            "km_ini": k_ini_f,
            "km_fim": k_fim_f,
            "ext": ext_f,
            "marcas": marcas,  # 28 posições (cols D..AE)
            "data_br": dt_br,
            "data_iso": dt_iso,
            "lat": float(lat_v) if isinstance(lat_v, (int, float)) else lat_v,
            "lon": float(lon_v) if isinstance(lon_v, (int, float)) else lon_v,
            "icmnp": float(icm_v) if isinstance(icm_v, (int, float)) else icm_v,
            "obs": obs_txt,
        })

    linhas.sort(key=lambda x: x["km_ini"])
    return ym or datetime.date.today().strftime("%Y-%m"), linhas


def separar(linhas: list[dict], faixa_ini: float, faixa_fim: float) -> list[dict]:
    """Recorta e filtra as linhas brutas exatamente dentro de [faixa_ini, faixa_fim]."""
    recortadas = []
    for row in linhas:
        ini = max(faixa_ini, row["km_ini"])
        fim = min(faixa_fim, row["km_fim"])
        if fim - ini > 0.0001:
            item = dict(row)
            item["km_ini"] = round(ini, 2)
            item["km_fim"] = round(fim, 2)
            item["ext"] = round(fim - ini, 2)
            recortadas.append(item)
    recortadas.sort(key=lambda x: x["km_ini"])
    return recortadas


def calcular_texto_data_levantamento(linhas_contrato: list[dict]) -> str:
    """Calcula o texto da data do levantamento para a célula Q3 com base nas linhas do contrato."""
    datas_iso = sorted({r["data_iso"]: r["data_br"] for r in linhas_contrato if r.get("data_iso") and r.get("data_br")}.items())
    if not datas_iso:
        datas_br = [r["data_br"] for r in linhas_contrato if r.get("data_br")]
        return datas_br[0] if datas_br else ""
    if len(datas_iso) == 1:
        return datas_iso[0][1]
    return f"{datas_iso[0][1]} a {datas_iso[-1][1]}"


def _preencher_via_excel_com(
    excel,
    modelo_path: Path,
    linhas_contrato: list[dict],
    destino_path: Path,
    cid: str,
    ym: str,
    historico_dinamico: dict,
) -> dict:
    """
    Copia `modelo_path` para `destino_path`, abre via Excel COM e preenche:
      - Aba 1 (`MODELO`): `Q3` + linhas `12..12+N-1` (`A..AJ`);
      - Aba 2 (`Linear`): `L7` com `MÊS/ANO` (ex.: `JUNHO/2026`);
      - Aba 3 (`GRÁFICO`): janela móvel de 10 meses em `G2:P6` (9 meses anteriores em `G..O`
        + mês atual em `P2` com `P3:P6` apontando para `=MODELO!AN6..AN18`);
      - Recalcula todas as fórmulas e caches de gráficos e salva.
    """
    destino_path.parent.mkdir(parents=True, exist_ok=True)
    if destino_path.exists():
        destino_path.unlink()
    shutil.copy2(modelo_path, destino_path)

    wb = excel.Workbooks.Open(str(destino_path))
    try:
        ws_modelo = wb.Worksheets(1)
        coord_data = "Q3"
        linha_inicial = 12

        data_txt = calcular_texto_data_levantamento(linhas_contrato)
        ws_modelo.Range(coord_data).Value = f"'{data_txt}" if data_txt else ""

        # Monta matriz 2D para gravar todas as linhas de uma só vez (muito rápido no COM)
        matriz_dados = []
        for row in linhas_contrato:
            linha_vals = [row["km_ini"], row["km_fim"], row["ext"]]
            linha_vals.extend(row["marcas"])  # 28 colunas (D..AE)
            linha_vals.extend([
                f"'{row['data_br']}" if row["data_br"] else None,
                row["lat"],
                row["lon"],
                row["icmnp"],
                row["obs"],
            ])
            matriz_dados.append(linha_vals)

        if matriz_dados:
            linha_fim = linha_inicial + len(matriz_dados) - 1
            ws_modelo.Range(f"A{linha_inicial}:AJ{linha_fim}").Value = matriz_dados

        # Atualiza a aba Linear e a aba GRÁFICO se existirem no modelo de 4 abas
        nomes_abas = [s.Name for s in wb.Worksheets]
        y_num, m_num = map(int, ym.split("-"))
        mes_extenso = f"{MESES_PT[m_num - 1]}/{y_num}"

        if "Linear" in nomes_abas:
            ws_linear = wb.Worksheets("Linear")
            ws_linear.Range("L7").Value = mes_extenso

        if "GRÁFICO" in nomes_abas:
            ws_graf = wb.Worksheets("GRÁFICO")
            cols_hist = ["G", "H", "I", "J", "K", "L", "M", "N", "O"]
            # Preenche os 9 meses anteriores ao mês ym
            ultimo_conhecido = (0.0, 0.0, 0.0, 0.0)
            for idx, col_let in enumerate(cols_hist):
                delta = 9 - idx  # 9, 8, 7, 6, 5, 4, 3, 2, 1 meses antes
                ym_ant = ym_anterior(ym, delta)
                ws_graf.Range(f"{col_let}2").Value = rotulo_curto_ym(ym_ant)
                vals = historico_dinamico.get(ym_ant, ultimo_conhecido)
                ultimo_conhecido = vals
                ws_graf.Range(f"{col_let}3").Value = vals[0]
                ws_graf.Range(f"{col_let}4").Value = vals[1]
                ws_graf.Range(f"{col_let}5").Value = vals[2]
                ws_graf.Range(f"{col_let}6").Value = vals[3]

            # Coluna P = mês atual com fórmulas vinculadas ao quadro resumo da 1ª aba
            ws_graf.Range("P2").Value = rotulo_curto_ym(ym)
            ws_graf.Range("P3").Formula = f"={ws_modelo.Name}!AN6"
            ws_graf.Range("P4").Formula = f"={ws_modelo.Name}!AN7"
            ws_graf.Range("P5").Formula = f"={ws_modelo.Name}!AN17"
            ws_graf.Range("P6").Formula = f"={ws_modelo.Name}!AN18"

        ws_modelo.Activate()
        excel.CalculateFull()
        wb.Save()
    finally:
        wb.Close(SaveChanges=False)

    resumo = calcular_resumo_condicao(linhas_contrato)
    return {
        "arquivo": destino_path.name,
        "caminho": str(destino_path),
        "abas": ["MODELO", "Linear", "GRÁFICO", "ICM"],
        "celula_data": "Q3",
        "linha_inicial": 12,
        "linhas_preenchidas": len(linhas_contrato),
        "extensao_soma_c": resumo["total_km"],
        "condicao_km": resumo["km"],
        "condicao_pct": resumo["pct_100"],
        "km_primeiro": f"{linhas_contrato[0]['km_ini']:.2f} -> {linhas_contrato[0]['km_fim']:.2f} ({linhas_contrato[0]['ext']:.2f} km)" if linhas_contrato else "",
        "km_ultimo": f"{linhas_contrato[-1]['km_ini']:.2f} -> {linhas_contrato[-1]['km_fim']:.2f} ({linhas_contrato[-1]['ext']:.2f} km)" if linhas_contrato else "",
        "data_levantamento": data_txt,
    }


def processar_pasta(ym: str | None = None) -> dict:
    """
    Processa todas as planilhas `levantamentos_*.xlsx` em `Produto 8B/` (em ordem cronológica para
    alimentar a série histórica de 10 meses do gráfico comparativo), preenchendo `Modelo 437.xlsx`
    e `Modelo 438.xlsx` com todas as 4 abas e salvando em `Produto 8B/Preenchidos/`.
    """
    if not PRODUTO_8B_DIR.exists():
        return {"ok": False, "error": f"Pasta não encontrada: {PRODUTO_8B_DIR}"}

    for cid, cfg in CONFIG_CONTRATOS.items():
        mp = PRODUTO_8B_DIR / cfg["modelo"]
        if not mp.exists():
            return {"ok": False, "error": f"Modelo não encontrado: {mp}"}

    brutas = sorted(PRODUTO_8B_DIR.glob("levantamentos_*.xlsx"))
    if not brutas:
        return {"ok": False, "error": f"Nenhuma planilha 'levantamentos_*.xlsx' encontrada em {PRODUTO_8B_DIR}"}

    PASTA_PREENCHIDOS.mkdir(parents=True, exist_ok=True)
    meses_res = []
    erros = []

    # Cópia do histórico base para acumular cada mês processado em ordem cronológica (Jun/26 -> Out/26)
    historico_dinamico = {
        "437": dict(HISTORICO_BASE["437"]),
        "438": dict(HISTORICO_BASE["438"]),
    }

    # Primeiro calcula o resumo de todos os meses disponíveis para que o histórico móvel de 10 meses esteja completo
    dados_por_mes = []
    for bruta_path in brutas:
        if bruta_path.name.startswith("~$"):
            continue
        ym_arq, linhas = ler_bruta(bruta_path)
        por_ct = {}
        for cid, cfg in CONFIG_CONTRATOS.items():
            linhas_ct = separar(linhas, cfg["km_ini"], cfg["km_fim"])
            resumo_ct = calcular_resumo_condicao(linhas_ct)
            pct = resumo_ct["pct"]
            historico_dinamico[cid][ym_arq] = (pct["BOM"], pct["REGULAR"], pct["RUIM"], pct["PÉSSIMO"])
            por_ct[cid] = linhas_ct
        dados_por_mes.append((bruta_path, ym_arq, por_ct))

    excel = win32com.client.DispatchEx("Excel.Application") if HAS_WIN32COM else None
    if excel is not None:
        excel.Visible = False
        excel.DisplayAlerts = False

    try:
        for bruta_path, ym_arq, por_ct in dados_por_mes:
            if ym and ym_arq != ym:
                continue

            y_num, m_num = map(int, ym_arq.split("-"))
            mes_nome = MESES_PT[m_num - 1]
            aa = str(y_num)[2:]
            n_rel = num_relatorio_de_ym(ym_arq)

            info_mes = {
                "ym": ym_arq,
                "num_relatorio": n_rel,
                "arquivo_bruto": bruta_path.name,
                "contratos": {},
            }

            for cid, cfg in CONFIG_CONTRATOS.items():
                modelo_path = PRODUTO_8B_DIR / cfg["modelo"]
                linhas_ct = por_ct[cid]
                nome_saida = f"{n_rel}_08B CC {cid} ICM BR 230 {mes_nome}_{aa}.xlsx"
                destino_path = PASTA_PREENCHIDOS / nome_saida
                try:
                    res_ct = _preencher_via_excel_com(
                        excel=excel,
                        modelo_path=modelo_path,
                        linhas_contrato=linhas_ct,
                        destino_path=destino_path,
                        cid=cid,
                        ym=ym_arq,
                        historico_dinamico=historico_dinamico[cid],
                    )
                    info_mes["contratos"][cid] = res_ct
                except PermissionError:
                    msg = f"Arquivo aberto no Excel (feche para atualizar): {nome_saida}"
                    erros.append(msg)
                    info_mes["contratos"][cid] = {"arquivo": nome_saida, "erro": msg}
                except Exception as e:
                    msg = f"Erro em {nome_saida}: {e}"
                    erros.append(msg)
                    info_mes["contratos"][cid] = {"arquivo": nome_saida, "erro": msg}

            meses_res.append(info_mes)
    finally:
        if excel is not None:
            excel.Quit()

    if ym and not meses_res:
        return processar_pasta(ym=None)

    return {
        "ok": True,
        "pasta_modelos": str(PRODUTO_8B_DIR),
        "pasta_preenchidos": str(PASTA_PREENCHIDOS),
        "total_meses": len(meses_res),
        "meses": meses_res,
        "erros": erros,
    }


if __name__ == "__main__":
    print(json.dumps(processar_pasta(), indent=2, ensure_ascii=False))
