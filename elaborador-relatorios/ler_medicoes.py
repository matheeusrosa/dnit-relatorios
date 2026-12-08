"""Lê todos os PDFs de Medições e anota o que cada um traz em medicoes_lidas.json.

Uso, na raiz do projeto:
    py -P elaborador-relatorios/ler_medicoes.py

Para cada arquivo (MP, RDO ou RF) guarda: contrato, mês, tipo, número da medição, período
líquido e, conforme o tipo, o valor líquido da medição (MP) ou os prazos (RDO). O arquivo
medicoes_lidas.json fica no Git: é a anotação fixa do que já foi lido. Ver CONTINUAR.md.
Campo vazio (null) = não foi achado no texto; confira o PDF.
"""
import json
import re
import sys
from datetime import datetime
from pathlib import Path

import fitz  # PyMuPDF

sys.path.insert(0, str(Path(__file__).resolve().parent))
from criar_pastas_medicoes import DESTINO, MESES  # noqa: E402
from organizar_medicoes import achar_tipo, texto_inicial  # noqa: E402

SAIDA = Path(__file__).resolve().parent / "medicoes_lidas.json"
SIGLA = {"Medição": "MP", "RDO": "RDO", "Relatório fotográfico": "RF"}


def numero_br(txt):
    return float(txt.replace(".", "").replace(",", ".")) if txt else None


def valor_liquido(full):
    """Valor líquido a pagar da medição: o número que vem antes do valor por extenso."""
    achados = re.findall(r"([\d.]{1,15},\d{2})0?\s+(?:[^\d]{8,300}?)\breais\b", full, re.I)
    if achados:
        return numero_br(achados[0])
    m = re.search(r"Importa o L[ií]quido a pagar da presente Medi[çc][ãa]o em:\s*R?\$?\s*([\d.]{1,15},\d{2})", full, re.I)
    if m:
        return numero_br(m.group(1))
    m = re.search(r"TOTAL GERAL\s*R\$\s*([\d.]{1,15},\d{2})", full, re.I)
    return numero_br(m.group(1)) if m else None


def dados_mp(full):
    mp = re.search(r"(\d{1,3})\s*[ªº]\s*(?:MP|MEDI[ÇC][ÃA]O)", full, re.I) or re.search(r"MEDI[ÇC][ÃA]O:\s*(\d{1,3})", full, re.I)
    per = re.search(r"PER[ÍI]ODO L[ÍI]QUIDO:\s*(\d{2}/\d{2}/\d{4})\s*(?:a|à|-)\s*(\d{2}/\d{2}/\d{4})", full, re.I)
    ini = re.search(r"IN[ÍI]CIO DOS SERVI[ÇC]OS:\s*(\d{2}/\d{2}/\d{4})", full, re.I)
    return {
        "medicao": int(mp.group(1)) if mp else None,
        "periodo": f"{per.group(1)} a {per.group(2)}" if per else None,
        "inicioServicos": ini.group(1) if ini else None,
        "valorLiquido": valor_liquido(full),
    }


def dados_rdo(full):
    d = {}
    for chave, rx in (("prazoContratualDias", r"Prazo contratual\s*(\d+)"), ("prazoDecorridoDias", r"Prazo decorrido\s*(\d+)"),
                      ("prazoAVencerDias", r"Prazo a vencer\s*(-?\d+)")):
        m = re.search(rx, full, re.I)
        d[chave] = int(m.group(1)) if m else None
    d["diasRegistrados"] = len(re.findall(r"Data do relat[óo]rio:?\s*\d{2}/\d{2}/20\d{2}", full, re.I))
    return d


def main():
    itens = []
    for pdf in sorted(DESTINO.rglob("*.pdf")):
        partes = pdf.relative_to(DESTINO).parts
        if len(partes) != 4:
            continue
        contrato, ano, mes, nome = partes
        with fitz.open(pdf) as doc:
            paginas = len(doc)
            full = " ".join(" ".join(p.get_text().split()) for p in doc)
        tipo = SIGLA.get(achar_tipo(texto_inicial(pdf)), "?")
        item = {"contrato": contrato.split(" ")[0], "ano": int(ano[3:]), "mes": int(mes[:2]), "tipo": tipo,
                "arquivo": nome, "paginas": paginas}
        if tipo == "MP":
            item.update(dados_mp(full))
        elif tipo == "RDO":
            item.update(dados_rdo(full))
        itens.append(item)
    saida = {"lidoEm": datetime.now().isoformat(timespec="seconds"), "itens": itens}
    SAIDA.write_text(json.dumps(saida, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(itens)} arquivo(s) lido(s) -> {SAIDA.name}")
    for i in itens:
        if i["tipo"] == "MP":
            print(f"{i['contrato']} {MESES[i['mes'] - 1][:3]} MP {i['medicao']} {i['periodo']} R$ {i['valorLiquido']}")


if __name__ == "__main__":
    main()
