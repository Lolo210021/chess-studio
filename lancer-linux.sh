#!/usr/bin/env bash
# Chess Studio — lanceur Linux (distribution locale, sans serveur distant).
#
#   ./lancer-linux.sh              construit puis lance http://127.0.0.1:4173
#   ./lancer-linux.sh --dev        lance le serveur de développement (port 5173)
#   ./lancer-linux.sh --no-build   réutilise le build existant
#   ./lancer-linux.sh --help
#
# Variables : CHESS_STUDIO_PORT, CHESS_STUDIO_HOST, CHESS_STUDIO_NO_BROWSER=1
cd "$(dirname "$(readlink -f "$0" 2>/dev/null || echo "$0")")" || exit 1

MODE="preview"
BUILD=1
PORT="${CHESS_STUDIO_PORT:-4173}"
HOST="${CHESS_STUDIO_HOST:-127.0.0.1}"

for arg in "$@"; do
  case "$arg" in
    --dev) MODE="dev"; PORT="${CHESS_STUDIO_PORT:-5173}" ;;
    --no-build) BUILD=0 ;;
    --help|-h)
      sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Option inconnue : $arg (voir --help)" >&2
      exit 2
      ;;
  esac
done

fail() {
  echo >&2
  echo "Erreur : $*" >&2
  if [ -t 0 ]; then read -r -p "Appuyez sur Entrée pour fermer…" _; fi
  exit 1
}

find_node() {
  local candidate
  # 1. PATH de l'utilisateur (nvm, volta, fnm, asdf, paquet système).
  if command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1; then
    return 0
  fi
  # 2. Emplacements classiques des distributions et gestionnaires de versions.
  for candidate in \
    "$HOME/.local/bin" \
    /usr/local/bin \
    /usr/bin \
    /snap/bin \
    "$HOME/.hermes/tools"/node-*/bin \
    "$HOME"/.nvm/versions/node/*/bin \
    "$HOME"/.volta/bin \
    "$HOME"/.fnm/aliases/default/bin \
    "$HOME"/.asdf/shims \
    /opt/node/bin; do
    if [ -x "$candidate/node" ] && [ -x "$candidate/npm" ]; then
      export PATH="$candidate:$PATH"
      return 0
    fi
  done
  return 1
}

if ! find_node; then
  fail "Node.js et npm sont introuvables.
Installez Node.js 18 ou plus récent :
  Debian/Ubuntu : sudo apt install nodejs npm
  Fedora        : sudo dnf install nodejs npm
  Arch          : sudo pacman -S nodejs npm
  ou https://nodejs.org (LTS)"
fi

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
if [ "${NODE_MAJOR:-0}" -lt 18 ]; then
  fail "Node.js $(node -v) est trop ancien. Chess Studio exige Node.js 18 ou plus récent."
fi

echo "Chess Studio — Node.js $(node -v) · npm $(npm -v)"

if [ ! -d node_modules ] || [ ! -x node_modules/.bin/vite ]; then
  echo "Installation des dépendances (première fois)…"
  npm install --no-audit --no-fund || fail "npm install a échoué. Vérifiez votre connexion ou vos droits sur le dossier."
fi

if [ "$MODE" = "preview" ] && [ "$BUILD" = "1" ]; then
  echo "Construction de l'application…"
  npm run build || fail "La construction a échoué (voir les messages ci-dessus)."
fi

if [ "$MODE" = "preview" ] && [ "$BUILD" = "0" ] && [ ! -f dist/index.html ]; then
  fail "Aucun build dans dist/. Retirez --no-build ou lancez npm run build."
fi

URL="http://${HOST}:${PORT}"

open_browser() {
  [ "${CHESS_STUDIO_NO_BROWSER:-0}" = "1" ] && return 0
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$URL" >/dev/null 2>&1 &
  elif [ -n "${BROWSER:-}" ]; then
    "$BROWSER" "$URL" >/dev/null 2>&1 &
  else
    echo "Ouvrez manuellement : $URL"
  fi
}

echo "Démarrage sur ${URL} — fermez ce terminal pour arrêter."
if [ "$MODE" = "dev" ]; then
  open_browser
  exec node_modules/.bin/vite --host "$HOST" --port "$PORT" --strictPort
else
  open_browser
  exec node_modules/.bin/vite preview --host "$HOST" --port "$PORT" --strictPort
fi
