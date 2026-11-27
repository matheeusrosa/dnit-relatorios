# Elaborador de Relatórios RT

Plataforma para elaborar os relatórios mensais de supervisão (RT-01, 02, 05A, 05B, 06, 07, 08A e 08B) do Lote Único DNIT/PA – U.L. Altamira, exportando em Word e PDF com a formatação dos relatórios originais (capa, índice, cabeçalho e rodapé).

## Como funciona

- Site estático: `index.html` contém toda a aplicação.
- `tpl/`: modelos Word por produto (em base64), capas, cabeçalho e rodapé usados no PDF.
- `fonts/`: fontes Liberation Serif/Sans (compatíveis com Times New Roman/Arial) usadas no PDF.
- `seed.json`: cadastro inicial (supervisão e contratos) carregado no primeiro acesso.
- `sw.js`: service worker que serve as imagens enviadas, guardadas no navegador.

Os dados e as imagens ficam salvos no navegador de cada usuário (IndexedDB). Use os botões **Baixar backup** e **Restaurar backup** para levar os dados para outro computador.

## Publicação

Sem etapa de build: a Vercel publica a pasta raiz como está.
