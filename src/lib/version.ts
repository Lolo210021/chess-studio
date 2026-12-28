/**
 * Versions de Chess Studio et de ses composants.
 *
 * POLITIQUE DE VERSION (alpha) — une version applicative unique, au format
 * SemVer `MAJOR.MINOR.PATCH`, sans suffixe de plateforme :
 *  - correction ou révision     → +0.0.1 (ex. 0.11.0 → 0.11.1) ;
 *  - fonctionnalité / refonte   → +0.1.0 (ex. 0.11.x → 0.12.0) ;
 *  - le chiffre majeur reste 0 tant que le projet n'est pas déclaré stable.
 * `APP_BUILD_NUMBER` est le compteur natif commun à Android et Apple : il
 * augmente à chaque build natif, indépendamment du numéro SemVer affiché.
 * Studio Engine et Maestro suivent leurs propres politiques, indépendantes.
 */
export const APP_VERSION = '0.13.0'
export const APP_BUILD_NUMBER = 98
export const APP_VERSION_SUFFIX = 'experimental'
export const APP_NAME = 'AUTONOMY//OS'
export const APP_SHORT_NAME = 'AUTONOMY//OS'
export const APP_AUTHOR = 'Mistral Vibe'
export const APP_CODENAME = 'Neon Protocol 2'
export { STUDIO_ENGINE_VERSION } from '../engine/studio/types'
export const MAESTRO_VERSION = '1.1.0'

export interface VersionEntry {
  version: string
  date: string
  highlights: string[]
  /** Mise en avant d'une mise à jour majeure (bannière accueil + journal). */
  biggest?: boolean
}

