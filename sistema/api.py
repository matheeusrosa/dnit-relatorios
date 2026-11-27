import json
import os
import re
import tempfile
from datetime import datetime
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from database import create_backup, get_connection, init_db
from dossier_scanner import scan_dossier, sync_entregas_from_onedrive
from excel_engine import audit_excel_medicao, export_consolidated_excel
from seed_data import calc_competencia_from_num, parse_boletim_full, seed_all

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIST = BASE_DIR / "frontend" / "dist"
WORKSPACE_ROOT = BASE_DIR.parent

app = FastAPI(
    title="SGM-DNIT API | Contrato 393/2022 – UL Altamira",
    description="API corporativa híbrida (FastAPI + React) para gestão de medições, produtos, prateleira, empenhos, relatórios e auditoria Excel.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def row_to_dict(row):
    return dict(row) if row is not None else None


def rows_to_list(rows):
    return [dict(r) for r in rows]


# ======================== DASHBOARD ========================
@app.get("/api/dashboard")
def api_dashboard():
    conn = get_connection()
    configs = {r["chave"]: r["valor"] for r in conn.execute("SELECT chave, valor FROM configuracoes").fetchall()}
    meds_of = rows_to_list(conn.execute("SELECT * FROM medicoes WHERE oficial=1 ORDER BY numero ASC").fetchall())
    prods = rows_to_list(conn.execute("SELECT * FROM catalogo_produtos WHERE ativo=1 ORDER BY linha_boletim ASC").fetchall())
    prat = rows_to_list(conn.execute("SELECT * FROM prateleira ORDER BY competencia ASC, id ASC").fetchall())
    emps = rows_to_list(conn.execute("SELECT * FROM empenhos ORDER BY id ASC").fetchall())
    entregas = rows_to_list(conn.execute("SELECT * FROM entregas_relatorios ORDER BY competencia DESC, id ASC").fetchall())
    auds = rows_to_list(
        conn.execute(
            "SELECT id, arquivo_nome, medicao_detectada, total_erros_criticos, total_alertas, total_ok, criado_em FROM auditorias ORDER BY id DESC LIMIT 5"
        ).fetchall()
    )
    conn.close()

    aprovadas = [m for m in meds_of if m["status"] in ("Aprovada", "Zerada")]
    pendentes = [m for m in meds_of if m["status"] not in ("Aprovada", "Zerada", "Substituida")]
    last_aprov = aprovadas[-1] if aprovadas else None

    global_pi = float(configs.get("valor_global_pi", 28402298.31))
    fator_padrao = float(configs.get("fator_reajuste_padrao", 1.225))
    acum_aprov = last_aprov["valor_acumulado_pi"] if last_aprov else 0.0
    saldo_global_pi = round(global_pi - acum_aprov, 2)
    saldo_itens_pi = round(sum(p["saldo_valor_aprovado_pi"] for p in prods if p["bloco"] != "Estorno"), 2)

    non_zero_aprov = [m["valor_mes_pi"] for m in aprovadas if m["valor_mes_pi"] > 0]
    media_6m_pi = round(sum(non_zero_aprov[-6:]) / len(non_zero_aprov[-6:]), 2) if non_zero_aprov else 0.0
    media_6m_pir = round(media_6m_pi * fator_padrao, 2)

    prat_ativos = [p for p in prat if p["status"] != "Medido"]
    prat_pi = round(sum(p["valor_pi"] for p in prat_ativos), 2)
    prat_pir = round(sum(p["valor_pi_r"] for p in prat_ativos), 2)

    emp_total = round(sum(e["valor_empenhado"] for e in emps), 2)
    emp_usado = round(sum(e["valor_utilizado"] for e in emps), 2)
    emp_saldo = round(sum(e["saldo_disponivel"] for e in emps if e["status"] == "Ativo"), 2)

    blocos = {}
    for p in prods:
        b = p["bloco"]
        if b == "Estorno":
            continue
        if b not in blocos:
            blocos[b] = {"bloco": b, "contratado": 0.0, "aprovado": 0.0, "pendente": 0.0, "saldo": 0.0}
        blocos[b]["contratado"] += p["valor_contratado_pi"]
        blocos[b]["aprovado"] += p["valor_acumulado_aprovado_pi"]
        blocos[b]["pendente"] += p["valor_pendente_47_pi"]
        blocos[b]["saldo"] += p["saldo_valor_aprovado_pi"]

    blocos_list = []
    for b_name in ["Etapa Inicial", "4ª e 5ª Etapas", "2ª Adequação"]:
        if b_name in blocos:
            item = blocos[b_name]
            item["pct"] = round((item["aprovado"] / item["contratado"]) * 100, 1) if item["contratado"] > 0 else 0.0
            blocos_list.append({k: (round(v, 2) if isinstance(v, float) else v) for k, v in item.items()})

    criticos = []
    for p in prods:
        if p["valor_contratado_pi"] > 0 and p["bloco"] != "Estorno":
            pct_rest = (p["saldo_valor_aprovado_pi"] / p["valor_contratado_pi"]) * 100
            if pct_rest <= 20.0:
                criticos.append(
                    {
                        "codigo": p["codigo"],
                        "bloco": p["bloco"],
                        "descricao": p["descricao"],
                        "saldo_qtd": p["saldo_qtd_aprovado"],
                        "unidade": p["unidade"],
                        "saldo_valor": p["saldo_valor_aprovado_pi"],
                        "pct_restante": round(max(pct_rest, 0.0), 1),
                    }
                )

    alertas = []
    if emp_saldo <= 0:
        alertas.append(
            {
                "nivel": "critico",
                "titulo": "Saldo de Empenho Zerado — Medições Represadas",
                "texto": f"Última medição aprovada: {last_aprov['numero']}ª ({last_aprov['mes_label']}). Passivo estimado em prateleira: R$ {prat_pir:,.2f} (PI+R).",
            }
        )
    if pendentes:
        nomes_p = ", ".join(f"{m['numero']}ª ({m['mes_label']})" for m in pendentes)
        alertas.append(
            {
                "nivel": "alerta",
                "titulo": f"{len(pendentes)} Medição(ões) Aguardando Oficialização",
                "texto": f"Pendente(s): {nomes_p}. Execute o Auditor de Planilha antes do envio oficial ao DNIT.",
            }
        )
    entregas_abertas = [e for e in entregas if e["status"] not in ("Entregue DNIT", "Aprovado")]
    if entregas_abertas:
        alertas.append(
            {
                "nivel": "info",
                "titulo": f"{len(entregas_abertas)} Relatório(s)/Produto(s) em Revisão ou Elaboração",
                "texto": "Acompanhe o checklist em Relatórios & Obras para manter os entregáveis prontos assim que o empenho for liberado.",
            }
        )

    return {
        "configs": configs,
        "kpis": {
            "valor_global_pi": global_pi,
            "acumulado_aprovado_pi": round(acum_aprov, 2),
            "pct_executado": round((acum_aprov / global_pi) * 100, 2) if global_pi else 0.0,
            "saldo_global_pi": saldo_global_pi,
            "saldo_itens_pi": saldo_itens_pi,
            "ultima_aprovada_num": last_aprov["numero"] if last_aprov else 0,
            "ultima_aprovada_label": last_aprov["mes_label"] if last_aprov else "-",
            "ultima_aprovada_valor_pi": last_aprov["valor_mes_pi"] if last_aprov else 0.0,
            "qtd_aprovadas": len(aprovadas),
            "qtd_pendentes": len(pendentes),
            "pendente_pi": round(sum(m["valor_mes_pi"] for m in pendentes), 2),
            "pendente_pir": round(sum(m["valor_mes_pi_r"] for m in pendentes), 2),
            "prateleira_pi": prat_pi,
            "prateleira_pir": prat_pir,
            "prateleira_qtd": len(prat_ativos),
            "empenho_total": emp_total,
            "empenho_utilizado": emp_usado,
            "empenho_saldo": emp_saldo,
            "media_6m_pi": media_6m_pi,
            "media_6m_pir": media_6m_pir,
            "fator_reajuste": fator_padrao,
        },
        "blocos": blocos_list,
        "produtos_criticos": criticos[:12],
        "alertas": alertas,
        "serie_medicoes": [
            {
                "numero": m["numero"],
                "label": f"{m['numero']}ª",
                "mes_label": m["mes_label"],
                "competencia": m["competencia"],
                "status": m["status"],
                "mes_pi": m["valor_mes_pi"],
                "acum_pi": m["valor_acumulado_pi"],
                "global_pi": m["valor_global_pi"],
                "mes_pir": m["valor_mes_pi_r"],
            }
            for m in meds_of
        ],
        "ultimas_auditorias": auds,
    }


# ======================== MEDICOES ========================
@app.get("/api/medicoes")
def get_medicoes(incluir_substituidas: int = 0):
    conn = get_connection()
    if incluir_substituidas == 1:
        rows = conn.execute("SELECT * FROM medicoes ORDER BY numero DESC, oficial DESC").fetchall()
    else:
        rows = conn.execute("SELECT * FROM medicoes WHERE oficial=1 ORDER BY numero DESC").fetchall()
    conn.close()
    return rows_to_list(rows)


@app.post("/api/medicoes", status_code=201)
async def create_medicao(request: Request):
    d = await request.json()
    conn = get_connection()
    num = int(d["numero"])
    comp = d.get("competencia") or calc_competencia_from_num(num)[0]
    mes_label = d.get("mes_label") or calc_competencia_from_num(num)[1]
    val_mes = float(d.get("valor_mes_pi", 0))
    fator = float(d.get("fator_reajuste", 1.225))
    val_pir = round(val_mes * fator, 2)
    val_reaj = round(val_pir - val_mes, 2)

    prev = conn.execute(
        "SELECT valor_acumulado_pi, valor_global_pi FROM medicoes WHERE oficial=1 AND numero < ? ORDER BY numero DESC LIMIT 1",
        (num,),
    ).fetchone()
    val_ant = float(d.get("valor_anterior_pi", prev["valor_acumulado_pi"] if prev else 0.0))
    val_glob = float(d.get("valor_global_pi", prev["valor_global_pi"] if prev else 28402298.31))
    val_acum = round(val_ant + val_mes, 2)
    saldo = round(val_glob - val_acum, 2)

    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO medicoes (
            numero, competencia, mes_label, periodo_texto, status, oficial,
            valor_global_pi, valor_anterior_pi, valor_mes_pi, valor_acumulado_pi,
            saldo_pi, fator_reajuste, valor_reajuste, valor_mes_pi_r,
            qtd_itens_medidos, processo_sei, nota_fiscal, data_envio,
            data_aprovacao, data_pagamento, observacoes
        ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            num, comp, mes_label, d.get("periodo_texto", ""),
            d.get("status", "Em Elaboracao"), val_glob, val_ant, val_mes,
            val_acum, saldo, fator, val_reaj, val_pir,
            int(d.get("qtd_itens_medidos", 0)), d.get("processo_sei", ""),
            d.get("nota_fiscal", ""), d.get("data_envio", ""),
            d.get("data_aprovacao", ""), d.get("data_pagamento", ""),
            d.get("observacoes", ""),
        ),
    )
    new_id = cur.lastrowid
    conn.commit()
    row = row_to_dict(conn.execute("SELECT * FROM medicoes WHERE id=?", (new_id,)).fetchone())
    conn.close()
    return row


