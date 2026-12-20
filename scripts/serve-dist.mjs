#!/usr/bin/env node
// Chess Studio — serveur statique local, sans dépendance (Node stdlib uniquement).
//
// Sert le dossier dist/ sur http://127.0.0.1:4173 pour le paquet .deb comme pour
// le dépôt. Aucun node_modules, aucun Vite, aucun npm au runtime : seuls http,
// fs, path (et child_process pour ouvrir le navigateur) sont utilisés.
//
//   node serve-dist.mjs              http://127.0.0.1:4173 (navigateur ouvert)
//   node serve-dist.mjs --port 4174
//   node serve-dist.mjs --no-browser
//   node serve-dist.mjs --help
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const HOST = '127.0.0.1'
const DEFAULT_PORT = 4173

const MIME = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.onnx': 'application/octet-stream',
}))

// Mêmes politiques que `public/_headers` (hébergement statique), appliquées
// aussi par le serveur local du `.deb` : le build n'est pas servi sans CSP.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' https://accounts.google.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://lh3.googleusercontent.com",
  "font-src 'self' data:",
  "connect-src 'self' https://accounts.google.com https://www.googleapis.com https://huggingface.co https://*.huggingface.co https://*.hf.co https://raw.githubusercontent.com",
  'frame-src https://accounts.google.com',
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

const SECURITY_HEADERS = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
})

// Types texte compressés à la volée quand le client accepte gzip. Les WASM,
// ONNX et poids de modèles ne sont jamais recompressés (déjà compacts et
// volumineux) ; les requêtes `Range` restent servies telles quelles.
const COMPRESSIBLE_EXTENSIONS = new Set([
  '.html', '.htm', '.js', '.mjs', '.css', '.json', '.webmanifest',
  '.txt', '.xml', '.svg',
])

function usage() {
  return `Chess Studio — serveur statique local (Node.js, sans dépendance)

Usage : node serve-dist.mjs [options]

Options :
  --port <n>        port d'écoute sur 127.0.0.1 (défaut : 4173 ; 0 = port libre)
  --browser         ouvre le navigateur une fois le serveur prêt (défaut)
  --no-browser      n'ouvre pas le navigateur
  --dist <dossier>  dossier à servir (défaut : dist/ à côté du script, sinon ../dist)
  -h, --help        affiche cette aide

Variables d'environnement :
  CHESS_STUDIO_PORT   port si --port est absent
  CHESS_STUDIO_DIST   dossier servi si --dist est absent
  NO_BROWSER=1        n'ouvre jamais le navigateur (prioritaire sur --browser)
  BROWSER             navigateur à lancer sur Linux si xdg-open est absent
`
}

function fail(message, code = 1) {
  console.error(`Erreur : ${message}`)
  process.exit(code)
}

function parsePort(value, label) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw new Error(`${label} invalide : « ${value} » (entier entre 0 et 65535 attendu)`)
  }
  const port = Number(value)
  if (!Number.isSafeInteger(port) || port > 65535) {
    throw new Error(`${label} invalide : ${value} (entier entre 0 et 65535 attendu)`)
  }
  return port
}

function parseArgs(argv) {
  const opts = {
    port: undefined,
    dist: undefined,
    browser: undefined,
    help: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') {
      opts.help = true
    } else if (arg === '--browser') {
      opts.browser = true
    } else if (arg === '--no-browser') {
      opts.browser = false
    } else if (arg === '--port' || arg.startsWith('--port=')) {
      const value = arg.includes('=') ? arg.slice('--port='.length) : argv[++i]
      opts.port = parsePort(value, 'Port')
    } else if (arg === '--dist' || arg.startsWith('--dist=')) {
      const value = arg.includes('=') ? arg.slice('--dist='.length) : argv[++i]
      if (!value) throw new Error('Option --dist : un dossier est attendu')
      opts.dist = value
    } else {
      throw new Error(`Option inconnue : ${arg} (voir --help)`)
    }
  }
  return opts
}

function resolveRoot(option) {
  if (option) return path.resolve(option)
  const sibling = path.join(SCRIPT_DIR, 'dist')
  if (fs.existsSync(path.join(sibling, 'index.html'))) return sibling
  const parent = path.resolve(SCRIPT_DIR, '..', 'dist')
  if (fs.existsSync(path.join(parent, 'index.html'))) return parent
  return sibling
}

function sendText(req, res, status, message, extraHeaders = {}) {
  const body = Buffer.from(`${message}\n`, 'utf8')
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    ...SECURITY_HEADERS,
    ...extraHeaders,
  })
  if (req.method === 'HEAD') res.end()
  else res.end(body)
}

