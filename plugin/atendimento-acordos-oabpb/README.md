# atendimento-acordos-oabpb

Plugin do Jurídico da OAB/PB para o atendimento de acordos de anuidades em execução pelo WhatsApp.

O que faz:
- acompanha a conversa e as respostas do advogado;
- cruza obrigatoriamente Cadastro da Advocacia (situação), Protheus (títulos e pagamentos), Gerador de Acordos (acordos já formalizados) e os autos do PJe (situação da execução, bloqueios, sentença); o SIGA (composição histórica) só entra por gatilho (quebra ou dúvida de composição), desde 28/11/2026;
- localiza todas as execuções do advogado e concilia o acordo anterior com os autos (comprovantes, petições de saldo) antes de calcular;
- gera a minuta da proposta no padrão direto (cartão como opção mais vantajosa, com extinção do processo; boleto como segunda opção), com o número de cada processo e a composição da dívida; custas e honorários vão em boleto ou link de cartão separado, fora do parcelamento;
- confere se o texto já enviado pela equipe é a versão vigente;
- registra as lições de cada caso.

Leitura livre; envio, boleto, protocolo ou alteração só com autorização expressa do titular, ato a ato (`confirmar=true`). As fontes são acessadas pela ponte edge-hub da Procuradoria: `edge-hub-desk-jur04` (PC DESK-JUR04) ou `ponte-oab` (PC ThiagoCorassari), nunca a ponte geral. A skill abre com um pré-voo que confere a sessão de cada sistema.

Conteúdo: a skill `atendimento-acordo` (roteiro, regras, navegação e formato do caso) e o `motor/` (versão 1.10.1, regras 1.6.0, 57 testes). Repositório canônico no Google Drive em `OAB-PROCURADOR\SOLUCOES-AUTOMACOES\ATENDIMENTOS-WHATSAPP\motor-acordos`.

Requisitos: Node 18 ou superior; ponte edge-hub-desk-jur04 ou ponte-oab; para autos volumosos, DeepSeek (`deepseek-flash`) e Jev pelos conectores da ponte.
