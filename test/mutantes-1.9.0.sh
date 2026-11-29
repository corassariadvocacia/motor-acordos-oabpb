cd "$(dirname "$0")/.."
run(){ node --test test/motor.test.mjs test/sistema.test.mjs test/gauntlet.test.mjs 2>&1 | grep -E "^# fail" ; }
m(){ f=$1; a=$2; b=$3; cp $f /tmp/bak; python3 -c "
import sys;s=open('$f').read();a=sys.argv[1];b=sys.argv[2];assert a in s,a;open('$f','w').write(s.replace(a,b,1))" "$a" "$b" && echo "MUT $4: $(run)"; cp /tmp/bak $f; }
# L-094 (1.9.0): a correcao nunca e dispensada
m src/motor.mjs "if (dispensaCorrecao) throw new Error" "if (false) throw new Error" aceita_dispensa
m src/motor.mjs "return s.principal_original + (s.correcao_original ?? 0) + s.correcao;" "return s.principal_original;" reagrupado_sem_correcao
m src/motor.mjs "return s.principal_original + (s.correcao_original ?? 0) + s.correcao;" "return s.principal_original + s.correcao;" ignora_correcao_original
m src/motor.mjs "return s.principal + s.correcao + Math.round" "return s.principal + (restante === 0 ? 0 : s.correcao) + Math.round" cartao_sem_ipca
m src/motor.mjs "if (o.dispensa_correcao) e.push" "if (false) e.push" regra_quebra_dispensa
m src/motor.mjs "if (m.dispensa_correcao) e.push" "if (false) e.push" regra_refis_dispensa
m src/motor.mjs "if (semCorrOrig.length) pendencias.push" "if (false) pendencias.push" sem_pend_correcao_original
m src/motor.mjs "t.principal_original + t.correcao_original > t.principal)" "false)" correcao_original_sem_teto
