# Formato do caso (`casos/proposta-<caso>.json`)

Valores em **centavos** (inteiros). Datas ISO (`AAAA-MM-DD`). Nada de CPF. Exemplos completos e reais: `motor/dados/proposta-WA-90001.json` (uma execução em curso e uma extinta), `motor/dados/proposta-C-90007-sem-RE.json` (quebra, discriminação e valor original) e `motor/dados/proposta-PIKZUOTI-90006.json` (localização de execuções, conciliação do acordo anterior com os autos, saldo peticionado e acordo em curso noutra execução — regras 1.4.0).

```json
{
  "caso": "WA-90001",
  "data": "2026-11-23",
  "tratamento": "Dr.",
  "nome": "Ditcoz",
  "saudacao": "boa tarde.",
  "nota": "o que o titular decidiu e por quê",
  "cruzamento": {
    "siga":     { "consultado_em": "2026-11-23", "resumo": "acordos, Valor x Valor Total, QA, RE" },
    "cadastro": { "consultado_em": "2026-11-23", "situacao": "REGULAR", "resumo": "situação e contato" },
    "protheus": { "consultado_em": "2026-11-23", "cliente": "136382", "resumo": "títulos abertos e baixados", "titulos": ["REN-..."] },
    "pje":      { "consultado_em": "2026-11-23", "resumo": "situação de cada execução e bloqueios" },
    "envio":    { "conferido_em": "2026-11-23", "resumo": "o que a equipe já enviou", "divergencia": null }
  },
  "execucoes": [
    {
      "processo": "0911886-32.2020.4.05.8200",
      "exercicios": "2015 a 2019",
      "origem": "Parcelas 04 a 06 do acordo de 2024, não pagas",
      "bloqueio": { "inicio": "2026-11-03", "fim": "2026-12-02", "extrato": false },
      "discriminacao": [ { "rotulo": "Anuidade de 2018", "valor": 179923, "original": 66667 } ],
      "entrada": {
        "data": "2026-11-23",
        "custas_pagas": 1660,
        "custas_ressarcidas": { "titulo": "TXA ...", "data": "2024-10-04", "valor": 1660 },
        "titulos": [
          { "id": "REN-000935596", "descricao": "...", "principal": 188246, "juros": 24532, "multa": 3764,
            "correcao": 8614, "principal_original": 115848, "correcao_original": 0, "quebra": true, "em_execucao": true, "vencimento": "2025-10-23" }
        ]
      },
      "pje": {
        "consultado_em": "2026-11-23",
        "situacao": "EM_CURSO",
        "documentos_lidos": ["certidão Sisbajud ...", "petição de ..."],
        "sentenca": { "id": "...", "data": "...", "fundamento": "..." },
        "reparticao_bloqueio": { "oab_pb": 539161, "procuradores": [29953, 29953] }
      }
    }
  ]
}
```

## O que o motor exige
- `cruzamento.siga`, `cruzamento.cadastro` e `cruzamento.protheus` com `consultado_em` igual a `data` e `resumo` com conteúdo; `cadastro.situacao` informada. Falta qualquer um → `pronta: false`.
- Cada execução com `processo` e `pje` lido no dia (`consultado_em` = `data`, `documentos_lidos` não vazio, `situacao` EM_CURSO, SUSPENSA ou EXTINTA). EXTINTA exige `sentenca` com `id` e `fundamento` e sai da proposta.
- Título com histórico de `BLOQUEIO JUDICIAL` exige `pje.reparticao_bloqueio`; se o principal for a parte dos procuradores, o título sai.
- `discriminacao` (opcional) tem de somar o total atualizado; com `original`, tem de somar `principal_original`.
- `principal_original` (opcional): inteiro entre 0 e o principal; usado como base do cartão quando o principal embute encargos.
- `correcao_original` (obrigatório quando `principal_original` < `principal`; L-094): IPCA das anuidades originais já capitalizado no reagrupamento, em centavos, lido no memorial da CDA ou no SIGA; `principal_original + correcao_original` não passa do principal. Use 0 só quando a fonte mostrar que não houve correção capitalizada (no exemplo acima, o valor é ilustrativo). Sem ele o motor trava em `correcao_original_ausente`.
- `cruzamento.pje` e `cruzamento.envio` são registro para o relatório; o PJe é exigido por execução.

