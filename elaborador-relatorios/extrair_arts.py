#!/usr/bin/env python3
"""
Lê as ARTs do CREA-PA (PDF), grava tudo em arts_contratos.json e, com --aplicar,
preenche os contratos no Elaborador.

Uso (na pasta do projeto):
    py -P elaborador-relatorios/extrair_arts.py              só lê e confere
    py -P elaborador-relatorios/extrair_arts.py --aplicar    também grava (servidor aberto)

--aplicar faz uma cópia do banco em data_local/backups e então grava:
  - no contrato: o quadro "art" e os itens "Responsável Técnico" e "ART de Obra";
  - nas Áreas comuns: as páginas da ART como imagem (a da construtora em cada
    contrato; a do nosso contrato como ART da supervisora).
Item ou imagem já preenchidos à mão com outra coisa não são trocados.
Se houver duas ARTs do mesmo contrato, vale a registrada por último.
CPF não é gravado no JSON nem no cadastro (aparece só na imagem da própria ART).
"""
import argparse
import hashlib
import json
import re
import sqlite3
import sys
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime
from pathlib import Path

import fitz  # PyMuPDF

BASE = Path(__file__).resolve().parent
PASTA_ARTS = BASE.parent / "ARTs"
FICHAS = BASE / "contratos_fichas.json"
SAIDA = BASE / "arts_contratos.json"
BANCO = BASE / "data_local" / "rt_local.db"
SERVIDOR = "http://localhost:8051"
NOSSO_CONTRATO = "02 00393/2022"
LADO_MAIOR = 2200  # pixels, o mesmo limite que o Elaborador usa ao importar PDF


def sem_acento(t):
    return "".join(c for c in unicodedata.normalize("NFD", str(t or "")) if unicodedata.category(c) != "Mn").upper()


def chave_empresa(nome):
    """"LCM ... S/A" e "LCM ... S.A" são a mesma empresa (mesma regra da tela de contratos)."""
    t = re.sub(r"\bS\s*[/.]?\s*A\b\.?|\bLTDA\b\.?|\bEIRELI\b|\bEPP\b|\bME\b", "", sem_acento(nome))
    return re.sub(r"[^0-9A-Z]", "", t)


def numero(t):
    return float(t.replace(".", "").replace(",", ".")) if t else None


def data_iso(t):
    m = re.search(r"(\d{2})/(\d{2})/(\d{4})", t or "")
    return f"{m[3]}-{m[2]}-{m[1]}" if m else None


def data_br(iso):
    return "/".join(reversed(iso.split("-"))) if iso else ""


def br(v, casas=2):
    return f"{v:,.{casas}f}".replace(",", "_").replace(".", ",").replace("_", ".")


def texto_sem_repeticao(paginas):
    """Junta as páginas tirando o rodapé de todas e o cabeçalho a partir da segunda."""
    paginas = [p.split("A autenticidade desta ART")[0] for p in paginas]
    m = re.search(r"Nº\s+PA\d+\s*\n(.*?)1\. Responsável Técnico", paginas[0], re.S)
    forma = {linha.strip() for linha in m[1].splitlines() if linha.strip()} if m else set()
    saida = [paginas[0]]
    for p in paginas[1:]:
        linhas = p.splitlines()
        i = next((n for n, linha in enumerate(linhas) if re.match(r"Nº\s+PA\d+", linha)), -1) + 1
        while i and i < len(linhas) and linhas[i].strip() in forma:
            i += 1
        saida.append("\n".join(linhas[i:]))
    return "\n".join(saida)


def entre(texto, inicio, fim):
    m = re.search(rf"{inicio}(.*?)(?:{fim}|\Z)", texto, re.S)
    return m[1] if m else ""


def campo(texto, padrao):
    m = re.search(padrao, texto)
    return re.sub(r"\s+", " ", m[1]).strip() if m else ""


def ler_atividades(texto):
    bloco = entre(texto, r"4\. Atividade Técnica", r"Após a conclusão|A mudança de cargo|5\. Observações")
    saida = []
    for m in re.finditer(r"^\d+ - ([^\n>]+?)\s*>\s*(.*?)\n(\d[\d.]*,\d{2})\n(\S+)", bloco, re.M | re.S):
        caminho = re.sub(r"\s+", " ", m[2]).strip()
        item = re.search(r"#[\d.]+\s*-\s*(.+)$", caminho)
        saida.append({"atividade": m[1].strip(), "item": (item[1] if item else caminho).strip(),
                      "quantidade": numero(m[3]), "unidade": m[4]})
    return saida


