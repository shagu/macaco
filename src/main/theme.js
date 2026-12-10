const electron = require('electron')
const themes = require('../shared/themes.js')

// the saved theme, resolved to its definition on apply
let current = themes.get(themes.fallback)

// electron emits 'updated' for our own themeSource writes, a short lock keeps
// the system watcher from fighting forced schemes
let lock = false

const hold = () => {
  lock = true
  setTimeout(() => { lock = false }, 100)
}

// the native scheme keeps scrollbars, form controls and dialogs in the same
// tone as the interface
const apply = (name) => {
  current = themes.get(name)
  hold()
  electron.nativeTheme.themeSource = current.scheme
}

// gtk keeps the old mode while themeSource stays 'system', pushing dark and
// light first makes electron pick up the current os theme again
const watch = () => {
  electron.nativeTheme.on('updated', () => {
    if (lock || current.scheme !== 'system') return

    hold()
    electron.nativeTheme.themeSource = 'dark'
    electron.nativeTheme.themeSource = 'light'
    electron.nativeTheme.themeSource = 'system'
  })
}

module.exports = { apply, watch }
