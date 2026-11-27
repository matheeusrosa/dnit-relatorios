#!/usr/bin/env python3
"""
Conector Profundo SEI-DNIT (Mãos e Olhos no Navegador para o Agente IA Gemini).

Capacidades reais dentro da sessão autenticada do SEI (sei.dnit.gov.br):
  - Abrir todas as pastas do processo ("Abrir todas as Pastas") para nunca perder documentos ocultos;
  - Detectar documentos cancelados/anulados na árvore (ícone/classe de cancelado);
  - Detectar e navegar para Processos Relacionados (processos filhos de medições mensais);
  - Pesquisar processos/documentos na barra geral do SEI;
  - Clicar e LER o conteúdo real de qualquer documento no `ifrVisualizacao`:
      * Textos HTML completos de Ofícios, Despachos, Notas Técnicas e Pareceres (onde constam retificações e devoluções);
      * Extração de texto das primeiras páginas de PDFs anexados (via PyMuPDF) + captura visual (screenshot) para o Gemini Vision ler cabeçalhos, períodos, carimbos e revisões;
  - Baixar os documentos validados pela IA para o OneDrive e disponibilizá-los ao Elaborador RT.
"""

import base64
import os
import queue
import re
import threading
import time
import unicodedata
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_LOCAL_DIR = BASE_DIR / "data_local"
SEI_PROFILE_DIR = DATA_LOCAL_DIR / "sei_profile"
SEI_DOWNLOADS_DIR = DATA_LOCAL_DIR / "sei_downloads"
SEI_URL_INTERNO = "https://sei.dnit.gov.br/sip/login.php?sigla_orgao_sistema=DNIT&sigla_sistema=SEI"
SEI_URL_EXTERNO = "https://sei.dnit.gov.br/sei/controlador_externo.php?acao=usuario_externo_logar&id_orgao_acesso_externo=0"

ONEDRIVE_ROOT = Path.home() / "OneDrive" / "COORDENAÇÃO ALTAMIRA"
CONTRATOS_ONEDRIVE = ONEDRIVE_ROOT / "4 - CONTRATOS SUPERVISIONADOS"

CONTRATOS_SEI_MAP = {
    "393": {
        "contrato": "02 00393/2022",
        "processo_sei": "50602.003972/2021-88",
        "empresa": "CONSÓRCIO MAGNA/ENECON",
        "pasta_onedrive": str(ONEDRIVE_ROOT / "3 - MEDIÇÕES SUPERVISORA"),
    },
    "264": {
        "contrato": "02 00264/2023",
        "processo_sei": "50602.001849/2022-11",
        "empresa": "LCM CONSTRUÇÃO E COMÉRCIO S/A",
        "pasta_onedrive": str(CONTRATOS_ONEDRIVE / "MEDIÇÕES LCM" / "264.2023 LCM"),
    },
    "267": {
        "contrato": "02 00267/2024",
        "processo_sei": "50602.000040/2023-45",
        "empresa": "LCM CONSTRUÇÃO E COMÉRCIO S/A",
        "pasta_onedrive": str(CONTRATOS_ONEDRIVE / "MEDIÇÕES LCM" / "267.2024 LCM"),
    },
    "310": {
        "contrato": "02 00310/2023",
        "processo_sei": "50602.001847/2022-14",
        "empresa": "LCM CONSTRUÇÃO E COMÉRCIO S/A",
        "pasta_onedrive": str(CONTRATOS_ONEDRIVE / "MEDIÇÕES LCM" / "310.2023 LCM"),
    },
    "419": {
        "contrato": "02 00419/2023",
        "processo_sei": "50602.001848/2022-69",
        "empresa": "VIA OESTE CONSTRUÇÕES LTDA",
        "pasta_onedrive": str(CONTRATOS_ONEDRIVE / "MEDIÇÕES VIA OESTE" / "419.2022 VIA OESTE"),
    },
    "424": {
        "contrato": "02 00424/2024",
        "processo_sei": "",
        "empresa": "PLENNUS ENGENHARIA LTDA",
        "pasta_onedrive": str(CONTRATOS_ONEDRIVE / "424.2024 PLENNUS"),
    },
    "437": {
        "contrato": "02 00437/2021",
        "processo_sei": "50602.002740/2021-11",
        "empresa": "LCM CONSTRUÇÃO E COMÉRCIO S/A",
        "pasta_onedrive": str(CONTRATOS_ONEDRIVE / "MEDIÇÕES LCM" / "437.2021 LCM"),
    },
    "438": {
        "contrato": "02 00438/2021",
        "processo_sei": "50602.002741/2021-57",
        "empresa": "LCM CONSTRUÇÃO E COMÉRCIO S/A",
        "pasta_onedrive": str(CONTRATOS_ONEDRIVE / "MEDIÇÕES LCM" / "438.2021 LCM"),
    },
    "558": {
        "contrato": "02 00558/2025",
        "processo_sei": "50602.002195/2024-05",
        "empresa": "ETHOS ENGENHARIA DE INFRAESTRUTURA S/A",
        "pasta_onedrive": str(CONTRATOS_ONEDRIVE / "558.2025 ETHOS"),
    },
    "665": {
        "contrato": "02 00665/2024",
        "processo_sei": "50602.002461/2023-19",
        "empresa": "LCM CONSTRUÇÃO E COMÉRCIO S/A",
        "pasta_onedrive": str(CONTRATOS_ONEDRIVE / "MEDIÇÕES LCM" / "665.2024 LCM"),
    },
    "709": {
        "contrato": "02 00709/2021",
        "processo_sei": "50602.001834/2021-64",
        "empresa": "SINALISA SEGURANÇA VIÁRIA LTDA",
        "pasta_onedrive": str(CONTRATOS_ONEDRIVE / "709.2021 SINALISA"),
    },
    "731": {
        "contrato": "02 00731/2022",
        "processo_sei": "50602.001528/2022-17",
        "empresa": "LCM CONSTRUÇÃO E COMÉRCIO S/A",
        "pasta_onedrive": str(CONTRATOS_ONEDRIVE / "MEDIÇÕES LCM" / "731.2023 LCM - PERIMETRO URBANO"),
    },
}


