"""Check list das medições: quais contratos e meses já têm MP, RDO e RF em Medições.

Uso, na raiz do projeto:
    py -P elaborador-relatorios/checklist_medicoes.py [ano] [mes_inicial] [mes_final]

Padrão: ano atual, de maio a agosto. Lê o conteúdo dos PDFs para saber o tipo.
Grava CHECKLIST_MEDICOES.md na raiz do projeto.
"""
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from criar_pastas_medicoes import CONTRATOS, DESTINO, MESES  # noqa: E402
from organizar_medicoes import achar_tipo, texto_inicial  # noqa: E402

SIGLA = {"Medição": "MP", "RDO": "RDO", "Relatório fotográfico": "RF"}


def tipos_da_pasta(pasta):
    achados = set()
    for pdf in pasta.glob("*.pdf"):
        try:
            achados.add(SIGLA.get(achar_tipo(texto_inicial(pdf)), "?"))
        except Exception:
            achados.add("?")
    return achados


def main():
    ano = int(sys.argv[1]) if len(sys.argv) > 1 else date.today().year
    ini = int(sys.argv[2]) if len(sys.argv) > 2 else 5
    fim = int(sys.argv[3]) if len(sys.argv) > 3 else 8
    meses = range(ini, fim + 1)
    linhas = [f"# Check list das medições de {ano}", "",
              "MP = medição, RDO = diário de obra, RF = relatório fotográfico. "
              "✔ chegou, ✘ falta.", "",
              "| Contrato | " + " | ".join(MESES[m - 1].title() for m in meses) + " |",
              "|---|" + "---|" * len(meses)]
    sem_nada = []
    for contrato in CONTRATOS:
        celulas, tem = [], False
        for m in meses:
            pasta = DESTINO / contrato / f"00_{ano}" / f"{m:02d} - {MESES[m - 1]}"
            achados = tipos_da_pasta(pasta) if pasta.is_dir() else set()
            tem = tem or bool(achados)
            celulas.append(" ".join(f"{s} {'✔' if s in achados else '✘'}" for s in ("MP", "RDO", "RF")))
        if not tem:
            sem_nada.append(contrato)
        linhas.append(f"| {contrato} | " + " | ".join(celulas) + " |")
    linhas += ["", "## Contratos sem nenhum arquivo no período", ""]
    linhas += [f"- {c}" for c in sem_nada] or ["- nenhum"]
    texto = "\n".join(linhas) + "\n"
    (DESTINO.parent / "CHECKLIST_MEDICOES.md").write_text(texto, encoding="utf-8")
    print(texto)


if __name__ == "__main__":
    main()
