"""Mutantes do motor 1.14.0 (OCR obrigatorio). Uso: python test/mutantes-1.14.0.py  (na raiz do motor)
Cada mutante altera uma linha do motor; os testes precisam FALHAR (mutante morto). Imprime MUTANTES-OK se todos morrerem."""
import pathlib, shutil, subprocess, sys
raiz = pathlib.Path(__file__).resolve().parent.parent
alvo = raiz / "src" / "motor.mjs"
MUT = [
    ("sem_pend_ocr_ausente", "if (!o) { pend.push({ tipo: 'ocr_ausente'", "if (false) { pend.push({ tipo: 'ocr_ausente'"),
    ("aceita_pendente", "if (o.ocr_pendente > 0 || o.paginas_ocr < o.paginas_sem_texto) pend.push", "if (o.ocr_pendente > 0) pend.push"),
    ("ignora_divergente", "if (falta.length) pend.push", "if (false) pend.push"),
    ("conferencia_sem_lido", ".filter((c) => c && c.lido !== undefined)", ".filter((c) => c)"),
    ("conferencia_sem_pagina", "`${c.doc}|${c.pagina}|${c.numero}`", "`${c.doc}|${c.numero}`"),
    ("vigencia_ignorada", "if (!cfg || !cfg.exige_ocr || !dataCaso || dataCaso < cfg.vigencia) return [];", "if (!cfg || !cfg.exige_ocr) return [];"),
    ("regra_ocr_sem_validacao", "if (r.ocr && (!dataValida(r.ocr.vigencia)", "if (false && (!dataValida(r.ocr.vigencia)"),
]
orig = alvo.read_text(encoding="utf-8")
vivos = []
try:
    for nome, a, b in MUT:
        assert orig.count(a) == 1, f"ancora ausente ou repetida: {nome}"
        alvo.write_text(orig.replace(a, b, 1), encoding="utf-8", newline="\n")
        r = subprocess.run(["node", "--test", "test/ocr.test.mjs"], cwd=raiz, capture_output=True, text=True)
        morto = r.returncode != 0
        print(f"MUT {nome}: {'morto' if morto else 'VIVO'}")
        if not morto:
            vivos.append(nome)
finally:
    alvo.write_text(orig, encoding="utf-8", newline="\n")
print("MUTANTES-OK" if not vivos else f"MUTANTES-VIVOS {vivos}")
sys.exit(1 if vivos else 0)
