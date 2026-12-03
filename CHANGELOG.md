# Motor de atendimento de acordos de anuidades via WhatsApp — Jurídico da OAB/PB

## plugin 1.15.3 (motor 1.16.0) — 03/12/2026: quebra com encargos no principal (P-20261202-008)
- Pedido do titular: "Avalie se a proposta pode ser menor que a dívida sem juros, multa e correção". Resposta: não fica. O acordo de R$ 202,18 = valor original das anuidades (R$ 170,83, por rateio da CDA) + 50% da correção (R$ 36,64 da CDA + R$ 26,05 de hoje). Fica abaixo só do valor nominal da parcela (R$ 260,86), que já trazia juros e multa do parcelamento de 2023.
- Decisões do titular (questionário, 03/12/2026):
  - manter a regra atual (piso = valor original das anuidades);
  - aplicar as quatro correções abaixo;
  - no caso concreto, corrigir a planilha e redigir a nota de baixa ao Financeiro, sem enviar.
- Motor:
  - `totalComDesconto` ganhou trava explícita do piso: nenhum total abaixo do valor original das anuidades (ou do principal, sem reagrupamento).
  - Alerta novo `baixa_com_desconto` (títulos, opção, desconto), para a baixa no Protheus com desconto e a petição pela extinção por cumprimento do acordo, não pelo saldo pedido nos autos.
- Minuta:
  - Título de quebra com encargos no principal mostra "R$ X de valor original das anuidades + R$ Y de juros, multa e correção (inclusive os já somados na parcela do acordo anterior)". Antes dizia "R$ 260,86 de anuidades", o que fazia o acordo parecer desconto no principal.
  - A Opção 2 ganhou subtítulos ("À vista (boleto único ou PIX):" e "Parcelado em até Nx:").
- opcoes.mjs:
  - Custas já ressarcidas não entram mais em `custas`/`total_com_taxas`. Antes, o aceite do P-008 saiu com R$ 254,58 contra R$ 222,40 da minuta; o termo ACO-00206 já estava certo.
  - O ano do acordo/parcelamento e as datas de vencimento não viram exercício.
  - Cada opção traz `baixa_com_desconto`.
- Testes:
  - `test/quebra-rateio.test.mjs` (6 testes, fixture pseudonimizada do P-008). TESTES-OK pass=76.
  - Referências C-90007 L095 atualizadas só com os subtítulos.
  - `verificar ouro` e `verificar ditcoz` já falhavam antes desta versão (conferido com a cópia anterior); seguem pendentes.
- central-analise: passo F leva o alerta `baixa_com_desconto` a decisoes_procurador.

## plugin 1.15.2 (motor 1.15.0), ponte jfpb_legado 1.0.0 e pr?-leitura 1.2.0 ? 02/12/2026: ponte para o PJe legado da JFPB
- Pedido do titular: "crie uma ponte/acesso/api para a consulta p?blica https://pje.jfpb.jus.br/pje/ConsultaPublica/listView.seam", tudo pela ponte-oab.
- A consulta p?blica (pje.jfpb.jus.br/pjeconsulta) exige CAPTCHA a cada pesquisa, n?o tem login e n?o pesquisa por CPF. O CAPTCHA ? sempre digitado pelo titular; nada o resolve ou contorna.
- Desenho: uma pesquisa pelo CNPJ da OAB/PB (5.614 processos em 02/12/2026), com o CAPTCHA digitado pelo titular uma vez; a ponte l? as 375 p?ginas pelo controle deslizante da pr?pria tela (sem novo CAPTCHA), com checkpoint, e grava o ?ndice permanente `RELATORIO-EXECUCOES-ANUIDADES\JFPB-LEGADO-OAB.json`. Cada pedido consulta o ?ndice sem CAPTCHA.
- `pje.jfpb.jus.br` entrou no escopo da ponte-oab (`registrar_instancia_oabpb.py` + `registrar_cli.py`); `edge_hub/jfpb_legado.py` (preparar / colher); ferramentas `hub_jfpb_legado_preparar` e `hub_jfpb_legado_colher` (valem depois de reiniciar o Claude Desktop); `jfpb_legado.py` (preparar, colher com retomada, buscar); `teste_jfpb_legado.py` (JFPB-LEGADO-OK).
- Pr?-leitura 1.2.0 traz `jfpb_legado`; central-analise 1.4.0 (passo P5): achado no legado com a OAB/PB exequente = execu??o localizada, nunca "sem execu??o".

