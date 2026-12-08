"""Organiza os PDFs soltos na pasta Medições por contrato, ano e mês.

Para cada PDF solto na raiz de `Medições`, lê as duas primeiras páginas, descobre o
contrato e o mês de referência pelo CONTEÚDO (não pelo nome do arquivo) e mostra para
onde ele vai:

    Medições/<contrato>/00_<ano>/<NN - MÊS>/<nome original>

Uso, na raiz do projeto:
    py -P elaborador-relatorios/organizar_medicoes.py            (só mostra o plano)
    py -P elaborador-relatorios/organizar_medicoes.py --aplicar  (move os arquivos)

Arquivo que não for reconhecido com certeza fica onde está e é listado no fim.
Nunca sobrescreve: se o destino já existe, o arquivo fica onde está. Ver CONTINUAR.md.
"""
import re
import sys
from collections import Counter
from pathlib import Path

import fitz  # PyMuPDF

sys.path.insert(0, str(Path(__file__).resolve().parent))
from criar_pastas_medicoes import CONTRATOS, DESTINO, MESES  # noqa: E402

TIPOS = [
    ("RDO", r"RELAT[ÓO]RIO DI[ÁA]RIO DE OBRAS?|DI[ÁA]RIO DE OBRAS?"),
    ("Relatório fotográfico", r"RELAT[ÓO]RIO FOTOGR[ÁA]FICO"),
    ("Medição", r"MEDIÇ[ÃA]O PARCIAL|\d+ª MEDIÇ[ÃA]O|MEDIÇ[ÃA]O:"),
]


def texto_inicial(pdf, paginas=2):
    with fitz.open(pdf) as d:
        return " ".join(" ".join(p.get_text().split()) for p in list(d)[:paginas])


def achar_contrato(texto):
    """Conta quantas vezes cada contrato aparece (ex.: 00061/2026, 011/2021)."""
    votos = Counter()
    for pasta in CONTRATOS:
        numero, resto = pasta.split(" ", 1)[0].split(".")
        # aceita 00061/2026, 02.00061/2026 e também 0200315/2026 (prefixo "02" colado)
        padrao = rf"(?<![\d/])(?:02)?0*{int(numero)}/{resto}(?!\d)"
        votos[pasta] = len(re.findall(padrao, texto))
    votos = +votos  # tira os zeros
    if not votos:
        return None, "nenhum contrato encontrado"
    (melhor, n), *outros = votos.most_common()
    if outros and outros[0][1] == n:
        return None, f"contrato ambíguo: {melhor} e {outros[0][0]}"
    return melhor, ""


def achar_mes(texto):
    """Mês de referência: período 01/MM/AAAA a 30/MM/AAAA, ou '01 à 31/MM/AA'."""
    m = re.search(r"\b01\s*/\s*(\d{2})\s*/\s*(20\d{2})\s*(?:[aàá-]\s*)?\d{2}\s*/\s*\1\s*/\s*\2", texto, re.I)
    if m:
        return int(m.group(2)), int(m.group(1))
    m = re.search(r"\b01\s*[àáa]\s*\d{2}\s*/\s*(\d{2})\s*/\s*(?:20)?(\d{2})\b", texto, re.I)
    if m:
        return 2000 + int(m.group(2)), int(m.group(1))
    # Primeiro mês do contrato: o período começa depois do dia 1 (ex.: 25/05/2026 a 31/05/2026).
    m = re.search(r"\b\d{2}\s*/\s*(\d{2})\s*/\s*(20\d{2})\s*(?:[aàá-]\s*)?\d{2}\s*/\s*\1\s*/\s*\2", texto, re.I)
    if m:
        return int(m.group(2)), int(m.group(1))
    m = re.search(r"\b\d{1,2}\s*[àáa]\s*\d{2}\s*/\s*(\d{2})\s*/\s*(?:20)?(\d{2})\b", texto, re.I)
    if m:
        return 2000 + int(m.group(2)), int(m.group(1))
    # Diário de obra sem período no cabeçalho: vale o mês das datas dos registros diários.
    datas = re.findall(r"Data do relat[óo]rio:?\s*\d{2}\s*/\s*(\d{2})\s*/\s*(20\d{2})", texto, re.I)
    if datas:
        (mes, ano), _ = Counter(datas).most_common(1)[0]
        return int(ano), int(mes)
    return None, None


def achar_tipo(texto):
    for nome, padrao in TIPOS:
        if re.search(padrao, texto, re.I):
            return nome
    return "?"


def planejar(raiz):
    plano, sobras = [], []
    for pdf in sorted(raiz.glob("*.pdf")):
        try:
            texto = texto_inicial(pdf)
        except Exception as erro:  # PDF corrompido ou protegido
            sobras.append((pdf.name, f"não consegui abrir: {erro}"))
            continue
        contrato, motivo = achar_contrato(texto)
        ano, mes = achar_mes(texto)
        if not contrato or not mes:
            sobras.append((pdf.name, motivo or "período não encontrado"))
            continue
        # O nome do arquivo também cita o contrato (ex.: ..._315.pdf). Se o nome e o conteúdo
        # discordarem, quem decide é uma pessoa: o conteúdo pode ter número copiado de outro contrato.
        do_nome = {pasta for pasta in CONTRATOS if re.search(rf"(?<!\d){pasta[:3]}(?!\d)", pdf.stem)}
        if do_nome and contrato not in do_nome:
            sobras.append((pdf.name, f"o nome cita {sorted(do_nome)[0]}, mas o conteúdo indica {contrato}"))
            continue
        destino = raiz / contrato / f"00_{ano}" / f"{mes:02d} - {MESES[mes - 1]}" / pdf.name
        plano.append((pdf, contrato, ano, mes, achar_tipo(texto), destino))
    return plano, sobras


def main():
    aplicar = "--aplicar" in sys.argv
    plano, sobras = planejar(DESTINO)
    for pdf, contrato, ano, mes, tipo, destino in plano:
        print(f"{pdf.name}\n    -> {contrato} | {MESES[mes - 1]}/{ano} | {tipo}")
    feitos = 0
    if aplicar:
        for pdf, *_, destino in plano:
            if destino.exists():
                sobras.append((pdf.name, "já existe no destino"))
                continue
            destino.parent.mkdir(parents=True, exist_ok=True)
            pdf.rename(destino)
            feitos += 1
    print(f"\n{len(plano)} reconhecido(s)" + (f", {feitos} movido(s)." if aplicar else " (nada foi movido; use --aplicar)."))
    for nome, motivo in sobras:
        print(f"FICOU DE FORA: {nome} ({motivo})")


if __name__ == "__main__":
    main()
