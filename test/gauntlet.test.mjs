// Testes nascidos da critica cega (volta 1 do gauntlet). Cada um reproduz um achado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { proporAcordo, conferir, classificarQuebra, validarRegras } from '../src/motor.mjs';
import { interpretarLeitura } from '../src/contencao.mjs';
import { validarMensagem } from '../src/mensagens.mjs';

const regras = JSON.parse(readFileSync(new URL('../regras.json', import.meta.url)));
const ouro = JSON.parse(readFileSync(new URL('../dados/casos-ouro.json', import.meta.url))).casos;
const tit = (x = {}) => ({ id: 'T1', principal: 10000, juros: 1000, multa: 100, correcao: 200, quebra: false, ...x });

test('A2: classificarQuebra recusa data fora do formato em vez de comparar texto', () => {
  const t = { prefixo: 'REN', vencimento: '2019-12-22', historico: 'ANUIDADES 2015 A 2018 EM 3X' };
  assert.equal(classificarQuebra(t, '2026-11-19').quebra, true);
  assert.throws(() => classificarQuebra(t, '19/11/2026'), /data/);
  assert.throws(() => classificarQuebra(t, '2026-11-19T00:00:00Z'), /data/);
  assert.throws(() => classificarQuebra({ ...t, vencimento: '22/12/2019' }, '2026-11-19'), /data/);
  assert.equal(classificarQuebra({ ...t, vencimento: '2026-11-19' }, '2026-11-19').quebra, false, 'vence hoje: ainda nao e quebra');
});

test('A3: CPF sem pontuacao ou com outros separadores e barrado; telefone e processo nao', () => {
  assert.equal(validarMensagem('Dra., seu CPF 52998224725 consta no acordo firmado.').ok, false);
  assert.equal(validarMensagem('Dra., seu CPF 529 982 247-25 consta no acordo firmado.').ok, false);
  assert.equal(validarMensagem('Dra., seu CPF 529982247-25 consta no acordo firmado.').ok, false);
  assert.equal(validarMensagem('Dra., ligamos para (83) 90000-0011 sobre o processo 0951795-68.2026.4.05.8201.').ok, true);
  assert.equal(validarMensagem('Dra., o boleto 00190000090312345600 foi reenviado para pagamento.').ok, true);
});

test('A4: data inexistente no calendario e recusada', () => {
  assert.throws(() => proporAcordo({ data: '2026-11-19', titulos: [tit({ vencimento: '2026-02-30' })] }, regras), /vencimento/);
  assert.throws(() => proporAcordo({ data: '2026-11-19', titulos: [tit({ vencimento: '2019-13-01' })] }, regras), /vencimento/);
  assert.throws(() => proporAcordo({ data: '2026-13-45', titulos: [tit()] }, regras), /data/);
  assert.doesNotThrow(() => proporAcordo({ data: '2028-02-29', titulos: [tit({ vencimento: '2024-02-29' })] }, regras));
});

test('A5: arquivo de regras defeituoso falha com o nome do campo', () => {
  assert.deepEqual(validarRegras(regras), []);
  const r1 = structuredClone(regras); delete r1.refis.faixas[1].desconto_juros_multa;
  assert.throws(() => proporAcordo({ data: '2026-11-19', titulos: [tit()] }, r1), /refis\.faixas\[1\]\.desconto_juros_multa/);
  const r2 = structuredClone(regras); r2.quebra.opcoes[0].max_parcelas = 0;
  assert.throws(() => proporAcordo({ data: '2026-11-19', titulos: [tit()] }, r2), /quebra\.opcoes\[0\]\.max_parcelas/);
  const r3 = structuredClone(regras); r3.refis.faixas[0].meios = [];
  assert.throws(() => proporAcordo({ data: '2026-11-19', titulos: [tit()] }, r3), /meios/);
  assert.throws(() => proporAcordo({ data: '2026-11-19', titulos: [tit()] }, {}), /regras/);
});

test('A6: linhas em branco ou so cabecalho nao contam como titulos', () => {
  assert.equal(interpretarLeitura({ linhas: ['', '   '] }).estado, 'LEITURA_INCERTA');
  assert.equal(interpretarLeitura({ linhas: [[], ['', ' ']] }).estado, 'LEITURA_INCERTA');
  assert.equal(interpretarLeitura({ linhas: ['', '  '], confirmouVazio: true }).estado, 'SEM_TITULOS');
  assert.deepEqual(interpretarLeitura({ linhas: ['REN|000563438|03', '', ['UNI', '000947635']] }), { estado: 'COM_TITULOS', n: 2 });
});

test('A7: conferir devolve todas as opcoes empatadas e avisa de autorizacao', () => {
  const j = ouro.find((c) => c.id === 'M5669-janser');
  const r = conferir(proporAcordo(j.entrada, regras), j.praticado);
  // L-095 (27/11/2026 11h07): cartao e boleto a vista tiram 50% da correcao — a pratica do M5669 (correcao inteira) diverge
  assert.equal(r.resultado, 'DIVERGE');
  // empate continua devolvendo todas as opcoes, unidas por '+'
  const pj = proporAcordo(j.entrada, regras); const cart = pj.grupos[0].opcoes.find((o) => o.id === 'refis_100_cartao');
  const dois = { ...pj, grupos: [{ ...pj.grupos[0], opcoes: [...pj.grupos[0].opcoes, { ...cart, id: 'gemea' }] }] };
  assert.equal(conferir(dois, cart.total).opcao, 'refis_100_boleto+refis_100_cartao+gemea', 'L-088: boleto a vista empata com o cartao');
  const q = proporAcordo({ data: '2026-11-19', titulos: [tit({ quebra: true })] }, regras);
  const qc = q.grupos[0].opcoes.find((o) => o.id === 'quebra_cartao');
  const rq = conferir(q, qc.total);
  assert.deepEqual(rq.opcoes, ['quebra_boleto_vista', 'quebra_cartao'], 'L-088: boleto a vista empata com o cartao');
  assert.equal(rq.depende_de_autorizacao, false);
});

test('A8: no_acordo so aceita verdadeiro ou falso', () => {
  for (const v of ['false', 0, '', 'nao', null]) {
    assert.throws(() => proporAcordo({ data: '2026-11-19', titulos: [tit({ no_acordo: v })] }, regras), /no_acordo/, String(v));
  }
  assert.deepEqual(proporAcordo({ data: '2026-11-19', titulos: [tit({ no_acordo: false })] }, regras).fora_do_acordo, ['T1']);
  assert.equal(proporAcordo({ data: '2026-11-19', titulos: [tit({ no_acordo: true })] }, regras).grupos.length, 1);
});

test('A9: campos em branco de varios formatos sao barrados', () => {
  for (const m of ['Dra., a parcela de R$ ______ vence em breve conforme acordo.', 'Dra., a parcela vence em [data] conforme o acordo firmado.', 'Dra., a parcela de R$ XX.XXX,XX vence conforme o acordo.', 'Dra., a parcela de <valor> vence conforme o acordo firmado.', 'Dra., a parcela vence em __/__/____ conforme o acordo firmado.']) {
    assert.equal(validarMensagem(m).ok, false, m);
  }
  assert.equal(validarMensagem('Dra., a parcela de R$ 1.700,00 vence em 16/11/2026, conforme o acordo.').ok, true);
});

// Volta 2 da critica cega.
test('B2/B4/B5: fronteira do CPF pontuado e lacunas curtas', () => {
  assert.equal(validarMensagem('Dra., o protocolo 1234.567.890-123 foi registrado no sistema da Ordem.').ok, true);
  assert.equal(validarMensagem('Dra., a parcela de R$ __ vence em 16/11/2026, conforme o acordo.').ok, false);
  assert.equal(validarMensagem('Dra., o pagamento vence em XX/XX/XX, conforme o acordo firmado.').ok, false);
});

test('B1/B3: comportamentos mantidos de proposito', () => {
  // B1: numero no formato de CPF e barrado mesmo com digito verificador errado (prudencia com dado pessoal)
  assert.equal(validarMensagem('Dra., o documento 111.111.111-11 consta no acordo firmado conosco.').ok, false);
  // B3 (licao L-003): titulo de agrupamento automatico nao e quebra, mas sempre pede confirmacao humana
  const r = classificarQuebra({ prefixo: 'REN', vencimento: '2026-04-09', historico: 'TÍTULO GERADO AUTOMATICAMENTE' }, '2026-11-19');
  assert.deepEqual([r.quebra, r.confirmar], [false, true]);
});

// ---- Volta 3 (19/11/2026): decisao do residuo, minuta nomeada e licoes do caso C084 ----
import { conferirEncerramento, confrontarFontes } from '../src/motor.mjs';
import { minutaProposta as mp3, minutaEncerramento as me3, validarMensagem as vm3 } from '../src/mensagens.mjs';
const ditcoz = JSON.parse(readFileSync(new URL('../dados/simulacao-WA-90001.json', import.meta.url), 'utf8'));

