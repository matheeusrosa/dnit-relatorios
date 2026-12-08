# O que é cada produto e como as pastas se organizam

Levantado em 29/11/2026 abrindo as pastas em
`OneDrive\COORDENAÇÃO ALTAMIRA\2 - ENGENHARIA\09 - RELATÓRIO MENSAL - ATM`
e um relatório recente de cada produto. A lista oficial, com unidade e periodicidade,
está em `catalogo_produtos.json`.

## Padrão das pastas

- Mensais: `00_2022` … `00_2026` com o Word de cada medição, mais pastas de insumos
  (`Planilhas`, `Fotos`, `Arquivos`, `RDO`…).
- `RELÁTORIOS PRONTOS PARA ENTREGA\Nª MP - MÊS.AA`: pacote fechado de cada medição,
  uma subpasta por produto.
- `Arquivos para todos produtos`: mapas dos contratos, medições e RDO de uso comum.
- `00_SUPRA`: medições, cronograma, precipitação, anexos e controle tecnológico dos
  contratos de pontos críticos (267, 385, 657…).

## Produtos já no Elaborador

| Código | Pasta | Insumos principais observados na pasta |
|---|---|---|
| 01 Coordenação-Geral | `Relatório RT 01` | planilhas (acompanhamento financeiro, ART, ficha contratual, informações administrativas, equipes), cartas, DIP, fotos |
| 02 Acompanhamento Técnico | `PRODUTO RT 02` | ficha de avaliação técnica, check lists (geral, drenagem, ambiental), boletim de desempenho, quadro comparativo, pluviometria e curva S |
| 05A / 05B Conservação | `PRODUTO 5A`, `PRODUTO 5B` | ensaios / controle tecnológico, não conformidades, relatório fotográfico, RDO |
| 06 Sinalização | `PRODUTO 6` | informações da construtora, modelo, planilhas |
| 07 Reabilitação de OAE | `PRODUTO 7` | fotos das pontes por km, RDO do contrato |
| 08A ICM / 08B ICMNP | `PRODUTO 8A`, `PRODUTO 8B` | planilhas e gráficos do ICM |

## Produtos pendentes de automação que já têm exemplo

Todos usam a mesma abertura: capa, dados do contrato, apresentação, mapa de situação e
de localização e, no fim, termo de encerramento.

| Código | O que o relatório entrega (pelo sumário lido) |
|---|---|
| 09 | Levantamento de OAE para o PROARTE: pranchas em PDF com planta, vistas, fotos numeradas e data de inspeção. |
| 13 | Levantamento topográfico e aerofotogrametria com VANT: metodologia, marcos, traçado, pontos de controle, fotos georreferenciadas. |
| 14A | Inspeção de ponte: um relatório por ponte, com metodologia e levantamento. |
| 14C | Supervisão de obra de contenção: acompanhamento por ponto (sinalização, bueiro, enrocamento, aterro) e memórias de cálculo. |
| 14D | Supervisão de obra geotécnica: por ponto crítico, topografia, escavação, enrocamento, aterro e memórias de cálculo. |
| 14E | Supervisão de pontos críticos/localizados: dados da supervisora e da construtora, curva S, equipes, equipamentos, mapas, serviços executados e cronograma. |
| 15C | Projeto de contenção de erosões: geometria, erosões, projeto, especificações e quantidades. O arquivo da pasta tem "15D" no título, conferir. |
| 17B | Levantamento topográfico de segmento: metodologia, marcos, traçado, planta e perfil. |
| 17C | O mesmo roteiro do 17B, aplicado a um ponto crítico. |
| 17D | Estudo geológico-geotécnico (o exemplo lido é curto: capa e recomendações). |
| 18A | Coleta de amostras e ensaios de jazidas (exemplo de dez/2022). |

Sem pasta própria: 12, 14B, 15A, 15B, 15D a 15J, 16, 17A, 17E e 18B a 18K.

## Contratos

- `extrair_fichas.py` lê os PDFs de `..\Fichas Contratuais` e grava tudo em
  `contratos_fichas.json` (valores, datas, prazos, licitação, responsáveis, objeto,
  CNPJ, supervisoras e segmentos). Rodar de novo quando chegar ficha nova:
  `py -P elaborador-relatorios/extrair_fichas.py`
- `extrair_arts.py` lê os PDFs de `..\ARTs`, grava `arts_contratos.json` e, com
  `--aplicar` (servidor aberto), preenche o quadro "ART de obra" de cada contrato, os
  itens "Responsável Técnico" e "ART de Obra" e as imagens nas Áreas comuns. Rodar
  quando chegar ART nova e recarregar a página:
  `py -P elaborador-relatorios/extrair_arts.py --aplicar`
- Nossa supervisora: Consórcio Magna/Enecon, contrato 02 00393/2022.
- O km do cadastro segue o SNV atual. Fichas de contratos antigos trazem km de uma
  versão anterior do SNV (cerca de 7 km de diferença); por isso o km não é sobrescrito.
- SNV mais atual (202610A), com planilha e shapefile, no OneDrive:
  `2 - ENGENHARIA\07 - Arquivos\03 - SNV\2026 - 10\02_Dados`.

## Tipo do contrato → produtos e documentos

Conferido em 04/12/2026 nas fichas (`classificacao.tipoIntervencao` e `programa`) e nos
produtos que cada contrato tem hoje no Elaborador. "MP" é a medição parcial, "RDO" o diário
de obra e "RF" o relatório fotográfico, os três enviados pela empresa todo mês.

