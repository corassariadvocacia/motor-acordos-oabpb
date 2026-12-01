# Navegação das fontes pela ponte edge-hub da Procuradoria (edge-hub-desk-jur04 ou ponte-oab)

Leitura livre; ato só com autorização expressa do titular e `confirmar=true` (trava 1 da skill).

Ferramentas: `hub_navegar` (com `nova_aba=true` a aba fica visível), `hub_abas`, `hub_js` (leitura do DOM; chamadas curtas, laço longo estoura o tempo do dispositivo), `hub_clicar`, `hub_preencher` (digitação real; use quando atribuir valor por JS não dispara a busca), `hub_teclar`, `hub_esperar`, `hub_print`, `hub_ler`, `hub_fechar_aba`, `hub_login`. PJe: `hub_pje_processo` (movimentos), `hub_pje_autos_listar`, `hub_pje_autos_baixar` (MNI, sem dar ciência).

## WhatsApp Web
- O chat pode ter id `@lid`: localize pelo `formattedTitle` e pelo `pushname` do contato.
- Para ler: `WAWebCmd.Cmd.openChatBottom({chat})` e depois as mensagens do chat.
- Sessão: receita `whatsapp` (modo `qr`). URL em `/login/` ou `LOGIN_NECESSARIO` = o titular lê o QR na janela do Edge daquele PC com o WhatsApp do Jurídico. Desde 27/11/2026 a ponte espera até 60 s a página definir "logado" ou "QR" antes de responder (`sessao.esperar_s`); antes, `LOGIN_NECESSARIO` logo depois de subir ou recarregar era falso. Se ainda vier, espere o carregamento (`hub_esperar` com `require('WAWebCollections').Chat.getModelsArray().length>0`) e consulte de novo antes de pedir QR.
- Varredura sem marcar como lido: leia `require('WAWebCollections').Chat` (título, `unreadCount`, últimas mensagens de `c.msgs`) por `hub_js`, sem abrir chat. O cache pode ter só a última mensagem de conversas antigas.
- Leitura: não digitar nem colar no rodapé (`#main footer div[contenteditable="true"]`). Ao terminar a leitura, confira que o campo está vazio e que a contagem de mensagens não mudou.
- Envio (só autorizado): texto idêntico ao aprovado, ato com `confirmar=true`; confira a nova mensagem no chat e o ack (2 = entregue) e informe o horário ao titular.

## Cadastro da Advocacia
- Campo `#pesquisaNome` + botão "Pesquisar"; aguarde "Inscrição: N" na tela.
- Registre a situação da inscrição e os telefones.

## SIGA — Financeiro
- Menu `#formMenu\:menu2` → "Lançamentos de Advogados" (`paginas/lancamento/listAdvogado.jsf`).
- Filtro `#tableAdvogados\:globalFilter`: `hub_preencher` + Enter real (`hub_teclar`); `advTable.filter()` por JS não filtra. Se o filtro travar, abra nova aba.
- Login: `hub_login siga-oabpb` (Cofre). A receita recarrega a tela de login antes de digitar (`recarregar_antes`), abre/traz a aba à frente (`janela_propria`), gera o token do reCAPTCHA v3 pela função do próprio site (`recarregarToken()`) e espera o campo `g-recaptcha-response` antes de clicar em Login.
- reCAPTCHA do SIGA (27/11/2026): é **invisível** (`size=invisible`); o selo mostra "domínio inválido" (configuração do site — avisar a TI). Não é desafio: a ponte só devolve `CAPTCHA` se o desafio (bframe) aparecer na tela; aí é gate do titular.
- **Aba oculta derruba o login**: recusas sem mensagem da página aconteceram com a aba em segundo plano (restaurada pelo Edge); com a aba à frente, entrou de primeira. Senha certa + aba oculta = `FALHA_LOGIN`.
- Trava de login (`LOGIN_TRAVADO`, 2 recusas → 60 min): **não repita o login**. A vigia não gasta mais a 2ª tentativa (com recusa registrada, só registra `ADIADO_FALHA_ANTERIOR`). Para destravar antes dos 60 min: corrija a causa (aba à frente, página recarregada) e use `hub_rearmar_login(receita, confirmar=true)` **só com autorização expressa do titular naquele momento**; depois, UMA tentativa. Sem autorização, espere a trava vencer.
- "Exibir" (`#tableAdvogados\:0\:j_idt57`) → aba "Anuidades": colunas Valor (original) e Valor Total; títulos QA (quebra) e RE.
- O SIGA não registra pagamentos desde setembro/2026.

