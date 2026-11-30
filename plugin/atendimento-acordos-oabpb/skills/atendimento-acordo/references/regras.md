# Regras de negócio do acordo (ditas pelo titular)

Fonte única dos números: `motor/regras.json` (versão 1.4.0, vigência 25/11/2026). Mudar regra = mudar o arquivo + teste + lição, sempre por decisão do titular. Este resumo serve para ler a minuta, não para calcular à mão.

## Regimes

| Situação | Boleto | Cartão |
|---|---|---|
| REFIS (sem quebra) | à vista (boleto único, com PIX): **valor do cartão**, sem juros e multa e com 50% de desconto na correção; 90% de desconto em juros e multa em até 4x e 80% em até 6x, com a correção inteira | 100% de desconto em juros e multa e 50% na correção, em até 18x se a bandeira comportar |
| Parcelas de acordo quebrado (QA) | à vista (boleto único, com PIX): **valor do cartão**; parcelado: valor cheio, em até 6x | em até 12x, sem juros e multa e com 50% de desconto na correção (IPCA) |
| Resíduo depois de bloqueio judicial | tratado como REFIS ou negociação normal | idem |

- A quebra impede o REFIS **só** quanto às parcelas da quebra; o restante da execução segue no REFIS.
- **A correção (IPCA) nunca sai inteira** (titular, 27/11/2026; L-094). **No cartão e no boleto único saem 100% de juros e multa e 50% da correção** (titular, 27/11/2026 11h07; L-095), para incentivar esses meios; nos boletos parcelados a correção fica inteira. O motor recusa `dispensa_correcao`, desconto na correção fora dos 100% e cartão e boleto à vista com descontos diferentes.
- Quando o principal do título de quebra (REN/QA) já embute encargos capitalizados, o cartão e o boleto único usam o **valor original** das anuidades (`principal_original`, lido no SIGA) **mais metade** do IPCA já capitalizado nelas (`correcao_original`, do memorial da CDA ou do SIGA) somado à correção do portal. Sem `correcao_original` o motor trava em `correcao_original_ausente`: colha o dado na fonte; não estime.
- **CDA só em imagem e rateio da correção original** (titular, 30/11/2026): a CDA é lida pelo `ocr_autos.py cda` (OCR local). O valor só alimenta a proposta se cada linha (originário + juros + multa + IPCA = total), o TOTAL e o valor da certidão conferirem, aceita a diferença de arredondamento de até 2 centavos (registrada no cruzamento); fora disso é pendência. Quando o título de quebra cobre só parte das anuidades da CDA (ex.: parcelas 2 a 6 de um acordo), `correcao_original` = IPCA da CDA × `principal_original` ÷ soma dos originários da CDA (rateio proporcional), sempre com a conta no cruzamento e sinalizada como ponto para o Procurador.

## Pedido ao Financeiro
- Todo pedido de boleto ou link de pagamento no 1Doc vai marcado como **Urgente** (titular, 25/11/2026). A proibição de "urgente" vale só para o texto das mensagens em nome do titular, não para a marca de prioridade do 1Doc.

## Honorários e custas
- Honorários de 10% do valor acordado, em cada opção.
- Custas = o valor exato pago pela OAB/PB na distribuição (GRU nos autos). Se já foram ressarcidas em acordo anterior (TXA pago), não se cobram de novo.
- **Boleto único (com PIX) = à vista = valor do cartão, SEMPRE** (titular, 25/11/2026; L-088): sem juros e multa e com 50% de desconto na correção, como no cartão. Só o boleto parcelado leva juros, multa e a correção inteira. Vale na quebra e no REFIS (titular, 25/11/2026 19h14). O motor recusa regras e minutas em que o boleto à vista saia por valor diferente do cartão.
- **Custas e honorários não fazem parte do parcelamento** (titular, 25/11/2026): boleto separado (opção boleto) ou link de cartão separado (opção cartão), com o vencimento da 1ª parcela. As parcelas da minuta são só das anuidades; o "Total para quitar" soma as duas cobranças.

## O que entra
- Só títulos em execução, uma seção por execução, com o número do processo.
- Anuidades fora de execução (ex.: as do ano corrente) saem da proposta.
- Execução extinta sai da proposta.
- Havendo execução, não se discute prescrição: a decisão é do juiz. Se o titular retirar rubricas (ex.: RE 2018 de Bivizawh), a mensagem não fala em prescrição.

## Bloqueio judicial
- O valor bloqueado só existe para o acordo quando o extrato consta dos autos.
- Conversão em renda não é o padrão. O padrão: pago o acordo, requer-se o desbloqueio de valor que venha a ser bloqueado.
- A parte de um bloqueio repassada aos procuradores (honorários) nunca é cobrada de novo.

## Padrão da minuta (`minutaDireta`)
Mensagem **detalhada** e com **formatação própria do WhatsApp** (titular, 25/11/2026): títulos e totais em *negrito* de um asterisco, observações em _itálico_, listas com •; nada de `**`, `##`, links em Markdown ou tabelas — `validarMensagem()` recusa.

