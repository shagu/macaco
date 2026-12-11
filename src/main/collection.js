/* ============================ Collection =======================================
 * An abstraction of filesystem and metadata, providing a collection object
 * in the format that is needed by the frontend, while also providing functions
 * to add, move and remove cards aswell as other types of collection interactions
 * ===============================================================================
 */

const fs = require('fs')
const path = require('path')

const filesystem = require('./filesystem.js')
const metadata = require('./metadata.js')
const delver = require('./delver.js')
const textfile = require('./textfile.js')
const shared = require('./shared.js')
const settings = require('./settings.js')
const i18n = require('./i18n.js')

const fileExists = async (file) => {
  try {
    await fs.promises.access(file)
    return true
  } catch (err) {
    return false
  }
}

class Collection {
  collection = {}
  folder = ''
  checking = null

  /* set collection to a folder */
  async set (folder, force) {
    if (!force && folder === this.folder) return

    const folderMatch = folder.match(/([^/]*)\/*$/)
    const foldername = folderMatch ? folderMatch[1] : folder

    shared.popup(i18n.t('popup.scanning'), i18n.t('popup.folder', foldername), false, false)

    // load collection of file and folder names
    const files = await filesystem.find(folder)
    this.collection = files
    this.folder = folder

    // initialize progression data
    let [percent, count, sum] = [0, 0, 0]
    for (const [, cards] of Object.entries(this.collection)) {
      sum = sum + cards.length
    }

    // add metadata to each file
    for (const [, cards] of Object.entries(this.collection)) {
      for (const card of cards) {
        count += 1
        percent = (100.0 * count / sum).toFixed()
        const small = i18n.t('popup.cards', count, sum)
        shared.popup(i18n.t('popup.scanning'), i18n.t('popup.folder', foldername), small, percent)

        card.metadata = await metadata.query(card)
      }
    }
  }

  // all printings the collection owns, keyed by edition and number
  printings () {
    const owned = new Map()

    for (const cards of Object.values(this.collection)) {
      for (const card of cards) {
        const key = `${card.edition.toLowerCase()}.${card.number.toLowerCase()}`
        if (!owned.has(key)) owned.set(key, card)
      }
    }

    return owned
  }

  // owned printing count per edition, for the set list
  ownedCounts () {
    const counts = {}

    for (const key of this.printings().keys()) {
      const edition = key.split('.')[0]
      counts[edition] = (counts[edition] || 0) + 1
    }

    return counts
  }

  // fetch the missing images of a set into the cache, five at a time and with
  // progress sent to the asking window. the full variant is fetched so the
  // cards are ready to look at without a second download
  async downloadSet (sender, edition) {
    const cards = await metadata.cards(edition)
    const language = settings.read().language
    const owned = this.printings()

    const missing = []

    for (const card of cards) {
      if (owned.has(`${card.edition.toLowerCase()}.${card.number.toLowerCase()}`)) continue

      // cache keys are lowercase, the database uses uppercase editions
      const query = { edition: edition.toLowerCase(), number: String(card.number).toLowerCase(), language, foil: false }
      const [full] = filesystem.cachePaths(query)
      if (fs.existsSync(full)) continue

      missing.push(query)
    }

    const total = missing.length
    let done = 0

    const label = `${edition}: ${metadata.setNames()[edition] || edition}`

    const report = () => {
      const percent = total ? (100.0 * done / total).toFixed() : 0

      // the title is the key of a popup, so every set needs its own or two
      // running downloads share one bar and overwrite each other
      shared.popup(label, i18n.t('popup.downloading'), i18n.t('popup.images', done, total), percent)

      if (sender.isDestroyed()) return
      sender.send('browser-progress', { edition, done, total })
    }

    report()

    while (missing.length) {
      const chunk = missing.splice(0, 5)

      await Promise.all(chunk.map(async (query) => {
        query.metadata = await metadata.query(query)
        await filesystem.image(query, false).catch(() => null)
      }))

      done += chunk.length
      report()
    }
  }

  // every collection file of one printing, across languages and foil variants
  variants (edition, number) {
    const list = []

    for (const cards of Object.values(this.collection)) {
      for (const card of cards) {
        if (card.edition.toLowerCase() !== edition.toLowerCase()) continue
        if (String(card.number).toLowerCase() !== String(number).toLowerCase()) continue

        list.push({
          path: card.fsurl,
          mtime: card.mtime,
          language: card.language,
          foil: !!card.foil
        })
      }
    }

    return list
  }

  // look for unusable images in the cache and in the collection folder.
  // runs in the background and yields on every file, one concurrent scan is enough
  imageCheck () {
    if (!this.checking) {
      this.checking = this.scanImages()
      this.checking.then(() => { this.checking = null }, () => { this.checking = null })
    }

    return this.checking
  }

  async scanImages () {
    const backside = path.join(shared.rootdir, 'assets', 'cards', 'background.jpg')
    const backsize = fs.existsSync(backside) ? fs.statSync(backside).size : 0
    const used = this.usedIdentifiers()
    const entries = []

    for (const entry of await filesystem.cacheListAsync()) {
      let problem = null

      if (entry.size === 0) problem = 'empty'
      else if (backsize && entry.size === backsize) problem = 'backside'
      else if (!await filesystem.isImageAsync(entry.path)) problem = 'broken'

      entries.push({ ...entry, used: used.has(entry.identifier), problem })
    }

    entries.sort((a, b) => a.identifier.localeCompare(b.identifier))

    const broken = []

    for (const cards of Object.values(this.collection)) {
      for (const card of cards) {
        const exists = card.fsurl && await fileExists(card.fsurl)
        const reason = !exists ? 'missing' : !await filesystem.isImageAsync(card.fsurl) ? 'broken' : null
        if (!reason) continue

        broken.push({
          fsurl: card.fsurl,
          identifier: filesystem.identifier(card),
          edition: card.edition,
          number: card.number,
          language: card.language,
          foil: !!card.foil,
          folder: card.folder,
          collection: card.collection,
          reason
        })
      }
    }

    return { entries, broken }
  }

  // identifiers the loaded collection references
  usedIdentifiers () {
    const used = new Set()

    for (const cards of Object.values(this.collection)) {
      for (const card of cards) used.add(filesystem.identifier(card))
    }

    return used
  }

  // cached images, flagged whether the loaded collection references them
  cacheEntries () {
    const used = this.usedIdentifiers()

    return filesystem.cacheList()
      .map((entry) => ({ ...entry, used: used.has(entry.identifier) }))
      .sort((a, b) => a.identifier.localeCompare(b.identifier))
  }

  cacheDelete (names) {
    for (const name of names) filesystem.cacheRemove(name)
  }

  // replace the image of the given cards with a freshly downloaded one
  async downloadImages (cards) {
    for (const card of cards) {
      filesystem.clearImage(card)
      await this.write(card, false, true)
    }
  }

  async metadata (force) {
    await metadata.reload(force)
    await this.set(this.folder)
  }

  remove (fsurl) {
    for (const [folder, contents] of Object.entries(this.collection)) {
      const idx = contents.findIndex(e => e.fsurl === fsurl)
      if (idx !== -1) {
        this.collection[folder].splice(idx, 1)
        break
      }
    }
  }

  async reload (card, oldurl) {
    // find and remove previous card from collection
    if (oldurl) {
      this.remove(oldurl)
    }

    // add updated card to the collection
    this.collection[card.folder].push(card)
  }

  /* add card to current collection */
  async write (card, keep, force) {
    // cheatcode to download all card images of a set
    if (card.number === '*') {
      for (const number of await metadata.edition(card.edition)) {
        const qcard = structuredClone(card)
        qcard.number = number
        filesystem.artwork(qcard)
      }

      return card
    }

    // read previous fsurl if existing
    const request = card
    const oldurl = card.fsurl

    // write current collection path
    card.collection = this.folder

    // load card metadata
    card.metadata = await metadata.query(card)

    // write card updates to filesystem
    card = await filesystem.write(card, keep, force)

    // reload collection and return card
    if (card) await this.reload(card, oldurl)

    // return updated card
    return card || request
  }

  async delete (card) {
    // abort on invalid card
    if (!card.fsurl) return

    // delete from filesystem
    await filesystem.delete(card)

    // remove card from collection cache to skip full rescan
    this.remove(card.fsurl)
  }

  /* create new folder in library */
  async mkdir (folder) {
    await filesystem.mkdir(this.folder, folder)
    this.collection[folder] = this.collection[folder] || []
  }

  async preview (card) {
    // query image and metadata
    const preview = structuredClone(card)
    preview.metadata = await metadata.query(preview)
    preview.preview = await filesystem.image(preview, true)

    return preview
  }

  async importDelver (file) {
    // abort if no collection is loaded
    if (!this.folder || this.folder === '') return

    const cards = await delver.import(file)

    for (const card of cards) {
      card.collection = this.folder
      card.metadata = await metadata.query(card)
      await filesystem.write(card)
    }

    await this.set(this.folder, true)
  }

  async importTextFile (file, folder) {
    // abort if no collection is loaded
    if (!this.folder || this.folder === '') return

    const cards = await textfile.import(file, folder)

    for (const card of cards) {
      card.collection = this.folder
      card.language = card.language || settings.read().language
      card.metadata = await metadata.query(card)
      await filesystem.write(card)
    }

    await this.set(this.folder, true)
  }

  async exportTextFile (file, contents) {
    textfile.export(file, contents)
  }

  async exportManabox (file, contents) {
    textfile.exportManabox(file, contents)
  }

  async exportDeckstats (file, contents) {
    textfile.exportDeckstats(file, contents)
  }
}

module.exports = new Collection()