test('C1: residuo de anuidades apos bloqueio judicial nao e quebra (titular, 19/11/2026)', () => {
  const h = 'CONCEDIDO DESCONTO DE R$ 5.391,61 REFERENTE A BLOQUEIO JUDICIAL, CONFORME MEMORANDO 4.680/2026';
  const r = classificarQuebra({ prefixo: 'REN', vencimento: '2026-09-11', historico: h }, '2026-11-19');
  assert.equal(r.quebra, false); assert.equal(r.confirmar, true, 'dois regimes abertos: escolha humana'); assert.match(r.motivo, /bloqueio judicial/);
  // sem a mencao ao bloqueio, o mesmo titulo vencido continua sendo quebra a confirmar
  assert.equal(classificarQuebra({ prefixo: 'REN', vencimento: '2026-09-11', historico: 'PARCELA 4/6' }, '2026-11-19').quebra, true);
  assert.equal(regras.residuo_bloqueio_judicial.status, 'OWNER'); assert.equal(regras.residuo_bloqueio_judicial.regime, 'refis');
});

test('C2: caso WA-90001 — classificador e motor chegam aos mesmos grupos e valores', () => {
  const p = proporAcordo(ditcoz, regras);
  const q = p.grupos.find((g) => g.regime === 'quebra'); const r = p.grupos.find((g) => g.regime === 'refis');
  assert.deepEqual(q.titulos, ['REN-000935596']); assert.deepEqual(r.titulos, ['REN-001010033', 'UNI-2025']);
  assert.equal(q.atualizado, 225156); assert.equal(r.atualizado, 166478);
  const tot = (id) => p.grupos.flatMap((g) => g.opcoes).find((o) => o.id === id);
  assert.equal(tot('quebra_boleto').total, 225156); assert.equal(tot('quebra_cartao').total, 192553, 'L-095: principal + 50% da correcao');
  assert.equal(tot('refis_100_boleto').total, tot('refis_100_cartao').total); assert.equal(tot('refis_100_boleto').total, 147261); assert.equal(tot('refis_90_boleto').total, 151301); assert.equal(tot('refis_80_boleto').total, 152988);
  assert.equal(tot('quebra_boleto').honorarios, 22516); assert.equal(p.custas_honorarios.custas, 0, 'custas ja ressarcidas em 04/10/2024');
  assert.equal(p.alertas.some((a) => a.tipo === 'custas_nao_informadas'), false);
  assert.equal(p.alertas.some((a) => a.tipo === 'indicio_prescricao'), false);
  assert.deepEqual(p.fora_do_acordo_detalhe.map((f) => [f.id, f.atualizado, f.exercicio]), [['UNI-2026', 106927, 2026]]);
  // o titulo marcado como REFIS na entrada e o que o classificador devolve para o historico registrado
  const res = ditcoz.titulos.find((t) => t.id === 'REN-001010033');
  assert.equal(classificarQuebra({ prefixo: 'REN', vencimento: res.vencimento, historico: res.historico }, ditcoz.data).quebra, res.quebra);
});

test('C3: minuta nomeia cada grupo, comeca pela execucao e nao afirma o que nao foi conferido', () => {
  const { custas_ressarcidas: _r, ...valterGuia } = ditcoz; // caminho da guia: custas cobradas
  const p = proporAcordo(valterGuia, regras);
  const m = mp3({ tratamento: 'Dr.', nome: 'Ditcoz', processo: 'nº 0911886-32.2020.4.05.8200', proposta: p, saudacao: 'boa tarde.', consultadoEm: '2026-11-19' });
  assert.equal(vm3(m).ok, true, vm3(m).erros.join());
  assert.ok(m.indexOf('1) Na execução: saldo do acordo de 2024 (anuidades de 2015 a 2019)') > 0, m);
  assert.ok(m.indexOf('1) Na execução') < m.indexOf('2) Fora desta execução: resíduo das anuidades de 2020 a 2024 e anuidade de 2025'), 'execucao vem primeiro');
  assert.match(m, /em consulta de 19\/11\/2026/); assert.match(m, /custas da distribuição da execução, de R\$ 16,60/);
  assert.match(m, /boleto em até 6x: R\$ 2\.251,56/); assert.match(m, /boleto único \(à vista, com opção de PIX\): R\$ 1\.925,53 — sem juros e multa e com 50% de desconto na correção/); assert.match(m, /anuidade de 2026 em aberto \(R\$ 1\.069,27/);
  assert.match(m, /REFIS não se aplica a este valor/);
  assert.match(m, /cartão de crédito em até 12x: R\$ 1\.925,53 \(1ª de R\$ 160,47 e 11x de R\$ 160,46\) — sem juros e multa e com 50% de desconto na correção\n/);
  assert.match(m, /Total com honorários e custas: R\$ 2\.134,68 no boleto à vista; R\$ 2\.493,32 no boleto em até 6x; R\$ 2\.134,68 no cartão\./);
  assert.match(m, /18x: R\$ 1\.472,61 \(1ª de R\$ 81,84 e 17x de R\$ 81,81\) — 100% de desconto em juros e multa e 50% de desconto na correção, conforme o limite da bandeira do cartão/); assert.match(m, /4x: R\$ 1\.513,01 \(1ª de R\$ 378,26 e 3x de R\$ 378,25\)/);
  assert.match(m, /Se quiser incluí-la, informamos as condições\./);
  assert.throws(() => mp3({ tratamento: 'Dr.', nome: 'Ditcoz', processo: null, proposta: p, consultadoEm: '19/11/2026' }), /data invalida/);
  // sem em_execucao informado, a minuta nao diz "na execucao" nem "fora"
  const semInfo = { ...ditcoz, titulos: ditcoz.titulos.map(({ em_execucao, ...t }) => t) };
  const m2 = mp3({ tratamento: 'Dr.', nome: 'Ditcoz', processo: null, proposta: proporAcordo(semInfo, regras) });
  assert.doesNotMatch(m2, /Na execução|Fora desta execução/); assert.match(m2, /1\) Débitos: /);
  // observacao com termo vetado e barrada pelo validador
  const m3 = mp3({ tratamento: 'Dr.', nome: 'Ditcoz', processo: null, proposta: p, observacoes: ['Pedimos retorno urgente.'] });
  assert.equal(vm3(m3).ok, false);
});

test('C4: conferencia de encerramento reproduz o caso C084 (dois boletos, um em aberto, processo errado na peticao)', () => {
  const termo = { valor: 712995, processo: '0951795-68.2026.4.05.8201' };
  const boletos = [{ id: 'REN-001010898', valor: 542995, pago: true }, { id: 'REN-001010900', valor: 170000, pago: false }];
  const c = conferirEncerramento({ termo, boletos, peticao: { processo: '0953850-66.2021.4.05.8201' } });
  assert.equal(c.pode_peticionar, false); assert.equal(c.soma, 712995); assert.equal(c.n_boletos, 2); assert.equal(c.pagos, 1);
  assert.deepEqual(c.pendencias.map((x) => x.tipo), ['boleto_em_aberto', 'processo_divergente']);
  assert.deepEqual(c.avisos.map((x) => x.tipo), ['mais_de_um_boleto']);
  assert.throws(() => conferirEncerramento({ termo: { valor: 10000, processo: '1' }, boletos: [{ id: 'A', valor: 5000, pago: true }, { id: 'A', valor: 5000, pago: true }] }), /repetido/);
  const comTaxa = conferirEncerramento({ termo, boletos: [...boletos.map((b) => ({ ...b, pago: true })), { id: 'TXA-001011582', valor: 30169, pago: true, tipo: 'honorarios_custas' }], peticao: { processo: termo.processo } });
  assert.equal(comTaxa.pode_peticionar, true); assert.equal(comTaxa.soma, 712995); assert.equal(comTaxa.n_boletos, 2);
  assert.equal(conferirEncerramento({ termo, boletos: [...boletos.map((b) => ({ ...b, pago: true })), { id: 'TXA', valor: 30169, pago: false, tipo: 'honorarios_custas' }] }).pode_peticionar, false, 'boleto de honorarios em aberto impede');
  assert.deepEqual(conferirEncerramento({ termo, boletos: boletos.map((b) => ({ ...b, pago: true })) }).avisos.map((x) => x.tipo), ['mais_de_um_boleto', 'processo_nao_conferido']);
  const ok = conferirEncerramento({ termo, boletos: boletos.map((b) => ({ ...b, pago: true })), peticao: { processo: '09517956820264058201' } });
  assert.equal(ok.pode_peticionar, true); assert.equal(ok.pendencias.length, 0);
  const falta = conferirEncerramento({ termo, boletos: [{ id: 'a', valor: 542995, pago: true }] });
  assert.deepEqual(falta.pendencias.map((x) => x.tipo), ['soma_difere_do_termo']); assert.deepEqual(falta.avisos.map((x) => x.tipo), ['processo_nao_conferido']);
  assert.equal(conferirEncerramento({ termo, boletos: boletos.map((b) => ({ ...b, pago: true })), peticao: { processo: '' } }).pode_peticionar, false);
  assert.throws(() => conferirEncerramento({ termo, boletos: [] }), /boletos/);
  assert.throws(() => conferirEncerramento({ termo: { valor: 7129.95 }, boletos }), /termo/);
  assert.throws(() => conferirEncerramento({ termo, boletos: [{ id: 'a', valor: 100, pago: 'sim' }] }), /boleto invalido/);
});

