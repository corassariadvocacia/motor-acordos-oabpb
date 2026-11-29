import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { proporAcordo, conferir, totalComDesconto } from '../src/motor.mjs';
import { novaRodada, diagnosticoValido, interpretarLeitura } from '../src/contencao.mjs';
import { registrar, lerLivro, verificarCadeia, resumo } from '../src/registro.mjs';
import { validarMensagem, minutaProposta, minutaEncerramento } from '../src/mensagens.mjs';

const regras = JSON.parse(readFileSync(new URL('../regras.json', import.meta.url)));
const ouro = JSON.parse(readFileSync(new URL('../dados/casos-ouro.json', import.meta.url))).casos;

test('arredondamento: 90% e 80% sem erro de ponto flutuante', () => {
  const s = { principal: 712995, juros: 71616, multa: 14259, correcao: 22639 };
  assert.equal(totalComDesconto(s, 1), 735634);
  assert.equal(totalComDesconto(s, 0.9), 744222); // 85.875 x 10% = 8.587,5 -> 8.588
  assert.equal(totalComDesconto(s, 0.8), 752809);
  assert.equal(totalComDesconto(s, 0), 821509);
});

test('disjuntor: para apos 3 falhas seguidas e no limite da rodada', () => {
  let t = 0; const r = novaRodada(regras, () => t);
  assert.equal(r.podeConsultar().ok, true);
  r.registrarFalha('tela'); r.registrarFalha('tela');
  assert.equal(r.podeConsultar().ok, true);
  r.registrarFalha('tela');
  assert.equal(r.podeConsultar().ok, false);
  assert.match(r.podeConsultar().motivo, /disjuntor/);
  const r2 = novaRodada(regras, () => t);
  r2.registrarFalha(); r2.registrarFalha(); r2.registrarSucesso(); r2.registrarFalha();
  assert.equal(r2.podeConsultar().ok, true, 'sucesso zera a contagem de falhas');
  const r3 = novaRodada(regras, () => t);
  for (let i = 0; i < regras.contencao.max_consultas_por_rodada; i++) r3.registrarSucesso();
  assert.equal(r3.podeConsultar().ok, false);
  assert.match(r3.podeConsultar().motivo, /limite/);
});

test('ritmo e aviso de lote', () => {
  let t = 1000; const r = novaRodada(regras, () => t);
  assert.equal(r.podeConsultar().esperar_ms, 0);
  r.registrarSucesso(); t += 500;
  assert.equal(r.podeConsultar().esperar_ms, 1500);
  t += 5000; assert.equal(r.podeConsultar().esperar_ms, 0);
  assert.equal(r.precisaAviso(10), false);
  assert.equal(r.precisaAviso(11), true);
});

test('validade do diagnostico: 24 horas', () => {
  assert.equal(diagnosticoValido('2026-11-19T14:25:00-03:00', '2026-11-19T18:00:00-03:00', regras), true);
  assert.equal(diagnosticoValido('2026-11-18T10:00:00-03:00', '2026-11-19T14:25:00-03:00', regras), false);
  assert.equal(diagnosticoValido('2026-11-20T10:00:00-03:00', '2026-11-19T14:25:00-03:00', regras), false);
  assert.throws(() => diagnosticoValido('x', 'y', regras));
});

test('licao L-002: leitura vazia nao e ausencia de titulos', () => {
  assert.equal(interpretarLeitura({ linhas: [], confirmouVazio: false }).estado, 'LEITURA_INCERTA');
  assert.equal(interpretarLeitura({ linhas: null }).estado, 'LEITURA_INCERTA');
  assert.equal(interpretarLeitura({ linhas: [], confirmouVazio: true }).estado, 'SEM_TITULOS');
  assert.equal(interpretarLeitura({ linhas: [1, 2, 3] }).estado, 'COM_TITULOS');
});

