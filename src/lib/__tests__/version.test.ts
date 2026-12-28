import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP_VERSION, CHANGELOG } from '../version'

// Contrats de version 0.9.3C :
//  - la version applicative est « 0.9.3C » et elle est alignée partout :
//    package.json, changelog interne et application Android (versionCode 89,
//    versionName « 0.9.3C »).
// vitest s'exécute depuis la racine du projet (process.cwd()).

const root = process.cwd()
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('version 0.9.3C — alignement des versions', () => {
  it('APP_VERSION est « 0.9.3C » et en tête du changelog', () => {
    expect(APP_VERSION).toBe('0.9.3C')
    expect(CHANGELOG[0].version).toBe(APP_VERSION)
  })

  it('package.json porte la même version', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string }
    expect(pkg.version).toBe(APP_VERSION)
  })

  it('Android : versionCode 89 et versionName aligné sur APP_VERSION', () => {
    const gradle = read('android/app/build.gradle')
    expect(gradle).toMatch(/versionCode\s+89\b/)
    expect(gradle).toMatch(new RegExp(`versionName\\s+"${APP_VERSION.replace(/\./g, '\\.')}"`))
  })
})
