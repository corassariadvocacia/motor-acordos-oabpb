import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { paraCentavos, emReais, parcelar, totalComDesconto, proporAcordo, conferir, classificarQuebra, custasHonorarios, validarTitulo } from '../src/motor.mjs';

const regras = JSON.parse(readFileSync(new URL('../regras.json', import.meta.url)));
const ouro = JSON.parse(readFileSync(new URL('../dados/casos-ouro.json', import.meta.url))).casos;
const caso = (id) => structuredClone(ouro.find((c) => c.id === id));
const opcao = (p, regime, id) => p.grupos.find((g) => g.regime === regime).opcoes.find((o) => o.id === id);

test('dinheiro: leitura do formato do Protheus e escrita em reais', () => {
  assert.equal(paraCentavos('5.429,95'), 542995);
  assert.equal(paraCentavos('850,00'), 85000);
  assert.equal(paraCentavos('0,00'), 0);
  assert.equal(paraCentavos(7356.34), 735634);
  assert.equal(emReais(735634), 'R$ 7.356,34');
  assert.equal(emReais(5), 'R$ 0,05');
  assert.throws(() => paraCentavos('abc'));
  assert.throws(() => paraCentavos('1,234'));
  assert.throws(() => paraCentavos(NaN));
});

test('parcelas somam exatamente o total', () => {
  for (const [t, n] of [[735634, 10], [752809, 6], [100, 3], [1, 12], [0, 6]]) {
    const p = parcelar(t, n);
    assert.equal(p.length, n);
    assert.equal(p.reduce((a, b) => a + b, 0), t);
    assert.ok(p.every((x) => x >= 0));
  }
  assert.throws(() => parcelar(100, 0));
  assert.throws(() => parcelar(100, 2.5));
});

test('caso real C084: o motor reproduz a proposta enviada pela equipe', () => {
  const c = caso('C084-risotuwo');
  const p = proporAcordo(c.entrada, regras);
  const real = c.proposta_real_equipe;
  // a proposta da equipe (10/11) cobrou o boleto a vista com correcao; desde a L-088 (25/11/2026) ele sai no valor do cartao
  const sR = p.grupos.find((g) => g.regime === 'refis').soma;
  assert.equal(sR.principal + sR.correcao, real.refis_100, 'aritmetica da proposta historica');
  assert.equal(opcao(p, 'refis', 'refis_100_boleto').total, opcao(p, 'refis', 'refis_100_cartao').total, 'L-088: boleto a vista = cartao');
  // L-094 (titular, 27/11/2026): no cartao saem juros e multa; a correcao fica — o cartao e o principal + correcao, que e a
  // aritmetica da proposta historica do C084 (o termo de R$ 7.129,95 dispensou a correcao, pratica superada)
  // L-095 (titular, 27/11/2026 11h07): no cartao e no boleto unico sai tambem 50% da correcao
  assert.equal(opcao(p, 'refis', 'refis_100_cartao').total, sR.principal + Math.round(sR.correcao / 2));
  assert.equal(opcao(p, 'refis', 'refis_100_cartao').total, 724315);
  assert.ok(Math.abs(opcao(p, 'refis', 'refis_90_boleto').total - real.refis_90) <= real.tolerancia_centavos);
  assert.ok(Math.abs(opcao(p, 'refis', 'refis_80_boleto').total - real.refis_80) <= real.tolerancia_centavos);
  assert.equal(p.grupos.find((g) => g.regime === 'refis').atualizado, 821509);
});

test('regra do titular: a quebra impede o REFIS so quanto as parcelas da quebra', () => {
  const p = proporAcordo(caso('C084-risotuwo').entrada, regras);
  const refis = p.grupos.find((g) => g.regime === 'refis');
  const quebra = p.grupos.find((g) => g.regime === 'quebra');
  assert.deepEqual(refis.titulos, ['REN-000980071', 'UNI-2024', 'UNI-2025']);
  assert.deepEqual(quebra.titulos, ['REN-000563438-03']);
  assert.ok(quebra.opcoes.every((o) => o.regime === 'quebra'));
  assert.ok(!quebra.opcoes.some((o) => o.id.startsWith('refis')));
  assert.equal(opcao(p, 'quebra', 'quebra_boleto').max_parcelas, 6);
  assert.equal(opcao(p, 'quebra', 'quebra_boleto').total, 56634 + 26230);
  assert.equal(opcao(p, 'quebra', 'quebra_cartao').max_parcelas, 12);
  assert.equal(opcao(p, 'quebra', 'quebra_cartao').depende_de_autorizacao, false, 'titular, 23/11/2026: cartao autorizado');
  assert.equal(opcao(p, 'quebra', 'quebra_cartao').total, 69749, 'L-095: cartao da quebra = principal + 50% da correcao');
  assert.ok(p.alertas.some((a) => a.tipo === 'regimes_distintos'));
});