/** Historique complet de l'application, du plus récent au plus ancien. */
export const CHANGELOG: VersionEntry[] = [
  {
    version: '0.13.0',
    date: 'refonte mission control',
    highlights: [
      'Nouvelle coque AUTONOMY//OS : rail de navigation, topbar contextuelle et dashboard en grille',
      'Palette de commandes Cmd/Ctrl+K, animations Framer Motion et visuel orbital animé',
      'Assets open source locaux : Lucide, Space Grotesk, JetBrains Mono et Framer Motion',
      'Interface entièrement recréée en autonomie par Mistral Vibe pour séparer cette édition du Chess Studio classique',
    ],
  },
  {
    version: '0.12.0',
    date: 'édition expérimentale autonome',
    highlights: [
      'Refonte AUTONOMY CHESS : identité néon, navigation réinventée et badge EXPÉRIMENTAL visible dans toute l’application',
      'Édition créée en autonomie par Mistral Vibe, avec une direction artistique distincte du Chess Studio classique',
      'Version expérimentale 0.12.0 et build natif 97',
    ],
  },
  {
    version: '0.11.0',
    date: 'version courante',
    highlights: [
      'Migration des outils : Vite 8, Vitest 5, React Router 7, Electron 45 et electron-builder 26',
      'Suppression de la prop future dépréciée de RouterProvider et timeout de tests adapté aux recherches moteur',
      'Audit des dépendances réduit à 8 alertes restantes, sans vulnérabilité critique',
    ],
  },
  {
    version: '0.10.6',
    date: 'génération précédente',
    highlights: [
      'Chat local : les droits de roque d’un FEN sont vérifiés contre les rois et tours présents',
      'Un FEN avec des roques impossibles n’annonce plus qu’un roque est disponible ; les positions factices restent tolérées',
    ],
  },
  {
    version: '0.10.5',
    date: 'génération précédente',
    highlights: [
      'Suggestions de chat : les roques écrits en chiffres (0-0 et 0-0-0) sont désormais filtrés comme les formes O-O',
      'Tests de non-régression pour éviter les coups contradictoires et conserver le roque valide en chiffres',
    ],
  },
  {
    version: '0.10.4',
    date: 'génération précédente',
    highlights: [
      'PWA hors ligne enrichie : le build injecte les chunks des routes lazy et leurs imports statiques dans le service worker',
      'Les modèles WebLLM/Transformers et les binaires WASM/ONNX restent exclus du precache pour ne pas alourdir l’installation',
      'Manifeste Vite et tests Node ajoutés pour vérifier les assets injectés et les exclusions',
    ],
  },
  {
    version: '0.10.3',
    date: 'génération précédente',
    highlights: [
      'Validation FEN renforcée : les droits de roque doivent correspondre au roi et aux tours présents',
      'Import PGN durci : en-têtes malformés, résultats inconnus et couples SetUp/FEN incohérents refusés',
      'Fourchettes de promotion analysées avec la pièce promue, et droits de roque impossibles supprimés des puzzles miroirs',
    ],
  },
  {
    version: '0.10.2',
    date: 'génération précédente',
    highlights: [
      'Quiescence corrigée : pat, matériel insuffisant et répétition triple renvoient toujours un score nul, même après une capture ou une parade',
      'Tests de non-régression avec évaluateur non nul pour vérifier qu’aucune position nulle n’est évaluée comme une position ordinaire',
    ],
  },
  {
    version: '0.10.1',
    date: 'génération précédente',
    highlights: [
      'Worker simple asynchrone : le message stop est traité pendant le calcul et aucun résultat tardif n’est publié après annulation',
      'Tests de protocole du worker : résultat normal, interruption pendant une recherche longue et absence de publication tardive',
    ],
  },
  {
    version: '0.10.0',
    date: 'génération précédente',
    highlights: [
      'Entraînement adaptatif `/entrainement` : trois puzzles recommandés à partir des parties récentes, session jouable, indices, score et historique local',
      'Moteur Studio transactionnel : seules les itérations complètement terminées publient leurs scores, PV et coups racines',
      'Validation UCI stricte et correction du puzzle p18, avec tests de non-régression',
      'Interface mobile et accessibilité affinées : orientation du plateau, cibles tactiles et raccourcis suspendus pendant la revue',
      'Cibles natives alignées sur une version SemVer unique et un build commun Android/Apple',
    ],
  },
  {
    version: '0.9.3B',
    date: 'version courante',
    highlights: [
      'Cavalier refait : silhouette redessinée dans les familles de pièces',
      'Salon d’analyse `/analyse` enrichi : bouton « Revue de partie » directement dans l’analyseur et export PGN annoté de la partie explorée',
      'Statistiques de la partie chargée dans le salon d’analyse',
      'Openings trainer expérimental dans le salon d’analyse : jusqu’à trois coups théoriques cliquables depuis le livre local',
      'Alertes de moments clés en direct : nouveau réglage expérimental keyMomentsAlerts (désactivé par défaut) pour être alerté des moments décisifs pendant la partie',
      'Improvements mobile : interface tactile affûtée (onglets, feuille de menu, échiquier pleine largeur)',
    ],
  },
  {
    version: '0.9.3',
    date: 'version courante',
    highlights: [
      'Revue de partie post-partie : précision par camp (formule Lichess publiée), ACPL, compteurs de coups classés, moments clés cliquables et historique annoté — accessible depuis la fin de partie et la Bibliothèque',
      'Annotations du plateau : flèches et cercles dessinés en SVG avec quatre couleurs, outils dédiés dans la partie',
      'Import PGN multi-parties dans la Bibliothèque, avec analyse moteur de toute partie importée',
      'Correspondance asynchrone par échange de PGN : partie Duo « correspondance », reprise d’une partie importée via « Rejouer »',
      'Tournoi Swiss local dans l’Arène : participants nommés, appariements sans rematch, exemption, saisie des résultats et classement avec Buchholz',
      'Salon d’analyse `/analyse` : chargement FEN ou PGN, exploration libre des deux camps, évaluation moteur en direct, meilleur coup et historique navigable',
      'Premoves (coups pré-enregistrés) : logique pure testée, résolution après le coup adverse, saisie par URL ?premove= — sans interface dédiée pour l’instant',
      'Internationalisation FR/EN sans dépendance : sélecteur de langue dans les Paramètres, coque, Bibliothèque, Accueil, Compte, Puzzles, Jouer, Arène/Swiss, OnlinePlay, Créateur, Paramètres et revue de partie traduits ; gameStatus multilingue',
    ],
  },
  {
    version: '0.9.2B',
    date: 'version courante',
    highlights: [
      'La page Analyse est retirée : l\u2019évaluation en direct (barre d\u2019éval et badges de coups dans la partie) et la revue de partie restent inchangées — seule la page séparée disparaît, avec ses graphiques et parties célèbres',
      'Le cavalier est encore redessiné : tête massive posée sur un cou court et épais (fini le cou de loup), museau émoussé avec naseau, chanfrein net et oreilles courtes — inspiré des cavaliers des sites d\u2019échecs de référence, vérifié visuellement dans les quatre familles de pièces',
      'Toutes les références à des services tiers nommés (chess.com) sont retirées du README, des docs et des textes de l\u2019application — formulations neutres à la place',
      'Audit de sécurité et durcissement du jeu en ligne : le module WebRTC (signaux SDP, protocole v1, pseudos, envoi) est désormais couvert par 27 tests unitaires (bornes de taille, schéma vérifié, coups UCI validés, noms assainis) ; signature ad-hoc de l\u2019application macOS pour éviter la fausse alerte « logiciel malveillant »',
      'Studio Engine 5 — fusion Studio Engine ↔ Stockfish : les deux moteurs répondent désormais au même contrat d\u2019analyse (src/engine/unified.ts) — score toujours du point de vue des blancs, variantes racine en SAN + UCI, conversion faite une seule fois à la frontière',
      'CX 1.1 : variété d\u2019ouverture (les imperfections douces sont élargies dans les 8 premiers demi-coups, comme un joueur qui connaît plusieurs coups de théorie) et conscience de finale (plateau simplifié ≤ 10 pièces : erreurs franches deux fois plus rares, meilleure vision des mats) — toujours sans triche, coups légaux mesurés avec chess.js',
      'Revue de partie refondue — la précision et la classification des coups suivent désormais la sémantique exacte : coup forcé (un seul coup légal, ni mérite ni faute, exclu de la précision), brillant = sacrifice intelligent ET difficile à trouver (silencieux : ni échec ni prise, pièce entière offerte), très bon coup = rend la position gagnante ou seul bon coup de la position (écart mesuré avec la 2ᵉ ligne du moteur), gaffe = rend la position perdante, erreur = avantage net à l\u2019adversaire sans perdre, bon coup = neutre, imprécision = croisement bon coup/erreur (léger avantage adverse) ; la précision est calculée par coups sur les chances de victoire (formule Lichess publiée) au lieu d\u2019une décroissance de la perte moyenne — la même classification est utilisée en direct dans la partie et dans la revue',
      'Jeu de pièces redessiné (toutes plateformes) : silhouettes Staunton affinées avec socle à deux niveaux harmonisé sur les six pièces, ornements signature des skins réalignés sur la nouvelle géométrie',
      'Les bots nommés « Coach » et « Professeur » sont retirés (niveau trop éloigné de leur étiquette) — il reste 60 bots ; le mode Coach disparaît, il reste deux modes : contre un bot et deux joueurs',
      'README clarifié : Chess Studio est explicitement présenté comme un work in progress (alpha 0.9.2B), Studio Engine 5 documenté comme fusion en cours',
    ],
  },
  {
    version: '0.9.1',
    date: 'version courante',
    highlights: [
      'Famille CX élargie à six bots avec des tempéraments : CX Sacrifice (offre du matériel pour l’initiative, ~1 coup sur 3), CX Rempart (défensif — ne joue jamais un coup qui laisse une pièce en prise gratuite ou gagnante quand une alternative sûre existe), CX Flamme (attaquant — saute sur les échecs disponibles une fois sur deux, même imparfaits). Biais humains honnêtes : tous les coups restent légaux et mesurés coup par coup avec chess.js',
      'CX peaufiné : réflexion raccourcie de moitié dans les positions quasi forcées (≤ 5 coups légaux), comme un joueur qui voit vite le seul coup',
      'Deux nouvelles fonctionnalités expérimentales : télémétrie FULGURANCE (compteurs réels du moteur anti-latence dans la partie) et chronométrage par coup (temps réel écoulé entre deux coups, affiché à côté du dernier coup)',
      'Accueil : le bouton « Le Coach » retiré du héros ; la carte CX est la seule mise en avant',
    ],
  },
  {
    version: '0.9.0',
    date: 'version courante',
    highlights: [
      'Style d’interface « Luxe » retiré : Chess Studio retrouve et garde son identité « Atelier » (serif éditorial, 12 accents personnalisables, surfaces opaques) — halo de pointeur, accent Apple et sélecteur de style supprimés',
      'FULGURANCE v2 — moteur anti-latence réimplémenté : pré-chauffe des coups légaux de la position courante ET de chaque position fille (le clic ne déclenche jamais de calcul), cache LRU borné à 64 positions, file d’envoi asynchrone acceptant les tâches asynchrones, réception idempotente et compteurs réels consultables ; intégré au jeu local (Play) et au jeu en ligne (OnlinePlay)',
      'CX corrigé : la recherche passe désormais par le Web Worker (plus aucun blocage du fil principal pendant sa réflexion) et le temps de réaction arrive avant le calcul, comme un vrai joueur',
      'Les bots n’annoncent plus leur réflexion à chaque coup : réplique de temps en temps seulement, jamais deux coups de suite, et la banque « réflexion » réécrite — fini le « Je réfléchis… » robotique',
      'Accueil : la carte « Le Coach » remplacée par une carte CX — citation et explication de ce qu’est le bot humain',
    ],
  },
  {
    version: '0.8.3',
    date: 'version courante',
    highlights: [
      'Bots CX — catégorie « Humain » : trois bots (CX Cadet 800, CX 1250, CX Vétéran 1650) qui jouent comme des êtres humains — coups plausibles imparfaits, erreurs soft (2ᵉ/3ᵉ ligne multipv), temps de réaction simulé, réflexion variable et mats en 1 réellement ratables selon leur conscience de mat (mateAwareness) ; nouvelle catégorie « humain » dans le sélecteur de difficulté',
      'Puzzles régénérés : chaque motif gagne désormais une variante miroir validée par chess.js (125 motifs + 81 miroirs = 206 problèmes générés), ordre mélangé à chaque génération — fin des puzzles identiques à l’infini ; plusieurs motifs fourchette/pion du générateur corrigés pour correspondre aux versions validées',
      'Luxe : vrais squircles Apple via corner-shape: superellipse(5) avec repli SVG-mask (masque superellipse) pour les navigateurs sans corner-shape — pilules, chips et infobules exclues du masque',
      'Préparation de la fusion Studio Engine ↔ Stockfish : document d’architecture docs/engine-fusion.md (contrats, étapes) — première brique, aucun changement comportemental',
    ],
  },
  {
    version: '0.8.2',
    date: 'génération 0.8.2',
    highlights: [
      'Partage de position : bouton « Partager la position » dans la partie (lien #/jouer?fen=…) et préremplissage de la position de départ depuis un lien partagé',
      'Bibliothèque : « Tout exporter » concatène les PGN des parties filtrées en un seul fichier',
      'Luxe réparé : la navigation opaque avec « réduire la transparence » restait noire en thème clair (texte illisible) — variantes clair/sombre distinctes ; variable --bg-deep du thème clair corrigée',
      'Android 0.8.2 : plateforme régénérée de zéro, version alignée sur l’app, script scripts/android-build.sh (correctif Java 17 inclus) — APK debug 18,8 Mo',
      'Dépôt allégé : node_modules, www, dist, public/stockfish (95 Mo), public/ort et release/ retirés du suivi git — historique réécrit, dépôt de 257 Mo à ~3 Mo',
      'Suppression des derniers fichiers de l’app native macOS (pont src/native)',
    ],
  },
  {
    version: '0.8.1',
    date: 'version courante',
    highlights: [
      'Chat de partie 100 % mini-IA locale : le modèle de langage n’intervient plus dans les conversations ; le résumé de fin de partie et l’explication du dernier coup restent proposés, enrichis par le modèle de synthèse local (Qwen2.5 1.5B par défaut) uniquement lorsqu’ils sont activés',
      'Section Expérimentale clarifiée : activation renommée « modèle de synthèse », deux nouvelles explorations réellement actives — mode focus (masque la navigation pendant la partie) et puzzle du jour sur l’accueil',
      'Nouveaux réglages : barre d’évaluation masquable, confirmation avant abandon, tic-tac d’horloge dans les dix dernières secondes et trois sonorités au choix (bois, cristal, minimal)',
      'Trois nouveaux skins d’échiquier (Émeraude, Palissandre, Givre), onze collections au total, et inclinaison 3D de l’accueil nettement adoucie (angles discrets, reflet léger, transition douce)',
    ],
  },
  {
    version: '0.8.0',
    date: 'génération 0.8',
    biggest: true,
    highlights: [
      'IA avancée locale : WebLLM (WebGPU) devient le moteur principal — Qwen2.5 1.5B Instruct q4f16_1 par défaut (~880 Mo, 1,63 Go de VRAM), Gemma 3 1B Instruct (~602 Mo, 711 Mo de VRAM) et SmolLM2 360M Instruct (~207 Mo, 376 Mo de VRAM), dépôts mlc-ai et révisions figées ; repli automatique Transformers.js sans WebGPU (Qwen2.5 0.5B par défaut, ~483 Mo WebGPU / ~512 Mo WASM, plus SmolLM2 360M et Qwen2.5 1.5B ONNX) et mini-IA en dernier recours',
      'Catalogue engine-aware (engine, poids, VRAM, prérequis shader-f16/WebGPU, description, fallback), worker WebLLM dédié via WebWorkerMLCEngineHandler et client CreateWebWorkerMLCEngine chargé dynamiquement ; chargement sélectif et changement de modèle sûr, ancien worker libéré, caches navigateur conservés, progression et annulation pour les deux moteurs, identifiants historiques conservés en alias',
      'Benchmarks éditeurs documentés (MMLU-Pro, MMLU-redux, IFEval, Global MMLU-Lite) et limites assumées : CroissantLLM absent des modèles WebLLM précompilés, WebGPU + shader-f16 requis pour WebLLM, chargement à froid mesuré (~88 s pour Qwen 1.5B, ~16–24 s pour SmolLM2 360M) ; l’essai Gemma 3 270M ONNX reste écarté et l’historique de chat reste normalisé pour les gabarits stricts',
    ],
  },
  {
    version: '0.7.1',
    date: 'génération 0.7',
    highlights: [
      'Studio Engine 4.1 : évaluation taperée (matériel, PST, structure de pions, tours, paire de fous, sécurité du roi), mobilité pseudo-légale, PVS, LMP, futilité et mop-up renforcé',
      'Interface Luxe mesurée sur apple.com : navigation blanche translucide en clair, noire en sombre, contenu 1040 px, hero centré, cartes plates sans ombre, squircles Apple et CTA Apple Blue en pilule',
      'Puzzle Sprint : trois minutes, chrono réel, enchaînement automatique et score',
      'Explorateur d’ouverture local : coups théoriques cliquables depuis la position courante',
      'Vitesse des animations réglable (douce, normale, rapide, aucune) et retournement automatique en mode Duo',
      'Mode zen, mode aveugle, matériel capturé, copie FEN/PGN et huit skins de plateau refaits, chacun avec pièces dédiées et pièce signature (Paper, Aurora)',
      'Journal des versions enrichi : historique de l’application et du moteur séparés, du moteur 1.0 à 4.1',
      'Corrections d’audit : scores de mat normalisés, menu mobile Luxe lisible, horloge basée sur le temps réel, restauration du mode coach/duo, p31 corrigé et statistiques de puzzles non doublées',
      'Performance : routes chargées à la demande et compteurs de puzzles découplés des 231 kB de données de l’accueil',
    ],
  },
  {
    version: '0.7.0',
    date: 'génération 0.7',
    highlights: [
      'Studio Engine 4.0 : PVS racine, gestion du temps affinée, évaluation des pions doublés/isolés et des tours sur colonnes ouvertes',
      'Stockfish rapide (WASM 360 Ko) réellement détecté : analyse en direct et revue de partie accélérées, barre d’évaluation permanente',
      'Revue de partie refaite : précision par camp, coups théoriques exclus du calcul, classements d’analyse et moments critiques',
      'Livre d’ouvertures intégré : 20 lignes, coups théoriques proposés et bots qui suivent la théorie',
      'Six jeux de pièces dédiés aux thèmes (Classic, Wood, Minimal, Luxe, Midnight, Modern)',
      'Coachs à personnalité (offensif, positionnel, défensif, tactique, pédagogue) avec changement de coach en cours de partie',
      'Cinq coachs (Maestro, Fulgor, Bastion, Pixel, Socrate) et dix personnalités de bots, dont romantique, scientifique et contre-attaquante',
      'Chat toujours visible dans tous les modes, nouveaux bots et personnalités, sidebar et palette de commandes repensées',
      '12 couleurs d’accent, animations de coups, sons retravaillés et fonctions utiles (annuler, indice, export PGN)',
      'Correction des coups analysés violets : classification homogène meilleur/excellent/bon/théorie/imprécision/erreur/gaffe/coup manqué/brillant',
      'Mode aveugle, mode zen, matériel capturé calculé sur le plateau et copie FEN/PGN',
    ],
  },
  {
    version: '0.6.0',
    date: 'génération 0.6',
    highlights: [
      'Studio Engine 3.0 : refonte complète — table de transposition dédiée plafonnée, gestion du temps souple/dure, null-move pruning, Late Move Reductions, delta-pruning, quiescence fail-soft avec parades d’échec bornées',
      'Maestro 1.1 : évaluations des variantes corrigées (signe toujours du point de vue des blancs), tests de non-régression sur positions de référence',
      'Bots organisés par difficulté (Facile, Moyen, Difficile, Expert) : menus déroulants clairs, profils réellement différenciés, nouveaux bots Roca et Enclume',
      'Mode Coach totalement découplé des bots : aucune sélection d’adversaire requise',
      'Correctifs moteur : plus d’explosion de la quiescence en échec, recherche avortée publie un résultat partiel valide, aucun score de mat tronqué',
      'Journal des versions public et lisible',
      'Sidebar, palette de commandes et pages d’analyse retravaillées',
    ],
  },
  {
    version: '0.5.0',
    date: 'génération 0.5',
    highlights: [
      '3400+ puzzles : la collection s’agrandit de 3200 problèmes générés et validés (mats, fourchettes, promotions)',
      'Six parties célèbres avec commentaires pédagogiques (Immortelle, Toujours Verte, Partie du Siècle, Kasparov–Topalov…)',
      'Studio Engine 2.1 : extension d’échec et Late Move Reductions (recherche plus profonde à temps égal)',
      'Bots affinés : ouverture variée, mat immédiat jamais raté, jamais de mat en 1 offert gratuitement',
      'Journal des versions : page publique et lisible de l’historique de l’app et du moteur',
      'Générateur de puzzles et audit de légalité des positions',
    ],
  },
  {
    version: '0.4.0',
    date: 'génération 0.4',
    highlights: [
      'Studio Engine 2.0 : refonte complète de la recherche (transposition, tueurs, MVV-LVA, aspiration, PV)',
      'FULGURANCE : jeu en ligne sans latence (application optimiste, file asynchrone)',
      'Coach adaptatif réel : il observe vos coups et ajuste force et personnalité',
      'Discussion avec les bots : répliques écrites par personnalité, 100 % local',
      'Pièces SVG vectorielles très lisibles et pictogrammes partout (plus aucun emoji)',
      'Barre d’évaluation, revue de partie et historique navigable',
    ],
  },
  {
    version: '0.3.0',
    date: 'génération 0.3',
    highlights: [
      'L’Arène : bots contre bots, Studio Engine vs Stockfish',
      'Support de moteurs UCI open-source externes (Torch, Lc0, Ethereal…)',
      'Jeu en ligne en peer-to-peer (WebRTC, sans serveur)',
      'Compte local + connexion Google optionnelle',
      'Mentions légales, confidentialité et licences',
      'Analyse multi-lignes et export des parties',
    ],
  },
  {
    version: '0.1 – 0.2',
    date: 'pré-alpha',
    highlights: [
      'Studio Engine v1.0 : architecture modulaire, 7 personnalités',
      'Thèmes clair / sombre / auto, skins d’échiquier (6 collections)',
      'Bots multi-niveaux · Maestro renommé et repensé',
      '160 puzzles générés et validés, 196 au total',
      'Créateur de positions, bibliothèque et premières pages d’analyse',
    ],
  },
  {
    version: 'Origines',
    date: 'avant 0.1',
    highlights: [
      'Webapp d’échecs locale : bots, puzzles, créateur, analyse, Elo, coach',
      'Stockfish 19 optionnel avec repli honnête, compatible file://',
      'Première base de puzzles et premiers profils de bots',
    ],
  },
]