@app.get("/api/medicoes/{med_id}")
def get_medicao_detail(med_id: int):
    conn = get_connection()
    med = row_to_dict(conn.execute("SELECT * FROM medicoes WHERE id=?", (med_id,)).fetchone())
    if not med:
        conn.close()
        raise HTTPException(status_code=404, detail="Medição não encontrada")
    itens = rows_to_list(
        conn.execute("SELECT * FROM medicao_itens WHERE medicao_id=? ORDER BY linha_boletim ASC", (med_id,)).fetchall()
    )
    conn.close()
    med["itens"] = itens
    return med


@app.put("/api/medicoes/{med_id}")
async def update_medicao(med_id: int, request: Request):
    d = await request.json()
    conn = get_connection()
    med = row_to_dict(conn.execute("SELECT * FROM medicoes WHERE id=?", (med_id,)).fetchone())
    if not med:
        conn.close()
        raise HTTPException(status_code=404, detail="Medição não encontrada")

    val_mes = float(d.get("valor_mes_pi", med["valor_mes_pi"]))
    fator = float(d.get("fator_reajuste", med["fator_reajuste"]))
    val_pir = round(val_mes * fator, 2)
    val_reaj = round(val_pir - val_mes, 2)
    val_ant = float(d.get("valor_anterior_pi", med["valor_anterior_pi"]))
    val_acum = round(val_ant + val_mes, 2)
    val_glob = float(d.get("valor_global_pi", med["valor_global_pi"]))
    saldo = round(val_glob - val_acum, 2)

    conn.execute(
        """
        UPDATE medicoes SET
            status=?, periodo_texto=?, valor_mes_pi=?, valor_anterior_pi=?,
            valor_acumulado_pi=?, saldo_pi=?, fator_reajuste=?,
            valor_reajuste=?, valor_mes_pi_r=?, processo_sei=?,
            nota_fiscal=?, data_envio=?, data_aprovacao=?, data_pagamento=?,
            observacoes=?, atualizado_em=datetime('now','localtime')
        WHERE id=?
        """,
        (
            d.get("status", med["status"]),
            d.get("periodo_texto", med["periodo_texto"]),
            val_mes, val_ant, val_acum, saldo, fator, val_reaj, val_pir,
            d.get("processo_sei", med["processo_sei"]),
            d.get("nota_fiscal", med["nota_fiscal"]),
            d.get("data_envio", med["data_envio"]),
            d.get("data_aprovacao", med["data_aprovacao"]),
            d.get("data_pagamento", med["data_pagamento"]),
            d.get("observacoes", med["observacoes"]),
            med_id,
        ),
    )
    conn.commit()
    updated = row_to_dict(conn.execute("SELECT * FROM medicoes WHERE id=?", (med_id,)).fetchone())
    conn.close()
    return updated


