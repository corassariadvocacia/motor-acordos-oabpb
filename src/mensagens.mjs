// Minutas de mensagem. Nada aqui envia: o envio e ato do titular ou da equipe.
import { emReais, dataValida } from './motor.mjs';

const PROIBIDAS = [/urgent/i, /urg[êe]ncia/i];

// CPF com digitos verificadores validos, com ou sem pontuacao. Telefone e numero de processo nao sao CPF.
const cpfValido = (d) => {
  if (!/^\d{11}$/.test(d) || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
};
export function contemCPF(texto) {
  // formato de CPF com pontuacao e barrado mesmo com digito verificador errado: por prudencia, nao sai
  if (/(?<!\d)\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/.test(texto)) return true;
  const candidatos = String(texto).match(/(?<!\d)\d{3}[ .]?\d{3}[ .]?\d{3}[ -]?\d{2}(?!\d)/g) || [];
  return candidatos.some((c) => cpfValido(c.replace(/\D/g, '')));
}

export function validarMensagem(texto) {
  const erros = [];
  if (!texto || texto.trim().length < 20) erros.push('mensagem vazia ou curta demais');
  for (const re of PROIBIDAS) if (re.test(texto)) erros.push('contem termo vetado pelo titular (urgente/urgencia)');
  if (contemCPF(texto)) erros.push('contem CPF');
  if (/\{\{|\}\}|undefined|NaN|null|_{2,}|\[[^\]]*\]|<[^>]*>|\bX{2,}[.,\/X]/.test(texto)) erros.push('contem lacuna ou valor nao preenchido');
  // titular, 25/11/2026: mensagem de acordo detalhada e com formatacao propria do WhatsApp — *negrito* e _italico_ de um
  // caractere, listas com •, sem marcacao de Markdown que o WhatsApp mostra crua (**, ##, links [](), tabelas com |)
  if (/\*\*|^#{1,6}\s|\]\(|^\s*\|.*\|\s*$|```/m.test(texto)) erros.push('formatacao fora do padrao do WhatsApp (use *negrito*, _italico_ e listas com •)');
  const asteriscos = (texto.match(/\*/g) || []).length;
  if (asteriscos % 2) erros.push('negrito do WhatsApp desbalanceado (numero impar de *)');
  return { ok: erros.length === 0, erros };
}

const rotulo = (o) => {
  const pct = Math.round(o.desconto_juros_multa * 100);
  const n = o.max_parcelas;
  // L-088: o boleto de parcela unica e o pagamento a vista (com PIX); o parcelado e outra opcao, com encargos
  const meio = o.meio === 'cartao' ? `cartão de crédito em até ${n}x`
    : (n === 1 ? 'boleto único (à vista, com opção de PIX)' : `boleto em até ${n}x`);
  // as parcelas exibidas tem de somar o total: o resto de centavos vai na primeira, como em parcelar()
  const base = Math.floor(o.total / n); const resto = o.total - base * n;
  const parc = n > 1 ? (resto ? ` (1ª de ${emReais(base + resto)} e ${n - 1}x de ${emReais(base)})` : ` (${n}x de ${emReais(base)})`) : '';
  const aut = (o.depende_de_autorizacao ? ', sujeito a autorização' : '') + (o.condicao ? ', conforme o limite da bandeira do cartão' : '');
  // na quebra nao ha REFIS: o beneficio do cartao e descrito como retirada de juros e multa
  const pctC = Math.round((o.desconto_correcao ?? 0) * 100);
  const corr = pctC ? ` e ${pctC}% de desconto na correção` : '';
  const beneficio = (!pct ? '' : (o.regime === 'quebra' ? (pct === 100 ? ` — sem juros e multa${corr ? ' e com' + corr.slice(2) : ''}` : ` — juros e multa reduzidos em ${pct}%`) : ` — ${pct}% de desconto em juros e multa${corr}`));
  return `- ${meio}: ${emReais(o.total)}${parc}${beneficio}${aut}`;
};

const lista = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`);
const dataBR = (iso) => { if (!dataValida(iso)) throw new Error('data invalida: use AAAA-MM-DD'); const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; };

// Cabecalho do grupo: diz a que titulos se refere e se estao na execucao (licao L-013).
function cabecalho(g, n) {
  const itens = g.itens || [];
  const nomes = itens.map((i) => i.descricao).filter(Boolean);
  const todosNaExec = itens.length > 0 && itens.every((i) => i.em_execucao === true);
  // so afirma que esta fora quando isso foi conferido (false); nao informado (null) nao autoriza a afirmacao
  const nenhumNaExec = itens.length > 0 && itens.every((i) => i.em_execucao === false);
  const onde = todosNaExec ? 'Na execução' : (nenhumNaExec ? 'Fora desta execução' : 'Débitos');
  const oque = nomes.length === itens.length && nomes.length ? `: ${lista(nomes)}` : '';
  const regime = g.regime === 'refis'
    ? 'com as condições do REFIS:'
    : 'Por se tratar de acordo anterior não cumprido, o REFIS não se aplica a este valor:';
  return g.regime === 'refis'
    ? `${n}) ${onde}${oque}. Valor atualizado: ${emReais(g.atualizado)}, ${regime}`
    : `${n}) ${onde}${oque}. Valor atualizado: ${emReais(g.atualizado)}. ${regime}`;
}

/**
 * Minuta de proposta. Comeca pelo que esta na execucao (e o que o advogado costuma perguntar) e nomeia cada grupo.
 * saudacao, consultadoEm (AAAA-MM-DD) e observacoes (frases prontas, validadas) sao opcionais.
 */
export function minutaProposta({ tratamento, nome, processo, proposta, saudacao = null, consultadoEm = null, observacoes = [] }) {
  const l = [];
  if (saudacao) l.push(`${tratamento} ${nome}, ${saudacao}`);
  l.push(`${saudacao ? 'Segue' : `${tratamento} ${nome}, segue`} a posição para acordo${processo ? ` no processo ${processo}` : ''}${consultadoEm ? `, em consulta de ${dataBR(consultadoEm)}` : ''}.`);
  const naExec = (g) => ((g.itens || []).some((i) => i.em_execucao === true) ? 0 : 1);
  const grupos = [...proposta.grupos].sort((a, b) => naExec(a) - naExec(b));
  grupos.forEach((g, i) => {
    l.push('', cabecalho(g, i + 1));
    for (const o of g.opcoes) l.push(rotulo(o));
    // na execucao, honorarios e custas sao certos: mostra o desembolso total de cada meio (o advogado quer saber quanto paga)
    const custasG = proposta.custas_honorarios.custas;
    if ((g.itens || []).length && g.itens.every((it) => it.em_execucao === true) && custasG !== null) {
      // L-088: com boleto a vista e parcelado no mesmo grupo, cada total diz a que boleto se refere
      const nomeMeio = (o) => (o.meio === 'cartao' ? 'no cartão' : (o.max_parcelas === 1 ? 'no boleto à vista' : `no boleto em até ${o.max_parcelas}x`));
      const rot = proposta.custas_honorarios.custas_ressarcidas ? 'Total com honorários' : 'Total com honorários e custas';
      l.push(`${rot}: ${g.opcoes.map((o) => `${emReais(o.total + o.honorarios + custasG)} ${nomeMeio(o)}`).join('; ')}.`);
    }
  });
  const pct = Math.round(proposta.custas_honorarios.honorarios_pct * 100);
  const custas = proposta.custas_honorarios.custas;
  const ress = proposta.custas_honorarios.custas_ressarcidas;
  if (ress) l.push('', `Sobre o valor negociado incidem honorários de ${pct}%. As custas da distribuição da execução (${emReais(ress.valor)}) já foram ressarcidas em ${dataBR(ress.data)} e não serão cobradas de novo.`);
  else l.push('', `Sobre o valor negociado incidem honorários de ${pct}%${custas === null ? ' e as custas da distribuição da execução, cujo valor informaremos junto com o termo' : ` e as custas da distribuição da execução, de ${emReais(custas)}`}.`);
  for (const f of (proposta.fora_do_acordo_detalhe || [])) {
    if ((proposta.alertas || []).some((a) => a.tipo === 'anuidade_corrente_fora' && a.titulo === f.id)) {
      l.push(`Há também a anuidade de ${f.exercicio} em aberto (${emReais(f.atualizado)}, valor atualizado). Se quiser incluí-la, informamos as condições.`);
    }
  }
  for (const o of observacoes) l.push(o);
  l.push('Qual opção prefere?');
  return l.join('\n');
}

export function minutaEncerramento({ tratamento, nome, processo, dataExtincao, dataDesbloqueio, pendencia = null, consultadoEm, boletos = null }) {
  const l = [`${tratamento} ${nome}, boa tarde.`,
    `Informamos que o acordo foi homologado e a execução ${processo} foi extinta em ${dataExtincao}.${dataDesbloqueio ? ` O desbloqueio dos valores foi certificado pela Vara em ${dataDesbloqueio}.` : ''}`];
  const pedirComprovante = 'Se o pagamento já foi feito, por gentileza nos envie o comprovante para a baixa. Se preferir, reenviamos o boleto com nova data.';
  if (boletos && boletos.length > 1) {
    // licao L-014: acordo de parcela unica emitido em mais de um boleto
    const pagos = boletos.filter((b) => b.pago); const abertos = boletos.filter((b) => !b.pago);
    const vencs = [...new Set(boletos.map((b) => b.vencimento).filter(Boolean))];
    const quando = vencs.length === 1 && boletos.every((b) => b.vencimento) ? `, todos com vencimento em ${vencs[0]}` : '';
    const de = (xs) => `${xs.length === 1 ? 'o de' : 'os de'} ${lista(xs.map((b) => emReais(b.valor)))}`;
    l.push(`O acordo de ${emReais(boletos.reduce((a, b) => a + b.valor, 0))} foi emitido em ${boletos.length} boletos${quando}: ${lista(boletos.map((b) => emReais(b.valor)))}.`);
    if (!abertos.length) l.push(`Em consulta de ${consultadoEm}, todos constam pagos.`);
    else {
      const ref = pendencia && pendencia.referencia ? ` (${pendencia.referencia})` : '';
      l.push(`Em consulta de ${consultadoEm}, ${pagos.length ? `consta pago ${de(pagos)} e em aberto ${de(abertos)}` : `constam em aberto ${de(abertos)}`}${ref}.`, pedirComprovante);
    }
  } else if (pendencia) {
    l.push(`Em consulta de ${consultadoEm}, consta em aberto a parcela de ${emReais(pendencia.valor)}, com vencimento em ${pendencia.vencimento}${pendencia.referencia ? ` (${pendencia.referencia})` : ''}.`, pedirComprovante);
  }
  l.push('Pedimos desculpas pela demora no retorno por este canal e seguimos à disposição.');
  return l.join('\n');
}

// ---------------------------------------------------------------------------------------------
// Padrao de proposta (titular, 23/11/2026): uma secao por execucao, so titulos em execucao,
// opcoes de boleto e cartao, total por opcao ja com os honorarios de 10% do valor acordado.
// Devolve { texto, pendencias, pronta }: com pendencia, a minuta NAO esta pronta para envio.
// ---------------------------------------------------------------------------------------------
const rotuloPadrao = (o) => {
  const n = o.max_parcelas;
  if (o.meio === 'cartao') return `Cartão em até ${n}x, sem juros e multa${o.desconto_correcao ? ` e com ${Math.round(o.desconto_correcao * 100)}% de desconto na correção` : ''}${o.condicao ? ' (conforme o limite da bandeira)' : ''}`;
  if (n === 1) return 'Boleto à vista';
  return `Boleto em até ${n}x`;
};
const ordemOpcao = (o) => (o.meio === 'cartao' ? 100 : 0) + o.max_parcelas;
const nomeExecucao = (b) => (b.processo ? `Execução nº ${b.processo} — anuidades de ${b.exercicios}` : `Execução das anuidades de ${b.exercicios}`);
const curtoExecucao = (b) => `execução das anuidades de ${b.exercicios}`;

export function minutaPadrao({ tratamento, nome, saudacao, consultadoEm, blocos }) {
  if (!Array.isArray(blocos) || !blocos.length) throw new Error('informe ao menos uma execucao');
  const pend = [];
  const l = [`${tratamento} ${nome}, ${saudacao}`,
    `Segue a proposta para ${blocos.length > 1 ? `as ${blocos.length} execuções` : 'a execução'} de anuidades em seu nome, com valores de ${dataBR(consultadoEm)}.`];
  const notas = [];
  blocos.forEach((b, i) => {
    if (!b.exercicios || !b.origem || !b.proposta) throw new Error(`execucao ${i + 1}: informe exercicios, origem e proposta`);
    const p = b.proposta;
    const fora = (p.fora_do_acordo || []).length;
    if (fora) throw new Error(`execucao ${i + 1}: so titulos em execucao entram na proposta (${fora} fora)`);
    const g = p.grupos;
    if (g.length !== 1) throw new Error(`execucao ${i + 1}: esperado um unico regime por execucao, veio ${g.length}`);
    if (!b.processo) pend.push({ tipo: 'processo_sem_numero', texto: `numero do processo da ${curtoExecucao(b)} nao localizado` });
    const ch = p.custas_honorarios; const pct = ch.honorarios_pct;
    let custas = 0;
    if (ch.custas_ressarcidas) notas.push(`As custas da ${curtoExecucao(b)} já foram ressarcidas à OAB/PB em ${dataBR(ch.custas_ressarcidas.data)}, no acordo anterior, e não serão cobradas de novo.`);
    else if (ch.custas === null) pend.push({ tipo: 'custas_desconhecidas', texto: `custas da distribuicao da ${curtoExecucao(b)} nao informadas` });
    else custas = ch.custas;
    l.push('', `*${i + 1}) ${nomeExecucao(b)}*`, `${b.origem}: ${emReais(g[0].atualizado)}`);
    for (const o of [...g[0].opcoes].sort((x, y) => ordemOpcao(x) - ordemOpcao(y))) {
      const hon = Math.round(o.total * pct);
      if (hon !== o.honorarios) throw new Error(`honorarios divergentes em ${o.id}`);
      const extra = custas ? ` + custas ${emReais(custas)}` : '';
      l.push(`• ${rotuloPadrao(o)}: *${emReais(o.total + hon + custas)}* (${emReais(o.total)} + honorários ${emReais(hon)}${extra})`);
    }
    if (b.bloqueio) {
      const bl = b.bloqueio;
      notas.push(`Na ${curtoExecucao(b)} há ordens de bloqueio ativas de ${dataBR(bl.inicio)} a ${dataBR(bl.fim)}${bl.extrato ? '' : ', ainda sem extrato nos autos; o valor que tiver sido bloqueado é abatido do saldo e os totais são recalculados antes da emissão do boleto'}. Confirmado o pagamento, requeremos ao Juízo a interrupção das ordens e a suspensão ou a extinção da execução, conforme o caso.`);
    }
  });
  l.push('', `Os honorários são de ${Math.round(blocos[0].proposta.custas_honorarios.honorarios_pct * 100)}% sobre o valor acordado e já estão somados nos totais.`);
  for (const n of notas) l.push(n);
  l.push(blocos.length > 1 ? 'Qual opção prefere em cada execução?' : 'Qual opção prefere?');
  const texto = l.join('\n');
  const v = validarMensagem(texto);
  if (!v.ok) pend.push(...v.erros.map((e) => ({ tipo: 'texto_invalido', texto: e })));
  return { texto, pendencias: pend, pronta: pend.length === 0 };
}

// Padrao direto de 23/11/2026 13h52 (licao L-040): diz exatamente o que e devido, o total de cada meio
// e conduz ao cartao, que leva ao pedido de extincao. Uma secao por execucao em curso.
const parcelasTexto = (total, n) => {
  if (n <= 1) return '';
  const base = Math.floor(total / n); const resto = total - base * n;
  return resto ? `1ª de ${emReais(base + resto)} e ${n - 1}x de ${emReais(base)}` : `${n}x de ${emReais(base)}`;
};
export function minutaDireta({ tratamento, nome, saudacao, consultadoEm, blocos }) {
  if (!Array.isArray(blocos) || !blocos.length) throw new Error('informe ao menos uma execucao');
  const pend = []; const l = [`${tratamento} ${nome}, ${saudacao}`];
  const varias = blocos.length > 1;
  l.push(varias ? `Segue a proposta para encerrar as ${blocos.length} execuções de anuidades em seu nome. Valores de ${dataBR(consultadoEm)}.`
    : `Segue a proposta para encerrar a Execução nº ${blocos[0].processo} (anuidades de ${blocos[0].exercicios}). Valores de ${dataBR(consultadoEm)}.`);
  blocos.forEach((b, i) => {
    if (!b.processo) throw new Error(`execucao ${i + 1}: numero do processo ausente`);
    if (!b.exercicios || !b.origem || !b.proposta) throw new Error(`execucao ${i + 1}: informe exercicios, origem e proposta`);
    const p = b.proposta;
    if ((p.fora_do_acordo || []).length) throw new Error(`execucao ${i + 1}: so titulos em execucao entram na proposta`);
    if (p.grupos.length !== 1) throw new Error(`execucao ${i + 1}: esperado um unico regime por execucao`);
    const g = p.grupos[0]; const ch = p.custas_honorarios; const pct = Math.round(ch.honorarios_pct * 100);
    let custas = 0;
    if (!ch.custas_ressarcidas) { if (ch.custas === null) pend.push({ tipo: 'custas_desconhecidas', texto: `custas da execucao ${b.processo} nao informadas` }); else custas = ch.custas; }
    const cartao = g.opcoes.filter((o) => o.meio === 'cartao'); const boletos = g.opcoes.filter((o) => o.meio !== 'cartao');
    if (cartao.length !== 1 || !boletos.length) throw new Error(`execucao ${i + 1}: esperado um cartao e ao menos um boleto`);
    const tot = (o) => o.total + o.honorarios + custas;
    const s = g.soma;
    if (varias) l.push('', `*Execução nº ${b.processo} — anuidades de ${b.exercicios}*`);
    l.push('', '*O que está em aberto*', `${b.origem}: *${emReais(g.atualizado)}*`);
    // discriminacao opcional (licao L-049): cada item com o valor atualizado; a soma tem de fechar com o total
    if (b.discriminacao) {
      const soma = b.discriminacao.reduce((a, d) => a + d.valor, 0);
      if (soma !== g.atualizado) throw new Error(`execucao ${i + 1}: discriminacao soma ${soma}, total ${g.atualizado}`);
      const comOriginal = b.discriminacao.every((d) => Number.isInteger(d.original));
      if (comOriginal) {
        const so = b.discriminacao.reduce((a, d) => a + d.original, 0);
        if (so !== s.principal_original) throw new Error(`execucao ${i + 1}: discriminacao do valor original soma ${so}, esperado ${s.principal_original}`);
      }
      for (const d of b.discriminacao) l.push(`• ${d.rotulo}: ${emReais(d.valor)}${comOriginal ? ` (valor original ${emReais(d.original)})` : ''}`);
      l.push(s.principal_original < s.principal
        ? `Composição do total: ${emReais(s.principal_original)} de valor original das anuidades + ${emReais(g.atualizado - s.principal_original)} de juros, multa e correção.`
        : `Composição do total: ${emReais(s.principal)} de valor principal + ${emReais(s.juros)} de juros + ${emReais(s.multa)} de multa + ${emReais(s.correcao)} de correção.`);
    } else if (s.principal_original < s.principal) {
      // 1.16.0 (titular, 03/12/2026, P-20261202-008): titulo de quebra traz no principal os encargos do acordo anterior;
      // chamar o principal de "anuidades" fazia o acordo parecer desconto no valor das anuidades
      l.push(`${emReais(s.principal_original)} de valor original das anuidades + ${emReais(g.atualizado - s.principal_original)} de juros, multa e correção (inclusive os já somados na parcela do acordo anterior).`);
    } else {
      l.push(`${emReais(s.principal)} de anuidades + ${emReais(s.juros)} de juros + ${emReais(s.multa)} de multa + ${emReais(s.correcao)} de correção.`);
    }
    // titular, 25/11/2026: custas e honorarios NAO fazem parte do parcelamento — vao em boleto ou link de cartao
    // separado, com o vencimento da 1a parcela. As parcelas mostradas sao so das anuidades.
    if (ch.cobranca !== 'separada') throw new Error(`execucao ${i + 1}: regra de cobranca das custas e honorarios ausente (esperado 'separada')`);
    const c = cartao[0];
    // L-088: o boleto a vista (parcela unica, com PIX) empata com o cartao; a vantagem do cartao e contada sobre o boleto parcelado
    const parcelados = boletos.filter((o) => o.max_parcelas > 1);
    const vistas = boletos.filter((o) => o.max_parcelas === 1);
    if (vistas.some((o) => tot(o) !== tot(c))) throw new Error(`execucao ${i + 1}: o boleto a vista deve sair no valor do cartao (L-088)`);
    if (boletos.some((o) => tot(o) < tot(c))) throw new Error(`execucao ${i + 1}: ha boleto mais barato que o cartao — revise antes de conduzir ao cartao`);
    // a vantagem do cartao e contada sobre o boleto parcelado (L-088: na quebra e no REFIS)
    const base = parcelados;
    const melhorBoleto = base.length ? Math.min(...base.map(tot)) : null;
    if (melhorBoleto !== null && tot(c) >= melhorBoleto) throw new Error(`execucao ${i + 1}: o cartao nao e a opcao mais vantajosa — revise antes de conduzir ao cartao`);
    // L-095: o cartao (e o boleto unico) tiram juros, multa e parte da correcao
    const semCorr = c.desconto_correcao ? `Sem juros e multa e com ${Math.round(c.desconto_correcao * 100)}% de desconto na correção` : 'Sem juros e multa';
    const apartado = (o, onde) => {
      const v = o.honorarios + custas;
      const rot = custas ? `Honorários (${pct}%) e custas` : `Honorários (${pct}%)`;
      const det = custas ? ` (${emReais(o.honorarios)} de honorários + ${emReais(custas)} de custas)` : '';
      // boleto a vista (L-088): nao ha parcelamento; honorarios e custas vencem no mesmo dia
      if (o.meio !== 'cartao' && o.max_parcelas === 1) return `• ${rot}: ${emReais(v)}${det}, em ${onde}, com o mesmo vencimento`;
      return `• ${rot}: ${emReais(v)}${det}, em ${onde}, com vencimento na data da 1ª parcela (não entram no parcelamento)`;
    };
    const anuidades = (o, quando) => `• Anuidades: ${emReais(o.total)} ${quando}${o.max_parcelas > 1 ? ` (${parcelasTexto(o.total, o.max_parcelas)})` : ''}`;
    l.push('', '*Opção 1 — Cartão de crédito (a mais vantajosa)*',
      `Total para quitar: *${emReais(tot(c))}*`,
      anuidades(c, `em até ${c.max_parcelas}x no cartão`),
      apartado(c, 'link de cartão separado'),
      ...(melhorBoleto === null ? [] : [`${semCorr}: ${emReais(melhorBoleto - tot(c))} a menos que no boleto parcelado.`]),
      'Confirmado o pagamento, requeremos ao Juízo a extinção da execução e a interrupção das ordens de bloqueio.');
    l.push('', '*Opção 2 — Boleto*');
    // 1.16.0 (P-20261202-008): subtitulo por boleto; dois "Total para quitar" seguidos confundiam a vista e parcelado
    [...boletos].sort((x, y) => x.max_parcelas - y.max_parcelas).forEach((o, k) => {
      const quando = o.max_parcelas === 1 ? 'à vista, em boleto único (com opção de PIX), no mesmo valor do cartão' : `em até ${o.max_parcelas}x`;
      const sub = o.max_parcelas === 1 ? 'À vista (boleto único ou PIX):' : `Parcelado em até ${o.max_parcelas}x:`;
      if (k > 0) l.push('');
      l.push(sub, `Total para quitar: *${emReais(tot(o))}*`, anuidades(o, quando), apartado(o, 'boleto separado'));
    });
    l.push('À vista: requeremos a extinção da execução após a compensação. Parcelado: requeremos a suspensão da execução até a última parcela e, quitada, a extinção.');
    const obs = [];
    if (ch.custas_ressarcidas) obs.push(`• As custas da execução já foram ressarcidas à OAB/PB em ${dataBR(ch.custas_ressarcidas.data)}, no acordo anterior, e não serão cobradas de novo.`);
    if (b.bloqueio) obs.push(`• Há ordens de bloqueio ativas de ${dataBR(b.bloqueio.inicio)} a ${dataBR(b.bloqueio.fim)}${b.bloqueio.extrato ? '' : ', ainda sem extrato nos autos'}. Confirmado o pagamento do acordo, requeremos o desbloqueio de qualquer valor que venha a ser bloqueado.`);
    if (obs.length) l.push('', '*Observações*', ...obs);
  });
  l.push('', 'Responda "cartão" ou "boleto" para seguirmos com a emissão.');
  const texto = l.join('\n');
  const v = validarMensagem(texto);
  if (!v.ok) pend.push(...v.erros.map((e) => ({ tipo: 'texto_invalido', texto: e })));
  return { texto, pendencias: pend, pronta: pend.length === 0 };
}