## plugin 1.15.1 (motor 1.15.0), ponte (leitores) 1.3.0 e vigia 1.1.0 ? 02/12/2026: apura??o "sem execu??o" mais segura
- Origem: P-20261202-004 (inscri??o 8256) concluiu "sem execu??o" com a lista JFPB de 14/10 (s? PJe, ajuizadas de 2018 em diante; sem as remessas posteriores) e com um hor?rio intermedi?rio gravado sem ler o rel?gio.
- Decis?es do titular (question?rio, 02/12/2026): Protheus, remessas e PJe por CPF antes de concluir; lista JFPB semanal s? com os novos; anuidades antigas ? PJe legado da JFPB (pje.jfpb.jus.br); vigia confere os hor?rios ao final.
- `localizar_remessas.py` (pastas LISTA_EXECUCOES_TESOURARIA e listas de protocolo; nome e inscri??o) e `hub_pje_por_cpf` / `leitores.pje_por_cpf` (CPF lido do Cadastro dentro do leitor, nunca devolvido; s? processos com a OAB/PB exequente; demais s? contados). Pr?-leitura 1.1.0 traz `remessas_oab` e `pje_cpf`; execu??es achadas pelo CPF entram no pr?-download.
- Controle positivo: inscri??o 4514 (10? remessa, autuada em 23/11/2026) achada pelo CPF e pelas remessas, ausente da lista de 14/10. Inscri??o 8256: nada nas remessas, no PJe pelo CPF (9 processos, nenhum da OAB/PB) e no Protheus.
- PJe legado da JFPB: a consulta p?blica exige CAPTCHA ? o rob? n?o a faz; o passo P manda a confer?ncia ao Procurador quando h? anuidades anteriores a 2018 sem execu??o localizada.
- `atualizar_lista_jfpb.py` + tarefa do Windows "OABPB Lista JFPB semanal" (domingo 02:17): acervo do Painel do Procurador, MNI s? dos novos, nova planilha datada; s? publica com cobertura ? 97% e sem encolher.
- Cron?metro 1.1.0: hor?rios ISO gravados na planilha conferidos com o carimbo real (toler?ncia 2 min); diverg?ncia vai ao cruzamento ("Hor?rios gravados na planilha que n?o batem") e ao log. Replay do P-20261202-004 acusou 11:40:00 gravado ?s 11:33:50.
- central-analise 1.3.0 (passo P).

