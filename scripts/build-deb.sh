#!/usr/bin/env bash
# Construit le paquet Debian de Chess Studio sans dpkg-deb (absent sur macOS).
#
#   ./scripts/build-deb.sh                       version lue dans src/lib/version.ts
#   ./scripts/build-deb.sh --version 0.8.1       version explicite
#   ./scripts/build-deb.sh --output release      dossier de sortie
#   ./scripts/build-deb.sh --dry-run             vérifie sans écrire
#   ./scripts/build-deb.sh --help
#
# Le paquet (architecture all) contient :
#   /opt/chess-studio/dist/                 build de production (sans node_modules
#                                           ni le dossier dist/stockfish mort, ~96 Mo,
#                                           jamais référencé : seul stockfish-fast/ sert)
#   /opt/chess-studio/serve-dist.mjs        serveur statique Node stdlib
#   /opt/chess-studio/lancer.sh             lanceur (Node.js seul)
#   /opt/chess-studio/chess-studio.desktop  copie de l'entrée de menu
#   /usr/share/applications/chess-studio.desktop
#   /usr/share/icons/hicolor/scalable/apps/chess-studio.svg
#   scripts mainteneurs : postinst, prerm (update-desktop-database, sans échec)
#
# L'archive .deb est au format Debian 2.0 : debian-binary, control.tar.gz,
# data.tar.gz, assemblés avec GNU ar (ou un écrivain GNU ar minimal en Node si
# le ar du système est celui de macOS, qui ajoute __.SYMDEF et un format BSD).
# Le build n'exige aucun droit root et ne modifie ni src/ ni dist/.
set -euo pipefail
umask 022

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="$ROOT/release"
VERSION=""
DRY_RUN=0

usage() {
  cat <<'EOF'
Construit release/chess-studio_<version>_all.deb sans dpkg-deb.

Usage : ./scripts/build-deb.sh [options]

Options :
  --version <v>     version Debian du paquet (défaut : src/lib/version.ts, sinon package.json)
  --output <dir>    dossier de sortie (défaut : release/)
  --dry-run         vérifie les prérequis et affiche le plan sans écrire
  -h, --help        affiche cette aide

Prérequis : dist/index.html déjà construit (npm run build), node, tar GNU,
gzip. Aucun droit root, aucun dpkg-deb, aucun node_modules dans le paquet.
EOF
}

fail() {
  echo "Erreur : $*" >&2
  exit 1
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --version)
      [ "$#" -ge 2 ] || fail "option --version : valeur attendue"
      VERSION="$2"
      shift 2
      ;;
    --version=*)
      VERSION="${1#--version=}"
      shift
      ;;
    --output|-o)
      [ "$#" -ge 2 ] || fail "option --output : dossier attendu"
      OUT_DIR="$2"
      shift 2
      ;;
    --output=*)
      OUT_DIR="${1#--output=}"
      shift
      ;;
    --dry-run)
      DRY_RUN=1
      shift
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    *)
      fail "option inconnue : $1 (voir --help)"
      ;;
  esac
done

[ -f "$ROOT/package.json" ] || fail "package.json introuvable dans $ROOT"
if [ -z "$VERSION" ] && [ -f "$ROOT/src/lib/version.ts" ]; then
  VERSION="$(sed -n "s/^export const APP_VERSION = '\([^']*\)'.*/\1/p" "$ROOT/src/lib/version.ts" | head -n 1)"
fi
if [ -z "$VERSION" ]; then
  VERSION="$(sed -n 's/^[[:space:]]*"version":[[:space:]]*"\([^"]*\)".*/\1/p' "$ROOT/package.json" | head -n 1)"
fi
[ -n "$VERSION" ] || fail "version introuvable dans src/lib/version.ts ou package.json (utilisez --version)"
case "$VERSION" in
  [0-9]*) ;;
  *) fail "version Debian invalide : $VERSION (doit commencer par un chiffre)" ;;
