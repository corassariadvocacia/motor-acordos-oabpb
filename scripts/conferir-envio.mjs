#!/usr/bin/env node
// Licao L-055: compara o texto que a equipe enviou no WhatsApp com a minuta vigente do motor.
// Uso: node scripts/conferir-envio.mjs dados/proposta-<caso>.json <texto-enviado.txt>
// Somente leitura: imprime IGUAL ou DIVERGE com os valores que mudaram; nada e enviado.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gerar } from './proposta.mjs';

const norm = (t) => t.replace(/\r/g, '').split('\n').map((x) => x.replace(/[*_~]/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
const valores = (t) => [...t.matchAll(/R\$ ?([\d.]+,\d{2})/g)].map((m) => m[1]);

export function conferirEnvio(caso, enviado) {
  const vigente = gerar(caso).texto;
  const a = norm(vigente); const b = norm(enviado);
  const so_vigente = a.filter((x) => !b.includes(x)); const so_enviado = b.filter((x) => !a.includes(x));
  const va = new Set(valores(vigente)); const vb = new Set(valores(enviado));
  const valores_ausentes = [...va].filter((v) => !vb.has(v)); const valores_estranhos = [...vb].filter((v) => !va.has(v));
  const igual = !so_vigente.length && !so_enviado.length;
  return { igual, valores_ausentes, valores_estranhos, so_vigente, so_enviado };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [fc, ft] = process.argv.slice(2);
  if (!fc || !ft) { console.error('uso: conferir-envio.mjs <caso.json> <texto-enviado.txt>'); process.exit(2); }
  const r = conferirEnvio(JSON.parse(readFileSync(fc, 'utf8')), readFileSync(ft, 'utf8'));
  if (r.igual) { console.log('ENVIO-IGUAL a minuta vigente'); process.exit(0); }
  console.log('ENVIO-DIVERGE da minuta vigente — avisar o titular antes de seguir');
  if (r.valores_ausentes.length) console.log(`valores da vigente que nao foram enviados: ${r.valores_ausentes.map((v) => `R$ ${v}`).join(', ')}`);
  if (r.valores_estranhos.length) console.log(`valores enviados que a vigente nao tem: ${r.valores_estranhos.map((v) => `R$ ${v}`).join(', ')}`);
  for (const x of r.so_vigente) console.log(`- falta no enviado: ${x}`);
  for (const x of r.so_enviado) console.log(`+ so no enviado: ${x}`);
  process.exit(1);
}