## motor 1.15.0, plugin 1.15.0, ponte (pje_cache) 1.3.0 e vigia 1.0.9 — 02/12/2026: análise mais rápida
- Origem: P-20261202-001 levou 27 min (PJe 745 s em 4 chamadas: 99 documentos de uma execução de 2019, 1 download a cada 3 s, OCR em todas as páginas-imagem; Gerador 568 s esperando em bloco paralelo com o PJe; 77 chamadas avulsas de Grep/Glob/PowerShell).
- Decisões do titular (questionário, 02/12/2026): (1) ler recentes + peças-chave; (2) OCR só nas peças que importam; (3) o vigia adianta os autos.
- Ponte: `hub_pje_autos_texto(numero, escopo='chave')` — documentos dos últimos 12 meses + peças-chave de qualquer data (CDA, inicial, acordo/termo, sentença, decisão, despacho, bloqueios, embargos/exceção, pagamentos, petições); o resto em `fora_do_escopo` (`escopo='tudo'` traz tudo). OCR só nas peças de RE_OCR; as demais páginas-imagem em `ocr_adiado`. Trava por processo (`_texto/.trava`): quem chega depois espera e lê do cache. Teste `tests/test_pje_cache_escopo.py` (5). No caso real 0940339-71.2019.4.05.8200: 53 de 99 documentos fora do escopo.
- Vigia 1.0.9: `pre_autos.py` baixa e extrai em segundo plano as execuções da lista JFPB (coincidência exata, até 4), com OCR das peças-chave sem o limite de 8 páginas; o prompt avisa o robô para ler os outros sistemas primeiro.
- Motor: `pje.ocr.ocr_adiado` (inteiro, opcional) conta como resolvido na trava `ocr_pendente` (`test/ocr.test.mjs`: 70 testes).
- central-analise 1.2.0 (passo O): escopo, OCR seletivo, PJe sozinho fora de blocos paralelos, Gerador por get_values em faixas estreitas, sem Glob/Grep na pasta AUTOS; `ocr_autos.py ocr` só como reserva.
## plugin 1.14.1 — 01/12/2026 (motor 1.14.0; só o texto de uma pendência mudou)
- P-20261201-008 (inscrição 4961) parou em ERRO por duas causas: (1) o roteiro mandava rodar a lista JFPB com barra invertida (C:\dev\...), que o terminal Bash apaga; na 2ª tentativa o robô usou barra normal entre aspas, forma não liberada; (2) 54 documentos novos no PJe acima do limite de 50, com confirmar=true vedado à Central.
- Decisões do titular: (1) o vigia (1.0.8, pre_leitura.py) lê o Cadastro e a lista JFPB antes de chamar o robô e entrega o resultado no prompt; roteiro com barra normal e permissões também nas formas com aspas (teste_permissoes.py: PERMISSOES-OK); (2) ponte pje_cache 1.2.0: hub_pje_autos_texto baixa em lotes de 50 (mais recentes primeiro), estado LOTE com restantes_lote, sem confirmação; (3) acordo vigente no Gerador: ler no PJe só desde a data do termo (desde=AAAA-MM-DD) e concluir SEM_PROPOSTA, sem ERRO.
- Leitor do Cadastro 1.2.1 devolve o nome do advogado. central-analise 1.1.0 (passo N). Testes: ponte test_pje_cache_lotes (4), motor 69.

## motor 1.14.0, plugin 1.14.0 e ponte (pje_cache) 1.1.0 — 30/11/2026: OCR padrão em todo o pipeline
- Origem: docs 203837202 e 180242578 da execução 0993702-23.2026.4.05.8201 (Leonardo, 19355) ficaram sem leitura no atendimento, porque o OCR só rodava no vigia da Central.
- Decisões do titular (questionário, 30/11/2026): trava no motor + OCR automático na ponte; Tesseract com segunda leitura dos números; alcance atendimento + Central + remessa de execuções + Analista 1DOC + regra no cowork-juridico-stack; retroativo nos casos abertos hoje.
- Ponte: `hub_pje_autos_texto` faz o OCR (Tesseract por, psm4) das páginas sem camada, inclusive de documentos já em cache; valores, datas e números CNJ passam por segunda leitura (psm6, outra renderização) e os que só aparecem numa leitura voltam em `numeros_divergentes`; até 8 páginas por chamada (`EDGE_HUB_OCR_MAX_PAGINAS`), idempotente. Teste `C:\dev\edge-hub\teste_ocr_ponte.py` (OCR-PONTE-OK, com mutante).
- Motor: `conferirOcr` + bloco `regras.ocr` (vigência 2026-11-30): pendências `ocr_ausente`, `ocr_pendente`, `ocr_numero_nao_conferido`; `test/ocr.test.mjs` (7 testes; verificar.mjs 69) e `test/mutantes-1.14.0.py` (7 mutantes mortos).
- Roteiros: atendimento-acordo (passo 5), central-analise (passo M), references/caso-json.md e fontes.md.

