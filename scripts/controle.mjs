#!/usr/bin/env node
// Controle positivo: o verificador TEM de reprovar um caso plantado. Sucesso = reprovou.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const [alvo, arg] = process.argv.slice(2);
const r = spawnSync(process.execPath, [fileURLToPath(new URL('./verificar.mjs', import.meta.url)), alvo, arg], { encoding: 'utf8' });
if (r.status !== 0 && /FALHOU/.test(r.stdout)) { console.log(`CONTROLE-REPROVADO-OK ${alvo}`); process.exit(0); }
console.log(`CONTROLE FURADO: ${alvo} aceitou o caso plantado`); process.exit(1);