def ler_art(caminho):
    with fitz.open(caminho) as doc:
        paginas = [p.get_text() for p in doc]
    if not any("Anotação de Responsabilidade Técnica" in p for p in paginas):
        raise ValueError("não é uma ART do CREA (o PDF traz outro documento)")
    t = texto_sem_repeticao(paginas)
    num = re.search(r"Nº\s+(PA\d+)", t)
    if not num:
        raise ValueError("número da ART não encontrado")
    forma = campo(t, r"(?s)Nº\s+PA\d+\s*\n(.*?)1\. Responsável Técnico")
    principal, _, resto = forma.partition("CO-RESPONSÁVEL")
    vinculo = ""
    if resto.strip():
        alvo = re.search(r"PA\d+", resto)
        vinculo = f"Co-responsável à {alvo[0]}" if alvo else "Co-responsável (ART principal)"
    obs = entre(t, r"5\. Observações", r"6\. Declara|7\. Entidade|8\. Assinaturas")
    obs = re.sub(r"\s+", " ", obs).strip()
    obs = re.sub(r"\s+\?\s+", " – ", obs)  # o SITAC troca o travessão por "?"
    taxa = re.search(r"Valor da ART:\s*R\$\s*([\d.]+,\d{2})", t)
    valor = re.search(r"Valor:\s*R\$\s*([\d.]+,\d{2})", t)
    return {
        "arquivo": caminho.name,
        "numero": num[1],
        "tipo": "Cargo ou função" if "ART CARGO" in t else "Obra / serviço",
        "forma": re.sub(r"\s+", " ", principal).strip().capitalize().replace(" pa", " PA"),
        "vinculo": vinculo,
        "responsavel": {
            "nome": campo(t, r"1\. Responsável Técnico\s*\n(.+)"),
            "titulo": campo(t, r"Título profissional:\s*\n(.+)"),
            "registro": campo(t, r"Registro\s*:\s*(.+)"),
            "rnp": campo(t, r"RNP:\s*(\S+)"),
        },
        "empresa": campo(t, r"Empresa contratada:\s*(.+)"),
        "contratoNaArt": campo(t, r"\bContrato:[ \t]*(.+)"),
        "celebradoEm": data_iso(campo(t, r"Celebrado em:\s*(\S+)")),
        "valorContrato": numero(valor[1]) if valor else None,
        "inicio": data_iso(campo(t, r"Data de Início:\s*(\S+)")),
        "previsaoTermino": data_iso(campo(t, r"Previsão de término:\s*(\S+)")),
        "registradaEm": data_iso(campo(t, r"Registrada em:\s*(\S+)")),
        "taxa": numero(taxa[1]) if taxa else 0.0 if "isenta de taxa" in t else None,
        "atividades": ler_atividades(t),
        "observacoes": obs,
    }


def achar_contrato(art, fichas):
    """Casa a ART com o contrato por número e ano; cada ART escreve de um jeito."""
    for texto in (art["contratoNaArt"], art["observacoes"]):
        for m in re.finditer(r"(\d+)\s*/\s*(20\d{2})", texto):
            alvo = f" {int(m[1][-5:]):05d}/{m[2]}"
            for f in fichas:
                if f["numero"].endswith(alvo):
                    return f
    return None


def conferir(art, ficha):
    """O que não bate dentro da própria ART ou entre ela e a ficha do SIAC."""
    avisos = []
    if not re.search(r"\d+\s*/\s*20\d{2}", art["contratoNaArt"]):
        avisos.append(f"O campo Contrato da ART está como “{art['contratoNaArt']}”; o número foi lido das observações.")
    obs = art["observacoes"]
    ext = re.search(r"EXTENS[ÃA]O\s*:?\s*(\d[\d.]*(?:,\d+)?)\s*KM", obs, re.I)
    km = [a["quantidade"] for a in art["atividades"] if a["unidade"].lower() == "km"]
    if ext and km and abs(max(km) - numero(ext[1])) > 0.005:
        avisos.append(f"A quantidade na ART ({br(max(km))} km) difere da extensão escrita nas observações ({ext[1]} km).")
    seg = re.search(r"KM\s*(\d[\d.]*,\d+)\s*(?:AO|A|-|–)\s*KM\s*(\d[\d.]*,\d+)", obs, re.I)
    if ext and seg and abs(numero(seg[2]) - numero(seg[1]) - numero(ext[1])) > 0.05:
        avisos.append(f"O segmento escrito nas observações (km {seg[1]} ao km {seg[2]}) não fecha com a extensão de {ext[1]} km.")
    if not ficha:
        return avisos
    nome_ficha = ficha["empresa"]["nome"]
    if art["empresa"] and chave_empresa(art["empresa"]) != chave_empresa(nome_ficha):
        avisos.append(f"A ART informa a empresa {art['empresa']}; a ficha do SIAC traz {nome_ficha}.")
    d, v = ficha["datas"], ficha["valores"]
    if art["celebradoEm"] and d["assinatura"] and art["celebradoEm"] != d["assinatura"]:
        avisos.append(f"Contrato celebrado em {data_br(art['celebradoEm'])} na ART; "
                      f"assinatura em {data_br(d['assinatura'])} na ficha do SIAC.")
    valores = [x for x in (v["precoInicial"], v["piVigente"], v["total"]) if x is not None]
    if art["valorContrato"] and valores and all(abs(art["valorContrato"] - x) > 1 for x in valores):
        avisos.append(f"Valor na ART: R$ {br(art['valorContrato'])}. Na ficha: preço inicial R$ {br(v['precoInicial'])} "
                      f"e PI vigente R$ {br(v['piVigente'])}.")
    if art["previsaoTermino"] and d["terminoServicos"] and art["previsaoTermino"] < d["terminoServicos"]:
        avisos.append(f"A previsão de término na ART ({data_br(art['previsaoTermino'])}) é anterior ao término "
                      f"dos serviços na ficha ({data_br(d['terminoServicos'])}).")
    return avisos


