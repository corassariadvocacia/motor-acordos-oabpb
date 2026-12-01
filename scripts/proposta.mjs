// Gera a proposta no padrao de 23/11/2026: node scripts/proposta.mjs dados/proposta-<caso>.json
// Toda execucao passa antes pela triagem dos autos do PJe (licao L-037): sem leitura do dia, nao ha minuta.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { proporAcordo, triarExecucoes, conferirCruzamento, conferirLocalizacao, conferirOcr } from '../src/motor.mjs';
import { minutaDireta } from '../src/mensagens.mjs';
const raiz = fileURLToPath(new URL('..', import.meta.url));
const regras = JSON.parse(readFileSync(`${raiz}/regras.json`, 'utf8'));
export function gerar(caso) {
  const { ativas, excluidas, avisos, pendencias: pendTriagem } = triarExecucoes(caso.execucoes, caso.data, regras);
  const r = minutaDireta({ tratamento: caso.tratamento, nome: caso.nome, saudacao: caso.saudacao, consultadoEm: caso.data,
    blocos: ativas.map((e) => ({ processo: e.processo, exercicios: e.exercicios, origem: e.origem, bloqueio: e.bloqueio, discriminacao: e.discriminacao, proposta: proporAcordo(e.entrada, regras) })) });
  const cruz = conferirCruzamento(caso.cruzamento, caso.data, caso.execucoes);
  const loc = conferirLocalizacao(caso.cruzamento, caso.execucoes, caso.data, regras);
  const ocr = conferirOcr(caso.execucoes, caso.data, regras); // OCR obrigatorio dos autos (titular, 30/11/2026)
  const pendencias = [...r.pendencias, ...cruz, ...loc, ...pendTriagem, ...ocr];
  return { ...r, pendencias, pronta: pendencias.length === 0, excluidas, avisos };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = gerar(JSON.parse(readFileSync(process.argv[2], 'utf8')));
  console.log(r.texto); console.log(`\n--- pronta: ${r.pronta}`);
  for (const p of r.pendencias) console.log(`PENDENCIA ${p.tipo}: ${p.texto}`);
  for (const x of r.excluidas) console.log(`EXCLUIDA ${x.processo} (${x.exercicios}): ${x.motivo}`);
  for (const a of r.avisos) console.log(`AVISO ${a.tipo}: ${a.texto}`);
}
