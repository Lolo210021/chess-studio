#!/bin/bash
# Double-cliquez ce fichier sur macOS/Linux pour lancer Chess Studio sur http://localhost:4173.
# Sert le build de dist/ avec `vite preview` : un serveur statique est nécessaire
# (modules ES + routeur par hash), un double-clic sur dist/index.html ne suffit pas.
# Cherche Node.js dans le PATH, Homebrew, puis les outils locaux de Hermes.
cd "$(dirname "$0")" || exit 1

find_node() {
  for dir in /opt/homebrew/bin /usr/local/bin "$HOME/.hermes/tools"/node-*/bin "$HOME/.nvm/current/bin"; do
    if [ -x "$dir/node" ] && [ -x "$dir/npm" ]; then
      export PATH="$dir:$PATH"
      return 0
    fi
  done
  return 1
}

if ! find_node; then
  echo "Node.js/npm introuvable."
  echo "Installez Node.js 20 ou plus récent :"
  echo "  macOS (Homebrew) : brew install node"
  echo "  Debian/Ubuntu   : sudo apt install nodejs npm"
  echo "  ou téléchargez  : https://nodejs.org"
  read -r -p "Appuyez sur Entrée pour fermer…"
  exit 1
fi

echo "Node.js $(node -v) · npm $(npm -v)"

if [ ! -d node_modules ]; then
  echo "Première installation des dépendances…"
  npm install --no-audit --no-fund || { read -r -p "Installation impossible. Entrée pour fermer…"; exit 1; }
fi

# Le build n'est refait que s'il manque : relancer l'app ne repaye plus
# TypeScript + Vite à chaque ouverture. CHESS_STUDIO_REBUILD=1 force la
# reconstruction (après un changement de code, `npm run build` reste la voie).
if [ "${CHESS_STUDIO_REBUILD:-0}" = "1" ] || [ ! -f dist/index.html ]; then
  echo "Construction de l'application…"
  npm run build || { read -r -p "Le build a échoué. Entrée pour fermer…"; exit 1; }
else
  echo "Build existant réutilisé (CHESS_STUDIO_REBUILD=1 pour reconstruire)."
fi

echo "Chess Studio démarré sur http://localhost:4173 (fermez ce terminal pour arrêter)"
if command -v open >/dev/null 2>&1; then
  open "http://localhost:4173"
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:4173" >/dev/null 2>&1 &
fi
npx vite preview --port 4173 --strictPort
