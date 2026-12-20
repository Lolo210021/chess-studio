#!/bin/sh
# Chess Studio — lanceur du paquet .deb (/opt/chess-studio/lancer.sh).
#
# Sert le build de production (dist/) avec serve-dist.mjs : Node.js seul,
# aucun npm, aucun node_modules, aucun Vite. Tous les arguments sont transmis
# à serve-dist.mjs (--port, --browser, --no-browser, --dist, --help).
#
#   lancer.sh                     http://127.0.0.1:4173 + navigateur
#   lancer.sh --no-browser        sans ouvrir le navigateur
#   lancer.sh --port 4174
#   NO_BROWSER=1 lancer.sh        sans navigateur
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

find_node() {
  if command -v node >/dev/null 2>&1; then
    command -v node
    return 0
  fi
  # Un lanceur graphique n'hérite pas toujours du PATH du shell : on cherche
  # aux emplacements usuels des distributions et des gestionnaires de versions.
  for candidate in \
    "$HOME/.local/bin/node" \
    "$HOME/.volta/bin/node" \
    "$HOME/.fnm/aliases/default/bin/node" \
    "$HOME/.asdf/shims/node" \
    /usr/local/bin/node \
    /usr/bin/node \
    /snap/bin/node \
    /opt/node/bin/node \
    "$HOME"/.nvm/versions/node/*/bin/node \
    "$HOME"/.hermes/tools/node-*/bin/node; do
    if [ -x "$candidate" ] && [ ! -d "$candidate" ]; then
      printf '%s\n' "$candidate"
      return 0
    fi
  done
  return 1
}

NODE=$(find_node) || {
  echo "Erreur : Node.js est introuvable. Installez-le : sudo apt install nodejs" >&2
  exit 127
}

NODE_MAJOR=$("$NODE" -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
if [ "${NODE_MAJOR:-0}" -lt 18 ]; then
  echo "Erreur : Node.js $("$NODE" -v 2>/dev/null || echo '?') est trop ancien ; Chess Studio exige Node.js 18 ou plus récent." >&2
  exit 1
fi

exec "$NODE" "$DIR/serve-dist.mjs" "$@"
