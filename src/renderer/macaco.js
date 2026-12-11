const macaco = {
  icons:
    require('../../assets/svg-icons.js'),

  filter:
    require('./filter.js'),

  /* the set browser keeps its own filter, so switching modes does not leak criteria */
  collectionFilter:
    require('./filter.js'),

  setsFilter:
    new (require('./filter.js').constructor)(),

  statistics:
    require('./statistics.js'),

  events:
    require('./events.js'),

  cards:
    require('../shared/card.js'),

  sets:
    require('./sets.js'),

  languages:
    require('../shared/languages.js'),

  locale:
    require('../shared/locale/index.js'),

  themes:
    require('../shared/themes.js'),

  settings: window.macacoSettings || {
    path: '',
    language: 'de',
    currency: 'eur',
    uiLanguage: 'en',
    theme: 'rounded',
    darkMode: 'auto',
    emptyFolders: true
  },

  t: (key, ...args) => {
    return macaco.locale.translate(macaco.settings.uiLanguage, key, ...args)
  },

  collection: {
    path: '',
    contents: {},
    selection: [],
    folder: '.',
    diff: [],
    anchor: null
  },

  combine: 'id',

  mode: 'collection',

  // the grid groups identical cards under this key, one card element per identity
  identity: (card) => {
    return macaco.cards.identity(card, macaco.combine)
  },

  // shadow dom retargets activeElement to the host, so ask the event path
  isTyping: (event) => {
    return event.composedPath().some((element) => {
      if (!element.tagName) return false
      return ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName) || element.isContentEditable
    })
  },

  getLocale: (card, entry) => {
    // try requested language
    if (card.language && card.metadata?.locales?.[card.language]?.[entry]) {
      return card.metadata.locales[card.language][entry]
    }
    // fallback to english locale
    if (card.metadata?.locales?.en?.[entry]) {
      return card.metadata.locales.en[entry]
    }
    // final fallback: raw metadata field (always available from mtgjson)
    if (card.metadata?.[entry]) {
      return card.metadata[entry]
    }
    return ''
  },

  getTextHtml: (str) => {
    if (!str) return ''

    // escape special characters
    str = str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')

    // remove multicolor icon slash-separator
    const micons = /{(.+?)\/(.+?)}/gi
    str = str.replace(micons, '{$1$2}')

    // convert mana icons to html images
    const icons = /{(.+?)}/gi
    str = str.replace(icons, "<img src='../../assets/mana/$1.png' alt='$1'>")

    // turn every text in brackets small
    const small = /\((.+?)\)/gi
    str = str.replace(small, '<small><i>($1)</i></small>')

    // add a vertical spacer on each line-break
    str = str.replaceAll('\n', "<div class='vspacer'></div>")
    return str
  },

  /* ipc event system: main <=> renderer */
  ipc: {
    register: (ev, callback) => {
      macaco.ipc.on = macaco.ipc.on || {}
      macaco.ipc.on[ev] = macaco.ipc.on[ev] || []
      macaco.ipc.on[ev].push(callback)
    }
  }
}

/* setters */
macaco.events.register('set-collection-folder', (ev, folder) => {
  macaco.collection.folder = folder || macaco.collection.folder
  macaco.events.invoke('update-collection-folder', macaco.collection.folder)
})

macaco.events.register('set-collection-selection', (ev, selection) => {
  macaco.collection.selection = selection
  macaco.collection.anchor = null
  macaco.events.invoke('update-collection-selection', selection)
})

macaco.events.register('set-collection-view', (ev) => {
  if (macaco.mode !== 'collection') return

  let files = macaco.collection.contents[macaco.collection.folder]
  if (!files) return

  // scan for card duplicates
  const duplicates = { }
  for (const card of files) {
    const id = macaco.identity(card)

    if (!duplicates[id]) {
      duplicates[id] = [card]
    } else {
      duplicates[id].push(card)
    }
  }

  // attach card count to each card (required for sorting)
  for (const [, cards] of Object.entries(duplicates)) {
    for (const card of cards) {
      card.count = cards.length
    }

    cards[0]._similar = cards
  }

  // filter and sort all cards in files
  files = macaco.filter.view(files)

  // build a list of sorted card clusters
  const view = []
  for (const card of files) {
    if (card._similar) {
      const cluster = card._similar
      delete card._similar
      view.push(cluster)
    }
  }

  macaco.events.invoke('update-collection-view', view)
})

let filterTimer = 0