esac
case "$VERSION" in
  *[!A-Za-z0-9.+~-]*)
    fail "version Debian invalide : $VERSION (caractères autorisés : lettres, chiffres, . + ~ -)"
    ;;
esac

[ -f "$ROOT/package.json" ] || fail "package.json introuvable dans $ROOT"
[ -f "$ROOT/dist/index.html" ] || fail "dist/index.html absent : lancez « npm run build » avant de construire le paquet"
[ -f "$ROOT/scripts/serve-dist.mjs" ] || fail "scripts/serve-dist.mjs introuvable"
[ -f "$ROOT/scripts/lancer-paquet.sh" ] || fail "scripts/lancer-paquet.sh introuvable"
[ -f "$ROOT/Chess Studio.desktop" ] || fail "modèle « Chess Studio.desktop » introuvable"
[ -f "$ROOT/public/chess-studio.svg" ] || fail "icône public/chess-studio.svg introuvable"
command -v node >/dev/null 2>&1 || fail "node est requis pour l'archive ar compatible GNU et pour vérifier le paquet"
command -v gzip >/dev/null 2>&1 || fail "gzip est requis"

# GNU tar : il fixe propriétaire root:root et les dates de façon reproductible.
TAR="tar"
if command -v gtar >/dev/null 2>&1; then
  TAR="gtar"
fi
if ! "$TAR" --version 2>/dev/null | grep -q 'GNU tar'; then
  fail "GNU tar est requis (gtar sur macOS : brew install gnu-tar)"
fi

if [ "$DRY_RUN" = "1" ]; then
  echo "Simulation — aucun fichier ne sera écrit."
  echo "  Version    : $VERSION"
  echo "  Sortie     : $OUT_DIR/chess-studio_${VERSION}_all.deb"
  echo "  Source     : $ROOT/dist (dist/index.html présent, dist/stockfish exclu)"
  echo "  Contenu    : /opt/chess-studio/{dist,serve-dist.mjs,lancer.sh,chess-studio.desktop}"
  echo "               /usr/share/applications/chess-studio.desktop"
  echo "               /usr/share/icons/hicolor/scalable/apps/chess-studio.svg"
  echo "  Exclusions : dist/stockfish (build Stockfish 19 mort), .DS_Store, node_modules"
  echo "  Archive ar : GNU ar si disponible, sinon écrivain Node (ar BSD macOS)"
  exit 0
fi

TMP="$(mktemp -d "${TMPDIR:-/tmp}/chess-studio-deb.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT
STAGE="$TMP/root"
DEBIAN="$TMP/DEBIAN"

mkdir -p \
  "$STAGE/opt/chess-studio/dist" \
  "$STAGE/usr/share/applications" \
  "$STAGE/usr/share/icons/hicolor/scalable/apps" \
  "$DEBIAN"

# 1. Build de production, sans les .DS_Store ni les métadonnées macOS.
#    dist/stockfish (~96 Mo, Stockfish 19) n'est référencé par aucun code :
#    src/engine/index.ts charge uniquement stockfish-fast/. On l'exclut du
#    paquet (le dépôt source et dist/ le gardent) pour ne pas livrer ~99 Mo morts.
COPYFILE_DISABLE=1 "$TAR" -C "$ROOT/dist" \
  --exclude='.DS_Store' --exclude='./stockfish' --exclude='./stockfish/*' -cf - . \
  | "$TAR" -C "$STAGE/opt/chess-studio/dist" -xf -
if [ -d "$STAGE/opt/chess-studio/dist/stockfish" ]; then
  fail "dist/stockfish n'a pas été exclu du paquet"
fi

# 2. Serveur statique, lanceur et icône.
install -m 0644 "$ROOT/scripts/serve-dist.mjs" "$STAGE/opt/chess-studio/serve-dist.mjs"
install -m 0755 "$ROOT/scripts/lancer-paquet.sh" "$STAGE/opt/chess-studio/lancer.sh"
install -m 0644 "$ROOT/public/chess-studio.svg" \
  "$STAGE/usr/share/icons/hicolor/scalable/apps/chess-studio.svg"

