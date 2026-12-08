#!/usr/bin/env python3
"""
Lê as Fichas Contratuais do SIAC (PDF) e grava tudo em contratos_fichas.json.

Uso (na pasta do projeto):
    py -P elaborador-relatorios/extrair_fichas.py

Na ficha os rótulos são em negrito e os valores em fonte normal; é isso que o
leitor usa para separar um do outro. Todos os campos vão para "campos" como
estão no PDF, e os principais também saem convertidos (datas em ISO, valores
em número). Se houver duas fichas do mesmo contrato, vale a emitida por último.
"""
import json
import re
import sys
from datetime import date
from pathlib import Path

import fitz  # PyMuPDF

BASE = Path(__file__).resolve().parent
PASTA_FICHAS = BASE.parent / "Fichas Contratuais"
SAIDA = BASE / "contratos_fichas.json"
NOSSO_CONTRATO = "02 00393/2022"

TITULOS = {
    "FICHA CONTRATUAL", "CADASTRO BÁSICO", "UNIDADES RESPONSÁVEIS", "LOCALIZAÇÃO DA OBRA",
    "DATAS", "PRAZO DE EXECUÇÃO", "REAJUSTAMENTO", "VALORES (R$)", "FONTE DE RECURSOS:",
    "GARANTIA DE EXECUÇÃO DO CONTRATO:", "INDICE DE DESEMPENHO CONTRATUAL", "OBSERVAÇÕES",
}
CABECALHO = ("Departamento Nacional", "Diretoria de Administra", "Coordenação-Geral de Tecnologia")
RE_CONTRATO = re.compile(r"^(\d{2} \d{5}/\d{4})\s*-\s*(.+)$")


def limpar(texto):
    # O SIAC troca o travessão por "¿" e às vezes perde acentos no próprio PDF; só se recupera o que é certo.
    texto = texto.replace(" ¿ ", " – ").replace("¿¿O", "ÇÃO").replace("MEDICIL¿NDIA", "MEDICILÂNDIA")
    return re.sub(r"\s+", " ", texto).strip()


def spans_do_pdf(doc):
    saida = []
    for n, pagina in enumerate(doc):
        for bloco in pagina.get_text("dict")["blocks"]:
            for linha in bloco.get("lines", []):
                for s in linha["spans"]:
                    t = s["text"].strip()
                    if not t or t.startswith(CABECALHO) or re.match(r"^Página \d+ de", t):
                        continue
                    x0, y0, x1, _ = s["bbox"]
                    saida.append({"p": n, "x": x0, "y": y0, "x1": x1, "t": t, "b": bool(s["flags"] & 16)})
    saida.sort(key=lambda s: (s["p"], s["y"], s["x"]))
    return saida


def linhas(spans):
    saida = []
    for s in spans:
        if saida and saida[-1][0]["p"] == s["p"] and abs(saida[-1][0]["y"] - s["y"]) <= 3:
            saida[-1].append(s)
        else:
            saida.append([s])
    return [" ".join(c["t"] for c in sorted(l, key=lambda c: c["x"])) for l in saida]


def ler_localizacao(spans):
    """Segmentos da obra. Na ficha da supervisora eles vêm agrupados por contrato."""
    segmentos, dono = [], None
    for texto in linhas(spans):
        if texto.startswith(("UF Via", "Solicitado por", "LOCALIZAÇÃO")):
            continue
        m = RE_CONTRATO.match(texto)
        if m:
            dono = {"contrato": m[1], "empresa": limpar(m[2])}
            continue
        m = re.match(r"^(\S+)\s+((?:BR|PA)-\d+\S*)\s+([\d.]+,\d+)\s+([\d.]+,\d+)\s+([\d.]+,\d+)\s*(.*)$", texto)
        if m:
            segmentos.append({
                "contrato": dono and dono["contrato"], "empresa": dono and dono["empresa"],
                "uf": m[1], "rodovia": m[2], "kmInicial": numero(m[3]), "kmFinal": numero(m[4]),
                "extensao": numero(m[5]), "subtrecho": limpar(m[6]),
                "pnvInicial": "", "pnvFinal": "", "municipios": "",
            })
            continue
        if not segmentos:
            continue
        s = segmentos[-1]
        for chave, rotulo in (("pnvInicial", "PNV Inicial:"), ("pnvFinal", "PNV Final:"), ("municipios", "Município(s):")):
            if texto.startswith(rotulo):
                s[chave] = limpar(texto[len(rotulo):])
                break
        else:
            if not s["pnvInicial"]:
                s["subtrecho"] = limpar(s["subtrecho"] + " " + texto)
    return segmentos


