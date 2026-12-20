# IA avancée locale — WebLLM (WebGPU) avec repli Transformers.js

En 0.8.1, le **modèle de synthèse local** est optionnel et n'alimente plus la
conversation des bots : celle-ci reste assurée par la mini-IA statistique
(`src/lib/miniChat.ts`, voir [`MINI-IA.md`](MINI-IA.md)). Le modèle local est un
vrai modèle de langage exécuté **dans le navigateur**, sans API distante, utilisé
uniquement pour le **résumé de fin de partie** et l'**explication du dernier
coup** lorsqu'ils sont activés :

1. **WebLLM** (`@mlc-ai/web-llm@0.2.89`, WebGPU) est le moteur **principal** :
   il exécute des modèles MLC précompilés plus forts que les petits ONNX
   (Qwen2.5 1.5B, Gemma 3 1B, SmolLM2 360M). Le modèle tourne dans le Worker
   `src/workers/webllm.worker.ts` (routeur `WebWorkerMLCEngineHandler`) ; le
   client `src/lib/localLLM.ts` crée `CreateWebWorkerMLCEngine` via un import
   dynamique de WebLLM (le chunk n'est chargé qu'au premier `load()` WebLLM).
2. **Transformers.js** (`@huggingface/transformers@4.3.2` + onnxruntime-web)
   reste le **repli** pour les machines sans WebGPU (ou sans `shader-f16`) et
   fournit les modèles ONNX historiques (Qwen2.5 0.5B / 1.5B, SmolLM2 360M),
   exécutés par `src/workers/localLLM.worker.ts` (protocole inchangé).
3. La **mini-IA statistique** (`src/lib/miniChat.ts`, voir
   [`MINI-IA.md`](MINI-IA.md)) reste le **dernier recours** automatique du
   résumé et de l'explication lorsque le modèle échoue, n'est pas chargé ou
   renvoie une réponse vide ; elle répond toujours dans le chat de partie.

L'activation vit dans **Paramètres → Expérimentale** ; rien n'est téléchargé
sans action explicite de l'utilisateur. Le coach et le mode Duo ne l'utilisent
pas.

| Rôle | Fichier |
|---|---|
| Catalogue engine-aware, client singleton, repli, API stable | `src/lib/localLLM.ts` |
| Worker Transformers.js (validation, ONNX, tokenisation, génération, annulation) | `src/workers/localLLM.worker.ts` |
| Worker WebLLM (`WebWorkerMLCEngineHandler`) | `src/workers/webllm.worker.ts` |
| Binaires WASM onnxruntime-web servis localement | `public/ort/` (copie de `onnxruntime-web@1.31.0-dev.20260914-8d85527a0`) |
| Configuration build | `vite.config.ts` (`worker.format = 'es'`, suppression du WASM dupliqué) |
| Script de copie des assets ORT | `package.json` → `npm run assets:ort` |
| Tests | `src/lib/__tests__/localLLM.test.ts` (mockés, aucun poids téléchargé) |
| En-têtes CSP (`connect-src` Hugging Face + libs MLC) | `public/_headers` |

---

## Catalogue `LOCAL_LLM_MODELS`

