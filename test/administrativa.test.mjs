import { test } from 'node:test';
import assert from 'node:assert/strict';
import { propostaAdministrativa } from '../scripts/proposta-administrativa.mjs';
const tit = (ano, p, j, m, c, venc) => ({ id: `UNI-${ano}-00`, descricao: `Anuidade ${ano}`, principal: p, juros: j, multa: m, correcao: c, quebra: false, em_execucao: false, vencimento: venc });
const caso = { data: '2026-11-30', administrativo: { titulos: [tit(2024, 85000, 20653, 1700, 7606, '2024-12-01'), tit(2025, 85000, 12947, 1700, 4218, '2025-08-30')] } };

test('administrativa: mesmos descontos do motor, sem honorarios nem custas', () => {
  const r = propostaAdministrativa(caso);
  const c = r.proposta.grupos[0].opcoes.find((o) => o.meio === 'cartao');
  assert.equal(c.total, 175912);
  assert.equal(c.honorarios, 0);
  assert.equal(r.proposta.custas_honorarios.honorarios_pct, 0);
  assert.match(r.texto, /Débitos fora de execução/);
  assert.match(r.texto, /R\$ 1\.759,12/);
  assert.match(r.texto, /Sem honorários nem custas/);
});

test('administrativa: recusa titulo em execucao', () => {
  const c2 = structuredClone(caso); c2.administrativo.titulos[0].em_execucao = true;
  assert.throws(() => propostaAdministrativa(c2), /nao executados/);
});

test('administrativa: titulo antigo gera pendencia de prescricao para o Procurador', () => {
  const c3 = structuredClone(caso); c3.administrativo.titulos.push(tit(2010, 44000, 87947, 880, 64854, '2010-06-30'));
  assert.ok(propostaAdministrativa(c3).pendencias.some((p) => p.tipo === 'indicio_prescricao'));
});