1. Saudação e uma linha com o objetivo: encerrar a Execução nº X (anuidades de A a B), valores do dia.
2. **O que está em aberto**: origem e total; discriminação por anuidade quando ajuda; composição (valor original + encargos, ou principal/juros/multa/correção).
3. **Opção 1 — Cartão de crédito (a mais vantajosa)**: "Total para quitar"; linha das anuidades com as parcelas exatas; linha dos honorários (e custas) em link de cartão separado com o vencimento da 1ª parcela; economia em relação ao boleto; pedido de extinção da execução e de interrupção dos bloqueios. O motor recusa a minuta se o cartão não for o mais barato.
4. **Opção 2 — Boleto**: "Total para quitar" de cada forma, primeiro o à vista (boleto único com PIX, no mesmo valor do cartão, honorários e custas com o mesmo vencimento) e depois o parcelado; linha das anuidades e linha dos honorários (e custas) em boleto separado com o vencimento da 1ª parcela; à vista leva à extinção; parcelado leva à suspensão até a última parcela.
5. **Observações** (custas já ressarcidas; bloqueio em curso com pedido de desbloqueio após o pagamento).
6. Fecho: responda "cartão" ou "boleto".

Objetivo do texto: objetivo e assertivo, induzindo o cartão com extinção do processo.

**Dívidas não executadas — só para a Tesouraria (titular, 30/11/2026):** TESOURARIA (decisão do titular, 30/11/2026): quando o solicitante do pedido for da Tesouraria (lista: operadora.tesouraria@example.com) e o escopo trouxer nao_executadas, a proposta TAMBÉM traz as dívidas não executadas, num bloco administrativo separado, depois das execuções (ou sozinho, se não houver execução: aí o estado é PRONTO, não SEM_PROPOSTA). Monte em caso.json o objeto administrativo = { data, titulos: [...] } com os títulos em aberto do Cadastro que não estão em execução (em_execucao: false; mesmo formato de título do motor) e rode node G:\Meu Drive\PROFISSIONAL\OAB-PROCURADOR\SOLUCOES-AUTOMACOES\ATENDIMENTOS-WHATSAPP\motor-acordos\scripts\proposta-administrativa.mjs <caso.json>: mesmos descontos do motor, sem honorários nem custas (não há processo). Cole o texto que ele devolve na minuta, depois dos blocos das execuções; as pendências dele (indício de prescrição, autorização) vão a decisoes_procurador e não ao texto. O bloco administrativo não entra em opcoes.json: o acordo administrativo é montado pela Tesouraria no Gerador. Para os demais solicitantes, nada muda: as não executadas ficam só no quadro informativo.

**Petição depois do acordo (regra do titular, 30/11/2026):** REGRA DO TITULAR (30/11/2026) PARA PETIÇÃO PÓS-ACORDO: (a) acordo pago em CARTÃO DE CRÉDITO, em qualquer número de parcelas, → petição de EXTINÇÃO da execução por satisfação da obrigação (art. 924, II, c/c art. 925 do CPC), nunca suspensão: o parcelamento é com a operadora do cartão e a OAB/PB recebe o crédito; (b) nos demais casos, basta a operadora (ou a estagiária) informar no pedido que foi pago e o que foi pago (boleto único pago → extinção; parcela(s) de boletos pagas → suspensão até a última, art. 922 do CPC; todas pagas → extinção). Não exija comprovante nos autos, baixa no Cadastro, no Protheus ou no Gerador, nem a 'comprovação' da cláusula 3 do termo: a informação da operadora é o fato que sustenta a petição e vai citada na peça como pagamento informado pela Tesouraria/Assessoria. O próprio pedido de petição para acordo no cartão vale como informação de que o cartão foi cobrado. Sem informação do que foi pago (acordo em boleto, observação vazia), não minute: diga no resumo, em linguagem simples, que a operadora deve informar na observação o que foi pago e abrir o pedido de novo. A equipe às vezes retira o bloco Observações (L-056): o que for indispensável deve constar da própria opção.

## Conciliação e localização (regras 1.4.0, vigentes desde 25/11/2026)
- Toda execução do advogado é localizada (varredura em ao menos duas fontes) e lida no PJe; a que não for analisada trava a minuta.
- Acordo anterior quebrado exige `pagamentos_autos`: título com comprovante nos autos sai da proposta e vai ao Financeiro; título que só a petição da OAB/PB dá como pago é decisão do titular; pagamento sem título trava.
- Saldo pedido nos autos que difira do apurado em mais de 3% gera aviso: o titular decide corrigir o saldo e o limite das ordens de bloqueio.
- Execução extinta por homologação de acordo em curso não entra na proposta e não gera pedido de baixa; o relatório informa as parcelas restantes.

## Execução só de custas e honorários
Parcelamento administrativo feito depois do ajuizamento não quita custas e honorários: a execução segue por eles (L-083). A resposta separa as execuções, mostra o total para quitar com custas e honorários discriminados, em parcela única por boleto ou link de cartão separado, e pede ao Financeiro a emissão do TXA (L-084).

## Meio de pagamento na conversa
- Antes de pedir esclarecimento, leia o contexto. Advogado que perguntou por PIX e depois disse "à vista" quer o **boleto único (com PIX)** (o boleto da OAB/PB traz PIX). Não pergunte "cartão ou boleto" nesse caso (L-087, 25/11/2026).
- "À vista" dito pela equipe pode ser cartão (L-053): aí, sim, confirme.
