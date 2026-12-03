#!/usr/bin/env node
// Verificadores dos gates. Cada alvo imprime um marcador de sucesso so depois de todas as conferencias.
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { proporAcordo, conferir } from '../src/motor.mjs';
import { validarMensagem } from '../src/mensagens.mjs';
import { verificarCadeia, lerLivro } from '../src/registro.mjs';

const raiz = new URL('..', import.meta.url);
const caminho = (p) => fileURLToPath(new URL(p, raiz)); // fileURLToPath: funciona no Windows e com espaco no caminho
const ler = (p) => readFileSync(new URL(p, raiz), 'utf8');
const regras = JSON.parse(ler('regras.json'));
const falhar = (m) => { console.log(`FALHOU: ${m}`); process.exit(1); };
const alvo = process.argv[2];

if (alvo === 'testes') {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'test/motor.test.mjs', 'test/sistema.test.mjs', 'test/gauntlet.test.mjs', 'test/administrativa.test.mjs', 'test/ocr.test.mjs', 'test/quebra-rateio.test.mjs'], { cwd: caminho('.'), encoding: 'utf8' });
  const out = (r.stdout + r.stderr).replace(/\r/g, '');
  const n = (re) => Number((out.match(re) || [])[1] ?? -1);
  // aceita o relatorio TAP e o relatorio padrao das versoes novas do Node
  const pass = n(/^(?:# |\u2139 )pass (\d+)/m); const fail = n(/^(?:# |\u2139 )fail (\d+)/m); const tests = n(/^(?:# |\u2139 )tests (\d+)/m);
  if (r.status !== 0 || fail !== 0 || pass < 45 || pass !== tests) falhar(`testes: status=${r.status} tests=${tests} pass=${pass} fail=${fail}`);
  console.log(`TESTES-OK pass=${pass}`);
} else if (alvo === 'ouro') {
  const casos = JSON.parse(ler('dados/casos-ouro.json')).casos;
  const c = casos.find((x) => x.id === 'C084-risotuwo');
  const p = proporAcordo(c.entrada, regras);
  const tot = (id) => p.grupos.flatMap((g) => g.opcoes).find((o) => o.id === id).total;
  const real = c.proposta_real_equipe;
  const d = [tot('refis_100_boleto') - real.refis_100, tot('refis_90_boleto') - real.refis_90, tot('refis_80_boleto') - real.refis_80];
  if (d[0] !== 0 || Math.abs(d[1]) > real.tolerancia_centavos || Math.abs(d[2]) > real.tolerancia_centavos) falhar(`proposta real nao reproduzida: diferencas ${d}`);
  const j = casos.find((x) => x.id === 'M5669-janser');
  if (conferir(proporAcordo(j.entrada, regras), j.praticado).resultado !== 'CONFERE') falhar('caso Janser nao confere');
  console.log(`OURO-OK diferencas_centavos=${d.join('/')}`);
} else if (alvo === 'quebra') {
  const c = JSON.parse(ler('dados/casos-ouro.json')).casos.find((x) => x.id === 'C084-risotuwo');
  const p = proporAcordo(c.entrada, regras);
  const q = p.grupos.find((g) => g.regime === 'quebra'); const r = p.grupos.find((g) => g.regime === 'refis');
  if (!q || !r) falhar('faltou grupo');
  if (q.titulos.join() !== 'REN-000563438-03') falhar('grupo de quebra errado');
  if (r.titulos.includes('REN-000563438-03')) falhar('parcela de quebra recebeu REFIS');
  if (q.opcoes.some((o) => o.regime !== 'quebra') || r.opcoes.some((o) => o.regime !== 'refis')) falhar('regime misturado');
  if (regras.quebra.status !== 'OWNER') falhar('regra da quebra sem status OWNER');
  console.log('REGRA-QUEBRA-OK');
} else if (alvo === 'seguranca') {
  // alvo opcional: pasta a varrer (o controle usa uma pasta com violacao plantada)
  const pasta = process.argv[3] || 'src';
  const proibido = /node:(http|https|net|dgram|child_process|tls|worker_threads)|\bfetch\(|XMLHttpRequest|WebSocket|\beval\(|new Function/;
  const arquivos = ['motor.mjs', 'contencao.mjs', 'mensagens.mjs', 'registro.mjs', 'propor.mjs'].filter((f) => existsSync(new URL(`${pasta}/${f}`, raiz)));
  if (!arquivos.length) falhar(`nenhum arquivo em ${pasta}`);
  const ruins = arquivos.filter((f) => proibido.test(ler(`${pasta}/${f}`)));
  if (ruins.length) falhar(`recurso proibido em: ${ruins.join(', ')}`);
  console.log(`SEM-REDE-OK arquivos=${arquivos.length}`);
} else if (alvo === 'minuta') {
  const arq = process.argv[3] || 'docs/MINUTA-ENCERRAMENTO-C084.txt';
  const t = ler(arq);
  const v = validarMensagem(t);
  if (!v.ok) falhar(`minuta invalida: ${v.erros.join('; ')}`);
  for (const exigido of ['R$ 1.700,00', '16/11/2026', '19/11/2026', '12/11/2026', 'comprovante']) if (!t.includes(exigido)) falhar(`minuta sem "${exigido}"`);
  console.log('MINUTA-OK');
} else if (alvo === 'livro') {
  const v = verificarCadeia(caminho('dados/atendimentos.jsonl'));
  const n = lerLivro(caminho('dados/atendimentos.jsonl')).length;
  if (!v.ok || n < 2) falhar(`livro: ${JSON.stringify(v)}`);
  const lic = ler('dados/licoes.jsonl').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  if (lic.length < 57 || lic.some((l) => !l.id || !l.licao || !l.evidencia)) falhar('licoes incompletas');
  console.log(`LIVRO-OK atendimentos=${n} licoes=${lic.length}`);
} else if (alvo === 'manual') {
  const t = ler('docs/MANUAL-DO-SISTEMA.md');
  for (const exigido of ['somente leitura', 'disjuntor', 'REGNOIS', 'regras.json', 'atendimentos.jsonl', 'licoes.jsonl', 'titular', 'quebra', '24 horas', 'IPCA', 'bandeira', 'Protheus', 'PJe', 'SIGA', 'Cadastro da Advocacia', 'conferirEncerramento', 'bloqueio judicial', 'identidade', 'GRU', 'conferirCruzamento', 'conferir-envio', 'Conversão em renda não é o padrão']) if (!t.toLowerCase().includes(exigido.toLowerCase())) falhar(`manual sem "${exigido}"`);
  if (/TODO|TBD|a definir depois|\{\{/.test(t)) falhar('manual com lacuna');
  console.log('MANUAL-OK');
} else if (alvo === 'decisoes') {
  const cartao = regras.refis.faixas.find((f) => f.id === 'refis_100').meios.find((m) => m.meio === 'cartao');
  const c = [
    [regras.custas_honorarios.status === 'OWNER' && regras.custas_honorarios.honorarios_pct === 0.1, 'honorarios 10%'],
    [regras.custas_honorarios.custas === 'valor_exato_pago_na_distribuicao' && !('custas_pct' in regras.custas_honorarios), 'custas pelo valor da guia'],
    [cartao.max_parcelas === 18 && /bandeira/.test(cartao.condicao || ''), 'cartao 18x com condicao da bandeira'],
    [regras.correcao_monetaria?.status === 'OWNER' && regras.correcao_monetaria.dispensa === false, 'correcao nao dispensada'],
    [regras.alertas.prescricao?.status === 'OWNER' && regras.alertas.prescricao.so_fora_de_execucao === true, 'prescricao so fora de execucao'],
    [regras.quebra.status === 'OWNER' && regras.refis.status === 'OWNER', 'refis e quebra OWNER'],
    [regras.residuo_bloqueio_judicial?.status === 'OWNER' && regras.residuo_bloqueio_judicial.regime === 'refis', 'residuo apos bloqueio judicial segue o REFIS'],
  ];
  const ruins = c.filter(([ok]) => !ok).map(([, n]) => n);
  if (ruins.length) falhar(`decisoes ausentes: ${ruins.join('; ')}`);
  console.log(`DECISOES-OK n=${c.length} regras=${regras.versao}`);
} else if (alvo === 'reconferencia') {
  // a minuta so pode afirmar pendencia que conste de uma leitura registrada e ainda valida
  const { paraCentavos, emReais } = await import('../src/motor.mjs');
  const { diagnosticoValido } = await import('../src/contencao.mjs');
  const r = JSON.parse(ler('dados/reconferencia-C084.json'));
  const minuta = ler('docs/MINUTA-ENCERRAMENTO-C084.txt');
  const pend = r.titulos_em_aberto.filter((t) => t.prefixo === 'REN' && t.liquidacao);
  if (pend.length !== 1) falhar(`esperava 1 parcela de acordo em aberto, achei ${pend.length}`);
  const valor = emReais(paraCentavos(pend[0].saldo));
  if (!minuta.includes(valor) || !minuta.includes(pend[0].vencimento)) falhar('minuta nao bate com a leitura registrada');
  const [d, m, a] = minuta.match(/consulta de (\d{2})\/(\d{2})\/(\d{4})/).slice(1);
  if (`${a}-${m}-${d}` !== r.lido_em.slice(0, 10)) falhar('data da consulta na minuta difere da leitura');
  if (r.baixas_do_acordo.some((b) => b.titulo === pend[0].titulo)) falhar('parcela consta como paga');
  if (!diagnosticoValido(r.lido_em, r.lido_em, regras)) falhar('leitura com data invalida');
  console.log(`RECONFERENCIA-OK ${valor} venc ${pend[0].vencimento}`);
} else if (alvo === 'ditcoz') {
  // a proposta do caso WA-90001 (padrao de 23/11/2026) tem de ser exatamente a que o motor gera a partir da leitura registrada
  const { gerar } = await import('./proposta.mjs');
  const arq = process.argv[3] || 'docs/MINUTA-PROPOSTA-WA-90001.txt';
  const t = ler(arq).trimEnd();
  const c = JSON.parse(ler('dados/proposta-WA-90001.json'));
  const x = JSON.parse(ler('dados/cruzamento-WA-90001.json'));
  if (/(?<![.\d])2025(?![.\d])|anuidade de 2026/.test(t)) falhar('anuidade fora de execucao na proposta');
  // licao L-037: toda execucao do caso tem leitura dos autos no PJe do dia; execucao extinta nao aparece na minuta
  for (const e of c.execucoes) {
    if (!e.processo || !e.pje || e.pje.consultado_em !== c.data || !(e.pje.documentos_lidos || []).length) falhar(`execucao sem leitura dos autos no PJe do dia: ${e.processo || e.exercicios}`);
    if (e.pje.situacao === 'EXTINTA' && (t.includes(e.processo) || t.includes(e.exercicios))) falhar(`execucao extinta na minuta: ${e.processo}`);
    if (e.pje.situacao !== 'EXTINTA' && !t.includes(`Execução nº ${e.processo}`)) falhar(`execucao em curso sem o numero do processo na minuta: ${e.processo}`);
    const rb = e.pje.reparticao_bloqueio;
    if (rb && e.pje.bloqueio_total && rb.oab_pb + rb.procuradores.reduce((a, b) => a + b, 0) !== e.pje.bloqueio_total) falhar('reparticao do bloqueio nao fecha com o valor bloqueado');
  }
  if (/promet|garantimos|será desbloquead|interromperemos/i.test(t)) falhar('a minuta promete o que depende do Juizo');
  // licao L-028: custas ja ressarcidas no Protheus nao podem ser cobradas de novo
  const ress = x.fontes.protheus.custas_ressarcidas;
  const exec1 = t.split('*2)')[0];
  if (ress && (/\+ custas/.test(exec1) || !/já foram ressarcidas à OAB\/PB em 04\/10\/2024/.test(t))) falhar('custas ja ressarcidas cobradas de novo na minuta');
  // bloqueio: periodo igual ao da certidao registrada
  const br = (iso) => iso.split('-').reverse().join('/');
  if (!t.includes(`${br(x.fontes.pje.sisbajud.inicio)} a ${br(x.fontes.pje.sisbajud.fim)}`)) falhar('periodo do bloqueio difere da certidao registrada');
  const m1 = ler('docs/MENSAGEM-1-WA-90001.txt');
  if (!validarMensagem(m1).ok || /@/.test(m1) || !/confirmar o e-mail/.test(m1)) falhar('mensagem de confirmacao de identidade ausente, invalida ou com a resposta embutida');
  const r = gerar(c);
  if (t !== r.texto) falhar('a minuta gravada difere do que o motor gera a partir da leitura registrada');
  console.log(`DITCOZ-OK execucoes=${c.execucoes.length} pronta=${r.pronta} pendencias=${r.pendencias.map((p) => p.tipo).join(',') || 'nenhuma'}`);
} else if (alvo === 'cruzamento') {
  // as quatro fontes e a conversa tem de estar registradas, sem dado pessoal, e as conferencias coerentes com elas
  const arq = process.argv[3] || 'dados/cruzamento-WA-90001.json';
  const bruto = ler(arq); const x = JSON.parse(bruto);
  const { contemCPF } = await import('../src/mensagens.mjs');
  if (contemCPF(bruto)) falhar('cruzamento contem CPF');
  const f = x.fontes;
  for (const k of ['whatsapp', 'siga', 'cadastro_advocacia', 'protheus', 'pje']) if (!f[k] || !f[k].lido_em || f[k].lido_em.slice(0, 10) !== x.data) falhar(`fonte ausente ou lida em outro dia: ${k}`);
  const insc = new Set([f.whatsapp.inscricao_informada, f.siga.inscricao, f.cadastro_advocacia.inscricao, f.protheus.inscricao, f.pje.cda.inscricao]);
  if (insc.size !== 1) falhar('inscricao difere entre as fontes');
  if (f.siga.nome !== f.cadastro_advocacia.nome || f.siga.nome !== f.pje.executado || !f.siga.nome.startsWith(f.protheus.nome)) falhar('nome difere entre as fontes');
  if (f.siga.situacao.toUpperCase() !== f.cadastro_advocacia.situacao.toUpperCase()) falhar('situacao difere entre SIGA e Cadastro');
  if (f.whatsapp.processo_informado !== f.pje.processo) falhar('processo informado difere do consultado');
  if (Math.round(f.pje.cda.total * 0.005) !== f.pje.gru_custas.valor) falhar('custas nao correspondem a 0,5% da CDA');
  const res = Object.fromEntries(x.conferencias.map((c) => [c.id, c.resultado]));
  if (x.conferencias.length < 12 || x.conferencias.some((c) => !c.id || !c.o_que || !c.resultado)) falhar('conferencias incompletas');
  if (x.conferencias.some((c) => ['NAO_CONFERE', 'DIVERGE', 'NAO_VERIFICADO'].includes(c.resultado) && !c.ressalva)) falhar('divergencia sem ressalva');
  const e = JSON.parse(ler('dados/simulacao-WA-90001.json'));
  const exec = e.titulos.filter((t) => t.em_execucao === true);
  if (exec.length !== 1 || !/2015 a 2019/.test(exec[0].descricao) || f.pje.cda.exercicios.join() !== '2015,2016,2017,2018,2019') falhar('titulo em execucao nao corresponde aos exercicios da CDA');
  if (e.custas_pagas !== f.pje.gru_custas.valor) falhar('custas da entrada diferem da GRU');
  const { confrontarFontes } = await import('../src/motor.mjs');
  const atual = exec[0].principal + exec[0].juros + exec[0].multa + exec[0].correcao;
  const cf = confrontarFontes([{ fonte: 'peticao', valor: f.pje.peticao_2026_07_17.saldo }, { fonte: 'protheus', valor: atual }], 0.05);
  if (cf.resultado !== res.X8) falhar(`X8 registrado como ${res.X8}, medido ${cf.resultado}`);
  const abertas = x.conferencias.filter((c) => c.resultado !== 'CONFERE' && c.resultado !== 'COERENTE').length;
  console.log(`CRUZAMENTO-OK fontes=5 conferencias=${x.conferencias.length} com_ressalva=${abertas}`);
} else if (alvo === 'c084') {
  // licoes do caso C084: a conferencia de encerramento tem de reprovar o que de fato aconteceu
  const { conferirEncerramento, confrontarFontes, paraCentavos } = await import('../src/motor.mjs');
  const r = JSON.parse(ler('dados/reconferencia-C084.json'));
  const pago = r.baixas_do_acordo.filter((b) => b.prefixo === 'REN').map((b) => ({ id: `${b.prefixo}-${b.titulo}`, valor: paraCentavos(b.pago), pago: true }));
  const aberto = r.titulos_em_aberto.filter((t) => t.prefixo === 'REN' && t.liquidacao).map((t) => ({ id: `${t.prefixo}-${t.titulo}`, valor: paraCentavos(t.saldo), pago: false }));
  const taxa = r.baixas_do_acordo.filter((b) => b.prefixo === 'TXA').map((b) => ({ id: `${b.prefixo}-${b.titulo}`, valor: paraCentavos(b.pago), pago: true, tipo: 'honorarios_custas' }));
  const c = conferirEncerramento({ termo: { valor: 712995, processo: '0951795-68.2026.4.05.8201' }, boletos: [...pago, ...aberto, ...taxa], peticao: { processo: '0953850-66.2021.4.05.8201' } });
  if (c.pode_peticionar !== false || c.soma !== 712995 || c.n_boletos !== 2) falhar(`conferencia do C084 inesperada: ${JSON.stringify(c)}`);
  if (c.pendencias.map((p) => p.tipo).join() !== 'boleto_em_aberto,processo_divergente' || !c.avisos.some((a) => a.tipo === 'mais_de_um_boleto')) falhar('pendencias do C084 nao reproduzidas');
  if (confrontarFontes([{ fonte: 'CDA 395', valor: 1014668 }, { fonte: 'Protheus', valor: 821509 }]).resultado !== 'DIVERGE') falhar('divergencia CDA x Protheus nao sinalizada');
  const m = ler('docs/MINUTA-ENCERRAMENTO-C084.txt');
  for (const exigido of ['2 boletos', 'R$ 7.129,95', 'R$ 5.429,95', 'R$ 1.700,00']) if (!m.includes(exigido)) falhar(`minuta de encerramento sem "${exigido}"`);
  const lic = ler('dados/licoes.jsonl').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  for (const id of ['L-014', 'L-015', 'L-016', 'L-017', 'L-018']) if (!lic.some((l) => l.id === id && /C084/.test(l.evidencia))) falhar(`licao ${id} do caso C084 ausente`);
  console.log(`C084-OK pendencias=${c.pendencias.length} licoes=5`);
} else { console.error('alvo desconhecido'); process.exit(2); }