## motor 1.13.1 e plugin 1.13.7 — 30/11/2026 (1.13.6 empacotado antes do subcomando texto; substituído)
- OCR local das páginas sem texto dos autos (C:\dev\central-analise-vigia\ocr_autos.py ocr, Tesseract por, 300 dpi), rodado sempre depois de hub_pje_autos_texto; idempotente; imagens só na pasta de trabalho do vigia (a rodada do P-20261130-009 tinha parado porque o OCR tentou gravar imagem fora da pasta permitida).
- Leitura conferida da CDA (ocr_autos.py cda): cada linha (originário + juros + multa + IPCA = total), TOTAL e valor da certidão; aceita arredondamento de até 2 centavos; DIVERGE/ILEGIVEL = pendência. Cabeçalho lido para confirmar a ordem Juros → IPCA.
- Rateio proporcional da correção original quando o título de quebra cobre só parte das anuidades da CDA (IPCA × principal_original ÷ soma dos originários), sempre sinalizado ao Procurador (decisões do titular, 30/11/2026).
- motor: texto da pendência correcao_original_ausente aponta o script. central-analise 1.0.9 (passo M), atendimento-acordo e regras.md atualizados. vigia 1.0.7 libera os scripts também nas formas com barra invertida e aspas (o robô as usa pelo Bash; na 1ª refeitura do P-20261130-009 o OCR e a lista JFPB foram negados), medido por teste_permissoes.py (PERMISSOES-OK). Subcomando novo ocr_autos.py texto: qualquer documento em imagem (comprovante, termo escaneado). Testes: teste_ocr_autos.py (OCR-AUTOS-OK), verificar.mjs 62.

## motor 1.13.0 e plugin 1.13.5 — 30/11/2026
- scripts/proposta-administrativa.mjs: proposta das dívidas NÃO executadas para solicitante da Tesouraria (Ucitiwo), mesmos descontos do motor, sem honorários nem custas; 3 testes novos (test/administrativa.test.mjs, incluído em verificar.mjs: 62 testes).
- central-analise 1.0.8 e regras.md: regra da Tesouraria.

## plugin 1.13.4 — 30/11/2026 (motor 1.12.0 sem alteração)
- Regra do titular: acordo no cartão (qualquer nº de parcelas) → petição de extinção; demais casos: a informação da operadora sobre o que foi pago basta para gerar a petição (central-analise 1.0.7, passo F; regras.md).

## plugin 1.13.3 — 30/11/2026 (motor 1.12.0 sem alteração)
- Skill atendimento-acordo, passo 2: leitor do Cadastro 1.2.0 (espera o recálculo de encargos do portal; etapa `encargos`).

## plugin 1.13.2 — 30/11/2026 (motor 1.12.0 sem alteração)
- Skill atendimento-acordo, passo 4: leitor do Protheus 1.2.0 da ponte (repetição das etapas de abertura, uma leitura por vez, estado OCUPADO, aba do Protheus mantida aberta).

## plugin 1.13.1 — 30/11/2026 (motor 1.12.0 sem alteração)
- Skill atendimento-acordo, passo 1-A: lista de execuções da JFPB por script (`C:\dev\central-analise-vigia\localizar_execucao.py`, sem IA) como fonte obrigatória antes de concluir que não há execução; NADA_NA_LISTA não dispensa o PJe autenticado (a lista tem data).
- Skill central-analise 1.0.6, passo L: SEM_PROPOSTA por falta de execução só com a lista lida; sem ela, ERRO com o motivo.
- scripts/validar-plugin.mjs no formato real (plugin sem motor embutido, versão própria, caminho do Windows, aceita CRLF; testa o motor na raiz) e scripts/empacotar-plugin.py (valida a origem, empacota, extrai e valida de novo).

## 1.12.0 — 28/11/2026 — Protheus por gatilho; Cadastro pelo leitor da ponte (L-105)
- Decisão do titular (28/11/2026, questionário). O leitor determinístico `hub_ler_cadastro` (ponte-oab, `edge_hub/leitores.py` 1.0.0) lê a Posição Financeira do Cadastro da Advocacia (títulos em aberto, todos os anos, com saldo, correção, multa e juros) em 9 a 14 s e reproduziu os valores já conferidos de Ditcoz 90001, Wazviwma 90004, Iwwi Ptiezi 90002 e Cuipa 90003. Antes: Cadastro 33 s + Protheus 194 s.
- `gatilhosProtheus(cruzamento, execucoes)` e, em `conferirCruzamento`, para casos a partir de 28/11/2026: o Protheus só é exigido com gatilho — Cadastro sem `leitura: 'script'` (leitura manual), `cadastro.avisos` não vazio, `cadastro.tipos` com título que não é anuidade (renegociação, taxa), título com `quebra: true` ou `cruzamento.gatilho_protheus` (divergência com a CDA, bloqueio judicial, pagamento alegado, número do título). Sem gatilho e sem Protheus, `cruzamento.protheus_dispensado.motivo`. Gatilho sem Protheus gera a pendência `protheus_exigido`. `cruzamento.cadastro.gatilho_siga` também aciona o SIGA.
- Teste C28. Lição L-105.

