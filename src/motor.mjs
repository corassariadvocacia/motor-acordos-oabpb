// Motor de proposta de acordo de anuidades - OAB/PB.
// Funcoes puras: nao acessam rede, nao gravam nada, nao enviam mensagem.
// Dinheiro sempre em centavos inteiros.

export const paraCentavos = (v) => {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error(`valor invalido: ${v}`);
    return Math.round(v * 100);
  }
  const s = String(v).trim();
  if (!/^-?\d{1,3}(\.\d{3})*(,\d{1,2})?$|^-?\d+(,\d{1,2})?$/.test(s)) throw new Error(`valor invalido: "${v}"`);
  return Math.round(Number(s.replace(/\./g, '').replace(',', '.')) * 100);
};

export const emReais = (c) => {
  const neg = c < 0; const a = Math.abs(c);
  const inteiro = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${neg ? '-' : ''}R$ ${inteiro},${String(a % 100).padStart(2, '0')}`;
};

// Divide o total em n parcelas; a diferenca de centavos vai na primeira.
export const parcelar = (totalC, n) => {
  if (!Number.isInteger(n) || n < 1) throw new Error(`numero de parcelas invalido: ${n}`);
  const base = Math.floor(totalC / n);
  const resto = totalC - base * n;
  return Array.from({ length: n }, (_, i) => base + (i === 0 ? resto : 0));
};

const CAMPOS = ['principal', 'juros', 'multa', 'correcao'];

// Data AAAA-MM-DD que existe no calendario (30/02 e mes 13 sao recusados).
export const dataValida = (d) => {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const [a, m, dia] = d.split('-').map(Number);
  const x = new Date(Date.UTC(a, m - 1, dia));
  return x.getUTCFullYear() === a && x.getUTCMonth() === m - 1 && x.getUTCDate() === dia;
};

// Confere o formato do arquivo de regras e devolve a lista de erros, cada um com o caminho do campo.
// L-095 (titular, 27/11/2026 11h07): no cartao e no boleto a vista (100% de desconto em juros e multa) sai tambem parte
// da correcao (50%); a correcao nunca sai inteira (L-094) e, nos parcelados, fica inteira
const erroDescontoCorrecao = (dc, djm, onde) => {
  if (dc === undefined || dc === 0) return [];
  if (typeof dc !== 'number' || !(dc > 0 && dc < 1)) return [`${onde}: desconto_correcao deve ser fracao entre 0 e 1, exclusive — a correcao nunca e dispensada inteira (L-094)`];
  if (djm !== 1) return [`${onde}: desconto_correcao so no cartao e no boleto a vista, com 100% de desconto em juros e multa (L-095)`];
  return [];
};

export function validarRegras(r) {
  const e = [];
  const frac = (v) => typeof v === 'number' && v >= 0 && v <= 1;
  const parc = (v) => Number.isInteger(v) && v >= 1;
  if (!r || typeof r !== 'object') return ['regras ausentes'];
  if (!r.versao) e.push('regras.versao ausente');
  if (!Array.isArray(r.refis?.faixas) || !r.refis.faixas.length) e.push('regras.refis.faixas ausente ou vazio');
  else r.refis.faixas.forEach((f, i) => {
    if (!f.id) e.push(`refis.faixas[${i}].id ausente`);
    if (!frac(f.desconto_juros_multa)) e.push(`refis.faixas[${i}].desconto_juros_multa deve estar entre 0 e 1`);
    if (!Array.isArray(f.meios) || !f.meios.length) e.push(`refis.faixas[${i}].meios ausente ou vazio`);
    else f.meios.forEach((m, j) => {
      if (!['boleto', 'cartao'].includes(m.meio)) e.push(`refis.faixas[${i}].meios[${j}].meio invalido`);
      if (!parc(m.max_parcelas)) e.push(`refis.faixas[${i}].meios[${j}].max_parcelas deve ser inteiro >= 1`);
      // L-088 (titular, 25/11/2026, estendida ao REFIS as 19h14): boleto a vista = valor do cartao
      // L-094 (titular, 27/11/2026): a correcao nunca e dispensada — no cartao e no boleto a vista saem so juros e multa
      const aVista = m.meio === 'boleto' && m.max_parcelas === 1;
      if (m.dispensa_correcao) e.push(`refis.faixas[${i}].meios[${j}]: a correcao (IPCA) nunca e dispensada (L-094) — retire dispensa_correcao`);
      if (aVista && f.desconto_juros_multa !== 1) e.push(`refis.faixas[${i}].meios[${j}]: boleto a vista deve sair no valor do cartao (L-088: 100% de desconto em juros e multa)`);
      e.push(...erroDescontoCorrecao(m.desconto_correcao, f.desconto_juros_multa, `refis.faixas[${i}].meios[${j}]`));
    });
    // L-088 + L-095: boleto a vista e cartao da mesma faixa com o mesmo desconto na correcao
    const dcs = new Set(f.meios.filter((m) => m.meio === 'cartao' || (m.meio === 'boleto' && m.max_parcelas === 1)).map((m) => m.desconto_correcao ?? 0));
    if (Array.isArray(f.meios) && dcs.size > 1) e.push(`refis.faixas[${i}]: boleto a vista deve sair no valor do cartao (L-088) — mesmo desconto_correcao nos dois`);
  });
  if (!Array.isArray(r.quebra?.opcoes) || !r.quebra.opcoes.length) e.push('regras.quebra.opcoes ausente ou vazio');
  else r.quebra.opcoes.forEach((o, i) => {
    if (!o.id) e.push(`quebra.opcoes[${i}].id ausente`);
    if (!['boleto', 'cartao'].includes(o.meio)) e.push(`quebra.opcoes[${i}].meio invalido`);
    if (!frac(o.desconto_juros_multa)) e.push(`quebra.opcoes[${i}].desconto_juros_multa deve estar entre 0 e 1`);
    if (!parc(o.max_parcelas)) e.push(`quebra.opcoes[${i}].max_parcelas deve ser inteiro >= 1`);
    // L-088 (titular, 25/11/2026): o boleto unico (a vista, com PIX) sai no valor do cartao
    // L-094 (titular, 27/11/2026): a correcao nunca e dispensada; no cartao e no boleto a vista saem so juros e multa
    const aVista = o.meio === 'boleto' && o.max_parcelas === 1;
    if (o.dispensa_correcao) e.push(`quebra.opcoes[${i}]: a correcao (IPCA) nunca e dispensada (L-094) — retire dispensa_correcao`);
    if (aVista && o.desconto_juros_multa !== 1) e.push(`quebra.opcoes[${i}]: boleto a vista deve sair no valor do cartao (L-088: 100% de desconto em juros e multa)`);
    e.push(...erroDescontoCorrecao(o.desconto_correcao, o.desconto_juros_multa, `quebra.opcoes[${i}]`));
  });
  if (Array.isArray(r.quebra?.opcoes)) {
    const dcs = new Set(r.quebra.opcoes.filter((o) => o.meio === 'cartao' || (o.meio === 'boleto' && o.max_parcelas === 1)).map((o) => o.desconto_correcao ?? 0));
    if (dcs.size > 1) e.push('quebra.opcoes: boleto a vista deve sair no valor do cartao (L-088) — mesmo desconto_correcao nos dois');
  }
  if (!Number.isInteger(r.alertas?.anos_indicio_prescricao)) e.push('regras.alertas.anos_indicio_prescricao ausente');
  if (!Number.isInteger(r.alertas?.exercicio_corrente)) e.push('regras.alertas.exercicio_corrente ausente');
  if (!r.custas_honorarios || !frac(r.custas_honorarios.honorarios_pct)) e.push('regras.custas_honorarios.honorarios_pct deve estar entre 0 e 1');
  // titular, 25/11/2026: custas e honorarios fora do parcelamento, em boleto ou link de cartao separado
  if (r.custas_honorarios && r.custas_honorarios.cobranca !== 'separada') e.push("regras.custas_honorarios.cobranca deve ser 'separada': custas e honorarios nao entram no parcelamento");
  if (r.conciliacao && (!dataValida(r.conciliacao.vigencia) || !frac(r.conciliacao.tolerancia_saldo_peticionado))) e.push('regras.conciliacao: vigencia AAAA-MM-DD e tolerancia_saldo_peticionado entre 0 e 1');
  if (r.ocr && (!dataValida(r.ocr.vigencia) || typeof r.ocr.exige_ocr !== 'boolean')) e.push('regras.ocr: vigencia AAAA-MM-DD e exige_ocr booleano');
  if (r.correcao_monetaria?.dispensa !== false) e.push('regras.correcao_monetaria.dispensa deve ser false: a correcao nao e dispensada');
  return e;
}

export function validarTitulo(t) {
  const erros = [];
  if (!t || typeof t !== 'object') return ['titulo ausente'];
  if (!t.id) erros.push('titulo sem id');
  for (const c of CAMPOS) {
    if (!Number.isInteger(t[c]) || t[c] < 0) erros.push(`${t.id || '?'}: ${c} deve ser inteiro em centavos >= 0`);
  }
  if (typeof t.quebra !== 'boolean') erros.push(`${t.id || '?'}: campo quebra (true/false) obrigatorio`);
  if (t.vencimento !== undefined && !dataValida(t.vencimento)) erros.push(`${t.id}: vencimento deve ser uma data real no formato AAAA-MM-DD`);
  if (t.em_execucao !== undefined && typeof t.em_execucao !== 'boolean') erros.push(`${t.id || '?'}: em_execucao, quando informado, deve ser true ou false`);
  if (t.no_acordo !== undefined && typeof t.no_acordo !== 'boolean') erros.push(`${t.id || '?'}: no_acordo, quando informado, deve ser true ou false`);
  // licao L-050: titulo de reagrupamento (quebra de acordo) traz encargos dentro do principal; principal_original e o valor
  // original das anuidades, lido no SIGA (coluna Valor das parcelas); e a base do cartao sem juros, multa e correcao
  if (t.principal_original !== undefined && (!Number.isInteger(t.principal_original) || t.principal_original < 0 || t.principal_original > t.principal)) erros.push(`${t.id || '?'}: principal_original deve ser inteiro em centavos entre 0 e o principal`);
  // L-094: IPCA das anuidades originais ate o reagrupamento, que o principal do titulo de reagrupamento ja embute
  if (t.correcao_original !== undefined && (!Number.isInteger(t.correcao_original) || t.correcao_original < 0 || t.principal_original === undefined || t.principal_original + t.correcao_original > t.principal)) erros.push(`${t.id || '?'}: correcao_original exige principal_original e deve ser inteiro em centavos, com principal_original + correcao_original <= principal`);
  return erros;
}

const somar = (ts) => ts.reduce((a, t) => ({
  principal: a.principal + t.principal, juros: a.juros + t.juros,
  multa: a.multa + t.multa, correcao: a.correcao + t.correcao,
  principal_original: a.principal_original + (t.principal_original ?? t.principal),
  correcao_original: a.correcao_original + (t.correcao_original ?? 0),
}), { principal: 0, juros: 0, multa: 0, correcao: 0, principal_original: 0, correcao_original: 0 });

// total = principal + correcao + (1 - desconto) x (juros + multa). L-094 (titular, 27/11/2026): a correcao nunca e dispensada;
// com 100% de desconto (cartao e boleto a vista) saem so juros e multa — inclusive os que o reagrupamento somou ao principal:
// a base passa a ser principal_original + correcao_original (IPCA das anuidades originais) + correcao do portal
// L-095 (titular, 27/11/2026 11h07): com 100% de desconto em juros e multa, sai tambem descontoCorrecao (0,5) da correcao
export const totalComDesconto = (s, desconto, descontoCorrecao = 0) => {
  if (!(desconto >= 0 && desconto <= 1)) throw new Error(`desconto fora de 0..1: ${desconto}`);
  if (descontoCorrecao === true || descontoCorrecao >= 1) throw new Error('a correcao (IPCA) nunca e dispensada (L-094)');
  if (!(typeof descontoCorrecao === 'number' && descontoCorrecao >= 0)) throw new Error(`desconto da correcao invalido: ${descontoCorrecao}`);
  // conta em inteiros (milesimos) para nao herdar erro de ponto flutuante
  const restante = 1000 - Math.round(desconto * 1000);
  const restCorr = 1000 - Math.round(descontoCorrecao * 1000);
  if (restCorr !== 1000 && restante !== 0) throw new Error('desconto na correcao so com 100% de desconto em juros e multa (L-095)');
  const total = (restante === 0 && s.principal_original !== undefined && s.principal_original < s.principal)
    ? s.principal_original + Math.round(((s.correcao_original ?? 0) + s.correcao) * restCorr / 1000)
    : s.principal + Math.round((s.correcao * restCorr) / 1000) + Math.round(((s.juros + s.multa) * restante) / 1000);
  // 1.16.0 (titular, 03/12/2026, P-20261202-008): o piso e o valor original das anuidades; nunca se perdoa principal
  const piso = (s.principal_original !== undefined && s.principal_original < s.principal) ? s.principal_original : s.principal;
  if (total < piso) throw new Error(`acordo abaixo do valor original das anuidades (${total} < ${piso}): o desconto alcanca so juros, multa e parte da correcao`);
  return total;
};

function opcoesRefis(s, regras) {
  const out = [];
  for (const f of regras.refis.faixas) {
    for (const m of f.meios) {
      const total = totalComDesconto(s, f.desconto_juros_multa, m.dispensa_correcao ? true : (m.desconto_correcao ?? 0));
      out.push({ id: `${f.id}_${m.meio}`, regime: 'refis', meio: m.meio, max_parcelas: m.max_parcelas, dispensa_correcao: false, desconto_correcao: m.desconto_correcao ?? 0,
        desconto_juros_multa: f.desconto_juros_multa, total, parcelas: parcelar(total, m.max_parcelas),
        economia: s.principal + s.correcao + s.juros + s.multa - total, depende_de_autorizacao: false,
        honorarios: Math.round(total * regras.custas_honorarios.honorarios_pct), condicao: m.condicao ?? null });
    }
  }
  return out;
}

function opcoesQuebra(s, regras) {
  return regras.quebra.opcoes.map((o) => {
    const total = totalComDesconto(s, o.desconto_juros_multa, o.dispensa_correcao ? true : (o.desconto_correcao ?? 0));
    return { id: o.id, regime: 'quebra', meio: o.meio, max_parcelas: o.max_parcelas, dispensa_correcao: false, desconto_correcao: o.desconto_correcao ?? 0,
      desconto_juros_multa: o.desconto_juros_multa, total, parcelas: parcelar(total, o.max_parcelas),
      economia: s.principal + s.correcao + s.juros + s.multa - total,
      depende_de_autorizacao: Boolean(o.depende_de_autorizacao),
      honorarios: Math.round(total * regras.custas_honorarios.honorarios_pct), condicao: null };
  });
}

// Identificacao do titulo para a minuta: descricao em linguagem do advogado e se esta na execucao.
// em_execucao: true = esta na execucao tratada; false = conferido que nao esta; null = nao informado (nao afirmar nada).
const item = (t) => ({ id: t.id, descricao: t.descricao ?? null, em_execucao: t.em_execucao === true ? true : (t.em_execucao === false ? false : null) });
const atualizadoDe = (t) => t.principal + t.juros + t.multa + t.correcao;

const anosEntre = (de, ate) => (new Date(ate) - new Date(de)) / (365.25 * 24 * 3600 * 1000);

/**
 * Calcula as opcoes de negociacao.
 * entrada = { data: 'AAAA-MM-DD', titulos: [{ id, descricao, principal, juros, multa, correcao,
 *             quebra, no_acordo, vencimento, exercicio }] }  (valores em centavos)
 * Regra do titular (19/11/2026): a quebra impede o REFIS apenas quanto as parcelas da quebra.
 */
export function proporAcordo(entrada, regras) {
  if (!entrada || !Array.isArray(entrada.titulos)) throw new Error('entrada sem lista de titulos');
  if (!dataValida(entrada.data)) throw new Error('entrada.data obrigatoria: data real no formato AAAA-MM-DD');
  const errosRegras = validarRegras(regras);
  if (errosRegras.length) throw new Error(`regras invalidas: ${errosRegras.join('; ')}`);
  const erros = entrada.titulos.flatMap(validarTitulo);
  const ids = entrada.titulos.map((t) => t.id);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) erros.push(`titulo duplicado: ${[...new Set(dup)].join(', ')}`);
  if (erros.length) throw new Error(`entrada invalida: ${erros.join('; ')}`);

  const noAcordo = entrada.titulos.filter((t) => t.no_acordo !== false);
  const fora = entrada.titulos.filter((t) => t.no_acordo === false);
  const semQuebra = noAcordo.filter((t) => !t.quebra);
  const comQuebra = noAcordo.filter((t) => t.quebra);

  const grupos = [];
  if (semQuebra.length) {
    const s = somar(semQuebra);
    grupos.push({ regime: 'refis', titulos: semQuebra.map((t) => t.id), itens: semQuebra.map(item), soma: s,
      atualizado: s.principal + s.juros + s.multa + s.correcao, opcoes: opcoesRefis(s, regras) });
  }
  if (comQuebra.length) {
    const s = somar(comQuebra);
    grupos.push({ regime: 'quebra', titulos: comQuebra.map((t) => t.id), itens: comQuebra.map(item), soma: s,
      atualizado: s.principal + s.juros + s.multa + s.correcao, opcoes: opcoesQuebra(s, regras) });
  }

  const alertas = [];
  const lim = regras.alertas.anos_indicio_prescricao;
  // Regra do titular (19/11/2026): havendo execucao nao se fala em prescricao; quem decide e o juiz.
  for (const t of entrada.titulos) {
    if (t.em_execucao === true) continue;
    if (t.vencimento && anosEntre(t.vencimento, entrada.data) > lim) {
      alertas.push({ tipo: 'indicio_prescricao', titulo: t.id,
        texto: `${t.id} venceu ha mais de ${lim} anos (${t.vencimento}) e nao esta em execucao: decisao humana antes de cobrar` });
    }
  }
  for (const t of fora) {
    if (t.exercicio === regras.alertas.exercicio_corrente) {
      alertas.push({ tipo: 'anuidade_corrente_fora', titulo: t.id,
        texto: `anuidade de ${t.exercicio} em aberto e fora do acordo: oferecer inclusao` });
    }
  }
  if (comQuebra.length && semQuebra.length) {
    alertas.push({ tipo: 'regimes_distintos', texto: 'ha parcelas de quebra: REFIS so para os demais titulos' });
  }
  // 1.16.0 (titular, 03/12/2026, P-20261202-008): titulo de quebra com encargos no principal -> o acordo fica abaixo do
  // valor nominal do titulo (e do saldo pedido nos autos); a baixa e feita com desconto e a peticao fala em acordo cumprido.
  for (const g of grupos) {
    const s = g.soma;
    if (!(s.principal_original < s.principal)) continue;
    for (const o of g.opcoes) {
      if (o.total >= s.principal) continue;
      alertas.push({ tipo: 'baixa_com_desconto', titulos: g.titulos, opcao: o.id, valor_titulos: s.principal, valor_acordo: o.total,
        desconto: s.principal - o.total,
        texto: `${o.id}: pago o acordo (${emReais(o.total)}), dar baixa em ${g.titulos.join(', ')} (principal ${emReais(s.principal)}) com desconto de ${emReais(s.principal - o.total)}; a peticao pede a extincao pelo cumprimento do acordo, nao pelo pagamento do saldo pedido nos autos` });
    }
  }
  for (const g of grupos) for (const o of g.opcoes) {
    if (o.depende_de_autorizacao) { alertas.push({ tipo: 'autorizacao', texto: `${o.id}: retirar juros e multa depende de autorizacao` }); }
  }
  if (!noAcordo.length) alertas.push({ tipo: 'sem_titulos', texto: 'nenhum titulo para negociar' });
  for (const g of grupos) for (const o of g.opcoes) {
    if (o.condicao) alertas.push({ tipo: 'condicao', texto: `${o.id} em ${o.max_parcelas}x: ${o.condicao}` });
  }
  if (entrada.custas_pagas !== undefined && (!Number.isInteger(entrada.custas_pagas) || entrada.custas_pagas < 0)) throw new Error('entrada invalida: custas_pagas deve ser inteiro em centavos >= 0');
  // licao L-028: custas ja ressarcidas pelo advogado (acordo anterior) nao se cobram de novo
  const ress = entrada.custas_ressarcidas;
  if (ress !== undefined && ress !== null) {
    if (typeof ress !== 'object' || !ress.titulo || !dataValida(ress.data) || !Number.isInteger(ress.valor) || ress.valor <= 0) throw new Error('entrada invalida: custas_ressarcidas exige titulo, data AAAA-MM-DD e valor inteiro em centavos > 0');
    if (entrada.custas_pagas !== undefined && entrada.custas_pagas !== ress.valor) throw new Error('entrada invalida: custas_ressarcidas.valor difere de custas_pagas');
    alertas.push({ tipo: 'custas_ja_ressarcidas', texto: `custas de ${emReais(ress.valor)} ja ressarcidas em ${ress.data} (${ress.titulo}): nao cobrar de novo; confirmar com o titular` });
  }
  if (noAcordo.length && entrada.custas_pagas === undefined && !ress) alertas.push({ tipo: 'custas_nao_informadas', texto: 'informar as custas pagas pela OAB na distribuicao (valor exato da guia)' });

  const ch = regras.custas_honorarios;
  return { data: entrada.data, regras_versao: regras.versao, grupos, alertas,
    fora_do_acordo: fora.map((t) => t.id),
    fora_do_acordo_detalhe: fora.map((t) => ({ ...item(t), exercicio: t.exercicio ?? null, atualizado: atualizadoDe(t) })),
    custas_honorarios: { status: ch.status, honorarios_pct: ch.honorarios_pct, custas: ress ? 0 : (entrada.custas_pagas ?? null), custas_ressarcidas: ress ? { titulo: ress.titulo, data: ress.data, valor: ress.valor } : null,
      cobranca: ch.cobranca, forma: ch.forma ?? null, vencimento: ch.vencimento ?? null,
      nota: 'honorarios = percentual sobre o valor negociado; custas = valor exato pago pela OAB na distribuicao' } };
}

// Honorarios (percentual sobre o valor negociado) e custas (valor exato pago na distribuicao, informado na entrada).
export const custasHonorarios = (totalC, regras, custasPagasC = null) => {
  if (custasPagasC !== null && (!Number.isInteger(custasPagasC) || custasPagasC < 0)) throw new Error('custas pagas devem ser inteiro em centavos >= 0');
  const honorarios = Math.round(totalC * regras.custas_honorarios.honorarios_pct);
  return { honorarios, custas: custasPagasC, total: custasPagasC === null ? null : honorarios + custasPagasC, status: regras.custas_honorarios.status };
};

/**
 * Autocorrecao: compara o que o motor propos com o que foi efetivamente lancado.
 * Devolve CONFERE quando o valor praticado coincide com alguma opcao (tolerancia em centavos).
 */
export function conferir(proposta, praticadoC, toleranciaC = 100) {
  if (!Number.isInteger(praticadoC)) throw new Error('valor praticado deve ser inteiro em centavos');
  const todas = proposta.grupos.flatMap((g) => g.opcoes);
  if (!todas.length) return { resultado: 'SEM_OPCOES', praticado: praticadoC };
  const diferenca = Math.min(...todas.map((o) => Math.abs(o.total - praticadoC)));
  // opcoes com o mesmo total (ex.: boleto unico e cartao no REFIS de 100%) empatam: devolve todas
  const empatadas = todas.filter((o) => Math.abs(o.total - praticadoC) === diferenca);
  return { resultado: diferenca <= toleranciaC ? 'CONFERE' : 'DIVERGE', praticado: praticadoC,
    opcao: empatadas.map((o) => o.id).join('+'), opcoes: empatadas.map((o) => o.id),
    total: empatadas[0].total, diferenca,
    depende_de_autorizacao: empatadas.some((o) => o.depende_de_autorizacao) };
}

/**
 * Classifica um titulo em aberto do Protheus quanto a quebra de acordo.
 * REN em aberto e vencido = parcela de acordo nao paga (quebra), salvo quando o historico mostra
 * que o titulo e agrupamento automatico para a divida ativa. Resultado sempre sai com "confirmar".
 */
export function classificarQuebra(t, dataRef) {
  if (!dataValida(dataRef)) throw new Error('data de referencia invalida: use AAAA-MM-DD');
  if (t.vencimento !== undefined && t.vencimento !== null && t.vencimento !== '' && !dataValida(t.vencimento)) throw new Error('data de vencimento invalida: use AAAA-MM-DD');
  const hist = String(t.historico || '').toUpperCase();
  const automatico = /T[ÍI]TULO GERADO|DIVIDA ATIVA|D[ÍI]VIDA ATIVA|AGLUTINA/.test(hist);
  if (t.prefixo !== 'REN') return { quebra: false, motivo: 'nao e parcela de renegociacao', confirmar: false };
  // titulo ja baixado ou cancelado (saldo zero) nao e quebra: a funcao vale para titulos em aberto
  if (t.saldo !== undefined && t.saldo !== null && Number(t.saldo) === 0) return { quebra: false, motivo: 'titulo sem saldo em aberto', confirmar: false };
  // Titular, 19/11/2026: residuo de anuidades depois de desconto por bloqueio judicial nao e parcela de acordo;
  // segue o REFIS ou a negociacao normal.
  // confirmar: true porque o titular deixou dois regimes abertos (REFIS ou negociacao normal): a escolha e humana.
  if (/BLOQUEIO JUDICIAL/.test(hist)) return { quebra: false, motivo: 'residuo apos bloqueio judicial: REFIS ou negociacao normal', confirmar: true };
  if (automatico) return { quebra: false, motivo: 'agrupamento automatico para a divida ativa', confirmar: true };
  if (!t.vencimento) return { quebra: false, motivo: 'sem vencimento: classificar manualmente', confirmar: true };
  if (t.vencimento < dataRef) return { quebra: true, motivo: 'parcela de acordo vencida e nao paga', confirmar: true };
  return { quebra: false, motivo: 'parcela de acordo ainda a vencer', confirmar: false };
}

const soDigitos = (x) => String(x ?? '').replace(/\D/g, '');

/**
 * Conferencia antes de pedir a extincao ou a suspensao da execucao (licoes do caso C084).
 * termo = { valor (centavos), processo }; boletos = [{ id, valor (centavos), pago: true|false }];
 * peticao = { processo } (opcional: numero que consta do cabecalho da peticao).
 * Nao pratica ato: so diz se as condicoes do termo estao cumpridas e o que falta.
 */
export function conferirEncerramento({ termo, boletos, peticao = null }) {
  if (!termo || !Number.isInteger(termo.valor) || termo.valor <= 0) throw new Error('termo sem valor inteiro em centavos > 0');
  if (!Array.isArray(boletos) || !boletos.length) throw new Error('informe os boletos emitidos para o acordo');
  for (const b of boletos) {
    if (!b || !b.id || !Number.isInteger(b.valor) || b.valor <= 0 || typeof b.pago !== 'boolean') throw new Error('boleto invalido: id, valor inteiro em centavos > 0 e pago true/false');
  }
  const idsB = boletos.map((b) => String(b.id));
  if (new Set(idsB).size !== idsB.length) throw new Error('boleto repetido: cada boleto entra uma unica vez');
  // tipo 'acordo' (padrao) soma para o valor do termo; 'honorarios_custas' e o boleto apartado e so precisa estar pago
  for (const b of boletos) if (b.tipo !== undefined && b.tipo !== 'acordo' && b.tipo !== 'honorarios_custas') throw new Error("boleto invalido: tipo deve ser 'acordo' ou 'honorarios_custas'");
  const doAcordo = boletos.filter((b) => (b.tipo ?? 'acordo') === 'acordo');
  if (!doAcordo.length) throw new Error('informe os boletos emitidos para o acordo');
  const soma = doAcordo.reduce((a, b) => a + b.valor, 0);
  const emAberto = boletos.filter((b) => !b.pago);
  const pendencias = [];
  if (soma !== termo.valor) pendencias.push({ tipo: 'soma_difere_do_termo', texto: `soma dos boletos (${emReais(soma)}) difere do valor do termo (${emReais(termo.valor)})` });
  if (emAberto.length) pendencias.push({ tipo: 'boleto_em_aberto', texto: `${emAberto.length} boleto(s) em aberto: ${emAberto.map((b) => `${b.id} ${emReais(b.valor)}`).join('; ')}` });
  if (peticao) {
    if (!soDigitos(termo.processo) || !soDigitos(peticao.processo)) pendencias.push({ tipo: 'processo_nao_informado', texto: 'informe o numero do processo do termo e o da peticao' });
    else if (soDigitos(termo.processo) !== soDigitos(peticao.processo)) pendencias.push({ tipo: 'processo_divergente', texto: `a peticao indica o processo ${peticao.processo}, e o termo, ${termo.processo}` });
  }
  const avisos = [];
  if (doAcordo.length > 1) avisos.push({ tipo: 'mais_de_um_boleto', texto: `o acordo saiu em ${doAcordo.length} boletos: avisar o advogado de quantos sao e do valor de cada um` });
  if (!peticao) avisos.push({ tipo: 'processo_nao_conferido', texto: 'numero do processo na peticao ainda nao conferido com o do termo' });
  return { pode_peticionar: pendencias.length === 0, soma, n_boletos: doAcordo.length, pagos: boletos.length - emAberto.length, pendencias, avisos };
}

/**
 * Confronta o valor de uma fonte externa (CDA, peticao, termo) com o do Protheus. So mede e sinaliza:
 * qual valor vale como base e decisao do titular. Tolerancia em pontos percentuais do maior valor.
 */
export function confrontarFontes(fontes, toleranciaPct = 0.02) {
  if (!Array.isArray(fontes) || fontes.length < 2) throw new Error('informe ao menos duas fontes');
  for (const f of fontes) if (!f || !f.fonte || !Number.isInteger(f.valor) || f.valor <= 0) throw new Error('fonte invalida: nome e valor inteiro em centavos > 0');
  const vals = fontes.map((f) => f.valor);
  const maior = Math.max(...vals); const menor = Math.min(...vals);
  const diferenca = maior - menor;
  return { resultado: diferenca <= Math.round(maior * toleranciaPct) ? 'COERENTE' : 'DIVERGE', diferenca, diferenca_pct: Math.round((diferenca / maior) * 10000) / 100, tolerancia_pct: toleranciaPct * 100, maior, menor, fontes };
}

/**
 * Confere se o numero que escreveu no WhatsApp consta do cadastro (SIGA). Compara os 8 ultimos digitos,
 * o que neutraliza DDI, DDD e o nono digito. NAO_CONFERE nao prova fraude: so pede conferencia de identidade
 * antes de informar valores.
 */
export function conferirContato(numeroWhats, telefonesCadastro) {
  const fim = (x) => soDigitos(x).slice(-8);
  const n = fim(numeroWhats);
  if (n.length < 8) throw new Error('numero do WhatsApp invalido');
  const cad = (telefonesCadastro || []).map(fim).filter((x) => x.length === 8);
  if (!cad.length) return { resultado: 'SEM_CADASTRO', texto: 'nenhum telefone no cadastro: confirmar a identidade por outro meio' };
  return cad.includes(n)
    ? { resultado: 'CONFERE', texto: 'numero consta do cadastro' }
    : { resultado: 'NAO_CONFERE', texto: 'numero nao consta do cadastro: confirmar a identidade antes de informar valores' };
}

// Regra do titular de 23/11/2026 13h35 (licao L-037): todo caso exige a leitura dos autos no PJe.
// Cada execucao precisa trazer `pje` lido no dia do atendimento; execucao extinta sai da proposta.
const SITUACOES_PJE = new Set(['EM_CURSO', 'SUSPENSA', 'EXTINTA']);
// Cruzamento obrigatorio das fontes no atendimento de acordo (licao L-057, titular 23/11/2026 15h48).
// O PJe e conferido por execucao em triarExecucoes; aqui ficam SIGA, Cadastro da Advocacia e Protheus,
// cada um lido no proprio dia do caso e com o que se apurou. Devolve pendencias; sem pendencia, o cruzamento fecha.
export const FONTES_CRUZAMENTO = ['siga', 'cadastro', 'protheus'];
// SIGA por gatilho e Gerador obrigatorio (titular, 28/11/2026, licao L-104). Em 9 casos revisados o SIGA nao mudou proposta
// nem peticao, trouxe dado desatualizado (Ntamaitma 9000) e, fora do ar, travou a minuta (Pikzuoti 90006); o acordo
// ACO-00188 (Wazviwma 90004) so aparecia no Gerador. Vale para casos com data a partir de 28/11/2026.
export const VIGENCIA_L104 = '2026-11-28';
export function gatilhosSiga(cruzamento, execucoes) {
  const g = [];
  for (const e of execucoes || []) for (const t of (e && e.entrada && e.entrada.titulos) || []) if (t && t.quebra === true) g.push(`titulo ${t.id} marcado como quebra`);
  const m = cruzamento && cruzamento.protheus && cruzamento.protheus.gatilho_siga;
  if (typeof m === 'string' && m.trim()) g.push(`protheus: ${m.trim()}`);
  const mc = cruzamento && cruzamento.cadastro && cruzamento.cadastro.gatilho_siga;
  if (typeof mc === 'string' && mc.trim()) g.push(`cadastro: ${mc.trim()}`);
  return g;
}
// Protheus por gatilho (titular, 28/11/2026, licao L-105). O leitor do Cadastro da Advocacia (hub_ler_cadastro) traz os
// titulos em aberto com saldo, correcao, multa e juros identicos ao portal do Protheus (conferido em Ditcoz 90001,
// Wazviwma 90004, Iwwi Ptiezi 90002 e Cuipa 90003) em 9 a 14 s, contra ~194 s do Protheus. O Protheus so e lido quando
// a tela do Cadastro nao basta: leitura manual ou com aviso, titulo que nao e anuidade (renegociacao, taxa), quebra,
// ou gatilho registrado pelo agente (divergencia com a CDA, bloqueio judicial, pagamento alegado, numero do titulo).
export const VIGENCIA_L105 = '2026-11-28';
export function gatilhosProtheus(cruzamento, execucoes) {
  const g = []; const c = (cruzamento && cruzamento.cadastro) || {};
  if (cruzamento && cruzamento.cadastro && c.leitura !== 'script') g.push('Cadastro sem leitura pelo script (leitura manual)');
  if (Array.isArray(c.avisos) && c.avisos.length) g.push(`avisos do leitor do Cadastro: ${c.avisos.join('; ')}`);
  const outros = (Array.isArray(c.tipos) ? c.tipos : []).filter((t) => !/PARCELA UNICA/i.test(String(t)));
  if (outros.length) g.push(`titulo(s) que nao sao anuidade no Cadastro: ${[...new Set(outros)].join(', ')}`);
  for (const e of execucoes || []) for (const t of (e && e.entrada && e.entrada.titulos) || []) if (t && t.quebra === true) g.push(`titulo ${t.id} marcado como quebra`);
  const m = cruzamento && cruzamento.gatilho_protheus;
  if (typeof m === 'string' && m.trim()) g.push(m.trim());
  return g;
}
export function conferirCruzamento(cruzamento, dataCaso, execucoes) {
  const pend = [];
  if (!cruzamento || typeof cruzamento !== 'object') return [{ tipo: 'cruzamento_ausente', texto: 'sem o cruzamento das fontes (Cadastro da Advocacia, Protheus e Gerador; SIGA quando houver gatilho) a proposta nao fica pronta' }];
  const novo = typeof dataCaso === 'string' && dataCaso >= VIGENCIA_L104;
  const exigidas = novo ? ['cadastro', 'protheus', 'gerador'] : [...FONTES_CRUZAMENTO];
  if (typeof dataCaso === 'string' && dataCaso >= VIGENCIA_L105) {
    const gp = gatilhosProtheus(cruzamento, execucoes);
    if (!gp.length && !cruzamento.protheus) {
      exigidas.splice(exigidas.indexOf('protheus'), 1);
      const d = cruzamento.protheus_dispensado;
      if (!d || typeof d.motivo !== 'string' || d.motivo.trim().length < 10) pend.push({ tipo: 'cruzamento_incompleto', texto: 'Protheus nao consultado: registre cruzamento.protheus_dispensado.motivo (Cadastro lido pelo script, sem aviso, so anuidades e sem gatilho)' });
    }
    if (gp.length && !cruzamento.protheus) pend.push({ tipo: 'protheus_exigido', texto: `Protheus obrigatorio neste caso: ${gp.join('; ')}` });
  }
  if (novo) {
    const g = gatilhosSiga(cruzamento, execucoes);
    if (g.length || cruzamento.siga) exigidas.push('siga');
    if (g.length && !cruzamento.siga) pend.push({ tipo: 'siga_exigido', texto: `SIGA obrigatorio neste caso: ${g.join('; ')}` });
    if (!g.length && !cruzamento.siga) {
      const d = cruzamento.siga_dispensado;
      if (!d || typeof d.motivo !== 'string' || d.motivo.trim().length < 10) pend.push({ tipo: 'cruzamento_incompleto', texto: 'SIGA nao consultado: registre cruzamento.siga_dispensado.motivo (sem titulo de quebra e sem duvida de composicao no Protheus)' });
    }
  }
  for (const f of exigidas) {
    const x = cruzamento[f];
    if (!x) { pend.push({ tipo: 'cruzamento_incompleto', texto: `fonte ${f} nao consultada` }); continue; }
    if (x.consultado_em !== dataCaso) pend.push({ tipo: 'cruzamento_desatualizado', texto: `fonte ${f} consultada em ${x.consultado_em ?? '?'}, caso de ${dataCaso}` });
    if (typeof x.resumo !== 'string' || x.resumo.trim().length < 10) pend.push({ tipo: 'cruzamento_incompleto', texto: `fonte ${f} sem resumo do que se apurou` });
  }
  const sit = cruzamento.cadastro?.situacao;
  if (cruzamento.cadastro && typeof sit !== 'string') pend.push({ tipo: 'cruzamento_incompleto', texto: 'cadastro sem situacao da inscricao' });
  if (novo && cruzamento.gerador) {
    const av = cruzamento.gerador.acordos_vigentes;
    if (!Array.isArray(av)) pend.push({ tipo: 'cruzamento_incompleto', texto: 'gerador sem a lista acordos_vigentes (use [] quando nao houver acordo)' });
    else if (av.length) pend.push({ tipo: 'acordo_ja_formalizado', texto: `ja ha acordo formalizado no Gerador: ${av.join('; ')}; nao propor de novo, levar ao Procurador` });
  }
  return pend;
}

// Localizacao de TODAS as execucoes do advogado (titular, 25/11/2026; caso Pikzuoti 90006: a segunda execucao, com acordo em curso,
// so apareceu no Drive e no historico do Protheus). Cada execucao localizada tem de ser analisada, e vice-versa.
export function conferirLocalizacao(cruzamento, execucoes, dataCaso, regras) {
  const cfg = regras && regras.conciliacao;
  if (!cfg || !cfg.exige_localizacao_de_execucoes || !dataCaso || dataCaso < cfg.vigencia) return [];
  const loc = cruzamento && cruzamento.execucoes_localizadas; const varr = cruzamento && cruzamento.varredura;
  const pend = [];
  if (!Array.isArray(varr) || new Set(varr).size < 2) pend.push({ tipo: 'localizacao_incompleta', texto: 'cruzamento.varredura deve listar ao menos duas fontes varridas pelo nome/inscricao (protheus, pje, drive, 1doc, siga)' });
  if (!Array.isArray(loc) || !loc.length) return [...pend, { tipo: 'localizacao_ausente', texto: 'registre em cruzamento.execucoes_localizadas todas as execucoes achadas (inclusive extintas e com acordo em curso), com as fontes' }];
  const analisadas = new Set((execucoes || []).map((e) => e.processo)); const vistas = new Set();
  for (const x of loc) {
    if (!x || !x.processo || !Array.isArray(x.fontes) || !x.fontes.length) { pend.push({ tipo: 'localizacao_incompleta', texto: 'cada execucao localizada exige processo e fontes' }); continue; }
    vistas.add(x.processo);
    if (!analisadas.has(x.processo)) pend.push({ tipo: 'execucao_nao_analisada', texto: `execucao ${x.processo} localizada em ${x.fontes.join(', ')} sem leitura dos autos neste caso` });
  }
  for (const p of analisadas) if (!vistas.has(p)) pend.push({ tipo: 'localizacao_incompleta', texto: `execucao ${p} analisada, mas fora de cruzamento.execucoes_localizadas` });
  return pend;
}

export function triarExecucoes(execucoes, dataCaso, regras = null) {
  if (!Array.isArray(execucoes) || !execucoes.length) throw new Error('informe ao menos uma execucao');
  const ativas = []; const excluidas = []; const avisos = []; const pendencias = [];
  const cfg = regras && regras.conciliacao; const vigente = !!(cfg && dataCaso && dataCaso >= cfg.vigencia);
  execucoes.forEach((e0, i) => {
    let e = e0; const p = e.pje;
    const rot = e.processo || `execucao ${i + 1}`;
    if (!p || !p.consultado_em || !Array.isArray(p.documentos_lidos) || !p.documentos_lidos.length) throw new Error(`autos do PJe nao consultados: ${rot} (regra de 23/11/2026, licao L-037)`);
    if (dataCaso && p.consultado_em.slice(0, 10) !== dataCaso) throw new Error(`autos do PJe de ${rot} lidos em ${p.consultado_em.slice(0, 10)}, nao no dia do atendimento (${dataCaso})`);
    if (!SITUACOES_PJE.has(p.situacao)) throw new Error(`situacao do PJe invalida em ${rot}: ${p.situacao}`);
    if (!e.processo) throw new Error(`execucao ${i + 1}: numero do processo ausente — sem numero nao ha leitura dos autos`);
    // licao L-041: residuo de titulo baixado por bloqueio judicial so e cobrado depois de conferida a reparticao do bloqueio;
    // se o residuo for a parte repassada aos procuradores (honorarios), nao e divida e sai da proposta
    const tits = (e.entrada && e.entrada.titulos) || [];
    const posBloqueio = tits.filter((t) => /BLOQUEIO JUDICIAL/i.test(t.historico || ''));
    if (posBloqueio.length) {
      const rb = p.reparticao_bloqueio;
      if (!rb || !Number.isInteger(rb.oab_pb) || !Array.isArray(rb.procuradores)) throw new Error(`${rot}: titulo com residuo de bloqueio judicial (${posBloqueio.map((t) => t.id).join(', ')}) sem a reparticao do bloqueio lida nos autos (oficio e comprovantes) — licao L-041`);
      const repasse = rb.procuradores.reduce((a, b) => a + b, 0);
      for (const t of posBloqueio) {
        if (Math.abs(t.principal - repasse) <= 2) {
          avisos.push({ tipo: 'residuo_e_honorarios_repassados', processo: e.processo, titulos: [t.id], texto: `o principal de ${t.id} (${emReais(t.principal)}) e a parte do bloqueio repassada aos procuradores (${emReais(repasse)}) — nao e divida; nao cobrar e pedir a baixa ao Financeiro` });
          e = { ...e, entrada: { ...e.entrada, titulos: e.entrada.titulos.filter((x) => x.id !== t.id) } };
        }
      }
      if (!e.entrada.titulos.length && p.situacao !== 'EXTINTA') { excluidas.push({ processo: e.processo, exercicios: e.exercicios, motivo: 'unico titulo em aberto e a parte do bloqueio repassada aos procuradores' }); return; }
    }
    if (p.situacao === 'EXTINTA') {
      if (!p.sentenca || !p.sentenca.id || !p.sentenca.fundamento) throw new Error(`${rot}: extincao sem sentenca registrada (id e fundamento)`);
      excluidas.push({ processo: e.processo, exercicios: e.exercicios, motivo: `extinta por sentenca ${p.sentenca.id} (${p.sentenca.fundamento})` });
      const abertos = ((e.entrada && e.entrada.titulos) || []).map((t) => t.id);
      // caso Pikzuoti, 25/11/2026: extinta por homologacao de acordo ainda em curso — os titulos abertos sao as parcelas
      // do acordo (nao se pede baixa); o descumprimento vira cumprimento de sentenca
      const ac = p.acordo_em_curso;
      if (ac) {
        if (!Number.isInteger(ac.restantes) || ac.restantes < 0 || !Number.isInteger(ac.valor_restante) || ac.valor_restante < 0 || (ac.restantes > 0 && !dataValida(ac.proximo_vencimento))) throw new Error(`${rot}: acordo_em_curso exige restantes, valor_restante (centavos) e proximo_vencimento AAAA-MM-DD`);
        avisos.push({ tipo: 'acordo_em_curso', processo: e.processo, titulos: abertos, texto: `execucao ${e.processo} extinta por homologacao de acordo ainda em curso: ${ac.restantes} parcela(s) a vencer (${emReais(ac.valor_restante)})${ac.restantes ? `, proxima em ${ac.proximo_vencimento}` : ''}${ac.em_dia === false ? ' — HA PARCELA VENCIDA' : ''}; nao entra na proposta; descumprido, cabe cumprimento de sentenca` });
        return;
      }
      if (abertos.length) avisos.push({ tipo: 'titulo_aberto_em_execucao_extinta', processo: e.processo, titulos: abertos, texto: `titulo(s) ${abertos.join(', ')} em aberto no Protheus, mas a execucao ${e.processo} foi extinta — nao cobrar; conferir a baixa com o Financeiro` });
      return;
    }
    // conciliacao do acordo anterior com os autos (titular, 25/11/2026; caso Pikzuoti 90006): titulo comprovadamente pago nos
    // autos sai da proposta e vai ao Financeiro; pagamento sem titulo correspondente trava; saldo peticionado e confrontado
    const pags = p.pagamentos_autos;
    if (pags !== undefined) {
      if (!Array.isArray(pags)) throw new Error(`${rot}: pagamentos_autos deve ser lista (vazia se os autos nao trazem pagamento)`);
      for (const g of pags) {
        if (!g || !g.doc || !dataValida(g.data) || !Number.isInteger(g.valor) || g.valor <= 0 || !['comprovante', 'peticao_oab'].includes(g.tipo)) throw new Error(`${rot}: pagamento dos autos exige doc, data AAAA-MM-DD, valor (centavos) e tipo comprovante|peticao_oab`);
        if (!g.titulo) { pendencias.push({ tipo: 'pagamento_nos_autos_sem_titulo', texto: `${rot}: pagamento de ${emReais(g.valor)} em ${g.data} (doc ${g.doc}) sem titulo do Protheus correspondente — identificar antes de cobrar` }); continue; }
        const nos = (e.entrada && e.entrada.titulos) || [];
        const achado = nos.find((t) => t.id === g.titulo);
        // comprovante de valor menor que o principal do titulo e pagamento parcial: o titulo nao sai sozinho, vai ao titular
        if (achado && g.tipo === 'comprovante' && g.valor < achado.principal) { pendencias.push({ tipo: 'pagamento_parcial_nos_autos', texto: `${rot}: comprovante de ${emReais(g.valor)} (doc ${g.doc}) menor que o principal de ${g.titulo} (${emReais(achado.principal)}) — conferir o saldo do titulo antes de cobrar` }); continue; }
        if (achado && g.tipo === 'comprovante') e = { ...e, entrada: { ...e.entrada, titulos: nos.filter((t) => t.id !== g.titulo) } };
        if (achado && g.tipo === 'peticao_oab') pendencias.push({ tipo: 'titulo_reconhecido_pago_em_peticao', texto: `${rot}: ${g.titulo} esta na proposta, mas peticao da OAB/PB (doc ${g.doc}) o trata como pago — decisao do titular` });
        avisos.push({ tipo: 'titulo_pago_nos_autos', processo: e.processo, titulos: [g.titulo], texto: g.tipo === 'comprovante' ? `${g.titulo} (${emReais(g.valor)}) pago em ${g.data} conforme comprovante no doc ${g.doc} dos autos; nao cobrar; pedir ao Financeiro a baixa no Protheus` : `${g.titulo} (${emReais(g.valor)}) tratado como pago na peticao da OAB/PB de ${g.data} (doc ${g.doc}), sem comprovante nos autos; confirmado pelo titular, pedir ao Financeiro a baixa no Protheus` });
      }
    } else if (vigente && cfg.exige_pagamentos_autos_na_quebra && ((e.entrada && e.entrada.titulos) || []).some((t) => t.quebra === true)) {
      pendencias.push({ tipo: 'conciliacao_ausente', texto: `${rot}: acordo anterior quebrado sem conciliacao com os autos — registre pje.pagamentos_autos (termo, comprovantes juntados e peticoes de retomada/saldo; lista vazia se nada houver)` });
    }
    const sp = p.saldo_peticionado;
    if (sp) {
      if (!sp.doc || !dataValida(sp.data) || !Number.isInteger(sp.valor) || sp.valor <= 0) throw new Error(`${rot}: saldo_peticionado exige doc, data AAAA-MM-DD e valor (centavos)`);
      const atual = ((e.entrada && e.entrada.titulos) || []).reduce((a, t) => a + atualizadoDe(t), 0);
      const tol = cfg ? cfg.tolerancia_saldo_peticionado : 0.03;
      if (atual > 0 && Math.abs(sp.valor - atual) / atual > tol) avisos.push({ tipo: 'saldo_peticionado_diverge', processo: e.processo, texto: `saldo pedido nos autos (${emReais(sp.valor)} em ${sp.data}, doc ${sp.doc}) difere do apurado hoje (${emReais(atual)}) em ${Math.round(Math.abs(sp.valor - atual) / atual * 100)}% — decisao do titular: corrigir o saldo nos autos e o limite das ordens de bloqueio` });
    }
    // L-094: titulo de reagrupamento (principal com encargos) sem o IPCA das anuidades originais nao tem base para o cartao
    const semCorrOrig = ((e.entrada && e.entrada.titulos) || []).filter((t) => t.principal_original !== undefined && t.principal_original < t.principal && t.correcao_original === undefined);
    if (semCorrOrig.length) pendencias.push({ tipo: 'correcao_original_ausente', texto: `${rot}: ${semCorrOrig.map((t) => t.id).join(', ')} com encargos no principal e sem correcao_original — informe o IPCA das anuidades originais ate o reagrupamento (memorial da CDA ou SIGA; CDA so em imagem: py -I C:/dev/central-analise-vigia/ocr_autos.py cda <pdf> --principal-original <centavos>); a correcao nunca e dispensada (L-094)` });
    if (!((e.entrada && e.entrada.titulos) || []).length) { excluidas.push({ processo: e.processo, exercicios: e.exercicios, motivo: 'todos os titulos em aberto estao pagos conforme os autos' }); return; }
    ativas.push(e);
  });
  if (!ativas.length) throw new Error('nenhuma execucao em curso: nao ha proposta a fazer');
  return { ativas, excluidas, avisos, pendencias };
}

// OCR obrigatorio dos autos (titular, 30/11/2026: docs 203837202 e 180242578 do caso Leonardo 19355 ficaram sem leitura).
// Toda execucao lida no PJe registra em pje.ocr o resumo do hub_pje_autos_texto (OCR automatico da ponte 1.1.0):
// pagina sem camada de texto e sem OCR trava a minuta; numero com leituras divergentes (segunda leitura) so passa
// depois de conferido na imagem e registrado em pje.ocr.conferidos_manualmente.
export function conferirOcr(execucoes, dataCaso, regras) {
  const cfg = regras && regras.ocr;
  if (!cfg || !cfg.exige_ocr || !dataCaso || dataCaso < cfg.vigencia) return [];
  const pend = []; const inteiro = (v) => Number.isInteger(v) && v >= 0;
  for (const [i, e] of (execucoes || []).entries()) {
    const rot = (e && e.processo) || `execucao ${i + 1}`;
    const o = e && e.pje && e.pje.ocr;
    if (!o) { pend.push({ tipo: 'ocr_ausente', texto: `${rot}: registre pje.ocr com o resumo do hub_pje_autos_texto (paginas_sem_texto, paginas_ocr, ocr_pendente, numeros_divergentes) — OCR e padrao em todo autos` }); continue; }
    if (!inteiro(o.paginas_sem_texto) || !inteiro(o.paginas_ocr) || !inteiro(o.ocr_pendente) || !Array.isArray(o.numeros_divergentes)) { pend.push({ tipo: 'ocr_invalido', texto: `${rot}: pje.ocr exige paginas_sem_texto, paginas_ocr e ocr_pendente (inteiros) e numeros_divergentes (lista)` }); continue; }
    // 1.15.0 (02/12/2026, titular): paginas-imagem de pecas acessorias ficam em ocr_adiado (escopo chave do hub) e nao travam
    if (o.ocr_adiado !== undefined && !inteiro(o.ocr_adiado)) { pend.push({ tipo: 'ocr_invalido', texto: `${rot}: pje.ocr.ocr_adiado deve ser inteiro (ocr_adiado_total do hub_pje_autos_texto)` }); continue; }
    const adiado = o.ocr_adiado || 0;
    if (o.ocr_pendente > 0 || o.paginas_ocr + adiado < o.paginas_sem_texto) pend.push({ tipo: 'ocr_pendente', texto: `${rot}: ${Math.max(o.ocr_pendente, o.paginas_sem_texto - o.paginas_ocr - adiado)} pagina(s) sem camada de texto e sem OCR — chame hub_pje_autos_texto de novo (continua de onde parou) ou rode ocr_autos.py ocr <pasta>` });
    const conf = new Set((Array.isArray(o.conferidos_manualmente) ? o.conferidos_manualmente : []).filter((c) => c && c.lido !== undefined).map((c) => `${c.doc}|${c.pagina}|${c.numero}`));
    const falta = o.numeros_divergentes.filter((d) => !conf.has(`${d.doc}|${d.pagina}|${d.numero}`));
    if (falta.length) pend.push({ tipo: 'ocr_numero_nao_conferido', texto: `${rot}: ${falta.length} numero(s) lidos por OCR com leituras divergentes e nao conferidos na imagem: ${falta.slice(0, 6).map((d) => `doc ${d.doc} p. ${d.pagina} ${d.numero}`).join('; ')}${falta.length > 6 ? '; ...' : ''} — confira e registre em pje.ocr.conferidos_manualmente (doc, pagina, numero, lido)` });
  }
  return pend;
}
