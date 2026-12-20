#!/usr/bin/env bash
# Chess Studio — installation en une commande sur Ubuntu / Debian.
#
#   ./scripts/install-ubuntu.sh
#   ./scripts/install-ubuntu.sh --no-build
#   ./scripts/install-ubuntu.sh --uninstall
#   ./scripts/install-ubuntu.sh --dry-run
#
# Aucun droit root n'est demandé : Node.js est vérifié, les dépendances sont
# installées dans le dossier du projet, puis l'entrée de menu est créée dans
# ~/.local/share. Le script ne lance pas apt à votre place.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ACTION="install"
BUILD=1
DRY=0

for arg in "$@"; do
  case "$arg" in
    --no-build) BUILD=0 ;;
    --uninstall) ACTION="uninstall" ;;
    --dry-run) DRY=1 ;;
    --help|-h)
      sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'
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
  exit 1
}

run() {
  if [ "$DRY" = "1" ]; then
    echo "[dry-run] $*"
  else
    "$@"
  fi
}

if [ "$ACTION" = "uninstall" ]; then
  if [ "$DRY" = "1" ]; then
    exec "$ROOT/scripts/install-linux.sh" --uninstall --dry-run
  fi
  exec "$ROOT/scripts/install-linux.sh" --uninstall
fi

# Un lanceur graphique n'hérite pas du PATH du shell : on cherche explicitement.
find_node() {
  if command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1; then
    return 0
  fi
  local candidate
  for candidate in \
    "$HOME/.local/bin" \
    "$HOME/.nvm/versions/node"/*/bin \
    "$HOME/.volta/bin" \
    "$HOME/.fnm/aliases/default/bin" \
    "$HOME/.asdf/shims" \
    /usr/local/bin /usr/bin /snap/bin /opt/node/bin; do
    if [ -x "$candidate/node" ] && [ -x "$candidate/npm" ]; then
      export PATH="$candidate:$PATH"
      return 0
    fi
  done
  return 1
}

if ! find_node; then
  fail "Node.js et npm sont introuvables.
Sur Ubuntu/Debian :
  sudo apt update && sudo apt install nodejs npm
Si la version des dépôts est inférieure à 18, utilisez nvm :
  https://github.com/nvm-sh/nvm
Puis relancez ce script."
fi

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
if [ "${NODE_MAJOR:-0}" -lt 18 ]; then
  fail "Node.js $(node -v) est trop ancien ; Chess Studio exige Node.js 18 ou plus récent.
Sur Ubuntu, installez Node 20/22 avec nvm, ou le paquet officiel Node.js."
fi

echo "Chess Studio — installation Ubuntu"
echo "  Dossier : $ROOT"
echo "  Node.js : $(node -v) · npm $(npm -v)"

if [ ! -d "$ROOT/node_modules/.bin" ] || [ ! -x "$ROOT/node_modules/.bin/vite" ]; then
  if [ "$DRY" = "1" ]; then
    echo "[dry-run] installera les dépendances ($ROOT/package.json)"
  elif [ -f "$ROOT/package-lock.json" ]; then
    echo "Installation des dépendances (npm ci)…"
    if ! (cd "$ROOT" && npm ci --no-audit --no-fund); then
      echo "npm ci a échoué ; nouvel essai avec npm install…" >&2
      (cd "$ROOT" && npm install --no-audit --no-fund)
    fi
  else
    echo "Installation des dépendances (npm install)…"
    (cd "$ROOT" && npm install --no-audit --no-fund)
  fi
fi

if [ "$BUILD" = "1" ]; then
  echo "Construction de l'application…"
  run bash -c "cd \"$ROOT\" && npm run build"
else
  [ -f "$ROOT/dist/index.html" ] || fail "Aucun build dans $ROOT/dist. Retirez --no-build ou lancez npm run build."
fi

run chmod +x "$ROOT/lancer-linux.sh" "$ROOT/scripts/install-linux.sh"
if [ "$DRY" = "1" ]; then
  "$ROOT/scripts/install-linux.sh" --dry-run
else
  "$ROOT/scripts/install-linux.sh"
fi

echo
echo "Chess Studio est installé. Ouvrez « Chess Studio » depuis le menu Applications,"
echo "ou lancez : $ROOT/lancer-linux.sh"
