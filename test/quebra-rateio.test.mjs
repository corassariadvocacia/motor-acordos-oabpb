// 1.16.0 (titular, 03/12/2026): licoes do P-20261202-008 — titulo de quebra com encargos no principal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { proporAcordo, totalComDesconto } from '../src/motor.mjs';
import { montarOpcoes, anosDoTexto } from '../scripts/opcoes.mjs';
import { gerar } from '../scripts/proposta.mjs';

const regras = JSON.parse(readFileSync(new URL('../regras.json', import.meta.url), 'utf8'));
const caso = () => JSON.parse(readFileSync(new URL('./fixtures/caso-quebra-rateio.json', import.meta.url), 'utf8'));

test('quebra-rateio: cartao e boleto unico = original + metade da correcao, nunca abaixo do original', () => {
  const p = proporAcordo(caso().execucoes[0].entrada, regras);
  const c = p.grupos[0].opcoes.find((o) => o.id === 'quebra_cartao');
  assert.equal(c.total, 20218);                     // 170,83 + (36,64 + 26,05) / 2
  assert.ok(c.total >= p.grupos[0].soma.principal_original);
  const parc = p.grupos[0].opcoes.find((o) => o.id === 'quebra_boleto');
  assert.equal(parc.total, 36020);                  // valor cheio
});

test('quebra-rateio: trava do piso recusa total abaixo do valor original', () => {
  const s = { principal: 26086, juros: 0, multa: 0, correcao: 0, principal_original: 17083, correcao_original: 0 };
  assert.equal(totalComDesconto(s, 1, 0.5), 17083);
  assert.throws(() => totalComDesconto({ ...s, correcao: -5000 }, 1, 0.5), /abaixo do valor original/);
  assert.throws(() => totalComDesconto({ principal: 1000, juros: 0, multa: 0, correcao: -10, principal_original: 1000 }, 0, 0), /abaixo do valor original/);
});

test('quebra-rateio: alerta baixa_com_desconto com o desconto sobre o principal nominal', () => {
  const p = proporAcordo(caso().execucoes[0].entrada, regras);
  const a = p.alertas.filter((x) => x.tipo === 'baixa_com_desconto');
  assert.deepEqual(a.map((x) => x.opcao).sort(), ['quebra_boleto_vista', 'quebra_cartao']);
  assert.equal(a[0].desconto, 5868);                // 260,86 - 202,18
  assert.match(a[0].texto, /cumprimento do acordo/);
});

test('quebra-rateio: aceite sem custas ja ressarcidas e sem o ano do parcelamento', () => {
  const o = montarOpcoes(caso());
  const b = o.blocos[0];
  assert.equal(b.custas, 0);
  for (const op of b.opcoes) {
    assert.equal(op.custas, 0);
    assert.equal(op.total_com_taxas, op.total + op.honorarios);
    assert.deepEqual(op.anos, [2017, 2018, 2019, 2020, 2021]);
  }
  assert.equal(b.opcoes.find((x) => x.id === 'quebra_boleto_vista').total_com_taxas, 22240);
  assert.equal(b.opcoes.find((x) => x.id === 'quebra_cartao').baixa_com_desconto, 5868);
  assert.equal(b.opcoes.find((x) => x.id === 'quebra_boleto').baixa_com_desconto, null);
});

test('quebra-rateio: anosDoTexto ignora ano de acordo e datas', () => {
  assert.deepEqual([...anosDoTexto('parcela 11 do parcelamento de 2023 sobre as anuidades de 2017 a 2021')].sort(), [2017, 2018, 2019, 2020, 2021]);
  assert.deepEqual([...anosDoTexto('anuidade de 2019, vencida em 31/03/2019')], [2019]);
  assert.deepEqual([...anosDoTexto('anuidade 2024 (venc. 2024-03-31)')], [2024]);
});

test('quebra-rateio: minuta mostra o valor original e subtitulos dos boletos', () => {
  const m = gerar(caso());
  assert.equal(m.pronta, true, JSON.stringify(m.pendencias));
  assert.match(m.texto, /R\$ 170,83 de valor original das anuidades \+ R\$ 189,37 de juros, multa e correção/);
  assert.doesNotMatch(m.texto, /R\$ 260,86 de anuidades/);
  assert.match(m.texto, /À vista \(boleto único ou PIX\):\nTotal para quitar: \*R\$ 222,40\*/);
  assert.match(m.texto, /Parcelado em até 6x:\nTotal para quitar: \*R\$ 396,22\*/);
});
