# Chess Studio sur Linux

Chess Studio est une application web locale. Sous Linux, un petit serveur
statique Node.js sert le build de production sur `127.0.0.1` et le navigateur
affiche l’application. Aucune donnée ne quitte la machine.

Deux méthodes d’installation :

- **le paquet `.deb`** (recommandé sur Ubuntu / Debian) : rien à compiler, ni
  `npm`, ni `node_modules`, ni Vite à l’exécution — seulement Node.js 18+ ;
- **depuis les sources** : Node.js + npm, installation des dépendances et
  construction avec Vite.

## 1. Paquet `.deb` (Ubuntu / Debian)

Le paquet est produit dans `release/chess-studio_0.8.1_all.deb` (architecture
`all`, compatible amd64). Il installe le build déjà compilé et un serveur
statique sans dépendance.

### 1.1 Prérequis

Le paquet déclare la dépendance `nodejs (>= 18)`.

```bash
node -v   # doit afficher v18.x ou plus
```

- **Ubuntu 24.04+** : `sudo apt update && sudo apt install nodejs` suffit.
- **Ubuntu 22.04** : le paquet `nodejs` des dépôts est en 12.x. Installez
  d’abord Node.js 18+ comme paquet système (dépôt NodeSource), sinon `apt`
  refusera la dépendance :

  ```bash
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt install nodejs
  ```

  Un Node.js installé uniquement avec nvm ne satisfait pas la dépendance
  `nodejs` du paquet (il n’est pas enregistré auprès de dpkg).

### 1.2 Installer

Depuis le dossier contenant le `.deb` :

```bash
sudo apt install ./release/chess-studio_0.8.1_all.deb
```

`apt` installe aussi `nodejs` depuis les dépôts s’il manque. Variante sans
résolution automatique :

```bash
sudo dpkg -i ./release/chess-studio_0.8.1_all.deb
sudo apt -f install
```

`root` n’est demandé que pour l’installation. L’application s’exécute ensuite
avec l’utilisateur normal et n’écoute que sur `127.0.0.1`.

### 1.3 Lancer

- Menu **Applications → Chess Studio** ; ou
- en ligne de commande : `/opt/chess-studio/lancer.sh --browser`.

Un terminal s’ouvre (l’entrée de menu est en `Terminal=true`) et affiche
l’adresse `http://127.0.0.1:4173/` ; fermer ce terminal arrête le serveur.
Aucun `npm install`, aucun build, aucun `node_modules` n’est nécessaire.

Options de `lancer.sh` (transmises à `serve-dist.mjs`) :

| Commande | Effet |
|---|---|
| `/opt/chess-studio/lancer.sh` | sert `dist/` sur `127.0.0.1:4173` et ouvre le navigateur |
| `... --port 4174` | change le port d’écoute |
| `... --no-browser` | n’ouvre pas le navigateur |
| `... --browser` | ouvre explicitement le navigateur (défaut) |
| `... --help` | affiche l’aide |

Variables d’environnement :

| Variable | Effet | Défaut |
|---|---|---|
| `CHESS_STUDIO_PORT` | port si `--port` est absent | `4173` |
| `NO_BROWSER=1` | n’ouvre jamais le navigateur (prioritaire sur `--browser`) | désactivé |
| `BROWSER` | navigateur lancé sur Linux si `xdg-open` est absent | — |

