# Chess Studio

> **Work in progress.** Chess Studio évolue en continu (version alpha **0.9.2**) : rien n'est figé, les
> fonctionnalités peuvent changer d'une version à l'autre. Le chantier en cours est la **fusion Studio Engine
> ↔ Stockfish** (Studio Engine 5) — le contrat commun est posé, la greffe progressive se fait mesure après
> mesure ; voir [`docs/engine-fusion.md`](docs/engine-fusion.md).

Application d'échecs **100 % locale** : parties contre des bots, puzzles, création et analyse de parties. Aucun réseau requis après installation.

## Lancement

**macOS** : double-cliquez sur `Jouer aux Échecs.command` — il installe, construit, ouvre http://localhost:4173.

**Linux (sources)** : `./scripts/install-linux.sh` (entrée de menu seule) puis **`./lancer-linux.sh`**.

**Windows** : double-cliquez sur `lancer-windows.bat`. Alternativement : `./lancer.sh`.

En ligne de commande :

```bash
npm install
npm run dev        # http://localhost:5173 (Stockfish actif)
npm run build      # build de production dans dist/
npm run preview    # sert dist/ sur http://localhost:4173
```

`dist/` doit être **servi par un serveur statique** (`npm run preview`, `./lancer.sh`, nginx, GitHub Pages…) : le build est en modules ES et le routeur utilise le hash, donc ouvrir `dist/index.html` par double-clic (`file://`) ne lance pas l'application.

## Fonctionnalités