/**
 * Historique du moteur, séparé de l'application : une refonte incrémente la
 * version majeure, une amélioration mesurée la version mineure.
 */
export const ENGINE_CHANGELOG: VersionEntry[] = [
  {
    version: '5.0.0',
    date: 'moteur actuel',
    highlights: [
      'Fusion Studio Engine ↔ Stockfish (étape 2 de docs/engine-fusion.md) : contrat commun src/engine/unified.ts — UnifiedEngine.analyze() renvoie une UnifiedAnalysis avec score du point de vue des blancs, PV en SAN + UCI et variantes racine optionnelles (repli mono-PV)',
      'Adaptateurs fins pour les deux moteurs : les conversions de perspective (camp au trait → blancs) et de mat sont faites une seule fois, à la frontière du contrat',
      'Stockfish : support réel du multi-variantes UCI (setoption name MultiPV jusqu\u2019à 4 lignes) ; le parseur devient un collecteur UCI pur, couvert par des tests sans worker (multi-PV, mats, profondeurs décroissantes)',
      'Tests d\u2019équivalence du contrat sur FEN fixes : mat en 1 blanc (+1) et noir (-1), promotion, position calme (PV légale de bout en bout, rootMoves légaux et uniques)',
      'Suite prévue (étapes 3-5) : évaluateur remplaçable, greffe progressive de signaux Stockfish dans l\u2019évaluation Studio, orchestration finale',
    ],
  },
  {
    version: '4.1.0',
    date: 'génération précédente',
    highlights: [
      'Évaluation taperée : PST de milieu de jeu et de finale interpolées par phase, matériel, paire de fous, tours sur colonnes ouvertes/semi-ouvertes et 7e rangée, pions doublés/isolés/liés/passés, bouclier et colonnes de roi',
      'Mobilité pseudo-légale des deux camps calculée sans génération de coups légaux : le terme de mobilité reste actif dans chaque feuille sans payer le prix de chess.js',
      'PVS interne (fenêtre nulle puis re-recherche), LMP sur les coups calmes tardifs, futilité à profondeur 1, historique indexé par camp, correction de la prise en passant dans le null-move',
      'Détection terminale sans double génération de coups (isCheckmate() générait tous les coups à chaque nœud)',
      'Mop-up renforcé : conversion réelle de K+Q contre K, roi faible poussé au bord, roi fort rapproché, sans répétition',
      'Tests de non-régression : légalité, mat de dernière rangée, prise gratuite, K+Q vs K, quiescence en échec, timeout propre',
    ],
  },
  {
    version: '4.0.0',
    date: 'génération précédente',
    highlights: [
      'PVS racine et gestion du temps affinée (limite souple ×3, limite dure)',
      'Évaluation des pions doublés/isolés et des tours sur colonnes ouvertes',
      'Table de transposition plafonnée avec vieillissement et scores de mat normalisés',
      'Quiescence fail-soft, delta-pruning et parades d’échec bornées',
    ],
  },
  {
    version: '3.0.0',
    date: 'génération précédente',
    highlights: [
      'Refonte complète : TT dédiée, null-move pruning, LMR, delta-pruning',
      'Gestion du temps souple/dure et annulation propre au cœur de la recherche',
      'Quiescence fail-soft avec parades complètes en échec',
    ],
  },
  {
    version: '2.1.0',
    date: 'génération précédente',
    highlights: [
      'Extension d’échec et Late Move Reductions',
      'Recherche plus profonde à temps égal',
    ],
  },
  {
    version: '2.0.0',
    date: 'génération précédente',
    highlights: [
      'Refonte de la recherche : transposition, tueurs, MVV-LVA, aspiration, PV',
      'Meilleure stabilité et moins de coups perdants en finale',
    ],
  },
  {
    version: '1.0.0',
    date: 'origines du moteur',
    highlights: [
      'Architecture modulaire evaluation / search / time',
      'Sept personnalités de bots',
      'Recherche alpha-bêta de base avec quiescence',
    ],
  },
]