def numero(t):
    t = (t or "").replace("%", "").strip()
    if not re.match(r"^-?[\d.]+(,\d+)?$", t):
        return None
    v = float(t.replace(".", "").replace(",", "."))
    return int(v) if "," not in t else v


def data_iso(t):
    m = re.search(r"(\d{2})/(\d{2})/(\d{4})", t or "")
    return f"{m[3]}-{m[2]}-{m[1]}" if m else None


def ler_ficha(caminho):
    with fitz.open(caminho) as doc:
        spans = spans_do_pdf(doc)

    rodape = next((s["t"] for s in spans if s["t"].startswith("Solicitado por")), "")
    spans = [s for s in spans if not s["t"].startswith("Solicitado por")]
    pos = lambda s: (s["p"], s["y"])
    marco = lambda t: next((s for s in spans if s["t"] == t), None)
    ini_loc, fim_loc, obs = marco("LOCALIZAÇÃO DA OBRA"), marco("Extensão Total"), marco("OBSERVAÇÕES")
    if not (ini_loc and fim_loc and marco("FICHA CONTRATUAL")):
        raise ValueError("não parece uma Ficha Contratual do SIAC")

    corpo, local, observacoes = [], [], []
    for s in spans:
        if pos(ini_loc) <= pos(s) < (fim_loc["p"], fim_loc["y"] - 3):
            local.append(s)
        elif obs and pos(s) > pos(obs):
            observacoes.append(s)
        else:
            corpo.append(s)

    # O número do contrato e a lei da licitação são em negrito, mas são valores.
    for s in corpo:
        if re.match(r"^(\d{2} \d{5}/\d{4}|Lei|\d{1,2}\.\d{3}/\d{4})$", s["t"]):
            s["b"] = False

    rotulos = [s for s in corpo if s["b"] and s["t"] not in TITULOS]
    garantia = marco("GARANTIA DE EXECUÇÃO DO CONTRATO:")

    def nome(r):
        if r["t"] in ("Tipo", "Percentual") and garantia and r["p"] == garantia["p"] and r["y"] > garantia["y"]:
            return "Garantia - " + r["t"]
        return "Tipo de Licitação" if r["t"] == "Tipo" else r["t"]

    campos = {nome(r): "" for r in rotulos}
    feitos = []
    # "Extensão Total" vem em fonte normal; é rótulo, não valor.
    for v in (s for s in corpo if not s["b"] and s["t"] != "Extensão Total" and s["t"] not in TITULOS):
        def vizinhos(tolerancia):
            return sorted(
                (r for r in rotulos if r["p"] == v["p"] and abs(r["y"] - v["y"]) <= tolerancia
                 and r["x"] < v["x"] and v["x"] - r["x1"] < 175),
                key=lambda r: (round(abs(r["y"] - v["y"])), v["x"] - r["x1"]))

        chave = None
        perto = vizinhos(2.5)
        if perto:
            chave = nome(perto[0])
        else:
            acima = [f for f in feitos if f[0]["p"] == v["p"] and abs(f[0]["x"] - v["x"]) < 4 and 0 < v["y"] - f[0]["y"] <= 12]
            if acima:
                chave = acima[-1][1]
            elif vizinhos(6):
                chave = nome(vizinhos(6)[0])
        if chave:
            # Alguns campos se repetem na segunda página com o mesmo valor.
            if campos[chave] != v["t"]:
                campos[chave] = limpar(campos[chave] + " " + v["t"])
            feitos.append((v, chave))

    ext = [s["t"] for s in corpo if numero(s["t"]) is not None and s["p"] == fim_loc["p"] and abs(s["y"] - fim_loc["y"]) <= 3]
    campos["Extensão Total"] = ext[0] if ext else ""
    lei = re.search(r"\d{1,2}\.\d{3}/\d{4}", campos.get("LICITAÇÃO", ""))
    if lei:
        campos["LICITAÇÃO"] = "Lei " + lei[0]

    g = lambda k: campos.get(k, "")
    mexe = re.match(r"^([\d./-]{14,20})\s*-\s*(.+)$", g("Empresa Executora"))
    supervisoras = [
        {"contrato": m[0], "empresa": limpar(m[1])}
        for m in re.findall(r"(\d{2} \d{5}/\d{4}):\s*([^|]+)", g("Empresa Supervisora"))
    ]
    emissao = re.match(r"^Solicitado por (.+?) em (\d{2}/\d{2}/\d{4}) \S+ (\d{2}:\d{2}:\d{2})", rodape)
    segmentos = ler_localizacao(local)
    numero_contrato = g("Número do Contrato")

    return {
        "numero": numero_contrato,
        "arquivo": caminho.name,
        "emitidaEm": f"{data_iso(emissao[2])}T{emissao[3]}" if emissao else None,
        "emitidaPor": emissao[1] if emissao else "",
        "nossaSupervisora": numero_contrato == NOSSO_CONTRATO,
        "supervisionadoPorNos": any(s["contrato"] == NOSSO_CONTRATO for s in supervisoras),
        "empresa": {"cnpj": mexe[1] if mexe else "", "nome": limpar(mexe[2]) if mexe else g("Empresa Executora")},
        "supervisoras": supervisoras,
        "objeto": g("Objeto do Contrato"),
        "licitacao": {
            "lei": g("LICITAÇÃO"), "edital": g("Nº do Edital"), "tipo": g("Tipo de Licitação"),
            "modalidade": g("Modalidade"), "motivo": g("Motivo"), "processo": g("Número do Processo"),
        },
        "classificacao": {
            "tipoContrato": g("Tipo do Contrato"), "tipoIntervencao": g("Tipo de Intervenção"),
            "regimeExecucao": g("Regime Execução"), "programa": g("Programa DNIT"), "modal": g("Modal do Contrato"),
            "lotes": g("Lotes"), "situacao": g("Situação do Contrato"), "situacaoObra": g("Situação da Obra/Serviço"),
            "situacaoTCU": g("Situação TCU"),
        },
        "responsaveis": {
            "fiscal": g("Fiscal"), "fiscalSubstitutos": g("Substituto(s)"),
            "gestorTitular": g("Gestor Titular"), "gestorSubstituto": g("Gestor Substituto"),
            "fiscalAdministrativo": g("Fiscal Administrativo"), "fiscalAdmSubstituto": g("Fiscal Adm. Substituto"),
            "unidadeLavratura": g("Unid. de Lavratura"), "unidadeGestora": g("Unidade Gestora"),
            "unidadeFiscalizacao": g("Unid. Resp. Fiscalização"), "unidadeLocal": g("Unidade Local (UL)"),
        },
        "datas": {
            **{k: data_iso(g(r)) for k, r in (
                ("proposta", "Data da Proposta"), ("aprovacao", "Data da Aprovação"),
                ("assinatura", "Data da Assinatura"), ("publicacao", "Data da Publicação"),
                ("inicioVigencia", "Início da Vigência"), ("terminoVigencia", "Término da Vigência"),
                ("inicioServicos", "Início dos Serviços"), ("previsaoInicialTermino", "Prev. Inicial do Término"),
                ("terminoServicos", "Término dos Serviços"))},
            "dataBase": g("Data-Base"),
        },
        "prazos": {k: numero(g(r)) for k, r in (
            ("execucaoInicial", "Nº dias (Prazo de Execução)"), ("prorrogados", "Nº de Dias Prorrogados"),
            ("paralisados", "Nº de Dias Paralisados"), ("execucaoTotal", "Nº dias para a Execução"),
            ("vigencia", "Prazo de Vigência"))},
        "valores": {k: numero(g(r)) for k, r in (
            ("precoInicial", "Preço Inicial"), ("aditivos", "Total de Aditivos"), ("piVigente", "PI Vigente"),
            ("reajuste", "Total Reajustamento"), ("total", "Total (PI + R)"))},
        "garantia": {"tipo": g("Garantia - Tipo"), "percentual": g("Garantia - Percentual")},
        "desempenhoParcial": numero(g("Desempenho Contratual Parcial")),
        "localizacao": {"extensaoTotal": numero(g("Extensão Total")), "segmentos": segmentos,
                        **ler_pontos(limpar(g("Objeto do Contrato") or ""))},
        "observacoes": [limpar(t) for t in linhas(observacoes)],
        "campos": campos,
    }


