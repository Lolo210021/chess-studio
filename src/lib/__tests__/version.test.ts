import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP_VERSION, CHANGELOG } from '../version'

// Contrats de version 0.9.3B :
//  - la version applicative est « 0.9.3B » et elle est alignée partout :
//    package.json, changelog interne et application Android (versionCode 88,
//    versionName « 0.9.3B »).
// vitest s'exécute depuis la racine du projet (process.cwd()).

const root = process.cwd()
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('version 0.9.3B — alignement des versions', () => {
  it('APP_VERSION est « 0.9.3B » et en tête du changelog', () => {
    expect(APP_VERSION).toBe('0.9.3B')
    expect(CHANGELOG[0].version).toBe(APP_VERSION)
  })

  it('package.json porte la même version', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string }
    expect(pkg.version).toBe(APP_VERSION)
  })

  it('Android : versionCode 88 et versionName aligné sur APP_VERSION', () => {
    const gradle = read('android/app/build.gradle')
    expect(gradle).toMatch(/versionCode\s+88\b/)
    expect(gradle).toMatch(new RegExp(`versionName\\s+"${APP_VERSION.replace(/\./g, '\\.')}"`))
  })

  it('Apple : versions natives numériques et numéro de build entier', () => {
    const pkg = JSON.parse(read('package.json')) as { build: { mac: { bundleShortVersion: string; bundleVersion: string } } }
    expect(pkg.build.mac.bundleShortVersion).toBe('0.9.3')
    expect(pkg.build.mac.bundleVersion).toBe('88')

    const project = read('ios/App/App.xcodeproj/project.pbxproj')
    expect(project).toMatch(/MARKETING_VERSION = 0\.9\.3;/)
    expect(project).toMatch(/CURRENT_PROJECT_VERSION = 88;/)
  })
})
