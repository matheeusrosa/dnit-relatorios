"""Cria as pastas de medicao: Medições/<contrato>/00_<ano>/<NN - MÊS>.

Uso, na raiz do projeto:
    py -P elaborador-relatorios/criar_pastas_medicoes.py          (ano atual)
    py -P elaborador-relatorios/criar_pastas_medicoes.py 2027     (outro ano)

So cria o que falta: nao apaga, nao move e nao renomeia nada. Ver CONTINUAR.md.
"""
import sys
from datetime import date
from pathlib import Path

DESTINO = Path(__file__).resolve().parent.parent / "Medições"

CONTRATOS = [
    "061.2026 ACIONNE",
    "264.2023 LCM",
    "267.2024 LCM",
    "310.2023 LCM",
    "314.2026 LCM",
    "315.2026 GONÇALVES DIAS",
    "385.2024 LCM_AGR_ITAMARACÁ",
    "419.2023 VIA OESTE",
    "424.2024 PLENNUS",
    "437.2021 LCM",
    "438.2021 LCM",
    "558.2025 ETHOS",
    "665.2024 LCM",
    "709.2021 SINALISA",
    "731.2022 LCM",
]

MESES = [
    "JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO",
    "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO",
]


def criar(ano, destino=DESTINO):
    """Cria as pastas que faltam do ano informado e devolve quantas criou."""
    novas = 0
    for contrato in CONTRATOS:
        for numero, mes in enumerate(MESES, start=1):
            pasta = destino / contrato / f"00_{ano}" / f"{numero:02d} - {mes}"
            if not pasta.is_dir():
                pasta.mkdir(parents=True)
                novas += 1
    return novas


if __name__ == "__main__":
    texto = sys.argv[1] if len(sys.argv) > 1 else str(date.today().year)
    if not (texto.isdigit() and len(texto) == 4):
        sys.exit(f"Ano invalido: {texto!r}. Use quatro digitos, por exemplo 2027.")
    print(f"{criar(int(texto))} pasta(s) criada(s) em {DESTINO} para {texto}.")