- **Jouer** : 61 bots — dont la catégorie « Humain » avec la famille **CX 1.1** (jeu non parfait : temps de réaction, erreurs plausibles, mats ratés, variété d'ouverture et conscience de finale) et ses tempéraments — **CX Sacrifice** (gambits), **CX Rempart** (défensif, ne laisse rien en prise), **CX Flamme** (attaquant, échecs et pression sur le roi) — et 10 personnalités de moteur, 3 modes (vs bot, coach adaptatif, deux joueurs), 5 coachs à voix et styles distincts, 12 accents, départs alternatifs, horloges, annulation, indice, copie FEN/PGN, partage de position par lien, sauvegarde automatique.

- **Mobile** : interface dédiée — barre d'onglets en bas de l'écran, feuille de menu coulissante, échiquier en pleine largeur en portrait, contrôles de partie réduits à l'essentiel. Le desktop et la tablette gardent leur mise en page complète.

- **Conversation des bots** : mini-IA statistique embarquée (classifieur bayésien d'intentions + répliques pré-écrites), 100 % locale, sans modèle ni réseau — c'est elle qui répond **toujours** dans le chat de partie. Un **modèle de synthèse local optionnel** (Paramètres → Expérimentale) sert uniquement au **résumé de fin de partie** et à l'**explication du dernier coup** ; il n'est chargé que si l'une de ces deux fonctions est activée. WebLLM (WebGPU) reste le moteur principal avec trois modèles : Qwen2.5 1.5B Instruct (défaut), Gemma 3 1B Instruct et SmolLM2 360M Instruct ultra-léger. Sans WebGPU, le client bascule automatiquement sur Transformers.js (Qwen2.5 0.5B par défaut). Téléchargement unique par modèle puis cache navigateur ; exécution entièrement locale.

- **Confort** : mode zen (masque la navigation), mode focus expérimental (masque la coque de navigation pendant une partie), mode aveugle (masque les pièces), matériel capturé et avantage en direct, vitesse d'animation réglable, retournement automatique en Duo. Réglages : barre d'évaluation masquable, confirmation d'abandon, tic-tac d'horloge des dix dernières secondes, trois sonorités (bois, cristal, minimal).

- **FULGURANCE (moteur anti-latence)** : couche anti-latence du jeu — coups légaux pré-calculés pour la position courante et chaque position fille (le clic ne déclenche jamais de calcul), application optimiste du coup avant envoi, file d'envoi asynchrone qui ne bloque jamais le fil principal et réception idempotente. Intégré au jeu local et au jeu en ligne.

- **Onze skins de plateau** avec un jeu de pièces dédié et une **pièce signature** (joyau, nœud de bois, anneau, perle, œil de lune, facettes, encre, cristal, émeraude, palissandre, givre). Jeu de pièces redessiné en 0.9.2 (cavalier reconstruit, socles harmonisés). Détails : [`docs/SKINS.md`](docs/SKINS.md).

- **Puzzles** : plus de 3 400 problèmes intégrés et générés (mats, fourchettes, promotions — les puzzles générés incluent des variantes miroir et sont mélangés à chaque régénération), progression, filtres, indices, score local, **Puzzle Sprint 3 minutes** avec enchaînement automatique.

- **Expérimental** : modèle de synthèse local (résumé de fin de partie, explication du dernier coup), mode focus, puzzle du jour, **télémétrie FULGURANCE** (compteurs anti-latence réels dans la partie) et **chronométrage par coup** (temps réel entre deux coups). Tout est désactivé par défaut.

- **Ouvertures** : livre local de 20 lignes, nom d'ouverture, **coups théoriques cliquables** dans la partie, badges de théorie et revue qui exclut le livre de la précision.

- **Créer** : éditeur de position, validation sémantique de légalité, test de solution, import/export JSON.

- **Analyse** : import PGN/FEN, parties locales, revue façon chess.com, coups théoriques, précision, moments critiques, export PGN annoté.

## Moteurs

- **Studio Engine 5** (Web Worker) : fusion en cours avec Stockfish — contrat commun d'analyse (`src/engine/unified.ts`, score blancs, multi-variantes, PV SAN + UCI) ; sous le capot, la recherche maison (alpha-bêta, PVS, table de transposition, quiescence, évaluation taperée, mop-up de finale, 10 personnalités).

- **Stockfish rapide** : build WASM de 360 Ko dans `public/stockfish-fast/`, détecté automatiquement. Il alimente l'analyse en direct et la revue. En son absence, repli sur Studio Engine.

- **Moteurs externes UCI** : chargeables depuis Paramètres, chacun sous sa licence.

La veille fonctionnelle (mode zen, mode aveugle, matériel, copie FEN/PGN, premoves non retenus) et ses sources sont documentées dans [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Données

Tout est stocké dans le `localStorage` du navigateur (parties, puzzles, statistiques, préférences). Aucun réseau n'est requis pour le jeu après installation.

Coque, découpage par route et service du build : [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Niveau « produit » (v2)

- **Design system** complet : tokens sombres/clairs, focus clavier, tooltips CSS, états vides, skeletons, navigation groupée avec indicateur actif.
- **Analyse renforcée** : multi-variantes (jusqu'à 4 lignes), moments critiques, aire d'évaluation dégradée, badges chess.com (!!, !, ?!, ?, ??) dans le graphique, le tableau et l'historique.
- **Elo local** : classement évolutif contre les bots (K=32), courbe de progression sur l'accueil.
- **Recommandations personnalisées** : déduites des bilans d'analyse réellement enregistrés (bouton « Enregistrer le bilan » dans l'Analyse).
- **Bibliothèque** : page dédiée pour filtrer, exporter, analyser ou supprimer ses parties, avec bilans affichés.
- **Replays commentés** : annotations pédagogiques coup par coup sur les parties célèbres.
- **Coach temps réel** : barre d'évaluation live + conseil de coup sur demande.

## Sécurité

Aucune clé API n'est durecodée dans le code. Le projet n'utilise pas de variables d'environnement côté client — tout le traitement IA s'effectue localement dans le navigateur. Voir `.env.example` et `.gitignore` à la racine du projet pour la configuration sûre des dépendances.

## Releases (une par plateforme, construites localement)

Chaque plateforme a **sa propre release** GitHub contenant uniquement les fichiers de sa plateforme. Les releases sont construites **localement** (pas de CI) avec les scripts suivants, puis publiées avec `gh release create` :

| Plateforme | Commande locale | Fichiers produits | Tag de release |
|---|---|---|---|
| Android | `./scripts/android-build.sh` | APK (~19 Mo) | `android-v<version>` |
| Windows (x64) | `npm run release:win` | installeur NSIS `Setup .exe` + portable `.exe` | `windows-v<version>` |
| Linux (x64) | `npm run release:linux` | `.AppImage` + archive `.tar.gz` | `linux-v<version>` |
| macOS (arm64 + Intel) | `npm run release:mac` | deux `.dmg` (Apple Silicon, Intel) | `macos-v<version>` |

**Ce que fait chaque fichier (vérifié, pas supposé)** :
- **APK Android** : application installable sur Android (Capacitor). Debug, non signé — autoriser les sources inconnues.
- **`Setup .exe` (Windows)** : installeur NSIS authentique (`PE32 executable … Nullsoft Installer`). Installe dans Program Files, crée raccourcis + désinstalleur.
- **`.exe` portable (Windows)** : même application, zéro installation — le fichier s'auto-extrait et lance l'app.
- **`.AppImage` (Linux)** : exécutable ELF x86-64 autonome — `chmod +x` puis double-clic, fonctionne sur toutes les distributions récentes.
- **`.tar.gz` (Linux)** : archive à extraire ; alternative à l'AppImage. (Le paquet `.deb` est possible sur une machine Linux native, mais l'outil `ar` de macOS ne sait pas le construire.)
- **`.dmg` (macOS)** : image disque — l'ouvrir et glisser Chess Studio dans Applications. Signé avec l'identité locale (non notarisé) : clic droit → Ouvrir au premier lancement.

Tous les desktops chargent la même app web `dist/` via Electron (`desktop/main.cjs`, hash router → aucun serveur, aucune donnée envoyée). Versions déjà publiées : [`android-v0.9.1`](https://github.com/Lolo210021/chess-studio/releases/tag/android-v0.9.1), [`windows-v0.9.1`](https://github.com/Lolo210021/chess-studio/releases/tag/windows-v0.9.1), [`linux-v0.9.1`](https://github.com/Lolo210021/chess-studio/releases/tag/linux-v0.9.1), [`macos-v0.9.1`](https://github.com/Lolo210021/chess-studio/releases/tag/macos-v0.9.1). (Releases de la 0.9.1 ; les suivantes sont publiées de la même manière, construites localement.)

> Le site de présentation (dossier `website/`) vit désormais **hors du dépôt**, dans `~/Chess Studio Extras/website` — Chess Studio ne versionne que l'application.

## Android

Une version Android de Chess Studio est disponible sous forme d'APK généré via Capacitor (plateforme `android/` régénérée avec `npx cap add android`).

- **Fichier** : `android/app/build/outputs/apk/debug/app-debug.apk` (~19 Mo)
- **Construction automatisée** : `./scripts/android-build.sh` (build web → `www/` → `npx cap sync` → correctif Java 17 → `assembleDebug`)
- **Prérequis** : JDK 17 (`brew install openjdk@17`), Android SDK (`~/Library/Android/sdk`), et `android/local.properties` pointant vers lui
- **Version** : `versionName` suit la version de l'app (`0.9.2`) — voir `android/app/build.gradle`
- **Installation** : `adb install android/app/build/outputs/apk/debug/app-debug.apk`

> Note : Ce build est debug. Pour un release APK, une configuration de signature (keystore) est nécessaire.
> Les fichiers `app/capacitor.build.gradle` et `capacitor-cordova-android-plugins/build.gradle` sont régénérés par Capacitor en Java 21 : le script applique le correctif Java 17 après chaque `cap sync`.