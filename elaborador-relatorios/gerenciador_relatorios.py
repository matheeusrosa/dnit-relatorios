#!/usr/bin/env python3
"""
Motor do Gerenciador de Relatórios (Estilo GitHub Activity & Matriz de Produtos)
para o Elaborador / Gerenciador de Relatórios RT (Contrato 02 00393/2022 - UL Altamira).

Vasculha (leva alguns segundos; o resultado fica guardado) e unifica:
  1. Relatórios Mensais por Produto (`09 - RELATÓRIO MENSAL - ATM/PRODUTO ...`):
     - Mensais Recorrentes: RT-01, RT-02, RT-05A, RT-05B, RT-06, RT-07, RT-08A, RT-08B
     - Produtos Especializados / Por Demanda: RT-09, RT-13, RT-14A, RT-14C, RT-14D, RT-14E, RT-15C, RT-17B, RT-17C, RT-17D, RT-18A
  2. Pacotes Finais de Medição (`RELÁTORIOS PRONTOS PARA ENTREGA/1ª MP em diante`)
  3. Relatórios Semanais da UL (`01 - RELATÓRIO SEMANAL/00_2022 .. 00_2026`)
  4. Planilhas Preenchidas do ICMNP (`Produto 8B/Preenchidos`)
  5. Rascunhos e Relatórios Salvos no Banco Local do Elaborador (`data_local/rt_local.db`)

Gera:
  - `arquivos`: cada arquivo encontrado, uma única vez (a tela monta o mapa de dias estilo GitHub)
  - `competencias`: grade das medições (1ª = `2022-08`) até o último mês encerrado × todos os tipos,
    com o status de cada célula (`entregue`, `completo`, `parcial`, `rascunho`, `pendente`)
  - `catalogo`: resumo por tipo de relatório (total feitos, com PDF, com Word, última atualização, cobertura)
  - `rascunhos`: relatórios salvos no banco local do Elaborador
"""

import datetime
import json
import os
import re
import sqlite3
import threading
import time
import unicodedata
from functools import lru_cache
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_LOCAL_DIR = BASE_DIR / "data_local"
RT_LOCAL_DB = DATA_LOCAL_DIR / "rt_local.db"
LOCAL_8B_PREENCHIDOS = BASE_DIR.parent / "Produto 8B" / "Preenchidos"

ONEDRIVE_ROOT = Path.home() / "OneDrive" / "COORDENAÇÃO ALTAMIRA"
ENG_ROOT = ONEDRIVE_ROOT / "2 - ENGENHARIA"
REL_MENSAL_ROOT = ENG_ROOT / "09 - RELATÓRIO MENSAL - ATM"
PRONTOS_ENTREGA_ROOT = REL_MENSAL_ROOT / "RELÁTORIOS PRONTOS PARA ENTREGA"
REL_SEMANAL_ROOT = ENG_ROOT / "01 - RELATÓRIO SEMANAL"

