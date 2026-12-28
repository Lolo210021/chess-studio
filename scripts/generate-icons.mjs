#!/usr/bin/env node
// Génère toutes les icônes de Chess Studio à partir de `public/chess-studio.svg`
// (cavalier or sur fond sombre — source de vérité unique).
//
//   node scripts/generate-icons.mjs
//
// Sorties :
//   - PWA      : public/icons/icon-192.png, icon-512.png, apple-touch-icon.png (180),
//                ms-icon-144x144.png, icon-maskable-512.png
//   - Android  : android/app/src/main/res/mipmap-*/ic_launcher.png (48 dp),
//                ic_launcher_round.png, ic_launcher_foreground.png (108 dp,
//                zone de sécurité adaptative respectée)
//                android/app/src/main/res/drawable*/splash.png (splash screens
//                Capacitor : icône centrée sur fond sombre, mdpi → xxxhdpi)
//   - Electron : build/icons/icon.png (1024, Linux), icon.ico (16→256, Windows),
//                icon.icns (via sips + iconutil, macOS)
//
// Les fichiers produits sont versionnés : ce script n'est nécessaire que si le
// SVG source change. `sharp` vient de `@huggingface/transformers` (dev/build
// uniquement, jamais embarqué dans le paquet). sips/iconutil sont macOS only ;
// sur les autres plateformes, les fichiers .icns sont à régénérer sur macOS.
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = path.join(ROOT, 'public', 'chess-studio.svg')
const WEB_OUT = path.join(ROOT, 'public', 'icons')
const RES = path.join(ROOT, 'android', 'app', 'src', 'main', 'res')
const BUILD_ICONS = path.join(ROOT, 'build', 'icons')

const DARK = '#0a0a0b' // fond opaque iOS / tuiles Windows
const ADAPTIVE_BG = '#14150f' // doit correspondre à values/ic_launcher_background.xml

// ---------------------------------------------------------------------------
// Variantes SVG dérivées du fichier maître
// ---------------------------------------------------------------------------
const svg = await fsp.readFile(SOURCE, 'utf8')

const pick = (re, label) => {
  const m = svg.match(re)
  if (!m) throw new Error(`Groupe introuvable dans ${SOURCE} : ${label}`)
  return m[0]
}
const defs = pick(/<defs>[\s\S]*?<\/defs>/, 'defs')
const background = pick(/<g id="background">[\s\S]*?<\/g>/, 'background')
const knight = pick(/<g id="knight">[\s\S]*?<\/g>/, 'knight')

const wrap = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${defs}${body}</svg>`

// Icône complète à coins arrondis (PWA, macOS, Windows).
const svgFull = svg
// Icône plein cadre (icônes legacy Android, Linux) : fond carré sans bordure.
const bgSquare = background
  .replace(/<rect[^>]*stroke[^>]*\/>/, '')
  .replace('rx="26"', 'rx="0"')
const svgSquare = wrap(bgSquare + knight)
// Cavalier seul sur fond transparent (icône adaptative Android, maskable).
const svgKnight = wrap(knight)

// ---------------------------------------------------------------------------
// Helpers de rendu
// ---------------------------------------------------------------------------
const render = (svgSource, size) =>
  sharp(Buffer.from(svgSource), { density: 384 }).resize(size, size)

const circleMask = (size) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">` +
      `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`,
  )

// Cavalier seul centré sur un canevas transparent de `canvas` px.
// Le cavalier occupe ~86/128 de la hauteur du viewBox ; un facteur 0.7 le garde
// dans la zone de sécurité adaptative (66 dp de 108 dp).
const knightForeground = async (canvas, factor = 0.7) => {
  const inner = Math.round(canvas * factor)
  const piece = await render(svgKnight, inner).png().toBuffer()
  return sharp({
    create: { width: canvas, height: canvas, channels: 4, background: '#00000000' },
  })
    .composite([{ input: piece, gravity: 'center' }])
    .png()
    .toBuffer()
}