def norm(txt: str) -> str:
    s = unicodedata.normalize("NFD", str(txt or ""))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", s).upper().strip()


def sanitize_filename(name: str) -> str:
    s = re.sub(r'[<>:"/\\|?*\r\n]+', "_", str(name or "documento")).strip(" ._")
    return s[:140] or "documento"


def classificar_doc_sei(titulo: str) -> str:
    n = norm(titulo)
    if any(k in n for k in ["OFICIO", "DESPACHO", "NOTA TECNICA", "PARECER", "MEMORANDO", "ENCAMINHA", "DEVOLUCAO", "RETIFICA"]):
        return "despacho_oficio"
    if any(k in n for k in ["FOTOGRAF", "FOTOS", "RELATORIO FOTO", "RF "]):
        return "fotos"
    if any(k in n for k in ["DIARIO", "RDO", "DIARIO DE OBRA"]):
        return "diario"
    if any(k in n for k in ["MEDICAO", "BOLETIM", "BM ", "MP ", "CURVA S", "PLUVIOM", "PLANILHA", "RESUMO", "CRONOGRAMA"]):
        return "medicao"
    if any(k in n for k in ["ATESTADO", "NOTA FISCAL", "NF ", "CERTIDAO", "FGTS", "INSS"]):
        return "administrativo"
    if any(k in n for k in ["ENSAIO", "TECNOLOG", "LABORATOR"]):
        return "tecnologico"
    return "outros"


def find_browser_exe() -> str | None:
    for p in [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    ]:
        if os.path.exists(p):
            return p
    return None


