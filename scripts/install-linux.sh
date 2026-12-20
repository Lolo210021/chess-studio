#!/usr/bin/env bash
# Installe (ou retire) l'entrée de menu Linux de Chess Studio.
# Aucun privilège root : tout va dans ~/.local/share.
#
#   ./scripts/install-linux.sh
#   ./scripts/install-linux.sh --uninstall
#   ./scripts/install-linux.sh --dry-run
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA="${XDG_DATA_HOME:-$HOME/.local/share}"
APPS="$DATA/applications"
ICONS="$DATA/icons/hicolor/scalable/apps"
DESKTOP="$APPS/chess-studio.desktop"
ICON="$ICONS/chess-studio.svg"
ACTION="install"
DRY=0

for arg in "$@"; do
  case "$arg" in
    --uninstall) ACTION="uninstall" ;;
    --dry-run) DRY=1 ;;
    --help|-h)
      sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *) echo "Option inconnue : $arg" >&2; exit 2 ;;
  esac
done

run() {
  if [ "$DRY" = "1" ]; then echo "[dry-run] $*"; else "$@"; fi
}

if [ "$ACTION" = "uninstall" ]; then
  run rm -f "$DESKTOP" "$ICON"
  if command -v update-desktop-database >/dev/null 2>&1 && [ "$DRY" = "0" ]; then
    update-desktop-database "$APPS" >/dev/null 2>&1 || true
  fi
  echo "Chess Studio retiré du menu (les fichiers du jeu restent intacts)."
  exit 0
fi

command -v node >/dev/null 2>&1 || echo "Attention : Node.js n'est pas dans le PATH. Installez-le avant de lancer le jeu." >&2
command -v xdg-open >/dev/null 2>&1 || echo "Attention : xdg-open est absent ; le navigateur ne s'ouvrira pas automatiquement." >&2

# Échappe les caractères spéciaux sed dans le chemin.
sed_escape() { printf '%s' "$1" | sed 's/[&|\\]/\\&/g'; }
DIR_ESC="$(sed_escape "$ROOT")"
EXEC_ESC="$(sed_escape "\"$ROOT/lancer-linux.sh\"")"

run mkdir -p "$APPS" "$ICONS"
run chmod +x "$ROOT/lancer-linux.sh"
run install -m 0644 "$ROOT/public/chess-studio.svg" "$ICON"

if [ "$DRY" = "1" ]; then
  echo "[dry-run] génère $DESKTOP :"
  sed -e "s|__CHESS_STUDIO_DIR__|$DIR_ESC|g" -e "s|__CHESS_STUDIO_EXEC__|$EXEC_ESC|g" "$ROOT/Chess Studio.desktop" | sed 's/^/    /'
else
  sed -e "s|__CHESS_STUDIO_DIR__|$DIR_ESC|g" -e "s|__CHESS_STUDIO_EXEC__|$EXEC_ESC|g" \
    "$ROOT/Chess Studio.desktop" > "$DESKTOP"
  chmod 0644 "$DESKTOP"
fi

if command -v update-desktop-database >/dev/null 2>&1 && [ "$DRY" = "0" ]; then
  update-desktop-database "$APPS" >/dev/null 2>&1 || true
fi

if [ "$DRY" = "1" ]; then
  echo
  echo "Simulation terminée — aucun fichier n'a été écrit."
  exit 0
fi

echo
echo "Chess Studio installé dans le menu Applications."
echo "  Lanceur : $ROOT/lancer-linux.sh"
echo "  Entrée  : $DESKTOP"
echo "  Icône   : $ICON"
echo "Lancez « Chess Studio » depuis le menu, ou : $ROOT/lancer-linux.sh"