@app.delete("/api/medicoes/{med_id}")
def delete_medicao(med_id: int):
    conn = get_connection()
    conn.execute("DELETE FROM medicoes WHERE id=?", (med_id,))
    conn.commit()
    conn.close()
    return {"deleted": med_id}


# ======================== PRODUTOS ========================
@app.get("/api/produtos")
def get_produtos(todos: int = 0):
    conn = get_connection()
    if todos == 1:
        rows = conn.execute("SELECT * FROM catalogo_produtos ORDER BY linha_boletim ASC").fetchall()
    else:
        rows = conn.execute("SELECT * FROM catalogo_produtos WHERE ativo=1 ORDER BY linha_boletim ASC").fetchall()
    conn.close()
    return rows_to_list(rows)


# ======================== PRATELEIRA ========================
@app.get("/api/prateleira")
def get_prateleira():
    conn = get_connection()
    rows = conn.execute("SELECT * FROM prateleira ORDER BY competencia ASC, id ASC").fetchall()
    conn.close()
    return rows_to_list(rows)


@app.post("/api/prateleira", status_code=201)
async def create_prateleira(request: Request):
    d = await request.json()
    qtd = float(d.get("quantidade", 1))
    pu = float(d.get("preco_unitario", 0))
    val_pi = float(d.get("valor_pi", round(qtd * pu, 2)))
    fator = float(d.get("fator_reajuste", 1.225))
    val_pir = round(val_pi * fator, 2)

    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO prateleira (
            competencia, tipo, produto_codigo, bloco, descricao, unidade,
            quantidade, preco_unitario, valor_pi, fator_reajuste, valor_pi_r,
            prioridade, status, local_km, observacoes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            d.get("competencia", "2026-11"), d.get("tipo", "Por Demanda"),
            d.get("produto_codigo", "PRODUTO"), d.get("bloco", "4ª e 5ª Etapas"),
            d.get("descricao", ""), d.get("unidade", "unid."),
            qtd, pu, round(val_pi, 2), fator, val_pir,
            d.get("prioridade", "Alta"), d.get("status", "Pronto p/ Medir"),
            d.get("local_km", ""), d.get("observacoes", ""),
        ),
    )
    nid = cur.lastrowid
    conn.commit()
    row = row_to_dict(conn.execute("SELECT * FROM prateleira WHERE id=?", (nid,)).fetchone())
    conn.close()
    return row