test('C5: confronto de fontes mede a diferenca e nao escolhe a base', () => {
  const c = confrontarFontes([{ fonte: 'CDA 395 (09/06/2026)', valor: 1014668 }, { fonte: 'Protheus (11/2026)', valor: 821509 }]);
  assert.equal(c.resultado, 'DIVERGE'); assert.equal(c.diferenca, 193159); assert.equal('base' in c, false);
  assert.equal(confrontarFontes([{ fonte: 'peticao 17/07/2026', valor: 216265 }, { fonte: 'Protheus 19/11/2026', valor: 225156 }], 0.05).resultado, 'COERENTE');
  assert.equal(confrontarFontes([{ fonte: 'a', valor: 10000 }, { fonte: 'b', valor: 10200 }]).resultado, 'COERENTE');
  assert.equal(confrontarFontes([{ fonte: 'a', valor: 10000 }, { fonte: 'b', valor: 10300 }]).resultado, 'DIVERGE');
  assert.throws(() => confrontarFontes([{ fonte: 'a', valor: 1 }]), /duas fontes/);
});

test('C6: minuta de encerramento com dois boletos diz quantos sao, qual foi pago e qual esta em aberto', () => {
  const e = me3({ tratamento: 'Dra.', nome: 'Risotuwo', processo: 'nº 0951795-68.2026.4.05.8201', dataExtincao: '12/11/2026', dataDesbloqueio: '13/11/2026', consultadoEm: '19/11/2026',
    pendencia: { valor: 170000, vencimento: '16/11/2026', referencia: 'anuidades de 2024 e 2025' },
    boletos: [{ valor: 542995, pago: true, vencimento: '16/11/2026' }, { valor: 170000, pago: false, vencimento: '16/11/2026' }] });
  assert.equal(vm3(e).ok, true, vm3(e).erros.join());
  assert.match(e, /O acordo de R\$ 7\.129,95 foi emitido em 2 boletos, todos com vencimento em 16\/11\/2026: R\$ 5\.429,95 e R\$ 1\.700,00\./);
  assert.match(e, /consta pago o de R\$ 5\.429,95 e em aberto o de R\$ 1\.700,00 \(anuidades de 2024 e 2025\)/);
  assert.match(e, /comprovante/);
});

test('C7: minuta de encerramento com varios boletos nao quebra quando todos estao pagos nem inventa vencimento comum', () => {
  const base = { tratamento: 'Dr.', nome: 'Ditcoz', processo: 'nº 0911886-32.2020.4.05.8200', dataExtincao: '01/12/2026', dataDesbloqueio: null, consultadoEm: '02/12/2026' };
  const pagos = me3({ ...base, boletos: [{ valor: 100000, pago: true }, { valor: 200000, pago: true }] });
  assert.equal(vm3(pagos).ok, true, vm3(pagos).erros.join());
  assert.match(pagos, /emitido em 2 boletos: R\$ 1\.000,00 e R\$ 2\.000,00\./); assert.match(pagos, /todos constam pagos/);
  assert.doesNotMatch(pagos, /em aberto|comprovante|todos com vencimento/);
  const dif = me3({ ...base, pendencia: { valor: 200000, vencimento: '10/12/2026' }, boletos: [{ valor: 100000, pago: true, vencimento: '05/12/2026' }, { valor: 200000, pago: false, vencimento: '10/12/2026' }] });
  assert.doesNotMatch(dif, /todos com vencimento/); assert.match(dif, /consta pago o de R\$ 1\.000,00 e em aberto o de R\$ 2\.000,00\./);
  const nenhum = me3({ ...base, boletos: [{ valor: 100000, pago: false }, { valor: 200000, pago: false }] });
  assert.match(nenhum, /constam em aberto os de R\$ 1\.000,00 e R\$ 2\.000,00\./); assert.equal(vm3(nenhum).ok, true);
});

test('C8: titulo REN sem saldo nao e quebra; historico com bloqueio e agrupamento mantem a confirmacao', () => {
  assert.equal(classificarQuebra({ prefixo: 'REN', vencimento: '2024-07-21', saldo: 0 }, '2026-11-19').quebra, false);
  assert.equal(classificarQuebra({ prefixo: 'REN', vencimento: '2024-07-21', saldo: '0.00' }, '2026-11-19').quebra, false);
  assert.equal(classificarQuebra({ prefixo: 'REN', vencimento: '2024-07-21', saldo: 188246 }, '2026-11-19').quebra, true);
  assert.equal(classificarQuebra({ prefixo: 'REN', vencimento: '2025-10-23', historico: 'TITULO GERADO - BLOQUEIO JUDICIAL' }, '2026-11-19').confirmar, true);
});

import { conferirContato } from '../src/motor.mjs';
test('C9: conferencia do contato compara o fim do numero e nao acusa fraude', () => {
  assert.equal(conferirContato('5583900000015', ['(83)90000-0015']).resultado, 'CONFERE');
  assert.equal(conferirContato('558396497071', ['(83)90000-0015']).resultado, 'CONFERE', 'sem o nono digito');
  const n = conferirContato('5583988889655', ['(83)90000-0015', '(83)90000-0014', '(83)3000-0013']);
  assert.equal(n.resultado, 'NAO_CONFERE'); assert.match(n.texto, /confirmar a identidade/);
  assert.equal(conferirContato('5583988889655', []).resultado, 'SEM_CADASTRO');
  assert.equal(conferirContato('5583988889655', ['', null]).resultado, 'SEM_CADASTRO');
  assert.throws(() => conferirContato('123', ['(83)90000-0015']), /invalido/);
});

test('C10: custas ja ressarcidas no acordo anterior nao sao cobradas de novo (caso WA-90001, 23/11/2026)', () => {
  const p = proporAcordo(ditcoz, regras);
  assert.equal(p.custas_honorarios.custas, 0);
  assert.deepEqual(p.custas_honorarios.custas_ressarcidas, { titulo: ditcoz.custas_ressarcidas.titulo, data: '2024-10-04', valor: 1660 });
  assert.ok(p.alertas.some((a) => a.tipo === 'custas_ja_ressarcidas'));
  assert.equal(p.alertas.some((a) => a.tipo === 'custas_nao_informadas'), false);
  const m = mp3({ tratamento: 'Dr.', nome: 'Ditcoz', processo: 'nº 0911886-32.2020.4.05.8200', proposta: p, saudacao: 'bom dia.', consultadoEm: '2026-11-23' });
  assert.equal(vm3(m).ok, true, vm3(m).erros.join());
  assert.match(m, /Total com honorários: R\$ 2\.118,08 no boleto à vista; R\$ 2\.476,72 no boleto em até 6x; R\$ 2\.118,08 no cartão\./);
  assert.match(m, /As custas da distribuição da execução \(R\$ 16,60\) já foram ressarcidas em 04\/10\/2024 e não serão cobradas de novo\./);
  assert.doesNotMatch(m, /honorários e custas:/);
  assert.throws(() => proporAcordo({ ...ditcoz, custas_ressarcidas: { titulo: 'x', data: '04/10/2024', valor: 1660 } }, regras), /custas_ressarcidas/);
  assert.throws(() => proporAcordo({ ...ditcoz, custas_pagas: 1700 }, regras), /difere de custas_pagas/);
  const { custas_ressarcidas, ...sem } = ditcoz;
  assert.equal(proporAcordo(sem, regras).custas_honorarios.custas, 1660, 'sem o registro, volta a cobrar a guia');
});

import { minutaPadrao } from '../src/mensagens.mjs';
const casoP = JSON.parse(readFileSync(new URL('../dados/proposta-WA-90001.json', import.meta.url), 'utf8'));
import { triarExecucoes } from '../src/motor.mjs';
const blocosP = (c) => triarExecucoes(c.execucoes, c.data).ativas.map((e) => ({ processo: e.processo, exercicios: e.exercicios, origem: e.origem, bloqueio: e.bloqueio, proposta: proporAcordo(e.entrada, regras) }));
const gerarP = (c) => minutaPadrao({ tratamento: c.tratamento, nome: c.nome, saudacao: c.saudacao, consultadoEm: c.data, blocos: blocosP(c) });