# Catálogo oficial de todos os tipos de relatório gerenciados
TIPOS_RELATORIO = [
    {"code": "01",  "label": "RT-01",  "nome": "Coordenação Geral",                                   "grupo": "Mensal Recorrente", "folder": "Relatório RT 01", "cor": "#2d8a2e"},
    {"code": "02",  "label": "RT-02",  "nome": "Acompanhamento Técnico, Ambiental e Controle",        "grupo": "Mensal Recorrente", "folder": "PRODUTO RT 02",   "cor": "#1d4ed8"},
    {"code": "05A", "label": "RT-05A", "nome": "Conservação — Rodovias Pavimentadas",                 "grupo": "Mensal Recorrente", "folder": "PRODUTO 5A",      "cor": "#0f766e"},
    {"code": "05B", "label": "RT-05B", "nome": "Conservação — Rodovias Não Pavimentadas",             "grupo": "Mensal Recorrente", "folder": "PRODUTO 5B",      "cor": "#b45309"},
    {"code": "06",  "label": "RT-06",  "nome": "Sinalização e Segurança Rodoviária (BR-Legal)",       "grupo": "Mensal Recorrente", "folder": "PRODUTO 6",       "cor": "#4f46e5"},
    {"code": "07",  "label": "RT-07",  "nome": "Supervisão e Reabilitação de OAE (Pontes)",           "grupo": "Mensal Recorrente", "folder": "PRODUTO 7",       "cor": "#0369a1"},
    {"code": "08A", "label": "RT-08A", "nome": "Levantamento ICM — Malha Pavimentada",                "grupo": "Mensal Recorrente", "folder": "PRODUTO 8A",      "cor": "#15803d"},
    {"code": "08B", "label": "RT-08B", "nome": "Levantamento ICMNP — Malha Não Pavimentada",          "grupo": "Mensal Recorrente", "folder": "PRODUTO 8B",      "cor": "#c2410c"},
    {"code": "SEM", "label": "SEMANAL","nome": "Relatórios Semanais da Unidade Local",                "grupo": "Acompanhamento UL", "folder": "01 - RELATÓRIO SEMANAL", "cor": "#7c3aed"},
    {"code": "09",  "label": "RT-09",  "nome": "Inspeção e Anteprojeto de OAE (PROARTE)",             "grupo": "Especial / Demanda","folder": "PRODUTO 9",       "cor": "#be123c"},
    {"code": "13",  "label": "RT-13",  "nome": "Levantamentos Topográficos e Aerofotogramétricos",    "grupo": "Especial / Demanda","folder": "PRODUTO 13",      "cor": "#6d28d9"},
    {"code": "14A", "label": "RT-14A", "nome": "Inspeção Extraordinária de Emergência (Pontes SGO)",  "grupo": "Especial / Demanda","folder": "PRODUTO 14A",     "cor": "#dc2626"},
    {"code": "14C", "label": "RT-14C", "nome": "Supervisão de Obras de Contenções",                   "grupo": "Especial / Demanda","folder": "PRODUTO 14C",     "cor": "#ea580c"},
    {"code": "14D", "label": "RT-14D", "nome": "Supervisão de Obras Geotécnicas",                     "grupo": "Especial / Demanda","folder": "PRODUTO 14D",     "cor": "#d97706"},
    {"code": "14E", "label": "RT-14E", "nome": "Supervisão de Obras de Pontos Críticos / Emergência", "grupo": "Especial / Demanda","folder": "PRODUTO 14E",     "cor": "#b91c1c"},
    {"code": "15C", "label": "RT-15C", "nome": "Solução de Erosões de Encostas e Taludes",            "grupo": "Especial / Demanda","folder": "PRODUTO 15C",     "cor": "#0d9488"},
    {"code": "17B", "label": "RT-17B", "nome": "Estudos Topográficos p/ Pontos Críticos e Pontes",    "grupo": "Especial / Demanda","folder": "PRODUTO 17B",     "cor": "#2563eb"},
    {"code": "17C", "label": "RT-17C", "nome": "Projeto Topográfico de Erosão",                       "grupo": "Especial / Demanda","folder": "PRODUTO 17C",     "cor": "#4338ca"},
    {"code": "17D", "label": "RT-17D", "nome": "Estudo Geológico e Geotécnico de Erosão",             "grupo": "Especial / Demanda","folder": "PRODUTO 17D",     "cor": "#9333ea"},
    {"code": "18A", "label": "RT-18A", "nome": "Relatório Técnico Especial — Produto 18A",            "grupo": "Especial / Demanda","folder": "PRODUTO 18A",     "cor": "#475569"},
]

MESES_MAP = {
    "JANEIRO": 1, "JAN": 1,
    "FEVEREIRO": 2, "FEV": 2,
    "MARCO": 3, "MAR": 3,
    "ABRIL": 4, "ABR": 4,
    "MAIO": 5, "MAI": 5,
    "JUNHO": 6, "JUN": 6,
    "JULHO": 7, "JUL": 7,
    "AGOSTO": 8, "AGO": 8,
    "SETEMBRO": 9, "SET": 9,
    "OUTUBRO": 10, "OUT": 10,
    "NOVEMBRO": 11, "NOV": 11,
    "DEZEMBRO": 12, "DEZ": 12,
}