## Protheus WebApp
- Endereço no DESK-JUR04: `https://ordemdos184887.protheus.cloudtotvs.com.br/webapp/` (receita `protheus-oabpb`, modo `senha`, credencial no Cofre desde 26/11/2026). Tela "TOTVS Webapp - Parâmetros Iniciais" = `hub_login protheus-oabpb`; só se ele falhar, login do titular na janela do Edge.
- Estabilidade (27/11/2026): o Edge da ponte roda sem Guias suspensas, sem economia de memória e sem congelamento de abas (preferências do perfil isolado e flags `--disable-background-timer-throttling`, `--disable-renderer-backgrounding`, `--disable-backgrounding-occluded-windows`), e a receita abre o Protheus em **janela própria** (`janela_propria`); aba já existente (ex.: restaurada) é trazida à frente. Login pelo Cofre (`hub_login protheus-oabpb`), sem gate do titular: "Parâmetros Iniciais" é confirmado por **clique de mouse no OK** (`wa-button[caption="Ok"]`), porque o Enter era ignorado em página sem foco. "Falha na comunicação" ou "entrou em hibernação" na tela agora dão `LOGIN_NECESSARIO` no `hub_sessao` (antes davam `SESSAO_OK` falso): chame `hub_login`. Se ainda assim cair, feche a aba e abra nova com `?P=SIGAMDI&E=PRODUCAO`.
- Em aba oculta, `setTimeout` dentro do `hub_js` pode não voltar (Runtime.evaluate sem resposta); prefira `hub_clicar`/`hub_esperar` ou trabalhe com a aba visível.
- Menus por `WA-MENU-ITEM` com `.click()`:
  - Atualizações → "Contas a Receber (12)" → "• Funções Contas a Receber" (FCR).
  - Consultas → "Contas a Receber (3)" → "• Posição de Cliente".
- FCR: grade `#COMP4513`; botão de índice `#COMP4522`; rádio `#COMP4548`, contêiner "1" = Cliente+Loja; busca `#COMP4523` com `hub_preencher` de "<cliente 6><loja 2><prefixo><número>" (ex.: `11963501REN0004`) e lupa `#COMP4524` (o primeiro clique às vezes erra; clique de novo).
- Colunas úteis: Juro Portal, Multa Portal, Vr.CM Portal, Motivo Baixa, Histórico (`BLOQUEIO JUDICIAL`).
- Posição de Cliente: índice "N.inscrição" (contêiner 13 do rádio `#COMP4548`, pelo `shadowRoot`), busca `#COMP4523` + lupa `#COMP4524` (clicar duas vezes), Consultar `#COMP4576`, OK dos parâmetros (botão `wa-button` de legenda "OK"), botões "Tit Aberto" e "Tit Baixados" (ids pela legenda). As grades ficam no `shadowRoot` de `wa-tgetdados`/`wa-tgrid`: leia as linhas por `hub_js` (`el.shadowRoot.querySelectorAll('tr')`), não por `hub_ler`.
- Funções Contas a Receber: o item do menu abre um painel; clique em "Navegar" (`[caption*=Navegar]`) para a grade `#COMP4513`. Colunas úteis além das acima: DT Baixa, Vlr.Liq Baix, Saldo, Histórico, St Div Ativa.
- Títulos de acordos anteriores a setembro/2026 vieram do SIGA: podem aparecer em aberto mesmo pagos, e baixas com Vlr.Liq Baix 0,00 são migradas. Confira com os autos (conciliação).

## PJe (TRF5)
- **Sempre pelo PJe autenticado** (titular, 27/11/2026 11h20): no pré-voo, `hub_login` com a receita `pje-trf5-1g` (Cofre + TOTP) até `SESSAO_OK`, antes de qualquer consulta. Não usar a Consulta Pública.
- TOTP: o SSO do PDPJ às vezes aceita o código depois de 20 s; a ponte espera 45 s e conta a saída do SSO como aceite. `AGUARDANDO_TITULAR` com o código já preenchido: chame `hub_sessao` antes de incomodar o titular (em geral já entrou).
- Localizar execuções: Processo → Pesquisar → Processo (`/pje/Processo/ConsultaProcesso/listView.seam`). Pesquise pelo nome da parte (`#fPP\:j_id168\:nomeParte`) e pelo número (`#fPP\:numeroProcesso\:*`), com o botão `#fPP\:searchProcessos`, e leia as linhas da tabela. O perfil da OAB/PB só enxerga os processos em que ela é parte; o que a certidão de ocorrências apontar fora disso vai ao relatório como "sem acesso pelo perfil da OAB/PB".
- Leitura dos autos: o MNI (`hub_pje_processo`, `hub_pje_autos_listar`, `hub_pje_autos_baixar`) segue como via de download, porque não dá ciência. Quando o MNI recusar ou não achar o processo, confirme na sessão autenticada antes de concluir.
- Em todo caso: movimentos do dia e leitura dos autos (sentença, CDA, decisões sobre bloqueio, protocolos e respostas SISBAJUD, extratos, GRU de custas).
- Páginas sem camada de texto: OCR automático no `hub_pje_autos_texto` (ponte 1.1.0, padrão desde 30/11/2026; Tesseract só nessas páginas, segunda leitura dos números, divergentes conferidos na imagem). Reserva: `ocr_autos.py ocr <pasta>` no PC. Autos volumosos (> 20 páginas ou 40 mil caracteres): a leitura do texto vai ao DeepSeek (`deepseek-flash`).
- Bloqueio: registre período, protocolo, resposta e extrato. Sem extrato, não há valor bloqueado para o acordo.

