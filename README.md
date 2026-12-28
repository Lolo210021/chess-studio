# AUTONOMY//OS

> **EXPÉRIMENTAL — cockpit d’échecs créé en autonomie par Mistral Vibe.** Cette refonte complète est distincte du Chess Studio classique : nouveau dashboard, navigation « mission control », palette Cmd/Ctrl+K, animations et assets open source locaux.
> Version expérimentale **0.13.0**, build natif **98**. Le chantier moteur reste la **fusion Studio Engine ↔ Stockfish** (Studio Engine 5) ; voir [`docs/engine-fusion.md`](docs/engine-fusion.md).

Application d'échecs **100 % locale** : parties contre des bots, puzzles, création de problèmes. Aucun réseau requis après installation (le jeu en ligne est pair-à-pair chiffré).

## Installation et lancement

**Applications installables (recommandé)** : utilisez les releases de votre plateforme — voir la section [Releases](#releases-une-par-plateforme-construites-localement) : APK Android, installeur/portable Windows (.exe), AppImage/tar.gz Linux, dmg macOS. Aucun Node.js requis.

**Développement (sources)** :

```bash
npm install
npm run dev        # http://localhost:5173 (Stockfish actif)
npm run build      # build de production dans dist/
npm run preview    # sert dist/ sur http://localhost:4173
```

`dist/` doit être **servi par un serveur statique** (`npm run preview`, nginx, GitHub Pages…) : le build est en modules ES et le routeur utilise le hash, donc ouvrir `dist/index.html` par double-clic (`file://`) ne lance pas l'application.

## Hors ligne (PWA)

Le service worker précache la coque et les **chunks des routes paresseuses** grâce au manifeste Vite généré pendant `npm run build`. Les imports statiques nécessaires aux pages sont inclus, tandis que WebLLM, Transformers.js et les binaires WASM/ONNX restent exclus : leurs caches dédiés restent responsables de leur téléchargement. Les tests du manifeste sont dans `scripts/inject-pwa-manifest.test.mjs`.

> Les anciens scripts de démarrage (`lancer.sh`, `lancer-linux.sh`, `lancer-windows.bat`, `Lancer le site.command`, entrée de menu `.desktop`, paquet Debian depuis les sources) ont été **retirés** : les applications installables les remplacent.

## Fonctionnalités

- **Jouer** : 60 bots — dont la catégorie « Humain » avec la famille **CX 1.1** (jeu non parfait : temps de réaction, erreurs plausibles, mats ratés, variété d'ouverture et conscience de finale) et ses tempéraments — **CX Sacrifice** (gambits), **CX Rempart** (défensif, ne laisse rien en prise), **CX Flamme** (attaquant, échecs et pression sur le roi) — et 10 personnalités de moteur, 2 modes (vs bot, deux joueurs), 12 accents, départs alternatifs, horloges, annulation, indice, copie FEN/PGN, partage de position par lien, sauvegarde automatique.

- **Revue et analyse** : revue de partie post-partie avec précision par camp et moments clés cliquables, flèches/cercles sur le plateau, import PGN multi-parties et salon `/analyse` pour explorer une position FEN ou une partie avec évaluation moteur en direct — bouton **« Revue de partie » directement dans l'analyseur** et **export PGN annoté** de la partie explorée (0.9.3B).

- **Parties et tournois** : correspondance asynchrone par échange de PGN, tournoi Swiss local avec classement Buchholz et premoves par URL (`?premove=e2e4`).

- **Internationalisation** : interface **FR/EN** sur la coque et les pages principales — Accueil, Compte, Puzzles, Jouer, Arène/Swiss, OnlinePlay, Créateur et Paramètres.

- **Mobile** : interface dédiée — barre d'onglets en bas de l'écran, feuille de menu coulissante, échiquier en pleine largeur en portrait, contrôles de partie réduits à l'essentiel. Le desktop et la tablette gardent leur mise en page complète.

- **Conversation des bots** : mini-IA statistique embarquée (classifieur bayésien d'intentions + répliques pré-écrites), 100 % locale, sans modèle ni réseau — c'est elle qui répond **toujours** dans le chat de partie. Un **modèle de synthèse local optionnel** (Paramètres → Expérimentale) sert uniquement au **résumé de fin de partie** et à l'**explication du dernier coup** ; il n'est chargé que si l'une de ces deux fonctions est activée. WebLLM (WebGPU) reste le moteur principal avec trois modèles : Qwen2.5 1.5B Instruct (défaut), Gemma 3 1B Instruct et SmolLM2 360M Instruct ultra-léger. Sans WebGPU, le client bascule automatiquement sur Transformers.js (Qwen2.5 0.5B par défaut). Téléchargement unique par modèle puis cache navigateur ; exécution entièrement locale.

- **Confort** : mode zen (masque la navigation), mode focus expérimental (masque la coque de navigation pendant une partie), mode aveugle (masque les pièces), matériel capturé et avantage en direct, vitesse d'animation réglable, retournement automatique en Duo. Réglages : barre d'évaluation masquable, confirmation d'abandon, tic-tac d'horloge des dix dernières secondes, trois sonorités (bois, cristal, minimal).

- **FULGURANCE (moteur anti-latence)** : couche anti-latence du jeu — coups légaux pré-calculés pour la position courante et chaque position fille (le clic ne déclenche jamais de calcul), application optimiste du coup avant envoi, file d'envoi asynchrone qui ne bloque jamais le fil principal et réception idempotente. Intégré au jeu local et au jeu en ligne.

- **Onze skins de plateau** avec un jeu de pièces dédié et une **pièce signature** (joyau, nœud de bois, anneau, perle, œil de lune, facettes, encre, cristal, émeraude, palissandre, givre). Jeu de pièces redessiné en 0.9.2 (socles harmonisés) et **cavalier refait en 0.9.3B**. Détails : [`docs/SKINS.md`](docs/SKINS.md).

- **Puzzles** : plus de 3 400 problèmes intégrés et générés (mats, fourchettes, promotions — les puzzles générés incluent des variantes miroir et sont mélangés à chaque régénération), progression, filtres, indices, score local, **Puzzle Sprint 3 minutes** avec enchaînement automatique.

- **Entraînement adaptatif** : nouvelle page `/entrainement` qui choisit trois puzzles à partir des erreurs de parties récentes, du taux de réussite et des puzzles déjà résolus. Session jouable avec réponses adverses, indices, score et historique local des 50 dernières sessions.

- **Expérimental** : modèle de synthèse local (résumé de fin de partie, explication du dernier coup), mode focus, puzzle du jour, **télémétrie FULGURANCE** (compteurs anti-latence réels dans la partie), **chronométrage par coup** (temps réel entre deux coups), **openings trainer** (travail des lignes d'ouverture contre le livre local) et **alertes de moments clés en direct** (réglage `keyMomentsAlerts`, 0.9.3B). Tout est désactivé par défaut.

- **Ouvertures** : livre local de 20 lignes, nom d'ouverture, **coups théoriques cliquables** dans la partie, badges de théorie et classification qui exclut le livre de la précision.

- **Créer** : éditeur de position, validation sémantique de légalité, test de solution, import/export JSON.

## Moteurs

- **Studio Engine 5** (Web Worker) : fusion en cours avec Stockfish — contrat commun d'analyse (`src/engine/unified.ts`, score blancs, multi-variantes, PV SAN + UCI) ; sous le capot, la recherche maison (alpha-bêta, PVS, table de transposition, quiescence, évaluation taperée, mop-up de finale, 10 personnalités).

- **Stockfish rapide** : build WASM de 360 Ko dans `public/stockfish-fast/`, détecté automatiquement. Il alimente les évaluations en direct dans la partie. En son absence, repli sur Studio Engine.

- **Moteurs externes UCI** : chargeables depuis Paramètres, chacun sous sa licence.

La veille fonctionnelle (mode zen, mode aveugle, matériel, copie FEN/PGN, premoves par URL) et ses sources sont documentées dans [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Données

Tout est stocké dans le `localStorage` du navigateur (parties, puzzles, statistiques, préférences). Aucun réseau n'est requis pour le jeu après installation.

Coque, découpage par route et service du build : [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Niveau « produit » (v2)

- **Design system** complet : tokens sombres/clairs, focus clavier, tooltips CSS, états vides, skeletons, navigation groupée avec indicateur actif.
- **Elo local** : classement évolutif contre les bots (K=32), courbe de progression sur l'accueil.
- **Recommandations personnalisées** : déduites des bilans réellement enregistrés sur vos parties.
- **Bibliothèque** : page dédiée pour filtrer, exporter ou supprimer ses parties, avec bilans affichés.

## Sécurité

Aucune clé API n'est durecodée dans le code. Le projet n'utilise pas de variables d'environnement côté client — tout le traitement IA s'effectue localement dans le navigateur. Voir `.env.example` et `.gitignore` à la racine du projet pour la configuration sûre des dépendances. L’audit des dépendances et les migrations majeures à planifier sont documentés dans [`docs/SECURITY.md`](docs/SECURITY.md).

## Versions et releases

La version courante de cette branche est **0.13.0 alpha**, avec le build natif commun **98**. Chess Studio utilise SemVer (`MAJOR.MINOR.PATCH`) : une fonctionnalité incrémente le mineur, une correction le patch, et le majeur reste à `0` tant que l’application n’est pas déclarée stable. Les builds Android et Apple partagent le même compteur entier.

Pour une future release, le tag unique est **`v<version>`** (par exemple `v0.13.0`), avec les artefacts de toutes les plateformes dans la même release GitHub. Les anciens tags par plateforme (`android-v…`, `linux-v…`, etc.) restent des tags historiques.

> **Les releases GitHub sont au niveau du dépôt, pas d’une branche.** Elles ne peuvent donc pas être supprimées « dans `vibe/autonomie-chess-studio` ». Les releases `0.9.x` existantes sont conservées ; cette branche ne supprime aucune release et ne publie rien automatiquement.

Les artefacts sont construits localement, puis une release est créée explicitement après validation :

| Plateforme | Commande locale | Artefacts |
|---|---|---|
| Android | `./scripts/android-build.sh` | APK de debug Capacitor, non signé |
| Linux x64 | `npm run release:linux` | AppImage et archive tar.gz Electron |
| macOS | `npm run release:mac` | DMG Electron arm64 et x64 |
| Windows x64 | `npm run release:win` | Installateur NSIS et portable Electron |
| iOS | `npm run ios:sync`, puis Xcode | Synchronisation des assets ; compilation, signature et archive restent dans Xcode |

Tous les desktops chargent la même application web `dist/` via Electron (`desktop/main.cjs`, hash router, aucune donnée envoyée). Le détail du processus et les contrôles avant publication sont dans [`docs/RELEASES.md`](docs/RELEASES.md).

> Le site de présentation (dossier `website/`) vit désormais **hors du dépôt**, dans `~/Chess Studio Extras/website` — Chess Studio ne versionne que l'application.

## Android

Une version Android de Chess Studio est disponible sous forme d'APK généré via Capacitor (plateforme `android/` régénérée avec `npx cap add android`).

- **Fichier** : `android/app/build/outputs/apk/debug/app-debug.apk` (~19 Mo)
- **Construction automatisée** : `./scripts/android-build.sh` (assets ONNX + build web `dist/` → `npx cap sync android` → correctif Java 17 → `assembleDebug`)
- **Prérequis** : JDK 17 (`brew install openjdk@17`), Android SDK (`~/Library/Android/sdk`), et `android/local.properties` pointant vers lui
- **Version** : `versionName` suit la version de l'app (`0.13.0`, `versionCode 98`) — voir `android/app/build.gradle`
- **Installation** : `adb install android/app/build/outputs/apk/debug/app-debug.apk`

> Note : Ce build est debug. Pour un release APK, une configuration de signature (keystore) est nécessaire.
> Les fichiers `app/capacitor.build.gradle` et `capacitor-cordova-android-plugins/build.gradle` sont régénérés par Capacitor en Java 21 : le script applique le correctif Java 17 après chaque `cap sync`.

## iOS

Le projet natif Capacitor est disponible dans `ios/App/App.xcodeproj`, avec l’identifiant expérimental `chess.autonomy`, distinct de celui du Chess Studio classique.

```bash
npm run ios:sync       # assets ONNX + build web dist/ + npx cap sync ios
open ios/App/App.xcodeproj
```

Dans Xcode, choisir une équipe de signature, sélectionner une destination iPhone/iPad, puis lancer ou archiver l’application. La compilation, la signature et la publication App Store restent des actions Xcode explicites ; aucun release iOS n’est publié automatiquement par cette branche.
