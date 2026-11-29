// Autoaprendizado: livro de atendimentos (uma linha por caso, encadeada por hash) e resumo.
// O resumo so RECOMENDA; quem muda regras.json e o titular.
import { createHash } from 'node:crypto';
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { contemCPF } from './mensagens.mjs';

const sha = (s) => createHash('sha256').update(s).digest('hex');
export const lerLivro = (arq) => (existsSync(arq) ? readFileSync(arq, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

export function registrar(arq, { caso, data, regras_versao, conferencia, observacao = '' }) {
  if (!caso || !data || !regras_versao || !conferencia) throw new Error('registro incompleto');
  if (contemCPF(JSON.stringify({ caso, observacao }))) throw new Error('registro nao pode conter CPF');
  const linhas = existsSync(arq) ? readFileSync(arq, 'utf8').split('\n').filter(Boolean) : [];
  const anterior = linhas.length ? sha(linhas[linhas.length - 1]) : 'GENESIS';
  const reg = { seq: linhas.length + 1, caso, data, regras_versao, resultado: conferencia.resultado,
    opcao: conferencia.opcao ?? null, diferenca: conferencia.diferenca ?? null, observacao, anterior };
  appendFileSync(arq, JSON.stringify(reg) + '\n');
  return reg;
}

export function verificarCadeia(arq) {
  if (!existsSync(arq)) return { ok: true, n: 0 };
  const linhas = readFileSync(arq, 'utf8').split('\n').filter(Boolean);
  let ant = 'GENESIS';
  for (let i = 0; i < linhas.length; i++) {
    const r = JSON.parse(linhas[i]);
    if (r.anterior !== ant || r.seq !== i + 1) return { ok: false, n: linhas.length, quebra_na_linha: i + 1 };
    ant = sha(linhas[i]);
  }
  return { ok: true, n: linhas.length };
}

// Regra observada vira candidata a confirmacao com >= minimo conferencias e nenhuma divergencia;
// 3 divergencias da mesma opcao pedem revisao ("errou 3 vezes = virou lei": vai ao titular).
export function resumo(registros, minimo = 3) {
  const por = {};
  for (const r of registros) {
    const k = r.opcao || 'sem_opcao';
    por[k] ??= { confere: 0, diverge: 0 };
    if (r.resultado === 'CONFERE') por[k].confere += 1;
    if (r.resultado === 'DIVERGE') por[k].diverge += 1;
  }
  const recomendacoes = [];
  for (const [k, v] of Object.entries(por)) {
    if (v.confere >= minimo && v.diverge === 0) recomendacoes.push({ opcao: k, acao: 'PROPOR_CONFIRMACAO_AO_TITULAR', base: v });
    if (v.diverge >= minimo) recomendacoes.push({ opcao: k, acao: 'REVISAR_REGRA_COM_O_TITULAR', base: v });
  }
  return { total: registros.length, por_opcao: por, recomendacoes };
}