let failures = 0
const check = async (label, promise) => {
  try {
    const info = await promise
    console.log(`ok  ${label} : ${info.width}×${info.height}, ${info.size} octets`)
  } catch (err) {
    failures++
    console.error(`ÉCHEC ${label} : ${err.message}`)
  }
}

// ---------------------------------------------------------------------------
// 1. PWA (public/icons)
// ---------------------------------------------------------------------------
await fsp.mkdir(WEB_OUT, { recursive: true })

await check('public/icons/icon-192.png', render(svgFull, 192).png().toFile(path.join(WEB_OUT, 'icon-192.png')))
await check('public/icons/icon-512.png', render(svgFull, 512).png().toFile(path.join(WEB_OUT, 'icon-512.png')))
await check(
  'public/icons/apple-touch-icon.png',
  render(svgFull, 180).flatten({ background: DARK }).png().toFile(path.join(WEB_OUT, 'apple-touch-icon.png')),
)
await check(
  'public/icons/ms-icon-144x144.png',
  render(svgFull, 144).flatten({ background: DARK }).png().toFile(path.join(WEB_OUT, 'ms-icon-144x144.png')),
)

// Icône maskable : fond opaque + cavalier dans la zone de sécurité (80 %).
{
  const size = 512
  const piece = await render(svgKnight, Math.round(size * 0.8)).png().toBuffer()
  await check(
    'public/icons/icon-maskable-512.png',
    sharp({ create: { width: size, height: size, channels: 3, background: ADAPTIVE_BG } })
      .composite([{ input: piece, gravity: 'center' }])
      .png()
      .toFile(path.join(WEB_OUT, 'icon-maskable-512.png')),
  )
}

// ---------------------------------------------------------------------------
// 2. Android (mipmap densities + foreground adaptatif)
// ---------------------------------------------------------------------------
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }
for (const [density, scale] of Object.entries(DENSITIES)) {
  const dir = path.join(RES, `mipmap-${density}`)
  await fsp.mkdir(dir, { recursive: true })
  const launcher = Math.round(48 * scale)
  const foreground = Math.round(108 * scale)

  await check(
    `mipmap-${density}/ic_launcher.png (${launcher}px)`,
    render(svgSquare, launcher).png().toFile(path.join(dir, 'ic_launcher.png')),
  )
  await check(
    `mipmap-${density}/ic_launcher_round.png (${launcher}px)`,
    render(svgSquare, launcher)
      .composite([{ input: circleMask(launcher), blend: 'dest-in' }])
      .png()
      .toFile(path.join(dir, 'ic_launcher_round.png')),
  )
  const fgBuffer = await knightForeground(foreground)
  await check(
    `mipmap-${density}/ic_launcher_foreground.png (${foreground}px)`,
    fsp.writeFile(path.join(dir, 'ic_launcher_foreground.png'), fgBuffer).then(() => ({
      width: foreground,
      height: foreground,
      size: fgBuffer.length,
    })),
  )
}

// ---------------------------------------------------------------------------
// 3. Electron (build/icons)
// ---------------------------------------------------------------------------
await fsp.mkdir(BUILD_ICONS, { recursive: true })

// Linux : PNG 1024 plein cadre.
const master1024 = path.join(BUILD_ICONS, 'icon.png')
await check('build/icons/icon.png', render(svgSquare, 1024).png().toFile(master1024))

