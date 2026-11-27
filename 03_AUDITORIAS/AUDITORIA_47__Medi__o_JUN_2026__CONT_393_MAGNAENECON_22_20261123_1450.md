# Relatório de Auditoria Pré-Envio DNIT — 47ª Medição_JUN_2026__CONT_393_MAGNAENECON_22_09_2026.xlsx
- **Data:** 23/11/2026 14:50:57
- **Status Geral:** **REPROVADA (CORRIGIR ANTES DO ENVIO)**
- **Resumo:** 5 Crítico(s) | 1 Alerta(s) | 4 OK
- **Valor da Medição (PI):** R$ 448,385.95

| Código | Verificação | Status | Detalhes | Ação Recomendada |
| :--- | :--- | :---: | :--- | :--- |
| AUD-01 | Número da Medição (Arquivo × Abas Internas) | **CRITICO** | Nome do arquivo indica 47ª Medição, mas internamente consta: CAPA: 46ª, RESUMO: 46ª, Boletim nº 01: 46ª. | Atualizar o número da medição para '47ª MEDIÇÃO PARCIAL' na CAPA, RESUMO, Boletim nº 01 e abas de Produto. |
| AUD-02 | Período de Referência da Medição | **CRITICO** | Para a 47ª Medição esperava-se competência Jun/2026 (06/2026), mas encontrou: CAPA ('PERÍODO: 01/05/2026 A 31/05/2026'); Boletim nº 01 ('PERÍODO: 01/05/2026 A 31/05/2026'). | Corrigir o período de medição em todas as abas visíveis para Jun/2026. |
| AUD-03 | Erros de Fórmula nas Abas Visíveis | **CRITICO** | Foram encontrados 1 erro(s) de fórmula: RESUMO!L13 (#REF!). | Corrigir referências quebradas (#REF!, #VALUE!, etc.) antes de gerar o PDF para assinatura. |
| AUD-04 | Resíduos de Outros Contratos / Modelos Antigos | **ALERTA** | Encontradas 2 referência(s) a contratos antigos: Boletim nº 01!C4: 'CONTRATADA: MAIA MELO ENGENHARIA LTDA.'; Produto 8A!C23: '517/2018'. | Limpar células com 'MAIA MELO', '203/2019' ou contratos de obra antigos (ex: 517/2018 → 558/2025). |
| AUD-05 | Valor por Extenso × Valor da Medição | **CRITICO** | Boletim calcula R$ 448,385.95, mas o texto por extenso indica R$ 536,656.95: "(Quinhentos e trinta e seis mil, seiscentos e cinquenta e seis reais e noventa e cinco centavos).". | Atualizar o valor por extenso na linha 'VALOR DESTA MEDIÇÃO' do Boletim nº 01. |
| AUD-06 | Conferência do Somatório (Linhas × Total Geral) | **OK** | Somatório das linhas confere exatamente com o TOTAL GERAL (R$ 448,385.95). | - |
| AUD-07 | Continuidade do Acumulado Anterior | **OK** | Transporte do acumulado anterior íntegro (R$ 18,214,638.04). | - |
| AUD-08 | Verificação de Estouro de Saldo Contratual | **OK** | Nenhum produto apresentou estouro (saldo negativo) neste boletim. | - |
| AUD-09 | Integridade Matemática (Anterior + Mês = Acumulado) | **OK** | Todas as linhas respeitam Anterior + Mês = Acumulado. | - |
| AUD-10 | Cruzamento Memórias de Cálculo × Boletim nº 01 | **CRITICO** | Divergência entre abas de Produto e Boletim: Produto 6: Memória=713.72 vs Boletim=451.92; Produto 8A: Memória=10,480.80 vs Boletim=873.40. | Ajustar a memória de cálculo ou o Boletim nº 01 para que os quantitativos sejam idênticos. |