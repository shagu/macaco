const electron = require('electron')
const path = require('path')
const shared = require('./shared.js')
const collection = require('./collection.js')
const metadata = require('./metadata.js')
const filesystem = require('./filesystem.js')
const cardutil = require('../shared/card.js')
const settings = require('./settings.js')
const theme = require('./theme.js')
const i18n = require('./i18n.js')

// mark printings the collection owns and point them at their image file
const decorate = (cards) => {
  const owned = collection.printings()
  const language = settings.read().language
  const currency = settings.read().currency

  return cards.map((card) => {
    const match = owned.get(`${card.edition.toLowerCase()}.${String(card.number).toLowerCase()}`)
    const query = { edition: card.edition.toLowerCase(), number: String(card.number).toLowerCase(), language, foil: false }
    const full = match ? null : filesystem.cachedImage(query, false)
    const preview = match ? null : filesystem.cachedImage(query, true)

    return {
      ...card,
      owned: !!match,
      // the thumbnail keeps the small variant, present means the full one exists
      image: match ? match.fsurl : full || preview,
      cached: !!full,
      metadata: {
        name: card.name,
        cmc: card.cmc,
        rarity: card.rarity,
        color: card.color,
        types: card.types,
        prices: card.prices,
        price: cardutil.price(card.prices, false, currency)
      }
    }
  })
}

class Ipc {
  async windowMinimize (event) {
    const window = electron.BrowserWindow.fromWebContents(event.sender)
    if (window) window.minimize()
  }

  async windowMaximize (event) {
    const window = electron.BrowserWindow.fromWebContents(event.sender)
    if (!window) return

    window.isMaximized() ? window.unmaximize() : window.maximize()
  }

  async windowClose (event) {
    const window = electron.BrowserWindow.fromWebContents(event.sender)
    if (window) window.close()
  }

  async setCollection (event, folder, remember) {
    if (!folder) {
      // show open dialog if folder is not set
      const result = await electron.dialog.showOpenDialog({
        properties: ['openDirectory', 'createDirectory']
      })

      if (!result.filePaths || result.canceled) return
      folder = result.filePaths[0]
    }

    // reload collection
    await collection.set(folder)

    // opening alone never becomes the standard collection, the settings
    // dialog passes remember when the user picks the folder there
    if (remember) settings.write({ ...settings.read(), path: collection.folder })

    // notify frontend
    shared.window.webContents.send('update-collection', collection.folder, collection.collection)
  }

  // pin the currently open collection as the standard one, from the settings
  async setDefaultCollection (event, ...args) {
    if (!collection.folder) return settings.read()
    return settings.write({ ...settings.read(), path: collection.folder })
  }

  async getSettings (event, ...args) {
    return settings.read()
  }

  async setSettings (event, values, ...args) {
    // the collection path is only written by setCollection and setDefaultCollection
    const current = settings.read()
    const updated = settings.write({
      ...current,
      language: values.language,
      currency: values.currency,
      uiLanguage: values.uiLanguage,
      theme: values.theme || current.theme,
      darkMode: ['light', 'dark', 'auto'].includes(values.darkMode) ? values.darkMode : current.darkMode,
      emptyFolders: !!values.emptyFolders
    })

    // the native scheme follows the chosen theme and mode
    theme.apply(updated.theme, updated.darkMode)

    // only the card language and the currency change every card, a theme or
    // an empty-folder toggle is renderer side and must not rescan the library
    const rescan = values.language !== current.language || values.currency !== current.currency

    if (collection.folder && rescan) {
      await collection.set(collection.folder, true)
      shared.window.webContents.send('update-collection', collection.folder, collection.collection)
    }

    return updated
  }

  async reloadCollection (event, ...args) {
    // reload collection
    await collection.set(collection.folder, true)

    // notify frontend
    shared.window.webContents.send('update-collection', collection.folder, collection.collection)
  }

  async setCardPreview (event, card, ...args) {
    // get preview card and send back to frontend
    const preview = await collection.preview(card)
    shared.window.webContents.send('update-card-preview', card, preview)
  }