# 3. Entrée de menu (même fichier dans /opt et dans /usr/share/applications).
sed -e 's|__CHESS_STUDIO_DIR__|/opt/chess-studio|g' \
    -e 's|__CHESS_STUDIO_EXEC__|/opt/chess-studio/lancer.sh --browser|g' \
    "$ROOT/Chess Studio.desktop" > "$TMP/chess-studio.desktop"
if grep -q '__CHESS_STUDIO' "$TMP/chess-studio.desktop"; then
  fail "le modèle .desktop contient encore un marqueur non remplacé"
fi
install -m 0644 "$TMP/chess-studio.desktop" "$STAGE/opt/chess-studio/chess-studio.desktop"
install -m 0644 "$TMP/chess-studio.desktop" "$STAGE/usr/share/applications/chess-studio.desktop"

INSTALLED_SIZE="$(du -sk "$STAGE/opt" "$STAGE/usr" | awk '{ total += $1 } END { print total }')"

# 4. Métadonnées Debian.
cat > "$DEBIAN/control" <<EOF
Package: chess-studio
Version: $VERSION
Section: games
Priority: optional
Architecture: all
Depends: nodejs (>= 18)
Recommends: xdg-utils
Installed-Size: $INSTALLED_SIZE
Maintainer: Chess Studio <chess-studio@localhost>
Description: jeu d'échecs local avec bots, puzzles et analyse
 Chess Studio est une application web locale d'échecs : parties contre des
 bots, puzzles, création de puzzles et analyse de parties.
 .
 Le paquet installe le build de production dans /opt/chess-studio et le
 sert sur 127.0.0.1:4173 avec un petit serveur Node.js sans dépendance
 (aucun node_modules ni Vite à l'exécution).
EOF

cat > "$DEBIAN/postinst" <<'EOF'
#!/bin/sh
# Rafraîchit le cache des entrées de menu ; ne échoue jamais si l'outil manque.
set -e
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications >/dev/null 2>&1 || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor >/dev/null 2>&1 || true
fi
exit 0
EOF

cat > "$DEBIAN/prerm" <<'EOF'
#!/bin/sh
# Rafraîchit le cache des entrées de menu avant suppression ; sans échec.
set -e
case "${1:-remove}" in
  remove|deconfigure|upgrade|failed-upgrade)
    if command -v update-desktop-database >/dev/null 2>&1; then
      update-desktop-database -q /usr/share/applications >/dev/null 2>&1 || true
    fi
    if command -v gtk-update-icon-cache >/dev/null 2>&1; then
      gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor >/dev/null 2>&1 || true
    fi
    ;;
esac
exit 0
EOF
chmod 0644 "$DEBIAN/control"
chmod 0755 "$DEBIAN/postinst" "$DEBIAN/prerm"

# 5. Archives tar gzip (format GNU, propriétaire root:root, dates à l'epoch).
"$TAR" --format=gnu --sort=name --owner=0 --group=0 --numeric-owner --mtime=@0 \
  -C "$DEBIAN" -cf - . | gzip -n -6 > "$TMP/control.tar.gz"
"$TAR" --format=gnu --sort=name --owner=0 --group=0 --numeric-owner --mtime=@0 \
  -C "$STAGE" -cf - . | gzip -n -6 > "$TMP/data.tar.gz"

printf '2.0\n' > "$TMP/debian-binary"

# 6. Archive ar. GNU ar est utilisé quand il existe ; le ar de macOS est BSD
#    (membre __.SYMDEF + noms #1/) : on écrit alors l'en-tête GNU ar nous-mêmes,
#    ce que dpkg-deb attend (mêmes trois membres, noms courts terminés par /).
mkdir -p "$OUT_DIR"
DEB="$OUT_DIR/chess-studio_${VERSION}_all.deb"
rm -f "$DEB"

