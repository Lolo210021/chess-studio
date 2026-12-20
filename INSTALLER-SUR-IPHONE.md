# Jouer sur iPhone / iPad

Un vrai « exécutable » iPhone (IPA) nécessiterait Xcode et le programme Apple
Developer — impossible ici. À la place, Chess Studio est une **PWA** : elle
s'installe sur l'écran d'accueil et se lance en plein écran, comme une app.

## Installation (iPhone / iPad)

1. Ouvrez l'application (servez `dist/` : `Jouer aux Échecs.command`, ou
   `npx vite preview --host` depuis un Mac sur le même Wi-Fi).
2. Dans Safari, appuyez sur le bouton **Partager** (carré avec flèche).
3. Choisissez **« Sur l'écran d'accueil »**.
4. Nommez-la « Échecs » → **Ajouter**.

L'app se lance alors en plein écran, sans barre de navigateur, avec son icône.

## Notes

- Données stockées localement sur l'appareil (localStorage).
- Stockfish (Web Worker) ne fonctionne pas en ouverture de fichier direct :
  servez le site (même via le réseau local) pour l'avoir sur iPhone.
- Le jeu reste 100 % hors-ligne une fois la page chargée.