@app.put("/api/prateleira/{item_id}")
async def update_prateleira(item_id: int, request: Request):
    d = await request.json()
    conn = get_connection()
    cur_row = row_to_dict(conn.execute("SELECT * FROM prateleira WHERE id=?", (item_id,)).fetchone())
    if not cur_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Item não encontrado")

    qtd = float(d.get("quantidade", cur_row["quantidade"]))
    pu = float(d.get("preco_unitario", cur_row["preco_unitario"]))
    val_pi = float(d.get("valor_pi", round(qtd * pu, 2)))
    fator = float(d.get("fator_reajuste", cur_row["fator_reajuste"]))
    val_pir = round(val_pi * fator, 2)

    conn.execute(
        """
        UPDATE prateleira SET
            competencia=?, tipo=?, produto_codigo=?, bloco=?, descricao=?, unidade=?,
            quantidade=?, preco_unitario=?, valor_pi=?, fator_reajuste=?, valor_pi_r=?,
            prioridade=?, status=?, local_km=?, observacoes=?
        WHERE id=?
        """,
        (
            d.get("competencia", cur_row["competencia"]),
            d.get("tipo", cur_row["tipo"]),
            d.get("produto_codigo", cur_row["produto_codigo"]),
            d.get("bloco", cur_row["bloco"]),
            d.get("descricao", cur_row["descricao"]),
            d.get("unidade", cur_row["unidade"]),
            qtd, pu, round(val_pi, 2), fator, val_pir,
            d.get("prioridade", cur_row["prioridade"]),
            d.get("status", cur_row["status"]),
            d.get("local_km", cur_row["local_km"]),
            d.get("observacoes", cur_row["observacoes"]),
            item_id,
        ),
    )
    conn.commit()
    row = row_to_dict(conn.execute("SELECT * FROM prateleira WHERE id=?", (item_id,)).fetchone())
    conn.close()
    return row