macaco.events.register('set-filter', (ev, entry, value, state) => {
  macaco.filter.set(entry, value, state)

  // a keystroke rebuilds the whole grid and the folder statistics, so wait for a pause.
  // the filter state above is always current, only the rebuild is deferred
  if (entry === 'text') {
    clearTimeout(filterTimer)
    filterTimer = setTimeout(() => {
      macaco.events.invoke('update-filter', macaco.filter, entry)
    }, 200)
    return
  }

  // a tag change rebuilds right away and with the current text, a pending text rebuild is obsolete
  clearTimeout(filterTimer)
  macaco.events.invoke('update-filter', macaco.filter, entry)
})

macaco.events.register('set-mode', (ev, mode) => {
  if (macaco.mode === mode) return

  macaco.mode = mode

  // every mode has its own filter state and its own selection
  macaco.filter = mode === 'sets' ? macaco.setsFilter : macaco.collectionFilter
  macaco.collection.selection = []
  macaco.events.invoke('update-collection-selection', [])

  macaco.events.invoke('update-mode', mode)
  macaco.events.invoke('update-filter', macaco.filter)

  if (mode === 'sets') macaco.sets.load()
})

/* set browser bindings */
macaco.events.register('sets-select-set', (ev, edition) => {
  macaco.sets.select(edition)
})

macaco.events.register('sets-select-card', (ev, card) => {
  macaco.sets.selected = card
  macaco.events.invoke('update-sets-selection', card)
})

macaco.events.register('sets-filter', (ev, filter) => {
  macaco.sets.setFilter(filter)
})

let setsTimer = 0

macaco.events.register('sets-search', (ev, query) => {
  clearTimeout(setsTimer)
  setsTimer = setTimeout(() => macaco.sets.search(query), 250)
})

macaco.events.register('update-filter', (ev, filter, entry) => {
  if (macaco.mode === 'sets') macaco.sets.refresh()
})

macaco.events.register('set-combine', (ev, state) => {
  macaco.combine = state
  macaco.events.invoke('update-combine', macaco.combine)
})

macaco.events.register('set-statistics-selection', (ev, cards) => {
  const statistics = macaco.statistics.read(cards, 'Selection')
  macaco.events.invoke('update-statistics-selection', statistics)
})

macaco.events.register('set-statistics-view', (ev, view) => {
  if (macaco.mode !== 'collection') return

  const statistics = macaco.statistics.read(macaco.collection.contents[macaco.collection.folder], macaco.collection.folder)
  macaco.events.invoke('update-statistics-view', statistics)
})

macaco.events.register('set-statistics-contents', (ev, contents) => {
  let statistics = false
  for (const [, cards] of Object.entries(contents)) {
    statistics = macaco.statistics.read(cards, 'Collection', statistics)
    statistics.folders += 1
  }

  macaco.events.invoke('update-statistics-contents', statistics)
})

macaco.events.register('set-statistics-folder', (ev, view) => {
  if (macaco.mode !== 'collection') return

  const folders = {}

  for (const [folder, files] of Object.entries(macaco.collection.contents)) {
    folders[folder] = macaco.filter.view(files).length
  }

  macaco.events.invoke('update-statistics-folder', folders)
})

/* bind events to setters: collection updates */
macaco.events.bind('update-collection-folder', 'set-collection-view')
macaco.events.bind('update-filter', 'set-collection-view')
macaco.events.bind('update-combine', 'set-collection-view')

/* bind events to setters: statistic updates */
macaco.events.bind('update-filter', 'set-statistics-folder')
macaco.events.bind('update-collection-contents', 'set-statistics-folder')
macaco.events.bind('update-collection-contents', 'set-statistics-contents')
macaco.events.bind('update-collection-view', 'set-statistics-view')
macaco.events.bind('update-collection-selection', 'set-statistics-selection')

/* external ipc events */
macaco.ipc.register('update-collection', (ev, path, contents, diff) => {
  // update and reset recent updates
  macaco.collection.diff = diff || []
  setTimeout(() => {
    if (macaco.collection.diff === diff) {
      macaco.collection.diff = []
    }
  }, 1000)

  // detect library change
  const changed = macaco.collection.path !== path

  // set collection variables
  macaco.collection.path = path
  macaco.collection.contents = contents

  // send update events
  macaco.events.invoke('update-collection-path', path)
  macaco.events.invoke('update-collection-contents', contents)

  // reset folder on library change
  macaco.events.invoke('set-collection-folder', changed && '.')

  // reset non-empty selections after collection updates
  if (macaco.collection.selection.length === 0) return
  macaco.events.invoke('set-collection-selection', [])
})
