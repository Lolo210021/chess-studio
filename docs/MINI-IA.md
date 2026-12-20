# Mini-IA de conversation — ce qu'elle est, ce qu'elle n'est pas

La conversation des bots de la partie (`/jouer`) s'appuie sur `src/lib/miniChat.ts`.
C'est une **IA statistique minuscule**, pas un grand modèle de langage : aucun modèle
pré-entraîné, aucun tokenizer neuronal, aucune génération libre. Tout le « savoir »
tient dans le fichier source et le calcul se fait en mémoire, en français.

## Fonctionnement

1. **Classifieur d'intentions bayésien naïf** (`classifyIntent`)
   - Normalisation du texte : minuscules, ligatures `œ`/`æ`, accents retirés (NFD),
     ponctuation remplacée par des espaces.
   - Traits : sac de mots (unigrammes hors mots vides) **et bigrammes** de mots bruts
     (`tu_es`, `c_est`), ce qui garde un peu d'ordre des mots.
   - 10 intentions : `salutation`, `remerciement`, `compliment`, `provocation`,
     `aide`, `revanche`, `partie`, `smalltalk`, `insulte`, `aurevoir`.
   - Apprentissage **au premier appel** (paresseux, mis en cache en mémoire) sur
     **277 phrases françaises embarquées** dans le fichier, sans corpus externe.
     Lissage de Laplace (α = 1), prior proportionnel au nombre d'exemples par intention ;
     confiance = probabilité normalisée de la meilleure intention.
   - Seuil `MINI_CHAT_MIN_CONFIDENCE = 0.3` : en dessous (ou hors vocabulaire, ou message
     vide, ou > 400 caractères), `miniChatReply` renvoie `''`.

2. **Générateur à phrases** (`miniChatReply`)
   - Pour chaque intention × personnalité (les 10 personnalités de bots existantes) :
     ~200 répliques pré-écrites au total, plus 50 variantes d'évaluation et des clauses
     de contexte (dernier coup SAN, classification du coup, évaluation en cp / mat,
     ouverture, historique court, résultat de partie).
   - Sélection pseudo-aléatoire **déterministe** : graine FNV-1a dérivée du texte
     normalisé, de l'intention, du contexte et de `ctx.seed`. Même entrée + même contexte
     ⇒ même réponse, ce qui rend les tests reproductibles.
   - Sortie bornée à **200 caractères** (`MINI_CHAT_MAX_LENGTH`).

3. **Repli** : `botReplyTo` (`src/lib/botChat.ts`) appelle d'abord `miniChatReply`, puis
   retombe sur les répliques historiques par mots-clés si la mini-IA ne produit rien.
   `Play.tsx` ajoute un dernier repli (`botLine('greeting', …)`) si la réponse est vide.

## Limites assumées

- **Compréhension superficielle** : au-delà des mots-clés appris, le classifieur se trompe.
  Une phrase hors sujet, ironique ou ambiguë tombe souvent sous le seuil de confiance et
  laisse la place aux répliques par mots-clés.
- **Pas de mémoire** : seul le `MiniChatContext` fourni par l'appelant est pris en compte ;
  aucune conversation précédente n'est conservée.
- **Aucune analyse de position** : le module ne calcule rien. Il reformule l'évaluation,
  la classification ou l'ouverture que `Play.tsx` lui transmet.
- **Phrases pré-écrites** : phrases courtes, ton lié à la personnalité ; ce n'est pas une
  analyse fiable de la partie ni un conseil d'entraîneur (le coach a son propre module).
- **Corpus minuscule** (277 exemples, 10 intentions) : suffisant pour la conversation de
  partie, pas pour un usage général.

## Garantie 100 % locale

`src/lib/miniChat.ts` n'utilise **aucune** API réseau ni stockage : pas de `fetch`,
`XMLHttpRequest`, `WebSocket`, `EventSource`, `Worker`, pas de `WebAssembly`, pas de
`localStorage`/`sessionStorage`, pas de script externe. Ses seuls imports sont des
**imports de types** (`Personality`, `MoveClassification`), effacés à la compilation :
aucune dépendance n'est ajoutée (`package.json` inchangé). Aucun contenu n'est envoyé
hors du navigateur ; tout le traitement est synchrone et en mémoire.

Le test `src/lib/__tests__/miniChat.test.ts` vérifie notamment qu'aucun appel `fetch` ni
`WebSocket` n'est émis et que les réponses restent bornées et déterministes.

