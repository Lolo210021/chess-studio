# Chess Studio

Application web d'échecs **100 % locale** : parties contre des bots, puzzles, création de puzzles, analyse de parties.

## Lancement

**macOS : double-cliquez sur `Jouer aux Échecs.command`** — il installe, construit, ouvre http://localhost:4173.
**Linux (paquet .deb) : `sudo apt install ./release/chess-studio_0.8.1_all.deb`** puis **Chess Studio** dans le menu ou `/opt/chess-studio/lancer.sh --browser` — voir [`docs/LINUX.md`](docs/LINUX.md).
**Linux (sources) : `./scripts/install-ubuntu.sh`** (Ubuntu/Debian, installation en une commande) ou `./scripts/install-linux.sh` (entrée de menu seule) puis **`./lancer-linux.sh`**.
**Windows : double-cliquez sur `lancer-windows.bat`**. Alternativement : `./lancer.sh`.

En ligne de commande :

```bash
npm install
npm run dev        # http://localhost:5173 (Stockfish actif)
npm run build      # build de production dans dist/
npm run preview    # sert dist/ sur http://localhost:4173
./scripts/build-deb.sh  # paquet release/chess-studio_<version>_all.deb (dist/ requis)
```

`dist/` doit être **servi par un serveur statique** (`npm run preview`, `./lancer.sh`,
nginx, GitHub Pages…) : le build est en modules ES et le routeur utilise le hash,
donc ouvrir `dist/index.html` par double-clic (`file://`) ne lance pas l'application.
`./lancer.sh` réutilise le build existant et ne le refait que s'il manque
(`CHESS_STUDIO_REBUILD=1` pour forcer).

Autres commandes :

```bash
npm test           # tests unitaires (vitest, .test.ts et .test.tsx)
npm run typecheck  # vérification TypeScript
```

## Fonctionnalités

