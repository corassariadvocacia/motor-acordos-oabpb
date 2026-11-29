cd "$(dirname "$0")/.."
run(){ node --test test/motor.test.mjs test/sistema.test.mjs test/gauntlet.test.mjs 2>&1 | grep -E "^# fail" ; }
m(){ f=$1; a=$2; b=$3; cp $f /tmp/bak; python3 -c "
import sys;s=open('$f').read();a=sys.argv[1];b=sys.argv[2];assert a in s,a;open('$f','w').write(s.replace(a,b,1))" "$a" "$b" && echo "MUT $4: $(run)"; cp /tmp/bak $f; }
# L-094/L-095 (1.10.0): a correcao nunca sai inteira; no cartao e no boleto a vista sai metade
m src/motor.mjs "if (descontoCorrecao === true || descontoCorrecao >= 1) throw" "if (false) throw" aceita_dispensa_total
m src/motor.mjs "if (restCorr !== 1000 && restante !== 0) throw" "if (false) throw" desconto_corr_no_parcelado
m src/motor.mjs "return s.principal_original + Math.round(((s.correcao_original ?? 0) + s.correcao) * restCorr / 1000);" "return s.principal_original + Math.round(s.correcao * restCorr / 1000);" ignora_correcao_original
m src/motor.mjs "return s.principal_original + Math.round(((s.correcao_original ?? 0) + s.correcao) * restCorr / 1000);" "return s.principal_original + (s.correcao_original ?? 0) + s.correcao;" reagrupado_sem_desconto
m src/motor.mjs "return s.principal + Math.round((s.correcao * restCorr) / 1000) + Math.round" "return s.principal + s.correcao + Math.round" cartao_sem_desconto_corr
m src/motor.mjs "return s.principal + Math.round((s.correcao * restCorr) / 1000) + Math.round" "return s.principal + Math.round" cartao_sem_ipca
m src/motor.mjs "if (o.dispensa_correcao) e.push" "if (false) e.push" regra_quebra_dispensa
m src/motor.mjs "if (m.dispensa_correcao) e.push" "if (false) e.push" regra_refis_dispensa
m src/motor.mjs "if (djm !== 1) return" "if (false) return" corr_em_parcelado_valido
m src/motor.mjs "!(dc > 0 && dc < 1)" "!(dc > 0 && dc <= 1)" corr_integral_valido
m src/motor.mjs "if (dcs.size > 1) e.push('quebra" "if (false) e.push('quebra" quebra_vista_difere
m src/motor.mjs "if (Array.isArray(f.meios) && dcs.size > 1) e.push" "if (false) e.push" refis_vista_difere
m src/motor.mjs "if (semCorrOrig.length) pendencias.push" "if (false) pendencias.push" sem_pend_correcao_original
m src/motor.mjs "t.principal_original + t.correcao_original > t.principal)" "false)" correcao_original_sem_teto
m src/mensagens.mjs "const semCorr = c.desconto_correcao ?" "const semCorr = false ?" texto_sem_desconto_corr
m src/mensagens.mjs "if (o.meio === 'cartao') return \`Cartão em até \${n}x, sem juros e multa\${o.desconto_correcao ?" "if (o.meio === 'cartao') return \`Cartão em até \${n}x, sem juros e multa\${false ?" rotulo_sem_desconto_corr