test('sem nenhuma quebra nao existe grupo de quebra; so quebra nao existe REFIS', () => {
  const j = proporAcordo(caso('M5669-janser').entrada, regras);
  assert.deepEqual(j.grupos.map((g) => g.regime), ['refis']);
  const so = { data: '2026-11-19', titulos: [{ id: 'REN-X', principal: 10000, juros: 2000, multa: 200, correcao: 300, quebra: true }] };
  const q = proporAcordo(so, regras);
  assert.deepEqual(q.grupos.map((g) => g.regime), ['quebra']);
  assert.equal(opcao(q, 'quebra', 'quebra_boleto').total, 12500);
  assert.equal(opcao(q, 'quebra', 'quebra_cartao').total, 10150, 'L-095: cartao = principal + 50% da correcao');
});

test('limites de parcelas: nunca acima do teto da regra', () => {
  const p = proporAcordo(caso('C084-risotuwo').entrada, regras);
  for (const g of p.grupos) for (const o of g.opcoes) {
    const teto = o.meio === 'cartao' ? (o.regime === 'quebra' ? 12 : 18) : 6;
    assert.ok(o.parcelas.length <= teto, `${o.id} com ${o.parcelas.length} parcelas`);
    assert.equal(o.parcelas.reduce((a, b) => a + b, 0), o.total);
    assert.ok(o.total <= g.atualizado && o.economia >= 0);
  }
});

test('alertas: prescricao, anuidade corrente fora do acordo e autorizacao', () => {
  const p = proporAcordo(caso('C084-risotuwo').entrada, regras);
  assert.ok(p.alertas.some((a) => a.tipo === 'indicio_prescricao' && a.titulo === 'REN-000563438-03'));
  assert.ok(p.alertas.some((a) => a.tipo === 'anuidade_corrente_fora' && a.titulo === 'UNI-2026'));
  assert.equal(p.alertas.some((a) => a.tipo === 'autorizacao'), false, 'nenhuma opcao depende de autorizacao desde 23/11/2026');
  assert.deepEqual(p.fora_do_acordo, ['UNI-2026']);
  assert.equal(p.custas_honorarios.status, 'OWNER');
});

test('autocorrecao: conferir aponta CONFERE e DIVERGE em casos reais', () => {
  const j = caso('M5669-janser');
  // L-095 (27/11/2026 11h07): boleto a vista e cartao tiram 50% da correcao — o M5669 (boleto a vista com correcao inteira) diverge
  const pj = proporAcordo(j.entrada, regras); const sj = pj.grupos[0].soma;
  assert.equal(conferir(pj, j.praticado).resultado, 'DIVERGE');
  const rj = conferir(pj, sj.principal + Math.round(sj.correcao / 2));
  assert.equal(rj.resultado, 'CONFERE'); assert.ok(rj.opcoes.includes('refis_100_boleto') && rj.opcoes.includes('refis_100_cartao'));
  const k = caso('C084-risotuwo');
  // o termo do C084 (R$ 7.129,95) dispensou a correcao: desde a L-094, diverge da regra (pratica superada)
  assert.equal(conferir(proporAcordo(k.entrada, regras), k.praticado).resultado, 'DIVERGE');
  assert.equal(conferir(proporAcordo(k.entrada, regras), 724315).resultado, 'CONFERE');
  assert.equal(conferir(proporAcordo(k.entrada, regras), 700000).resultado, 'DIVERGE');
  assert.throws(() => conferir(proporAcordo(j.entrada, regras), 7356.34));
});

test('entrada invalida e recusada, nunca calculada pela metade', () => {
  const base = () => caso('M5669-janser').entrada;
  let e = base(); e.titulos[0].juros = -1; assert.throws(() => proporAcordo(e, regras), /juros/);
  e = base(); e.titulos[0].principal = 5429.95; assert.throws(() => proporAcordo(e, regras), /principal/);
  e = base(); delete e.titulos[1].quebra; assert.throws(() => proporAcordo(e, regras), /quebra/);
  e = base(); e.titulos[1].id = e.titulos[0].id; assert.throws(() => proporAcordo(e, regras), /duplicado/);
  e = base(); delete e.data; assert.throws(() => proporAcordo(e, regras), /data/);
  assert.throws(() => proporAcordo({ data: '2026-11-19' }, regras));
  assert.throws(() => totalComDesconto({ principal: 1, juros: 1, multa: 1, correcao: 1 }, 1.5));
  assert.ok(validarTitulo(null).length > 0);
  const vazio = proporAcordo({ data: '2026-11-19', titulos: [] }, regras);
  assert.ok(vazio.alertas.some((a) => a.tipo === 'sem_titulos'));
});

