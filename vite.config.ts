import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * onnxruntime-web embarque une URL `new URL('ort-wasm-…wasm', import.meta.url)`
 * que Vite émet dans `dist/assets`. Le worker du LLM local impose
 * `env.backends.onnx.wasm.wasmPaths` vers `public/ort/` avant toute session :
 * ce binaire haché n'est jamais chargé. On évite ainsi 26,9 Mo en double dans
 * `dist/` (le servant local reste `dist/ort/`).
 */
function dropUnusedOrtWasm(): Plugin {
  return {
    name: 'drop-unused-ort-wasm',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const fileName of Object.keys(bundle)) {
        if (/(^|\/)ort-wasm-simd-threaded.*\.wasm$/.test(fileName)) {
          delete bundle[fileName]
        }
      }
    },
  }
}

// La configuration des tests vit dans vitest.config.ts (source unique) : ce
// fichier ne décrit que le build et le serveur de développement.
export default defineConfig({
  base: './',
  build: {
    // Manifeste utilisé par scripts/inject-pwa-manifest.mjs pour précharger
    // les routes lazy sans suivre les imports des gros moteurs locaux.
    manifest: true,
  },
  plugins: [react(), dropUnusedOrtWasm()],
  worker: {
    // Le worker du LLM local importe dynamiquement Transformers.js (modules ES) :
    // le format ES préserve l'import dynamique et le découpage du code.
    format: 'es',
  },
})
