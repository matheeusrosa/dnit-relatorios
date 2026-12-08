# Onde paramos (30/11/2026)

Este arquivo guarda o que foi combinado nas conversas com o Claude, que não passam de um
computador para outro. Para continuar, peça: **"leia o CONTINUAR.md e vamos continuar"**.

## 1. Pasta de medições (ideia em andamento)

**A ideia:** criar uma pasta de medição no servidor, colocar tudo lá, e o Claude ir
organizando aqui em `Medições\`, por contrato, ano e mês.

**Formato pedido:**

```text
Medições\<contrato> <empresa>\00_<ano>\<número do mês> - <MÊS>
Medições\315.2026 GONÇALVES DIAS\00_2026\09 - SETEMBRO
```

**Feito:** os 15 contratos do cadastro, cada um com `00_2026` e os 12 meses. A ponte do
Xingu (011/2021, Construbase) está **fora**: o usuário disse que não vamos trabalhar com ela.

**Situação em 04/12/2026:** o usuário passou a baixar os PDFs **direto na raiz de
`Medições\`**, e o Claude organiza ali mesmo (move para a pasta certa). Foram organizados
83 arquivos dos 15 contratos: 061 (mai), 264 (mai), 267 (mai a ago), 310 (mai), 314 (mai e
jun), 315 (mai a ago), 385 (mai a ago, só MP), 419 (mai e jun), 424 (mai), 437 (abr e mai),
438 (mai), 558 (mai), 665 (mai), 709 (mai a set) e 731 (mai). O que falta está em
`CHECKLIST_MEDICOES.md` (gerar com `py -P elaborador-relatorios/checklist_medicoes.py 2026 4 9`). Confirmado pelo usuário: 437 e 438 são rodovia não pavimentada (05B e 08B). O que cada
arquivo contém e as divergências achadas estão em `elaborador-relatorios\PRODUTOS.md`.

O usuário confirmou (04/12/2026) que o que está no 315 está certo. Ele segue levando
arquivos de medição para `Medições\`; é só rodar o organizador abaixo.

**Para organizar o que chegar** (primeiro só mostra o plano; depois move):

```powershell
py -P elaborador-relatorios/organizar_medicoes.py
py -P elaborador-relatorios/organizar_medicoes.py --aplicar
```

O script descobre o contrato e o mês pelo conteúdo do PDF e deixa de fora, listando, o que
não reconhecer com certeza (foi o caso do relatório fotográfico do 310, que trazia o número
do 437 na página 2; o Claude resolveu à mão).

**Combinado em 02/12/2026:** o usuário vai baixar as medições das empresas e o Claude vai
**ler tudo**: a medição, o RDO e o relatório fotográfico de cada contrato e mês, sempre
organizados por contrato, ano e mês. O que cada um alimenta no Elaborador:

- medição: curva S, chuva (pluviômetro), físico-financeiro e serviços executados;
- RDO: diário de obra e serviços executados;
- relatório fotográfico: fotos dos produtos 05A, 05B, 06 e 07.

Em 04/12/2026: o usuário vai baixar medições, relatórios e o resto e colocar **tudo junto,
solto, em uma única pasta**. O Claude separa por contrato, ano e mês (pelo conteúdo: número
do contrato e mês de referência), **copia** para `Medições\` e, na dúvida, pergunta em vez
de adivinhar. Ainda a definir: subpastas por tipo dentro do mês (hoje ficam todos juntos,
com o nome original).

**Como organizar** (proposto pelo Claude, sem objeção até agora):

- arquivo baixado direto em `Medições\`: o Claude move para a pasta certa (nome original
  mantido); se vier de outra pasta, o Claude copia e o original fica lá;
- o mês da pasta é o mês de referência da medição;
- não mexer em `4 - CONTRATOS SUPERVISIONADOS`;
- `Medições\` fica fora do Git (só no OneDrive).

**Criar as pastas que faltarem** (outro computador ou ano novo, trocando o ano):

```powershell
py -P elaborador-relatorios/criar_pastas_medicoes.py 2026
```

O script só cria o que falta. Contrato novo entra na lista `CONTRATOS` dentro dele.

**Nomes a conferir:** o 061 usa Acionne (a ficha do SIAC traz Anax); o 419 está como 2023
(a pasta antiga diz `419.2022`); o 731 está como 2022 (a pasta antiga diz `731.2023`).

### O que já foi lido e gravado no sistema (04/12/2026)

Anotado de forma fixa, para os documentos que precisam desses dados:

- **`elaborador-relatorios/medicoes_lidas.json`:** o que cada PDF de `Medições\` traz (contrato,
  mês, tipo, nº da medição, período, valor líquido da MP, prazos do RDO) e, por contrato e
  mês, quantos dias de chuva teve o pluviômetro. Refazer com
  `py -P elaborador-relatorios/ler_medicoes.py` quando chegar arquivo novo.
- **Curva S e pluviômetro (RT-02):** importados no sistema (tela "Importar medição"), por mês,
  de abril a setembro/2026, e gravados em `financeiro/AAAA-MM`. Entram sozinhos nas seções
  "Curva S" e "Controle pluviométrico". Mês novo: importar o PDF da medição no mês certo
  (o sistema grava no mês do relatório aberto, não no mês do PDF).
- **Empenhos do SIAC (20/11/2026), fixos no sistema:** `elaborador-relatorios/empenhos_siac.json`
  (15 contratos ativos, linhas e totais conferidos com as telas) é guardado em
  `config/empenhos` e vale para qualquer mês, no lugar dos empenhos da planilha EMP (tabela
  "Situação do empenho contratual" e telas de contratos). Aparece em Áreas comuns, no cartão
  "Empenhos do SIAC (fixos)". **Quando saírem empenhos novos:** o usuário traz o PDF de
  prints do SIAC, o Claude lê e atualiza o `empenhos_siac.json` (conferindo linhas e totais),
  e o botão "Atualizar do arquivo" nesse cartão guarda no sistema. Os contratos encerrados 657, 517, 985 e 984
  (páginas 16 a 19 do PDF `Prints_empenhos_SIAC_contratos_CT393_2026-11-20 (1).pdf`, na raiz)
  não foram transcritos.
- **Valor da medição, físico-financeiro e serviços do RDO** ainda não alimentam o sistema:
  ele pega o valor das planilhas Excel (acompanhamento financeiro e HM), não do PDF.
- **Faltando no 385 e no 558:** valor líquido da MP não foi lido (385 é medição consolidada;
  558 só chegou o resumo de índices).

## 2. O que o Elaborador pede

O relatório em andamento é o de **junho/2026** (47º). Caminhos a partir de
`09 - RELATÓRIO MENSAL - ATM`.

### Todo mês, em "Áreas comuns" (menu "Comum")

| Item | Formato | Onde está | Vem pela sincronização do OneDrive | Usado em |
|---|---|---|---|---|
| Acompanhamento financeiro (medições e empenhos) | Excel | `Relatório RT 01\Planilhas\Acompanhamento Financeiro` | sim | 01, 02 |
| Informações administrativas | Excel | `Relatório RT 01\Planilhas\Informações Administrativas` | sim | 01 |
| Quadro de equipe e equipamentos (abas como `EQUIPE - CT 310`) | Excel | `…\Quadro de Equipes e Equipamentos` | sim | 01 |
| Ficha de avaliação e check lists (geral, drenagem, ambiental) | Excel | `PRODUTO RT 02\Originais and Check List` | sim | 02 |
| Boletim de desempenho (um por contrato) | Excel | `PRODUTO RT 02\Originais\Boletim de Desempenho` | sim | 02 |
| Medição da construtora (curva S, pluviômetro) | PDF com texto | perguntar ao colega | não | 02 |
| Relatórios semanais da U.L. (só se a medição não estiver no SEI) | PDF | perguntar ao colega | não | 05A, 05B |

### Em cada relatório (imagens ou PDF)

| Produto | Contratos | O que enviar |
|---|---|---|
| 01 | 264, 310, 419, 437, 438, 558, 665, 709, 731 | correspondências enviadas e recebidas, declaração de participação, fotos, plano de trabalho |
| 02 | 264, 310, 419, 437, 438, 558, 665, 731 | arquivos do item 1 e licenças ambientais, se houver |
| 05A | 264, 310, 419, 558, 665, 731 | lista de serviços executados, fotos, diário de obra, controle tecnológico e não conformidades, se houver |
| 05B | 437, 438 | o mesmo do 05A |
| 06 | 709 | serviços inspecionados, condições do trecho, fotos (horizontal, vertical, defensas), registro de campo, medição, curva S, check list, físico-financeiro, serviços executados, chuva |
| 07 | 424, 437, 438 | serviços, fotos, diário, não conformidades, diário da supervisora |
| 08A | 264, 310, 419, 558, 665 | planilha de ICM por contrato, percentuais somando 100%, unifilar |
| 08B | 437, 438 | planilha de ICMNP e percentuais |

### Uma vez só

Mapa geral, mapas dos contratos, ARTs, critérios do ICM e lista de pontes. Ficha do SIAC
apenas quando houver contrato novo ou aditivo.

### Faltava em junho/2026

- **01:** correspondências, declaração, fotos; quadro de equipe do 419 e do 665.
- **02:** curva S e chuva de 8 contratos; boletim de 7.
- **05A:** fotos de 6 contratos. **05B:** fotos do 437 e do 438.
- **06:** 12 seções sem imagem.
- **07:** fotos do 437 e do 438.
- **08A:** percentuais de 5 contratos. **08B:** percentuais do 437 e do 438.

O sistema não avisa tudo: diário e controle tecnológico, por exemplo, têm texto padrão.

### Perguntar ao colega que cuidava disso

1. Quem envia cada arquivo e até quando?
2. De onde vêm as medições em PDF, as fotos, os diários e as planilhas de ICM?
3. A pasta de Informações Administrativas é a certa? Os arquivos mais novos nela são de
   junho/2025.

## 3. ARTs

Preenchidas em 14 contratos e na supervisora (15 imagens entram no relatório 01; os
contratos 061, 267, 314, 315, 385 e 424 não estão marcados para ele). A exportação em Word
e PDF não foi testada.

Quando chegar ART nova na pasta `ARTs`, com o Elaborador aberto:

```powershell
py -P elaborador-relatorios/extrair_arts.py --aplicar
```

Pendências:

- **419:** falta a ART de obra; em 02/12/2026 o usuário foi buscar a mais atual. Os dois PDFs
  do 419 hoje em `ARTs` (declaração trabalhista de junho/2026 e o pacote de FGTS, INSS e
  certidão) não são ART. O PDF com esse nome é uma declaração trabalhista. O arquivo
  de mesmo nome em `Relatório RT 01\Planilhas\ART` é ART de cargo e função (não usado).
- **011/2021** (ponte do Xingu): fora do trabalho; ignorar a ART dele.
- **Divergências a conferir:** 061 (ART cita Acionne, ficha cita Anax); 264 (valor da ART
  R$ 100.000,00 acima do preço inicial); 558 (R$ 54.649.000,00 na ART, R$ 54.648.440,27 no
  contrato); 267 (1,96 e 1,98 km); 310 (78,30 e 104,90 km); 437 (observações dizem km 75,90,
  o certo é 750,90); 438 (campo do contrato "Não especificado"); 731 (assinatura 29/12/2022
  na ART e 30/12/2022 na ficha).
- **Prazo:** a previsão de término da ART é anterior à da ficha em 264, 310, 424, 437, 438,
  709, 731, na supervisora e no 011.

## 4. Combinados

- Fiscais da U.L. Altamira: Odir, Paulo (chefe da Unidade Local) e Gabriel. Se a ficha do
  SIAC e a planilha divergirem, vale a ficha.
- Os contratos 657/2024, 517/2018, 985/2017 e 984/2017 foram substituídos: não cobrar fichas.
- A logo do DNIT não volta para a tela sem pedido (nos relatórios ela continua).
- Fotos BR-230: seguir `fotos BR-230\PLANO.md`; não rodar a leitura sem pedido.
- Um computador por vez: feche o Elaborador em um antes de abrir no outro.
- Em 08/12/2026 o usuário mandou enviar o Elaborador ao GitHub (repositório privado). As imagens
  das ARTs em `data_local` mostram CPF e foram junto: não tornar o repositório público.
- No Git vai só o Elaborador. `ARTs`, `Fichas Contratuais`, prints do SIAC, `Medições`, logos e
  fotos ficam só no OneDrive.

## 5. Km dos contratos (lidos das fichas em 04/12/2026)

Saem de `contratos_fichas.json` → `localizacao.segmentos` (km inicial/final da ficha, BR-230/PA).
Quando o objeto cita km específicos, o leitor grava também `pontosEntre` (314, 315) ou
`pontosKm` (267, 385). **Para 314 e 315 o segmento da ficha é só o lote; o que se executa são
pontos localizados dentro dele.**

| Contrato | Km inicial – final (ficha) | Específico |
|---|---|---|
| 264/2023 | 571,2 – 649,5 | |
| 267/2024 | 613,50–613,95; 743,40–743,95; 744,00–744,98 | pontos críticos km 613,50 / 743,40 / 744,00 |
| 310/2023 | 390,7 – 495,6 | |
| 314/2026 | 743,8 – 848,8 | pontos entre km 748,41 e 842,57 |
| 315/2026 | 848,8 – 999,8 | pontos entre km 874,19 e 997,85 |
| 385/2024 | 399,6 – 455,0 | pontos críticos km 399,60 / 403,45 / 447,81 / 455,00 |
| 419/2023 | 495,6 – 570,8 | |
| 424/2024 | 301,1 – 999,6 | 36 OAEs (PROARTE) |
| 437/2021 | 750,9 – 872,9 | |
| 438/2021 | 872,9 – 1006,9 | |
| 558/2025 | 301,1 – 383,4 | |
| 665/2024 | 642,2 – 743,6 | |
| 709/2021 | 308,4 – 1006,9 | sinalização, trecho todo |
| 731/2022 | 0 – 15,22 | travessia urbana de Altamira |
| 061/2026 | 997,6 – 998,1 | ponto localizado |
| 011/2021 | 571,0 – 571,7 | ponte do Xingu (fora do trabalho) |
| 393/2022 (nós) | sem km próprio | a ficha lista os segmentos dos contratos supervisionados (inclui 517/2018, 985/2017 e 984/2017, antigos, sem ficha aqui) |
