/**
 * Worker dédié au moteur WebLLM (`@mlc-ai/web-llm`, WebGPU) de Chess Studio.
 *
 * Le calcul lourd (téléchargement et mise en cache des poids MLC, compilation
 * du modèle wasm, tokenisation, préremplissage et décodage) vit dans ce worker.
 * Il reçoit les messages du client `CreateWebWorkerMLCEngine` via le routeur
 * officiel `WebWorkerMLCEngineHandler`, qui expose aussi la progression de
 * chargement (`initProgressCallback`) au fil de l'interface.
 *
 * Le worker n'est créé par `src/lib/localLLM.ts` que pour un modèle WebLLM :
 * une machine sans WebGPU charge un modèle Transformers.js et ne télécharge
 * jamais ce fichier.
 *
 * Aucun appel réseau direct ici : WebLLM télécharge les fichiers du dépôt
 * `mlc-ai/*-MLC` (révision figée) et le wasm du modèle depuis les URL de sa
 * configuration, puis les sert depuis le cache du navigateur.
 */
import { WebWorkerMLCEngineHandler } from '@mlc-ai/web-llm'

interface WorkerScopeLike {
  postMessage(message: unknown, transfer?: Transferable[]): void
  onmessage: ((event: MessageEvent) => void) | null
  constructor?: { name?: string }
}

function registerWebLLMWorker(): void {
  if (typeof self === 'undefined') return
  const scope = self as unknown as WorkerScopeLike
  // En fenêtre (tests jsdom, import accidentel), `self` est un Window : seul un
  // DedicatedWorkerGlobalScope branche le routeur WebLLM.
  if (typeof scope.postMessage !== 'function' || scope.constructor?.name !== 'DedicatedWorkerGlobalScope') {
    return
  }
  const handler = new WebWorkerMLCEngineHandler()
  scope.onmessage = (event: MessageEvent) => {
    handler.onmessage(event)
  }
}

registerWebLLMWorker()