class SEIConnector:
    def __init__(self):
        self._q: queue.Queue = queue.Queue()
        self._thread: threading.Thread | None = None
        self._pw = None
        self._ctx = None
        self._page = None
        self._current_proc = ""
        self._last_docs: list[dict] = []
        self._last_related: list[dict] = []
        self._lock = threading.Lock()
        # Estado em tempo real da investigação da IA (para a UI mostrar ao vivo)
        self.ai_live_status = {
            "running": False,
            "step": "",
            "logs": [],
            "screenshot": None,
        }

    def push_ai_log(self, msg: str, shot: str | None = None):
        self.ai_live_status["step"] = msg
        self.ai_live_status["logs"].append({"ts": time.strftime("%H:%M:%S"), "msg": msg})
        if len(self.ai_live_status["logs"]) > 40:
            self.ai_live_status["logs"] = self.ai_live_status["logs"][-40:]
        if shot:
            self.ai_live_status["screenshot"] = shot

    def reset_ai_log(self, running: bool = True):
        self.ai_live_status = {"running": running, "step": "Iniciando investigação no SEI…", "logs": [], "screenshot": None}

    def _ensure_thread(self):
        with self._lock:
            if self._thread is None or not self._thread.is_alive():
                self._thread = threading.Thread(target=self._loop, name="SEIConnectorWorker", daemon=True)
                self._thread.start()

    def _loop(self):
        while True:
            fn, args, kwargs, res_q = self._q.get()
            try:
                val = fn(*args, **kwargs)
                res_q.put((True, val))
            except Exception as e:
                res_q.put((False, str(e)))

    def call(self, fn, *args, timeout=120, **kwargs):
        self._ensure_thread()
        res_q: queue.Queue = queue.Queue(maxsize=1)
        self._q.put((fn, args, kwargs, res_q))
        ok, val = res_q.get(timeout=timeout)
        if not ok:
            raise RuntimeError(val)
        return val

    def _is_alive(self) -> bool:
        try:
            return self._page is not None and not self._page.is_closed()
        except Exception:
            return False

    def _take_shot(self, quality: int = 58) -> str | None:
        if not self._is_alive():
            return None
        try:
            raw = self._page.screenshot(type="jpeg", quality=quality, full_page=False)
            return "data:image/jpeg;base64," + base64.b64encode(raw).decode("ascii")
        except Exception:
            return None

    def _get_arvore_frame(self):
        if not self._is_alive():
            return None
        for fr in self._page.frames:
            nm = (fr.name or "").lower()
            ur = (fr.url or "").lower()
            if "arvore" in nm or "procedimento_visualizar" in ur:
                return fr
        return None

    def _get_vis_frame(self):
        if not self._is_alive():
            return None
        for fr in self._page.frames:
            nm = (fr.name or "").lower()
            ur = (fr.url or "").lower()
            if "visualizacao" in nm or "arvore_visualizar" in ur:
                return fr
        return None

    def _detect_login_state(self) -> dict:
        if not self._is_alive():
            return {"open": False, "logged_in": False, "mode": "closed", "url": "", "title": ""}
        url = self._page.url or ""
        try:
            title = self._page.title() or ""
        except Exception:
            title = ""
        low_url = url.lower()
        logged_in = False
        mode = "login"
        if "sei.dnit.gov.br" in low_url:
            if "controlador.php" in low_url and "login" not in low_url and "usuario_externo_logar" not in low_url:
                logged_in = True
                mode = "interno"
            elif "usuario_externo_controle_acessos" in low_url or "processo_acesso_externo" in low_url or "usuario_externo_acao" in low_url:
                logged_in = True
                mode = "externo"
            elif "usuario_externo_logar" in low_url:
                mode = "login_externo"
            else:
                try:
                    if self._page.locator("#txtPesquisaRapida, #frmProcedimentoPesquisaRapida, #ifrArvore").count() > 0:
                        logged_in = True
                        mode = "interno"
                except Exception:
                    pass
        return {
            "open": True,
            "logged_in": logged_in,
            "mode": mode,
            "url": url,
            "title": title,
            "current_proc": self._current_proc,
        }

    def _op_launch(self, modo: str = "interno") -> dict:
        if self._is_alive():
            try:
                self._page.bring_to_front()
            except Exception:
                pass
            return {"ok": True, **self._detect_login_state()}

        from playwright.sync_api import sync_playwright

        SEI_PROFILE_DIR.mkdir(parents=True, exist_ok=True)
        SEI_DOWNLOADS_DIR.mkdir(parents=True, exist_ok=True)

        exe = find_browser_exe()
        self._pw = sync_playwright().start()
        launch_args = {
            "user_data_dir": str(SEI_PROFILE_DIR),
            "headless": False,
            "accept_downloads": True,
            "viewport": {"width": 1360, "height": 860},
            "args": ["--disable-blink-features=AutomationControlled"],
        }
        if exe:
            launch_args["executable_path"] = exe

        self._ctx = self._pw.chromium.launch_persistent_context(**launch_args)
        self._page = self._ctx.pages[0] if self._ctx.pages else self._ctx.new_page()
        target = SEI_URL_EXTERNO if modo == "externo" else SEI_URL_INTERNO
        try:
            self._page.goto(target, wait_until="domcontentloaded", timeout=35000)
        except Exception:
            pass
        return {"ok": True, **self._detect_login_state()}

    def _op_close(self) -> dict:
        try:
            if self._ctx:
                self._ctx.close()
        except Exception:
            pass
        try:
            if self._pw:
                self._pw.stop()
        except Exception:
            pass
        self._ctx = None
        self._page = None
        self._pw = None
        self._current_proc = ""
        self._last_docs = []
        self._last_related = []
        return {"ok": True, "open": False, "logged_in": False}

    def _op_status(self, with_screenshot: bool = False) -> dict:
        st = self._detect_login_state()
        out = {"ok": True, **st}
        if with_screenshot and st["open"]:
            out["screenshot"] = self._take_shot()
        return out

    def _expand_all_folders_in_arvore(self, arvore_frame):
        """Clica em 'Abrir todas as Pastas' no SEI para expor 100% do histórico do contrato."""
        if arvore_frame is None:
            return
        try:
            # Tenta o botão nativo 'Abrir todas as Pastas' do SEI
            btn_all = arvore_frame.locator("#ancAbrirPastas, a[onclick*='abrirPastas'], img[title*='Abrir todas as Pastas'], a[title*='Abrir todas as Pastas']")
            if btn_all.count() > 0 and btn_all.first.is_visible():
                btn_all.first.click(timeout=5000)
                time.sleep(1.8)
                try:
                    self._page.wait_for_load_state("networkidle", timeout=8000)
                except Exception:
                    pass
                return
            # Caso contrário, clica em cada pasta fechada individualmente
            closed_folders = arvore_frame.locator("a[id^='anchorPASTA'], img[src*='pasta_fechada'], a[onclick*='carregarPasta']")
            cnt = min(closed_folders.count(), 25)
            for i in range(cnt):
                try:
                    el = closed_folders.nth(i)
                    if el.is_visible():
                        el.click(timeout=2500)
                        time.sleep(0.45)
                except Exception:
                    pass
        except Exception:
            pass

    def _extract_docs_and_related(self, expand_folders: bool = True) -> tuple[list[dict], list[dict]]:
        """Extrai todos os documentos (com ordem cronológica, pasta e status cancelado) + processos relacionados."""
        docs: list[dict] = []
        related: list[dict] = []
        if not self._is_alive():
            return docs, related

        arvore_frame = self._get_arvore_frame()
        if arvore_frame is not None:
            if expand_folders:
                self._expand_all_folders_in_arvore(arvore_frame)
            try:
                data = arvore_frame.evaluate(
                    """() => {
                        const docs = [];
                        const related = [];
                        let currentFolder = 'Raiz';

                        // Captura processos relacionados na árvore lateral do SEI
                        document.querySelectorAll('.infraArvoreNoRelacionado, a[href*="procedimento_trabalhar"][href*="id_procedimento"]').forEach((a, i) => {
                            const txt = (a.innerText || a.textContent || a.title || '').replace(/\\s+/g, ' ').trim();
                            const href = a.getAttribute('href') || '';
                            if (txt && /\\d{5}\\.\\d{6}\\/\\d{4}-\\d{2}/.test(txt)) {
                                related.push({ idx: i, protocolo: (txt.match(/\\d{5}\\.\\d{6}\\/\\d{4}-\\d{2}/)||[''])[0], titulo: txt, href, anchor_id: a.id || '' });
                            }
                        });

                        // Percorre todos os nós da árvore em ordem cronológica real
                        const allAnchors = document.querySelectorAll('a[id^="anchor"], a.infraArvoreNo, a.infraArvoreNoSelecionado, a[href*="documento_visualizar"], a[href*="documento_download"]');
                        let ordem = 0;
                        allAnchors.forEach((a) => {
                            const id = a.id || '';
                            const txt = (a.innerText || a.textContent || a.title || '').replace(/\\s+/g, ' ').trim();
                            if (!txt || txt.length < 2) return;
                            if (/^Pasta\\s+[IVXLCDM0-9]+/i.test(txt) || id.startsWith('anchorPASTA')) {
                                currentFolder = txt;
                                return;
                            }
                            if (/^50\\d{3}\\.\\d{6}\\/\\d{4}-\\d{2}$/.test(txt)) return;

                            const href = a.getAttribute('href') || '';
                            const onclick = a.getAttribute('onclick') || '';
                            const cls = (a.className || '') + ' ' + ((a.parentElement && a.parentElement.innerHTML) || '');
                            const style = window.getComputedStyle(a);
                            const cancelado = /cancelad|exclu|anula/i.test(cls) || (style && style.textDecorationLine && style.textDecorationLine.includes('line-through'));

                            // Extrai número SEI de 7 a 10 dígitos (normalmente entre parênteses no final do título)
                            const mParens = txt.match(/\\((\\d{6,10})\\)\\s*$/);
                            const mAny = (txt + ' ' + href + ' ' + onclick).match(/(\\d{7,10})/);
                            const sei_id = mParens ? mParens[1] : (mAny ? mAny[1] : String(++ordem));

                            ordem++;
                            docs.push({
                                ordem,
                                sei_id,
                                titulo: txt,
                                pasta: currentFolder,
                                cancelado,
                                href,
                                anchor_id: id,
                                source: 'arvore'
                            });
                        });
                        return { docs, related };
                    }"""
                )
                for it in data.get("docs") or []:
                    it["categoria"] = classificar_doc_sei(it["titulo"])
                    docs.append(it)
                related = data.get("related") or []
            except Exception:
                pass

        # Modo SEI Externo (tabela #tblDocumentos e cabeçalho do processo)
        if not docs:
            try:
                items = self._page.evaluate(
                    """() => {
                        const out = [];
                        const rows = document.querySelectorAll('#tblDocumentos tr, table.infraTable tr');
                        let ordem = 0;
                        rows.forEach((tr) => {
                            const a = tr.querySelector('a[href*="documento"], a[onclick*="documento"], a[href*="visualizar"], a[href*="download"]');
                            if (!a) return;
                            const cells = Array.from(tr.querySelectorAll('td')).map(td => td.innerText.replace(/\\s+/g, ' ').trim());
                            const titulo = cells.filter(Boolean).join(' | ') || a.innerText.trim();
                            const href = a.getAttribute('href') || '';
                            const cancelado = /cancelad|anula/i.test(tr.innerHTML);
                            const mId = titulo.match(/\\b(\\d{7,10})\\b/);
                            ordem++;
                            out.push({
                                ordem,
                                sei_id: mId ? mId[1] : String(ordem),
                                titulo,
                                pasta: 'Acesso Externo',
                                cancelado,
                                href,
                                anchor_id: a.id || '',
                                source: 'tabela'
                            });
                        });
                        return out;
                    }"""
                )
                for it in items:
                    it["categoria"] = classificar_doc_sei(it["titulo"])
                    docs.append(it)
            except Exception:
                pass

        # Remove duplicados preservando a ordem cronológica exata
        seen = set()
        uniq = []
        for d in docs:
            key = (d["sei_id"], d["titulo"])
            if key in seen:
                continue
            seen.add(key)
            uniq.append(d)

        self._last_docs = uniq
        self._last_related = related
        return uniq, related

    def _op_abrir_processo(self, processo: str, contrato_num: str = "", expand_all: bool = True) -> dict:
        if not self._is_alive():
            return {"ok": False, "error": "Janela do SEI não está aberta. Clique em 'Abrir SEI' primeiro."}
        st = self._detect_login_state()
        if not st["logged_in"]:
            return {"ok": False, "error": "Faça login no SEI na janela do Chrome aberta e tente novamente."}

        proc = str(processo or "").strip()
        if not proc and contrato_num and contrato_num in CONTRATOS_SEI_MAP:
            proc = CONTRATOS_SEI_MAP[contrato_num].get("processo_sei", "")

        if proc:
            self._current_proc = proc
            pesq = self._page.locator("#txtPesquisaRapida")
            if pesq.count() > 0:
                pesq.first.fill(proc)
                pesq.first.press("Enter")
                try:
                    self._page.wait_for_load_state("networkidle", timeout=12000)
                except Exception:
                    time.sleep(2.0)
                time.sleep(1.3)
            else:
                # Modo Usuário Externo: procura na página atual ou nas abas abertas
                for pg in self._ctx.pages:
                    if proc in (pg.content() or ""):
                        self._page = pg
                        break
                link_proc = self._page.locator(f"a:has-text('{proc}')")
                if link_proc.count() > 0:
                    try:
                        with self._ctx.expect_page(timeout=6000) as new_p:
                            link_proc.first.click()
                        p2 = new_p.value
                        p2.wait_for_load_state("domcontentloaded", timeout=12000)
                        self._page = p2
                    except Exception:
                        try:
                            link_proc.first.click()
                            time.sleep(2.0)
                        except Exception:
                            pass

        docs, related = self._extract_docs_and_related(expand_folders=expand_all)
        shot = self._take_shot()
        return {
            "ok": True,
            "processo": self._current_proc,
            "contrato_num": contrato_num,
            "total_docs": len(docs),
            "docs": docs,
            "processos_relacionados": related,
            "screenshot": shot,
            "url": self._page.url,
        }

    def _op_pesquisar_sei(self, termo: str) -> dict:
        """Pesquisa livre no SEI (por nº de contrato, nº de processo ou palavra-chave) e retorna resultados."""
        if not self._is_alive():
            return {"ok": False, "error": "Janela do SEI fechada."}
        pesq = self._page.locator("#txtPesquisaRapida")
        if pesq.count() == 0:
            return {"ok": False, "error": "Barra de pesquisa rápida não encontrada neste perfil do SEI."}
        pesq.first.fill(str(termo or "").strip())
        pesq.first.press("Enter")
        try:
            self._page.wait_for_load_state("networkidle", timeout=12000)
        except Exception:
            time.sleep(2.0)
        time.sleep(1.2)
        # Se caiu direto num processo, extrai a árvore; se caiu numa lista de resultados de pesquisa, extrai os resultados
        arvore = self._get_arvore_frame()
        if arvore is not None:
            docs, related = self._extract_docs_and_related(expand_folders=True)
            return {
                "ok": True,
                "tipo": "processo_aberto",
                "total_docs": len(docs),
                "docs": docs,
                "processos_relacionados": related,
            }
        resultados = self._page.evaluate(
            """() => {
                const out = [];
                document.querySelectorAll('table.pesquisaResultado tr, .resultado tr, a[href*="procedimento_trabalhar"], a[href*="protocolo"]').forEach((el, i) => {
                    const txt = (el.innerText || '').replace(/\\s+/g, ' ').trim();
                    const a = el.tagName === 'A' ? el : el.querySelector('a');
                    if (txt && txt.length > 5) {
                        const mP = txt.match(/\\d{5}\\.\\d{6}\\/\\d{4}-\\d{2}/);
                        out.push({ idx: i, protocolo: mP ? mP[0] : '', texto: txt.slice(0, 300), href: a ? (a.getAttribute('href') || '') : '' });
                    }
                });
                return out.slice(0, 40);
            }"""
        )
        return {"ok": True, "tipo": "lista_pesquisa", "resultados": resultados}

    def _op_ler_arvore_atual(self) -> dict:
        if not self._is_alive():
            return {"ok": False, "error": "Janela do SEI fechada."}
        docs, related = self._extract_docs_and_related(expand_folders=True)
        shot = self._take_shot()
        return {
            "ok": True,
            "processo": self._current_proc,
            "total_docs": len(docs),
            "docs": docs,
            "processos_relacionados": related,
            "screenshot": shot,
            "url": self._page.url,
        }

    def _op_inspecionar_documento(self, sei_id: str) -> dict:
        """
        Clica em um documento específico no SEI (Ofício, Despacho, Nota Técnica ou PDF de Medição/RDO/Fotos)
        e LÊ o conteúdo real dele (texto HTML, texto extraído das primeiras páginas do PDF via PyMuPDF
        e screenshot da visualização para o Gemini Vision analisar datas, retificações, carimbos e tabelas).
        """
        if not self._is_alive():
            return {"ok": False, "error": "Janela do SEI fechada."}

        alvo = next((d for d in self._last_docs if str(d.get("sei_id")) == str(sei_id)), None)
        if not alvo:
            self._extract_docs_and_related(expand_folders=False)
            alvo = next((d for d in self._last_docs if str(d.get("sei_id")) == str(sei_id)), None)
        if not alvo:
            return {"ok": False, "error": f"Documento sei_id={sei_id} não encontrado na árvore atual."}

        arvore_frame = self._get_arvore_frame()
        texto_extraido = ""
        vis_screenshot_b64 = None
        tipo_conteudo = "desconhecido"

        try:
            if arvore_frame is not None and alvo.get("anchor_id"):
                arvore_frame.locator(f"#{alvo['anchor_id']}").first.click(timeout=8000)
                time.sleep(1.5)
                vis_frame = self._get_vis_frame()
                if vis_frame is not None:
                    # Verifica se há iframe filho (No SEI 4.0, ifrVisualizacao contém ifrArvoreHtml ou PDF)
                    inner_txt = ""
                    pdf_url = ""
                    for fr in self._page.frames:
                        if fr == arvore_frame or fr == self._page.main_frame:
                            continue
                        try:
                            t = fr.evaluate("() => document.body ? document.body.innerText : ''") or ""
                            if len(t.strip()) > len(inner_txt):
                                inner_txt = t.strip()
                            u = fr.evaluate(
                                """() => {
                                    const el = document.querySelector('iframe[src*="documento_download"], iframe[src*="anexo"], embed[src], object[data], a[href*="documento_download"]');
                                    return el ? (el.src || el.data || el.href || '') : '';
                                }"""
                            ) or ""
                            if u and not pdf_url:
                                pdf_url = u
                        except Exception:
                            pass

                    if len(inner_txt) > 80 and " Clique aqui para visualizar" not in inner_txt:
                        tipo_conteudo = "html_sei"
                        texto_extraido = inner_txt[:6000]
                    elif pdf_url:
                        tipo_conteudo = "pdf_anexo"
                        try:
                            resp = self._ctx.request.get(pdf_url, timeout=20000)
                            if resp.ok and b"%PDF" in resp.body()[:10]:
                                import fitz
                                doc_pdf = fitz.open(stream=resp.body(), filetype="pdf")
                                pgs_txt = []
                                # Lê as 3 primeiras páginas e a última (onde ficam capa, período, resumo, Curva S e assinaturas)
                                idxs = list(dict.fromkeys([0, 1, 2, len(doc_pdf) - 1]))
                                for pi in idxs:
                                    if 0 <= pi < len(doc_pdf):
                                        pgs_txt.append(f"--- Página {pi+1}/{len(doc_pdf)} ---\n" + doc_pdf[pi].get_text("text"))
                                # Se a página 1 não tiver texto (PDF escaneado), renderiza a pág 1 em JPEG para o Gemini Vision!
                                full_t = "\n".join(pgs_txt).strip()
                                texto_extraido = f"[PDF com {len(doc_pdf)} página(s)]\n" + full_t[:6000]
                                if len(full_t) < 60 and len(doc_pdf) > 0:
                                    pix = doc_pdf[0].get_pixmap(dpi=130)
                                    vis_screenshot_b64 = base64.b64encode(pix.tobytes("jpeg")).decode("ascii")
                                doc_pdf.close()
                        except Exception as e:
                            texto_extraido = f"[Aviso ao ler PDF: {e}]"

                    # Sempre tira um screenshot da janela/visualização caso o texto seja curto
                    if not vis_screenshot_b64 and len(texto_extraido) < 250:
                        raw_shot = self._page.screenshot(type="jpeg", quality=65, full_page=False)
                        vis_screenshot_b64 = base64.b64encode(raw_shot).decode("ascii")

            elif alvo.get("href"):
                href = alvo["href"]
                if not href.startswith("http"):
                    href = "https://sei.dnit.gov.br/sei/" + href.lstrip("/")
                resp = self._ctx.request.get(href, timeout=20000)
                if resp.ok:
                    body_bytes = resp.body()
                    if b"%PDF" in body_bytes[:10]:
                        tipo_conteudo = "pdf_direto"
                        import fitz
                        doc_pdf = fitz.open(stream=body_bytes, filetype="pdf")
                        pgs_txt = [f"--- Pág {i+1}/{len(doc_pdf)} ---\n" + doc_pdf[i].get_text("text") for i in range(min(3, len(doc_pdf)))]
                        full_t = "\n".join(pgs_txt).strip()
                        texto_extraido = f"[PDF com {len(doc_pdf)} página(s)]\n" + full_t[:6000]
                        if len(full_t) < 60 and len(doc_pdf) > 0:
                            pix = doc_pdf[0].get_pixmap(dpi=130)
                            vis_screenshot_b64 = base64.b64encode(pix.tobytes("jpeg")).decode("ascii")
                        doc_pdf.close()
                    else:
                        tipo_conteudo = "html_direto"
                        html_str = body_bytes.decode("utf-8", errors="ignore")
                        limpo = re.sub(r"<script[\s\S]*?</script>|<style[\s\S]*?</style>", " ", html_str, flags=re.I)
                        limpo = re.sub(r"<[^>]+>", " ", limpo)
                        texto_extraido = re.sub(r"\s+", " ", limpo).strip()[:6000]
        except Exception as e:
            return {"ok": False, "error": f"Falha ao inspecionar {sei_id}: {e}"}

        return {
            "ok": True,
            "sei_id": alvo["sei_id"],
            "titulo": alvo["titulo"],
            "pasta": alvo.get("pasta", ""),
            "cancelado": alvo.get("cancelado", False),
            "tipo_conteudo": tipo_conteudo,
            "texto": texto_extraido,
            "image_b64": vis_screenshot_b64,
        }

    def _op_abrir_processo_relacionado(self, protocolo: str) -> dict:
        """Abre um processo relacionado (ex: processo individual de uma medição específica) e lê sua árvore completa."""
        if not self._is_alive():
            return {"ok": False, "error": "Janela do SEI fechada."}
        arvore_frame = self._get_arvore_frame()
        clicou = False
        if arvore_frame is not None:
            loc = arvore_frame.locator(f"a:has-text('{protocolo}')")
            if loc.count() > 0:
                try:
                    loc.first.click(timeout=6000)
                    time.sleep(2.0)
                    clicou = True
                except Exception:
                    pass
        if not clicou:
            return self._op_abrir_processo(protocolo, "", expand_all=True)
        self._current_proc = protocolo
        docs, related = self._extract_docs_and_related(expand_folders=True)
        return {
            "ok": True,
            "processo": protocolo,
            "total_docs": len(docs),
            "docs": docs,
            "processos_relacionados": related,
        }

    def _op_baixar_documentos(self, sei_ids: list[str], contrato_num: str, ym: str) -> dict:
        if not self._is_alive():
            return {"ok": False, "error": "Janela do SEI fechada."}
        if not sei_ids:
            return {"ok": False, "error": "Nenhum documento selecionado."}

        info_ct = CONTRATOS_SEI_MAP.get(str(contrato_num or ""), {})
        pasta_base = Path(info_ct["pasta_onedrive"]) if info_ct.get("pasta_onedrive") else SEI_DOWNLOADS_DIR
        subpasta = f"SEI_{ym or '2026-06'}"
        dest_dir = pasta_base / subpasta
        try:
            dest_dir.mkdir(parents=True, exist_ok=True)
        except Exception:
            dest_dir = SEI_DOWNLOADS_DIR / f"CT_{contrato_num or 'GERAL'}_{ym or '2026-06'}"
            dest_dir.mkdir(parents=True, exist_ok=True)

        arvore_frame = self._get_arvore_frame()
        alvo_set = set(str(x) for x in sei_ids)
        docs_alvo = [d for d in self._last_docs if str(d.get("sei_id")) in alvo_set]
        if not docs_alvo:
            self._extract_docs_and_related(expand_folders=False)
            docs_alvo = [d for d in self._last_docs if str(d.get("sei_id")) in alvo_set]

        baixados = []
        erros = []

        for doc in docs_alvo:
            titulo = doc.get("titulo") or f"doc_{doc.get('sei_id')}"
            sei_id = doc.get("sei_id") or ""
            cat = doc.get("categoria") or classificar_doc_sei(titulo)
            if doc.get("cancelado"):
                erros.append(f"{titulo} ({sei_id}): ignorado porque consta como CANCELADO no SEI.")
                continue
            try:
                saved_path: Path | None = None
                if arvore_frame is not None and doc.get("anchor_id"):
                    arvore_frame.locator(f"#{doc['anchor_id']}").first.click(timeout=8000)
                    time.sleep(1.3)
                    vis_frame = self._get_vis_frame()
                    if vis_frame is not None:
                        dl_btn = vis_frame.locator("a[href*='documento_download'], a[title*='Download'], a[title*='PDF'], img[title*='Download'], img[title*='PDF']")
                        if dl_btn.count() > 0:
                            try:
                                with self._page.expect_download(timeout=20000) as dl_info:
                                    dl_btn.first.click()
                                dl = dl_info.value
                                fname = sanitize_filename(dl.suggested_filename or f"{sei_id}_{titulo}.pdf")
                                saved_path = dest_dir / fname
                                dl.save_as(str(saved_path))
                            except Exception:
                                pass
                        if not saved_path:
                            for fr in self._page.frames:
                                if fr == arvore_frame or fr == self._page.main_frame:
                                    continue
                                try:
                                    pdf_src = fr.evaluate(
                                        """() => {
                                            const el = document.querySelector('iframe[src*="documento_download"], iframe[src*="anexo"], embed[src], object[data], a[href*="documento_download"]');
                                            return el ? (el.src || el.data || el.href || '') : '';
                                        }"""
                                    )
                                    if pdf_src:
                                        resp = self._ctx.request.get(pdf_src, timeout=25000)
                                        if resp.ok:
                                            fname = sanitize_filename(f"{sei_id}_{titulo}") + ".pdf"
                                            saved_path = dest_dir / fname
                                            saved_path.write_bytes(resp.body())
                                            break
                                except Exception:
                                    pass
                elif doc.get("href"):
                    href = doc["href"]
                    if not href.startswith("http"):
                        href = "https://sei.dnit.gov.br/sei/" + href.lstrip("/")
                    resp = self._ctx.request.get(href, timeout=25000)
                    if resp.ok:
                        ct = (resp.headers.get("content-type") or "").lower()
                        ext = ".pdf" if ("pdf" in ct or b"%PDF" in resp.body()[:10]) else ".html"
                        fname = sanitize_filename(f"{sei_id}_{titulo}") + ext
                        saved_path = dest_dir / fname
                        saved_path.write_bytes(resp.body())

                if saved_path and saved_path.exists():
                    baixados.append({
                        "sei_id": sei_id,
                        "titulo": titulo,
                        "categoria": cat,
                        "name": saved_path.name,
                        "path": str(saved_path),
                        "size": saved_path.stat().st_size,
                    })
                else:
                    erros.append(f"{titulo} ({sei_id}): não foi possível extrair o arquivo binário.")
            except Exception as e:
                erros.append(f"{titulo}: {e}")

        return {
            "ok": True,
            "dest_dir": str(dest_dir),
            "baixados": baixados,
            "erros": erros,
        }


SEI = SEIConnector()