test('C11: padrao de 23/11 — uma secao por execucao, boleto e cartao, total com honorarios de 10%', () => {
  const refisP = structuredClone(casoP); refisP.saudacao = 'boa tarde. Obrigado pela confirmação.'; refisP.execucoes[1].entrada.titulos[0].quebra = false; refisP.execucoes[1].origem = 'Saldo após o valor bloqueado'; refisP.execucoes[1].pje.situacao = 'EM_CURSO'; delete refisP.execucoes[1].entrada.titulos[0].historico; // cenario hipotetico: segunda execucao em curso, residuo sem bloqueio
  const r = gerarP(refisP);
  assert.match(r.texto, /\*1\) Execução nº 0911886-94\.2020\.4\.05\.8200 — anuidades de 2015 a 2019\*/);
  assert.match(r.texto, /\*2\) Execução nº 0974079-56\.2025\.4\.05\.8201 — anuidades de 2020 a 2024\*/);
  assert.match(r.texto, /• Boleto em até 6x: \*R\$ 2\.476,72\* \(R\$ 2\.251,56 \+ honorários R\$ 225,16\)/);
  assert.match(r.texto, /• Boleto à vista: \*R\$ 2\.118,08\* \(R\$ 1\.925,53 \+ honorários R\$ 192,55\)/, 'L-088: a vista no valor do cartao');
  assert.match(r.texto, /• Cartão em até 12x, sem juros e multa e com 50% de desconto na correção: \*R\$ 2\.118,08\* \(R\$ 1\.925,53 \+ honorários R\$ 192,55\)/);
  assert.match(r.texto, /• Boleto à vista: \*R\$ 661,67\* \(R\$ 601,52 \+ honorários R\$ 60,15\)/, 'L-088 no REFIS');
  assert.match(r.texto, /• Boleto em até 4x: \*R\$ 667,18\*/); assert.match(r.texto, /• Boleto em até 6x: \*R\$ 669,99\*/);
  assert.match(r.texto, /• Cartão em até 18x, sem juros e multa e com 50% de desconto na correção \(conforme o limite da bandeira\): \*R\$ 661,67\* \(R\$ 601,52 \+ honorários R\$ 60,15\)/);
  assert.doesNotMatch(r.texto, /(?<![.\d])2025(?![.\d])|2026 em aberto|anuidade de 2026/, 'anuidades fora de execucao nao entram');
  assert.ok(r.texto.indexOf('Boleto à vista:') < r.texto.indexOf('Boleto em até 4x') && r.texto.indexOf('Boleto em até 6x') < r.texto.indexOf('Cartão em até 18x'), 'boletos antes do cartao');
  assert.match(r.texto, /As custas da execução das anuidades de 2015 a 2019 já foram ressarcidas à OAB\/PB em 04\/10\/2024, no acordo anterior, e não serão cobradas de novo\./);
  assert.match(r.texto, /ainda sem extrato nos autos; o valor que tiver sido bloqueado é abatido do saldo e os totais são recalculados antes da emissão do boleto/);
  assert.equal(vm3(r.texto).ok, true, vm3(r.texto).erros.join());
  // sem as custas da segunda execucao, a minuta nao esta pronta
  assert.equal(r.pronta, false); assert.deepEqual(r.pendencias.map((p) => p.tipo), ['custas_desconhecidas']);
  const completo = structuredClone(refisP); completo.execucoes[1].entrada.custas_pagas = 1000;
  const r2 = gerarP(completo);
  assert.equal(r2.pronta, true, JSON.stringify(r2.pendencias));
  assert.match(r2.texto, /• Boleto à vista: \*R\$ 671,67\* \(R\$ 601,52 \+ honorários R\$ 60,15 \+ custas R\$ 10,00\)/);
});

test('C12: o padrao recusa titulo fora de execucao, regimes misturados na mesma execucao e execucao incompleta', () => {
  const fora = structuredClone(casoP); fora.execucoes[0].entrada.titulos.push({ id: 'UNI-2025', principal: 85000, juros: 12607, multa: 1700, correcao: 4218, quebra: false, no_acordo: false, exercicio: 2025 });
  assert.throws(() => gerarP(fora), /so titulos em execucao/);
  const misto = structuredClone(casoP); misto.execucoes[0].entrada.titulos.push({ ...casoP.execucoes[1].entrada.titulos[0], quebra: false, historico: '' });
  assert.throws(() => gerarP(misto), /um unico regime/);
  const sem = structuredClone(casoP); delete sem.execucoes[0].origem;
  assert.throws(() => gerarP(sem), /exercicios, origem e proposta/);
  assert.throws(() => minutaPadrao({ tratamento: 'Dr.', nome: 'X', saudacao: 'oi.', consultadoEm: '2026-11-23', blocos: [] }), /ao menos uma/);
  // chamada direta ao padrao sem numero de processo continua gerando a pendencia
  const pb = proporAcordo(casoP.execucoes[0].entrada, regras);
  const semNum = minutaPadrao({ tratamento: 'Dr.', nome: 'X', saudacao: 'oi.', consultadoEm: '2026-11-23', blocos: [{ processo: null, exercicios: '2015 a 2019', origem: 'Saldo', proposta: pb }] });
  assert.deepEqual(semNum.pendencias.map((p) => p.tipo), ['processo_sem_numero']);
  const urg = structuredClone(casoP); urg.saudacao = 'boa tarde. Assunto urgente.';
  assert.equal(gerarP(urg).pronta, false, 'termo vetado bloqueia o envio');
});

test('C13: cartao da quebra sem dispensa de correcao continua dizendo "sem juros e multa", nunca "desconto"', () => {
  // sem o desconto na correcao (como antes da L-095): o texto diz "sem juros e multa", sem falar em desconto
  const r = structuredClone(regras); for (const o of r.quebra.opcoes) delete o.desconto_correcao;
  const p = proporAcordo({ data: '2026-11-23', titulos: [{ id: 'REN-X', principal: 10000, juros: 1000, multa: 100, correcao: 200, quebra: true, em_execucao: true }] }, r);
  const m = mp3({ tratamento: 'Dr.', nome: 'X', processo: null, proposta: p });
  assert.match(m, /cartão de crédito em até 12x: R\$ 102,00 \(12x de R\$ 8,50\) — sem juros e multa\n/);
  assert.doesNotMatch(m, /% de desconto/);
});

test('C14: caso WA-90001 — a execucao de 2020 a 2024 foi extinta por pagamento (PJe, sentenca 179576925) e sai da proposta', () => {
  const r = gerarP(casoP);
  assert.match(r.texto, /^Dr\. Ditcoz, boa tarde\.\nSegue a proposta para a execução de anuidades em seu nome/);
  assert.match(r.texto, /\*1\) Execução nº 0911886-94\.2020\.4\.05\.8200 — anuidades de 2015 a 2019\*/);
  assert.doesNotMatch(r.texto, /2020 a 2024|0974079|629,53|599,06|\*2\)/, 'execucao extinta nao entra');
  assert.match(r.texto, /Qual opção prefere\?$/);
  assert.equal(vm3(r.texto).ok, true); assert.equal(r.pronta, true, JSON.stringify(r.pendencias));
  const t = triarExecucoes(casoP.execucoes, casoP.data);
  assert.deepEqual(t.excluidas.map((x) => x.processo), ['0974079-07.2025.4.05.8201']);
  assert.deepEqual(t.avisos.map((a) => a.tipo), ['residuo_e_honorarios_repassados']);
  // o bloqueio da CDA foi repartido 90/5/5: o "residuo" do Protheus e a parte repassada aos procuradores
  const pj = casoP.execucoes[1].pje; const rb = pj.reparticao_bloqueio;
  assert.equal(rb.oab_pb + rb.procuradores[0] + rb.procuradores[1], pj.cda.total);
  assert.equal(pj.bloqueio_total, pj.cda.total);
});

test('C15: sem leitura dos autos no PJe no dia do atendimento nao ha minuta (regra de 23/11/2026, L-037)', () => {
  const sem = structuredClone(casoP); delete sem.execucoes[0].pje;
  assert.throws(() => gerarP(sem), /autos do PJe nao consultados/);
  const vazio = structuredClone(casoP); vazio.execucoes[0].pje.documentos_lidos = [];
  assert.throws(() => gerarP(vazio), /autos do PJe nao consultados/);
  const velho = structuredClone(casoP); velho.execucoes[0].pje.consultado_em = '2026-11-19';
  assert.throws(() => gerarP(velho), /nao no dia do atendimento/);
  const semNum = structuredClone(casoP); semNum.execucoes[0].processo = null;
  assert.throws(() => gerarP(semNum), /numero do processo ausente/);
  const extSemSent = structuredClone(casoP); delete extSemSent.execucoes[1].pje.sentenca;
  assert.throws(() => gerarP(extSemSent), /extincao sem sentenca/);
  const todas = structuredClone(casoP); todas.execucoes[0].pje = { ...todas.execucoes[1].pje };
  assert.throws(() => gerarP(todas), /nenhuma execucao em curso/);
  const sit = structuredClone(casoP); sit.execucoes[0].pje.situacao = 'ATIVA';
  assert.throws(() => gerarP(sit), /situacao do PJe invalida/);
});

