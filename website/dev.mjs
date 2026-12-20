// Lance ensemble le serveur de Chess Studio (application, http://localhost:5173)
// et le site de présentation (http://localhost:5180). Ctrl+C arrête les deux.
// Usage : npm run site:dev
import { spawn } from 'node:child_process'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const vite = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')
const children = []

function isUp(port) {
  return new Promise((resolve) => {
    const req = http.get({ host: 'localhost', port, path: '/', timeout: 1500 }, (res) => {
      res.resume()
      resolve(true)
    })
    req.on('error', () => resolve(false))
    req.on('timeout', () => {
      req.destroy()
      resolve(false)
    })
  })
}

function start(name, args) {
  const child = spawn(process.execPath, [vite, ...args], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
  const prefix = (chunk) =>
    String(chunk)
      .split('\n')
      .filter((l) => l.trim() !== '')
      .map((l) => `[${name}] ${l}`)
      .join('\n') + '\n'
  child.stdout.on('data', (d) => process.stdout.write(prefix(d)))
  child.stderr.on('data', (d) => process.stderr.write(prefix(d)))
  child.on('exit', (code) => {
    if (code && code !== 0) console.error(`[${name}] arrêté (code ${code})`)
  })
  children.push(child)
  return child
}

function stopAll() {
  for (const c of children) if (!c.killed) c.kill('SIGTERM')
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, () => {
    stopAll()
    process.exit(0)
  })
}
process.on('exit', stopAll)

const main = async () => {
  if (await isUp(5173)) {
    console.log('[app] déjà lancée : http://localhost:5173')
  } else {
    start('app', ['--port', '5173', '--strictPort'])
  }

  if (await isUp(5180)) {
    console.log('[site] déjà lancé : http://localhost:5180')
    console.log('Ctrl+C pour quitter.')
    // Le site tourne déjà ailleurs : on garde seulement l'application lancée ici.
    setInterval(() => {}, 1 << 30)
    return
  }
  const site = start('site', ['--config', 'website/vite.config.ts'])
  site.on('exit', () => process.exit(1))
}

main()
