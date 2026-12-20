#!/bin/bash
# Double-clic macOS : lance Chess Studio (jeu, http://localhost:5173) ET le site
# de présentation (http://localhost:5180), puis ouvre le site dans le navigateur.
# Ctrl+C dans cette fenêtre (ou la fermer) arrête les deux serveurs.
cd "$(dirname "$0")" || exit 1

for dir in /opt/homebrew/bin /usr/local/bin "$HOME/.hermes/tools"/node-*/bin "$HOME/.nvm/current/bin"; do
  if [ -x "$dir/node" ] && [ -x "$dir/npm" ]; then
    export PATH="$dir:$PATH"
    break
  fi
done

if ! command -v npm >/dev/null 2>&1; then
  echo "Node.js/npm introuvable. Installez-le avec : brew install node"
  read -r -p "Appuyez sur Entrée pour fermer…"
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Installation des dépendances (première fois)…"
  npm install || { read -r -p "Échec de l'installation. Entrée pour fermer…"; exit 1; }
fi

( sleep 6 && open "http://localhost:5180" ) &
npm run site:dev