test('C16: padrao direto de 23/11 13h52 — diz o que e devido, o total de cada meio e conduz ao cartao com extincao', async () => {
  const { gerar } = await import('../scripts/proposta.mjs');
  const r = gerar(casoP);
  assert.equal(r.pronta, true, JSON.stringify(r.pendencias));
  assert.match(r.texto, /encerrar a Execução nº 0911886-94\.2020\.4\.05\.8200 \(anuidades de 2015 a 2019\)/);
  assert.match(r.texto, /Parcelas 04 a 06 do acordo de 2024, não pagas: \*R\$ 2\.251,56\*\nR\$ 1\.882,46 de anuidades \+ R\$ 245,32 de juros \+ R\$ 37,64 de multa \+ R\$ 86,14 de correção\./);
  assert.match(r.texto, /\*Opção 1 — Cartão de crédito \(a mais vantajosa\)\*\nTotal para quitar: \*R\$ 2\.118,08\*\n• Anuidades: R\$ 1\.925,53 em até 12x no cartão \(1ª de R\$ 160,47 e 11x de R\$ 160,46\)\n• Honorários \(10%\): R\$ 192,55, em link de cartão separado, com vencimento na data da 1ª parcela \(não entram no parcelamento\)/);
  assert.match(r.texto, /R\$ 358,64 a menos que no boleto parcelado\./);
  assert.match(r.texto, /Total para quitar: \*R\$ 2\.118,08\*\n• Anuidades: R\$ 1\.925,53 à vista, em boleto único \(com opção de PIX\), no mesmo valor do cartão\n• Honorários \(10%\): R\$ 192,55, em boleto separado, com o mesmo vencimento/);
  assert.match(r.texto, /Total para quitar: \*R\$ 2\.476,72\*\n• Anuidades: R\$ 2\.251,56 em até 6x \(6x de R\$ 375,26\)\n• Honorários \(10%\): R\$ 225,16, em boleto separado, com vencimento na data da 1ª parcela \(não entram no parcelamento\)/);
  // licoes L-052 e L-054: cada opcao diz que e o total para quitar; bloqueio nao vira abatimento (conversao em renda nao e o padrao)
  assert.doesNotMatch(r.texto, /abatido/);
  assert.match(r.texto, /requeremos o desbloqueio de qualquer valor que venha a ser bloqueado/);
  assert.ok(r.texto.indexOf('Cartão de crédito') < r.texto.indexOf('Opção 2 — Boleto'), 'cartao vem primeiro');
  assert.match(r.texto, /requeremos ao Juízo a extinção da execução/);
  assert.doesNotMatch(r.texto, /promet|garantimos|urgent/i);
  // as parcelas mostradas somam o total
  for (const [, a, n, b] of r.texto.matchAll(/1ª de R\$ ([\d.,]+) e (\d+)x de R\$ ([\d.,]+)/g)) {
    const c = (s) => Math.round(Number(s.replace(/\./g, '').replace(',', '.')) * 100);
    assert.ok([192553, 225156].includes(c(a) + Number(n) * c(b)), 'as parcelas somam so as anuidades, sem honorarios');
  }
  // cartao que nao for o mais barato nao pode ser apresentado como o mais vantajoso
  const { minutaDireta } = await import('../src/mensagens.mjs');
  const p = proporAcordo(casoP.execucoes[0].entrada, regras); const caro = structuredClone(p); caro.grupos[0].opcoes.find((o) => o.meio === 'cartao').total = 999999;
  assert.throws(() => minutaDireta({ tratamento: 'Dr.', nome: 'X', saudacao: 'oi.', consultadoEm: '2026-11-23', blocos: [{ processo: '1', exercicios: '2015 a 2019', origem: 'Saldo', proposta: caro }] }), /nao e a opcao mais vantajosa|mais barato que o cartao|valor do cartao/);
  // L-088: boleto a vista fora do valor do cartao e recusado (mutante: a vista com encargos, como antes)
  const vistaCara = structuredClone(p); vistaCara.grupos[0].opcoes.find((o) => o.meio === 'boleto' && o.max_parcelas === 1).total += 1;
  assert.throws(() => minutaDireta({ tratamento: 'Dr.', nome: 'X', saudacao: 'oi.', consultadoEm: '2026-11-23', blocos: [{ processo: '1', exercicios: '2015 a 2019', origem: 'Saldo', proposta: vistaCara }] }), /boleto a vista deve sair no valor do cartao \(L-088\)/);
  const { validarRegras: vr } = await import('../src/motor.mjs');
  const rv = structuredClone(regras); const ov = rv.quebra.opcoes.find((o) => o.id === 'quebra_boleto_vista'); ov.desconto_juros_multa = 0.9;
  assert.ok(vr(rv).some((e) => /L-088/.test(e)), 'regras: boleto a vista sem 100% de desconto em juros e multa e recusado');
  assert.deepEqual(vr(regras), [], 'regras vigentes validas');
  // L-094: a correcao (IPCA) nunca e dispensada, em nenhuma opcao (mutante: dispensa no cartao, no boleto a vista, no parcelado)
  for (const id of ['quebra_cartao', 'quebra_boleto_vista', 'quebra_boleto']) {
    const rp = structuredClone(regras); rp.quebra.opcoes.find((o) => o.id === id).dispensa_correcao = true;
    assert.ok(vr(rp).some((e) => /nunca e dispensada \(L-094\)/.test(e)), `regras: ${id} nao pode dispensar a correcao`);
  }
  const rr = structuredClone(regras); rr.refis.faixas[0].meios[0].dispensa_correcao = true;
  assert.ok(vr(rr).some((e) => /refis\.faixas\[0\].*nunca e dispensada \(L-094\)/.test(e)), 'regras: REFIS nao pode dispensar a correcao');
});

test('C17: residuo apos bloqueio judicial so e cobrado depois de conferida a reparticao; a parte dos procuradores nunca e cobrada (L-041)', () => {
  // mesma situacao do WA-90001, mas com a execucao ainda em curso: o residuo igual ao repasse sai, e a execucao fica sem o que cobrar
  const emCurso = structuredClone(casoP); emCurso.execucoes[1].pje.situacao = 'EM_CURSO';
  const t = triarExecucoes(emCurso.execucoes, emCurso.data);
  assert.deepEqual(t.ativas.map((e) => e.processo), ['0911886-32.2020.4.05.8200']);
  assert.match(t.excluidas[0].motivo, /repassada aos procuradores/);
  assert.equal(t.avisos[0].tipo, 'residuo_e_honorarios_repassados');
  // sem a reparticao lida nos autos, nao ha minuta
  const sem = structuredClone(emCurso); delete sem.execucoes[1].pje.reparticao_bloqueio;
  assert.throws(() => gerarP(sem), /sem a reparticao do bloqueio/);
  // residuo diferente do repasse continua sendo divida e entra na proposta
  const real = structuredClone(emCurso); real.execucoes[1].entrada.titulos[0].principal = 120000;
  const t2 = triarExecucoes(real.execucoes, real.data);
  assert.equal(t2.ativas.length, 2); assert.equal(t2.avisos.length, 0);
  // execucao extinta com outro titulo aberto (sem bloqueio): sai da proposta e o titulo vai ao Financeiro
  const ext = structuredClone(casoP); ext.execucoes[1].entrada.titulos[0].principal = 120000;
  const t3 = triarExecucoes(ext.execucoes, ext.data);
  assert.deepEqual(t3.avisos.map((a) => a.tipo), ['titulo_aberto_em_execucao_extinta']);
  assert.deepEqual(t3.excluidas.map((x) => x.processo), ['0974079-07.2025.4.05.8201']);
});

// L-094: titulo reagrupado (principal_original < principal) precisa de correcao_original (o IPCA ja capitalizado),
// senao o motor trava em correcao_original_ausente. A fixture real nao traz esse dado (CDA sem memorial do IPCA):
// os testes que precisam da minuta pronta declaram correcao_original 0 (sintetico, so para o teste).
const comCorrecaoOriginal = (c, v = 0) => { const k = structuredClone(c); for (const e of k.execucoes) for (const t of e.entrada.titulos) if (t.principal_original !== undefined && t.correcao_original === undefined) t.correcao_original = v; return k; };

test('C18: teste real C-90007 (Bivizawh, 23/11/2026) — quebra do acordo de 2024, custas da GRU, bloqueio em curso', async () => {
  const { gerar } = await import('../scripts/proposta.mjs');
  const c = JSON.parse(readFileSync(new URL('../dados/proposta-C-90007.json', import.meta.url), 'utf8'));
  const r = gerar(c);
  assert.equal(r.texto.trimEnd(), readFileSync(new URL('../docs/MINUTA-PROPOSTA-C-90007-L095.txt', import.meta.url), 'utf8').trimEnd());
  // acordo de 2024: 1a parcela de R$ 3.263,47 paga + 5 de R$ 3.263,44 = CDA 029/2023
  assert.equal(326347 + 5 * 326344, c.execucoes[0].pje.cda.total);
  const t = c.execucoes[0].entrada.titulos[0];
  assert.match(r.texto, /\*R\$ 22\.391,37\*/); assert.equal(t.principal + t.juros + t.multa + t.correcao, 2239137);
  assert.match(r.texto, /\*R\$ 20\.399,37\*\n• Anuidades: R\$ 18\.455,88 em até 12x no cartão \(12x de R\$ 1\.537,99\)/);
  assert.match(r.texto, /\*R\$ 24\.728,41\*\n• Anuidades: R\$ 22\.391,37 em até 6x/);
  assert.match(r.texto, /Total para quitar: \*R\$ 20\.399,37\*\n• Anuidades: R\$ 18\.455,88 à vista, em boleto único/, 'L-088');
  // L-095: o cartao e o boleto unico tiram 50% da correcao (R$ 17.962,98 de principal + R$ 492,90 de IPCA)
  assert.equal(t.principal + Math.round(t.correcao / 2), 1845588); assert.match(r.texto, /Sem juros e multa e com 50% de desconto na correção: R\$ 4\.329,04 a menos/); assert.doesNotMatch(r.texto, /Sem juros, multa e correção/);
  assert.match(r.texto, /R\$ 2\.337,04 \(R\$ 2\.239,14 de honorários \+ R\$ 97,90 de custas\), em boleto separado, com vencimento na data da 1ª parcela/);
  assert.match(r.texto, /05\/11\/2026 a 04\/12\/2026/);
  assert.doesNotMatch(r.texto, /2023 em aberto|anuidade de 202[456]|752,98|60,00/);
  // os encargos capitalizados no reagrupamento de 26/06/2025 ficam visiveis para a decisao do titular
  assert.equal(t.principal - 5 * 326344, 164578);
});

