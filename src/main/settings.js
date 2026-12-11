const fs = require('fs')
const path = require('path')

const shared = require('./shared.js')

// one entry per option, a new option is one line here and one form row in the dialog
const defaults = {
  path: '',
  language: 'de',
  currency: 'eur',
  uiLanguage: 'en',
  theme: 'rounded',
  darkMode: 'auto',
  emptyFolders: true
}

class Settings {
  data = null

  file () {
    return path.join(shared.userdir, 'settings.json')
  }

  // read once and keep the mirror, the renderer never touches the file
  read () {
    if (this.data) return this.data

    try {
      const stored = JSON.parse(fs.readFileSync(this.file(), 'utf8'))
      this.data = { ...defaults, ...stored }
    } catch (err) {
      this.data = { ...defaults }
    }

    return this.data
  }

  write (values) {
    this.data = { ...defaults, ...values }

    fs.mkdirSync(path.dirname(this.file()), { recursive: true })
    fs.writeFileSync(this.file(), JSON.stringify(this.data, null, 2))

    return this.data
  }
}

module.exports = new Settings()