## Poids et chargement

Mesures `npm run build` (vite 5.4.21, version 0.8.1, 18/12/2026) :

| Chunk | Taille | gzip | Contient `miniChat` |
|---|---|---|---|
| `Play` (lazy, route `/jouer`) | 139,75 kB | 45,80 kB | oui |
| `index` (coque, chargé à l'accueil) | 264,09 kB | 87,25 kB | non |
| `Home` (lazy, accueil) | 16,33 kB | 5,59 kB | non |

- Le code de `miniChat.ts` (48 206 octets source, 1 244 lignes — dont l'essentiel en
  tableaux de phrases) est entièrement dans le chunk `Play` ; aucune occurrence de ses
  marqueurs (`aurevoir`, `salutation`…) n'apparaît dans `index` ni dans `Home`
  (vérifié par recherche dans les chunks du build 0.8.1).
- **L'accueil ne charge donc rien de la mini-IA** : elle n'est téléchargée qu'à la
  première visite de `/jouer`, comme le reste de la page. Le chunk `Play` de 0.8.1
  inclut aussi les évolutions de l'interface et du coach ; la mesure d'intégration
  initiale de `miniChat` (± 10,3 kB gzip ajoutés) reste l'ordre de grandeur de son coût.
- Si besoin de réduire, le levier est le banc `REPLIES` (≈ 14 kB de source) ou une
  compression des exemples, pas l'algorithme.

## Compatibilité navigateur

- API utilisées : `Map`, `Set`, `String.prototype.normalize('NFD')`, expressions
  régulières sans lookbehind ni propriété Unicode, `Math.exp/log`, `Date.now`.
  Aucune API récente (`replaceAll`, `structuredClone`, `Object.hasOwn`, `WebAssembly`,
  top-level `await`).
- C'est le même socle ES2015+ que le reste de l'application : mêmes navigateurs cibles,
  y compris Safari iOS (PWA). Aucun Worker dédié : le calcul (quelques dizaines de
  microsecondes) est synchrone sur le fil principal.
- 27 tests unitaires dans `src/lib/__tests__/miniChat.test.ts` (classifieur, seuil de
  confiance, déterminisme, bornes de longueur, absence de réseau).

## API

```ts
import { miniChatReply, classifyIntent, type MiniChatContext } from './lib/miniChat'

miniChatReply('bien joué, tu es fort', { personality: 'agressif', lastSan: 'Nf3' })
classifyIntent('revanche ?') // { intent: 'revanche', confidence: … }
```

`miniChatReply` renvoie une chaîne française (≤ 200 caractères) ou `''` s'il ne sait pas
répondre ; l'appelant choisit le repli. `classifyIntent` sert aux tests et diagnostics.

## Modèle de synthèse local (optionnel, 0.8.1)

Depuis `src/lib/localLLM.ts`, `/jouer` peut charger un **modèle de synthèse** local
optionnel, mais **il n'alimente plus le chat de partie** : en 0.8.1, la mini-IA décrite
ci-dessus répond toujours dans la conversation des bots. Le modèle n'est utilisé que pour
le **résumé de fin de partie** et l'**explication du dernier coup**, et seulement
lorsqu'ils sont activés ; en son absence, en cas d'échec ou de réponse vide, la mini-IA
prend le relais.

Le moteur principal est **WebLLM** (WebGPU + `shader-f16`, Web Worker
`src/workers/webllm.worker.ts`) avec un catalogue de six modèles : Qwen2.5 1.5B Instruct
WebLLM (défaut du catalogue, ~880 Mo de poids + ~6,2 Mo de wasm) recommandé, Gemma 3 1B Instruct WebLLM, SmolLM2 360M
Instruct WebLLM, et les modèles Transformers.js de repli (Qwen2.5 0.5B, SmolLM2 360M,
Qwen2.5 1.5B). Sans WebGPU, le client charge automatiquement le modèle Transformers
correspondant. Les poids ne sont pas embarqués dans l'application : ils sont téléchargés
au premier chargement puis mis en cache par le navigateur.

L'activation se fait dans **Paramètres → Expérimentale** ; benchmarks, choix
français/multilingue, mesures et limites (dont CroissantLLM non intégré) sont dans
`docs/LLM-LOCAL.md`. Le coach et le mode Duo n'utilisent pas ce modèle.
