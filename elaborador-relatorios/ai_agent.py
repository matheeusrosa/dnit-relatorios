#!/usr/bin/env python3
"""
Agente Investigador Autônomo Gemini para o SEI-DNIT (`google-genai` SDK oficial).

Diferente de qualquer busca superficial por nome de arquivo, este agente:
  1. Entra no processo do contrato no SEI ao vivo e expande TODAS as pastas (Pasta I, II, III...);
  2. Analisa toda a linha do tempo cronológica, identificando documentos cancelados e processos relacionados;
  3. Clica e LÊ de verdade os Ofícios, Despachos, Notas Técnicas e os próprios PDFs de Medição/RDO/Fotos
     (usando leitura de texto + Visão Multimodal do Gemini para ler cabeçalhos escaneados);
  4. Detecta retificações, devoluções por erro, substituições tardias e garante que SEMPRE seja baixada
     a versão válida MAIS RECENTE/RETIFICADA referente à competência exata do relatório!
"""

import base64
import json
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
AI_CONFIG_PATH = BASE_DIR / "data_local" / "ai_config.json"
DEFAULT_MODEL = "gemini-2.5-flash"

MESES_NOMES = [
    "JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO",
    "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"
]

REQUISITOS_PRODUTO = {
    "01": {
        "nome": "RT-01 · Coordenação Geral",
        "o_que_precisa": "ART de Obra da Construtora, Ficha Contratual/Aditivos recentes e Medição/Situação Financeira vigente.",
    },
    "02": {
        "nome": "RT-02 · Acompanhamento Técnico, Ambiental e Controle de Obras",
        "o_que_precisa": "PDF do Boletim/Processo de Medição da construtora referente ao mês (contendo a página da Curva S e o quadro do Controle Pluviométrico), na versão mais recente/retificada.",
    },
    "05A": {
        "nome": "RT-05A · Conservação em Rodovias Pavimentadas",
        "o_que_precisa": "1) Relatório Fotográfico do mês (`fotos`), 2) Diário de Obra / RDO do mês (`diario`), e 3) Controle Tecnológico / Ensaios se houver no mês (`tecnologico`) — sempre na última versão válida/retificada.",
    },
    "05B": {
        "nome": "RT-05B · Conservação em Rodovias Não Pavimentadas",
        "o_que_precisa": "1) Relatório Fotográfico do mês (`fotos`), 2) Diário de Obra / RDO do mês (`diario`), e 3) Controle Tecnológico / Ensaios se houver no mês (`tecnologico`) — sempre na última versão válida/retificada.",
    },
    "06": {
        "nome": "RT-06 · Sinalização e Segurança Viária",
        "o_que_precisa": "1) Boletim de Medição / Curva S / Pluviômetro (`medicao`), 2) Relatório Fotográfico de Sinalização Horizontal/Vertical/Defensas (`fotos`), e 3) Diário de Obra / Registro de Campo (`diario`) — sempre na versão retificada mais recente.",
    },
    "07": {
        "nome": "RT-07 · Reabilitação de OAE (Pontes)",
        "o_que_precisa": "1) Relatório Fotográfico das pontes no mês (`fotos`), 2) Diário de Obra / RDO (`diario`), e 3) Medição / Croquis / Serviços executados nas pontes (`medicao`) — na versão mais recente/retificada.",
    },
    "08A": {
        "nome": "RT-08A · ICM Malha Pavimentada",
        "o_que_precisa": "Planilha / Relatório de Levantamento do ICM do mês, se tramitado no SEI.",
    },
    "08B": {
        "nome": "RT-08B · ICMNP Malha Não Pavimentada",
        "o_que_precisa": "Planilha / Relatório de Levantamento do ICMNP do mês, se tramitado no SEI.",
    },
}


