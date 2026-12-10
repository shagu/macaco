const fs = require('fs')
const path = require('path')

const queue = require('./queue.js')
const shared = require('./shared.js')
const i18n = require('./i18n.js')
const downloader = require('./downloader.js')
const cardutil = require('../shared/card.js')
const { nativeImage } = require('electron')

const cachePattern = /^(full|preview)_\[(.+)\]\.jpg$/

class Filesystem {
  identifier (card) {
    return cardutil.identifier(card)
  }

  async filename (card) {
    const identifier = this.identifier(card)

    let count = 1
    let filename = `[${identifier}](${count}).jpg`

    while (fs.existsSync(path.join(card.collection, card.folder, filename))) {
      /* keep current filename if existing and matching */
      if (card.fsurl && card.fsurl === path.join(card.collection, card.folder, filename)) break

      /* try next available filename */
      count++
      filename = `[${identifier}](${count}).jpg`
    }

    // generate new fsurl filename
    const fsurl = path.join(card.collection, card.folder, filename)

    return [filename, fsurl]
  }

  async backside () {
    const backgroundDev = path.join(__dirname, '..', '..', 'assets', 'cards', 'background.jpg')
    const backgroundProd = path.join(process.resourcesPath, '..', '..', 'assets', 'cards', 'foil.jpg')
    const image = fs.existsSync(backgroundDev) ? backgroundDev : backgroundProd
    return image
  }

  // cache files of a card, full and preview variant
  cachePaths (card) {
    const dir = path.join(shared.userdir, 'images')
    const id = this.identifier(card)

    return [
      path.join(dir, `full_[${id}].jpg`),
      path.join(dir, `preview_[${id}].jpg`)
    ]
  }

  // existing cache file of a card, null when nothing is cached yet.
  // preview limits the lookup to one of the two variants
  cachedImage (card, preview) {
    const files = this.cachePaths(card)

    if (preview !== undefined) {
      const file = files[preview ? 1 : 0]
      return fs.existsSync(file) ? file : null
    }

    for (const file of files) {
      if (fs.existsSync(file)) return file
    }

    return null
  }

  // a jpeg starts with ff d8 ff, this catches empty and foreign files cheaply
  isImage (file) {
    try {
      const handle = fs.openSync(file, 'r')
      const header = Buffer.alloc(3)
      fs.readSync(handle, header, 0, 3, 0)
      fs.closeSync(handle)

      return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff
    } catch (err) {
      return false
    }
  }

  // async twin of isImage, a bulk check must not block the main process
  async isImageAsync (file) {
    try {
      const handle = await fs.promises.open(file, 'r')

      try {
        const header = Buffer.alloc(3)
        await handle.read(header, 0, 3, 0)
        return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff
      } finally {
        await handle.close()
      }
    } catch (err) {
      return false
    }
  }

  // cached images with their kind and identifier
  cacheList () {
    const dir = path.join(shared.userdir, 'images')
    if (!fs.existsSync(dir)) return []

    const entries = []

    for (const name of fs.readdirSync(dir)) {
      const match = name.match(cachePattern)
      if (!match) continue

      entries.push({
        name,
        kind: match[1],
        identifier: match[2],
        edition: match[2].split('.')[0],
        path: path.join(dir, name),
        size: fs.statSync(path.join(dir, name)).size
      })
    }

    return entries
  }

  // async twin of cacheList for the background image check
  async cacheListAsync () {
    const dir = path.join(shared.userdir, 'images')
    if (!fs.existsSync(dir)) return []

    const entries = []

    for (const name of await fs.promises.readdir(dir)) {
      const match = name.match(cachePattern)
      if (!match) continue

      const file = path.join(dir, name)
      const size = await fs.promises.stat(file).then((stat) => stat.size, () => null)
      if (size === null) continue

      entries.push({
        name,
        kind: match[1],
        identifier: match[2],
        edition: match[2].split('.')[0],
        path: file,
        size
      })
    }

    return entries
  }

  // only touch files that follow the cache naming scheme
  cacheRemove (name) {
    if (!/^(full|preview)_\[[^\]]+\]\.jpg$/.test(name)) return