def ler_pasta(pasta):
    fichas = json.loads(FICHAS.read_text(encoding="utf-8"))["contratos"]
    arts, ignorados = [], []
    for pdf in sorted(pasta.glob("*.pdf"), key=lambda p: p.name.lower()):
        try:
            art = ler_art(pdf)
        except Exception as e:  # um PDF ruim não pode derrubar os outros
            ignorados.append({"arquivo": pdf.name, "motivo": str(e)})
            continue
        ficha = achar_contrato(art, fichas)
        art["contrato"] = ficha["numero"] if ficha else ""
        art["conferir"] = conferir(art, ficha)
        faltas = [r for r, ok in (("responsável", art["responsavel"]["nome"]), ("contrato", ficha),
                                  ("atividades", art["atividades"]), ("data de registro", art["registradaEm"])) if not ok]
        if faltas:
            art["conferir"].append("Não foi possível ler: " + ", ".join(faltas) + ".")
        arts.append(art)
    arts.sort(key=lambda a: (a["contrato"] != NOSSO_CONTRATO, a["contrato"], a["registradaEm"] or ""))
    return arts, ignorados


# ==================== Gravação no Elaborador ====================
def api(servidor, caminho, metodo="GET", corpo=None, tipo="application/json"):
    req = urllib.request.Request(servidor + caminho, data=corpo, method=metodo,
                                 headers={"Content-Type": tipo} if corpo is not None else {})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def ler_doc(servidor, caminho):
    r = json.loads(api(servidor, "/api/storage/doc?path=" + urllib.parse.quote(caminho)))
    return r["data"] if r["exists"] else None


def gravar_doc(servidor, caminho, dados):
    api(servidor, "/api/storage/doc?path=" + urllib.parse.quote(caminho), "PUT",
        json.dumps(dados, ensure_ascii=False).encode("utf-8"))


def paginas_em_imagem(pdf):
    """Cada página vira um JPEG; o id vem do arquivo, então rodar de novo não duplica imagem."""
    base = hashlib.sha1(pdf.read_bytes()).hexdigest()
    saida = []
    with fitz.open(pdf) as doc:
        for i, pagina in enumerate(doc):
            z = min(LADO_MAIOR / max(pagina.rect.width, pagina.rect.height), 4)
            pix = pagina.get_pixmap(matrix=fitz.Matrix(z, z), alpha=False)
            bid = hashlib.sha1(f"art:{base}:{i}".encode()).hexdigest()[:32]
            saida.append({"id": bid, "w": pix.width, "h": pix.height, "jpg": pix.tobytes("jpeg", jpg_quality=88)})
    return saida


def fazer_backup():
    pasta = BANCO.parent / "backups"
    pasta.mkdir(exist_ok=True)
    destino = pasta / f"rt_local_antes_arts_{datetime.now():%Y%m%d-%H%M%S}.db"
    origem, copia = sqlite3.connect(BANCO), sqlite3.connect(destino)
    try:
        origem.backup(copia)
    finally:
        copia.close()
        origem.close()
    return destino