Six modèles sélectionnables, avec un champ `engine` explicite (`'webllm'` ou
`'transformers'`). Les tailles WebLLM sont la **somme des fichiers des dépôts
`mlc-ai/*-MLC`** à la révision figée (poids `params_shard_*.bin` + tokenizer,
relevés via l'API Hugging Face) ; la VRAM est celle de `prebuiltAppConfig`
(`@mlc-ai/web-llm@0.2.89`). Les tailles Transformers.js sont les fichiers
réels des révisions figées : `onnx/model_q4f16.onnx` (WebGPU) et
`onnx/model_quantized.onnx` (WASM q8).

| `id` | Libellé | Moteur | Dépôt Hugging Face (révision figée) | Quantification / dtypes | Poids | VRAM | Prérequis | Repli si WebGPU absent | Qualité | RAM / disque |
|---|---|---|---|---|---|---|---|---|---|---|
| `qwen2.5-1.5b-webllm` **(défaut)** | Qwen2.5 1.5B Instruct — WebLLM (recommandé) | `webllm` | `mlc-ai/Qwen2.5-1.5B-Instruct-q4f16_1-MLC` (`9bd564b064631febf14deadcac492efb761d60c3`) | q4f16_1 | 880 289 238 B (880,3 Mo) | 1 629,75 Mo | WebGPU + `shader-f16` | `qwen2.5-0.5b-tf` | qualité | 2 Go / 1 Go |
| `gemma3-1b-webllm` | Gemma 3 1B Instruct — WebLLM | `webllm` | `mlc-ai/gemma3-1b-it-q4f16_1-MLC` (`0f6103ed635931ff91a95db543365f0a77cbfb7d`) | q4f16_1 | 602 051 899 B (602,1 Mo) | 711,07 Mo | WebGPU + `shader-f16` | `qwen2.5-0.5b-tf` | équilibré | 1,5 Go / 700 Mo |
| `smollm2-360m-webllm` | SmolLM2 360M Instruct — WebLLM (ultra-léger) | `webllm` | `mlc-ai/SmolLM2-360M-Instruct-q4f16_1-MLC` (`3a622fd89e0216e8bb10c410c007c786baa8a033`) | q4f16_1 | 207 242 960 B (207,2 Mo) | 376,06 Mo | WebGPU + `shader-f16` (déclaré) | `smollm2-360m-tf` | ultra-léger | 1 Go / 300 Mo |
| `qwen2.5-0.5b-tf` | Qwen2.5 0.5B Instruct (Transformers.js, repli) | `transformers` | `onnx-community/Qwen2.5-0.5B-Instruct` (`22942cb7d7ba4cc81bb4673549ca4d4614469b5e`) | q4f16 / q8 | 483 003 582 B / 512 096 557 B | — | Worker + WebAssembly (WebGPU conseillé, repli WASM) | — (mini-IA après échec) | équilibré | 2 Go / 700 Mo |
| `smollm2-360m-tf` | SmolLM2 360M Instruct (Transformers.js, ultra-léger) | `transformers` | `onnx-community/SmolLM2-360M-Instruct-ONNX` (`fe7c7db4c8921c9e3fa1c65cfd296fb3b1b1a8f9`) | q4f16 / q8 | 272 353 302 B / 363 115 149 B | — | Worker + WebAssembly (WebGPU conseillé, repli WASM) | — | ultra-léger | 1,5 Go / 600 Mo |
| `qwen2.5-1.5b-tf` | Qwen2.5 1.5B Instruct (Transformers.js) | `transformers` | `onnx-community/Qwen2.5-1.5B-Instruct` (`d54957e3af1be04546436e874a60fe386041b244`) | q4f16 / q8 | 1 221 878 940 B / 1 578 954 293 B | — | Worker + WebAssembly (WebGPU conseillé, repli WASM) | — | qualité | 4 Go / 1,9 Go |

Chaque entrée de `LOCAL_LLM_MODELS` expose :

- communs : `id`, `label` (français), `repo`, `revision` (SHA de commit),
  `bytes` (`{ webgpu, wasm }` ; `wasm: null` pour WebLLM), `description`,
  `quality` (`'light' | 'balanced' | 'quality'`), `recommendedRamMb`,
  `recommendedDiskMb` ;
- WebLLM : `engine: 'webllm'`, `webllmModelId` (identifiant
  `prebuiltAppConfig`), `quantization: 'q4f16_1'`, `vramMb`,
  `requiredFeatures: ['webgpu', 'shader-f16']`, `fallback` (id du modèle
  Transformers chargé sans WebGPU) ;
- Transformers.js : `engine: 'transformers'`, `dtypes` (`{ webgpu, wasm }`),
  `bytes` numériques, `fallback: null`.

Objets, tableaux et `bytes` sont gelés (`Object.freeze`). Le catalogue est
ordonné WebLLM d'abord, puis Transformers.js.

- **Défaut** : `LOCAL_LLM_DEFAULT_MODEL_ID = 'qwen2.5-1.5b-webllm'`. Sans
  WebGPU (ou sans `shader-f16`), le client charge automatiquement
  `qwen2.5-0.5b-tf` (`LOCAL_LLM_TRANSFORMERS_DEFAULT_MODEL_ID`). Un appel
  `load()` sans argument ou avec un identifiant WebLLM ne lève donc jamais
  « WebGPU absent » : il résout le modèle exécutable (`state.engine`,
  `state.effectiveModelId`).
- **Gemma 3 1B** : modèle multilingue de Google (35+ langues prises en charge,
  140+ en prétraitement) ; 602 Mo téléchargés pour 711 Mo de VRAM, plus léger
  que Qwen 1.5B.
- **SmolLM2 360M** : ultra-léger (207 Mo, 376 Mo de VRAM) ; anglais d'abord,
  français limité — compromis taille/vitesse, pas gain de qualité.
- **Qwen2.5 0.5B / 1.5B Transformers.js** : mêmes dépôts ONNX qu'en 0.8.0,
  utiles sans WebGPU. À taille égale, le moteur WebLLM (q4f16_1) est plus
  rapide et mieux quantifié que le chemin ONNX.

### Identifiants historiques (0.8.0 avant WebLLM)

`qwen2.5-0.5b`, `smollm2-360m` et `qwen2.5-1.5b` restent acceptés par
`getLocalLLMModel()` / `localLLM.load()` et pointent vers les modèles
Transformers correspondants (`…-tf`). Ils ne figurent plus dans le catalogue :
une sélection persistée avec l'un d'eux est résolue par l'interface
(`resolveLocalModelId`, `src/components/chat/localModels.ts`) vers le modèle
Transformers correspondant (`qwen2.5-0.5b-tf`, `smollm2-360m-tf`,
`qwen2.5-1.5b-tf`). `LOCAL_LLM_MODEL`,
`LOCAL_LLM_REVISION` et `LOCAL_LLM_MODEL_BYTES` décrivent le défaut WebLLM ;
`LOCAL_LLM_DTYPES` et `LOCAL_LLM_WASM_MODEL_BYTES` décrivent le repli
Transformers par défaut (`qwen2.5-0.5b-tf`).

### CroissantLLM : non intégré

Le modèle français CroissantLLM (1,3 B, bilingue français/anglais, paper
arXiv:2402.00786) **n'est pas dans les 173 modèles précompilés** de
`prebuiltAppConfig` (`@mlc-ai/web-llm@0.2.89` : aucun identifiant
`croissant`/`french`). Il n'est **pas ajouté** : l'ajouter exigerait une
conversion MLC (poids + `model_lib` wasm) vérifiée et un `appConfig` dédié, ce
qui dépasse le périmètre de cette version. Les choix français/multilingues
restent donc Qwen2.5 1.5B (29+ langues, dont le français) et Gemma 3 1B
(35+ langues).

---

## Benchmarks et choix français/multilingue

Les scores ci-dessous sont **déclarés par les éditeurs** (blogs, rapports
techniques, fiches modèles) ; ils ne sont pas remesurés dans l'application et
ne remplacent pas un test de conversation en français. Ils servent à comparer
les ordres de grandeur entre modèles candidats.

| Modèle | Benchmarks déclarés | Langues | Source |
|---|---|---|---|
| **Qwen2.5 1.5B Instruct** (WebLLM) | MMLU-Pro **32,4** ; MMLU-redux **50,7** ; GSM8K **73,2** ; MATH **55,2** ; IFEval strict-prompt **42,5** ; HumanEval **61,6** | 29+ langues dont le français | Blog Qwen2.5 (19/09/2024), tableau « Qwen2.5-0.5B/1.5B-Instruct » |
| **Gemma 3 1B IT** (WebLLM) | Global MMLU-Lite **34,2** ; MMLU-Pro **14,7** ; GPQA Diamond **19,2** ; MATH **48,0** ; FACTS Grounding **36,4** | 35+ langues prêtes à l'emploi, 140+ en prétraitement | Rapport technique Gemma 3 (arXiv:2503.19786), tableau 6 ; blog Google Gemma 3 |
| **SmolLM2 360M Instruct** (WebLLM) | MMLU (cloze) **32,8** ; IFEval **41,0** ; HellaSwag **52,1** | Anglais d'abord (fiche modèle sans revendication française) | Fiche modèle `HuggingFaceTB/SmolLM2-360M-Instruct` |
| **Qwen2.5 0.5B Instruct** (Transformers.js, repli) | MMLU-Pro **15,0** ; MMLU-redux **24,1** ; GSM8K **49,6** ; IFEval strict-prompt **27,9** ; HumanEval **35,4** | 29+ langues dont le français | Blog Qwen2.5, même tableau |
| **CroissantLLM 1,3 B** (non intégré) | Bilingue FR/EN, introduit FrenchBench | Français/anglais | arXiv:2402.00786 ; absent de `prebuiltAppConfig` |

Lecture retenue pour le projet :

- **Qwen2.5 1.5B Instruct** est le défaut WebLLM : c'est le candidat du
  catalogue avec les meilleurs scores généraux déclarés (MMLU-Pro 32,4,
  MMLU-redux 50,7, GSM8K 73,2, IFEval 42,5) et un bon support multilingue
  (29+ langues, français inclus). Face à Qwen2.5 0.5B (MMLU-redux 24,1,
  IFEval 27,9), il double quasiment le suivi d'instructions.
- **Gemma 3 1B IT** est une alternative plus légère (711 Mo de VRAM contre
  1,63 Go), avec un support multilingue plus large annoncé (35+ langues
  prêtes à l'emploi) ; ses scores déclarés sont plus modestes sur les
  raisonnements (MMLU-Pro 14,7) et le benchmark Global MMLU-Lite (34,2).
- **SmolLM2 360M** garde un intérêt pour les machines très modestes (207 Mo,
  376 Mo de VRAM), mais son IFEval déclaré (41,0) et son MMLU (32,8) ne
  compensent pas un français faible, constaté en essai réel (section
  « Mesures »).
- **CroissantLLM** serait le choix le plus français sur le papier, mais aucune
  conversion MLC précompilée n'est disponible dans la version de WebLLM
  installée : ne pas l'ajouter sans poids MLC et `model_lib` vérifiés.

---

## Prérequis

- **Navigateur** : `Worker` et `WebAssembly` (sinon `load()` rejette
  `unsupported`).
- **WebLLM** : `navigator.gpu`, un adaptateur WebGPU et l'extension
  `shader-f16`. `detectLocalLLMWebGPU()` interroge `requestAdapter()` et
  `features.has('shader-f16')` avant tout téléchargement WebLLM. Sans WebGPU
  ou sans `shader-f16`, le modèle WebLLM n'est pas tenté : le modèle
  Transformers de `fallback` est chargé (téléchargement ONNX distinct). Si
  WebGPU est annoncé puis échoue au chargement WebLLM (adaptateur perdu, noyau
  manquant), un **unique** repli Transformers est tenté.
- **Transformers.js** : WebGPU + `shader-f16` pour `q4f16`, sinon bascule
  automatique du worker sur **WASM q8** (`onnx/model_quantized.onnx`).
- **Réseau** : le premier chargement de chaque modèle télécharge ses fichiers
  depuis `huggingface.co` (WebLLM : poids `mlc-ai/*-MLC` + `mlc-chat-config`,
  tokenizer, et wasm `model_lib` depuis `raw.githubusercontent.com`, figé sur la
  révision `b8abdcc3…` de `mlc-ai/binary-mlc-llm-libs` ; ONNX : poids, config,
  tokenizer). Hors ligne au premier chargement ⇒ erreur
  `network`. Les téléchargements suivants sont servis par le cache navigateur.
- **Stockage** : espace disque suffisant (voir `recommendedDiskMb`) ; WebLLM et
  Transformers.js ont des caches distincts par modèle. Le cache est lié à
  l'origine et au profil du navigateur, évincable sous pression disque ; le
  module n'appelle pas `navigator.storage.persist()`.
- **Mémoire** : voir `recommendedRamMb` (2 Go pour Qwen2.5 1.5B WebLLM,
  1,5 Go pour Gemma 3 1B, 1 Go pour SmolLM2 360M WebLLM ; 4 Go pour Qwen2.5
  1.5B Transformers.js) et `vramMb` pour WebLLM (1,63 Go, 711 Mo, 376 Mo).
- **Déploiement** : `public/_headers` autorise `https://huggingface.co`,
  `https://*.huggingface.co`, `https://*.hf.co` et
  `https://raw.githubusercontent.com` dans `connect-src` ; `script-src`
  contient `'wasm-unsafe-eval'` et `worker-src` `'self' blob:`. `/ort/*.wasm`
  et `/ort/*.mjs` sont servis localement avec les bons types MIME. Aucun
  en-tête COOP/COEP (`crossOriginIsolated`) n'est requis.

---

## API stable (`src/lib/localLLM.ts`)

```ts
import {
  localLLM,
  LOCAL_LLM_MODELS,
  LOCAL_LLM_DEFAULT_MODEL_ID,
  getLocalLLMModel,
  detectLocalLLMWebGPU,
  resolveLocalLLMModel,
  LocalLLMError,
} from './lib/localLLM'

const off = localLLM.onStatus((state) => {
  // state = { status, modelId, selectedModel, progress, file, device,
  //           engine, effectiveModelId, error } (gelé)
})

// Le premier chargement reste explicite (aucun téléchargement au montage).
try {
  await localLLM.load()                    // Qwen2.5 1.5B WebLLM (ou repli Transformers)
  await localLLM.load('gemma3-1b-webllm')  // change de modèle : ancien worker libéré

  const gpu = await detectLocalLLMWebGPU()
  const effective = resolveLocalLLMModel(localLLM.selectedModel, gpu)

  const reply = await localLLM.generate(
    [
      { role: 'system', content: 'Tu résumes une partie d’échecs en français, brièvement.' },
      { role: 'user', content: 'Résume cette partie : 1. e4 e5 2. Nf3 Nc6.' },
    ],
    {
      maxNewTokens: 96,        // 1..512, défaut 128
      temperature: 0.8,        // 0..2, défaut 0.7 (0 = argmax)
      topP: 0.9,               // 0.05..1, défaut 0.9
      repetitionPenalty: 1.1,  // 1..2, défaut 1.1
      signal: controller.signal,
      onToken: (fragment) => { /* streaming */ },
    },
  )
} catch (error) {
  if (error instanceof LocalLLMError) console.warn(error.code, error.message)
} finally {
  off()
}
```

| Membre | Contrat |
|---|---|
| `LOCAL_LLM_MODELS` | Catalogue gelé des `LocalLLMModel` (WebLLM puis Transformers.js). |
| `LOCAL_LLM_DEFAULT_MODEL_ID` | `'qwen2.5-1.5b-webllm'` (défaut si WebGPU + `shader-f16`). |
| `LOCAL_LLM_TRANSFORMERS_DEFAULT_MODEL_ID` | `'qwen2.5-0.5b-tf'` (défaut sans WebGPU). |
| `getLocalLLMModel(id?)` | Fiche du modèle (`id` absent ⇒ défaut ; identifiants historiques acceptés) ; lève `LocalLLMError('invalid-input')` pour un `id` inconnu. |
| `isLocalLLMModelId(value)` | Garde de type (`value is LocalLLMModelId`), identifiants historiques inclus. |
| `isWebLLMModel(m)` / `isTransformersModel(m)` | Gardes de type sur `engine`. |
| `detectLocalLLMWebGPU()` | `Promise<{ webgpu, shaderF16 }>` ; ne lève jamais (absence, refus d'adaptateur, erreur ⇒ `{ webgpu: false, shaderF16: false }`). |
| `resolveLocalLLMModel(id?, capability?)` | Modèle réellement exécutable : WebLLM si `webgpu && shaderF16`, sinon son `fallback` ; sans `capability`, suppose WebGPU absent. |
| `localLLM.load(modelId?)` | `Promise<void>`. Sans argument : charge le modèle sélectionné (ou retente le dernier en cas d'erreur). Modèle WebLLM sans WebGPU/`shader-f16` ⇒ charge le `fallback` Transformers (même promesse, `state.engine`/`state.effectiveModelId` mis à jour). Même modèle déjà prêt ⇒ résout sans nouveau worker ; même modèle en cours ⇒ même promesse. **Changement de modèle** : l'ancien worker est terminé (mémoire libérée), chargement/génération en cours rejetés avec `code: 'disposed'`, puis un worker neuf charge le nouveau modèle. `id` inconnu ⇒ rejet `invalid-input` sans toucher à l'état. |
| `localLLM.generate(messages, options?)` | `Promise<string>` ; une seule génération à la fois (`busy`). `messages` : rôles `system`/`user`/`assistant`, contenus non vides. `signal` annule (`code: 'aborted'`), `onToken` reçoit les fragments. |
| `localLLM.status` | `'idle' \| 'loading' \| 'ready' \| 'error' \| 'unsupported'` |
| `localLLM.state` | Objet gelé `LocalLLMState` : `status`, `modelId`, `selectedModel`, `progress` (0..1 ou `null`), `file` (fichier ou étape lisible WebLLM), `device` (`'webgpu' \| 'wasm' \| null`), `engine` (`'webllm' \| 'transformers' \| null`), `effectiveModelId` (modèle réellement chargé, différent de `selectedModel` si repli), `error` (message français ou `null`). |
| `localLLM.selectedModel` | Raccourci `LocalLLMModelId` du modèle sélectionné. |
| `localLLM.onStatus(listener)` | Notifie à chaque changement d'état (pas d'appel immédiat à l'inscription) ; renvoie la fonction de désabonnement. |
| `localLLM.dispose()` | Rejette chargement/génération en cours (`code: 'disposed'`), interrompt WebLLM puis termine le worker (mémoire libérée), revient à `idle` en conservant le modèle sélectionné. Les auditeurs restent abonnés ; les caches navigateur sont conservés. |
| `localLLM.isSupported()` | `true` si `Worker` et `WebAssembly` existent. |
| `LocalLLMError.code` | `unsupported`, `not-ready`, `busy`, `invalid-input`, `aborted`, `disposed`, `worker`, `network`, `quota`, `model-unavailable`, `backend`, `load-failed`, `generation-failed`. `name === 'AbortError'` pour `aborted`/`disposed`. |
| `LocalLLMClient` | Classe exportée (instance neuve par test) ; `localLLM` est l'instance singleton. |

### Constantes historiques (compatibilité)

| Constante | Valeur / signification |
|---|---|
| `LOCAL_LLM_MODEL` | `'mlc-ai/Qwen2.5-1.5B-Instruct-q4f16_1-MLC'` (dépôt du défaut WebLLM) |
| `LOCAL_LLM_REVISION` | `'9bd564b064631febf14deadcac492efb761d60c3'` |
| `LOCAL_LLM_MODEL_BYTES` | `880_289_238` |
| `LOCAL_LLM_DTYPES` | `{ webgpu: 'q4f16', wasm: 'q8' }` (dtypes du repli Transformers `qwen2.5-0.5b-tf`) |
| `LOCAL_LLM_WASM_MODEL_BYTES` | `512_096_557` (poids WASM du repli `qwen2.5-0.5b-tf`) |
| `LOCAL_LLM_WASM_ASSETS` | `{ wasm: 'ort-wasm-simd-threaded.asyncify.wasm', mjs: 'ort-wasm-simd-threaded.asyncify.mjs' }` |
| `LOCAL_LLM_CACHE_NAME` | `'transformers-cache'` (le cache WebLLM est géré par WebLLM) |

Champs du catalogue WebLLM supplémentaires : `webllmModelId`, `quantization`,
`vramMb`, `requiredFeatures`, `fallback`.

---

## Exécution WebLLM (WebGPU)

- **Séparation du fil UI** : `src/lib/localLLM.ts` n'a **aucun import
  statique** (vérifié par les tests). WebLLM est chargé par
  `import('@mlc-ai/web-llm')` au premier `load()` WebLLM ; le worker
  `src/workers/webllm.worker.ts` est un chunk séparé créé par
  `new Worker(new URL('../workers/webllm.worker.ts', import.meta.url), { type: 'module' })`.
- **Worker** : il instancie `new WebWorkerMLCEngineHandler()` et lui transmet
  chaque `message` ; le handler crée en interne `MLCEngine` et relaie
  `initProgressCallback`.
- **Client** : `CreateWebWorkerMLCEngine(worker, model.webllmModelId, {
  appConfig, initProgressCallback })`. `appConfig` est dérivé de
  `prebuiltAppConfig` avec l'URL du modèle remplacée par
  `https://huggingface.co/<repo>/resolve/<revision>/` et le `model_lib` wasm
  réécrit vers la révision figée du dépôt `mlc-ai/binary-mlc-llm-libs`
  (`b8abdcc3cf23f1ad9ad72c865377d246961ffdc4`, branche `main` du 18/12/2026) :
  les poids **et** le noyau WASM sont figés (Qwen2.5 1.5B 6 225 379 B,
  Gemma 3 1B 6 584 805 B, SmolLM2 360M 6 612 452 B, ~6,2–6,6 Mo par modèle,
  vérifiés par HTTP HEAD à cette révision). Total premier téléchargement :
  **886,5 Mo** pour Qwen2.5 1.5B (880,3 + 6,2), **608,6 Mo** pour Gemma 3 1B,
  **213,9 Mo** pour SmolLM2 360M. Le paquet `@mlc-ai/web-llm` reste
  épinglé par `package-lock.json` (0.2.89).
- **Progression** : `initProgressCallback` fournit `progress` (0..1) et un
  texte d'étape (`Loading model from cache[3/29]…`) ; mappés sur
  `state.progress` (borné, monotone) et `state.file` (texte d'étape).
- **Génération** : `engine.chat.completions.create({ messages, stream: true,
  max_tokens, temperature, top_p, repetition_penalty })`. `temperature: 0`
  (génération déterministe, `doSample: false`) est accepté et correspond à un
  argmax. Les fragments `choices[0].delta.content` alimentent `onToken` ; le
  texte final est la concaténation. `noRepeatNgramSize` (option
  Transformers.js) n'a pas d'équivalent dans l'API OpenAI de WebLLM : il est
  ignoré par ce moteur.
- **Annulation** : `signal` appelle `engine.interruptGenerate()` et rejette
  immédiatement `aborted` ; un résultat tardif est ignoré.
- **Nettoyage** : `dispose()` ou changement de modèle interrompt la génération,
  puis termine le worker (libère la VRAM/GPU et la mémoire).

## Exécution Transformers.js (repli)

- Worker `src/workers/localLLM.worker.ts`, protocole `LocalLLMWorkerRequest` /
  `LocalLLMWorkerEvent` inchangé : validation du dépôt, de la révision (SHA
  complet) et des dtypes avant tout téléchargement ; `pipeline('text-generation')`
  avec `revision` figée ; `TextStreamer` + `InterruptableStoppingCriteria`.
- Le worker choisit WebGPU (`q4f16`) si l'adaptateur expose `shader-f16`, sinon
  WASM (`q8`) ; si WebGPU échoue en cours de chargement, second essai WASM.
- La progression agrégée ne compte que les fichiers de poids (`.onnx`,
  `.onnx_data`), bornée 0..1 et throttlée.
- `normalizeChatMessages()` (fusion des rôles consécutifs, retrait des
  `assistant` avant le premier `user`) est appliquée avant génération.

---

## Comportement si le modèle ne peut pas être chargé

- **Navigateur sans Worker/WebAssembly** : `load()` rejette `unsupported`,
  état `unsupported` (l'interface garde la mini-IA).
- **Identifiant inconnu** : `invalid-input` sans créer de worker ni modifier
  l'état.
- **WebGPU absent ou `shader-f16` absent** : pas d'erreur ; le modèle
  Transformers `fallback` est chargé (ou `qwen2.5-0.5b-tf` pour le défaut) et
  `state.effectiveModelId` l'indique. Sur cette machine, WebLLM n'est jamais
  téléchargé.
- **WebGPU présent mais chargement WebLLM en échec backend** : un seul essai
  de repli sur le modèle Transformers `fallback` (même promesse). Les autres
  échecs WebLLM (réseau, quota, modèle indisponible) remontent tels quels.
- **Échec réseau / hors-ligne au premier chargement** : `network` ; **404** :
  `model-unavailable` ; **quota** : `quota` ; **WebGPU/WebAssembly en échec** :
  `backend` ; autre : `load-failed`. « Réessayer » relance un `load()` propre.
- **Erreur de génération** : `generation-error` / `generation-failed` ; l'état
  reste `ready` et le worker réutilisable.
- Pendant le chargement, le fil UI reste réactif (plateau, horloge et moteur
  ne dépendent pas du worker LLM).

---

## Mesures et limites assumées

### Poids et VRAM (vérifiés)

- WebLLM, révisions figées (API Hugging Face, total du dépôt) :
  Qwen2.5 1.5B **880 289 238 B**, Gemma 3 1B **602 051 899 B**, SmolLM2 360M
  **207 242 960 B**. VRAM déclarée par `prebuiltAppConfig` : **1 629,75 Mo**,
  **711,07 Mo**, **376,06 Mo**.
- Transformers.js : Qwen2.5 0.5B `model_q4f16.onnx` 483 003 582 B /
  `model_quantized.onnx` 512 096 557 B ; SmolLM2 360M 272 353 302 B /
  363 115 149 B ; Qwen2.5 1.5B 1 221 878 940 B / 1 578 954 293 B.
- Build de production (`npm run build`, vite 5.4.21) : le chunk d'entrée
  reste `index` (~260 kB / ~86 kB gzip) ; WebLLM est isolé dans deux chunks
  chargés **uniquement** par un `load()` WebLLM : le chunk dynamique
  `lib-*.js` (~6,16 MB minifié, ~2,19 MB gzip) et le worker
  `webllm.worker-*.js` (~6,14 MB minifié, ~2,18 MB gzip, soit ~12,3 MB bruts /
  ~4,4 MB gzip à télécharger au premier chargement WebLLM).
  `transformers.web-*.js` reste ~599 kB. Ce coût de déploiement est le prix de
  WebLLM (paquet monolithique `@mlc-ai/web-llm`) ; il n'est pas payé au
  démarrage de l'application ni sur une machine sans WebGPU (le worker WebLLM
  n'est pas créé).

### Essais réels effectués en 0.8.0 (18/12/2026, Chrome headless 158, Apple Metal)

Mesures du moteur de l'époque, avant la restriction de 0.8.1 au modèle de
synthèse : elles valident le flux WebLLM (chargement, cache, génération), pas
le chat de 0.8.1 qui ne l'utilise plus.

- **WebGPU détecté** : `navigator.gpu` présent, adaptateur Apple `metal-3`,
  `shader-f16` disponible.
- **SmolLM2 360M WebLLM** (`smollm2-360m-webllm`) : chargement à froid
  (~207 Mo) jusqu'à l'état `Prête` en ~16–24 s ; génération de chat dans
  l'interface (`/~jouer`) opérationnelle, réponse obtenue en ~3–4 s :
  « Oui, il est déja présenté. » — français approximatif, conforme à la limite
  annoncée du modèle.
- **Qwen2.5 1.5B WebLLM** (`qwen2.5-1.5b-webllm`, modèle par défaut résolu
  depuis l'ancien identifiant `qwen2.5-0.5b`) : chargement à froid (~880 Mo)
  jusqu'à `Prête` en ~88 s ; génération de chat opérationnelle, réponse en
  ~3 s : « C'est une tactique courante pour contrôler la moitié de
  l'échiquère. » — nettement plus dans le sujet que SmolLM2, mais une faute
  d'orthographe subsiste : le prompt de l'interface et le repli mini-IA
  restent nécessaires.
- **Gemma 3 1B WebLLM** (`gemma3-1b-webllm`) : chargement par changement de
  modèle en cours de session (Qwen2.5 1.5B → Gemma 3 1B, cache vide) jusqu'à
  `Prête` en ~64 s ; génération observée dans l'interface : « La Dame est une
  ouverture populaire. » Réponse courte et maladroite sur une question
  d'ouverture, mais le flux WebLLM fonctionne. Après rechargement, le modèle
  est relu depuis le cache en quelques secondes.
- **Transformers.js** : chemin de repli conservé et mocké par les tests ;
  aucun chargement réel WASM n'a été remesuré dans cette version.

### Limites connues

- **WebGPU obligatoire pour WebLLM** : machines/ navigateurs sans WebGPU ou
  sans `shader-f16` ⇒ repli Transformers.js (Qwen 0.5B par défaut), donc
  retour à la qualité que l'utilisateur a rejetée. Le repli est silencieux
  côté API (`state.engine`, `state.effectiveModelId` l'exposent).
- **Premier téléchargement volumineux** : ~880 Mo pour le défaut ; la durée
  dépend du débit (mesure : ~88 s à ~10 Mo/s). Une seule génération à la fois ;
  pas de reprise d'un téléchargement interrompu.
- **VRAM** : Qwen2.5 1.5B demande ~1,63 Go de VRAM ; sur GPU partagé ou
  machine modeste, préférer Gemma 3 1B (~711 Mo) ou SmolLM2 360M (~376 Mo).
- **Qualité française** : aucun modèle français natif (CroissantLLM) dans les
  modèles WebLLM précompilés ; Qwen2.5 1.5B et Gemma 3 1B sont multilingues
  mais peuvent encore se tromper, inventer ou faire des fautes. L'interface
  doit fournir une consigne stricte (rôle de synthèse, français, réponse
  courte, pas d'invention) et conserver le repli mini-IA ; le worker n'ajoute
  aucune consigne de lui-même.
- **Benchmarks** : chiffres déclarés par les éditeurs, non remesurés ici ;
  les comparer avec prudence (protocoles, tailles et quantifications
  différents).
- **Dépendances externes** : le wasm `model_lib` de WebLLM est téléchargé
  depuis `raw.githubusercontent.com` (autorisé dans `connect-src`), les poids
  depuis `huggingface.co`. 100 % local uniquement après le premier
  téléchargement (cache navigateur).
- **Cache** : WebLLM et Transformers.js ont des caches distincts ; plusieurs
  modèles en cache additionnent leur empreinte disque. Cache évincable par le
  navigateur (pas de demande de persistance).
- **Streaming** : fragments WebLLM par delta de contenu ; côté Transformers.js
  par fragments de mots (`TextStreamer`).
- **`noRepeatNgramSize`** n'est pas transmis à WebLLM (non supporté par son
  API) ; `repetitionPenalty` l'est via `repetition_penalty`.
