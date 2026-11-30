"""Empacota o plugin atendimento-acordos-oabpb no formato real (so a pasta do plugin) - 30/11/2026.
Valida a pasta de origem, gera SOLUCOES-AUTOMACOES\\atendimento-acordos-oabpb-<versao>.plugin, extrai o .plugin
numa pasta temporaria e valida de novo o que foi empacotado. Nao sobrescreve .plugin de mesma versao.
Uso: py -I empacotar-plugin.py"""
import json, pathlib, re, subprocess, sys, tempfile, zipfile
RAIZ = pathlib.Path(__file__).resolve().parent.parent
PLUGIN = RAIZ / "plugin" / "atendimento-acordos-oabpb"
DESTINO = RAIZ.parent.parent            # SOLUCOES-AUTOMACOES
FORA = re.compile(r"(\\.bak|node_modules|__pycache__|desktop\\.ini$)", re.I)
def validar(pasta):
    r = subprocess.run(["node", str(RAIZ / "scripts" / "validar-plugin.mjs"), str(pasta)], capture_output=True, text=True, encoding="utf-8", errors="replace")
    print((r.stdout + r.stderr).strip().splitlines()[-1] if (r.stdout + r.stderr).strip() else "(sem saida)")
    return r.returncode == 0
if not validar(PLUGIN): sys.exit("PLUGIN-INVALIDO na origem")
ver = json.loads((PLUGIN / ".claude-plugin" / "plugin.json").read_text(encoding="utf-8"))["version"]
alvo = DESTINO / f"atendimento-acordos-oabpb-{ver}.plugin"
if alvo.exists(): sys.exit(f"JA_EXISTE {alvo.name}: suba a versao no plugin.json antes de empacotar")
with zipfile.ZipFile(alvo, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(PLUGIN.rglob("*")):
        if f.is_file() and not FORA.search(str(f)): z.write(f, f.relative_to(PLUGIN).as_posix())
with tempfile.TemporaryDirectory() as tmp:
    zipfile.ZipFile(alvo).extractall(tmp)
    if not validar(pathlib.Path(tmp)): alvo.rename(alvo.with_suffix(".plugin.invalido")); sys.exit("PACOTE-INVALIDO")
print(f"PLUGIN-EMPACOTADO {alvo}")
