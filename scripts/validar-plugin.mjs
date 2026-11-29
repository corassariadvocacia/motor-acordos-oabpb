#!/usr/bin/env node
// Valida o plugin montado: manifesto, skills, motor embutido com testes verdes, nenhum CPF e nenhum "urgente" nos textos.
// Uso: node scripts/validar-plugin.mjs [/tmp/build/atendimento-acordos-oabpb]
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { contemCPF } from '../src/mensagens.mjs';
const dir = process.argv[2] || '/tmp/build/atendimento-acordos-oabpb';
const erros = [];
const man = join(dir, '.claude-plugin/plugin.json');
let m = {};
try { m = JSON.parse(readFileSync(man, 'utf8')); } catch (e) { erros.push(`manifesto invalido: ${e.message}`); }
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.name || '')) erros.push(`nome fora do kebab-case: ${m.name}`);
if (/[<>]/.test(m.description || '')) erros.push('descricao do manifesto com sinal de menor ou maior');
if (!/^\d+\.\d+\.\d+$/.test(m.version || '')) erros.push(`versao fora do semver: ${m.version}`);
const versaoMotor = existsSync(join(dir, 'motor/VERSAO')) ? readFileSync(join(dir, 'motor/VERSAO'), 'utf8').trim() : null;
if (versaoMotor !== m.version) erros.push(`versao do plugin ${m.version} difere do motor ${versaoMotor}`);
const sk = join(dir, 'skills');
const skills = existsSync(sk) ? readdirSync(sk) : [];
if (!skills.length) erros.push('sem skills');
for (const s of skills) {
  const f = join(sk, s, 'SKILL.md');
  if (!existsSync(f)) { erros.push(`skill ${s} sem SKILL.md`); continue; }
  const t = readFileSync(f, 'utf8'); const fm = t.match(/^---\n([\s\S]*?)\n---/);
  if (!fm || !new RegExp(`^name: ${s}$`, 'm').test(fm[1]) || !/^description: .{40,}/m.test(fm[1])) erros.push(`skill ${s}: frontmatter sem name/description`);
  // o instalador do Cowork recusa descricao com tag XML (sinal de menor ou maior), medido em 23/11/2026 16h27
  const desc = (fm?.[1].match(/^description: (.*)$/m) || [])[1] || '';
  if (/[<>]/.test(desc)) erros.push(`skill ${s}: description com sinal de menor ou maior (o instalador recusa como tag XML)`);
  if (desc.length > 1024) erros.push(`skill ${s}: description acima de 1024 caracteres`);
  for (const r of t.matchAll(/references\/([\w.-]+\.md)/g)) if (!existsSync(join(sk, s, 'references', r[1]))) erros.push(`skill ${s}: referencia ausente ${r[1]}`);
}
const textos = [];
const andar = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) andar(p); else if (/\.(md|json|jsonl|txt|mjs)$/.test(n)) textos.push(p); } };
andar(dir);
for (const p of textos) {
  if (p.replace(/\\/g, '/').includes('/motor/test/')) continue; // 1.10.3: separador do Windows // os testes plantam CPF sintetico de proposito
  const t = readFileSync(p, 'utf8');
  if (contemCPF(t)) erros.push(`possivel CPF em ${p.slice(dir.length + 1)}`);
}
// minutas e mensagens prontas nunca dizem "urgente" (regra do titular); a skill so menciona a proibicao
for (const p of textos.filter((x) => /[\\/]motor[\\/]docs[\\/](MINUTA|MENSAGEM)-[^\\/]+\.txt$/.test(x))) if (/urg[eê]n/i.test(readFileSync(p, 'utf8'))) erros.push(`"urgente" em ${p}`);
const r = spawnSync(process.execPath, ['scripts/verificar.mjs', 'testes'], { cwd: join(dir, 'motor'), encoding: 'utf8' });
if (!/TESTES-OK pass=\d+/.test(r.stdout)) erros.push(`testes do motor embutido: ${(r.stdout + r.stderr).trim().slice(-300)}`);
if (erros.length) { for (const e of erros) console.log(`ERRO ${e}`); process.exit(1); }
console.log(`PLUGIN-VALIDO ${m.name} ${m.version} skills=${skills.length} arquivos=${textos.length} ${r.stdout.trim()}`);
