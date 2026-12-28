// Autonomy Chess — service worker expérimental (coque hors ligne).
//
// Objectif : rendre l'application installable et utilisable hors ligne après
// une première visite. Aucun poids de modèle (WebLLM, Transformers.js) ni
// binaire WASM n'est mis en cache ici : ces téléchargements restent gérés par
// les caches dédiés des moteurs (Cache Storage / IndexedDB) et par le réseau.
//
// Stratégies :
//  - navigation : réseau d'abord, repli sur `index.html` en cache ;
//  - assets same-origin (JS, CSS, html, icônes, manifest) : cache d'abord,
//    puis réseau et mise en cache (les chunks Vite sont hachés, donc immuables) ;
//  - au build, ROUTE_ASSETS contient les pages lazy et leurs imports statiques ;
//    les imports dynamiques des gros moteurs ne sont jamais precachés.
const CACHE_NAME = 'autonomy-chess-shell-0.12.0'
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './chess-studio.svg',
  './icons/autonomy-192.png',
  './icons/autonomy-512.png',
  './icons/autonomy-touch.png',
]

// Remplacé au build par scripts/inject-pwa-manifest.mjs. En développement,
// cette liste reste vide et le cache runtime fait office de repli.
const ROUTE_ASSETS = []

const NEVER_CACHE = /(\/stockfish(-fast)?\/|\/ort\/|\.wasm$|\.onnx$|\.bin$)/

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll([...new Set([...SHELL, ...ROUTE_ASSETS])]))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('chess-studio-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (NEVER_CACHE.test(url.pathname)) return
  if (request.headers.has('range')) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone()
            void caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy))
          }
          return response
        })
        .catch(() =>
          caches
            .match('./index.html')
            .then((cached) => cached ?? caches.match('./'))
            .then((cached) => cached ?? Response.error()),
        ),
    )
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone()
          void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
        }
        return response
      })
    }),
  )
})
