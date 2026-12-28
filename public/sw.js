// Chess Studio — service worker minimal (coque hors ligne).
//
// Objectif : rendre l'application installable et utilisable hors ligne après
// une première visite. Aucun poids de modèle (WebLLM, Transformers.js) ni
// binaire WASM n'est mis en cache ici : ces téléchargements restent gérés par
// les caches dédiés des moteurs (Cache Storage / IndexedDB) et par le réseau.
//
// Stratégies :
//  - navigation : réseau d'abord, repli sur `index.html` en cache ;
//  - assets same-origin (JS, CSS, html, icônes, manifest) : cache d'abord,
//    puis réseau et mise en cache (les chunks Vite sont hachés, donc immuables).
const CACHE_NAME = 'chess-studio-shell-0.9.3C'
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './chess-studio.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/ms-icon-144x144.png',
  './icons/lucide/sparkles.svg',
  './icons/lucide/swords.svg',
  './icons/lucide/trophy.svg',
  './icons/tabler/chess-knight.svg',
  './icons/tabler/chess-queen.svg',
  './icons/tabler/chess-king.svg',
  './icons/tabler/chess-rook.svg',
  './icons/tabler/chess-bishop.svg',
  './icons/tabler/chess-pawn.svg',
  './pieces/livius/wb.svg',
  './pieces/livius/wk.svg',
  './pieces/livius/wn.svg',
  './pieces/livius/wp.svg',
  './pieces/livius/wq.svg',
  './pieces/livius/wr.svg',
  './pieces/livius/bb.svg',
  './pieces/livius/bk.svg',
  './pieces/livius/bn.svg',
  './pieces/livius/bp.svg',
  './pieces/livius/bq.svg',
  './pieces/livius/br.svg',
  './pieces/meridian/wb.svg',
  './pieces/meridian/wk.svg',
  './pieces/meridian/wn.svg',
  './pieces/meridian/wp.svg',
  './pieces/meridian/wq.svg',
  './pieces/meridian/wr.svg',
  './pieces/meridian/bb.svg',
  './pieces/meridian/bk.svg',
  './pieces/meridian/bn.svg',
  './pieces/meridian/bp.svg',
  './pieces/meridian/bq.svg',
  './pieces/meridian/br.svg',
]

const NEVER_CACHE = /(\/stockfish(-fast)?\/|\/ort\/|\.wasm$|\.onnx$|\.bin$)/

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL))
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
