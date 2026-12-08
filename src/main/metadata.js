const electron = require('electron')
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const shared = require('./shared.js')
const downloader = require('./downloader.js')
const settings = require('./settings.js')
const i18n = require('./i18n.js')
const cardutil = require('../shared/card.js')

const languages = require('../shared/languages.js').reduce((map, entry) => {
  map[entry.name] = entry.code
  return map
}, {})

const MAX_RETRIES = 3

const DATA_URL = 'https://github.com/shagu/macaco/releases/download/nightly/'

class Metadata {
  runner = false
  failed = false
  index = null
  indexing = false

  notifier (info, mod) {
    // both databases download in parallel, one popup each or they overwrite each other
    const title = i18n.t(mod === 'metadata' ? 'popup.cardDatabase' : 'popup.localeDatabase')
    const small = info.downloaded > 0 && `${shared.unit(info.downloaded)} of ${shared.unit(info.size)}`
    shared.popup(title, i18n.t('popup.database'), small, info.percent)
  }

  // an empty database breaks every card, so say it out loud instead of only logging it
  fail (detail) {
    this.data = null
    this.locales = null
    this.failed = true

    electron.dialog.showMessageBox({
      type: 'error',
      message: i18n.t('dialog.databaseTitle'),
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
        DATA_URL + 'macaco-data.json.gz',
        path.join(shared.userdir, 'db', 'macaco-data.json.gz'),
        (state) => { this.notifier(state, 'metadata') }, true, 'metadata'
      )

      const localesQueue = downloader.queue(
        DATA_URL + 'macaco-locales.json.gz',
        path.join(shared.userdir, 'db', 'macaco-locales.json.gz'),
        (state) => { this.notifier(state, 'locale') }, true, 'metadata'
      )

      await Promise.all([localesQueue, dataQueue])

      // the queue swallows download errors, a missing file is the only reliable signal
      if (!fs.existsSync(data) || !fs.existsSync(locales)) {
        this.fail(i18n.t('dialog.databaseNetwork'))
        return
      }
    }

    try {
      shared.popup(i18n.t('popup.database'), i18n.t('popup.loading'), false, 0)

      this.data = this.read(data)

      shared.popup(i18n.t('popup.database'), i18n.t('popup.loading'), false, 50)

      this.locales = this.read(locales)

      shared.popup(i18n.t('popup.database'), i18n.t('popup.loading'), false, 100)
      this.failed = false
    } catch (err) {
      if (retries < MAX_RETRIES) {
        console.log(`Corrupted MTJSON database detected (${err.message}). Retry ${retries + 1}/${MAX_RETRIES}...`)
        await this.reload(true, retries + 1)
      } else {
        console.error('Failed to load MTJSON database after 3 retries. Manual reimport may be required.')
        this.fail(i18n.t('dialog.databaseCorrupt'))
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

  // edition code to human readable set name, bundled from mtgjson
  setNames () {
    this.names = this.names || require(path.join(__dirname, '..', '..', 'assets', 'sets.json'))
    return this.names
  }

  // all editions of the database with their card count
  async sets () {
    await this.initialized()
    if (!this.data) return []

    const names = this.setNames()

    return Object.keys(this.data)
      .map((edition) => ({ edition, name: names[edition] || edition, count: Object.keys(this.data[edition]).length }))
      .sort((a, b) => a.edition.localeCompare(b.edition))
  }

  // every printing of a set, independent of what the collection owns
  async cards (edition) {
    await this.initialized()
    if (!this.data) return []

    const key = edition.toUpperCase()
    const entries = this.data[key] || {}

    return Object.entries(entries)
      .map(([number, entry]) => ({ edition: key, number, name: entry.name, rarity: entry.rarity, cmc: entry.cmc, color: entry.color, types: entry.types, prices: entry.prices }))
      .sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }))
  }

  // lowercase search text of every printing, built in chunks so the main
  // process stays responsive while the index grows
  async indexAll () {
    if (this.index) return this.index

    if (this.indexing) {
      while (this.indexing) await new Promise((resolve) => setTimeout(resolve, 50))
      return this.index
    }

    await this.initialized()
    if (!this.data) return null

    this.indexing = true
    this.index = []

    try {
      for (const [edition, numbers] of Object.entries(this.data)) {
        for (const [number, entry] of Object.entries(numbers)) {
          const parts = [entry.name]
          const locale = this.locales[entry.name]

          if (locale) {
            for (const [language, fields] of Object.entries(entry.locales || {})) {
              const source = locale[language]
              if (!source) continue

              for (const field of ['name', 'text', 'type']) {
                const pointer = parseInt(fields[field])
                const value = source[field] && source[field][pointer]
                if (value) parts.push(String(value))
              }
            }
          }

          this.index.push({
            edition,
            number,
            name: entry.name,
            rarity: entry.rarity,
            cmc: entry.cmc,
            color: entry.color,
            types: entry.types,
            prices: entry.prices,
            haystack: parts.join('\n').toLowerCase()
          })
        }

        // let other work run between editions
        await new Promise((resolve) => setImmediate(resolve))
      }
    } finally {
      this.indexing = false
    }

    return this.index
  }

  // fulltext search over all printings of all sets
  async search (query, limit = 400) {
    const needle = (query || '').toLowerCase()
    if (!needle) return []

    const index = await this.indexAll()
    if (!index) return []

    // a set name matches all of its printings
    const editions = new Set()

    for (const [edition, name] of Object.entries(this.setNames())) {
      if (name.toLowerCase().includes(needle)) editions.add(edition)
    }

    const results = []

    for (const item of index) {
      if (!editions.has(item.edition) && !item.haystack.includes(needle)) continue

      results.push({ edition: item.edition, number: item.number, name: item.name, rarity: item.rarity, cmc: item.cmc, color: item.color, types: item.types, prices: item.prices })
      if (results.length >= limit) break
    }

    return results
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

      // add best price shortcut, the card itself knows whether it is a foil copy
      metadata.price = cardutil.price(metadata.prices, card.foil, settings.read().currency)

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