Le serveur est un fichier Node.js unique (`serve-dist.mjs`) qui n’utilise que
la bibliothèque standard (`http`, `fs`, `path`, `zlib`, `child_process`) : il sert les
types MIME corrects (`.wasm` en `application/wasm`), compresse à la volée les
types texte (gzip quand le client l'accepte), applique la même CSP que
`public/_headers`, gère les requêtes `Range`, renvoie `index.html` pour une
route sans extension, refuse les tentatives de remontée de répertoire (`403`)
et n’expose que le dossier `dist/`. Le service worker `sw.js` est servi en
`Cache-Control: no-cache`. Le port 4173 est strict : s’il est déjà utilisé, le
lanceur le signale et propose `--port 4174`.

### 1.4 Contenu installé

| Chemin | Rôle |
|---|---|
| `/opt/chess-studio/dist/` | build de production (HTML, JS, CSS, WASM, sans `node_modules`) |
| `/opt/chess-studio/serve-dist.mjs` | serveur statique Node.js sans dépendance |
| `/opt/chess-studio/lancer.sh` | lanceur (trouve Node.js, vérifie la version, démarre le serveur) |
| `/opt/chess-studio/chess-studio.desktop` | copie de l’entrée de menu |
| `/usr/share/applications/chess-studio.desktop` | entrée du menu Applications |
| `/usr/share/icons/hicolor/scalable/apps/chess-studio.svg` | icône hicolor |

Le build embarqué **n'inclut pas `dist/stockfish/`** (Stockfish 19, ~96 Mo) :
aucun code ne le référence, seul `dist/stockfish-fast/` est chargé par
`src/engine/index.ts`. Le paquet 0.8.1 pèse ~11,2 Mio au lieu de ~87 Mio pour
cette raison (le dossier reste dans le dépôt source et dans `dist/`).

La PWA embarque aussi `dist/icons/` (PNG 192/512/180) et `dist/sw.js` : après
une première visite, la coque se relance hors ligne. Les poids WebLLM /
Transformers.js ne sont pas précachés par ce service worker.

`dpkg -L chess-studio` donne la liste complète. `postinst` et `prerm`
rafraîchissent le cache des entrées de menu avec `update-desktop-database`
(et `gtk-update-icon-cache` s’il est présent) sans jamais échouer si l’outil
est absent.

### 1.5 Désinstaller

```bash
sudo apt remove chess-studio
```

Les fichiers de `/opt/chess-studio`, l’entrée de menu et l’icône sont
supprimés. Il n’y a aucun fichier de configuration système : `apt purge` a le
même effet. Les parties, puzzles et réglages restent dans le `localStorage` du
navigateur ; le paquet n’écrit rien dans le dossier personnel.

Si une entrée de menu locale avait été créée auparavant par
`./scripts/install-linux.sh`, retirez-la aussi pour éviter un doublon :

```bash
./scripts/install-linux.sh --uninstall
ls ~/.local/share/applications/chess-studio.desktop   # ne doit plus exister
```

### 1.6 Construire le `.deb`

Le paquet se construit sans `dpkg-deb` (absent sur macOS) ni droit root :

```bash
npm run build
./scripts/build-deb.sh --version 0.8.1
```

Résultat : `release/chess-studio_0.8.1_all.deb`. Sans `--version`, la version
est lue dans `src/lib/version.ts` (`APP_VERSION`, à défaut `package.json`).
Options : `--output <dossier>`, `--dry-run` (vérifie sans écrire).

Le script emballe `dist/` (sans `.DS_Store` ni `dist/stockfish`), `serve-dist.mjs`, le lanceur,
l’entrée `.desktop` et l’icône, puis assemble une archive Debian 2.0 avec GNU
`tar` + `gzip` et GNU `ar`. Sur macOS, le `ar` système est BSD (il ajoute un
membre `__.SYMDEF`) : le script écrit alors lui-même l’en-tête GNU `ar`
attendu par `dpkg-deb`. Prérequis de construction : Node.js, GNU tar
(`brew install gnu-tar` sur macOS), gzip.

## 2. Prérequis

| Élément | Version | Vérification |
|---|---|---|
| Node.js | **18 ou plus récent** (20/22/24 conseillés) | `node -v` |
| npm | fourni avec Node.js — **méthode sources uniquement** | `npm -v` |
| Navigateur | Chrome, Chromium, Firefox, Edge récent | — |
| Système | distribution 64 bits avec glibc récent | — |

Installation de Node.js selon la distribution (méthode sources) :

```bash
# Debian / Ubuntu
sudo apt update && sudo apt install nodejs npm

# Fedora
sudo dnf install nodejs npm

# Arch / Manjaro
sudo pacman -S nodejs npm

# openSUSE
sudo zypper install nodejs npm
```

Si la version des dépôts est trop ancienne, utilisez
[nvm](https://github.com/nvm-sh/nvm) ou le paquet officiel Node.js. Le lanceur
sait retrouver Node.js installé par nvm, volta, fnm ou asdf.

## 3. Installation depuis les sources

Depuis le dossier de Chess Studio, sur **Ubuntu / Debian**, la commande
recommandée vérifie Node.js, installe les dépendances, construit l’application
et crée l’entrée de menu :

```bash
chmod +x scripts/install-ubuntu.sh lancer-linux.sh
./scripts/install-ubuntu.sh
```

Elle ne demande **aucun droit root** et ne lance pas `apt` à votre place : si
Node.js est absent ou trop ancien, elle affiche la commande `apt` ou nvm à
exécuter, puis vous relancez le script.

Variantes :

```bash
./scripts/install-ubuntu.sh --no-build   # réutilise dist/ existant
./scripts/install-ubuntu.sh --dry-run    # montre les actions sans écrire
./scripts/install-ubuntu.sh --uninstall  # retire seulement l’entrée de menu
```

Pour une installation limitée au menu (dépendances déjà en place) :

```bash
chmod +x lancer-linux.sh scripts/install-linux.sh
./scripts/install-linux.sh
```

L’installateur ne demande **aucun droit root** : il écrit uniquement dans
`~/.local/share`.

Il crée :

- `~/.local/share/applications/chess-studio.desktop` — entrée de menu ;
- `~/.local/share/icons/hicolor/scalable/apps/chess-studio.svg` — icône.

Lancez ensuite **Chess Studio** depuis le menu Applications, ou directement :

```bash
./lancer-linux.sh
```

### Vérifier sans installer

```bash
./scripts/install-linux.sh --dry-run
```

### Désinstaller l’entrée de menu

```bash
./scripts/install-linux.sh --uninstall
```

Les parties, puzzles et réglages restent dans le `localStorage` du navigateur ;
les fichiers du jeu ne sont pas supprimés.

## 4. Utilisation du lanceur source

```bash
./lancer-linux.sh              # build + preview sur http://127.0.0.1:4173
./lancer-linux.sh --dev        # serveur de développement sur le port 5173
./lancer-linux.sh --no-build   # réutilise le build existant
./lancer-linux.sh --help
```

Variables d’environnement :

| Variable | Effet | Défaut |
|---|---|---|
| `CHESS_STUDIO_PORT` | port HTTP | `4173` (preview), `5173` (dev) |
| `CHESS_STUDIO_HOST` | interface d’écoute | `127.0.0.1` |
| `CHESS_STUDIO_NO_BROWSER=1` | ne pas ouvrir le navigateur | désactivé |

Exemple :

```bash
CHESS_STUDIO_PORT=8080 ./lancer-linux.sh
```

Le serveur reste au premier plan : `Ctrl+C` ou la fermeture du terminal
l’arrête. Le port est strict (`--strictPort`) pour éviter de servir une autre
application par erreur.

## 5. Ce que fait exactement le lanceur source

1. Se place dans le dossier du projet.
2. Cherche `node` et `npm` dans le `PATH`, puis dans les emplacements usuels
   (`/usr/local/bin`, `/usr/bin`, `/snap/bin`, nvm, volta, fnm, asdf).
3. Refuse Node.js < 18 avec un message explicite.
4. Installe les dépendances si `node_modules/.bin/vite` est absent.
5. Lance `npm run build` (sauf `--no-build`).
6. Démarre `vite preview` sur `127.0.0.1`.
7. Ouvre l’URL avec `xdg-open`, `$BROWSER`, ou affiche l’adresse.

## 6. Dépannage

### Paquet `.deb` : dépendance `nodejs (>= 18)` non satisfaite

```bash
node -v
dpkg -l nodejs
sudo apt -f install
```

Sous Ubuntu 22.04, le `nodejs` des dépôts est en 12.x : installez Node.js 20+
avec le dépôt NodeSource (section 1.1), puis relancez
`sudo apt install ./release/chess-studio_0.8.1_all.deb`.

### Le port 4173 est déjà utilisé

Avec le paquet :

```bash
/opt/chess-studio/lancer.sh --port 4174
# ou
CHESS_STUDIO_PORT=4174 /opt/chess-studio/lancer.sh
```

Avec les sources :

```bash
CHESS_STUDIO_PORT=4174 ./lancer-linux.sh
```

### « Node.js et npm sont introuvables » (sources)

Le lanceur source n’a pas trouvé Node.js. Vérifiez :

```bash
command -v node
node -v
```

Puis réinstallez Node.js (section 2) ou ajoutez son dossier au `PATH` :

```bash
export PATH="$HOME/.nvm/versions/node/v22.*/bin:$PATH"
```

### « Node.js v16 est trop ancien »

Chess Studio utilise Vite 5 et TypeScript récents. Installez Node.js 18+.
Avec nvm :

```bash
nvm install 22
nvm use 22
```

### Paquet `.deb` : Node.js est dans nvm mais `apt` refuse la dépendance

La dépendance dpkg exige un paquet `nodejs` système. Installez Node.js depuis
NodeSource (section 1.1) ou le paquet officiel ; nvm seul ne suffit pas pour
`apt install`.

### Le navigateur ne s’ouvre pas

`xdg-open` est peut-être absent :

```bash
sudo apt install xdg-utils
```

Ou lancez manuellement l’URL affichée dans le terminal, définissez
`BROWSER=firefox`, ou utilisez `--no-browser` puis ouvrez l’adresse vous-même.

### Le menu ne montre pas Chess Studio

```bash
update-desktop-database ~/.local/share/applications   # entrée locale
# ou, pour le paquet :
sudo update-desktop-database /usr/share/applications
```

Certains environnements (GNOME/Wayland) demandent une reconnexion de session
après la première installation. Vérifiez aussi que `Exec=` pointe vers le
fichier réel :

```bash
grep -E '^(Exec|Path)=' /usr/share/applications/chess-studio.desktop
# paquet : Exec=/opt/chess-studio/lancer.sh --browser · Path=/opt/chess-studio
grep -E '^(Exec|Path)=' ~/.local/share/applications/chess-studio.desktop
```

Si les deux entrées existent, retirez l’entrée locale avec
`./scripts/install-linux.sh --uninstall`.

### `npm install` échoue (sources)

- Vérifiez la connexion réseau (seule étape qui peut en avoir besoin).
- Vérifiez les droits sur le dossier du projet.
- Supprimez `node_modules` et relancez, ou utilisez `npm ci` si un
  `package-lock.json` est présent.
- Derrière un proxy : `npm config set proxy ...` / `https-proxy`.

### L’application s’ouvre mais l’échiquier est vide

Ouvrez la console du navigateur (F12). Vérifiez que le build a bien été refait
(`npm run build`) et que vous n’êtes pas sur un ancien onglet. Videz le cache
ou rechargez avec `Ctrl+Shift+R`.

### Stockfish

Le build rapide (`public/stockfish-fast/`) est servi par Vite. Il fonctionne en
HTTP local. Le lanceur ne désactive jamais les Web Workers. Si le navigateur
bloque le WASM, vérifiez les politiques d’entreprise ou essayez Firefox/Chrome.

## 7. Démarrage automatique (optionnel)

Pour ouvrir Chess Studio à la connexion, créez
`~/.config/autostart/chess-studio.desktop` : avec le paquet, pointez vers
`/opt/chess-studio/lancer.sh` ; avec les sources, vers `lancer-linux.sh`.

```ini
[Desktop Entry]
Type=Application
Name=Chess Studio
Exec=/opt/chess-studio/lancer.sh --browser
X-GNOME-Autostart-enabled=true
```

Sans `--browser`, le serveur démarre sans ouvrir de fenêtre ; avec, le
navigateur s’ouvre à la connexion.

## 8. Notes de validation

- Vérifié sur macOS (environnement de développement, faute de dpkg/Ubuntu) :
  `bash -n` et `sh -n` sur les scripts, `--help` de `build-deb.sh`,
  `serve-dist.mjs` et `lancer.sh`, `--dry-run` de `install-linux.sh` et
  `install-ubuntu.sh` ; serveur statique testé par `curl` (index et assets en
  HTTP 200, `application/wasm`, requête `Range` 206, 404, traversée de
  répertoire 403/404, POST 405) ; paquet contrôlé par `ar t` et `tar -tzf`
  (membres, `control`, `postinst`, `prerm`, chemins, modes, propriétaire
  root:root) ; arborescence extraite du `.deb` lancée hors root avec
  `lancer.sh` puis chargée dans un navigateur.
- Vérifié en 0.8.1 : paquet à 11 754 010 B (contre ~91 Mo avant), sans
  `dist/stockfish`, icônes PNG et `sw.js` présents, serveur avec CSP/gzip,
  service worker testé hors ligne dans Chromium, alias de modèles historiques
  résolus. Détail et SHA-256 : `release/RAPPORT-PAQUET-LINUX-0.8.1.md`.
- **Reste à confirmer sur Ubuntu** : installation réelle via
  `sudo apt install ./release/chess-studio_0.8.1_all.deb` (résolution de la
  dépendance `nodejs (>= 18)`), exécution de `postinst`/`prerm` par dpkg,
  apparition de l’entrée et de l’icône dans le menu, ouverture du navigateur
  par `xdg-open`, puis `sudo apt remove chess-studio`. Aucune installation
  Ubuntu n’a été réalisée depuis cet environnement macOS.
