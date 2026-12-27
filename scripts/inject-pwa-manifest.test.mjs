import assert from 'node:assert/strict'
import test from 'node:test'
import { collectRouteAssets, injectRouteAssets } from './inject-pwa-manifest.mjs'

const manifest = {
  'index.html': {
    file: 'assets/index.js',
    css: ['assets/index.css'],
    dynamicImports: ['src/pages/Home.tsx', 'node_modules/@mlc-ai/web-llm/lib/index.js'],
  },
  'src/pages/Home.tsx': {
    file: 'assets/Home.js',
    imports: ['index.html', 'src/lib/chessUtils.ts'],
    dynamicImports: ['node_modules/@mlc-ai/web-llm/lib/index.js'],
  },
  'src/pages/Heavy.tsx': {
    file: 'assets/Heavy.js',
    imports: ['node_modules/@huggingface/transformers/dist/transformers.js'],
  },
  'src/lib/chessUtils.ts': { file: 'assets/chessUtils.js' },
  'node_modules/@mlc-ai/web-llm/lib/index.js': { file: 'assets/lib-heavy.js' },
  'node_modules/@huggingface/transformers/dist/transformers.js': { file: 'assets/transformers-heavy.js' },
}

test('collecte les pages et imports statiques sans les moteurs lourds', () => {
  assert.deepEqual(collectRouteAssets(manifest), [
    './assets/Heavy.js',
    './assets/Home.js',
    './assets/chessUtils.js',
    './assets/index.css',
    './assets/index.js',
  ])
})

test('injecte le manifeste et refuse un service worker sans marqueur', () => {
  const source = 'const ROUTE_ASSETS = []\nconst CACHE_NAME = "test"'
  const injected = injectRouteAssets(source, ['./assets/Home.js'])
  assert.match(injected, /const ROUTE_ASSETS = \["\.\/assets\/Home\.js"\]/)
  assert.throws(() => injectRouteAssets('const CACHE_NAME = "test"', []), /ROUTE_ASSETS/)
})
