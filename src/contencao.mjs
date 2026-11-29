// Autocontencao: limites de uma rodada de consultas aos sistemas (somente leitura).
// Quem opera (pessoa ou agente) pergunta antes de cada consulta e informa o resultado depois.
export function novaRodada(regras, agora = () => Date.now()) {
  const c = regras.contencao;
  const e = { consultas: 0, falhasSeguidas: 0, parada: null, ultima: 0 };
  return {
    estado: () => ({ ...e }),
    precisaAviso: (itens) => itens > c.aviso_lote_acima_de,
    podeConsultar() {
      if (e.parada) return { ok: false, motivo: e.parada };
      if (e.consultas >= c.max_consultas_por_rodada) { e.parada = 'limite de consultas da rodada atingido'; return { ok: false, motivo: e.parada }; }
      const espera = Math.max(0, c.pausa_entre_consultas_s * 1000 - (agora() - e.ultima));
      return { ok: true, esperar_ms: e.ultima ? espera : 0 };
    },
    registrarSucesso() { e.consultas += 1; e.falhasSeguidas = 0; e.ultima = agora(); },
    registrarFalha(motivo = 'falha') {
      e.consultas += 1; e.falhasSeguidas += 1; e.ultima = agora();
      if (e.falhasSeguidas >= c.falhas_seguidas_para_parar) e.parada = `disjuntor aberto apos ${e.falhasSeguidas} falhas seguidas (${motivo})`;
    },
  };
}

// Um diagnostico so vale por algumas horas: depois disso, consultar de novo antes de propor ou de avisar.
export function diagnosticoValido(lidoEmISO, agoraISO, regras) {
  const h = (new Date(agoraISO) - new Date(lidoEmISO)) / 3600000;
  if (Number.isNaN(h)) throw new Error('data invalida');
  return h >= 0 && h <= regras.contencao.validade_do_diagnostico_h;
}

// Leitura de tela: lista vazia NAO prova ausencia de titulos (licao L-002).
// So aceita "nenhum titulo" quando o sistema confirmou expressamente.
export function interpretarLeitura({ linhas, confirmouVazio }) {
  // linha em branco ou so com celulas vazias nao e titulo
  const temConteudo = (l) => (Array.isArray(l) ? l.some((c) => String(c ?? '').trim() !== '') : String(l ?? '').trim() !== '');
  const uteis = Array.isArray(linhas) ? linhas.filter(temConteudo) : [];
  if (uteis.length > 0) return { estado: 'COM_TITULOS', n: uteis.length };
  if (confirmouVazio === true) return { estado: 'SEM_TITULOS', n: 0 };
  return { estado: 'LEITURA_INCERTA', n: null, acao: 'repetir a leitura; nao concluir que nao ha titulos' };
}