MESES_NOMES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]
MESES_NOMES_FULL = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]

# Subpastas de insumos pesados (fotos brutas, DIPs etc.) que NÃO são relatórios finais, para manter o scan em <0.3s
SKIP_SUBDIRS = {
    "FOTOS PONTES", "RDO - CC 393", "1.FICHA DE AVALIAÇÃO TECNICA", "2. CHECK LIST GERAL",
    "3. DRENAGEM", "4. AMBIENTAL", "5. BOLETIM DE DESEMPENHO", "6. QUADRO COMPARATIVO",
    "7. PLUVIOMETRIA E CRUVA S", "ORIGINAIS", "ATIVIDADES", "CARTAS", "COM 731", "DIP",
    "FOTOS", "PLANILHAS",
}

_CACHE = {"ts": 0.0, "data": None}
_TRAVA = threading.Lock()
VALIDADE_INDICE_S = 120


@lru_cache(maxsize=8192)
def _norm(txt: str) -> str:
    s = str(txt or "")
    if not s.isascii():
        s = "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")
    return s.upper().strip()


def ym_from_med(med_num: int) -> str:
    total = (2022 * 12 + 7) + (med_num - 1)
    y = total // 12
    m = (total % 12) + 1
    return f"{y:04d}-{m:02d}"


def med_from_ym(ym: str) -> int:
    try:
        y, m = map(int, ym.split("-"))
        return (y - 2022) * 12 + (m - 8) + 1
    except Exception:
        return 0


# Nomes de mês do mais longo para o mais curto, com as expressões já compiladas
_MESES_RE = [
    (
        num,
        re.compile(rf"(?:^|[^A-Z]){tok}[\s._/-]*(202[2-7]|\d{{2}})(?:[^0-9]|$)"),  # AGO-22, AGOSTO - 2025
        re.compile(rf"(?:^|[^A-Z]){tok}(?:[^A-Z]|$)"),                            # mês sozinho
    )
    for tok, num in sorted(MESES_MAP.items(), key=lambda x: -len(x[0]))
]


@lru_cache(maxsize=16384)
def infer_ym_and_med(fname: str, parent_str: str) -> tuple[str | None, int | None]:
    """Extrai (YYYY-MM, num_medicao) do nome do arquivo ou de sua pasta pai."""
    u = _norm(fname)
    up = _norm(parent_str)

    # 1. Tenta detectar ano explícito na pasta tipo 00_2022 .. 00_2026
    folder_year = None
    my = re.search(r"00_(202[2-7])", up)
    if my:
        folder_year = int(my.group(1))

    # 2. Tenta detectar mês + ano no nome do arquivo (ex.: AGO-22, MAIO-23, JUNHO_26, Abril - 2025, 08-22)
    for m_num, com_ano, sozinho in _MESES_RE:
        m_match = com_ano.search(u)
        if m_match:
            yr_raw = int(m_match.group(1))
            yr = (2000 + yr_raw) if yr_raw < 100 else yr_raw
            if 2022 <= yr <= 2027:
                ym = f"{yr:04d}-{m_num:02d}"
                med = med_from_ym(ym)
                if 1 <= med <= 60:
                    return ym, med

        # Se a pasta já tem o ano (ex: 00_2026/04_ABRIL ou arquivo com nome do mês dentro de 00_2024)
        if folder_year and sozinho.search(u + " " + up):
            ym = f"{folder_year:04d}-{m_num:02d}"
            med = med_from_ym(ym)
            if 1 <= med <= 60:
                return ym, med

    # 3. Tenta formato numérico MM-YY ou YYYY-MM (ex: 08-22, 2026-06)
    m_iso = re.search(r"(202[2-7])-(0[1-9]|1[0-2])", u)
    if m_iso:
        ym = f"{m_iso.group(1)}-{m_iso.group(2)}"
        med = med_from_ym(ym)
        if 1 <= med <= 60:
            return ym, med

    # 4. Tenta número da medição explícito no início do arquivo ou pasta (ex: "47_08B...", "21º_MED...", "14ª MP - SET.23")
    m_med = re.search(r"(?:^|[/\\_\s-])([1-5]?\d)[ªº°]?\s*(?:MP|MED|R\.|REL|-\s*CME|_08B|_PROD|_CC)", u + " " + up)
    if not m_med:
        m_med = re.match(r"^([1-5]?\d)(?:[ªº°_\s-]|$)", u)
    if m_med:
        med = int(m_med.group(1))
        if 1 <= med <= 55:
            ym = ym_from_med(med)
            if folder_year and int(ym[:4]) != folder_year:
                pass
            else:
                return ym, med

    # 5. Fallback para pasta com ano + mês na subpasta (ex: 00_2026/03_MARÇO)
    if folder_year:
        for m_num, _, sozinho in _MESES_RE:
            if sozinho.search(up):
                ym = f"{folder_year:04d}-{m_num:02d}"
                med = med_from_ym(ym)
                if 1 <= med <= 60:
                    return ym, med

    return None, None


