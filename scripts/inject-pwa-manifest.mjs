import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const MARKER = 'const ROUTE_ASSETS = []'
const BINARY_FILE = /\.(?:wasm|onnx|bin)$/i
const HEAVY_ENGINE_KEY = /(^|\/)node_modules\/(?:@mlc-ai|@huggingface)\//

/**
 * Retourne les chunks des pages lazy et de leurs imports statiques.
 * Les imports dynamiques (WebLLM, Transformers.js) ne sont jamais suivis :
 * leurs poids restent gérés par les caches propres aux moteurs.
 */
export function collectRouteAssets(manifest) {
  const files = new Set()
  const visited = new Set()

  const addFile = (file) => {
    if (typeof file !== 'string' || !file || BINARY_FILE.test(file)) return
    files.add(`./${file}`)
  }

  const addEntry = (key) => {
    if (visited.has(key) || HEAVY_ENGINE_KEY.test(key)) return
    const entry = manifest[key]
    if (!entry) return
    visited.add(key)
    addFile(entry.file)
    for (const css of entry.css ?? []) addFile(css)
    for (const imported of entry.imports ?? []) addEntry(imported)
  }

  for (const key of Object.keys(manifest)) {
    if (key.startsWith('src/pages/')) addEntry(key)
  }
  return [...files].sort()
}

/** Injecte le manifeste dans le service worker copié par Vite. */
export function injectRouteAssets(source, assets) {
  if (!source.includes(MARKER)) throw new Error('Marqueur ROUTE_ASSETS absent de public/sw.js')
  return source.replace(MARKER, `const ROUTE_ASSETS = ${JSON.stringify(assets)}`)
}

export function main() {
  const manifestPath = resolve(ROOT, 'dist/.vite/manifest.json')
  if (!existsSync(manifestPath)) throw new Error('Manifest Vite absent : lancer vite build avec build.manifest.')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const assets = collectRouteAssets(manifest)
  for (const asset of assets) {
    if (!existsSync(resolve(ROOT, 'dist', asset))) throw new Error(`Asset du manifeste introuvable : ${asset}`)
  }
  const swPath = resolve(ROOT, 'dist/sw.js')
  const source = readFileSync(swPath, 'utf8')
  writeFileSync(swPath, injectRouteAssets(source, assets))
  console.log(`PWA : ${assets.length} chunks de routes injectés dans dist/sw.js`)
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  try {
    main()
  } catch (error) {
    console.error(error)
    process.exitCode = 1
  }
}
