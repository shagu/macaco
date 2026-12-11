const electron = require('electron')
const themes = require('../shared/themes.js')

// the saved theme, resolved to its definition on apply
let current = themes.get(themes.fallback)
let darkMode = 'auto'

// electron emits 'updated' for our own themeSource writes, a short lock keeps
// the system watcher from fighting forced schemes
let lock = false

const hold = () => {
  lock = true
  setTimeout(() => { lock = false }, 100)
}

// the native scheme keeps scrollbars, form controls and dialogs in the same
// tone as the interface, a fixed mode choice wins over the theme scheme
const apply = (name, pref) => {
  current = themes.get(name)
  darkMode = ['light', 'dark', 'auto'].includes(pref) ? pref : 'auto'
  hold()
  electron.nativeTheme.themeSource = current.scheme === 'system' && darkMode === 'auto'
    ? 'system'
    : themes.resolve(name, darkMode, electron.nativeTheme.shouldUseDarkColors)
}

// gtk keeps the old mode while themeSource stays 'system', pushing dark and
// light first makes electron pick up the current os theme again
const watch = () => {
  electron.nativeTheme.on('updated', () => {
    if (lock || current.scheme !== 'system' || darkMode !== 'auto') return

    hold()
    electron.nativeTheme.themeSource = 'dark'
    electron.nativeTheme.themeSource = 'light'
    electron.nativeTheme.themeSource = 'system'
  })
}

module.exports = { apply, watch }
