const electron = require('electron')
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const shared = require('./shared.js')
const downloader = require('./downloader.js')

const languages = {
  'Ancient Greek': 'grc',
  Arabic: 'ar',
  'Chinese Simplified': 'cs',
  'Chinese Traditional': 'ct',
  English: 'en',
  French: 'fr',
  German: 'de',
  Hebrew: 'he',
  Italian: 'it',
  Japanese: 'jp',
  Korean: 'kr',
  Latin: 'la',
  Phyrexian: 'ph',
  'Portuguese (Brazil)': 'pt',
  Russian: 'ru',
  Sanskrit: 'sa',
  Spanish: 'sp'
}

const MAX_RETRIES = 3

class Metadata {
  runner = false
  failed = false

  notifier (info, mod) {
    const text = mod === 'metadata' ? 'Card Database' : 'Locale Database'
    const small = info.downloaded > 0 && `${shared.unit(info.downloaded)} of ${shared.unit(info.size)}`
    shared.popup('MTGJSON Database', text, small, info.percent)
  }

  // an empty database breaks every card, so say it out loud instead of only logging it
  fail (detail) {
    this.data = null
    this.locales = null
    this.failed = true

    electron.dialog.showMessageBox({
      type: 'error',
      message: 'Could not load the card database.',
      detail
    })
  }

  // a corrupt archive never parses on a retry, drop it so the next attempt downloads it again
  read (file) {
    try {
      return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)))
    } catch (err) {
      fs.rmSync(file, { force: true })
      throw err
    }
  }

  async reload (force, retries = 0) {
    const data = path.join(shared.userdir, 'db', 'macaco-data.json.gz')
    const locales = path.join(shared.userdir, 'db', 'macaco-locales.json.gz')

    // fetch metadata if not existing
    if (force || !fs.existsSync(data) || !fs.existsSync(locales)) {
      const dataQueue = downloader.queue(
        'https://github.com/shagu/macaco-data/releases/latest/download/macaco-data.json.gz',
        path.join(shared.userdir, 'db', 'macaco-data.json.gz'),
        (state) => { this.notifier(state, 'metadata') }, true, 'metadata'
      )

      const localesQueue = downloader.queue(
        'https://github.com/shagu/macaco-data/releases/latest/download/macaco-locales.json.gz',
        path.join(shared.userdir, 'db', 'macaco-locales.json.gz'),
        (state) => { this.notifier(state, 'locale') }, true, 'metadata'
      )

      await Promise.all([localesQueue, dataQueue])

      // the queue swallows download errors, a missing file is the only reliable signal
      if (!fs.existsSync(data) || !fs.existsSync(locales)) {
        this.fail('The database could not be downloaded. Check your connection, then use "Update Macaco Metadata" to try again.')
        return
      }
    }

    try {
      shared.popup('MTGJSON Database', 'Loading Metadata', false, 0)

      this.data = this.read(data)

      shared.popup('MTGJSON Database', 'Loading Metadata', false, 50)

      this.locales = this.read(locales)

      shared.popup('MTGJSON Database', 'Loading Metadata', false, 100)
      this.failed = false
    } catch (err) {
      if (retries < MAX_RETRIES) {
        console.log(`Corrupted MTJSON database detected (${err.message}). Retry ${retries + 1}/${MAX_RETRIES}...`)
        await this.reload(true, retries + 1)
      } else {
        console.error('Failed to load MTJSON database after 3 retries. Manual reimport may be required.')
        this.fail('The database is corrupt and could not be replaced. Use "Update Macaco Metadata" to try again.')
      }
    }
  }

  async initialized () {
    if (this.data && this.locales) return

    // retrying a failed download on every query would hammer the network
    if (this.failed) return

    if (!this.runner) this.runner = this.reload()
    await this.runner
  }

  async edition (edition) {
    await this.initialized()

    if (!this.data || !this.data[edition.toUpperCase()]) return []

    const numbers = []
    for (const [number] of Object.entries(this.data[edition.toUpperCase()])) {
      numbers.push(number)
    }

    return numbers
  }

  async query (card) {
    await this.initialized()

    // make sure all data is in lowercase
    card.edition = card.edition.toLowerCase()
    card.number = card.number.toLowerCase()

    // get upper case version for mtgjson query
    const edition = card.edition ? card.edition.toUpperCase() : 'Unknown'
    const number = card.number ? card.number.toString().toUpperCase() : 'Unknown'

    // convert long language name to short version
    if (card.language && languages[card.language]) {
      card.language = languages[card.language]
    }

    if (this.data && this.data[edition] && this.data[edition][number]) {
      // shortcuts to access internal databases
      const data = this.data[edition][number] || { name: 'Unknown' }
      const locale = this.locales[data.name]

      // deep copy the database's metadata to a new metadata object
      const metadata = structuredClone(data)

      // replace pointers with locale strings
      for (const language in data.locales) {
        const short = languages[language]

        for (const entry of ['name', 'text', 'type', 'flavor']) {
          const pointer = parseInt(data.locales[language][entry])

          if (pointer !== undefined && locale[language][entry][pointer]) {
            metadata.locales[short] = metadata.locales[short] || {}
            metadata.locales[short][entry] = `${locale[language][entry][pointer]}`
          }
        }

        delete metadata.locales[language]
      }

      // add best price shortcut
      metadata.price = 0
      if (metadata.prices) {
        metadata.price = metadata.prices[2] || metadata.prices[0]
        if (data.foil) metadata.price = metadata.prices[3] || metadata.prices[1]
      }

      // add localized card name
      if (metadata.locales[card.language] && metadata.locales[card.language].name) {
        card.name = metadata.locales[card.language].name
      } else if (metadata.name) {
        card.name = metadata.name
      }

      return metadata
    } else {
      return {}
    }
  }
}

module.exports = new Metadata()