## 1.11.0 — 28/11/2026 — SIGA por gatilho e Gerador obrigatório (L-104)
- Decisão do titular (28/11/2026, questionário), com base em medição: rodada real cronometrada (P-20261128-002: Protheus 194 s, PJe 151 s, pré-voo 92 s, SIGA 40 s, total 616 s) e revisão de 9 casos (o SIGA não mudou proposta nem petição; trouxe dado desatualizado no Ntamaitma 9000; fora do ar, travou a minuta da Pikzuoti 90006; o acordo ACO-00188 do Wazviwma 90004 só aparecia no Gerador).
- `conferirCruzamento(cruzamento, data, execucoes)`: para casos a partir de 28/11/2026, exige Cadastro, Protheus e **Gerador** (com `acordos_vigentes`, `[]` se nenhum; acordo vigente gera a pendência `acordo_ja_formalizado`). O **SIGA** só é exigido com gatilho: título com `quebra: true` ou `cruzamento.protheus.gatilho_siga` (dúvida de composição/renegociação); sem gatilho, `cruzamento.siga_dispensado.motivo`. Casos anteriores seguem a regra das três fontes (L-057).
- Teste C27. Lição L-104.

## 1.10.4 — 28/11/2026 — pontes renomeadas
- Ordem do titular (28/11/2026): no PC ThiagoCorassari a ponte da OAB/PB passa a se chamar `ponte-oab` (antes `edge-hub-oabpb`) e a ponte geral, `ponte-corassari` (antes `edge-hub-thiagocorassari`). A do DESK-JUR04 segue `edge-hub-desk-jur04`. Só nomes na skill, em `fontes.md`, no README e no manifesto; sem mudança de cálculo nem de texto da minuta. Registros históricos (dados, lições, simulações) mantêm o nome da época.

## 1.10.3 — 27/11/2026 — ponte estabilizada (SIGA de volta, Protheus pelo Cofre, trava de login)
- Sem mudança de cálculo nem de texto da minuta. Só a skill (pré-voo) e `references/fontes.md`.
- Pré-voo: Protheus entra pelo Cofre (não é mais gate do titular); o único gate é o QR do WhatsApp, pedido só depois de o WhatsApp terminar de carregar; 2FA do PJe já preenchido → `hub_sessao` antes de chamar o titular; novo item 4-A para `LOGIN_TRAVADO` (não repetir; `hub_rearmar_login` só com autorização expressa do titular, depois de corrigir a causa, e UMA tentativa).
- `fontes.md`: SIGA voltou (27/11/2026); reCAPTCHA invisível com "domínio inválido" não é captcha; login do SIGA com aba à frente e token gerado pela função do site; aba oculta derruba o login; Protheus confirma "Parâmetros Iniciais" por clique no OK; flags do Edge contra hibernação; TOTP do PJe aceito com atraso; varredura do WhatsApp sem marcar como lido; manutenção da ponte (recarga do servidor sem derrubar o Edge).
- 1.10.2 (DESK-JUR04) só tinha o manifesto atualizado; VERSAO do motor ficara em 1.10.1. Alinhados em 1.10.3.
- Lições L-099 a L-102.

## 1.10.1 — 27/11/2026 — PJe sempre autenticado
- Ordem do titular (27/11/2026 11h20): o PJe é acessado SEMPRE pela sessão autenticada (`pje-trf5-1g`). O pré-voo faz `hub_login` antes de qualquer consulta, e a localização de execuções usa a pesquisa de processos da sessão autenticada (nome da parte e número). O MNI segue como via de download dos autos, sem ciência; processo que o MNI recusar é confirmado na sessão autenticada. SKILL.md, passo 2 do pré-voo, e `fontes.md`, seção PJe. Sem mudança de cálculo.

