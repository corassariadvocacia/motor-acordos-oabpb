#!/usr/bin/env node
// Uso: node src/propor.mjs <entrada.json>   (imprime a proposta; nao grava nem envia nada)
import { readFileSync } from 'node:fs';
import { proporAcordo, emReais } from './motor.mjs';
const regras = JSON.parse(readFileSync(new URL('../regras.json', import.meta.url)));
const arq = process.argv[2];
if (!arq) { console.error('informe o arquivo de entrada'); process.exit(2); }
const p = proporAcordo(JSON.parse(readFileSync(arq, 'utf8')), regras);
for (const g of p.grupos) {
  console.log(`\n[${g.regime.toUpperCase()}] titulos: ${g.titulos.join(', ')} | atualizado: ${emReais(g.atualizado)}`);
  for (const o of g.opcoes) console.log(`  ${o.id.padEnd(18)} ${String(o.max_parcelas).padStart(2)}x  total ${emReais(o.total).padStart(13)}  1a parcela ${emReais(o.parcelas[0])}${o.depende_de_autorizacao ? '  (autorizacao)' : ''}`);
}
console.log('\nAlertas:'); for (const a of p.alertas) console.log(`  - ${a.texto}`);
console.log(`\nHonorarios: ${Math.round(p.custas_honorarios.honorarios_pct * 100)}% do valor negociado. Custas: ${p.custas_honorarios.custas === null ? 'informar o valor da guia' : emReais(p.custas_honorarios.custas)}. Regras v${p.regras_versao}.`);
