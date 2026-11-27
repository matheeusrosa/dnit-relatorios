# SGM-DNIT v2.0 — Sistema de Gestão de Medições, Produtos & Relatórios
**Arquitetura Híbrida Corporativa: React + Vite + Tailwind CSS + Recharts (Frontend) ↔ Python FastAPI + SQLite + OpenPyXL (Backend)**
**Contrato 393/2022 – Lote 02 | DNIT SR-PA / UL Altamira | BR-230/PA | Consórcio Magna/Enecon**

---

## Como abrir o sistema
1. Dê um **duplo clique** em **`INICIAR_SISTEMA.bat`**.
2. O servidor híbrido abrirá automaticamente no navegador em **http://127.0.0.1:8050** (e a documentação interativa da API fica em `http://127.0.0.1:8050/docs`).
3. Todos os dados são persistidos localmente em SQLite (`sistema/data/dnit_altamira.db`) com backups em `sistema/data/backups/`.

---

## Por que Arquitetura Híbrida?
* **Frontend (`sistema/frontend/`):** React 18, Vite 6, Tailwind CSS 4, Lucide Icons e Recharts — visual **white, moderno, minimalista e elegante** com menu lateral esquerdo, tipografia *Inter*, gráficos interativos de Curva S e Faturamento Mensal, modais e painéis laterais fluidos.
* **Backend (`sistema/api.py` + `excel_engine.py`):** Python + FastAPI + OpenPyXL — desempenho e precisão imbatíveis para ler, auditar e exportar planilhas complexas do DNIT.
* **Zero fricção no dia a dia:** o build de produção do React (`sistema/frontend/dist`) é servido diretamente pelo FastAPI em uma única porta (`8050`).

---

## Estrutura de Pastas

```text
DNIT Relatórios/
├── INICIAR_SISTEMA.bat         → Duplo clique para iniciar o sistema
├── README.md                   → Documentação rápida
├── 02_CONSOLIDADOS_EXCEL/      → Planilhas Mestres (.xlsx) geradas em 1 clique
├── 03_AUDITORIAS/              → Relatórios de auditoria pré-envio DNIT (.md)
└── sistema/
    ├── api.py                  → Servidor FastAPI + API REST + OpenAPI (/docs)
    ├── database.py             → Banco SQLite + sistema de backup
    ├── excel_engine.py         → Motor de auditoria (10 regras) e exportação Excel
    ├── seed_data.py            → Importador do histórico completo (OneDrive)
    ├── data/
    │   ├── dnit_altamira.db    → Banco local com as 47 medições e 531 lançamentos
    │   └── backups/            → Backups automáticos
    └── frontend/               → Aplicação React + Vite + Tailwind + Recharts
        ├── src/                → Código-fonte modular (components/, views/, lib/)
        └── dist/               → Build de produção servido pelo FastAPI
```