def ler_pontos(objeto):
    """Km específicos citados no objeto: o segmento da ficha pode ser maior que o que de fato
    se executa (ex.: 314 e 315, "nos pontos localizados entre os km A e km B")."""
    out = {}
    m = re.search(r"entre os km\s*([\d.,]+)\s*e\s*km\s*([\d.,]+)", objeto, re.I)
    if m:
        out["pontosEntre"] = {"kmInicial": numero(m[1]), "kmFinal": numero(m[2])}
    m = re.search(r"(?:quil[oô]\w*|kms?)\s+((?:\d+[.,]\d+(?:\s*,\s*|\s+e\s+)?)+)\s*da BR", objeto, re.I)
    if m:
        out["pontosKm"] = [numero(x) for x in re.findall(r"\d+[.,]\d+", m[1])]
    return out


def conferir(f):
    """Contas que a própria ficha precisa fechar; devolve a lista do que não fecha."""
    erros, v, d = [], f["valores"], f["datas"]
    for nome_, a, b, c in (("PI + aditivos", "precoInicial", "aditivos", "piVigente"),
                           ("PI vigente + reajuste", "piVigente", "reajuste", "total")):
        if None in (v[a], v[b], v[c]):
            erros.append(f"{nome_}: valor ausente")
        elif abs(v[a] + v[b] - v[c]) > 0.02:
            erros.append(f"{nome_} não fecha ({v[a] + v[b]:.2f} x {v[c]:.2f})")
    segs = f["localizacao"]["segmentos"]
    if not segs:
        erros.append("sem segmento de localização")
    elif not f["nossaSupervisora"]:
        soma, total = sum(s["extensao"] for s in segs), f["localizacao"]["extensaoTotal"]
        if total is None or abs(soma - total) > 0.02:
            erros.append(f"extensão dos segmentos {soma:.2f} x total {total}")
    for k in ("assinatura", "inicioServicos", "terminoServicos", "inicioVigencia", "terminoVigencia"):
        if not d[k]:
            erros.append(f"sem data: {k}")
    for k, rotulo in (("numero", "número"), ("objeto", "objeto")):
        if not f[k]:
            erros.append(f"sem {rotulo}")
    if not f["empresa"]["cnpj"]:
        erros.append("sem CNPJ")
    if not f["responsaveis"]["fiscal"]:
        erros.append("sem fiscal")
    return erros


