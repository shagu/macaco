import { html, css } from '../widgets/m-template.js'

export default class UIWindowLibrary extends HTMLElement {
  static shadow = null

  static template = html`
    <div id='container-box'>
      <input type='text' id='folder-input' value="${macaco.t('library.newFolder')}"/>
      <hr/>
      <div id="folders"></div>
    </div>

    <div id='sets-box'>
      <input type='text' id='set-filter' placeholder="${macaco.t('library.filterSets')}"/>
      <hr/>
      <div id="setlist"></div>
    </div>
  `

  static style = css`
    :host {
      display: block;

      /* one width for both lists, the scrollbar is part of it */
      width: 280px;
      box-sizing: border-box;
      background: var(--surface-sidebar);
      color: var(--font-normal);

      /* swap the whole palette of this subtree, a theme can make sidebars dark */
      --font-dark: var(--sidebar-font-dark);
      --font-normal: var(--sidebar-font-normal);
      --font-light: var(--sidebar-font-light);
      --border-dark: var(--sidebar-border-dark);
      --border-normal: var(--sidebar-border-normal);
      --border-light: var(--sidebar-border-light);
      --widget-dark: var(--sidebar-widget-dark);
      --widget-normal: var(--sidebar-widget-normal);
      --widget-light: var(--sidebar-widget-light);
      --color-hover: var(--sidebar-color-hover);
      --color-select: var(--sidebar-color-select);
      --color-accent: var(--sidebar-color-accent);
      --color-notify: var(--sidebar-color-notify);
    }

    hr {
      height: 1px;
      background-color: var(--border-light);
      border: none;
      margin: 5px;
    }

    #container-box {
      padding: 5px;
      max-width: 550px;
    }

    #folder-input {
      display: block;
      box-sizing: border-box;
      cursor: default;

      margin: 1px;
      padding: 6px;
      text-overflow: ellipsis;
      border: var(--border-width) var(--surface-sidebar) solid;
      background-color: var(--surface-sidebar);
      color: var(--font-normal);
      border-radius: var(--radius-sm);

      width: Calc(100% - 2px);
    }

    #sets-box {
      display: none;
      padding: 5px;
    }

    #set-filter {
      display: block;
      box-sizing: border-box;

      margin: 1px;
      padding: 6px;
      border: var(--border-width) var(--border-normal) solid;
      background: var(--widget-normal);
      color: var(--font-normal);
      border-radius: var(--radius-sm);

      width: Calc(100% - 2px);
    }

    #setlist div {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px;

      margin: 1px;
      padding: 6px;
      border: var(--border-width) var(--surface-sidebar) solid;
      border-radius: var(--radius-sm);
      cursor: pointer;
      white-space: nowrap;
    }

    /* the list width bounds the text, long names are cut with an ellipsis */
    #setlist .name {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    #setlist div:hover {
      background: var(--color-hover);
      border-color: var(--color-hover);
    }

    #setlist div.active {
      background: var(--color-select);
      border-color: var(--color-select);
    }

    #setlist .count {
      color: var(--font-dark);
    }

    #folder-input:hover {
      background: var(--color-hover);
      border-color: var(--color-hover);
    }

    #folder-input.active {
      background: var(--widget-normal);
      border-color: var(--color-notify);
      cursor: text;
      outline: none;
      color: var(--font-normal);
    }
  `

  dom = {}
  folders = []
  sets = []
  contents = {}
  counts = {}
  dragging = false