def aplicar(arts, pasta, servidor):
    lista = json.loads(api(servidor, "/api/storage/list?prefix=contratos/&keysOnly=1"))
    chaves = [k if isinstance(k, str) else k["path"] for k in next(v for v in lista.values() if isinstance(v, list))]
    contratos = {}
    for chave in chaves:
        d = ler_doc(servidor, chave)
        contratos[d["numero"]] = (chave, d)

    vigentes = {}  # a ART de obra registrada por último, de cada contrato
    for a in arts:
        if a["tipo"] != "Obra / serviço" or not a["contrato"]:
            continue
        atual = vigentes.get(a["contrato"])
        if not atual or (a["registradaEm"] or "") > (atual["registradaEm"] or ""):
            vigentes[a["contrato"]] = a

    print("Cópia do banco:", fazer_backup())
    relatorio = []
    paginas = {n: paginas_em_imagem(pasta / a["arquivo"]) for n, a in vigentes.items()
               if n in contratos or n == NOSSO_CONTRATO}
    nossas = {p["id"] for ps in paginas.values() for p in ps}
    for ps in paginas.values():
        for p in ps:
            api(servidor, "/api/storage/blob/" + p["id"], "POST", p["jpg"], "image/jpeg")

    comuns = ler_doc(servidor, "config/comuns") or {"lote": {}, "contratos": {}}
    antes_comuns = json.dumps(comuns, sort_keys=True)
    for num, ps in paginas.items():
        if num == NOSSO_CONTRATO:
            alvo = comuns.setdefault("lote", {}).setdefault("art", {})
            legenda = "ART DE OBRA – SUPERVISÃO"
        else:
            cid = contratos[num][0].split("/", 1)[1]
            alvo = comuns.setdefault("contratos", {}).setdefault(cid, {}).setdefault("artobra", {})
            legenda = f"ART DE OBRA – CONTRATO Nº {num}"
        if any(im["id"] not in nossas for im in alvo.get("imagens") or []):
            relatorio.append(f"{num}: já havia imagem de ART nas Áreas comuns; mantida.")
            continue
        alvo["imagens"] = [{"id": p["id"], "url": f"/api/storage/blob/{p['id']}", "w": p["w"], "h": p["h"],
                            "legenda": legenda, "tipo": "Figura"} for p in ps]
    if json.dumps(comuns, sort_keys=True) != antes_comuns:
        gravar_doc(servidor, "config/comuns", comuns)
        relatorio.append("Áreas comuns: imagens das ARTs gravadas.")

    gravados = 0
    for num, a in vigentes.items():
        if num not in contratos:
            if num != NOSSO_CONTRATO:
                relatorio.append(f"{num}: não está no cadastro de contratos; nada gravado.")
            continue
        chave = contratos[num][0]
        d = ler_doc(servidor, chave)  # relê na hora de gravar
        antes = json.dumps(d, sort_keys=True)
        d["art"] = a
        extras = d.setdefault("extras", [])
        for rotulo, valor in (("Responsável Técnico", a["responsavel"]["nome"]), ("ART de Obra", a["numero"])):
            achado = next((x for x in extras if sem_acento(x.get("k")).strip() == sem_acento(rotulo)), None)
            if not achado:
                extras.append({"k": rotulo, "v": valor})
            elif not str(achado.get("v") or "").strip():
                achado["v"] = valor
            elif sem_acento(achado["v"]).strip() != sem_acento(valor):
                relatorio.append(f"{num}: “{rotulo}” já era “{achado['v']}”; a ART traz “{valor}”. Mantido o cadastro.")
        if json.dumps(d, sort_keys=True) != antes:
            gravar_doc(servidor, chave, d)
            gravados += 1
    relatorio.append(f"{gravados} contrato(s) alterado(s).")
    sem = sorted(n for n in contratos if n not in vigentes)
    if sem:
        relatorio.append("Contratos do cadastro sem ART de obra: " + ", ".join(sem))
    return relatorio


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description="Lê as ARTs e preenche os contratos.")
    p.add_argument("pasta", nargs="?", type=Path, default=PASTA_ARTS)
    p.add_argument("--aplicar", action="store_true", help="grava no Elaborador (o servidor precisa estar aberto)")
    p.add_argument("--servidor", default=SERVIDOR)
    op = p.parse_args()

    arts, ignorados = ler_pasta(op.pasta)
    if not arts:
        sys.exit(f"Nenhuma ART lida em {op.pasta}")
    SAIDA.write_text(json.dumps({
        "geradoEm": date.today().isoformat(), "total": len(arts), "arts": arts, "ignorados": ignorados,
    }, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(arts)} ART(s) gravada(s) em {SAIDA.name}")
    for i in ignorados:
        print(f"  ignorado {i['arquivo']}: {i['motivo']}")
    for a in arts:
        print(f"{a['contrato'] or '(sem contrato)'}  {a['numero']}  {a['responsavel']['nome']}")
        for aviso in a["conferir"]:
            print("    -", aviso)
    if op.aplicar:
        try:
            for linha in aplicar(arts, op.pasta, op.servidor):
                print(linha)
        except urllib.error.URLError as e:
            sys.exit(f"Servidor do Elaborador não respondeu em {op.servidor}: {e}. Abra o INICIAR_ELABORADOR_RT.bat.")


if __name__ == "__main__":
    main()
