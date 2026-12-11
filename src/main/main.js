const fs = require('fs')
const path = require('path')
const electron = require('electron')

const shared = require('./shared.js')
const settings = require('./settings.js')
const theme = require('./theme.js')
const ipc = require('./ipc.js')

electron.app.whenReady().then(async () => {
  const rootdir = path.join(__dirname, '..', '..')
  const userdir = electron.app.getPath('userData')
  const window = new electron.BrowserWindow({
    width: 1600,
    height: 920,
    minWidth: 640,
    minHeight: 480,

    frame: false,
    icon: path.join(rootdir, 'icon.png'),

    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      preload: path.join(rootdir, 'src', 'renderer', 'preload.js')
    }
  })

  // save reference
  shared.rootdir = rootdir
  shared.userdir = userdir
  shared.window = window

  // follow the saved theme before the first paint
  const saved = settings.read()
  theme.apply(saved.theme, saved.darkMode)
  theme.watch()

  // setup content, handlers first so the preload can read the settings synchronously
  window.setMenu(null)
  ipc.register()
  window.loadFile(path.join(rootdir, 'src', 'renderer', 'window.html'))

  // open the collection path given on the command line or the last one used,
  // skip flags and the app path itself
  const args = process.argv.slice(1)
    .filter((arg) => !arg.startsWith('-'))
    .map((arg) => path.resolve(arg))
    .filter((arg) => arg !== rootdir)

  const target = args[0] || settings.read().path

  if (target) {
    // fires again when the renderer reloads, so the collection comes back
    window.webContents.on('did-finish-load', () => {
      if (!fs.existsSync(target)) {
        console.error(`Collection folder not found: ${target}`)
        return
      }

      ipc.setCollection(null, target).catch((err) => console.error(`Could not open ${target}: ${err.message}`))
    })
  }

  // debug console
  if (process.env.DEV) {
    const devtools = new electron.BrowserWindow()
    window.webContents.setDevToolsWebContents(devtools.webContents)
    window.webContents.openDevTools({ mode: 'detach' })
  }
})