## Drive (localização de execuções)
- Conector Google Drive: `search_files` com `fullText contains '<NOME DO ADVOGADO>'` acha as pastas da equipe e os PDFs de CDA e boletos; o trecho da CDA traz o número do processo, a vara e o valor da causa. Toda execução achada vai para `cruzamento.execucoes_localizadas`.

## OCR pelo DeepSeek
- Rasterize só as páginas sem camada de texto (PyMuPDF, 130 dpi) e grave as imagens em `C:\dev\tmp\<caso>`: o deepseek-dev recusa imagens fora das suas raízes (`IMAGEM_FORA_DA_RAIZ` em `.unlazy-work`).
- Comprovante de acordo antigo: pergunte em `high` se cada página é comprovante de pagamento (recibo, autenticação, carimbo da Tesouraria) ou só boleto, e confira o nosso número com o Protheus.

## 1Doc
- Sessão: receita `1doc-oabpb` por `hub_login`.
- Busca por nome ou inscrição (L-097): lupa do topo → "Busca geral avançada"; `hub_preencher` em `input[name=busca]`, clique em "Todos os meus setores" e em "Buscar"; leia com `hub_print`/`hub_ler`. URL com `busca=` e `fetch` do `b.php` não trazem resultado.
- Para localizar execução por depósito: memorandos de identificação de depósitos da contabilidade (L-039). Leitura; despacho ou resposta só com autorização.
- **Pedido de boleto ou link de pagamento ao Financeiro** (só com autorização do titular para o caso): Novo → Memorando (`?pg=doc/doc&itd=1&gr=1&dn=memorando`); assunto "Emissão de boleto/link … – <NOME> – OAB/PB nº <N>"; setor `#id_setor` = 22 (OABPB-FIN - Financeiro) por `$('#id_setor').val('22').trigger('change')`; CC: clicar "+ CC", digitar "TES-ATEND" em `#s2id_autogen1` e clicar o resultado (OABPB-TES-ATEND, valor 160 em `#id_cc_setores`); corpo por `tinymce.get('conteudo').setContent(corpo + assinatura)`, mantendo o bloco `emissao_assinatura`. **Marcar `#prioridade` (Urgente) em todo pedido de boleto ou link** (ordem do titular de 25/11/2026, 15h43). Enviar: `#enviar_documento` e depois `#sim` no modal "Confirma?", ambos com `confirmar=true`; conferir o número do memorando na página que abre e a marca "Urgente".
- Modelo de corpo: Memorando 5.866/2026 (emissão de boletos para formalização de acordo) e 5.894/2026 (custas e honorários em parcela única).

## Vigia das sessões (27/11/2026)
- `hub_vigia` ligado para `siga-oabpb`, `portal-advocacia`, `1doc-oabpb`, `pje-trf5-1g` e `protheus-oabpb`: toque a cada 10 min (1Doc 15) e relogin pelo Cofre quando a sessão cai, respeitando o disjuntor. No pré-voo, `hub_sessao` continua obrigatório.

## SIGA — disponibilidade (histórico)
- De 24 a 27/11/2026 o servidor não respondeu (`ERR_CONNECTION_TIMED_OUT`) nas pontes, também na rede interna da OAB/PB. **Voltou em 27/11/2026** (noite); login pelo Cofre confirmado na ponte-oab (então edge-hub-oabpb). `SITE_INDISPONIVEL` de novo = servidor, não credencial: não repita o login.

## Ponte — manutenção (27/11/2026)
- Correção no código da ponte só vale depois de recarregar o servidor MCP. Sem reiniciar o app: encerrar só o processo final `Python312 ... -m edge_hub.mcp_server` da árvore `wrap.py <instância>` (sem `/T`); o Claude Desktop sobe outro e o Edge da ponte continua aberto. `taskkill /T` derruba o Edge junto.
- Ferramenta nova (`hub_rearmar_login`) só aparece na lista de ferramentas da conversa seguinte à recarga.

## Gerador de Acordos
- `script.google.com` (conta `corassariadvogados@gmail.com`, administrador) por `hub_navegar`; conteúdo em iframe isolado: leia os dados pela planilha "Acordos OAB/PB - Base" no Drive.