test('C19: C-90007 sem as 11 RE — discriminacao por anuidade fecha com o total e a mensagem nao fala em prescricao', async () => {
  const { gerar } = await import('../scripts/proposta.mjs');
  const real = JSON.parse(readFileSync(new URL('../dados/proposta-C-90007-sem-RE.json', import.meta.url), 'utf8'));
  // L-094: sem o IPCA ja capitalizado no reagrupamento, a minuta real nao fica pronta
  const r0 = gerar(real); assert.equal(r0.pronta, false); assert.ok(r0.pendencias.some((p) => p.tipo === 'correcao_original_ausente'));
  const c = comCorrecaoOriginal(real);
  const r = gerar(c);
  assert.equal(r.pronta, true, JSON.stringify(r.pendencias));
  assert.equal(r.texto.trimEnd(), readFileSync(new URL('../docs/MINUTA-PROPOSTA-C-90007-sem-RE-L095-teste.txt', import.meta.url), 'utf8').trimEnd());
  assert.doesNotMatch(r.texto, /prescri|RE 2018|parcelamento de 2018/i);
  assert.match(r.texto, /• Anuidade 2018: R\$ 1\.799,23 \(valor original R\$ 666,67\)\n• Anuidade 2019: R\$ 1\.648,25 \(valor original R\$ 666,67\)\n• Anuidade 2020: R\$ 1\.572,04 \(valor original R\$ 708,33\)/);
  // SIGA (L-050): o principal do QA 2025 traz encargos; o cartao usa o valor original das anuidades (R$ 4.150,00 x 5/6)
  assert.match(r.texto, /Composição do total: R\$ 3\.458,33 de valor original das anuidades \+ R\$ 4\.046,61 de juros, multa e correção\./);
  assert.match(r.texto, /Total para quitar: \*R\$ 4\.083,79\*/); assert.match(r.texto, /Total para quitar: \*R\$ 8\.353,33\*/);
  assert.equal([...r.texto.matchAll(/Total para quitar: \*R\$ 4\.083,79\*/g)].length, 2, 'L-088: cartao e boleto a vista no mesmo valor');
  const sg = c.execucoes[0].siga; assert.equal(sg.acordo_2024.valor_original_parcela_1 + 5 * sg.acordo_2024.valor_original_parcelas_2_6, 415000 + 11 * sg.re_2018.valor_original_parcela);
  assert.equal(Math.round(415000 * 5 / 6), c.execucoes[0].entrada.titulos[0].principal_original);
  const orig = structuredClone(c); orig.execucoes[0].discriminacao[0].original += 1;
  assert.throws(() => gerar(orig), /valor original soma/);
  const inval = structuredClone(c); inval.execucoes[0].entrada.titulos[0].principal_original = 99999999;
  assert.throws(() => gerar(inval), /principal_original/);
  // cada componente e a parte das anuidades na CDA (R$ 6.562,87 de R$ 19.580,67) aplicada ao REN 000918986
  const t = c.execucoes[0].entrada.titulos[0]; const f = 656287 / 1958067;
  assert.deepEqual([t.principal, t.juros, t.multa, t.correcao], [1796298, 308334, 35925, 98580].map((v) => Math.round(v * f)));
  // discriminacao que nao fecha com o total e recusada
  const ruim = structuredClone(c); ruim.execucoes[0].discriminacao[0].valor += 1;
  assert.throws(() => gerar(ruim), /discriminacao soma/);
});

test('C20: cruzamento obrigatorio — sem SIGA, Cadastro ou Protheus do dia a proposta nao fica pronta (licao L-057)', async () => {
  const { gerar } = await import('../scripts/proposta.mjs');
  const base = comCorrecaoOriginal(JSON.parse(readFileSync(new URL('../dados/proposta-C-90007-sem-RE.json', import.meta.url), 'utf8')));
  assert.equal(gerar(base).pronta, true, 'caso completo fica pronto');
  const sem = structuredClone(base); delete sem.cruzamento;
  const r0 = gerar(sem); assert.equal(r0.pronta, false); assert.ok(r0.pendencias.some((p) => p.tipo === 'cruzamento_ausente'));
  for (const f of ['siga', 'cadastro', 'protheus']) {
    const falta = structuredClone(base); delete falta.cruzamento[f];
    const r = gerar(falta); assert.equal(r.pronta, false, `sem ${f}`); assert.ok(r.pendencias.some((p) => p.tipo === 'cruzamento_incompleto' && p.texto.includes(f)), `pendencia de ${f}`);
    const velho = structuredClone(base); velho.cruzamento[f].consultado_em = '2026-11-20';
    assert.ok(gerar(velho).pendencias.some((p) => p.tipo === 'cruzamento_desatualizado'), `${f} desatualizado`);
    const vazio = structuredClone(base); vazio.cruzamento[f].resumo = ' ';
    assert.equal(gerar(vazio).pronta, false, `${f} sem resumo`);
  }
  const semSit = structuredClone(base); delete semSit.cruzamento.cadastro.situacao;
  assert.equal(gerar(semSit).pronta, false, 'cadastro sem situacao');
});

test('C27: L-104 (titular, 28/11/2026) — SIGA so por gatilho e Gerador obrigatorio, a partir de 28/11/2026', async () => {
  const { conferirCruzamento } = await import('../src/motor.mjs');
  const d = '2026-11-28';
  const fonte = (x = {}) => ({ consultado_em: d, resumo: 'lido no dia, sem divergencia', ...x });
  const base = () => ({ cadastro: fonte({ situacao: 'REGULAR' }), protheus: fonte(), gerador: fonte({ acordos_vigentes: [] }), siga_dispensado: { motivo: 'sem quebra nos titulos e sem duvida de composicao' } });
  const ex = (quebra) => [{ entrada: { titulos: [{ id: 'UNI-1', quebra }] } }];
  assert.deepEqual(conferirCruzamento(base(), d, ex(false)), [], 'sem gatilho, SIGA dispensado com motivo');
  const semMotivo = base(); delete semMotivo.siga_dispensado;
  assert.ok(conferirCruzamento(semMotivo, d, ex(false)).some((p) => p.tipo === 'cruzamento_incompleto' && p.texto.includes('siga_dispensado')));
  const q = conferirCruzamento(base(), d, ex(true));
  assert.ok(q.some((p) => p.tipo === 'siga_exigido'), 'titulo de quebra exige SIGA');
  assert.ok(q.some((p) => p.texto.includes('fonte siga nao consultada')));
  const g = base(); g.protheus.gatilho_siga = 'renegociacao sem composicao clara';
  assert.ok(conferirCruzamento(g, d, ex(false)).some((p) => p.tipo === 'siga_exigido'), 'gatilho do Protheus exige SIGA');
  const comSiga = base(); comSiga.siga = fonte();
  assert.deepEqual(conferirCruzamento(comSiga, d, ex(true)), [], 'quebra com SIGA do dia fecha');
  const semGer = base(); delete semGer.gerador;
  assert.ok(conferirCruzamento(semGer, d, ex(false)).some((p) => p.texto.includes('fonte gerador nao consultada')));
  const lista = base(); delete lista.gerador.acordos_vigentes;
  assert.ok(conferirCruzamento(lista, d, ex(false)).some((p) => p.texto.includes('acordos_vigentes')));
  const aco = base(); aco.gerador.acordos_vigentes = ['ACO-00188 (termo de 27/11/2026)'];
  assert.ok(conferirCruzamento(aco, d, ex(false)).some((p) => p.tipo === 'acordo_ja_formalizado' && p.texto.includes('ACO-00188')));
  const antigo = base(); for (const k of ['cadastro', 'protheus', 'gerador']) antigo[k].consultado_em = '2026-11-27';
  assert.ok(conferirCruzamento(antigo, '2026-11-27', ex(false)).some((p) => p.texto.includes('fonte siga nao consultada')), 'casos anteriores seguem a regra das tres fontes');
});

test('C28: L-105 (titular, 28/11/2026) — Protheus so por gatilho quando o Cadastro foi lido pelo script', async () => {
  const { conferirCruzamento, gatilhosProtheus } = await import('../src/motor.mjs');
  const d = '2026-11-28';
  const fonte = (x = {}) => ({ consultado_em: d, resumo: 'lido no dia, sem divergencia', ...x });
  const base = () => ({ cadastro: fonte({ situacao: 'REGULAR', leitura: 'script', avisos: [], tipos: ['PARCELA UNICA ADVOGADO'] }), gerador: fonte({ acordos_vigentes: [] }),
    siga_dispensado: { motivo: 'sem quebra nos titulos e sem duvida de composicao' }, protheus_dispensado: { motivo: 'Cadastro pelo script, so anuidades, sem aviso' } });
  const ex = (quebra) => [{ entrada: { titulos: [{ id: 'UNI-2019-00', quebra }] } }];
  assert.deepEqual(conferirCruzamento(base(), d, ex(false)), [], 'sem gatilho, Protheus dispensado com motivo');
  const semMotivo = base(); delete semMotivo.protheus_dispensado;
  assert.ok(conferirCruzamento(semMotivo, d, ex(false)).some((p) => p.texto.includes('protheus_dispensado')));
  const manual = base(); manual.cadastro.leitura = 'manual';
  assert.ok(conferirCruzamento(manual, d, ex(false)).some((p) => p.tipo === 'protheus_exigido'), 'leitura manual do Cadastro exige Protheus');
  const aviso = base(); aviso.cadastro.avisos = ['total difere'];
  assert.ok(conferirCruzamento(aviso, d, ex(false)).some((p) => p.tipo === 'protheus_exigido'));
  const ren = base(); ren.cadastro.tipos = ['PARCELA UNICA ADVOGADO', 'RENEGOCIACAO'];
  assert.ok(gatilhosProtheus(ren, ex(false)).some((x) => x.includes('RENEGOCIACAO')), 'renegociacao exige Protheus');
  const ag = base(); ag.gatilho_protheus = 'bloqueio judicial nos autos';
  assert.ok(conferirCruzamento(ag, d, ex(false)).some((p) => p.tipo === 'protheus_exigido'));
  const comP = base(); comP.cadastro.tipos = ['RENEGOCIACAO']; comP.protheus = fonte();
  assert.deepEqual(conferirCruzamento(comP, d, ex(false)), [], 'gatilho com Protheus do dia fecha');
  const antigo = base(); for (const k of ['cadastro', 'gerador']) antigo[k].consultado_em = '2026-11-27';
  assert.ok(conferirCruzamento(antigo, '2026-11-27', ex(false)).some((p) => p.texto.includes('fonte protheus nao consultada')), 'casos anteriores seguem exigindo o Protheus');
});