function cacheControlFor(file, root) {
  const rel = path.relative(root, file).split(path.sep).join('/')
  if (rel === 'index.html' || rel.endsWith('.html') || rel === 'manifest.webmanifest' || rel === 'sw.js') {
    return 'no-cache'
  }
  if (rel.startsWith('assets/') || rel.startsWith('ort/')) {
    return 'public, max-age=31536000, immutable'
  }
  return 'public, max-age=3600'
}

function acceptsGzip(req) {
  const header = String(req.headers['accept-encoding'] || '')
  if (!/\bgzip\b/.test(header)) return false
  return !/\bgzip\s*;\s*q=0(?:\.0*)?\b/.test(header)
}

function parseRange(header, size) {
  if (typeof header !== 'string' || !header.startsWith('bytes=')) return null
  const spec = header.slice('bytes='.length).trim()
  if (spec.includes(',')) return null // plusieurs plages : on sert le fichier entier
  const match = /^(\d*)-(\d*)$/.exec(spec)
  if (!match || (match[1] === '' && match[2] === '')) return null

  let start
  let end
  if (match[1] === '') {
    const suffix = Number(match[2])
    if (!Number.isSafeInteger(suffix) || suffix <= 0 || size === 0) return 'invalid'
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = Number(match[1])
    end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1)
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) {
      return 'invalid'
    }
  }
  return { start, end }
}

function sendFile(req, res, file, stat, root) {
  const ext = path.extname(file).toLowerCase()
  const headers = {
    'Content-Type': MIME.get(ext) || 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': cacheControlFor(file, root),
    ...SECURITY_HEADERS,
  }

  const range = parseRange(req.headers.range, stat.size)
  if (range === 'invalid') {
    res.writeHead(416, {
      'Content-Range': `bytes */${stat.size}`,
      'Content-Length': 0,
      'Cache-Control': 'no-store',
      ...SECURITY_HEADERS,
    })
    res.end()
    return
  }

  let start = 0
  let end = stat.size > 0 ? stat.size - 1 : -1
  let status = 200
  if (range) {
    start = range.start
    end = range.end
    status = 206
    headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`
  }

  const compress =
    !range &&
    req.method === 'GET' &&
    stat.size >= 1024 &&
    COMPRESSIBLE_EXTENSIONS.has(ext) &&
    acceptsGzip(req)

  if (compress) {
    headers['Content-Encoding'] = 'gzip'
    headers['Vary'] = 'Accept-Encoding'
    res.writeHead(status, headers)
    if (stat.size === 0) {
      res.end()
      return
    }
    const stream = fs.createReadStream(file, { start, end })
    const gzip = zlib.createGzip({ level: 6 })
    stream.on('error', () => {
      if (!res.headersSent) sendText(req, res, 500, 'Erreur de lecture du fichier')
      else res.destroy()
    })
    gzip.on('error', () => res.destroy())
    stream.pipe(gzip).pipe(res)
    return
  }

  headers['Content-Length'] = end >= start ? end - start + 1 : 0

  res.writeHead(status, headers)
  if (req.method === 'HEAD' || stat.size === 0) {
    res.end()
    return
  }

  const stream = fs.createReadStream(file, { start, end })
  stream.on('error', () => {
    if (!res.headersSent) sendText(req, res, 500, 'Erreur de lecture du fichier')
    else res.destroy()
  })
  stream.pipe(res)
}

function handleRequest(req, res, root) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendText(req, res, 405, 'Méthode non autorisée', { Allow: 'GET, HEAD' })
    return
  }

  let pathname
  try {
    pathname = decodeURIComponent(new URL(req.url || '/', `http://${HOST}`).pathname)
  } catch {
    sendText(req, res, 400, 'Requête invalide')
    return
  }
  if (pathname.includes('\0') || pathname.includes('\\')) {
    sendText(req, res, 400, 'Chemin invalide')
    return
  }

  const segments = pathname.split('/')
  if (segments.some((segment) => segment.startsWith('.') && segment !== '.' && segment !== '..')) {
    sendText(req, res, 404, '404 — fichier introuvable')
    return
  }

  if (pathname.endsWith('/')) pathname += 'index.html'
  const candidate = path.resolve(root, `.${pathname}`)
  if (candidate !== root && !candidate.startsWith(root + path.sep)) {
    sendText(req, res, 403, '403 — accès refusé')
    return
  }

  let file = candidate
  let stat
  try {
    stat = fs.statSync(file)
    if (stat.isDirectory()) {
      file = path.join(file, 'index.html')
      stat = fs.statSync(file)
    }
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR' || err.code === 'ENAMETOOLONG') {
      // Route inconnue sans extension : on renvoie l'application (comme Vite preview).
      const accept = String(req.headers.accept || '')
      if (accept.includes('text/html') && path.extname(pathname) === '') {
        const indexFile = path.join(root, 'index.html')
        try {
          const indexStat = fs.statSync(indexFile)
          if (indexStat.isFile()) {
            sendFile(req, res, indexFile, indexStat, root)
            return
          }
        } catch {
          // index introuvable : 404 ci-dessous
        }
      }
      sendText(req, res, 404, '404 — fichier introuvable')
      return
    }
    if (err.code === 'EACCES' || err.code === 'EPERM') {
      sendText(req, res, 403, '403 — accès refusé')
      return
    }
    throw err
  }

  if (!stat.isFile()) {
    sendText(req, res, 404, '404 — fichier introuvable')
    return
  }
  sendFile(req, res, file, stat, root)
}