@app.delete("/api/prateleira/{item_id}")
def delete_prateleira(item_id: int):
    conn = get_connection()
    conn.execute("DELETE FROM prateleira WHERE id=?", (item_id,))
    conn.commit()
    conn.close()
    return {"deleted": item_id}


# ======================== EMPENHOS ========================
@app.get("/api/empenhos")
def get_empenhos():
    conn = get_connection()
    rows = conn.execute("SELECT * FROM empenhos ORDER BY id DESC").fetchall()
    conn.close()
    return rows_to_list(rows)


@app.post("/api/empenhos", status_code=201)
async def create_empenho(request: Request):
    d = await request.json()
    emp = float(d.get("valor_empenhado", 0))
    usado = float(d.get("valor_utilizado", 0))
    saldo = round(emp - usado, 2)
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO empenhos (
            numero_ne, data_emissao, exercicio, fonte, valor_empenhado,
            valor_utilizado, saldo_disponivel, status, observacoes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            d.get("numero_ne", ""), d.get("data_emissao", datetime.now().strftime("%Y-%m-%d")),
            int(d.get("exercicio", 2026)), d.get("fonte", "DNIT / Orçamento Federal"),
            emp, usado, saldo, d.get("status", "Ativo"), d.get("observacoes", ""),
        ),
    )
    nid = cur.lastrowid
    conn.commit()
    row = row_to_dict(conn.execute("SELECT * FROM empenhos WHERE id=?", (nid,)).fetchone())
    conn.close()
    return row


@app.put("/api/empenhos/{emp_id}")
async def update_empenho(emp_id: int, request: Request):
    d = await request.json()
    conn = get_connection()
    cur_row = row_to_dict(conn.execute("SELECT * FROM empenhos WHERE id=?", (emp_id,)).fetchone())
    if not cur_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Empenho não encontrado")
    emp = float(d.get("valor_empenhado", cur_row["valor_empenhado"]))
    usado = float(d.get("valor_utilizado", cur_row["valor_utilizado"]))
    saldo = round(emp - usado, 2)
    conn.execute(
        """
        UPDATE empenhos SET numero_ne=?, data_emissao=?, exercicio=?, fonte=?,
            valor_empenhado=?, valor_utilizado=?, saldo_disponivel=?, status=?, observacoes=?
        WHERE id=?
        """,
        (
            d.get("numero_ne", cur_row["numero_ne"]),
            d.get("data_emissao", cur_row["data_emissao"]),
            int(d.get("exercicio", cur_row["exercicio"])),
            d.get("fonte", cur_row["fonte"]),
            emp, usado, saldo, d.get("status", cur_row["status"]),
            d.get("observacoes", cur_row["observacoes"]),
            emp_id,
        ),
    )
    conn.commit()
    row = row_to_dict(conn.execute("SELECT * FROM empenhos WHERE id=?", (emp_id,)).fetchone())
    conn.close()
    return row


@app.delete("/api/empenhos/{emp_id}")
def delete_empenho(emp_id: int):
    conn = get_connection()
    conn.execute("DELETE FROM empenhos WHERE id=?", (emp_id,))
    conn.commit()
    conn.close()
    return {"deleted": emp_id}