test('C21: conferir o texto enviado contra a minuta vigente (licao L-055)', async () => {
  const { conferirEnvio } = await import('../scripts/conferir-envio.mjs');
  const { gerar } = await import('../scripts/proposta.mjs');
  const c = comCorrecaoOriginal(JSON.parse(readFileSync(new URL('../dados/proposta-C-90007-sem-RE.json', import.meta.url), 'utf8')));
  const vig = gerar(c).texto;
  assert.equal(conferirEnvio(c, vig.replace(/\*/g, '') + '\n\n').igual, true, 'formatacao do WhatsApp nao conta como divergencia');
  const velho = vig.replaceAll('R$ 4.083,79', 'R$ 6.720,64').replace(/\n\*Observações\*[\s\S]*?\n\n/, '\n\n');
  const r = conferirEnvio(c, velho);
  assert.equal(r.igual, false); assert.ok(r.valores_ausentes.includes('4.083,79')); assert.ok(r.valores_estranhos.includes('6.720,64'));
  assert.ok(r.so_vigente.some((x) => x.startsWith('Observações')), 'bloco Observacoes retirado e apontado');
});

test('C22: custas e honorarios fora do parcelamento — boleto ou link de cartao separado, com o vencimento da 1a parcela (titular, 25/11/2026)', async () => {
  const { gerar } = await import('../scripts/proposta.mjs');
  const { minutaDireta } = await import('../src/mensagens.mjs');
  const { validarRegras } = await import('../src/motor.mjs');
  const c = JSON.parse(readFileSync(new URL('../dados/proposta-C-90007.json', import.meta.url), 'utf8'));
  const r = gerar(c);
  // as parcelas de cada opcao somam so as anuidades; honorarios e custas ficam numa linha propria, fora do parcelamento
  const cent = (x) => Math.round(Number(x.replace(/\./g, '').replace(',', '.')) * 100);
  const linhas = r.texto.split('\n');
  const anu = linhas.filter((l) => l.startsWith('• Anuidades: '));
  const apart = linhas.filter((l) => l.startsWith('• Honorários'));
  assert.equal(anu.length, 3); assert.equal(apart.length, 3);
  for (const l of anu) {
    const total = cent(l.match(/Anuidades: R\$ ([\d.,]+)/)[1]);
    const m = l.match(/1ª de R\$ ([\d.,]+) e (\d+)x de R\$ ([\d.,]+)/); const ig = l.match(/\((\d+)x de R\$ ([\d.,]+)\)/);
    if (/à vista/.test(l)) { assert.equal(m, null, 'a vista nao tem parcelas'); continue; }
    if (m) assert.equal(cent(m[1]) + Number(m[2]) * cent(m[3]), total, 'parcelas = so anuidades');
    else assert.equal(Number(ig[1]) * cent(ig[2]), total, 'parcelas iguais = so anuidades');
  }
  assert.match(apart[0], /em link de cartão separado, com vencimento na data da 1ª parcela \(não entram no parcelamento\)/);
  assert.match(apart[1], /em boleto separado, com o mesmo vencimento$/);
  assert.match(apart[2], /em boleto separado, com vencimento na data da 1ª parcela \(não entram no parcelamento\)/);
  // total para quitar = anuidades + honorarios + custas
  const tq = [...r.texto.matchAll(/Total para quitar: \*R\$ ([\d.,]+)\*/g)].map((x) => cent(x[1]));
  const ap = apart.map((l) => cent(l.match(/: R\$ ([\d.,]+)/)[1]));
  const an = anu.map((l) => cent(l.match(/Anuidades: R\$ ([\d.,]+)/)[1]));
  assert.deepEqual(tq, [an[0] + ap[0], an[1] + ap[1], an[2] + ap[2]]);
  assert.equal(tq[0], tq[1], 'L-088: boleto a vista no valor do cartao');
  assert.doesNotMatch(r.texto, /Composição: .* de honorários/, 'honorarios nao aparecem somados a parcela');
  // a regra e obrigatoria: sem cobranca separada, regras e minuta sao recusadas
  const rg = JSON.parse(readFileSync(new URL('../regras.json', import.meta.url), 'utf8'));
  assert.deepEqual(validarRegras(rg), []);
  const junto = structuredClone(rg); junto.custas_honorarios.cobranca = 'junto';
  assert.ok(validarRegras(junto).some((e) => /cobranca/.test(e)));
  const p = proporAcordo(c.execucoes[0].entrada, rg); delete p.custas_honorarios.cobranca;
  assert.throws(() => minutaDireta({ tratamento: 'Dr.', nome: 'X', saudacao: 'oi.', consultadoEm: '2026-11-25', blocos: [{ processo: '1', exercicios: '2018 a 2022', origem: 'Saldo', proposta: p }] }), /cobranca das custas e honorarios/);
});

test('C23: caso Pikzuoti (90006, 25/11/2026) — localizacao de todas as execucoes, conciliacao do acordo anterior com os autos e acordo em curso', async () => {
  const { gerar } = await import('../scripts/proposta.mjs');
  const c = JSON.parse(readFileSync(new URL('../dados/proposta-PIKZUOTI-90006.json', import.meta.url), 'utf8'));
  const r = gerar(c);
  const tipos = (xs) => xs.map((x) => x.tipo);
  // parcela 01 e TXA pagas em cartao (comprovantes no doc 97515975) saem; 02 so tem a peticao da OAB/PB: decisao do titular
  assert.match(r.texto, /\*R\$ 9\.074,55\*/);
  assert.equal(r.avisos.filter((a) => a.tipo === 'titulo_pago_nos_autos').length, 3);
  assert.ok(tipos(r.pendencias).includes('titulo_reconhecido_pago_em_peticao'));
  assert.ok(r.avisos.some((a) => a.tipo === 'saldo_peticionado_diverge' && /10\.243,70/.test(a.texto)));
  // a execucao extinta com acordo em curso nao pede baixa ao Financeiro: avisa o acordo
  assert.ok(r.avisos.some((a) => a.tipo === 'acordo_em_curso' && /7 parcela/.test(a.texto)));
  assert.equal(r.avisos.some((a) => a.tipo === 'titulo_aberto_em_execucao_extinta'), false);
  // sem a 02 (decisao do titular de manter so 04-12) a minuta da R$ 8.135,72 e, sem o SIGA do dia, segue pendente
  const so = structuredClone(c); so.execucoes[0].entrada.titulos = so.execucoes[0].entrada.titulos.filter((t) => t.id !== 'REN-000561068-02');
  const r2 = gerar(so);
  assert.match(r2.texto, /\*R\$ 8\.135,72\*/);
  assert.deepEqual(tipos(r2.pendencias), ['cruzamento_desatualizado']);
  so.cruzamento.siga.consultado_em = '2026-11-25'; assert.equal(gerar(so).pronta, true);
  // execucao localizada e nao analisada trava; analisada e nao registrada tambem
  const falta = structuredClone(so); falta.cruzamento.execucoes_localizadas.push({ processo: '0000001-00.2026.4.05.8201', fontes: ['drive'] });
  assert.ok(tipos(gerar(falta).pendencias).includes('execucao_nao_analisada'));
  const semLoc = structuredClone(so); delete semLoc.cruzamento.execucoes_localizadas;
  assert.ok(tipos(gerar(semLoc).pendencias).includes('localizacao_ausente'));
  const umaFonte = structuredClone(so); umaFonte.cruzamento.varredura = ['protheus'];
  assert.ok(tipos(gerar(umaFonte).pendencias).includes('localizacao_incompleta'));
  // quebra sem conciliacao com os autos trava (regra vigente desde 25/11/2026)
  const semConc = structuredClone(so); delete semConc.execucoes[0].pje.pagamentos_autos;
  assert.ok(tipos(gerar(semConc).pendencias).includes('conciliacao_ausente'));
  // pagamento nos autos sem titulo correspondente trava
  const solto = structuredClone(so); solto.execucoes[0].pje.pagamentos_autos.push({ doc: 'x', data: '2020-01-10', valor: 39793, tipo: 'comprovante' });
  assert.ok(tipos(gerar(solto).pendencias).includes('pagamento_nos_autos_sem_titulo'));
  // comprovante menor que o principal do titulo e pagamento parcial: nao tira o titulo, trava para conferencia
  const parcial = structuredClone(c); parcial.execucoes[0].pje.pagamentos_autos[0].valor = 20000;
  const rp = gerar(parcial);
  assert.ok(tipos(rp.pendencias).includes('pagamento_parcial_nos_autos'));
  assert.equal(rp.avisos.some((a) => a.tipo === 'titulo_pago_nos_autos' && a.titulos[0] === 'REN-000561067-01'), false);
  // registros malformados sao recusados
  const mal = structuredClone(so); mal.execucoes[0].pje.pagamentos_autos[0].valor = '397,98';
  assert.throws(() => gerar(mal), /pagamento dos autos exige/);
  const acMal = structuredClone(so); delete acMal.execucoes[1].pje.acordo_em_curso.proximo_vencimento;
  assert.throws(() => gerar(acMal), /acordo_em_curso exige/);
  // casos anteriores a vigencia (23/11/2026) nao sao afetados
  const antigo = comCorrecaoOriginal(JSON.parse(readFileSync(new URL('../dados/proposta-C-90007-sem-RE.json', import.meta.url), 'utf8')));
  assert.equal(gerar(antigo).pronta, true);
});

