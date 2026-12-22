/**
 * Point d'entrée Electron de Chess Studio (desktop Windows / Linux / macOS).
 *
 * Principe : le cœur de Chess Studio reste l'app web 100 % locale (dist/) ;
 * Electron n'apporte que la fenêtre et le dossier de travail, sans réseau
 * ni télémétrie. Le routeur étant en mode hash (#/…), un chargement file://
 * fonctionne sans serveur ni réécriture d'URL.
 */
const { app, BrowserWindow } = require('electron')
const path = require('node:path')

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 900,
    minHeight: 600,
    autoHideMenuBar: true,
    title: 'Chess Studio',
  })
  // index.html à la racine de dist/ — base './' déjà configurée dans Vite.
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
}

app.whenReady().then(() => {
  createWindow()
  // macOS : ré-ouvrir une fenêtre si l'utilisateur clique l'icône du dock.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  // Convention macOS : l'app reste active tant qu'on n'utilise Cmd+Q.
  if (process.platform !== 'darwin') app.quit()
})