def main():
    pasta = Path(sys.argv[1]) if len(sys.argv) > 1 else PASTA_FICHAS
    contratos, problemas = {}, []
    for pdf in sorted(pasta.glob("*.pdf")):
        try:
            f = ler_ficha(pdf)
        except Exception as e:  # um PDF ruim não pode derrubar os outros
            problemas.append(f"{pdf.name}: {e}")
            continue
        antiga = contratos.get(f["numero"])
        if not antiga or (f["emitidaEm"] or "") > (antiga["emitidaEm"] or ""):
            contratos[f["numero"]] = f
    for f in contratos.values():
        problemas += [f"{f['numero']}: {e}" for e in conferir(f)]
    ordenados = sorted(
        contratos.values(),
        key=lambda f: (not f["nossaSupervisora"], min((s["kmInicial"] for s in f["localizacao"]["segmentos"]), default=0)))
    SAIDA.write_text(json.dumps({
        "geradoEm": date.today().isoformat(), "nossoContrato": NOSSO_CONTRATO,
        "total": len(ordenados), "contratos": ordenados,
    }, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(ordenados)} contrato(s) gravado(s) em {SAIDA.name}")
    print("Conferências:", "todas fecharam" if not problemas else "")
    for p in problemas:
        print("  -", p)


if __name__ == "__main__":
    main()