test('livro de atendimentos: cadeia integra, adulteracao detectada, CPF recusado', () => {
  const arq = join(mkdtempSync(join(tmpdir(), 'livro-')), 'a.jsonl');
  for (const c of ouro) registrar(arq, { caso: c.id, data: c.entrada.data, regras_versao: regras.versao, conferencia: conferir(proporAcordo(c.entrada, regras), c.praticado) });
  assert.deepEqual(verificarCadeia(arq), { ok: true, n: 2 });
  const linhas = readFileSync(arq, 'utf8').split('\n').filter(Boolean);
  writeFileSync(arq, linhas[0].replace(/"regras_versao":"[^"]+"/, '"regras_versao":"0.0.0"') + '\n' + linhas[1] + '\n');
  assert.equal(verificarCadeia(arq).ok, false);
  assert.throws(() => registrar(arq, { caso: 'x 529.982.247-25', data: 'd', regras_versao: 'v', conferencia: { resultado: 'CONFERE' } }), /CPF/);
  assert.throws(() => registrar(arq, { caso: 'x' }), /incompleto/);
  assert.equal(lerLivro(join(tmpdir(), 'nao-existe.jsonl')).length, 0);
});

test('aprendizado: so recomenda com 3 evidencias; nunca altera regra sozinho', () => {
  const r = (opcao, resultado) => ({ opcao, resultado });
  assert.equal(resumo([r('a', 'CONFERE'), r('a', 'CONFERE')]).recomendacoes.length, 0);
  assert.equal(resumo([r('a', 'CONFERE'), r('a', 'CONFERE'), r('a', 'CONFERE')]).recomendacoes[0].acao, 'PROPOR_CONFIRMACAO_AO_TITULAR');
  assert.equal(resumo([r('a', 'CONFERE'), r('a', 'CONFERE'), r('a', 'CONFERE'), r('a', 'DIVERGE')]).recomendacoes.length, 0);
  assert.equal(resumo([r('b', 'DIVERGE'), r('b', 'DIVERGE'), r('b', 'DIVERGE')]).recomendacoes[0].acao, 'REVISAR_REGRA_COM_O_TITULAR');
  const antes = readFileSync(new URL('../regras.json', import.meta.url), 'utf8');
  resumo([r('a', 'CONFERE'), r('a', 'CONFERE'), r('a', 'CONFERE')]);
  assert.equal(readFileSync(new URL('../regras.json', import.meta.url), 'utf8'), antes);
});

test('mensagens: minutas completas e validador barra termo vetado, CPF e lacuna', () => {
  const p = proporAcordo(ouro[0].entrada, regras);
  const m = minutaProposta({ tratamento: 'Dra.', nome: 'Risotuwo', processo: '0951795-68.2026.4.05.8201', proposta: p });
  assert.equal(validarMensagem(m).ok, true, validarMensagem(m).erros.join());
  assert.match(m, /boleto único \(à vista, com opção de PIX\): R\$ 7\.243,15 — 100% de desconto em juros e multa e 50% de desconto na correção/); assert.doesNotMatch(m, /R\$ 7\.129,95/, 'L-094: a correcao nunca sai inteira'); assert.doesNotMatch(m, /sem juros, multa e correção/, 'L-094'); assert.match(m, /REFIS não se aplica/); assert.match(m, /cartão de crédito em até 18x/); assert.match(m, /limite da bandeira/); assert.match(m, /honorários de 10%/);
  const e = minutaEncerramento({ tratamento: 'Dra.', nome: 'Risotuwo', processo: '0951795-68.2026.4.05.8201', dataExtincao: '12/11/2026', dataDesbloqueio: '13/11/2026', consultadoEm: '19/11/2026', pendencia: { valor: 170000, vencimento: '16/11/2026', referencia: 'anuidades de 2024 e 2025' } });
  assert.equal(validarMensagem(e).ok, true, validarMensagem(e).erros.join());
  assert.match(e, /R\$ 1\.700,00/); assert.match(e, /19\/11\/2026/);
  assert.equal(validarMensagem('Dra., preciso de retorno urgente sobre o acordo.').ok, false);
  assert.equal(validarMensagem('Dra., tratamos com urgência o seu caso de acordo.').ok, false);
  assert.equal(validarMensagem('Dra., seu CPF 529.982.247-25 consta no acordo firmado.').ok, false);
  assert.equal(validarMensagem('Dra., o valor do acordo e de R$ undefined no boleto.').ok, false);
  assert.equal(validarMensagem('oi').ok, false);
});

test('seguranca: o codigo nao acessa rede nem executa comandos; so o livro grava em disco', () => {
  const proibido = /node:(http|https|net|dgram|child_process|tls|worker_threads)|fetch\(|XMLHttpRequest|WebSocket|eval\(|new Function/;
  for (const f of ['motor', 'contencao', 'mensagens', 'registro', 'propor']) {
    const src = readFileSync(new URL(`../src/${f}.mjs`, import.meta.url), 'utf8');
    assert.equal(proibido.test(src), false, `${f}.mjs usa recurso proibido`);
    if (f !== 'registro') assert.equal(/writeFile|appendFile|unlink|rmSync|rename/.test(src), false, `${f}.mjs grava em disco`);
  }
});