def load_ai_config() -> dict:
    cfg = {
        "api_key": os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or "",
        "model": DEFAULT_MODEL,
        "source": "env" if (os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")) else "none",
    }
    if AI_CONFIG_PATH.exists():
        try:
            saved = json.loads(AI_CONFIG_PATH.read_text(encoding="utf-8"))
            if saved.get("api_key"):
                cfg["api_key"] = saved["api_key"]
                cfg["source"] = "local_file"
            if saved.get("model"):
                cfg["model"] = saved["model"]
        except Exception:
            pass
    return cfg


def save_ai_config(api_key: str | None = None, model: str | None = None) -> dict:
    AI_CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
    cur = {}
    if AI_CONFIG_PATH.exists():
        try:
            cur = json.loads(AI_CONFIG_PATH.read_text(encoding="utf-8"))
        except Exception:
            cur = {}
    if api_key is not None:
        cur["api_key"] = api_key.strip()
    if model:
        cur["model"] = model.strip()
    AI_CONFIG_PATH.write_text(json.dumps(cur, indent=2, ensure_ascii=False), encoding="utf-8")
    return get_public_config()


def get_public_config() -> dict:
    cfg = load_ai_config()
    k = cfg.get("api_key") or ""
    masked = (k[:6] + "..." + k[-4:]) if len(k) > 12 else ("*" * len(k))
    return {
        "ok": True,
        "configured": bool(k),
        "model": cfg.get("model") or DEFAULT_MODEL,
        "source": cfg.get("source") or "none",
        "key_masked": masked,
        "models_available": [
            "gemini-2.5-flash",
            "gemini-2.5-pro",
            "gemini-2.5-flash-lite",
        ],
    }


def investigar_e_baixar_sei_com_ia(
    prod: str,
    ym: str,
    contrato_num: str,
    processo_inicial: str,
    contrato_info: dict,
    sei_worker,
    register_file_fn,
) -> dict:
    """
    Loop Agêntico Profundo 100% controlado pelo Gemini dentro do SEI:
      - O Gemini controla a navegação no SEI passo a passo (até 15 rodadas de raciocínio + ferramentas);
      - Abre pastas, verifica processos relacionados, LÊ despachos/ofícios e cabeçalhos reais dos PDFs
        (inclusive enxergando imagem via Gemini Vision quando o PDF é digitalizado);
      - Identifica retificações, glosas, devoluções e substituições tardias;
      - Baixa SOMENTE os documentos confirmados como a versão final/retificada da competência `ym`.
    """
    cfg = load_ai_config()
    api_key = cfg.get("api_key")
    if not api_key:
        return {
            "ok": False,
            "needs_api_key": True,
            "error": "Para a IA investigar o SEI de verdade, configure sua chave Gemini clicando em '✦ Assistente IA → ⚙' no topo direito.",
        }

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    model_name = cfg.get("model") or DEFAULT_MODEL

    try:
        y, m = map(int, ym.split("-"))
        mes_nome = MESES_NOMES[m - 1]
    except Exception:
        y, m, mes_nome = 2026, 6, "JUNHO"

    req = REQUISITOS_PRODUTO.get(prod, REQUISITOS_PRODUTO["05A"])
    proc_alvo = processo_inicial or contrato_info.get("processo_sei") or ""
    empresa_nome = contrato_info.get("empresa") or ""
    contrato_fmt = contrato_info.get("contrato") or contrato_num

    sei_worker.reset_ai_log(running=True)
    sei_worker.push_ai_log(f"✦ Iniciando investigação profunda com {model_name} para {contrato_fmt} ({mes_nome}/{y})…")

    baixados_finais: list[dict] = []
    dest_dir_final = ""
    erros_download: list[str] = []
    trilha_auditoria: list[dict] = []

    # ---- Definição das Ferramentas do Agente Investigador SEI ----
    tool_declarations = [
        types.FunctionDeclaration(
            name="sei_abrir_e_expandir_processo",
            description="Abre um processo no SEI (pelo protocolo ex: '50602.001849/2022-11'), clica em 'Abrir todas as Pastas' e retorna toda a árvore cronológica de documentos (com indicador de cancelado e pasta) além dos Processos Relacionados.",
            parameters=types.Schema(
                type="OBJECT",
                properties={
                    "protocolo": types.Schema(type="STRING", description="Número do processo SEI a abrir. Vazio usa o processo principal do contrato."),
                },
            ),
        ),
        types.FunctionDeclaration(
            name="sei_pesquisar",
            description="Pesquisa na barra geral do SEI por número de processo, número de contrato ou termo (útil caso as medições tramitem em processos separados que não estejam listados nos relacionados).",
            parameters=types.Schema(
                type="OBJECT",
                properties={
                    "termo": types.Schema(type="STRING", description="Termo ou protocolo para pesquisar no SEI."),
                },
                required=["termo"],
            ),
        ),
        types.FunctionDeclaration(
            name="sei_abrir_processo_relacionado",
            description="Entra em um Processo Relacionado (ex: processo individual de uma medição específica vinculado ao contrato) e lê toda a sua árvore de documentos.",
            parameters=types.Schema(
                type="OBJECT",
                properties={
                    "protocolo": types.Schema(type="STRING", description="Protocolo do processo relacionado."),
                },
                required=["protocolo"],
            ),
        ),
        types.FunctionDeclaration(
            name="sei_inspecionar_documento",
            description="Clica em um documento na árvore do SEI (Ofício, Despacho, Nota Técnica, Boletim de Medição, RDO ou Relatório Fotográfico) e LÊ o seu conteúdo real (texto completo ou primeiras páginas/imagem do PDF). Use SEMPRE para checar de qual mês/período o documento realmente é e para ler despachos/ofícios que informam retificações, erros ou substituições!",
            parameters=types.Schema(
                type="OBJECT",
                properties={
                    "sei_id": types.Schema(type="STRING", description="Número SEI do documento na árvore."),
                    "motivo_leitura": types.Schema(type="STRING", description="Breve explicação do que você está conferindo neste documento."),
                },
                required=["sei_id"],
            ),
        ),
        types.FunctionDeclaration(
            name="sei_baixar_documento_confirmado",
            description="Baixa para o servidor/OneDrive e envia para o Elaborador RT um documento que você JÁ INSPECIONOU e CONFIRMOU ser a versão válida mais recente/retificada para a competência solicitada.",
            parameters=types.Schema(
                type="OBJECT",
                properties={
                    "sei_id": types.Schema(type="STRING", description="Número SEI do documento validado."),
                    "destino": types.Schema(
                        type="STRING",
                        enum=["medicao", "fotos", "diario", "tecnologico", "administrativo"],
                        description="Onde o Elaborador RT deve usar este arquivo: 'medicao' (Curva S / Pluviômetro / BM), 'fotos' (Relatório Fotográfico), 'diario' (Diário de Obra / RDO), 'tecnologico' (Ensaios), 'administrativo' (ART / Ficha).",
                    ),
                    "justificativa": types.Schema(type="STRING", description="Por que este documento foi confirmado como a versão certa/mais recente (cite datas ou retificações se houver)."),
                },
                required=["sei_id", "destino", "justificativa"],
            ),
        ),
    ]

    mission_prompt = f"""Você é um Engenheiro Sênior de Supervisão do DNIT operando o SEI (`sei.dnit.gov.br`) ao vivo.

SUA MISSÃO ATUAL:
Investigar a fundo no SEI o **Contrato {contrato_fmt}** ({empresa_nome}, Processo base `{proc_alvo}`) para localizar, auditar e baixar os documentos corretos da competência **{mes_nome}/{y} ({ym})** necessários para elaborar o produto **{req['nome']}**.

O QUE ESTE PRODUTO PRECISA:
{req['o_que_precisa']}

REGRAS DE OURO (NÃO SEJA SUPERFICIAL!):
1. **Abra e olhe todo o contexto do contrato:** Comece chamando `sei_abrir_e_expandir_processo` com `{proc_alvo}`. Analise a árvore inteira em ordem cronológica (`ordem`) E veja se existem `processos_relacionados` (no DNIT, muitas vezes cada medição mensal tramita em um processo relacionado próprio!). Se as medições não estiverem no processo base nem nos relacionados, use `sei_pesquisar` para procurar processos de medição deste contrato.
2. **Atenção máxima a MEDIÇÕES RETIFICADAS e DEVOLUÇÕES:**
   - É muito comum uma construtora enviar uma medição, a fiscalização apontar erro (por Despacho, Nota Técnica ou Ofício) e a construtora enviar uma **Medição Retificada / Revisada / Substitutiva** dias, semanas ou até meses depois (mais para o final da árvore)!
   - Nunca confie só no título curto da árvore! Sempre leia (`sei_inspecionar_documento`) os **Ofícios de encaminhamento** e **Despachos** próximos ou posteriores à medição do período `{mes_nome}/{y}` para saber se aquela medição sofreu retificação ou substituição.
   - Ignore completamente qualquer documento com `cancelado=true`.
   - Se houver duas versões do mesmo documento para `{mes_nome}/{y}` (ex.: um Boletim ou RDO antigo e outro retificado enviado depois), escolha **SEMPRE a última versão válida/retificada** (maior `ordem` cronológica e confirmada pelos despachos).
3. **Confirme o período real dentro do PDF antes de baixar:**
   - As construtoras numeram suas medições pelo início da obra delas (ex: 8ª MP, 35ª MP, 58ª MP), e muitas vezes o título na árvore só diz "35ª Medição" sem dizer "{mes_nome}/{y}".
   - Por isso, use `sei_inspecionar_documento` nos candidatos promissores para ler a capa/cabeçalho real do PDF e confirmar que o período medido cobre **{mes_nome}/{y}** (ex: `01/{m:02d}/{y} a ...`).
4. **Baixe os confirmados:** Para cada documento confirmado como o mais recente/retificado de `{mes_nome}/{y}`, chame `sei_baixar_documento_confirmado`.
5. **Relatório Final:** Quando terminar, escreva um resumo técnico claro para o Matheus contando:
   - Como o contrato está organizado no SEI (processo único ou processos relacionados);
   - O que você verificou sobre `{mes_nome}/{y}` (inclusive se detectou alguma retificação/correção ou se a medição de `{mes_nome}/{y}` ainda não foi protocolada no SEI);
   - Quais documentos exatos (com nº SEI) você validou e baixou."""

    contents: list[types.Content] = [
        types.Content(role="user", parts=[types.Part.from_text(text=mission_prompt)])
    ]

    try:
        # Até 15 passos autônomos de investigação profunda
        for step_idx in range(15):
            resp = client.models.generate_content(
                model=model_name,
                contents=contents,
                config=types.GenerateContentConfig(
                    tools=[types.Tool(function_declarations=tool_declarations)],
                    temperature=0.15,
                ),
            )
            cand = resp.candidates[0] if resp.candidates else None
            if not cand or not cand.content:
                break

            contents.append(cand.content)
            fn_calls = [p.function_call for p in (cand.content.parts or []) if p.function_call]
            if not fn_calls:
                # A IA concluiu a investigação e entregou o parecer final!
                final_text = resp.text or "Investigação concluída."
                sei_worker.push_ai_log("✔ Investigação concluída pela IA!", sei_worker.call(sei_worker._take_shot, timeout=15))
                sei_worker.ai_live_status["running"] = False
                return {
                    "ok": True,
                    "used_ai": True,
                    "model": model_name,
                    "prod": prod,
                    "ym": ym,
                    "contrato_num": contrato_num,
                    "relatorio_ia": final_text,
                    "trilha": trilha_auditoria,
                    "dest_dir": dest_dir_final,
                    "baixados": baixados_finais,
                    "erros": erros_download,
                }

            # Executa todas as chamadas de ferramenta pedidas pela IA neste passo
            fn_response_parts: list[types.Part] = []
            extra_vision_parts: list[types.Part] = []

            for fc in fn_calls:
                fname = fc.name
                fargs = dict(fc.args or {})
                tool_out: dict = {}

                if fname == "sei_abrir_e_expandir_processo":
                    p_arg = str(fargs.get("protocolo") or proc_alvo).strip()
                    sei_worker.push_ai_log(f"📂 Abrindo processo {p_arg} e expandindo todas as pastas…")
                    res = sei_worker.call(sei_worker._op_abrir_processo, p_arg, contrato_num, True, timeout=60)
                    sei_worker.push_ai_log(
                        f"📑 Árvore lida: {res.get('total_docs', 0)} documento(s) e {len(res.get('processos_relacionados') or [])} processo(s) relacionado(s).",
                        res.get("screenshot"),
                    )
                    trilha_auditoria.append({"acao": "Abrir e expandir processo", "detalhe": f"{p_arg} ({res.get('total_docs',0)} docs)"})
                    docs_slim = [
                        {
                            "ordem": d["ordem"],
                            "sei_id": d["sei_id"],
                            "pasta": d.get("pasta", ""),
                            "cancelado": d.get("cancelado", False),
                            "categoria": d.get("categoria", ""),
                            "titulo": d["titulo"],
                        }
                        for d in (res.get("docs") or [])
                    ]
                    tool_out = {
                        "ok": res.get("ok"),
                        "error": res.get("error"),
                        "processo": res.get("processo"),
                        "total_docs": len(docs_slim),
                        "processos_relacionados": res.get("processos_relacionados") or [],
                        "arvore_documentos": docs_slim,
                    }

                elif fname == "sei_pesquisar":
                    termo = str(fargs.get("termo") or "").strip()
                    sei_worker.push_ai_log(f"🔎 Pesquisando no SEI: “{termo}”…")
                    res = sei_worker.call(sei_worker._op_pesquisar_sei, termo, timeout=45)
                    trilha_auditoria.append({"acao": "Pesquisa no SEI", "detalhe": termo})
                    tool_out = res

                elif fname == "sei_abrir_processo_relacionado":
                    prot = str(fargs.get("protocolo") or "").strip()
                    sei_worker.push_ai_log(f"🔗 Entrando no processo relacionado {prot}…")
                    res = sei_worker.call(sei_worker._op_abrir_processo_relacionado, prot, timeout=50)
                    trilha_auditoria.append({"acao": "Processo relacionado", "detalhe": f"{prot} ({res.get('total_docs',0)} docs)"})
                    tool_out = {
                        "ok": res.get("ok"),
                        "processo": res.get("processo"),
                        "total_docs": res.get("total_docs", 0),
                        "arvore_documentos": [
                            {"ordem": d["ordem"], "sei_id": d["sei_id"], "cancelado": d.get("cancelado", False), "categoria": d.get("categoria", ""), "titulo": d["titulo"]}
                            for d in (res.get("docs") or [])
                        ],
                    }

                elif fname == "sei_inspecionar_documento":
                    sid = str(fargs.get("sei_id") or "").strip()
                    motivo = str(fargs.get("motivo_leitura") or "conferir conteúdo e datas")
                    sei_worker.push_ai_log(f"👁️ Lendo documento SEI {sid} ({motivo})…")
                    res = sei_worker.call(sei_worker._op_inspecionar_documento, sid, timeout=45)
                    shot_now = sei_worker.call(sei_worker._take_shot, timeout=15)
                    sei_worker.push_ai_log(f"📄 Documento {sid} inspecionado ({res.get('titulo','')[:55]})", shot_now)
                    trilha_auditoria.append({"acao": f"Inspecionou SEI {sid}", "detalhe": f"{res.get('titulo','')} — {motivo}"})
                    img_b64 = res.pop("image_b64", None)
                    tool_out = res
                    # Se o PDF for escaneado/imagem, entrega a imagem real ao Gemini Vision!
                    if img_b64:
                        extra_vision_parts.append(
                            types.Part.from_bytes(data=base64.b64decode(img_b64), mime_type="image/jpeg")
                        )
                        extra_vision_parts.append(
                            types.Part.from_text(text=f"[Imagem visual da página do documento SEI {sid} acima para leitura de cabeçalho, datas e carimbos]")
                        )

                elif fname == "sei_baixar_documento_confirmado":
                    sid = str(fargs.get("sei_id") or "").strip()
                    destino = str(fargs.get("destino") or "outros").strip()
                    just = str(fargs.get("justificativa") or "").strip()
                    sei_worker.push_ai_log(f"⬇️ Baixando documento validado SEI {sid} ({destino})…")
                    dl_res = sei_worker.call(sei_worker._op_baixar_documentos, [sid], contrato_num, ym, timeout=120)
                    if dl_res.get("dest_dir"):
                        dest_dir_final = dl_res["dest_dir"]
                    erros_download.extend(dl_res.get("erros") or [])
                    novos = []
                    for b in dl_res.get("baixados") or []:
                        fp = Path(b["path"])
                        if fp.exists():
                            fid = register_file_fn(fp)
                            b["file_id"] = fid
                            b["url"] = f"/api/onedrive/file?id={fid}"
                            b["inline_url"] = f"/api/onedrive/file?id={fid}&inline=1"
                        b["categoria"] = destino
                        b["justificativa_ia"] = just
                        baixados_finais.append(b)
                        novos.append({"name": b["name"], "destino": destino, "size": b["size"]})
                    trilha_auditoria.append({"acao": f"Baixou SEI {sid} ({destino})", "detalhe": just})
                    tool_out = {"ok": bool(novos), "baixados": novos, "erros": dl_res.get("erros") or []}

                else:
                    tool_out = {"ok": False, "error": f"Ferramenta desconhecida: {fname}"}

                fn_response_parts.append(
                    types.Part.from_function_response(name=fname, response=tool_out)
                )

            contents.append(types.Content(role="user", parts=fn_response_parts + extra_vision_parts))

        sei_worker.ai_live_status["running"] = False
        return {
            "ok": True,
            "used_ai": True,
            "model": model_name,
            "prod": prod,
            "ym": ym,
            "contrato_num": contrato_num,
            "relatorio_ia": "Investigação atingiu o limite máximo de etapas. Confira abaixo os itens verificados e baixados.",
            "trilha": trilha_auditoria,
            "dest_dir": dest_dir_final,
            "baixados": baixados_finais,
            "erros": erros_download,
        }
    except Exception as e:
        sei_worker.push_ai_log(f"⚠️ Erro durante investigação IA: {e}")
        sei_worker.ai_live_status["running"] = False
        return {
            "ok": False,
            "error": f"Erro no Agente IA ({model_name}): {e}",
            "trilha": trilha_auditoria,
            "baixados": baixados_finais,
        }


# Mantém também o chat livre do Assistente IA no topo direito
def run_agent_chat(messages: list[dict], context: dict | None, tool_handlers: dict) -> dict:
    cfg = load_ai_config()
    api_key = cfg.get("api_key")
    if not api_key:
        return {
            "ok": False,
            "error": "Chave da API Gemini não configurada. Clique na engrenagem (⚙) no topo do chat e cole sua chave do Google AI Studio (aistudio.google.com/apikey).",
        }

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    model_name = cfg.get("model") or DEFAULT_MODEL
    actions_log: list[dict] = []

    def sei_status() -> dict:
        """Verifica se a janela do Chrome do SEI está aberta e logada."""
        res = tool_handlers["sei_status"]()
        actions_log.append({"tool": "sei_status", "summary": f"Aberto={res.get('open')} · Logado={res.get('logged_in')}"})
        return {k: v for k, v in res.items() if k != "screenshot"}

    def sei_investigar_contrato(contrato_num: str, prod: str = "05A", ym: str = "2026-06") -> dict:
        """Executa uma investigação profunda no SEI do contrato informado (expandindo pastas, lendo despachos/retificações e baixando os documentos mais recentes para o produto e mês)."""
        res = tool_handlers["sei_investigar"](prod, ym, contrato_num)
        actions_log.append({"tool": "sei_investigar_contrato", "summary": f"CT {contrato_num} ({ym}): {len(res.get('baixados') or [])} baixado(s)"})
        return {
            "ok": res.get("ok"),
            "relatorio_ia": res.get("relatorio_ia"),
            "baixados": [{"name": b["name"], "categoria": b["categoria"]} for b in (res.get("baixados") or [])],
            "erros": res.get("erros"),
        }

    ctx_txt = ""
    if context:
        ctx_txt = (
            f"\n[Tela atual no Elaborador RT: view={context.get('view')}, produto=RT-{context.get('prod')}, "
            f"mês={context.get('ym')}, contrato={context.get('contratoAtivo') or 'nenhum'}]"
        )

    contents = []
    for m in (messages or [])[-12:]:
        role = "model" if m.get("role") == "assistant" else "user"
        text = str(m.get("content") or "").strip()
        if text:
            contents.append(types.Content(role=role, parts=[types.Part.from_text(text=text)]))

    if not contents:
        return {"ok": False, "error": "Mensagem vazia."}

    try:
        response = client.models.generate_content(
            model=model_name,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=(
                    "Você é o Agente IA especialista no SEI do DNIT (UL Altamira, Contrato 02 00393/2022). "
                    "Sua missão principal é entrar no SEI, investigar a fundo os contratos supervisionados, "
                    "identificar medições retificadas/mais recentes lendo ofícios, despachos e cabeçalhos de PDFs, "
                    "e baixar os arquivos exatos para montar cada produto mensal." + ctx_txt
                ),
                tools=[sei_status, sei_investigar_contrato],
                temperature=0.2,
            ),
        )
        return {
            "ok": True,
            "reply": response.text or "Concluído.",
            "actions": actions_log,
            "model": model_name,
        }
    except Exception as e:
        return {"ok": False, "error": f"Erro ao chamar Gemini ({model_name}): {e}", "actions": actions_log}
