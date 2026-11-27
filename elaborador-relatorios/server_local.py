#!/usr/bin/env python3
"""
Servidor Local Fortificado do Elaborador de Relatórios RT (porta 8051).

Recursos integrados:
  1. Arquivos estáticos do Elaborador RT (HTML, CSS, JS, templates Word/PDF).
  2. Persistência real em disco local (`data_local/rt_local.db` + `data_local/blobs/`):
     - GET  /api/storage/health              -> verifica se o modo disco local está ativo
     - GET  /api/storage/doc?path=...        -> lê documento JSON salvo em disco
     - PUT  /api/storage/doc?path=...        -> grava documento JSON em disco
     - DELETE /api/storage/doc?path=...      -> apaga documento
     - GET  /api/storage/list?prefix=...     -> lista documentos por coleção/prefixo
     - GET  /api/storage/blob/<id>           -> serve imagem/foto/mapa persistido em disco
     - POST /api/storage/blob/<id>           -> salva imagem/foto/mapa em disco
     - GET  /api/storage/blobs               -> lista IDs de blobs salvos em disco
  3. Ponte SGM-DNIT (`../sistema/data/dnit_altamira.db` + `dossier_scanner.py`):
     - GET  /api/sgm/historico               -> medições 1ª..47ª, empenhos, prateleira, auditorias
     - GET  /api/sgm/medicao?num=N           -> itens medidos + dossiê físico no OneDrive
  4. Ponte OneDrive (somente leitura):
     - GET  /api/onedrive/manifest?ym=YYYY-MM -> descobre fichas SIAC, planilhas, checklists e mapas
     - GET  /api/onedrive/file?id=<token>     -> baixa/abre arquivo do OneDrive (suporta inline p/ PDF/imagem)
     - POST /api/onedrive/open                -> abre arquivo/pasta no aplicativo padrão do Windows (opcional)
"""

import http.server
import json
import mimetypes
import os
import re
import socketserver
import sqlite3
import sys
import unicodedata
import urllib.parse
from datetime import datetime
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_LOCAL_DIR = BASE_DIR / "data_local"
BLOBS_DIR = DATA_LOCAL_DIR / "blobs"
RT_LOCAL_DB = DATA_LOCAL_DIR / "rt_local.db"

SGM_DIR = BASE_DIR.parent / "sistema"
SGM_DB = SGM_DIR / "data" / "dnit_altamira.db"

ONEDRIVE_ROOT = Path.home() / "OneDrive" / "COORDENAÇÃO ALTAMIRA"
REL_MENSAL = ONEDRIVE_ROOT / "2 - ENGENHARIA" / "09 - RELATÓRIO MENSAL - ATM"
CONTRATOS_DIR = ONEDRIVE_ROOT / "4 - CONTRATOS SUPERVISIONADOS"

if str(SGM_DIR) not in sys.path:
    sys.path.insert(0, str(SGM_DIR))
try:
    import dossier_scanner as _dossier_scanner
except Exception:
    _dossier_scanner = None

try:
    from sei_connector import SEI as _SEI, CONTRATOS_SEI_MAP as _CONTRATOS_SEI_MAP
except Exception:
    _SEI = None
    _CONTRATOS_SEI_MAP = {}

try:
    import ai_agent as _AI
except Exception:
    _AI = None

try:
    import gerenciador_relatorios as _GER
except Exception:
    _GER = None

MESES_PT = [
    "JANEIRO", "FEVEREIRO", "MARCO", "ABRIL", "MAIO", "JUNHO",
    "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"
]
MESES_ABR = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"]

FILE_REGISTRY: dict[str, Path] = {}
PATH_TO_ID: dict[str, str] = {}


