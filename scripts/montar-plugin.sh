#!/bin/sh
# Monta o plugin atendimento-acordos-oabpb em $1 (padrao /tmp/build) com o motor embutido e gera o .plugin em /tmp.
set -e
RAIZ=$(cd "$(dirname "$0")/.." && pwd)
DEST=${1:-/tmp/build}/atendimento-acordos-oabpb
ZIP=${2:-/tmp}/atendimento-acordos-oabpb.plugin
rm -rf "$DEST"; mkdir -p "$DEST/motor"
cp -r "$RAIZ/plugin/atendimento-acordos-oabpb/." "$DEST/"
cd "$RAIZ"
git ls-files | grep -v -e '^_gauntlet/' -e '^autos/' -e '^\.unlazy/' -e '^plugin/' -e '^scripts/montar-plugin.sh$' | while read -r f; do
  mkdir -p "$DEST/motor/$(dirname "$f")"; cp "$f" "$DEST/motor/$f"; done
cd "$DEST" && rm -f "$ZIP" && zip -qr "$ZIP" . -x "*.DS_Store"
echo "PLUGIN-MONTADO $DEST $ZIP"