  async setCardFolder (event, card, folder, ...args) {
    // convert to array if a single card is found
    const cards = Array.isArray(card) ? card : [card]

    // move collection cards
    for (const card of cards) {
      card.folder = folder
      await collection.write(card, true)
    }

    // notify frontend about collection changes
    shared.window.webContents.send('update-collection', collection.folder, collection.collection)
  }

  async deleteCard (event, card, ...args) {
    // convert to array if a single card is found
    const cards = Array.isArray(card) ? card : [card]

    // delete each card in list
    for (const card of cards) {
      await collection.delete(card)
    }

    // notify frontend about collection changes
    shared.window.webContents.send('update-collection', collection.folder, collection.collection)
  }

  async addUpdateCard (event, card, ...args) {
    // skip empty or invalid card
    if (!card || !card.edition || !card.number || !card.language) return

    // add new card or update card in collection
    const newCard = await collection.write(card)

    // create card preview object
    const previewCard = structuredClone(newCard)
    previewCard.preview = card.fsurl
    previewCard.fsurl = undefined

    // send update events to frontend
    shared.window.webContents.send('update-collection', collection.folder, collection.collection, [card.fsurl])
    shared.window.webContents.send('update-card-preview', previewCard, previewCard)
  }

  async metadataSets (event, ...args) {
    const sets = await metadata.sets()
    const owned = collection.ownedCounts()

    return sets.map((set) => ({ ...set, owned: owned[set.edition.toLowerCase()] || 0 }))
  }

  // one card with resolved locale text and prices, for the preview panel
  async metadataCard (event, edition, number, ...args) {
    const card = { edition, number, language: settings.read().language, foil: false }
    const data = await metadata.query(card)
    const match = collection.printings().get(`${edition.toLowerCase()}.${String(number).toLowerCase()}`)
    const locale = (data.locales && data.locales[card.language]) || {}

    const variants = collection.variants(edition, number)

    return {
      name: locale.name || data.name || '',
      type: locale.type || data.type || '',
      text: locale.text || data.text || '',
      flavor: locale.flavor || data.flavor || '',
      rarity: data.rarity || '',
      mana: data.mana || '',
      prices: data.prices || [],
      owned: !!match,
      image: match ? match.fsurl : null,
      variants
    }
  }

  // fetch the image of a card the collection does not own, only into the cache
  async downloadSetImages (event, edition, ...args) {
    collection.downloadSet(event.sender, edition)
    return true
  }

  // fetch the image of a card into the cache, the grid uses the small
  // variant while the preview panel asks for the full size one
  async metadataImage (event, edition, number, full, ...args) {
    const card = { edition, number, language: settings.read().language, foil: false }
    card.metadata = await metadata.query(card)

    return filesystem.image(card, !full)
  }

  async metadataSetCards (event, edition, ...args) {
    return decorate(await metadata.cards(edition))
  }

  async metadataSearch (event, query, ...args) {
    return decorate(await metadata.search(query))
  }

  async cacheList (event, ...args) {
    return collection.cacheEntries()
  }

  async cacheCheck (event, ...args) {
    return collection.imageCheck()
  }

  async cacheDelete (event, names, ...args) {
    collection.cacheDelete(names)
    return collection.cacheEntries()
  }

  async downloadImages (event, cards, ...args) {
    await collection.downloadImages(cards)
    shared.window.webContents.send('update-collection', collection.folder, collection.collection)
  }

  async createNewFolder (event, folder, ...args) {
    await collection.mkdir(folder)
    shared.window.webContents.send('update-collection', collection.folder, collection.collection, [folder])
  }

  async reloadMetadata (event, forced, ...args) {
    await collection.metadata(forced)
    shared.window.webContents.send('update-collection', collection.folder, collection.collection)
  }