- **Jouer** : **55 bots** et **10 personnalités** de moteur, 3 modes (vs bot, coach adaptatif, deux joueurs), 5 coachs à voix et styles distincts, 12 accents, départs alternatifs, horloges, annulation, indice, copie FEN/PGN, sauvegarde automatique.
- **Conversation des bots** : mini-IA statistique embarquée (classifieur bayésien d'intentions + répliques pré-écrites), 100 % locale, sans modèle ni réseau — c'est elle qui répond **toujours** dans le chat de partie. Un **modèle de synthèse local optionnel** (Paramètres → Expérimentale) sert uniquement au **résumé de fin de partie** et à l'**explication du dernier coup** ; il n'est chargé que si l'une de ces deux fonctions est activée. **WebLLM (WebGPU)** reste le moteur principal avec trois modèles : Qwen2.5 1.5B Instruct (défaut, ~880 Mo de poids + ~6,2 Mo de wasm, ~1,63 Go de VRAM), Gemma 3 1B Instruct (~602 Mo, ~711 Mo de VRAM) et SmolLM2 360M Instruct ultra-léger (~207 Mo, ~376 Mo de VRAM). Sans WebGPU (ou sans `shader-f16`), le client bascule automatiquement sur un modèle **Transformers.js** (Qwen2.5 0.5B par défaut, ~483 Mo WebGPU / ~512 Mo WASM ; SmolLM2 360M ; Qwen2.5 1.5B), et la mini-IA reste le repli. Téléchargement unique par modèle puis cache navigateur, exécution entièrement locale ; benchmarks, choix français/multilingue et limites (CroissantLLM non intégré) : [`docs/LLM-LOCAL.md`](docs/LLM-LOCAL.md), [`docs/MINI-IA.md`](docs/MINI-IA.md).
- **Confort** : **mode zen** (masque la navigation), **mode focus expérimental** (masque la coque de navigation pendant une partie), **mode aveugle** (masque les pièces), **matériel capturé et avantage** en direct, vitesse d’animation réglable, retournement automatique en Duo, thème **Luxe** inspiré du design system Apple. Réglages : barre d’évaluation masquable, confirmation d’abandon, tic-tac d’horloge des dix dernières secondes, **trois sonorités** (bois, cristal, minimal).
- **Onze skins de plateau** avec un jeu de pièces dédié et une **pièce signature** (joyau, nœud de bois, anneau, perle, œil de lune, facettes, encre, cristal, émeraude, palissandre, givre). Détails : [`docs/SKINS.md`](docs/SKINS.md).
- **Expérimental** : résumé de fin de partie et explication du dernier coup avec le modèle de synthèse local, **puzzle du jour** jouable depuis l’accueil, **mode focus**.
- **Puzzles** : plus de **3 300 problèmes** intégrés et générés (mats, fourchettes, promotions), progression, filtres, indices, score local, **Puzzle Sprint 3 minutes** avec enchaînement automatique.
- **Ouvertures** : livre local de 20 lignes, nom d’ouverture, **coups théoriques cliquables** dans la partie, badges de théorie et revue qui exclut le livre de la précision.
- **Créer** : éditeur de position, validation sémantique de légalité, test de solution, import/export JSON.
- **Analyse** : import PGN/FEN, parties locales, revue façon chess.com, coups théoriques, précision, moments critiques, export PGN annoté.

## Moteurs

- **Studio Engine 4.1** (Web Worker) : alpha-bêta, PVS, table de transposition, quiescence, évaluation taperée, mop-up de finale, 10 personnalités.
- **Stockfish rapide** : build WASM de 360 Ko dans `public/stockfish-fast/`, détecté automatiquement. Il alimente l’analyse en direct et la revue. En son absence, repli sur Studio Engine.
- **Moteurs externes UCI** : chargeables depuis Paramètres, chacun sous sa licence.

## Interface Luxe

Une option **Paramètres → Apparence → Style d’interface → Luxe** applique le design system Apple : typographie SF, fond noir/gris clair, **Apple Blue `#0071e3`**, surfaces solides sans bordure, **squircles** (`corner-shape: superellipse(5)`), verre translucide réservé à la navigation (blanc en clair, noir en sombre), hero centré, titres 40–56 px et boutons en pilule. Elle fonctionne en thème clair et sombre. Détails : [`docs/UI-LUXE.md`](docs/UI-LUXE.md).

La veille fonctionnelle (mode zen, mode aveugle, matériel, copie FEN/PGN, premoves non retenus) et ses sources sont documentées dans [`docs/WEB-FEATURES.md`](docs/WEB-FEATURES.md).

## Données

Tout est stocké dans le `localStorage` du navigateur (parties, puzzles, statistiques, préférences). Aucun réseau n'est requis pour le jeu après installation ; seul le modèle de synthèse optionnel effectue un téléchargement initial de son modèle, ensuite mis en cache local.

Coque, découpage par route et service du build : [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Niveau « produit » (v2)

- **Design system** complet : tokens sombres/clairs, focus clavier, tooltips CSS, états vides, skeletons, navigation groupée avec indicateur actif.
- **Analyse renforcée** : multi-variantes (jusqu'à 4 lignes), moments critiques, aire d'évaluation dégradée, badges chess.com (!!, !, ?!, ?, ??) dans le graphique, le tableau et l'historique.
- **Elo local** : classement évolutif contre les bots (K=32), courbe de progression sur l'accueil.
- **Recommandations personnalisées** : déduites des bilans d'analyse réellement enregistrés (bouton « Enregistrer le bilan » dans l'Analyse).
- **Bibliothèque** : page dédiée pour filtrer, exporter, analyser ou supprimer ses parties, avec bilans affichés.
- **Replays commentés** : annotations pédagogiques coup par coup sur les parties célèbres.
- **Coach temps réel** : barre d'évaluation live + conseil de coup sur demande.

## iPhone / iPad (PWA)

Chess Studio s'installe sur l'écran d'accueil de l'iPhone comme une vraie app :
voir `INSTALLER-SUR-IPHONE.md`. (Un IPA natif exigerait Xcode + compte Apple
Developer ; la PWA couvre le besoin sans installation depuis l'App Store.)
Le manifest et l'icône Apple pointent vers des PNG réels générés depuis
`public/chess-studio.svg` (`node scripts/generate-icons.mjs`), et le service
worker `public/sw.js` met la coque en cache : l'application se relance hors
ligne après une première visite. Les poids du modèle de synthèse ne sont pas
mis en cache par ce service worker.