function findExecutable(name) {
  if (!name) return null
  if (name.includes('/') || name.includes(path.sep)) {
    try {
      fs.accessSync(name, fs.constants.X_OK)
      return fs.statSync(name).isFile() ? name : null
    } catch {
      return null
    }
  }
  const dirs = (process.env.PATH || '').split(path.delimiter)
  for (const fallback of ['/usr/local/bin', '/usr/bin', '/bin', '/snap/bin']) {
    if (!dirs.includes(fallback)) dirs.push(fallback)
  }
  for (const dir of dirs) {
    if (!dir) continue
    const candidate = path.join(dir, name)
    try {
      fs.accessSync(candidate, fs.constants.X_OK)
      if (fs.statSync(candidate).isFile()) return candidate
    } catch {
      // dossier suivant
    }
  }
  return null
}

function openBrowser(url) {
  let cmd = null
  let args = [url]
  if (process.platform === 'darwin') {
    cmd = findExecutable('open')
  } else if (process.platform === 'win32') {
    cmd = 'cmd'
    args = ['/c', 'start', '', url]
  } else {
    const envBrowser = process.env.BROWSER ? findExecutable(process.env.BROWSER) : null
    if (envBrowser) {
      cmd = envBrowser
    } else {
      cmd = findExecutable('xdg-open') || findExecutable('gio')
      if (cmd && path.basename(cmd) === 'gio') args = ['open', url]
    }
  }
  if (!cmd) {
    console.log(`Aucun ouvreur de navigateur détecté — ouvrez ${url} manuellement.`)
    return
  }
  try {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore' })
    child.on('error', () => {
      console.log(`Impossible d'ouvrir le navigateur — ouvrez ${url} manuellement.`)
    })
    child.unref()
  } catch {
    console.log(`Impossible d'ouvrir le navigateur — ouvrez ${url} manuellement.`)
  }
}

let opts
try {
  opts = parseArgs(process.argv.slice(2))
} catch (err) {
  console.error(`Erreur : ${err.message}`)
  console.error('')
  console.error(usage())
  process.exit(2)
}

if (opts.help) {
  process.stdout.write(usage())
  process.exit(0)
}

let port = DEFAULT_PORT
try {
  if (opts.port !== undefined) port = opts.port
  else if (process.env.CHESS_STUDIO_PORT !== undefined) {
    port = parsePort(process.env.CHESS_STUDIO_PORT, 'CHESS_STUDIO_PORT')
  }
} catch (err) {
  fail(err.message, 2)
}

const root = resolveRoot(opts.dist || process.env.CHESS_STUDIO_DIST || undefined)
if (!fs.existsSync(path.join(root, 'index.html'))) {
  fail(`dist introuvable ou incomplet (index.html absent) : ${root}. Lancez « npm run build » ou indiquez --dist.`)
}

const noBrowser = /^(1|true|yes|on)$/i.test(process.env.NO_BROWSER || '')
let openInBrowser = opts.browser === undefined ? true : opts.browser
if (noBrowser) openInBrowser = false

const server = http.createServer((req, res) => {
  try {
    handleRequest(req, res, root)
  } catch (err) {
    console.error(`Erreur interne : ${err && err.message ? err.message : err}`)
    if (!res.headersSent) sendText(req, res, 500, 'Erreur interne du serveur')
    else res.destroy()
  }
})

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Erreur : le port ${port} est déjà utilisé sur ${HOST}.`)
    console.error('Essayez un autre port : --port 4174 (ou CHESS_STUDIO_PORT=4174).')
  } else {
    console.error(`Erreur du serveur : ${err.message}`)
  }
  process.exit(1)
})

server.listen(port, HOST, () => {
  const actualPort = server.address().port
  const url = `http://${HOST}:${actualPort}/`
  console.log(`Chess Studio — ${url}`)
  console.log(`Dossier servi : ${root}`)
  console.log('Ctrl+C ou fermeture du terminal pour arrêter le serveur.')
  if (openInBrowser) openBrowser(url)
})

let closing = false
function shutdown() {
  if (closing) return
  closing = true
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 500).unref()
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