test('classificacao de quebra a partir do titulo do Protheus', () => {
  const d = '2026-11-19';
  assert.equal(classificarQuebra({ prefixo: 'REN', vencimento: '2019-12-22', historico: 'ANUIDADES DE 2015/2016/2017/2018EM 3X NO BOLETO BANCÁRIO.' }, d).quebra, true);
  assert.equal(classificarQuebra({ prefixo: 'REN', vencimento: '2026-04-20', historico: '<SPAN>TÍTULO GERADO AUTOMATICAMENTE' }, d).quebra, false);
  assert.equal(classificarQuebra({ prefixo: 'REN', vencimento: '2026-12-28', historico: 'ANUIDADES EM EXECUÇÃO, MEMORANDO 4.738/2026' }, d).quebra, false);
  assert.equal(classificarQuebra({ prefixo: 'UNI', vencimento: '2025-08-30' }, d).quebra, false);
  assert.equal(classificarQuebra({ prefixo: 'REN', historico: '' }, d).confirmar, true);
});

test('honorarios de 10% sobre o valor negociado; custas pelo valor exato da guia', () => {
  const r = custasHonorarios(735634, regras, 3019);
  assert.deepEqual([r.honorarios, r.custas, r.total, r.status], [73563, 3019, 76582, 'OWNER']);
  assert.equal(custasHonorarios(735634, regras).total, null, 'sem a guia nao ha total');
  assert.throws(() => custasHonorarios(735634, regras, 30.19));
  const e = caso('C084-risotuwo').entrada;
  const semGuia = proporAcordo(e, regras);
  assert.ok(semGuia.alertas.some((a) => a.tipo === 'custas_nao_informadas'));
  const comGuia = proporAcordo({ ...e, custas_pagas: 3019 }, regras);
  assert.equal(comGuia.custas_honorarios.custas, 3019);
  assert.ok(!comGuia.alertas.some((a) => a.tipo === 'custas_nao_informadas'));
  assert.equal(opcao(comGuia, 'refis', 'refis_80_boleto').honorarios, 75281);
  assert.throws(() => proporAcordo({ ...e, custas_pagas: -1 }, regras), /custas_pagas/);
});

test('decisoes do titular de 19/11/2026: cartao ate 18x, correcao mantida, prescricao so fora de execucao', () => {
  const p = proporAcordo(caso('C084-risotuwo').entrada, regras);
  const cartao = opcao(p, 'refis', 'refis_100_cartao');
  assert.equal(cartao.max_parcelas, 18);
  assert.equal(cartao.parcelas.length, 18);
  assert.match(cartao.condicao, /bandeira/);
  assert.ok(p.alertas.some((a) => a.tipo === 'condicao' && /bandeira/.test(a.texto)));
  for (const g of p.grupos) for (const o of g.opcoes) {
    // L-088: boleto a vista = cartao; L-094: a correcao nunca sai inteira; L-095: no cartao e no boleto unico sai metade
    if (o.meio === 'cartao' || o.max_parcelas === 1) assert.equal(o.total, g.soma.principal + Math.round(g.soma.correcao / 2), `${o.id}: sem juros e multa, com 50% da correcao`);
    else assert.ok(o.total >= g.soma.principal + g.soma.correcao, `${o.id}: parcelado mantem a correcao inteira`);
  }
  // L-094: dispensa de correcao e recusada em qualquer meio, inclusive no cartao
  for (const ajusta of [(x) => { x.refis.faixas[1].meios[0].dispensa_correcao = true; }, (x) => { x.refis.faixas[0].meios.find((m) => m.meio === 'cartao').dispensa_correcao = true; }, (x) => { x.quebra.opcoes.find((o) => o.meio === 'cartao').dispensa_correcao = true; }]) {
    const rb = structuredClone(regras); ajusta(rb);
    assert.throws(() => proporAcordo(caso('C084-risotuwo').entrada, rb), /nunca e dispensada \(L-094\)/);
  }
  // L-088 no REFIS (mutante: boleto a vista com desconto menor que o do cartao)
  const rv = structuredClone(regras); rv.refis.faixas[0].meios[0].max_parcelas = 1; rv.refis.faixas[1].meios[0].max_parcelas = 1;
  assert.throws(() => proporAcordo(caso('C084-risotuwo').entrada, rv), /boleto a vista deve sair no valor do cartao/);
  const r = structuredClone(regras); r.correcao_monetaria.dispensa = true;
  assert.throws(() => proporAcordo(caso('C084-risotuwo').entrada, r), /correcao/);
  const velho = (x) => ({ id: 'UNI-2018', principal: 80000, juros: 1000, multa: 100, correcao: 40885, quebra: false, vencimento: '2018-12-30', ...x });
  const fora = proporAcordo({ data: '2026-11-19', titulos: [velho()] }, regras);
  assert.ok(fora.alertas.some((a) => a.tipo === 'indicio_prescricao'));
  const exec = proporAcordo({ data: '2026-11-19', titulos: [velho({ em_execucao: true })] }, regras);
  assert.ok(!exec.alertas.some((a) => a.tipo === 'indicio_prescricao'), 'em execucao: quem decide e o juiz');
  assert.throws(() => proporAcordo({ data: '2026-11-19', titulos: [velho({ em_execucao: 'sim' })] }, regras), /em_execucao/);
});