# ==================== Persistência Local em Disco (SQLite + Blobs) ====================
def init_local_storage():
    DATA_LOCAL_DIR.mkdir(parents=True, exist_ok=True)
    BLOBS_DIR.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(str(RT_LOCAL_DB))
    try:
        con.execute("PRAGMA journal_mode=WAL")
        con.execute(
            """
            CREATE TABLE IF NOT EXISTS rt_docs (
                path TEXT PRIMARY KEY,
                data TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        con.execute(
            """
            CREATE TABLE IF NOT EXISTS rt_blobs_meta (
                id TEXT PRIMARY KEY,
                content_type TEXT NOT NULL,
                size INTEGER NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        # Se o banco estiver vazio, semeia a partir do seed.json automaticamente
        cnt = con.execute("SELECT COUNT(*) FROM rt_docs").fetchone()[0]
        seed_path = BASE_DIR / "seed.json"
        if cnt == 0 and seed_path.exists():
            seed_data = json.loads(seed_path.read_text(encoding="utf-8"))
            now = datetime.now().isoformat()
            for k, v in seed_data.items():
                con.execute(
                    "INSERT OR REPLACE INTO rt_docs (path, data, updated_at) VALUES (?, ?, ?)",
                    (k, json.dumps(v, ensure_ascii=False), now),
                )
        con.commit()
    finally:
        con.close()


def _rt_conn():
    con = sqlite3.connect(str(RT_LOCAL_DB))
    con.row_factory = sqlite3.Row
    return con


def sanitize_blob_id(blob_id: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]", "", str(blob_id or ""))[:120]


# ==================== Utilidades OneDrive ====================
def norm(txt: str) -> str:
    s = unicodedata.normalize("NFD", str(txt or ""))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", s).upper().strip()


def register_file(path: Path) -> str:
    key = str(path.resolve())
    if key in PATH_TO_ID:
        return PATH_TO_ID[key]
    fid = f"f{len(FILE_REGISTRY) + 1:04d}"
    FILE_REGISTRY[fid] = path.resolve()
    PATH_TO_ID[key] = fid
    return fid


def file_entry(path: Path, extra: dict | None = None) -> dict:
    fid = register_file(path)
    st = path.stat()
    mime, _ = mimetypes.guess_type(path.name)
    obj = {
        "id": fid,
        "name": path.name,
        "size": st.st_size,
        "mime": mime or "application/octet-stream",
        "url": f"/api/onedrive/file?id={fid}",
    }
    if extra:
        obj.update(extra)
    return obj


def num_rel_from_ym(ym: str) -> int:
    try:
        y, m = map(int, ym.split("-"))
        return (y - 2022) * 12 + (m - 8) + 1
    except Exception:
        return 0


def find_best_month_file(folder: Path, ym: str, exts=(".xlsx", ".xlsm", ".xls")) -> Path | None:
    if not folder.exists():
        return None
    y, m = map(int, ym.split("-"))
    n_rel = num_rel_from_ym(ym)
    mes_full = MESES_PT[m - 1]
    mes_abr = MESES_ABR[m - 1]

    search_dirs = []
    sub_y = folder / f"00_{y}"
    if sub_y.exists():
        search_dirs.append(sub_y)
    search_dirs.append(folder)

    candidates = []
    for d in search_dirs:
        for f in d.iterdir():
            if not f.is_file() or f.name.startswith("~$"):
                continue
            if f.suffix.lower() not in exts:
                continue
            nf = norm(f.name)
            score = 0
            if n_rel > 0 and re.search(rf"(?:^|\D){n_rel}(?:\D|$)", nf):
                score += 60
            if mes_full in nf or re.search(rf"\b{mes_abr}\b", nf):
                score += 40
            if str(y) in nf or f"-{str(y)[2:]}" in nf or f"_{str(y)[2:]}" in nf or f" {str(y)[2:]}" in nf:
                score += 20
            candidates.append((score, f.stat().st_mtime, f))

    if not candidates:
        return None
    candidates.sort(key=lambda x: (x[0], x[1]), reverse=True)
    return candidates[0][2]


def build_manifest(ym: str) -> dict:
    manifest = {
        "ok": True,
        "ym": ym,
        "nRel": num_rel_from_ym(ym),
        "rootExists": ONEDRIVE_ROOT.exists(),
        "fichas": [],
        "planilhasFin": [],
        "planilhasCk": [],
        "planilhasBol": [],
        "mapaMalha": None,
        "mapasContratos": [],
        "artsContratos": [],
        "summary": {},
    }

    if not REL_MENSAL.exists():
        manifest["ok"] = False
        manifest["error"] = f"Pasta do OneDrive não encontrada: {REL_MENSAL}"
        return manifest

    # 1. Fichas Contratuais (SIAC PDF)
    fichas_dir = REL_MENSAL / "Relatório RT 01" / "Planilhas" / "Ficha Contratual"
    if fichas_dir.exists():
        for f in sorted(fichas_dir.glob("*.pdf")):
            if not f.name.startswith("~$"):
                manifest["fichas"].append(file_entry(f))

    # 2. Planilhas Financeiras (Acomp Fin + Info Adm do mês + Quadro Equipe/Equip)
    acomp_dir = REL_MENSAL / "Relatório RT 01" / "Planilhas" / "Acompanhamento Financeiro"
    if acomp_dir.exists():
        for pref in ["Acomp Fin. Contratual - Todos - Rev.xlsx", "Acomp Fin. Contratual - Todos.xlsx"]:
            p = acomp_dir / pref
            if p.exists():
                manifest["planilhasFin"].append(file_entry(p, {"tipo": "acomp_fin"}))
                break

    info_adm_dir = REL_MENSAL / "Relatório RT 01" / "Planilhas" / "Informações Administrativas"
    f_adm = find_best_month_file(info_adm_dir, ym)
    if f_adm:
        manifest["planilhasFin"].append(file_entry(f_adm, {"tipo": "info_adm"}))

    eq_dir = REL_MENSAL / "Relatório RT 01" / "Planilhas" / "Quadro de Equipes e Equipamentos"
    if eq_dir.exists():
        for pref in ["Quadro Equipe e Equipamentos OK.xlsx", "QUADRO DE EQUIPE.xlsx"]:
            p = eq_dir / pref
            if p.exists():
                manifest["planilhasFin"].append(file_entry(p, {"tipo": "equipe"}))
                break

    # 3. Avaliações & Checklists do RT-02
    rt02_orig = REL_MENSAL / "PRODUTO RT 02" / "Originais"
    ck_folders = [
        ("ficha_av", rt02_orig),
        ("ck_geral", rt02_orig / "Check List" / "Geral"),
        ("ck_drenagem", rt02_orig / "Check List" / "Drenagem"),
        ("ck_ambiental", rt02_orig / "Check List" / "Meio Ambiente"),
    ]
    for tipo, fld in ck_folders:
        best = find_best_month_file(fld, ym)
        if best:
            manifest["planilhasCk"].append(file_entry(best, {"tipo": tipo}))

    # 4. Boletins de Desempenho (RT-02)
    bol_dir = rt02_orig / "Boletim de Desempenho"
    if bol_dir.exists():
        n_rel = num_rel_from_ym(ym)
        for f in sorted(bol_dir.glob("*.xlsx")):
            if f.name.startswith("~$"):
                continue
            if str(n_rel) in f.name or "2026" in f.name or "2025" in f.name:
                manifest["planilhasBol"].append(file_entry(f, {"tipo": "boletim"}))

    # 5. Mapas Revisados (Malha Referencial + 1 por contrato)
    mapas_rev = REL_MENSAL / "Arquivos para todos produtos" / "Mapas Contratos" / "REVISADO"
    mapas_base = REL_MENSAL / "Arquivos para todos produtos" / "Mapas Contratos"
    search_map_dir = mapas_rev if mapas_rev.exists() else mapas_base

    if search_map_dir.exists():
        malha = search_map_dir / "mapa de todos contratos - rev.jpg"
        if not malha.exists():
            malha = mapas_base / "mapa de todos contratos - rev.jpg"
        if malha.exists():
            manifest["mapaMalha"] = file_entry(malha, {"tipo": "malha"})

        for f in sorted(search_map_dir.iterdir()):
            if not f.is_file() or f.suffix.lower() not in (".jpg", ".jpeg", ".png"):
                continue
            m_ct = re.search(r"(?:CONTRATO|CC|CT)\s*0*(\d{3,4})", norm(f.name))
            if m_ct:
                manifest["mapasContratos"].append(
                    file_entry(f, {"contratoNum": str(int(m_ct.group(1)))})
                )

    # 6. ARTs das Construtoras
    art_dir = REL_MENSAL / "Relatório RT 01" / "Planilhas" / "ART"
    if art_dir.exists():
        for f in sorted(art_dir.glob("*.pdf")):
            m_ct = re.search(r"(?:CT|_| )0*(\d{3,4})(?:\D|$)", norm(f.name))
            ct_num = str(int(m_ct.group(1))) if m_ct else None
            if not ct_num:
                nf = norm(f.name)
                if "ANTONIO ALVES" in nf:
                    ct_num = "558"
                elif "MARCELO LORENZETTI" in nf:
                    ct_num = "709"
            if ct_num:
                manifest["artsContratos"].append(file_entry(f, {"contratoNum": ct_num}))

    manifest["summary"] = {
        "fichas": len(manifest["fichas"]),
        "planilhasFin": len(manifest["planilhasFin"]),
        "planilhasCk": len(manifest["planilhasCk"]),
        "planilhasBol": len(manifest["planilhasBol"]),
        "mapaMalha": 1 if manifest["mapaMalha"] else 0,
        "mapasContratos": len(manifest["mapasContratos"]),
        "artsContratos": len(manifest["artsContratos"]),
    }
    return manifest


# ==================== Ponte SGM-DNIT (SQLite + Dossiê OneDrive) ====================
def _sgm_conn():
    if not SGM_DB.exists():
        return None
    con = sqlite3.connect(str(SGM_DB))
    con.row_factory = sqlite3.Row
    return con


def sgm_historico() -> dict:
    con = _sgm_conn()
    if not con:
        return {"ok": False, "error": "Banco SGM-DNIT não encontrado."}
    try:
        cur = con.cursor()
        meds = [
            dict(r)
            for r in cur.execute(
                """
                SELECT id, numero, competencia, mes_label, periodo_texto, status, oficial,
                       valor_global_pi, valor_anterior_pi, valor_mes_pi, valor_acumulado_pi,
                       saldo_pi, fator_reajuste, valor_reajuste, valor_mes_pi_r,
                       qtd_itens_medidos, processo_sei, nota_fiscal, arquivo_origem
                FROM medicoes
                WHERE oficial = 1
                ORDER BY numero ASC
                """
            ).fetchall()
        ]
        empenhos = [dict(r) for r in cur.execute("SELECT * FROM empenhos ORDER BY id DESC").fetchall()]
        prateleira = [dict(r) for r in cur.execute("SELECT * FROM prateleira ORDER BY id ASC").fetchall()]
        auditorias = [
            dict(r)
            for r in cur.execute(
                "SELECT id, arquivo_nome, medicao_detectada, total_erros_criticos, total_alertas, total_ok, resultado_json, criado_em FROM auditorias ORDER BY id DESC LIMIT 5"
            ).fetchall()
        ]
        for a in auditorias:
            try:
                a["resultado"] = json.loads(a.get("resultado_json") or "{}")
            except Exception:
                a["resultado"] = {}
            a.pop("resultado_json", None)

        aprovadas = [m for m in meds if (m.get("status") or "").lower() not in ("rascunho", "pendente", "em elaboracao")]
        ultima_aprov = aprovadas[-1] if aprovadas else (meds[-1] if meds else None)
        pendente = next((m for m in reversed(meds) if m.get("numero") == 47), None)
        saldo_empenho = sum(float(e.get("saldo_disponivel") or 0) for e in empenhos)
        total_prateleira_pi = sum(float(p.get("valor_pi") or 0) for p in prateleira)

        return {
            "ok": True,
            "total_medicoes": len(meds),
            "ultima_aprovada": ultima_aprov,
            "medicao_pendente": pendente,
            "saldo_empenho": saldo_empenho,
            "total_prateleira_pi": total_prateleira_pi,
            "medicoes": meds,
            "empenhos": empenhos,
            "prateleira": prateleira,
            "auditorias": auditorias,
        }
    finally:
        con.close()


def sgm_medicao_detalhe(num: int) -> dict:
    con = _sgm_conn()
    if not con:
        return {"ok": False, "error": "Banco SGM-DNIT não encontrado."}
    try:
        cur = con.cursor()
        m_row = cur.execute(
            "SELECT * FROM medicoes WHERE numero = ? AND oficial = 1 LIMIT 1", (num,)
        ).fetchone()
        med = dict(m_row) if m_row else None
        itens = []
        if med:
            itens = [
                dict(r)
                for r in cur.execute(
                    "SELECT codigo, bloco, descricao, unidade, preco_unitario, qtd_mes, valor_mes_pi FROM medicao_itens WHERE medicao_id = ? ORDER BY linha_boletim ASC",
                    (med["id"],),
                ).fetchall()
            ]
        dossie = None
        if _dossier_scanner:
            try:
                raw_dos = _dossier_scanner.scan_dossier(num)
                if isinstance(raw_dos, dict):
                    cnt = raw_dos.get("contagem") or {}
                    prods_norm = []
                    for it in raw_dos.get("itens") or []:
                        docx_info = it.get("docx")
                        pdf_info = it.get("pdf")
                        ent_info = it.get("entrega")
                        docx_path = (docx_info.get("caminho") if isinstance(docx_info, dict) else None)
                        pdf_path = (pdf_info.get("caminho") if isinstance(pdf_info, dict) else None) or (ent_info.get("caminho") if isinstance(ent_info, dict) else None)
                        docx_url = f"/api/onedrive/file?id={register_file(Path(docx_path))}" if docx_path and Path(docx_path).exists() else None
                        pdf_url = f"/api/onedrive/file?id={register_file(Path(pdf_path))}&inline=1" if pdf_path and Path(pdf_path).exists() else None
                        st = it.get("status") or ""
                        st_lbl = {"entregue": "Entregue", "pronto": "Pronto", "andamento": "Falta PDF", "falta": "Faltante", "verificar": "Verificar"}.get(st, st)
                        prods_norm.append({
                            "codigo": it.get("codigo"),
                            "nome": it.get("descricao"),
                            "tem_docx": bool(docx_info),
                            "tem_pdf": bool(pdf_info or ent_info),
                            "docx_url": docx_url,
                            "pdf_url": pdf_url,
                            "status": st,
                            "status_label": st_lbl,
                            "acao": it.get("acao"),
                        })
                    dossie = {
                        "resumo": {
                            "prontos": int(cnt.get("pronto", 0)) + int(cnt.get("entregue", 0)),
                            "em_andamento": int(cnt.get("andamento", 0)),
                            "faltantes": int(cnt.get("falta", 0)) + int(cnt.get("verificar", 0)),
                        },
                        "produtos": prods_norm,
                        "pct_conclusao": raw_dos.get("pct_conclusao", 0),
                    }
            except Exception as e:
                dossie = {"error": str(e)}

        aud_row = cur.execute(
            "SELECT arquivo_nome, total_erros_criticos, total_alertas, total_ok, resultado_json, criado_em FROM auditorias WHERE medicao_detectada = ? ORDER BY id DESC LIMIT 1",
            (num,),
        ).fetchone()
        auditoria = None
        if aud_row:
            auditoria = dict(aud_row)
            try:
                auditoria["resultado"] = json.loads(auditoria.get("resultado_json") or "{}")
            except Exception:
                auditoria["resultado"] = {}
            auditoria.pop("resultado_json", None)

        return {
            "ok": True,
            "numero": num,
            "medicao": med,
            "itens": itens,
            "dossie": dossie,
            "auditoria": auditoria,
        }
    finally:
        con.close()


# ==================== Motor Python de Cálculos: Prateleira, Empenho & Simulador ====================
def sgm_prateleira_state() -> dict:
    """Retorna itens da prateleira, empenhos, catálogo de produtos e totais calculados em Python."""
    con = _sgm_conn()
    if not con:
        return {"ok": False, "error": "Banco SGM-DNIT não encontrado."}
    try:
        cur = con.cursor()
        prateleira = [
            dict(r)
            for r in cur.execute(
                "SELECT * FROM prateleira ORDER BY CASE prioridade WHEN 'Alta' THEN 1 WHEN 'Média' THEN 2 WHEN 'Media' THEN 2 ELSE 3 END, id ASC"
            ).fetchall()
        ]
        empenhos = [dict(r) for r in cur.execute("SELECT * FROM empenhos ORDER BY id DESC").fetchall()]
        catalogo = [
            dict(r)
            for r in cur.execute(
                "SELECT codigo, bloco, descricao, unidade, preco_unitario, saldo_qtd_aprovado, saldo_valor_aprovado_pi FROM catalogo_produtos WHERE ativo = 1 ORDER BY linha_boletim ASC"
            ).fetchall()
        ]
        # Resumo financeiro calculado em Python com precisão de 2 casas
        total_pi = round(sum(float(x.get("valor_pi") or 0) for x in prateleira), 2)
        total_pir = round(sum(float(x.get("valor_pi_r") or (float(x.get("valor_pi") or 0) * float(x.get("fator_reajuste") or 1.225))) for x in prateleira), 2)
        total_empenhado = round(sum(float(e.get("valor_empenhado") or 0) for e in empenhos), 2)
        total_utilizado = round(sum(float(e.get("valor_utilizado") or 0) for e in empenhos), 2)
        saldo_empenho = round(sum(float(e.get("saldo_disponivel") or 0) for e in empenhos), 2)

        # Medição 47 pendente
        m47 = cur.execute("SELECT valor_mes_pi, valor_acumulado_pi, valor_global_pi, saldo_pi FROM medicoes WHERE numero = 47 AND oficial = 1 LIMIT 1").fetchone()
        m46 = cur.execute("SELECT valor_acumulado_pi, valor_global_pi, saldo_pi FROM medicoes WHERE numero = 46 AND oficial = 1 LIMIT 1").fetchone()

        return {
            "ok": True,
            "prateleira": prateleira,
            "empenhos": empenhos,
            "catalogo": catalogo,
            "resumo": {
                "qtd_itens": len(prateleira),
                "total_pi": total_pi,
                "total_pir": total_pir,
                "total_empenhado": total_empenhado,
                "total_utilizado": total_utilizado,
                "saldo_empenho": saldo_empenho,
                "deficit_atual_pir": round(max(0.0, total_pir - saldo_empenho), 2),
                "med47_pi": round(float(m47["valor_mes_pi"] or 0), 2) if m47 else 448385.95,
                "saldo_contratual_pi": round(float(m46["saldo_pi"] or 0), 2) if m46 else 10187660.27,
                "fator_reajuste_padrao": 1.225,
            },
        }
    finally:
        con.close()


def sgm_prateleira_simular(novo_empenho: float, fator_reajuste: float, ids_selecionados: list | None = None) -> dict:
    """Motor de simulação de liberação de empenho em Python: calcula quais itens cabem no orçamento."""
    con = _sgm_conn()
    if not con:
        return {"ok": False, "error": "Banco SGM-DNIT não encontrado."}
    try:
        cur = con.cursor()
        prateleira = [
            dict(r)
            for r in cur.execute(
                "SELECT * FROM prateleira ORDER BY CASE prioridade WHEN 'Alta' THEN 1 WHEN 'Média' THEN 2 WHEN 'Media' THEN 2 ELSE 3 END, id ASC"
            ).fetchall()
        ]
        empenhos = [dict(r) for r in cur.execute("SELECT saldo_disponivel FROM empenhos").fetchall()]
        saldo_existente = sum(float(e["saldo_disponivel"] or 0) for e in empenhos)
        orcamento_total = round(saldo_existente + max(0.0, float(novo_empenho or 0)), 2)
        fator = float(fator_reajuste or 1.225)

        selecao_set = set(int(x) for x in ids_selecionados) if ids_selecionados is not None else None

        restante = orcamento_total
        liberados = []
        retidos = []
        consumo_pi = 0.0
        consumo_pir = 0.0
        total_retido_pir = 0.0

        for it in prateleira:
            v_pi = round(float(it.get("valor_pi") or 0), 2)
            v_pir = round(v_pi * fator, 2)
            incluido = True if selecao_set is None else (int(it["id"]) in selecao_set)
            entry = {
                "id": it["id"],
                "competencia": it.get("competencia"),
                "produto_codigo": it.get("produto_codigo"),
                "descricao": it.get("descricao"),
                "prioridade": it.get("prioridade"),
                "status": it.get("status"),
                "valor_pi": v_pi,
                "valor_pi_r": v_pir,
                "incluido": incluido,
            }
            if incluido and v_pir <= restante + 0.01:
                restante = round(restante - v_pir, 2)
                consumo_pi = round(consumo_pi + v_pi, 2)
                consumo_pir = round(consumo_pir + v_pir, 2)
                entry["cabe"] = True
                liberados.append(entry)
            else:
                entry["cabe"] = False
                if incluido:
                    total_retido_pir = round(total_retido_pir + v_pir, 2)
                retidos.append(entry)

        return {
            "ok": True,
            "saldo_existente": round(saldo_existente, 2),
            "novo_empenho": round(max(0.0, float(novo_empenho or 0)), 2),
            "orcamento_total": orcamento_total,
            "fator_reajuste": fator,
            "consumo_pi": consumo_pi,
            "consumo_pir": consumo_pir,
            "saldo_pos_simulacao": max(0.0, round(restante, 2)),
            "falta_para_liberar_tudo": round(max(0.0, total_retido_pir - restante), 2),
            "qtd_liberados": len(liberados),
            "qtd_retidos": len(retidos),
            "liberados": liberados,
            "retidos": retidos,
        }
    finally:
        con.close()


def sgm_prateleira_add(payload: dict) -> dict:
    con = _sgm_conn()
    if not con:
        return {"ok": False, "error": "Banco SGM-DNIT não encontrado."}
    try:
        qtd = float(payload.get("quantidade") or 1)
        pu = float(payload.get("preco_unitario") or 0)
        v_pi = round(float(payload.get("valor_pi") or (qtd * pu)), 2)
        fator = float(payload.get("fator_reajuste") or 1.225)
        v_pir = round(v_pi * fator, 2)
        now = datetime.now().isoformat()
        cur = con.cursor()
        cur.execute(
            """
            INSERT INTO prateleira (competencia, tipo, produto_codigo, bloco, descricao, unidade, quantidade, preco_unitario, valor_pi, fator_reajuste, valor_pi_r, prioridade, status, local_km, observacoes, criado_em)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(payload.get("competencia") or "2026-06"),
                str(payload.get("tipo") or "Rotina"),
                str(payload.get("produto_codigo") or "PRODUTO"),
                str(payload.get("bloco") or "Supervisão"),
                str(payload.get("descricao") or "Serviço executado"),
                str(payload.get("unidade") or "unid"),
                qtd,
                pu,
                v_pi,
                fator,
                v_pir,
                str(payload.get("prioridade") or "Alta"),
                str(payload.get("status") or "Na Prateleira"),
                str(payload.get("local_km") or ""),
                str(payload.get("observacoes") or ""),
                now,
            ),
        )
        con.commit()
        return {"ok": True, "id": cur.lastrowid}
    finally:
        con.close()


def sgm_prateleira_update(item_id: int, payload: dict) -> dict:
    con = _sgm_conn()
    if not con:
        return {"ok": False, "error": "Banco SGM-DNIT não encontrado."}
    try:
        cur = con.cursor()
        row = cur.execute("SELECT * FROM prateleira WHERE id = ?", (item_id,)).fetchone()
        if not row:
            return {"ok": False, "error": "Item não encontrado."}
        d = dict(row)
        for k in ["competencia", "tipo", "produto_codigo", "bloco", "descricao", "unidade", "prioridade", "status", "local_km", "observacoes"]:
            if k in payload:
                d[k] = str(payload[k])
        if "quantidade" in payload:
            d["quantidade"] = float(payload["quantidade"] or 0)
        if "preco_unitario" in payload:
            d["preco_unitario"] = float(payload["preco_unitario"] or 0)
        if "valor_pi" in payload:
            d["valor_pi"] = round(float(payload["valor_pi"] or 0), 2)
        elif "quantidade" in payload or "preco_unitario" in payload:
            d["valor_pi"] = round(float(d["quantidade"] or 0) * float(d["preco_unitario"] or 0), 2)
        if "fator_reajuste" in payload:
            d["fator_reajuste"] = float(payload["fator_reajuste"] or 1.225)
        d["valor_pi_r"] = round(float(d["valor_pi"] or 0) * float(d["fator_reajuste"] or 1.225), 2)
        cur.execute(
            """
            UPDATE prateleira
            SET competencia=?, tipo=?, produto_codigo=?, bloco=?, descricao=?, unidade=?, quantidade=?, preco_unitario=?,
                valor_pi=?, fator_reajuste=?, valor_pi_r=?, prioridade=?, status=?, local_km=?, observacoes=?
            WHERE id=?
            """,
            (
                d["competencia"], d["tipo"], d["produto_codigo"], d["bloco"], d["descricao"], d["unidade"],
                d["quantidade"], d["preco_unitario"], d["valor_pi"], d["fator_reajuste"], d["valor_pi_r"],
                d["prioridade"], d["status"], d["local_km"], d["observacoes"], item_id,
            ),
        )
        con.commit()
        return {"ok": True, "item": d}
    finally:
        con.close()


def sgm_prateleira_delete(item_id: int) -> dict:
    con = _sgm_conn()
    if not con:
        return {"ok": False, "error": "Banco SGM-DNIT não encontrado."}
    try:
        con.execute("DELETE FROM prateleira WHERE id = ?", (item_id,))
        con.commit()
        return {"ok": True}
    finally:
        con.close()


def sgm_empenho_add(payload: dict) -> dict:
    con = _sgm_conn()
    if not con:
        return {"ok": False, "error": "Banco SGM-DNIT não encontrado."}
    try:
        emp = round(float(payload.get("valor_empenhado") or 0), 2)
        util = round(float(payload.get("valor_utilizado") or 0), 2)
        saldo = round(max(0.0, emp - util), 2)
        status = str(payload.get("status") or ("Disponível" if saldo > 0 else "Esgotado"))
        now = datetime.now().isoformat()
        cur = con.cursor()
        cur.execute(
            """
            INSERT INTO empenhos (numero_ne, data_emissao, exercicio, fonte, valor_empenhado, valor_utilizado, saldo_disponivel, status, observacoes, criado_em)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(payload.get("numero_ne") or "2026NE000000"),
                str(payload.get("data_emissao") or datetime.now().strftime("%Y-%m-%d")),
                int(payload.get("exercicio") or 2026),
                str(payload.get("fonte") or "DNIT/PA"),
                emp,
                util,
                saldo,
                status,
                str(payload.get("observacoes") or ""),
                now,
            ),
        )
        con.commit()
        return {"ok": True, "id": cur.lastrowid}
    finally:
        con.close()


# ==================== HTTP Handler ====================
class ElaboradorHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        super().end_headers()

    def _send_json(self, obj: dict, status: int = 200):
        payload = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def _read_body(self) -> bytes:
        length = int(self.headers.get("Content-Length") or 0)
        return self.rfile.read(length) if length > 0 else b""

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query)

        # ---- Storage Local em Disco ----
        if parsed.path == "/api/storage/health":
            con = _rt_conn()
            try:
                n_docs = con.execute("SELECT COUNT(*) FROM rt_docs").fetchone()[0]
                n_blobs = con.execute("SELECT COUNT(*) FROM rt_blobs_meta").fetchone()[0]
            finally:
                con.close()
            self._send_json({"ok": True, "mode": "disk", "docs": n_docs, "blobs": n_blobs, "dir": str(DATA_LOCAL_DIR)})
            return

        if parsed.path == "/api/storage/doc":
            doc_path = (qs.get("path") or [""])[0]
            if not doc_path:
                self._send_json({"exists": False, "data": None}, 400)
                return
            con = _rt_conn()
            try:
                row = con.execute("SELECT data FROM rt_docs WHERE path = ?", (doc_path,)).fetchone()
            finally:
                con.close()
            if not row:
                self._send_json({"exists": False, "data": None})
            else:
                self._send_json({"exists": True, "data": json.loads(row["data"])})
            return

        if parsed.path == "/api/storage/list":
            prefix = (qs.get("prefix") or [""])[0]
            keys_only = (qs.get("keysOnly") or ["0"])[0] == "1"
            con = _rt_conn()
            try:
                if prefix:
                    rows = con.execute(
                        "SELECT path, data FROM rt_docs WHERE path LIKE ? ORDER BY path ASC",
                        (prefix + "%",),
                    ).fetchall()
                else:
                    rows = con.execute("SELECT path, data FROM rt_docs ORDER BY path ASC").fetchall()
            finally:
                con.close()
            if keys_only:
                self._send_json({"ok": True, "keys": [r["path"] for r in rows]})
            else:
                self._send_json({"ok": True, "docs": [{"path": r["path"], "data": json.loads(r["data"])} for r in rows]})
            return

        if parsed.path == "/api/storage/blobs":
            con = _rt_conn()
            try:
                rows = con.execute("SELECT id FROM rt_blobs_meta ORDER BY id ASC").fetchall()
            finally:
                con.close()
            self._send_json({"ok": True, "ids": [r["id"] for r in rows]})
            return

        if parsed.path.startswith("/api/storage/blob/") or parsed.path.startswith("/_blob/"):
            raw_id = parsed.path.split("/")[-1]
            bid = sanitize_blob_id(raw_id)
            bpath = BLOBS_DIR / bid
            if not bid or not bpath.exists():
                self.send_error(404, "Blob não encontrado em disco")
                return
            ctype = "application/octet-stream"
            con = _rt_conn()
            try:
                row = con.execute("SELECT content_type FROM rt_blobs_meta WHERE id = ?", (bid,)).fetchone()
                if row:
                    ctype = row["content_type"]
            finally:
                con.close()
            raw = bpath.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
            return

        # ---- Ponte SGM-DNIT ----
        if parsed.path == "/api/sgm/historico":
            self._send_json(sgm_historico())
            return

        if parsed.path == "/api/sgm/medicao":
            num_str = (qs.get("num") or [""])[0]
            ym = (qs.get("ym") or [""])[0]
            num = int(num_str) if num_str.isdigit() else num_rel_from_ym(ym or "2026-06")
            self._send_json(sgm_medicao_detalhe(num))
            return

        if parsed.path == "/api/sgm/prateleira":
            self._send_json(sgm_prateleira_state())
            return

        # ---- Ponte SEI-DNIT Assistido ----
        if parsed.path == "/api/sei/contratos":
            self._send_json({"ok": True, "contratos": _CONTRATOS_SEI_MAP})
            return

        if parsed.path == "/api/sei/status":
            if not _SEI:
                self._send_json({"ok": False, "error": "Módulo SEI indisponível."}, 500)
                return
            shot = (qs.get("screenshot") or ["0"])[0] == "1"
            try:
                self._send_json(_SEI.call(_SEI._op_status, shot, timeout=25))
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        if parsed.path == "/api/sei/arvore":
            if not _SEI:
                self._send_json({"ok": False, "error": "Módulo SEI indisponível."}, 500)
                return
            try:
                self._send_json(_SEI.call(_SEI._op_ler_arvore_atual, timeout=40))
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        if parsed.path == "/api/sei/ai_progress":
            if not _SEI:
                self._send_json({"ok": False, "running": False, "logs": []})
                return
            self._send_json({"ok": True, **_SEI.ai_live_status})
            return

        # ---- Assistente IA Gemini ----
        if parsed.path == "/api/ai/config":
            if not _AI:
                self._send_json({"ok": False, "error": "Módulo ai_agent indisponível."}, 500)
                return
            self._send_json(_AI.get_public_config())
            return

        # ---- Gerenciador de Relatórios (Estilo GitHub Activity & Matriz Completa) ----
        if parsed.path == "/api/gerenciador/overview":
            if not _GER:
                self._send_json({"ok": False, "error": "Módulo gerenciador_relatorios indisponível."}, 500)
                return
            force = (qs.get("force") or ["0"])[0] == "1"
            try:
                self._send_json(_GER.scan_gerenciador(register_file_fn=register_file, force=force))
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ---- Ponte Automação ICM Web (RT-08B) ----
        if parsed.path == "/api/icm8b/status":
            try:
                import icm_8b_preencher_modelo as _PM
                p_dir = _PM.PRODUTO_8B_DIR
                arqs = [f.name for f in sorted(p_dir.glob("*.xlsx")) if not f.name.startswith("~$")] if p_dir.exists() else []
                ger_dir = _PM.PASTA_PREENCHIDOS
                gerados = [f.name for f in sorted(ger_dir.glob("*.xlsx")) if not f.name.startswith("~$")] if ger_dir.exists() else []
                self._send_json({"ok": True, "pasta": str(p_dir), "pasta_preenchidos": str(ger_dir), "arquivos": arqs, "gerados": gerados})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ---- Ponte OneDrive ----
        if parsed.path == "/api/onedrive/manifest":
            ym = (qs.get("ym") or ["2026-06"])[0]
            self._send_json(build_manifest(ym))
            return

        if parsed.path == "/api/onedrive/file":
            fid = (qs.get("id") or [""])[0]
            inline = (qs.get("inline") or ["0"])[0] == "1"
            fpath = FILE_REGISTRY.get(fid)
            if not fpath or not fpath.exists():
                self.send_error(404, "Arquivo não encontrado no registro OneDrive")
                return
            mime, _ = mimetypes.guess_type(fpath.name)
            raw = fpath.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", mime or "application/octet-stream")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("X-File-Name", urllib.parse.quote(fpath.name))
            disp = "inline" if inline else "attachment"
            self.send_header("Content-Disposition", f'{disp}; filename="{urllib.parse.quote(fpath.name)}"')
            self.end_headers()
            self.wfile.write(raw)
            return

        return super().do_GET()

    def do_PUT(self):
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query)
        if parsed.path == "/api/storage/doc":
            doc_path = (qs.get("path") or [""])[0]
            if not doc_path:
                self._send_json({"ok": False, "error": "path obrigatório"}, 400)
                return
            body = self._read_body().decode("utf-8")
            # Valida JSON
            obj = json.loads(body)
            now = datetime.now().isoformat()
            con = _rt_conn()
            try:
                con.execute(
                    "INSERT OR REPLACE INTO rt_docs (path, data, updated_at) VALUES (?, ?, ?)",
                    (doc_path, json.dumps(obj, ensure_ascii=False), now),
                )
                con.commit()
            finally:
                con.close()
            self._send_json({"ok": True, "path": doc_path})
            return

        if parsed.path.startswith("/api/sgm/prateleira/"):
            id_str = parsed.path.split("/")[-1]
            if id_str.isdigit():
                body = json.loads(self._read_body().decode("utf-8") or "{}")
                self._send_json(sgm_prateleira_update(int(id_str), body))
                return
        self.send_error(404)

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/gerenciador/open":
            body = json.loads(self._read_body().decode("utf-8") or "{}")
            target_p = str(body.get("path") or "").strip()
            if not target_p:
                self._send_json({"ok": False, "error": "Caminho vazio."}, 400)
                return
            tp = Path(os.path.expandvars(target_p))
            if not tp.exists():
                self._send_json({"ok": False, "error": f"Caminho não encontrado: {target_p}"}, 404)
                return
            try:
                os.startfile(str(tp))
                self._send_json({"ok": True, "opened": str(tp)})
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        if parsed.path == "/api/sgm/prateleira/simular":
            body = json.loads(self._read_body().decode("utf-8") or "{}")
            self._send_json(
                sgm_prateleira_simular(
                    float(body.get("novo_empenho") or 0),
                    float(body.get("fator_reajuste") or 1.225),
                    body.get("ids_selecionados"),
                )
            )
            return

        if parsed.path == "/api/sgm/prateleira":
            body = json.loads(self._read_body().decode("utf-8") or "{}")
            self._send_json(sgm_prateleira_add(body))
            return

        if parsed.path == "/api/sgm/empenhos":
            body = json.loads(self._read_body().decode("utf-8") or "{}")
            self._send_json(sgm_empenho_add(body))
            return

        # ---- Ações SEI-DNIT ----
        if parsed.path == "/api/sei/launch":
            if not _SEI:
                self._send_json({"ok": False, "error": "Módulo SEI indisponível."}, 500)
                return
            body = json.loads(self._read_body().decode("utf-8") or "{}")
            modo = body.get("modo") or "interno"
            try:
                self._send_json(_SEI.call(_SEI._op_launch, modo, timeout=45))
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        if parsed.path == "/api/sei/close":
            if not _SEI:
                self._send_json({"ok": True})
                return
            try:
                self._send_json(_SEI.call(_SEI._op_close, timeout=20))
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        if parsed.path == "/api/sei/processo":
            if not _SEI:
                self._send_json({"ok": False, "error": "Módulo SEI indisponível."}, 500)
                return
            body = json.loads(self._read_body().decode("utf-8") or "{}")
            try:
                self._send_json(
                    _SEI.call(
                        _SEI._op_abrir_processo,
                        body.get("processo") or "",
                        str(body.get("contrato_num") or ""),
                        timeout=45,
                    )
                )
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        if parsed.path == "/api/sei/baixar":
            if not _SEI:
                self._send_json({"ok": False, "error": "Módulo SEI indisponível."}, 500)
                return
            body = json.loads(self._read_body().decode("utf-8") or "{}")
            try:
                res = _SEI.call(
                    _SEI._op_baixar_documentos,
                    body.get("sei_ids") or [],
                    str(body.get("contrato_num") or ""),
                    str(body.get("ym") or "2026-06"),
                    timeout=180,
                )
                # Registra cada arquivo baixado no FILE_REGISTRY para o front-end poder puxar e tratar na hora
                for b in res.get("baixados") or []:
                    fp = Path(b["path"])
                    if fp.exists():
                        fid = register_file(fp)
                        b["file_id"] = fid
                        b["url"] = f"/api/onedrive/file?id={fid}"
                        b["inline_url"] = f"/api/onedrive/file?id={fid}&inline=1"
                self._send_json(res)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        if parsed.path == "/api/sei/auto_produto":
            if not _SEI or not _AI:
                self._send_json({"ok": False, "error": "Módulos SEI/IA indisponíveis."}, 500)
                return
            body = json.loads(self._read_body().decode("utf-8") or "{}")
            prod = str(body.get("prod") or "05A")
            ym = str(body.get("ym") or "2026-06")
            ct_num = str(body.get("contrato_num") or "")
            proc = str(body.get("processo") or "")
            try:
                st = _SEI.call(_SEI._op_status, False, timeout=20)
                if not st.get("open") or not st.get("logged_in"):
                    self._send_json({
                        "ok": False,
                        "needs_login": True,
                        "error": "Você precisa estar logado no SEI primeiro. Clique em 'Abrir SEI (Interno/Externo)' e faça seu login no Chrome.",
                    })
                    return
                ct_info = _CONTRATOS_SEI_MAP.get(ct_num) or {}
                res = _AI.investigar_e_baixar_sei_com_ia(
                    prod=prod,
                    ym=ym,
                    contrato_num=ct_num,
                    processo_inicial=proc,
                    contrato_info=ct_info,
                    sei_worker=_SEI,
                    register_file_fn=register_file,
                )
                self._send_json(res)
            except Exception as e:
                _SEI.ai_live_status["running"] = False
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ---- Automação ICM Web (RT-08B) ----
        if parsed.path == "/api/icm8b/auto":
            try:
                import base64
                import icm_8b_preencher_modelo as _PM
                body = json.loads(self._read_body().decode("utf-8") or "{}")
                ym_filtro = body.get("ym")
                uploads = body.get("files") or []
                saved_paths = []
                if uploads:
                    _PM.PRODUTO_8B_DIR.mkdir(parents=True, exist_ok=True)
                    for up in uploads:
                        fname = re.sub(r"[^A-Za-z0-9._\- ()ªº]", "_", up.get("name") or "icm_upload.xlsx")
                        raw_b = base64.b64decode(up.get("base64") or "")
                        if raw_b:
                            dest = _PM.PRODUTO_8B_DIR / fname
                            dest.write_bytes(raw_b)
                            saved_paths.append(dest)
                res = _PM.processar_pasta(ym=ym_filtro)
                res["uploaded"] = [p.name for p in saved_paths]
                self._send_json(res)
            except Exception as e:
                self._send_json({"ok": False, "error": str(e)}, 500)
            return

        # ---- Assistente IA Gemini (Config + Chat com Ferramentas) ----
        if parsed.path == "/api/ai/config":
            if not _AI:
                self._send_json({"ok": False, "error": "Módulo ai_agent indisponível."}, 500)
                return
            body = json.loads(self._read_body().decode("utf-8") or "{}")
            self._send_json(_AI.save_ai_config(body.get("api_key"), body.get("model")))
            return

        if parsed.path == "/api/ai/chat":
            if not _AI:
                self._send_json({"ok": False, "error": "Módulo ai_agent indisponível."}, 500)
                return
            body = json.loads(self._read_body().decode("utf-8") or "{}")
            handlers = {
                "sei_status": lambda: _SEI.call(_SEI._op_status, False, timeout=20) if _SEI else {"open": False, "logged_in": False},
                "sei_investigar": lambda prod, ym, ct: _AI.investigar_e_baixar_sei_com_ia(
                    prod=prod,
                    ym=ym,
                    contrato_num=str(ct or ""),
                    processo_inicial="",
                    contrato_info=_CONTRATOS_SEI_MAP.get(str(ct or "")) or {},
                    sei_worker=_SEI,
                    register_file_fn=register_file,
                ),
            }
            res = _AI.run_agent_chat(body.get("messages") or [], body.get("context") or {}, handlers)
            self._send_json(res)
            return

        if parsed.path.startswith("/api/storage/blob/"):
            bid = sanitize_blob_id(parsed.path.split("/")[-1])
            if not bid:
                self._send_json({"ok": False, "error": "id inválido"}, 400)
                return
            raw = self._read_body()
            ctype = self.headers.get("Content-Type") or "application/octet-stream"
            bpath = BLOBS_DIR / bid
            bpath.write_bytes(raw)
            now = datetime.now().isoformat()
            con = _rt_conn()
            try:
                con.execute(
                    "INSERT OR REPLACE INTO rt_blobs_meta (id, content_type, size, updated_at) VALUES (?, ?, ?, ?)",
                    (bid, ctype, len(raw), now),
                )
                con.commit()
            finally:
                con.close()
            self._send_json({"ok": True, "id": bid, "url": f"/api/storage/blob/{bid}", "size": len(raw)})
            return
        self.send_error(404)

    def do_DELETE(self):
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query)
        if parsed.path == "/api/storage/doc":
            doc_path = (qs.get("path") or [""])[0]
            if doc_path:
                con = _rt_conn()
                try:
                    con.execute("DELETE FROM rt_docs WHERE path = ?", (doc_path,))
                    con.commit()
                finally:
                    con.close()
            self._send_json({"ok": True})
            return

        if parsed.path.startswith("/api/sgm/prateleira/"):
            id_str = parsed.path.split("/")[-1]
            if id_str.isdigit():
                self._send_json(sgm_prateleira_delete(int(id_str)))
                return
        self.send_error(404)

    def log_message(self, fmt, *args):
        pass


class ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    init_local_storage()
    port = 8051
    print(f"Elaborador RT + Disco Local + OneDrive + SGM-DNIT rodando em http://127.0.0.1:{port}/")
    with ThreadedHTTPServer(("127.0.0.1", port), ElaboradorHandler) as httpd:
        httpd.serve_forever()