  constructor () {
    super()

    this.shadow = this.attachShadow({ mode: 'open' })
    this.shadow.adoptedStyleSheets = [this.constructor.style]
    this.shadow.append(document.importNode(this.constructor.template, true))

    for (const e of this.shadow.querySelectorAll('*')) {
      if (e.id) this.dom[e.id] = this.shadow.getElementById(e.id)
    }

    this.dom['container-box'].style.display = 'none'

    this.dom['container-box'].oncontextmenu = (ev) => {
      ev.preventDefault()
      if (macaco.mode !== 'collection') return
      macaco.events.invoke('set-context-menu', { kind: 'library', x: ev.clientX, y: ev.clientY })
    }

    // the context menus seed the input with the parent folder
    macaco.events.register('library-new-folder', (ev, folder) => {
      const input = this.dom['folder-input']
      input.focus()
      input.value = folder && folder !== '.' ? `${folder}/` : ''
    })

    this.dom['folder-input'].onfocus = (e) => {
      this.dom['folder-input'].classList.add('active')
      this.dom['folder-input'].value = ''
    }

    this.dom['folder-input'].onblur = (e) => {
      this.dom['folder-input'].classList.remove('active')
      this.dom['folder-input'].value = macaco.t('library.newFolder')
      this.dom['folder-input'].blur()
    }

    this.dom['folder-input'].onkeydown = (e) => {
      if (e.key === 'Enter') {
        const folder = this.dom['folder-input'].value
        macaco.ipc.invoke('create-new-folder', folder)
        this.dom['folder-input'].onblur(e)
      }

      if (e.key === 'Escape') {
        this.dom['folder-input'].onblur(e)
      }
    }

    macaco.events.register('update-statistics-folder', (ev, counts) => {
      this.counts = counts || {}
      this.applyCounts()
    })

    macaco.events.register('update-settings', (ev, settings) => this.renderFolders())

    // empty folders only show up while a card is on its way to one
    macaco.events.register('set-dragging', (ev, state) => {
      if (this.dragging === state) return

      this.dragging = state
      this.renderFolders()
    })

    macaco.events.register('update-collection-folder', (ev, folder) => {
      for (const element of this.folders) {
        if (folder === element.path) {
          element.dom.folder.classList.add('active')
        } else {
          element.dom.folder.classList.remove('active')
        }

        // detect recent change
        if (macaco.collection.diff.includes(element.path)) {
          element.dom.folder.classList.add('recent')
        } else {
          element.dom.folder.classList.remove('recent')
        }
      }
    })

    this.dom['set-filter'].oninput = () => this.renderSets()

    macaco.events.register('update-sets-list', (ev, list) => {
      this.sets = list || []
      this.renderSets()
    })

    macaco.events.register('update-mode', (ev, mode) => {
      const sets = mode === 'sets'

      this.dom['sets-box'].style.display = sets ? 'block' : 'none'
      this.dom['container-box'].style.display = sets ? 'none' : 'block'

      if (sets) this.renderSets()
    })

    macaco.events.register('update-collection-contents', (ev, contents) => {
      this.contents = contents

      if (macaco.mode === 'collection') this.dom['container-box'].style.display = 'block'

      this.renderFolders()
    })
  }

  renderFolders () {
    this.dom.folders.innerHTML = ''
    this.folders = []

    for (const [path, cards] of Object.entries(this.contents)) {
      // the collection root is the way back up and always stays, even without cards
      if (path !== '.' && !cards.length && !this.dragging && !macaco.settings.emptyFolders) continue

      const element = document.createElement('ui-window-library-folder')
      element.cards = cards
      element.path = path
      this.dom.folders.appendChild(element)
      this.folders.push(element)
    }

    this.applyCounts()
  }

  applyCounts () {
    for (const element of this.folders) {
      const real = element.cards.length > 0 ? element.cards.length : ''
      const filtered = this.counts[element.path] ? this.counts[element.path] : 0

      if (filtered <= 0 || filtered === real) {
        element.dom.count.innerHTML = `${real}`
      } else {
        element.dom.count.innerHTML = `${real} [<b>${filtered}</b>]`
      }
    }
  }

  // one row per edition of the database, with the owned count
  renderSets () {
    const needle = this.dom['set-filter'].value.trim().toLowerCase()
    const list = this.dom.setlist

    list.innerHTML = ''

    for (const set of this.sets) {
      if (needle && !set.name.toLowerCase().includes(needle) && !set.edition.toLowerCase().includes(needle)) continue

      const row = document.createElement('div')
      row.className = macaco.sets.edition === set.edition ? 'active' : ''

      const name = document.createElement('span')
      name.className = 'name'
      name.textContent = `${set.edition}: ${set.name}`
      row.title = `${set.edition}: ${set.name}`

      const count = document.createElement('span')
      count.className = 'count'
      count.textContent = `${set.owned}/${set.count}`

      row.appendChild(name)
      row.appendChild(count)
      row.onclick = (ev) => macaco.events.invoke('sets-select-set', set.edition)

      list.appendChild(row)
    }
  }
}

customElements.define('ui-window-library', UIWindowLibrary)
