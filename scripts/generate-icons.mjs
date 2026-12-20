#!/usr/bin/env node
// Génère les icônes PNG de la PWA à partir de `public/chess-studio.svg`.
//
//   node scripts/generate-icons.mjs
//
// Sortie : `public/icons/icon-192.png`, `icon-512.png` et
// `apple-touch-icon.png` (180×180, fond opaque pour iOS). Les fichiers produits
// sont versionnés : ce script n'est nécessaire que si le SVG source change.
// `sharp` vient de `@huggingface/transformers` (dev/build uniquement, jamais
// embarqué dans le paquet).
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = path.join(ROOT, 'public', 'chess-studio.svg')
const OUT_DIR = path.join(ROOT, 'public', 'icons')

const TARGETS = [
  { name: 'icon-192.png', size: 192, opaque: false },
  { name: 'icon-512.png', size: 512, opaque: false },
  { name: 'apple-touch-icon.png', size: 180, opaque: true },
]

const svg = await fs.readFile(SOURCE)
await fs.mkdir(OUT_DIR, { recursive: true })

for (const target of TARGETS) {
  let pipeline = sharp(svg, { density: 384 }).resize(target.size, target.size)
  if (target.opaque) pipeline = pipeline.flatten({ background: '#0a0a0b' })
  const outPath = path.join(OUT_DIR, target.name)
  const info = await pipeline.png({ compressionLevel: 9 }).toFile(outPath)
  console.log(`${path.relative(ROOT, outPath)} : ${info.width}×${info.height}, ${info.size} octets`)
}