test('C24: formatacao propria do WhatsApp na mensagem de acordo (titular, 25/11/2026)', async () => {
  const { validarMensagem } = await import('../src/mensagens.mjs');
  const { gerar } = await import('../scripts/proposta.mjs');
  for (const f of ['proposta-C-90007.json', 'proposta-C-90007-sem-RE.json', 'proposta-WA-90001.json']) {
    const r = gerar(JSON.parse(readFileSync(new URL(`../dados/${f}`, import.meta.url), 'utf8')));
    assert.equal(validarMensagem(r.texto).ok, true, f);
    assert.match(r.texto, /^\*O que está em aberto\*$/m); assert.match(r.texto, /^• /m);
  }
  const base = 'Dr. Fulano, boa tarde. Segue a proposta para encerrar a execução.';
  for (const ruim of [`${base}\n**Total**: R$ 10,00`, `${base}\n## Opção 1`, `${base}\n[boleto](https://x)`, `${base}\n| a | b |`, `${base}\n*Total: R$ 10,00`])
    assert.equal(validarMensagem(ruim).ok, false, ruim);
  assert.equal(validarMensagem(`${base}\n*Total para quitar: R$ 10,00*\n• _vencimento na data da 1ª parcela_`).ok, true);
});

test('C25: L-094 (titular, 27/11/2026) — no cartao e no boleto unico saem juros e multa; a correcao (IPCA) fica, inclusive a ja capitalizada no reagrupamento', async () => {
  const { totalComDesconto, validarTitulo } = await import('../src/motor.mjs');
  const s = { principal: 100000, juros: 20000, multa: 2000, correcao: 5000 };
  assert.equal(totalComDesconto(s, 1), 105000, 'cartao: principal + correcao');
  assert.throws(() => totalComDesconto(s, 1, true), /nunca e dispensada \(L-094\)/, 'mutante: dispensar a correcao');
  // reagrupado: principal 550812 com 420000 de anuidades originais e 99127 de IPCA capitalizado; portal traz 7231 de correcao
  const r = { principal: 550812, juros: 35248, multa: 11016, correcao: 7231, principal_original: 420000, correcao_original: 99127 };
  assert.equal(totalComDesconto(r, 1), 420000 + 99127 + 7231);
  assert.equal(totalComDesconto({ ...r, correcao_original: 0 }, 1), 427231, 'sem IPCA capitalizado declarado (0), so o do portal');
  assert.equal(totalComDesconto(r, 0), 550812 + 7231 + 35248 + 11016, 'boleto parcelado sem desconto: encargos do principal ficam');
  const base = { id: 'X', principal: 550812, juros: 0, multa: 0, correcao: 0, quebra: true, em_execucao: true, vencimento: '2026-05-18' };
  assert.deepEqual(validarTitulo({ ...base, principal_original: 420000, correcao_original: 99127 }), []);
  for (const ruim of [{ correcao_original: 99127 }, { principal_original: 420000, correcao_original: -1 }, { principal_original: 420000, correcao_original: 1.5 }, { principal_original: 420000, correcao_original: 130813 }])
    assert.ok(validarTitulo({ ...base, ...ruim }).some((e) => /correcao_original exige/.test(e)), JSON.stringify(ruim));
  // a mensagem do cartao nao promete tirar a correcao
  const { gerar } = await import('../scripts/proposta.mjs');
  const t = gerar(JSON.parse(readFileSync(new URL('../dados/proposta-C-90007.json', import.meta.url), 'utf8'))).texto;
  assert.doesNotMatch(t, /sem juros, multa e corre|Sem juros, multa e corre/); assert.match(t, /Sem juros e multa/);
});

test('C26: L-095 (titular, 27/11/2026 11h07) — no cartao e no boleto unico saem 100% de juros e multa e 50% da correcao; nos parcelados a correcao fica inteira', async () => {
  const { totalComDesconto, validarRegras: vr } = await import('../src/motor.mjs');
  const s = { principal: 100000, juros: 20000, multa: 2000, correcao: 5001 };
  assert.equal(totalComDesconto(s, 1, 0.5), 100000 + 2501, 'cartao: principal + metade da correcao (arredondada)');
  assert.equal(totalComDesconto(s, 0.9), 100000 + 5001 + 2200, 'boleto 4x: correcao inteira');
  assert.throws(() => totalComDesconto(s, 0.9, 0.5), /so com 100% de desconto em juros e multa \(L-095\)/, 'mutante: desconto na correcao no parcelado');
  assert.throws(() => totalComDesconto(s, 1, 1), /nunca e dispensada \(L-094\)/, 'mutante: correcao inteira dispensada');
  // reagrupado: metade do IPCA capitalizado e do portal
  const r = { principal: 550812, juros: 35248, multa: 11016, correcao: 7231, principal_original: 420000, correcao_original: 99127 };
  assert.equal(totalComDesconto(r, 1, 0.5), 420000 + Math.round((99127 + 7231) / 2));
  // regras vigentes: cartao e boleto a vista com 50%; parcelados sem desconto na correcao
  assert.deepEqual(vr(regras), []);
  const f100 = regras.refis.faixas.find((f) => f.id === 'refis_100');
  assert.ok(f100.meios.every((m) => m.desconto_correcao === 0.5));
  assert.ok(regras.refis.faixas.filter((f) => f.id !== 'refis_100').every((f) => f.meios.every((m) => !m.desconto_correcao)));
  assert.equal(regras.quebra.opcoes.find((o) => o.id === 'quebra_cartao').desconto_correcao, 0.5);
  assert.equal(regras.quebra.opcoes.find((o) => o.id === 'quebra_boleto_vista').desconto_correcao, 0.5);
  assert.ok(!regras.quebra.opcoes.find((o) => o.id === 'quebra_boleto').desconto_correcao);
  // mutantes de regra
  const m1 = structuredClone(regras); m1.quebra.opcoes.find((o) => o.id === 'quebra_boleto').desconto_correcao = 0.5;
  assert.ok(vr(m1).some((e) => /so no cartao e no boleto a vista/.test(e)), 'parcelado com desconto na correcao');
  const m2 = structuredClone(regras); m2.refis.faixas.find((f) => f.id === 'refis_90').meios[0].desconto_correcao = 0.5;
  assert.ok(vr(m2).some((e) => /so no cartao e no boleto a vista/.test(e)), 'REFIS 90% com desconto na correcao');
  const m3 = structuredClone(regras); m3.quebra.opcoes.find((o) => o.id === 'quebra_cartao').desconto_correcao = 1;
  assert.ok(vr(m3).some((e) => /nunca e dispensada inteira/.test(e)), 'correcao inteira no cartao');
  const m4 = structuredClone(regras); m4.quebra.opcoes.find((o) => o.id === 'quebra_boleto_vista').desconto_correcao = 0.3;
  assert.ok(vr(m4).some((e) => /mesmo desconto_correcao/.test(e)), 'boleto a vista diferente do cartao na quebra');
  const m5 = structuredClone(regras); f100m(m5).find((m) => m.meio === 'cartao').desconto_correcao = 0.3;
  assert.ok(vr(m5).some((e) => /mesmo desconto_correcao/.test(e)), 'boleto a vista diferente do cartao no REFIS');
  // proposta real: cartao e boleto unico iguais, com metade da correcao; o texto diz o desconto
  const { gerar } = await import('../scripts/proposta.mjs');
  const c = JSON.parse(readFileSync(new URL('../dados/proposta-C-90007.json', import.meta.url), 'utf8'));
  const g = gerar(c); const t = c.execucoes[0].entrada.titulos[0];
  assert.match(g.texto, new RegExp(`Anuidades: R\\$ 18\\.455,88 em até 12x`)); assert.equal(t.principal + Math.round(t.correcao / 2), 1845588);
  assert.match(g.texto, /Anuidades: R\$ 18\.455,88 à vista, em boleto único/);
  assert.match(g.texto, /Sem juros e multa e com 50% de desconto na correção: R\$ [\d.,]+ a menos que no boleto parcelado\./);
});
function f100m(r) { return r.refis.faixas.find((f) => f.id === 'refis_100').meios; }