// Windows : ICO multi-tailles avec trames PNG (format Vista+).
{
  const sizes = [16, 24, 32, 48, 64, 128, 256]
  const frames = []
  for (const size of sizes) frames.push({ size, png: await render(svgFull, size).png().toBuffer() })
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2) // type = icône
  header.writeUInt16LE(frames.length, 4)
  const dirs = []
  let offset = 6 + 16 * frames.length
  for (const frame of frames) {
    const entry = Buffer.alloc(16)
    entry.writeUInt8(frame.size >= 256 ? 0 : frame.size, 0)
    entry.writeUInt8(frame.size >= 256 ? 0 : frame.size, 1)
    entry.writeUInt16LE(1, 4) // planes
    entry.writeUInt16LE(32, 6) // bits par pixel
    entry.writeUInt32LE(frame.png.length, 8)
    entry.writeUInt32LE(offset, 12)
    dirs.push(entry)
    offset += frame.png.length
  }
  const out = path.join(BUILD_ICONS, 'icon.ico')
  fs.writeFileSync(out, Buffer.concat([header, ...dirs, ...frames.map((f) => f.png)]))
  console.log(`ok  build/icons/icon.ico : ${frames.length} trames PNG (${sizes.join(', ')} px), ${fs.statSync(out).size} octets`)
}

// macOS : iconset via sips + iconutil (macOS only).
if (process.platform === 'darwin') {
  // iconutil exige que le dossier d'entrée se termine par `.iconset`.
  const iconset = path.join(os.tmpdir(), `chess-studio-${process.pid}.iconset`)
  await fsp.mkdir(iconset, { recursive: true })
  const entries = [
    [16, 'icon_16x16.png'],
    [32, 'icon_16x16@2x.png'],
    [32, 'icon_32x32.png'],
    [64, 'icon_32x32@2x.png'],
    [128, 'icon_128x128.png'],
    [256, 'icon_128x128@2x.png'],
    [256, 'icon_256x256.png'],
    [512, 'icon_256x256@2x.png'],
    [512, 'icon_512x512.png'],
    [1024, 'icon_512x512@2x.png'],
  ]
  try {
    for (const [size, name] of entries) {
      execFileSync('sips', ['-z', String(size), String(size), master1024, '--out', path.join(iconset, name)])
    }
    const icns = path.join(BUILD_ICONS, 'icon.icns')
    execFileSync('iconutil', ['-c', 'icns', iconset, '-o', icns])
    console.log(`ok  build/icons/icon.icns : ${fs.statSync(icns).size} octets`)
  } finally {
    await fsp.rm(iconset, { recursive: true, force: true })
  }
} else {
  console.log('info build/icons/icon.icns : ignoré (sips/iconutil disponibles sur macOS uniquement)')
}

// ---------------------------------------------------------------------------
// 4. Android (splash screens Capacitor)
// ---------------------------------------------------------------------------
// Icône Chess Studio centrée sur fond opaque sombre, aux dimensions attendues
// par Android pour les splash screens (mdpi → xxxhdpi, portrait & paysage).
const SPLASH_RES = path.join(ROOT, 'android', 'app', 'src', 'main', 'res')
const SPLASH_BG = '#0d0e0b' // bas du dégradé de fond de l'icône
const SPLASH_SIZES = {
  drawable: [480, 320],
  'drawable-port-mdpi': [320, 480],
  'drawable-port-hdpi': [480, 800],
  'drawable-port-xhdpi': [720, 1280],
  'drawable-port-xxhdpi': [960, 1600],
  'drawable-port-xxxhdpi': [1280, 1920],
  'drawable-land-mdpi': [480, 320],
  'drawable-land-hdpi': [800, 480],
  'drawable-land-xhdpi': [1280, 720],
  'drawable-land-xxhdpi': [1600, 960],
  'drawable-land-xxxhdpi': [1920, 1280],
}
for (const [dir, [width, height]] of Object.entries(SPLASH_SIZES)) {
  const icon = Math.round(Math.min(width, height) * 0.32)
  const piece = await render(svgFull, icon).png().toBuffer()
  await check(
    `android ${dir}/splash.png (${width}×${height})`,
    sharp({ create: { width, height, channels: 3, background: SPLASH_BG } })
      .composite([{ input: piece, gravity: 'center' }])
      .png()
      .toFile(path.join(SPLASH_RES, dir, 'splash.png')),
  )
}

if (failures > 0) {
  console.error(`\n${failures} génération(s) en échec.`)
  process.exit(1)
}
console.log('\nToutes les icônes ont été générées.')
