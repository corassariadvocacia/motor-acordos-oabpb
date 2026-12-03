// Opcoes estruturadas da proposta (29/11/2026), para a Central registrar o aceite e o
// Gerador de Acordos abrir ja preenchido. Mesma conta da minuta: proporAcordo sobre as
// execucoes ativas da triagem. Uso: node scripts/opcoes.mjs <caso.json> [saida opcoes.json]
// Valores em centavos. Nada aqui e estimado: sem execucao ativa ou com pendencia, a
// saida diz isso e a Central nao oferece aceite.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { proporAcordo, triarExecucoes } from '../src/motor.mjs';
import { gerar } from './proposta.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const regras = JSON.parse(readFileSync(`${raiz}/regras.json`, 'utf8'));

const ROTULO_MEIO = { cartao: 'Cartão de crédito', boleto: 'Boleto' };

// Anos negociados: pela descricao de cada titulo ("anuidade de 2019"); se ela nao
// trouxer o ano, pela faixa de exercicios da execucao ("2019 a 2025" ou "2019, 2021").
export function anosDoTexto(texto) {
  const anos = new Set();
  // 1.16.0 (P-20261202-008): o ano do acordo/parcelamento e datas de vencimento nao sao exercicios negociados
  const s = String(texto || '')
    .replace(/\b(?:parcelamento|acordo|renegocia\w*|negocia\w*|reagrupamento)\s+de\s+(?:19|20)\d{2}\b/gi, ' ')
    .replace(/\b\d{1,2}\/\d{1,2}\/(?:19|20)\d{2}\b/g, ' ')
    .replace(/\b(?:19|20)\d{2}-\d{2}-\d{2}\b/g, ' ');
  for (const f of s.matchAll(/\b((?:19|20)\d{2})\s*(?:a|-|–|até)\s*((?:19|20)\d{2})\b/g)) {
    for (let a = Number(f[1]); a <= Number(f[2]); a++) anos.add(a);
  }
  for (const m of s.matchAll(/\b(?:19|20)\d{2}\b/g)) anos.add(Number(m[0]));
  return anos;
}

export function anosDe(itens, exercicios) {
  const anos = new Set();
  let semAno = !(itens || []).length;
  for (const i of itens || []) {
    const doItem = anosDoTexto(i.descricao);
    if (doItem.size) doItem.forEach((a) => anos.add(a)); else semAno = true;
  }
  if (semAno) anosDoTexto(exercicios).forEach((a) => anos.add(a));
  return [...anos].sort((a, b) => a - b);
}

function rotuloOpcao(o) {
  const n = o.parcelas.length;
  if (o.meio === 'cartao') return n > 1 ? `Cartão de crédito em até ${n}x` : 'Cartão de crédito à vista';
  return n > 1 ? `Boleto em ${n}x` : 'Boleto único (à vista, com opção de PIX)';
}

export function montarOpcoes(caso) {
  let ativas, minuta;
  try {
    ({ ativas } = triarExecucoes(caso.execucoes, caso.data, regras));
    minuta = gerar(caso);
  } catch (erro) {
    // Sem execucao em curso (ex.: execucao extinta): nao ha opcao a aceitar.
    return { versao: 1, caso: caso.caso, data: caso.data, gerado_em: new Date().toISOString(), pronta: false,
      pendencias: [{ tipo: 'sem_proposta', texto: String(erro && erro.message || erro) }], blocos: [] };
  }
  const blocos = ativas.map((e, indice) => {
    const p = proporAcordo(e.entrada, regras);
    // 1.16.0 (P-20261202-008): custas ja ressarcidas nao entram no aceite (antes: aceite de R$ 254,58 contra R$ 222,40 da minuta)
    const custas = Number(p.custas_honorarios && p.custas_honorarios.custas) || 0;
    const baixas = (p.alertas || []).filter((a) => a.tipo === 'baixa_com_desconto');
    const opcoes = [];
    for (const g of p.grupos || []) {
      for (const o of g.opcoes || []) {
        if (o.depende_de_autorizacao) continue;
        opcoes.push({
          id: o.id,
          rotulo: rotuloOpcao(o),
          meio: o.meio,
          meio_rotulo: ROTULO_MEIO[o.meio] || o.meio,
          regime: o.regime,
          parcelas: o.parcelas.length,
          valores_parcelas: o.parcelas,
          total: o.total,
          honorarios: o.honorarios,
          custas,
          total_com_taxas: o.total + o.honorarios + custas,
          condicao: o.condicao || null,
          anos: anosDe(g.itens, e.exercicios),
          titulos: g.titulos,
          baixa_com_desconto: (baixas.find((a) => a.opcao === o.id) || {}).desconto || null
        });
      }
    }
    return { indice, processo: e.processo, exercicios: e.exercicios, origem: e.origem, custas, opcoes };
  });
  return {
    versao: 1,
    caso: caso.caso,
    data: caso.data,
    gerado_em: new Date().toISOString(),
    pronta: minuta.pronta,
    pendencias: (minuta.pendencias || []).map((x) => ({ tipo: x.tipo, texto: x.texto })),
    blocos
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = montarOpcoes(JSON.parse(readFileSync(process.argv[2], 'utf8')));
  const json = JSON.stringify(r, null, 2);
  if (process.argv[3]) writeFileSync(process.argv[3], json, 'utf8');
  else console.log(json);
}