def infer_prod_from_delivery_file(fname: str, rel_path: str) -> str | None:
    """Identifica o código do produto dentro da pasta RELÁTORIOS PRONTOS PARA ENTREGA."""
    u = _norm(rel_path)
    for code in ["05A", "05B", "08A", "08B", "14A", "14C", "14D", "14E", "15C", "17B", "17C", "17D", "18A", "01", "02", "06", "07", "09", "13"]:
        c_short = code.lstrip("0")
        if re.search(rf"(?:PRODUTO|PROD\.?|RT)[-_\s]*0?{c_short}(?:[^0-9A-Z]|$)", u):
            return code
        if re.search(rf"(?:^|[_/\s-])0?{c_short}_393", u):
            return code
    return None


def scan_gerenciador(register_file_fn=None, force: bool = False) -> dict:
    """Índice dos relatórios. Vasculhar o OneDrive leva segundos, então responde com o índice
    guardado e, se ele estiver velho, atualiza em segundo plano. force=True espera a leitura nova."""
    if force or _CACHE["data"] is None:
        pedido = time.time()
        with _TRAVA:
            # outra chamada pode ter acabado de ler enquanto esta esperava a vez
            if _CACHE["data"] is None or (force and _CACHE["ts"] < pedido):
                return _vasculhar(register_file_fn)
            return _CACHE["data"]
    if time.time() - _CACHE["ts"] > VALIDADE_INDICE_S and not _TRAVA.locked():
        threading.Thread(target=_atualizar, args=(register_file_fn,), daemon=True).start()
    return _CACHE["data"]


def _atualizar(register_file_fn):
    if not _TRAVA.acquire(blocking=False):
        return
    try:
        _vasculhar(register_file_fn)
    except Exception as e:
        print("Gerenciador: falha ao atualizar o índice:", e)
    finally:
        _TRAVA.release()


def _arquivos(pasta):
    """Todos os arquivos abaixo da pasta. A data e o tamanho vêm da própria listagem, sem nova consulta."""
    pilha = [str(pasta)]
    while pilha:
        try:
            with os.scandir(pilha.pop()) as it:
                itens = list(it)
        except OSError:
            continue
        for item in itens:
            if item.is_dir(follow_symlinks=False):
                pilha.append(item.path)
            elif item.is_file():
                yield item


def _extensao(nome: str) -> str:
    return os.path.splitext(nome)[1].lower()


def ultima_medicao(hoje: datetime.date, pacotes: dict) -> int:
    """A matriz vai até o último mês encerrado (ou além, se já houver pacote de entrega), no máximo 60."""
    fechada = med_from_ym(f"{hoje.year:04d}-{hoje.month:02d}") - 1
    return min(60, max([fechada, 1, *(p["med"] for p in pacotes.values())]))