if command -v ar >/dev/null 2>&1 && ar --version 2>/dev/null | grep -q 'GNU ar'; then
  (cd "$TMP" && ar rcD "$DEB" debian-binary control.tar.gz data.tar.gz)
  AR_TOOL="GNU ar"
else
  cat > "$TMP/ar-gnu.mjs" <<'NODE'
import fs from 'node:fs'
import path from 'node:path'

const [out, ...members] = process.argv.slice(2)
if (!out || members.length === 0) {
  console.error('usage: ar-gnu.mjs <archive> <membre>...')
  process.exit(2)
}

const field = (value, length) => value.padEnd(length, ' ').slice(0, length)
function header(name, size) {
  const text = [
    field(`${name}/`, 16),
    field('0', 12), // mtime reproductible
    field('0', 6), // uid root
    field('0', 6), // gid root
    field('100644', 8),
    field(String(size), 10),
    '`\n',
  ].join('')
  if (text.length !== 60) throw new Error(`en-tête ar invalide (${text.length} octets)`)
  return Buffer.from(text, 'ascii')
}

const fd = fs.openSync(out, 'w')
try {
  fs.writeSync(fd, Buffer.from('!<arch>\n', 'ascii'))
  for (const file of members) {
    const stat = fs.statSync(file)
    if (!stat.isFile()) throw new Error(`membre ar non fichier : ${file}`)
    const name = path.basename(file)
    if (name.length + 1 > 16) throw new Error(`nom de membre ar trop long : ${name}`)
    fs.writeSync(fd, header(name, stat.size))
    const input = fs.openSync(file, 'r')
    const buffer = Buffer.allocUnsafe(1024 * 1024)
    let remaining = stat.size
    try {
      while (remaining > 0) {
        const read = fs.readSync(input, buffer, 0, Math.min(buffer.length, remaining), null)
        if (read <= 0) break
        fs.writeSync(fd, buffer, 0, read)
        remaining -= read
      }
    } finally {
      fs.closeSync(input)
    }
    if (remaining !== 0) throw new Error(`lecture incomplète : ${file}`)
    if (stat.size % 2 === 1) fs.writeSync(fd, Buffer.from('\n', 'ascii'))
  }
} finally {
  fs.closeSync(fd)
}
NODE
  node "$TMP/ar-gnu.mjs" "$DEB" \
    "$TMP/debian-binary" "$TMP/control.tar.gz" "$TMP/data.tar.gz"
  AR_TOOL="GNU ar (écrivain Node, ar macOS incompatible dpkg)"
fi

# 7. Contrôles de structure élémentaires.
MAGIC="$(dd if="$DEB" bs=1 count=8 2>/dev/null || true)"
[ "$MAGIC" = '!<arch>' ] || fail "en-tête ar invalide dans $DEB"
[ "$(wc -c < "$DEB" | tr -d ' ')" -gt 100000 ] || fail "paquet anormalement petit : $DEB"
if command -v ar >/dev/null 2>&1; then
  MEMBERS="$(ar t "$DEB" 2>/dev/null | sed 's:/$::' | tr '\n' ' ' || true)"
  case "$MEMBERS" in
    "debian-binary control.tar.gz data.tar.gz "*) ;;
    *) fail "membres ar inattendus : $MEMBERS" ;;
  esac
fi

SIZE="$(du -h "$DEB" | awk '{print $1}')"
echo "Paquet construit : $DEB"
echo "  Version           : $VERSION"
echo "  Architecture      : all"
echo "  Dépendance        : nodejs (>= 18)"
echo "  Taille du paquet  : $SIZE"
echo "  Taille installée  : $((INSTALLED_SIZE / 1024)) Mio (Installed-Size: $INSTALLED_SIZE Kio)"
echo "  Archive ar        : $AR_TOOL"