# ======================== ENTREGAS & CONTRATOS SUPERVISIONADOS ========================
@app.get("/api/entregas")
def get_entregas(competencia: Optional[str] = None):
    conn = get_connection()
    if competencia:
        rows = conn.execute("SELECT * FROM entregas_relatorios WHERE competencia=? ORDER BY id ASC", (competencia,)).fetchall()
    else:
        rows = conn.execute("SELECT * FROM entregas_relatorios ORDER BY competencia DESC, id ASC").fetchall()
    conn.close()
    return rows_to_list(rows)


@app.post("/api/entregas", status_code=201)
async def create_entrega(request: Request):
    d = await request.json()
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO entregas_relatorios (
            competencia, produto_codigo, titulo, categoria, responsavel,
            prazo, status, processo_sei, observacoes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            d.get("competencia", "2026-11"), d.get("produto_codigo", "PRODUTO 01"),
            d.get("titulo", ""), d.get("categoria", "Mensal"),
            d.get("responsavel", "Matheus Nascimento Rosa"),
            d.get("prazo", ""), d.get("status", "Não Iniciado"),
            d.get("processo_sei", ""), d.get("observacoes", ""),
        ),
    )
    nid = cur.lastrowid
    conn.commit()
    row = row_to_dict(conn.execute("SELECT * FROM entregas_relatorios WHERE id=?", (nid,)).fetchone())
    conn.close()
    return row


@app.put("/api/entregas/{ent_id}")
async def update_entrega(ent_id: int, request: Request):
    d = await request.json()
    conn = get_connection()
    cur_row = row_to_dict(conn.execute("SELECT * FROM entregas_relatorios WHERE id=?", (ent_id,)).fetchone())
    if not cur_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Entrega não encontrada")
    conn.execute(
        """
        UPDATE entregas_relatorios SET
            competencia=?, produto_codigo=?, titulo=?, categoria=?, responsavel=?,
            prazo=?, status=?, processo_sei=?, observacoes=?,
            atualizado_em=datetime('now','localtime')
        WHERE id=?
        """,
        (
            d.get("competencia", cur_row["competencia"]),
            d.get("produto_codigo", cur_row["produto_codigo"]),
            d.get("titulo", cur_row["titulo"]),
            d.get("categoria", cur_row["categoria"]),
            d.get("responsavel", cur_row["responsavel"]),
            d.get("prazo", cur_row["prazo"]),
            d.get("status", cur_row["status"]),
            d.get("processo_sei", cur_row["processo_sei"]),
            d.get("observacoes", cur_row["observacoes"]),
            ent_id,
        ),
    )
    conn.commit()
    row = row_to_dict(conn.execute("SELECT * FROM entregas_relatorios WHERE id=?", (ent_id,)).fetchone())
    conn.close()
    return row


@app.delete("/api/entregas/{ent_id}")
def delete_entrega(ent_id: int):
    conn = get_connection()
    conn.execute("DELETE FROM entregas_relatorios WHERE id=?", (ent_id,))
    conn.commit()
    conn.close()
    return {"deleted": ent_id}


@app.get("/api/contratos-supervisionados")
def get_contratos_sup():
    conn = get_connection()
    rows = conn.execute("SELECT * FROM contratos_supervisionados ORDER BY status ASC, id ASC").fetchall()
    conn.close()
    return rows_to_list(rows)


@app.post("/api/contratos-supervisionados", status_code=201)
async def create_contrato_sup(request: Request):
    d = await request.json()
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO contratos_supervisionados (
            numero_contrato, construtora, tipo_servico, rodovia, segmento,
            extensao_km, produtos_vinculados, ultima_medicao_obra, status, observacoes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            d.get("numero_contrato", ""), d.get("construtora", ""),
            d.get("tipo_servico", ""), d.get("rodovia", "BR-230/PA"),
            d.get("segmento", ""), float(d.get("extensao_km", 0)),
            d.get("produtos_vinculados", ""), d.get("ultima_medicao_obra", ""),
            d.get("status", "Ativo"), d.get("observacoes", ""),
        ),
    )
    nid = cur.lastrowid
    conn.commit()
    row = row_to_dict(conn.execute("SELECT * FROM contratos_supervisionados WHERE id=?", (nid,)).fetchone())
    conn.close()
    return row


