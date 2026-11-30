// Proposta administrativa (dividas NAO executadas) para solicitante da Tesouraria - decisao do titular de 30/11/2026.
// Mesmos descontos do motor (proporAcordo), sem honorarios e sem custas (nao ha processo judicial).
// Uso: node scripts/proposta-administrativa.mjs <caso.json>  (caso.administrativo = { titulos: [...] }, caso.data)
// So entram titulos com em_execucao === false. Nada e enviado: o texto vai para a minuta e a conferencia do Procurador.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { proporAcordo } from '../src/motor.mjs';
const raiz = fileURLToPath(new URL('..', import.meta.url));
const regras = JSON.parse(readFileSync(`${raiz}/regras.json`, 'utf8'));
const reais = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\s/g, ' ');

export function propostaAdministrativa(caso) {
  const adm = caso && caso.administrativo;
  if (!adm || !Array.isArray(adm.titulos) || !adm.titulos.length) throw new Error('administrativo.titulos obrigatorio (lista nao vazia)');
  const errados = adm.titulos.filter((t) => t.em_execucao !== false).map((t) => t.id || '?');
  if (errados.length) throw new Error(`so entram titulos nao executados (em_execucao: false): ${errados.join(', ')}`);
  const r = structuredClone(regras);
  r.custas_honorarios.honorarios_pct = 0;
  const p = proporAcordo({ data: adm.data || caso.data, custas_pagas: 0, titulos: adm.titulos }, r);
  const l = ['*Débitos fora de execução (cobrança administrativa, Tesouraria)*'];
  const pendencias = [];
  for (const g of p.grupos) {
    for (const it of adm.titulos.filter((t) => g.titulos.includes(t.id))) {
      l.push(`• ${it.descricao || it.id}: ${reais(it.principal + it.juros + it.multa + it.correcao)}`);
    }
    l.push(`Total atualizado: ${reais(g.atualizado)}.`);
    const opcoes = g.opcoes.filter((o) => !o.depende_de_autorizacao);
    const cartao = opcoes.find((o) => o.meio === 'cartao');
    const unico = opcoes.find((o) => o.meio === 'boleto' && o.max_parcelas === 1);
    if (cartao && unico && cartao.total === unico.total) {
      l.push(`• Cartão de crédito em até ${cartao.max_parcelas}x ou boleto único (com PIX): *${reais(cartao.total)}* (economia de ${reais(cartao.economia)})`);
    } else {
      if (cartao) l.push(`• Cartão de crédito em até ${cartao.max_parcelas}x: *${reais(cartao.total)}*`);
      if (unico) l.push(`• Boleto único (com PIX): *${reais(unico.total)}*`);
    }
    for (const o of opcoes.filter((x) => x.meio === 'boleto' && x.max_parcelas > 1)) {
      l.push(`• Boleto em ${o.max_parcelas}x: ${reais(o.total)} (${o.max_parcelas}x de ${reais(o.parcelas[o.parcelas.length - 1])})`);
    }
  }
  l.push('Sem honorários nem custas, pois esses débitos não estão em cobrança judicial.');
  for (const a of p.alertas) if (a.tipo === 'indicio_prescricao' || a.tipo === 'autorizacao') pendencias.push(a);
  if (p.grupos.some((g) => g.regime === 'quebra')) pendencias.push({ tipo: 'quebra_administrativa', texto: 'ha titulo de quebra fora de execucao: conferir o regime com o titular' });
  return { texto: l.join('\n'), proposta: p, pendencias };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = propostaAdministrativa(JSON.parse(readFileSync(process.argv[2], 'utf8')));
  console.log(r.texto);
  for (const p of r.pendencias) console.log(`PENDENCIA ${p.tipo}: ${p.texto}`);
}