## 1.10.0 — 27/11/2026 (regras 1.6.0) — 50% de desconto na correção no cartão e no boleto único (L-095)
- Regra do titular (27/11/2026, 11h07): para incentivar o cartão e o boleto único (à vista, com PIX), além de 100% de desconto em juros e multa, **50% de desconto na correção**. Vale na quebra e no REFIS. Nos boletos parcelados (4x e 6x no REFIS; 6x na quebra) a correção continua inteira.
- `regras.json`: campo `desconto_correcao: 0.5` em `refis_100` (boleto e cartão), `quebra_boleto_vista` e `quebra_cartao`; `correcao_monetaria.desconto_avista = 0.5`.
- `validarRegras()`: `desconto_correcao` só entre 0 e 1, exclusive (a correção nunca sai inteira — L-094 segue valendo para `dispensa_correcao`), só onde há 100% de desconto em juros e multa, e igual no cartão e no boleto à vista do mesmo regime (L-088).
- `totalComDesconto(s, desconto, descontoCorrecao)`: total = principal + (1 − dc) × correção + (1 − desconto) × (juros + multa); no título reagrupado, principal_original + (1 − dc) × (correcao_original + correção do portal). Recusa desconto na correção fora dos 100%.
- Texto: "sem juros e multa e com 50% de desconto na correção" no cartão e na vantagem do cartão; "100% de desconto em juros e multa e 50% de desconto na correção" na minuta antiga.
- Testes: 57 (C26 novo; valores do C084, M5669, WA-90001 e C-90007 atualizados — o M5669 e o termo do C084 passam a divergir da regra). Minutas de referência em `docs/*-L095*.txt`. 16 mutantes (`test/mutantes-1.10.0.sh`), todos mortos; os 14 da 1.8.0 seguem mortos; `mutantes-1.9.0.sh` fica como histórico (substituído).
- Lição L-095.

## 1.9.0 — 27/11/2026 (regras 1.5.0) — a correção nunca é dispensada (L-094)
- Regra do titular (27/11/2026): no cartão e no boleto único (à vista, com PIX) saem **juros e multa**; a correção (IPCA) é mantida. Vale na quebra e no REFIS. `regras.json` sem nenhum `dispensa_correcao`; `validarRegras()` recusa a chave em qualquer opção ou faixa; `totalComDesconto()` recusa a dispensa.
- Títulos reagrupados (principal com encargos capitalizados): com 100% de desconto a base passa a ser `principal_original + correcao_original + correcao do portal`. Campo novo `correcao_original` (IPCA das anuidades originais até o reagrupamento, do memorial da CDA ou do SIGA), validado em `validarTitulo()`; sem ele, pendência `correcao_original_ausente` (a minuta não fica pronta; não se estima).
- Texto: "sem juros e multa" no cartão e na vantagem do cartão sobre o parcelado.
- Testes: 56 (C25 novo; C16, C18–C21, C23 e os de motor/sistema atualizados). Minutas de referência regeradas em `docs/MINUTA-PROPOSTA-C-90007-L094.txt` e `docs/MINUTA-PROPOSTA-C-90007-sem-RE-L094-teste.txt` (esta com `correcao_original` 0 sintético, só para teste; a fixture real fica travada pela pendência). As de L-088 ficam como histórico. 9 mutantes novos (`test/mutantes-1.9.0.sh`), todos mortos; os 14 da 1.8.0 seguem mortos.
- Lição L-094.

## 1.8.4 — 25/11/2026 — boleto à vista no valor do cartão (L-088)
- Regra do titular (25/11/2026 18h08): o boleto único, com opção de PIX, é pagamento à vista e sai SEMPRE no valor do cartão. Na quebra, nova opção `quebra_boleto_vista` (100% de desconto em juros e multa, sem correção); `quebra_boleto` passa a ser só o parcelado (em até 6x, com encargos).
- `validarRegras()` recusa boleto à vista da quebra fora do valor do cartão e boleto parcelado com dispensa de correção. `minutaDireta()` lista o boleto à vista antes do parcelado, com honorários e custas no mesmo vencimento, compara a vantagem do cartão com o boleto parcelado e recusa à vista com valor diferente do cartão. Totais da minuta antiga identificam "boleto à vista" e "boleto em até Nx".
- Testes atualizados (55, todos verdes) e 3 mutantes novos (boleto à vista com encargos; regra sem dispensa; parcelado com dispensa), todos mortos. Minutas de referência do C-90007 regeradas em `docs/*-L088.txt` (as anteriores ficam como histórico).
- Lições L-088 (regra), L-089 (Gerador: honorários não se recalculam ao editar o principal) e L-090 (Gerador 1.0.15/1.0.16: CPF com zero à esquerda e extenso "três").
- REFIS (titular, 25/11/2026 19h14): a regra vale também no REFIS — `refis_100` boleto à vista com dispensa de correção, no valor do cartão; o boleto em até 4x e em até 6x seguem com 90% e 80% de desconto e correção. As propostas históricas M5669 e C084 continuam nos testes como evidência da aritmética anterior (M5669 hoje diverge da regra; o termo do C084, de R$ 7.129,95, confere com o boleto à vista e com o cartão). Mutante novo (REFIS sem a dispensa), morto.