    fs.rmSync(path.join(shared.userdir, 'images', name), { force: true })
  }

  // drop the cached images, so the next image() call fetches them again
  clearImage (card) {
    for (const file of this.cachePaths(card)) fs.rmSync(file, { force: true })
  }

  async image (card, preview, force) {
    // do not go into previews without metadata
    if (preview && Object.keys(card.metadata).length === 0) {
      return this.backside()
    }

    const file = path.join(shared.userdir, 'images', `${preview ? 'preview' : 'full'}_[${this.identifier(card)}].jpg`)

    // force skips the cache, so a fresh copy is downloaded even when one exists.
    // a truncated file is ignored, it would end up in the collection as well
    if (!force) {
      const fileHQ = path.join(shared.userdir, 'images', `full_[${this.identifier(card)}].jpg`)
      if (fs.existsSync(fileHQ) && this.isImage(fileHQ)) return fileHQ
      if (fs.existsSync(file) && this.isImage(file)) return file

      // a foil is the plain artwork with the overlay, so the cached plain
      // image is enough and nothing has to be downloaded again
      if (card.foil) {
        const plain = path.join(shared.userdir, 'images', `${preview ? 'preview' : 'full'}_[${card.edition}.${card.number}.${card.language}].jpg`)
        if (fs.existsSync(plain) && this.isImage(plain)) {
          fs.mkdirSync(path.dirname(file), { recursive: true })
          fs.writeFileSync(file, this.foil(plain))
          return file
        }
      }
    }

    const [artwork] = await this.artwork(card, preview, false, force)

    const imagesDir = path.join(shared.userdir, 'images')
    fs.mkdirSync(imagesDir, { recursive: true })

    if (card.foil) {
      fs.writeFileSync(file, this.foil(artwork))
    } else if (artwork !== file) {
      fs.copyFileSync(artwork, file)
    }

    // never hand out an empty or foreign file, the caller copies it into the collection
    if (!this.isImage(file)) {
      try { fs.rmSync(file) } catch (err) {}
      throw new Error(`Invalid image for ${this.identifier(card)}`)
    }

    return file
  }

  // blend the foil overlay onto the card, nativeImage decodes and encodes faster than a pixel library
  foil (artwork) {
    const base = nativeImage.createFromPath(artwork)
    if (base.isEmpty()) throw new Error(`Could not read image ${artwork}`)

    const size = base.getSize()
    const overlayFile = path.join(__dirname, '..', '..', 'assets', 'cards', 'foil.png')
    const overlay = nativeImage.createFromPath(overlayFile)
      .resize({ width: size.width, height: size.height })

    const bottom = base.toBitmap()
    const top = overlay.toBitmap()

    if (top.length !== bottom.length) throw new Error(`Foil overlay does not match ${artwork}`)

    for (let i = 0; i < bottom.length; i += 4) {
      // nativeImage bitmaps are premultiplied, so the opacity scales color and alpha alike
      const alpha = top[i + 3] / 255 * 0.4

      bottom[i] = Math.round(bottom[i] * (1 - alpha) + top[i] * 0.4)
      bottom[i + 1] = Math.round(bottom[i + 1] * (1 - alpha) + top[i + 1] * 0.4)
      bottom[i + 2] = Math.round(bottom[i + 2] * (1 - alpha) + top[i + 2] * 0.4)
    }

    return nativeImage.createFromBitmap(bottom, { width: size.width, height: size.height }).toJPEG(95)
  }

  notifier (info, card, preview) {
    if (preview) return

    const small = info.downloaded > 0 && `${shared.unit(info.downloaded)} of ${shared.unit(info.size)}`
    const identifier = this.identifier(card)
    const remaining = info.queue.tasks.length

    if (remaining > 1) {
      shared.popup(i18n.t('popup.downloadImage'), `[${identifier}]`, i18n.t('popup.queue', info.queue.tasks.length), info.percent)
    } else {
      shared.popup(i18n.t('popup.downloadImage'), `[${identifier}]`, small, info.percent)
    }
  }

  async artwork (card, preview, fallback, force) {
    const file = path.join(shared.userdir, 'images', `${preview ? 'preview' : 'full'}_[${card.edition}.${card.number}.${card.language}].jpg`)

    if (!force) {
      const fileHQ = path.join(shared.userdir, 'images', `full_[${card.edition}.${card.number}.${card.language}].jpg`)
      if (fs.existsSync(fileHQ) && this.isImage(fileHQ)) return [fileHQ, fallback]
      if (fs.existsSync(file) && this.isImage(file)) return [file, fallback]
    }

    let language = fallback ? 'en' : card.language

    // scryfall locales are different to the printed ones
    language = language === 'sp' ? 'es' : language
    language = language === 'jp' ? 'ja' : language
    language = language === 'kr' ? 'ko' : language
    language = language === 'cs' ? 'zhs' : language
    language = language === 'ct' ? 'zht' : language

    const size = preview ? 'small' : 'border_crop'
    const url = `https://api.scryfall.com/cards/${card.edition}/${card.number}/${language}?format=image&version=${size}`

    await downloader.queue(
      url, file, (info) => { this.notifier(info, card, preview) }, force, preview ? 'scryfall_preview' : 'scryfall_image'
    )

    if (fs.existsSync(file) && this.isImage(file)) { return [file, fallback] }

    if (!fallback) {
      const [fallbackFile, fallbackState] = await this.artwork(card, preview, true, force)
      return [fallbackFile, fallbackState]
    }

    return [await this.backside(), fallback]
  }

  async find (folder, base) {
    base = base || folder
    folder = path.relative(base, folder) || '.'

    const list = {}
    list[folder] = []

    for (const file of fs.readdirSync(path.join(base, folder))) {
      const fsurl = path.join(base, folder, file)
      const stat = fs.statSync(fsurl)
      const mtime = stat.mtime.getTime()

      // handle hidden files and folders
      if (file.length > 1 && file.startsWith('.')) {
        continue
      } else if (stat.isDirectory()) {
        const cards = await this.find(fsurl, base)
        Object.assign(list, cards)
        continue
      }

      // parse filenames and detect cards
      const parse = file.match(/(.*?) ?\[(.*)\]/i)
      if (parse && parse[2]) {
        const name = parse[1] === '' ? 'Unknown' : parse[1]
        const meta = parse[2].split('.')

        // don't proceed on invalid files'
        if (!meta[0] || !meta[1] || !meta[2]) { continue }

        // push card data
        list[folder].push({
          name: name.replaceAll('|', '/'),

          edition: meta[0],
          number: meta[1],
          language: meta[2],
          foil: meta[3] !== undefined,

          collection: base,
          folder,
          file,
          mtime,

          fsurl
        })
      }
    }

    return list
  }

  async delete (card) {
    if (card.fsurl && fs.existsSync(card.fsurl)) {
      fs.unlinkSync(card.fsurl)
    }
  }

  async write (card, keepImage, force) {
    /* ignore invalid cards */
    if (!card.collection || !card.folder) return

    await queue.add('filesystem', async () => {
      /* get the preferred filename for the card */
      const [, fsurl] = await this.filename(card)
      const identifier = this.identifier(card)

      /* create required directories */
      fs.mkdirSync(path.dirname(fsurl), { recursive: true })

      /* check if the card is an existing one */
      if (card.fsurl && fs.existsSync(card.fsurl)) {
        /* move or update existing card */
        shared.popup(i18n.t(keepImage ? 'popup.moveCard' : 'popup.updateCard'), `[${identifier}]`)
        fs.renameSync(card.fsurl, fsurl)

        /* update image */
        if (!keepImage) fs.copyFileSync(await this.image(card, false, force), fsurl)
      } else if (card.image) {
        /* write imagedata from json object to fsurl */
        shared.popup(i18n.t('popup.writeCard'), `[${identifier}]`)
        const fd = fs.openSync(fsurl, 'w')
        fs.writeSync(fd, card.image)
        fs.closeSync(fd)

        delete card.image
      } else {
        /* create a new card on the new location/filename */
        shared.popup(i18n.t('popup.addCard'), `[${identifier}]`)
        const image = await this.image(card)
        fs.copyFileSync(image, fsurl)
      }

      // update card file data
      card.mtime = Date.now()
      card.fsurl = fsurl
    })

    return card
  }

  async mkdir (collection, folder) {
    fs.mkdirSync(path.join(collection, folder), { recursive: true })
  }
}

module.exports = new Filesystem()