def _vasculhar(register_file_fn=None) -> dict:
    t0 = now_ts = time.time()
    arquivos_indexados = []

    def add_file(item, code: str, origem: str, is_entrega: bool = False):
        try:
            st = item.stat()
        except OSError:
            return
        caminho = os.fspath(item)
        nome = os.path.basename(caminho)
        mtime_dt = datetime.datetime.fromtimestamp(st.st_mtime)
        ym, med = infer_ym_and_med(nome, os.path.dirname(caminho))
        if not ym and mtime_dt.year >= 2022:
            ym_guess = f"{mtime_dt.year:04d}-{mtime_dt.month:02d}"
            med_guess = med_from_ym(ym_guess)
            if 1 <= med_guess <= 55:
                ym, med = ym_guess, med_guess

        arquivos_indexados.append({
            "id": register_file_fn(Path(caminho)) if register_file_fn else "",
            "name": nome,
            "path": caminho,
            "prod": code,
            "origem": origem,
            "is_entrega": is_entrega,
            "ext": _extensao(nome).lstrip("."),
            "size_mb": round(st.st_size / (1024 * 1024), 2),
            "day": mtime_dt.strftime("%Y-%m-%d"),
            "mtime_br": mtime_dt.strftime("%d/%m/%Y %H:%M"),
            "ym": ym,
            "med": med,
        })

    # 1. Vasculha as pastas de cada Produto em 09 - RELATÓRIO MENSAL - ATM
    VALID_EXTS = {".docx", ".doc", ".pdf", ".xlsx", ".rar", ".zip"}
    for tp in TIPOS_RELATORIO:
        code = tp["code"]
        if code == "SEM":
            continue
        p_dir = REL_MENSAL_ROOT / tp["folder"]
        if not p_dir.exists():
            continue

        # Lê arquivos na raiz do produto + pastas 00_2022..00_2026 (pulando subpastas de fotos brutas)
        with os.scandir(p_dir) as it:
            raiz = list(it)
        for item in raiz:
            if item.is_file():
                if not item.name.startswith("~$") and _extensao(item.name) in VALID_EXTS:
                    add_file(item, code, f"OneDrive · {tp['folder']}")
            elif item.is_dir() and _norm(item.name) not in SKIP_SUBDIRS:
                origem = f"OneDrive · {tp['folder']}/{item.name}"
                for subf in _arquivos(item.path):
                    ext = _extensao(subf.name)
                    if subf.name.startswith("~$") or ext not in VALID_EXTS:
                        continue
                    # Evita indexar centenas de fotos ou anexos soltos se não forem relatórios
                    if ext != ".xlsx" or (code == "08B" and "ICM" in _norm(subf.name)):
                        add_file(subf, code, origem)

    # 2. Vasculha RELÁTORIOS PRONTOS PARA ENTREGA (1ª MP em diante)
    pacotes_entrega = {}
    if PRONTOS_ENTREGA_ROOT.exists():
        for d in sorted(PRONTOS_ENTREGA_ROOT.iterdir()):
            if not d.is_dir():
                continue
            m_mp = re.match(r"^(\d{1,2})[ªº°\s]", d.name)
            if not m_mp:
                continue
            med_n = int(m_mp.group(1))
            ym_mp = ym_from_med(med_n)
            arqs_mp = [f for f in _arquivos(d) if not f.name.startswith("~$") and _extensao(f.name) in VALID_EXTS]
            pacotes_entrega[ym_mp] = {
                "med": med_n,
                "ym": ym_mp,
                "folder_name": d.name,
                "folder_path": str(d),
                "total_files": len(arqs_mp),
                "has_rar": any(_extensao(f.name) in (".rar", ".zip") for f in arqs_mp),
            }
            for ef in arqs_mp:
                rel_p = os.path.relpath(ef.path, d)
                p_code = infer_prod_from_delivery_file(ef.name, rel_p)
                if p_code:
                    add_file(ef, p_code, f"Entrega Final · {d.name}", is_entrega=True)
                elif _extensao(ef.name) in (".rar", ".zip"):
                    # Pacote consolidado da medição (conta na atividade do dia e marca pacote entregue)
                    add_file(ef, "PACOTE", f"Pacote Consolidado · {d.name}", is_entrega=True)

    # 3. Vasculha 01 - RELATÓRIO SEMANAL (00_2022 .. 00_2026)
    if REL_SEMANAL_ROOT.exists():
        for item in _arquivos(REL_SEMANAL_ROOT):
            if not item.name.startswith("~$") and _extensao(item.name) in (".pdf", ".docx", ".doc"):
                add_file(item, "SEM", "OneDrive · Relatório Semanal")

    # 4. Vasculha Produto 8B/Preenchidos (planilhas 4 abas geradas pelo nosso motor)
    if LOCAL_8B_PREENCHIDOS.exists():
        for f in sorted(LOCAL_8B_PREENCHIDOS.glob("*.xlsx")):
            if not f.name.startswith("~$"):
                add_file(f, "08B", "Workspace Local · Produto 8B/Preenchidos")

    # 5. Lê os relatórios salvos no banco local do Elaborador RT (`rt_local.db`)
    rascunhos_db = {}
    if RT_LOCAL_DB.exists():
        try:
            con = sqlite3.connect(str(RT_LOCAL_DB), timeout=10)
            try:
                rows = con.execute("SELECT path, updated_at FROM rt_docs WHERE path LIKE 'relatorios/%'").fetchall()
            finally:
                con.close()
            for p_str, upd_raw in rows:  # ex: relatorios/01_2026-06
                m_k = re.match(r"^relatorios/([0-9A-Z]+)_(\d{4}-\d{2})$", p_str)
                if not m_k:
                    continue
                p_code, ym_k = m_k.group(1), m_k.group(2)
                upd_raw = upd_raw or ""
                rascunhos_db[(p_code, ym_k)] = {
                    "prod": p_code,
                    "ym": ym_k,
                    "med": med_from_ym(ym_k),
                    "updated_at": upd_raw,
                    "day": upd_raw[:10] if len(upd_raw) >= 10 else datetime.date.today().isoformat(),
                }
        except sqlite3.Error as e:
            print("Gerenciador: não foi possível ler os rascunhos do banco local:", e)

    # ==================== Monta a Matriz de Competências (medições × Tipos) ====================
    # Agrupa arquivos por (prod, ym)
    por_prod_ym: dict[tuple[str, str], list[dict]] = {}
    for arq in arquivos_indexados:
        if arq["ym"]:
            por_prod_ym.setdefault((arq["prod"], arq["ym"]), []).append(arq)

    competencias = []
    total_recorrentes = sum(1 for tp in TIPOS_RELATORIO if tp["grupo"] == "Mensal Recorrente")
    for med_n in range(1, ultima_medicao(datetime.date.today(), pacotes_entrega) + 1):
        ym = ym_from_med(med_n)
        y_int, m_int = map(int, ym.split("-"))
        pct_ent = pacotes_entrega.get(ym)
        celulas = {}
        prontos_recorrentes = 0

        for tp in TIPOS_RELATORIO:
            c = tp["code"]
            arqs = por_prod_ym.get((c, ym), [])
            has_db = (c, ym) in rascunhos_db
            has_pdf = any(a["ext"] == "pdf" for a in arqs)
            has_docx = any(a["ext"] in ("docx", "doc") for a in arqs)
            has_xlsx = any(a["ext"] in ("xlsx", "xls") for a in arqs)
            has_entrega = any(a["is_entrega"] for a in arqs) or (
                bool(pct_ent and pct_ent["has_rar"]) and c in ("01", "02", "05A", "05B", "08A", "08B") and (has_pdf or has_docx or med_n <= 17)
            )

            if has_entrega and (has_pdf or has_docx or pct_ent):
                status = "entregue"
            elif has_pdf and has_docx:
                status = "completo"
            elif has_pdf or has_docx:
                status = "parcial"
            elif has_xlsx or has_db:
                status = "rascunho"
            else:
                status = "pendente"

            if tp["grupo"] == "Mensal Recorrente" and status in ("entregue", "completo", "parcial"):
                prontos_recorrentes += 1

            celulas[c] = {
                "status": status,
                "count": len(arqs),
                "has_pdf": has_pdf,
                "has_docx": has_docx,
                "has_xlsx": has_xlsx,
                "has_db": has_db,
                "has_entrega": has_entrega,
            }

        competencias.append({
            "med": med_n,
            "ym": ym,
            "ano": y_int,
            "mes": m_int,
            "label": f"{MESES_NOMES_CURTOS[m_int - 1]}/{str(y_int)[2:]}",
            "label_full": f"{MESES_NOMES_FULL[m_int - 1]} de {y_int}",
            "pacote_entrega": pct_ent,
            "prontos_recorrentes": prontos_recorrentes,
            "total_recorrentes": total_recorrentes,
            "pct_recorrentes": round((prontos_recorrentes / total_recorrentes) * 100),
            "celulas": celulas,
        })

    # ==================== Resumo por Tipo de Relatório ====================
    catalogo_resumo = []
    por_prod: dict[str, list[dict]] = {}
    for arq in arquivos_indexados:
        por_prod.setdefault(arq["prod"], []).append(arq)
    for tp in TIPOS_RELATORIO:
        c = tp["code"]
        arqs_tp = por_prod.get(c, [])
        yms_cobertos = sorted({a["ym"] for a in arqs_tp if a["ym"]} | {ym_k for (pc, ym_k) in rascunhos_db if pc == c})
        n_pdf = sum(1 for a in arqs_tp if a["ext"] == "pdf")
        n_docx = sum(1 for a in arqs_tp if a["ext"] in ("docx", "doc"))
        n_xlsx = sum(1 for a in arqs_tp if a["ext"] in ("xlsx", "xls"))
        n_db = sum(1 for (pc, _) in rascunhos_db if pc == c)
        ult = max(arqs_tp, key=lambda x: (x["day"], x["mtime_br"]), default=None)
        pasta_fisica = str(REL_SEMANAL_ROOT if c == "SEM" else (REL_MENSAL_ROOT / tp["folder"]))

        catalogo_resumo.append({
            **tp,
            "pasta_fisica": pasta_fisica,
            "total_arquivos": len(arqs_tp),
            "competencias_cobertas": len(yms_cobertos),
            "yms": yms_cobertos,
            "ultimo_ym": yms_cobertos[-1] if yms_cobertos else None,
            "n_pdf": n_pdf,
            "n_docx": n_docx,
            "n_xlsx": n_xlsx,
            "n_db": n_db,
            "ultimo_arquivo": ult["name"] if ult else None,
            "ultima_data": ult["mtime_br"] if ult else None,
        })

    total_pdfs = sum(1 for a in arquivos_indexados if a["ext"] == "pdf")
    total_docxs = sum(1 for a in arquivos_indexados if a["ext"] in ("docx", "doc"))
    total_xlsxs = sum(1 for a in arquivos_indexados if a["ext"] in ("xlsx", "xls"))
    dias = {a["day"] for a in arquivos_indexados} | {r["day"] for r in rascunhos_db.values()}
    anos_ativos = sorted({int(d[:4]) for d in dias if d[:4].isdigit()})

    res = {
        "ok": True,
        "scan_ms": round((time.time() - t0) * 1000, 1),
        "kpis": {
            "total_arquivos": len(arquivos_indexados),
            "total_pdfs": total_pdfs,
            "total_docxs": total_docxs,
            "total_xlsxs": total_xlsxs,
            "total_rascunhos_db": len(rascunhos_db),
            "total_pacotes_mp": len(pacotes_entrega),
            "dias_ativos": len(dias),
            "anos_ativos": anos_ativos,
        },
        "catalogo": catalogo_resumo,
        "competencias": competencias,
        # cada arquivo vai uma única vez; a tela monta o mapa de dias e as listas por competência
        "arquivos": [{k: v for k, v in a.items() if k not in ("day", "is_entrega")} for a in arquivos_indexados],
        "rascunhos": list(rascunhos_db.values()),
    }
    _CACHE["ts"] = now_ts
    _CACHE["data"] = res
    return res


if __name__ == "__main__":
    d = scan_gerenciador(force=True)
    print("KPIs:", json.dumps(d["kpis"], indent=2, ensure_ascii=False))
    for c in d["catalogo"]:
        print(f"  {c['label']:8s} | arqs={c['total_arquivos']:3d} | meses={c['competencias_cobertas']:2d} | pdf={c['n_pdf']:3d} | docx={c['n_docx']:3d} | ult={c['ultimo_ym']}")