@app.put("/api/contratos-supervisionados/{cs_id}")
async def update_contrato_sup(cs_id: int, request: Request):
    d = await request.json()
    conn = get_connection()
    cur_row = row_to_dict(conn.execute("SELECT * FROM contratos_supervisionados WHERE id=?", (cs_id,)).fetchone())
    if not cur_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Contrato não encontrado")
    conn.execute(
        """
        UPDATE contratos_supervisionados SET
            numero_contrato=?, construtora=?, tipo_servico=?, segmento=?,
            extensao_km=?, produtos_vinculados=?, ultima_medicao_obra=?, status=?, observacoes=?
        WHERE id=?
        """,
        (
            d.get("numero_contrato", cur_row["numero_contrato"]),
            d.get("construtora", cur_row["construtora"]),
            d.get("tipo_servico", cur_row["tipo_servico"]),
            d.get("segmento", cur_row["segmento"]),
            float(d.get("extensao_km", cur_row["extensao_km"])),
            d.get("produtos_vinculados", cur_row["produtos_vinculados"]),
            d.get("ultima_medicao_obra", cur_row["ultima_medicao_obra"]),
            d.get("status", cur_row["status"]),
            d.get("observacoes", cur_row["observacoes"]),
            cs_id,
        ),
    )
    conn.commit()
    row = row_to_dict(conn.execute("SELECT * FROM contratos_supervisionados WHERE id=?", (cs_id,)).fetchone())
    conn.close()
    return row


@app.delete("/api/contratos-supervisionados/{cs_id}")
def delete_contrato_sup(cs_id: int):
    conn = get_connection()
    conn.execute("DELETE FROM contratos_supervisionados WHERE id=?", (cs_id,))
    conn.commit()
    conn.close()
    return {"deleted": cs_id}


# ======================== AUDITORIA & IMPORTACAO EXCEL ========================
@app.get("/api/auditorias")
def get_auditorias():
    conn = get_connection()
    rows = conn.execute("SELECT * FROM auditorias ORDER BY id DESC LIMIT 25").fetchall()
    conn.close()
    out = []
    for r in rows:
        item = dict(r)
        try:
            item["resultado"] = json.loads(item["resultado_json"])
        except Exception:
            item["resultado"] = {}
        del item["resultado_json"]
        out.append(item)
    return out


@app.post("/api/auditar")
async def post_auditar(request: Request):
    conn = get_connection()
    last_aprov = conn.execute(
        "SELECT numero, valor_acumulado_pi FROM medicoes WHERE oficial=1 AND status IN ('Aprovada','Zerada') ORDER BY numero DESC LIMIT 1"
    ).fetchone()
    conn.close()
    expected_prev = last_aprov["valor_acumulado_pi"] if last_aprov else None

    ct = request.headers.get("content-type", "")
    if "multipart/form-data" in ct:
        form = await request.form()
        up = form.get("file")
        if not up or not getattr(up, "filename", "").lower().endswith(".xlsx"):
            raise HTTPException(status_code=400, detail="Envie uma planilha Excel (.xlsx)")
        tmp_dir = Path(tempfile.gettempdir()) / "sgm_dnit_uploads"
        tmp_dir.mkdir(parents=True, exist_ok=True)
        tmp_path = tmp_dir / up.filename
        tmp_path.write_bytes(await up.read())
        return audit_excel_medicao(tmp_path, expected_prev_acum=expected_prev)

    d = await request.json()
    preset = d.get("preset")
    if preset == "47":
        target = WORKSPACE_ROOT / "47ª Medição_JUN_2026__CONT_393_MAGNAENECON_22_09_2026.xlsx"
        if not target.exists():
            conn = get_connection()
            m47 = conn.execute("SELECT arquivo_origem FROM medicoes WHERE numero=47 AND oficial=1").fetchone()
            conn.close()
            if m47:
                target = Path(m47["arquivo_origem"])
        return audit_excel_medicao(target, expected_prev_acum=expected_prev)

    path_str = (d.get("path") or "").strip()
    if not path_str:
        raise HTTPException(status_code=400, detail="Informe o arquivo ou caminho da planilha .xlsx")
    target = Path(path_str)
    if not target.exists():
        raise HTTPException(status_code=404, detail=f"Arquivo não encontrado: {path_str}")
    return audit_excel_medicao(target, expected_prev_acum=expected_prev)