  async importTextFile (event, folder) {
    // electron does not report the chosen filter, the file decides below
    const dialogOptions = {
      properties: ['openFile'],
      filters: [
        { name: i18n.t('dialog.macacoTextFile'), extensions: ['txt'] },
        { name: i18n.t('dialog.deckstatsTextFile'), extensions: ['dec', 'txt'] },
        { name: i18n.t('dialog.manaboxTextFile'), extensions: ['txt'] },
        { name: i18n.t('dialog.delverFiles'), extensions: ['dlens.bin', 'dlens', 'sqlite'] },
        { name: i18n.t('dialog.allFiles'), extensions: ['*'] }
      ]
    }

    const result = await electron.dialog.showOpenDialog(dialogOptions)
    if (!result.filePaths || result.canceled) return
    const file = result.filePaths[0]

    // reload collection
    if (/\.(dlens\.bin|dlens|sqlite)$/i.test(file)) {
      await collection.importDelver(file)
    } else {
      await collection.importTextFile(file, folder)
    }

    // notify frontend
    shared.window.webContents.send('update-collection', collection.folder, collection.collection)
  }

  async exportTextFile (event, contents) {
    // electron does not report the chosen filter, the file name decides
    const result = await electron.dialog.showSaveDialog({
      defaultPath: 'collection.txt',
      filters: [
        { name: i18n.t('dialog.macacoTextFile'), extensions: ['txt'] },
        { name: i18n.t('dialog.deckstatsTextFile'), extensions: ['dec', 'txt'] },
        { name: i18n.t('dialog.manaboxTextFile'), extensions: ['txt'] }
      ]
    })

    if (!result.filePath || result.canceled) return

    if (/deckstats/i.test(path.basename(result.filePath))) {
      await collection.exportDeckstats(result.filePath, contents)
    } else if (/manabox/i.test(path.basename(result.filePath))) {
      await collection.exportManabox(result.filePath, contents)
    } else {
      await collection.exportTextFile(result.filePath, contents)
    }
  }

  register () {
    electron.ipcMain.handle('window-minimize', this.windowMinimize)
    electron.ipcMain.handle('window-maximize', this.windowMaximize)
    electron.ipcMain.handle('window-close', this.windowClose)

    electron.ipcMain.handle('reload-metadata', this.reloadMetadata)

    electron.ipcMain.handle('set-collection', this.setCollection)
    electron.ipcMain.handle('set-default-collection', this.setDefaultCollection)
    electron.ipcMain.handle('reload-collection', this.reloadCollection)

    electron.ipcMain.handle('set-card-preview', this.setCardPreview)
    electron.ipcMain.handle('set-card-folder', this.setCardFolder)

    electron.ipcMain.handle('metadata-sets', this.metadataSets)
    electron.ipcMain.handle('metadata-card', this.metadataCard)
    electron.ipcMain.handle('metadata-image', this.metadataImage)
    electron.ipcMain.handle('download-set-images', this.downloadSetImages)
    electron.ipcMain.handle('metadata-set-cards', this.metadataSetCards)
    electron.ipcMain.handle('metadata-search', this.metadataSearch)
    electron.ipcMain.handle('cache-list', this.cacheList)
    electron.ipcMain.handle('cache-check', this.cacheCheck)
    electron.ipcMain.handle('cache-delete', this.cacheDelete)
    electron.ipcMain.handle('download-images', this.downloadImages)
    electron.ipcMain.handle('delete-card', this.deleteCard)
    electron.ipcMain.handle('add-update-card', this.addUpdateCard)
    electron.ipcMain.handle('create-new-folder', this.createNewFolder)

    electron.ipcMain.handle('import-textfile', this.importTextFile)
    electron.ipcMain.handle('export-textfile', this.exportTextFile)

    // the preload reads this before the page scripts run
    electron.ipcMain.on('get-settings-sync', (event) => {
      event.returnValue = settings.read()
    })

    electron.ipcMain.handle('get-settings', this.getSettings)
    electron.ipcMain.handle('set-settings', this.setSettings)
  }
}

module.exports = new Ipc()