| Tipo na ficha (intervenção · programa) | Contratos | Produtos | Observação |
|---|---|---|---|
| Conservação de rod. pav. pista simples · PATO | 264, 310, 419, 558, 665 | 01, 02, 05A, 08A | |
| Conservação de rod. pav. pista simples · PATO | 731 | 01, 02, 05A | perímetro urbano (km 0 a 15,22), sem 08A |
| Conservação de rod. pav. pista simples · PATO | 437, 438 | 01, 02, 05B, 07, 08B | **não pavimentada** (confirmado pelo usuário; a ficha diz "pavimentada" por engano) |
| Sinalização rodoviária (manutenção) · Sinalização | 709 | 01, 06 | |
| Manutenção de pontes, viadutos e passarelas · PROARTE | 424 | 07 | |
| Eliminação de pontos críticos | 267, 385 | nenhum ainda | provável 14E (pendente de automação) |
| Correção de segmentos · Pontos localizados | 061 | nenhum ainda | provável 14E |
| Obra de emergência | 314, 315 | nenhum ainda | provável 14E (cobre "emergência") |

Todos os contratos com produto 01 entram na Coordenação-Geral; os de PATO entram também no
02 (acompanhamento técnico e curva S).

### O que tem dentro de cada arquivo da empresa

Todos os PDFs recebidos até agora têm texto (não precisam de OCR).

- **MP** (18 a 53 páginas): capa com o número da medição e o período líquido; planilha de
  serviços com quantidade, preço e valor; resumo; físico-financeiro (acumulado anterior,
  líquido atual, acumulado e saldo); indicadores de desempenho; **pluviometria/clima**;
  cronograma físico-financeiro. É daqui que saem a curva S, a chuva e o valor medido.
- **RDO** (cerca de 31 páginas, uma por dia): mão de obra, equipamentos, serviços e
  segmento, condições do tempo e comentários da construtora e da supervisora. Alimenta o
  "diário de obra" e os "serviços executados".
- **RF** (4 a 9 páginas): fotos de antes, durante e depois, com km, coordenadas e o nome do
  serviço. Alimenta as fotos dos produtos 05A, 05B, 06 e 07.

### Divergências achadas ao ler os arquivos

1. **437 e 438:** a ficha diz conservação de rodovia **pavimentada**, mas são de rodovia
   **não pavimentada** (confirmado em 04/12/2026), como o Elaborador já usa (05B e 08B).
2. **011 (ponte do Xingu, Construbase/Cidade):** **fora do trabalho**, por decisão do usuário
   em 04/12/2026 (a ficha também marca que não somos a supervisora). Os dois arquivos que
   haviam chegado e a pasta foram para a Lixeira. Não criar pasta nem cadastrar esse contrato.
3. **061:** a MP chama de "solução dos pontos críticos" e a ficha, de "recuperação de pontos
   localizados". O RDO traz prazo atual de 268 dias e término em 05/11/2026; a ficha, 180
   dias e término dos serviços em 08/08/2026. O usuário vai verificar; os arquivos de maio
   são os mais recentes que ele baixou.
4. **264:** o RDO de maio ainda mostra prazo de 1095 dias e término em 08/05/2026, mas a
   ficha já soma mais 730 dias (término dos serviços em 07/05/2028).
5. **267:** o RDO sai com o título "Pontos Localizados" (modelo copiado de outro contrato) e
   o prazo atual passa de 730 dias (maio) para 910 (junho).
6. **310:** o relatório fotográfico de maio trazia o contrato 437 na página 2 e "37ª MP"
   (a medição é a 36ª). A retificação (REV 1) corrigiu o contrato, mas manteve "37ª MP".
   Usar a REV 1. O usuário confirmou que foi erro da construtora.
7. **314:** o arquivo `01__MP___MAIO_2026___314___REV__1_.pdf` chama-se "MP", mas o conteúdo
   é o **RDO** de maio (8 páginas, de 25 a 31/05). O contrato começou em 25/05/2026, por isso
   a 1ª medição cobre só 7 dias.
8. **315:** o relatório fotográfico de maio (`Anexo_01__RELATORIO_FOTOGRAFICO___315.pdf`)
   escreve "00315" na capa e "25.00558/2025" na página 2 (número do 558 copiado de outro
   documento). Pelo nome, pela capa e pela empresa (Gonçalves & Dias), é do 315. O organizador
   o colocou no 558 por engano (o usuário confirmou em 04/12/2026 que o arquivo é do 315 e que
   o número do 558 dentro dele é erro de documento); foi corrigido e o script agora deixa de fora, para decisão
   humana, todo arquivo em que o nome e o conteúdo apontem contratos diferentes.
9. **558:** não chegou a medição da empresa. Só há o `rel_resumo_medicoes_85.pdf` (resumo da
   8ª medição provisória, 3 páginas, processado em 19/06/2026), o RDO e o relatório
   fotográfico de maio. No RDO, "Prazo contratual" aparece como 46397 dias (data gravada como
   número na planilha da empresa).
10. **385:** só chegam as medições (18 páginas, 23ª a 26ª, maio a agosto); não vieram RDO nem
    relatório fotográfico.
11. **315 (julho):** o RDO veio duas vezes, idêntico (`... ASS.pdf` e `... ASS (1).pdf`);
    nenhum foi apagado.
12. **419:** a medição vem como "BM" (`34A___BM___MAIO.pdf`), igual a uma MP.
13. **437:** chegou também abril (56ª medição), além de maio (57ª). O 709 chegou de maio a
    setembro (54ª a 58ª). Os nomes de arquivo do 709 de julho e agosto não trazem o contrato.
