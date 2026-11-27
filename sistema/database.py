import os
import shutil
import sqlite3
from datetime import datetime
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
BACKUP_DIR = DATA_DIR / "backups"
DB_PATH = DATA_DIR / "dnit_altamira.db"


def get_connection():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db():
    conn = get_connection()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS configuracoes (
            chave TEXT PRIMARY KEY,
            valor TEXT NOT NULL,
            descricao TEXT,
            atualizado_em TEXT DEFAULT (datetime('now', 'localtime'))
        );

        CREATE TABLE IF NOT EXISTS medicoes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            numero INTEGER NOT NULL,
            competencia TEXT NOT NULL,           -- Ex: '2026-05'
            mes_label TEXT NOT NULL,             -- Ex: 'Mai/2026'
            periodo_texto TEXT,                  -- Ex: '01/05/2026 A 31/05/2026'
            status TEXT NOT NULL DEFAULT 'Aprovada',
                -- 'Aprovada', 'Pendente Empenho', 'Em Elaboracao', 'Em Analise DNIT', 'Zerada', 'Substituida'
            oficial INTEGER NOT NULL DEFAULT 1,  -- 1 = oficial/ativa, 0 = versao duplicada/rascunho antigo
            valor_global_pi REAL DEFAULT 0,
            valor_anterior_pi REAL DEFAULT 0,
            valor_mes_pi REAL DEFAULT 0,
            valor_acumulado_pi REAL DEFAULT 0,
            saldo_pi REAL DEFAULT 0,
            fator_reajuste REAL DEFAULT 1.225,
            valor_reajuste REAL DEFAULT 0,
            valor_mes_pi_r REAL DEFAULT 0,
            qtd_itens_medidos INTEGER DEFAULT 0,
            processo_sei TEXT DEFAULT '',
            nota_fiscal TEXT DEFAULT '',
            data_envio TEXT DEFAULT '',
            data_aprovacao TEXT DEFAULT '',
            data_pagamento TEXT DEFAULT '',
            arquivo_origem TEXT DEFAULT '',
            observacoes TEXT DEFAULT '',
            criado_em TEXT DEFAULT (datetime('now', 'localtime')),
            atualizado_em TEXT DEFAULT (datetime('now', 'localtime'))
        );

        CREATE TABLE IF NOT EXISTS catalogo_produtos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            linha_boletim INTEGER,
            item_num TEXT,
            codigo TEXT NOT NULL,                -- Ex: 'PRODUTO 01'
            bloco TEXT NOT NULL,                 -- 'Etapa Inicial', '4ª e 5ª Etapas', '2ª Adequação', 'Estorno'
            descricao TEXT NOT NULL,
            frequencia TEXT DEFAULT 'Por Demanda', -- 'Mensal', 'Por Demanda', 'Ajuste'
            unidade TEXT DEFAULT 'unid.',
            qtd_contratada REAL DEFAULT 0,
            preco_unitario REAL DEFAULT 0,
            valor_contratado_pi REAL DEFAULT 0,
            qtd_acumulada_aprovada REAL DEFAULT 0,
            valor_acumulado_aprovado_pi REAL DEFAULT 0,
            qtd_pendente_47 REAL DEFAULT 0,
            valor_pendente_47_pi REAL DEFAULT 0,
            saldo_qtd_aprovado REAL DEFAULT 0,
            saldo_valor_aprovado_pi REAL DEFAULT 0,
            ativo INTEGER DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS medicao_itens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            medicao_id INTEGER NOT NULL,
            linha_boletim INTEGER,
            codigo TEXT,
            bloco TEXT,
            descricao TEXT NOT NULL,
            unidade TEXT,
            preco_unitario REAL DEFAULT 0,
            qtd_mes REAL DEFAULT 0,
            valor_mes_pi REAL DEFAULT 0,
            FOREIGN KEY (medicao_id) REFERENCES medicoes(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS prateleira (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            competencia TEXT NOT NULL,           -- Ex: '2026-06', '2026-07', 'Demanda'
            tipo TEXT NOT NULL DEFAULT 'Mensal', -- 'Mensal', 'Por Demanda', 'Medição Represada'
            produto_codigo TEXT NOT NULL,
            bloco TEXT DEFAULT '4ª e 5ª Etapas',
            descricao TEXT NOT NULL,
            unidade TEXT DEFAULT 'unid.',
            quantidade REAL DEFAULT 1,
            preco_unitario REAL DEFAULT 0,
            valor_pi REAL DEFAULT 0,
            fator_reajuste REAL DEFAULT 1.225,
            valor_pi_r REAL DEFAULT 0,
            prioridade TEXT DEFAULT 'Alta',      -- 'Crítica', 'Alta', 'Média', 'Baixa'
            status TEXT DEFAULT 'Pronto p/ Medir',
                -- 'Pronto p/ Medir', 'Em Elaboração', 'Incluído em Medição', 'Medido'
            local_km TEXT DEFAULT '',
            observacoes TEXT DEFAULT '',
            criado_em TEXT DEFAULT (datetime('now', 'localtime'))
        );

        CREATE TABLE IF NOT EXISTS empenhos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            numero_ne TEXT NOT NULL,
            data_emissao TEXT,
            exercicio INTEGER DEFAULT 2026,
            fonte TEXT DEFAULT 'DNIT / Orçamento Federal',
            valor_empenhado REAL NOT NULL DEFAULT 0,
            valor_utilizado REAL NOT NULL DEFAULT 0,
            saldo_disponivel REAL NOT NULL DEFAULT 0,
            status TEXT DEFAULT 'Ativo',         -- 'Ativo', 'Esgotado', 'Anulado', 'Solicitado'
            observacoes TEXT DEFAULT '',
            criado_em TEXT DEFAULT (datetime('now', 'localtime'))
        );

        CREATE TABLE IF NOT EXISTS contratos_supervisionados (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            numero_contrato TEXT NOT NULL,
            construtora TEXT NOT NULL,
            tipo_servico TEXT NOT NULL,          -- 'Conservação Pavimentada', 'Não Pavimentada', 'Sinalização BR-Legal', 'OAE / Pontes', 'Restauração / Pontos Críticos'
            rodovia TEXT DEFAULT 'BR-230/PA',
            segmento TEXT DEFAULT '',
            extensao_km REAL DEFAULT 0,
            produtos_vinculados TEXT DEFAULT '', -- Ex: '05A, 08A'
            ultima_medicao_obra TEXT DEFAULT '',
            status TEXT DEFAULT 'Ativo',
            observacoes TEXT DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS entregas_relatorios (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            competencia TEXT NOT NULL,           -- Ex: '2026-06', '2026-11'
            produto_codigo TEXT NOT NULL,
            titulo TEXT NOT NULL,
            categoria TEXT DEFAULT 'Mensal',     -- 'Mensal', 'Por Demanda', 'Técnico Especial'
            responsavel TEXT DEFAULT 'Matheus Nascimento Rosa',
            prazo TEXT DEFAULT '',
            status TEXT DEFAULT 'Em Elaboração',
                -- 'Não Iniciado', 'Em Elaboração', 'Em Revisão', 'Entregue DNIT', 'Aprovado'
            processo_sei TEXT DEFAULT '',
            observacoes TEXT DEFAULT '',
            atualizado_em TEXT DEFAULT (datetime('now', 'localtime'))
        );

        CREATE TABLE IF NOT EXISTS auditorias (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            arquivo_nome TEXT NOT NULL,
            arquivo_caminho TEXT,
            medicao_detectada TEXT,
            total_erros_criticos INTEGER DEFAULT 0,
            total_alertas INTEGER DEFAULT 0,
            total_ok INTEGER DEFAULT 0,
            resultado_json TEXT NOT NULL,
            criado_em TEXT DEFAULT (datetime('now', 'localtime'))
        );

        CREATE INDEX IF NOT EXISTS idx_medicoes_num ON medicoes(numero, oficial);
        CREATE INDEX IF NOT EXISTS idx_medicao_itens_mid ON medicao_itens(medicao_id);
        CREATE INDEX IF NOT EXISTS idx_entregas_comp ON entregas_relatorios(competencia);
        """
    )

    conn.commit()
    conn.close()


def create_backup():
    if not DB_PATH.exists():
        return None
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    dst = BACKUP_DIR / f"dnit_altamira_{ts}.db"
    shutil.copy2(DB_PATH, dst)
    # Keep last 20 backups
    backups = sorted(BACKUP_DIR.glob("dnit_altamira_*.db"))
    for old in backups[:-20]:
        try:
            old.unlink()
        except OSError:
            pass
    return str(dst)