## 1.8.3 — 25/11/2026
- L-087: "à vista" depois de pergunta sobre PIX é boleto único (com PIX); ler o contexto antes de pedir esclarecimento (SKILL.md, passo 1; regras.md).
- L-086: caso Bivizawh — baixa das RE 2018 no 1Doc depois do aceite, do termo assinado e do pagamento dos dois primeiros boletos.

## 1.8.2 — 25/11/2026 (regras 1.4.0) — pedido de boleto/link no 1Doc como Urgente
- Todo pedido de boleto ou link de pagamento ao Financeiro pelo 1Doc vai marcado como Urgente (titular, 25/11/2026 15h43; L-085). `fontes.md` traz o passo a passo do memorando (setor OABPB-FIN, cópia OABPB-TES-ATEND, corpo e assinatura, envio e conferência) e `regras.md` separa a marca de prioridade do 1Doc da proibição de "urgente" no texto das mensagens.

## 1.8.1 — 25/11/2026 (regras 1.4.0) — formatação própria do WhatsApp
- `validarMensagem()` recusa Markdown que o WhatsApp mostra cru (`**`, `##`, links `[]()`, tabelas com `|`, blocos de código) e negrito desbalanceado; mensagem de acordo detalhada, com *negrito*, _itálico_ e listas com • (titular, 25/11/2026; L-082). Teste C24; 2 mutantes novos (14 no total), todos mortos.
- Lições L-083 e L-084 (caso 90008: execução que segue só por custas e honorários após parcelamento administrativo).

## 1.8.0 — 25/11/2026 (regras 1.4.0) — custas e honorários fora do parcelamento; conciliação e localização
- **Custas e honorários fora do parcelamento** (titular, 25/11/2026): `regras.custas_honorarios.cobranca = 'separada'` (boleto separado ou link de cartão separado, com o vencimento da 1ª parcela). Em `minutaDireta()` cada opção traz "Total para quitar", a linha das anuidades com as parcelas (só anuidades) e a linha dos honorários e custas apartados. `validarRegras()` e a minuta recusam outra forma (L-074, teste C22).
- **Localização de todas as execuções**: `conferirLocalizacao()` exige `cruzamento.varredura` (≥ 2 fontes) e `cruzamento.execucoes_localizadas`; execução achada e não analisada trava (L-075).
- **Conciliação do acordo anterior com os autos** em `triarExecucoes(execucoes, data, regras)`: `pje.pagamentos_autos` obrigatório quando há quebra; título com comprovante nos autos sai da proposta e vai ao Financeiro; título que só a petição da OAB/PB dá como pago trava para o titular; pagamento sem título trava; `pje.saldo_peticionado` confrontado com o apurado (tolerância 3%) (L-076, L-078, L-080).
- **Acordo em curso em execução extinta** (`pje.acordo_em_curso`): aviso próprio, sem pedido de baixa ao Financeiro (L-079).
- Regras da conciliação vigentes para casos a partir de 25/11/2026; casos anteriores inalterados. Caso real `dados/proposta-PIKZUOTI-90006.json` (teste C23). Minutas-ouro C-90007 e WA-90001 regeneradas no novo formato.
- Skill: passo 1-A (localizar execuções), Protheus como fonte não conclusiva para acordos antigos, conciliação no passo 5, regra das custas e honorários; `fontes.md` com Posição de Cliente/FCR por shadowRoot, Drive e OCR em `C:\dev\tmp`. Lições L-074 a L-081.
- Comprovante menor que o principal do título vira a pendência `pagamento_parcial_nos_autos` (o título não sai sozinho).
- 54 testes; 12 mutantes novos (`test/mutantes-1.8.0.sh`), todos mortos.

