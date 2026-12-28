import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP_BUILD_NUMBER, APP_VERSION, CHANGELOG } from '../version'

// Contrats de version 0.12.0 :
//  - SemVer alpha unique, sans suffixe de plateforme ;
//  - package.json, changelog, service worker et builds natifs alignés.
// vitest s'exécute depuis la racine du projet (process.cwd()).

const root = process.cwd()
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('version 0.12.0 — alignement des versions', () => {
  it('APP_VERSION est en SemVer et en tête du changelog', () => {
    expect(APP_VERSION).toBe('0.12.0')
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/)
    expect(APP_BUILD_NUMBER).toBe(97)
    expect(CHANGELOG[0].version).toBe(APP_VERSION)
  })

  it('package.json et package-lock.json portent la même version', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string }
    const lock = JSON.parse(read('package-lock.json')) as {
      version: string
      packages: { '': { version: string } }
    }
    expect(pkg.version).toBe(APP_VERSION)
    expect(lock.version).toBe(APP_VERSION)
    expect(lock.packages[''].version).toBe(APP_VERSION)
  })

  it('Android : versionCode et versionName alignés sur l’app', () => {
    const gradle = read('android/app/build.gradle')
    expect(gradle).toContain(`versionCode ${APP_BUILD_NUMBER}`)
    expect(gradle).toContain(`versionName "${APP_VERSION}"`)
  })

  it('Apple : versions natives alignées sur l’app et le build commun', () => {
    const pkg = JSON.parse(read('package.json')) as {
      build: { mac: { bundleShortVersion: string; bundleVersion: string } }
    }
    expect(pkg.build.mac.bundleShortVersion).toBe(APP_VERSION)
    expect(pkg.build.mac.bundleVersion).toBe(String(APP_BUILD_NUMBER))

    const project = read('ios/App/App.xcodeproj/project.pbxproj')
    expect(project).toContain(`MARKETING_VERSION = ${APP_VERSION};`)
    expect(project).toContain(`CURRENT_PROJECT_VERSION = ${APP_BUILD_NUMBER};`)
  })

  it('service worker : le cache suit la version applicative', () => {
    expect(read('public/sw.js')).toContain(`autonomy-chess-shell-${APP_VERSION}`)
  })
})