## Campos da conciliação e da localização (regras 1.4.0, casos a partir de 25/11/2026)

```json
"cruzamento": {
  "varredura": ["protheus", "pje", "drive", "1doc"],
  "execucoes_localizadas": [
    { "processo": "0981307-46.2019.4.05.8200", "fontes": ["pedido do titular", "pje"] },
    { "processo": "0932056-12.2026.4.05.8201", "fontes": ["drive (CDA 158/2026)", "protheus (Memorando 4.809/2026)", "pje"] }
  ]
},
"execucoes": [{
  "pje": {
    "pagamentos_autos": [
      { "doc": "97515975", "data": "2019-09-11", "valor": 39798, "tipo": "comprovante", "titulo": "REN-000561067-01", "nota": "recibo Cielo + carimbo da Tesouraria" },
      { "doc": "198167369", "data": "2026-10-29", "valor": 39793, "tipo": "peticao_oab", "titulo": "REN-000561068-02" }
    ],
    "saldo_peticionado": { "doc": "198167369", "data": "2026-10-29", "valor": 1024370 }
  }
}, {
  "pje": {
    "situacao": "EXTINTA",
    "acordo_em_curso": { "termo_doc": "188995666", "pagas": 3, "restantes": 7, "valor_restante": 559902,
      "proximo_vencimento": "2026-12-21", "ultimo_vencimento": "2027-06-21", "em_dia": true }
  }
}]
```

- `varredura`: ao menos duas fontes distintas varridas pelo nome/inscrição. `execucoes_localizadas`: toda execução achada; cada uma tem de estar em `execucoes` e vice-versa (pendências `localizacao_ausente`, `localizacao_incompleta`, `execucao_nao_analisada`).
- `pagamentos_autos` é exigido (pode ser `[]`) quando algum título tem `quebra: true` (pendência `conciliacao_ausente`). `tipo: comprovante` tira o título da proposta e avisa o Financeiro; `tipo: peticao_oab` com o título na proposta gera a pendência `titulo_reconhecido_pago_em_peticao` (decisão do titular); sem `titulo`, pendência `pagamento_nos_autos_sem_titulo`.
- `saldo_peticionado` gera o aviso `saldo_peticionado_diverge` acima da tolerância de `regras.conciliacao` (3%).
- `pje.ocr` (obrigatório desde 30/11/2026, `regras.ocr`): resumo do OCR do `hub_pje_autos_texto` — `{ "paginas_sem_texto": 5, "paginas_ocr": 5, "ocr_pendente": 0, "numeros_divergentes": [{ "doc": "180242578", "pagina": 1, "numero": "valor:50,84" }], "conferidos_manualmente": [{ "doc": "180242578", "pagina": 1, "numero": "valor:50,84", "lido": "50,84" }] }`. Desde 02/12/2026 (motor 1.15.0), `ocr_adiado` (inteiro, opcional) = `ocr_adiado_total` do hub: páginas-imagem de peças acessórias que o escopo 'chave' não leva ao OCR; contam como resolvidas para a trava (`paginas_ocr + ocr_adiado >= paginas_sem_texto`). Sem ele, pendência `ocr_ausente`; página sem OCR, `ocr_pendente`; número divergente sem conferência na imagem (com `lido`), `ocr_numero_nao_conferido`.
- `acordo_em_curso` (só em execução EXTINTA) troca o aviso de baixa pelo aviso `acordo_em_curso`.
- Casos com `data` anterior a 25/11/2026 seguem as regras antigas.
