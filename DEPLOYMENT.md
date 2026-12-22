# Mise en ligne de Chess Studio

Chess Studio est une application 100 % statique : le dossier `dist/` après
`npm run build` peut être servi par n'importe quel hébergeur de fichiers.

## 1. Build
```bash
npm ci
npm run assets:ort   # copie les runtimes ONNX dans public/ort (non versionnés)
npm run build
```

## 2. Hébergement (au choix)
- **Netlify / Vercel / Cloudflare Pages** : glisser-déposer `dist/` ou brancher le dépôt (commande build `npm run build`, dossier `dist`).
- **GitHub Pages** : publier le contenu de `dist/` (base './' déjà configuré, HashRouter = aucune config serveur nécessaire).
- **Serveur perso (nginx/Apache)** : servir `dist/` en statique.

Le routage utilise `createHashRouter` : aucune réécriture d'URL n'est requise.

## 3. Moteurs (optionnel)
- L’ancien dossier `public/stockfish/` (Stockfish 19, ~95 Mo) a été supprimé :
  aucun code ne le référençait (le moteur chargé est `public/stockfish-fast/`,
  Stockfish.js 10). Pour le restaurer, voir l’historique git.
- Moteurs externes (Torch, Lc0…) : placer les builds dans `public/engines/<id>/`,
  puis les activer dans Paramètres → Moteurs open-source externes.
  ⚠ Respectez les licences : chaque moteur est distribué sous la sienne.

## 4. Comptes / connexion Google (optionnel)
1. Google Cloud Console → Identifiants → créer un **ID client OAuth (Web)**.
2. Origine JavaScript autorisée : votre domaine en https.
3. Dans Chess Studio → Compte → coller le Client ID. Sans cette étape,
   l'app fonctionne avec des comptes locaux uniquement.

## 5. Checklist avant publication
- [ ] `npm run build` sans erreur, `npx vitest run` au vert
- [ ] Tester le site déployé en https (WebRTC requis pour le jeu en ligne — https obligatoire)
- [ ] Renseigner les coordonnées de contact dans la page Mentions légales (section 8)
- [ ] Vérifier manifest.webmanifest + icônes (PWA iPhone)
- [ ] robots.txt présent