## 1.7.0 — 25/11/2026 (regras 1.3.0) — plugin para a ponte edge-hub-desk-jur04
- Skill `atendimento-acordo`: seção "Ponte e pré-voo" com as instâncias `edge-hub-desk-jur04` (DESK-JUR04) e `edge-hub-oabpb` (ThiagoCorassari), nomes reais das ferramentas, carga por ToolSearch e quadro de sessões (WhatsApp, Cadastro, SIGA, Protheus, PJe/MNI, 1Doc) antes do caso; a ponte geral do titular fica proibida para o atendimento.
- Trava de somente leitura retirada (decisão do titular de 24/11/2026): ato só com autorização expressa no chat, ato a ato, `confirmar=true`, texto idêntico ao aprovado e conferência do ack.
- `fontes.md`: sessão e envio no WhatsApp, endereço do Protheus no DESK-JUR04, PJe por `hub_login` + MNI, 1Doc por `hub_login`, Gerador de Acordos, e diagnóstico do SIGA fora do ar (também da rede interna 10.10.21.x em 25/11/2026).
- Motor e regras inalterados (52 testes).

## 1.6.0 — 23/11/2026 (regras 1.3.0) — plugin atendimento-acordos-oabpb
- Plugin do Cowork `atendimento-acordos-oabpb` com a skill `atendimento-acordo` (roteiro somente leitura, regras, navegação das fontes pela ponte edge-hub, formato do caso) e o motor embutido; montagem por `scripts/montar-plugin.sh` e validação por `scripts/validar-plugin.mjs`.
- Cruzamento obrigatório: `conferirCruzamento()` exige SIGA, Cadastro da Advocacia e Protheus lidos no dia, com resumo; sem eles a proposta não fica pronta (L-057, teste C20). O PJe continua exigido por execução.
- Cada opção da minuta diz "Total para quitar" (o advogado leu o total do cartão como a dívida, L-052).
- Bloqueio em curso: a minuta pede o desbloqueio depois do pagamento e não fala mais em abatimento; conversão em renda não é o padrão e o bloqueio alegado só vale com extrato nos autos (L-054).
- `scripts/conferir-envio.mjs` compara o texto enviado pela equipe com a minuta vigente e aponta valores e blocos divergentes (L-055, L-056, teste C21).
- Cruzamento das quatro fontes registrado nos casos WA-90001 e C-90007; lições L-052 a L-057; CPF de teste trocado por número sintético de exemplo.
- 52 testes; 72 mutantes; gates G26 a G28.

## 1.5.0 — 23/11/2026 (regras 1.3.0)
- Autos do PJe obrigatórios em todo caso (ordem do titular de 23/11/2026, 13h35): `triarExecucoes()` recusa minuta sem número do processo e sem leitura dos autos no dia (L-037).
- Execução extinta por sentença sai da proposta; título que restou aberto no Protheus gera aviso ao Financeiro (L-038).
- Resíduo após bloqueio judicial só é cobrado depois de lida a repartição do bloqueio; a parte repassada aos procuradores (honorários) nunca é cobrada (L-041).
- Localização de execução pelos memorandos de identificação de depósitos da contabilidade no 1Doc (L-039).
- Proposta direta (`minutaDireta()`): o que é devido e sua composição, cartão como opção 1 com a economia e o pedido de extinção, boleto como opção 2, parcelas exatas e fecho pedindo a escolha em uma palavra (L-040).
- 48 testes; 58 mutantes, todos mortos; 24 gates.

## 1.4.0 — 23/11/2026 (regras 1.3.0)
- Padrão de proposta por execução, boleto e cartão (no cartão sem juros, multa e IPCA), honorários de 10%, anuidades fora de execução excluídas; lições L-028 a L-036.

## 1.3.0 — 19/11/2026
- Cruzamento obrigatório de Protheus, SIGA, Cadastro da Advocacia, PJe e conversa; conferência de encerramento; casos WA-90001 e C084.
