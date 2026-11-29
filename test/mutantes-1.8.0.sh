cd "$(dirname "$0")/.."
run(){ node --test test/motor.test.mjs test/sistema.test.mjs test/gauntlet.test.mjs 2>&1 | grep -E "^# fail" ; }
m(){ f=$1; a=$2; b=$3; cp $f /tmp/bak; python3 -c "
import sys;s=open('$f').read();a=sys.argv[1];b=sys.argv[2];assert a in s,a;open('$f','w').write(s.replace(a,b,1))" "$a" "$b" && echo "MUT $4: $(run)"; cp /tmp/bak $f; }
m src/mensagens.mjs 'parcelasTexto(o.total, o.max_parcelas)' 'parcelasTexto(tot(o), o.max_parcelas)' honor_na_parcela
m src/mensagens.mjs "em \${onde}, com vencimento" "em \${onde}, com vencimento a combinar, com vencimento" texto_venc
m src/motor.mjs "if (achado && g.tipo === 'comprovante') e =" "if (false) e =" nao_exclui_pago
m src/motor.mjs "      if (ac) {" "      if (false) {" sem_acordo_curso
m src/motor.mjs "  if (!cfg || !cfg.exige_localizacao_de_execucoes" "  if (true || !cfg.exige_localizacao_de_execucoes" sem_localizacao
m src/motor.mjs "> tol) avisos.push" "> 10) avisos.push" sem_saldo
m src/motor.mjs "if (!g.titulo) { pendencias.push" "if (!g.titulo) { avisos.push" solto_nao_trava
m src/motor.mjs "} else if (vigente && cfg.exige_pagamentos_autos_na_quebra" "} else if (false && cfg.exige_pagamentos_autos_na_quebra" sem_conciliacao
m src/motor.mjs "if (achado && g.tipo === 'peticao_oab') pendencias.push" "if (false) pendencias.push" peticao_sem_pend
m src/motor.mjs "dataCaso >= cfg.vigencia);" "true);" vigencia_ignorada
m src/motor.mjs "new Set(varr).size < 2" "new Set(varr).size < 1" varredura_1
m src/motor.mjs "&& g.valor < achado.principal) {" "&& false) {" parcial_ignorado
m src/mensagens.mjs "if (asteriscos % 2) erros.push" "if (false) erros.push" negrito_desbalanceado
m src/mensagens.mjs "if (/\\*\\*|^#{1,6}" "if (false && /\\*\\*|^#{1,6}" markdown_cru