@app.post("/api/importar-medicao-excel", status_code=201)
async def post_importar_medicao(
    file: UploadFile = File(...),
    numero: Optional[str] = Form(None),
    status: str = Form("Pendente Empenho"),
):
    if not file.filename.lower().endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="Apenas arquivos .xlsx são aceitos")

    tmp_dir = Path(tempfile.gettempdir()) / "sgm_dnit_uploads"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    tmp_path = tmp_dir / file.filename
    tmp_path.write_bytes(await file.read())

    parsed = parse_boletim_full(tmp_path)
    if not parsed:
        raise HTTPException(status_code=400, detail="Não foi possível localizar a aba 'Boletim' na planilha.")

    m_num = re.match(r"^(\d+)[ªa°]", file.filename)
    num = int(numero) if (numero and numero.strip().isdigit()) else (int(m_num.group(1)) if m_num else 48)
    comp, mes_label = calc_competencia_from_num(num)

    tot = parsed["total"]
    val_mes = tot.get("mes_pi", 0.0)
    fator = 1.225
    if parsed["pi_reaj"] and val_mes > 0:
        cf = parsed["pi_reaj"] / val_mes
        if 1.0 <= cf <= 1.6:
            fator = round(cf, 5)
    val_pir = round(val_mes * fator, 2)
    val_reaj = round(val_pir - val_mes, 2)

    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO medicoes (
            numero, competencia, mes_label, periodo_texto, status, oficial,
            valor_global_pi, valor_anterior_pi, valor_mes_pi, valor_acumulado_pi,
            saldo_pi, fator_reajuste, valor_reajuste, valor_mes_pi_r,
            qtd_itens_medidos, arquivo_origem, observacoes
        ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            num, comp, mes_label, parsed["periodo"], status,
            round(tot.get("contratado_pi", 0.0), 2),
            round(tot.get("anterior_pi", 0.0), 2),
            round(val_mes, 2),
            round(tot.get("acumulado_pi", 0.0), 2),
            round(tot.get("saldo_pi", 0.0), 2),
            fator, val_reaj, val_pir,
            len(parsed["items_measured"]), file.filename,
            f"Importada via sistema em {datetime.now().strftime('%d/%m/%Y %H:%M')}.",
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
                med_id, it["linha"], it["codigo"], it["bloco"], it["descricao"],
                it["unidade"], it["preco_unitario"],
                round(it["qtd_mes"], 4), round(it["valor_mes_pi"], 2),
            ),
        )
    conn.commit()
    row = row_to_dict(conn.execute("SELECT * FROM medicoes WHERE id=?", (med_id,)).fetchone())
    conn.close()
    return row


# ======================== DOSSIE ONEDRIVE (FECHAMENTO DE PRODUTOS) ========================
@app.get("/api/dossie/{med_num}")
def api_dossie(med_num: int, sync: int = 0):
    return sync_entregas_from_onedrive(med_num) if sync == 1 else scan_dossier(med_num)


# ======================== EXPORTACAO & BACKUP ========================
@app.api_route("/api/exportar-excel", methods=["GET", "POST"])
def api_exportar_excel(download: int = 0):
    out_path = export_consolidated_excel()
    if download == 1:
        return FileResponse(
            out_path,
            filename=Path(out_path).name,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
    return {"arquivo": out_path, "nome": Path(out_path).name}


@app.post("/api/backup")
def api_backup():
    dst = create_backup()
    return {"backup": dst}


# ======================== SERVE REACT SPA BUILD ========================
if (FRONTEND_DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Endpoint não encontrado")
    target = FRONTEND_DIST / full_path
    if full_path and target.is_file():
        return FileResponse(str(target))
    idx = FRONTEND_DIST / "index.html"
    if idx.is_file():
        return FileResponse(str(idx))
    return JSONResponse({"status": "API FastAPI ativa. Build React pendente em sistema/frontend/dist."})


if __name__ == "__main__":
    import uvicorn

    init_db()
    seed_all(force_reset=False)
    port = int(os.environ.get("SGM_PORT", "8050"))
    print("\n============================================================")
    print("  SGM-DNIT v2.0 (Híbrido: React + Tailwind + FastAPI)")
    print(f"  Dashboard:   http://127.0.0.1:{port}")
    print(f"  API Swagger: http://127.0.0.1:{port}/docs")
    print("============================================================\n")
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="info")
