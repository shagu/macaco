import { html, css } from '../widgets/m-template.js'

export default class UIWindowContext extends HTMLElement {
  static shadow = null

  static template = html`
    <div id="backdrop"></div>
    <div id="menu"></div>
  `

  static style = css`
    :host {
      display: none;

      position: fixed;
      inset: 0;

      z-index: 96;
    }

    #backdrop {
      position: absolute;
      inset: 0;
    }

    #menu {
      position: fixed;
      display: flex;
      flex-direction: column;

      width: max-content;
      min-width: 200px;
      max-height: min(70vh, 560px);
      overflow-y: auto;

      background: var(--surface-panel);
      border: var(--border-width) var(--border-normal) solid;
      border-radius: var(--radius);
      box-shadow: var(--shadow);
      backdrop-filter: var(--blur);

      padding: 4px;
      animation: context-in 0.08s ease-out;
    }

    @keyframes context-in {
      from { opacity: 0; }
    }

    /* flat rows instead of stacked bordered buttons, hover marks the target */
    .entry {
      appearance: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;

      width: 100%;
      box-sizing: border-box;
      margin: 0;
      padding: 6px 10px;

      border: none;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--font-normal);
      font: inherit;
      text-align: left;
      white-space: nowrap;
      cursor: default;
    }

    .entry:hover:not(:disabled) {
      background: var(--color-hover);
    }

    .entry:active:not(:disabled) {
      background: var(--color-select);
    }

    .entry:disabled {
      color: var(--font-dark);
    }

    .entry .arrow {
      color: var(--font-dark);
      font-size: 10px;
    }

    .head {
      padding: 6px 10px 2px;
      color: var(--font-dark);
      font-size: small;
      white-space: nowrap;
    }

    .sep {
      height: 1px;
      margin: 4px 8px;
      background: var(--border-light);
    }
  `

  dom = {}
  state = null

  entry (label, run, close = true, arrow = false, disabled = false) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'entry'
    button.disabled = disabled
    button.innerHTML = label

    if (arrow) {
      const mark = document.createElement('span')
      mark.className = 'arrow'
      mark.innerText = '▸'
      button.appendChild(mark)
    }

    button.onclick = (ev) => {
      ev.stopPropagation()
      run()
      if (close) this.hide()
    }

    this.dom.menu.appendChild(button)
  }

  head (text) {
    if (!text) return

    const element = document.createElement('div')
    element.className = 'head'
    element.innerText = text
    this.dom.menu.appendChild(element)
  }

  separator () {
    const element = document.createElement('div')
    element.className = 'sep'
    this.dom.menu.appendChild(element)
  }

  show (state) {
    this.state = state
    this.dom.menu.innerHTML = ''

    if (state.kind === 'folder') {
      const root = (state.absolute || '').split('/').filter(Boolean).pop()
      this.head(state.folder === '.' ? root : state.folder)
      this.entry(macaco.t('context.openFolder'), () => macaco.events.invoke('set-collection-folder', state.folder))
      this.entry(macaco.t('context.newSubfolder'), () => macaco.events.invoke('library-new-folder', state.folder))
      this.entry(macaco.t('context.copyPath'), () => {
        navigator.clipboard.writeText(state.absolute || state.folder).catch(() => {})
      })
    } else if (state.kind === 'library') {
      this.entry(macaco.t('context.newFolder'), () => macaco.events.invoke('library-new-folder', ''))
      this.entry(macaco.t('context.openCollection'), () => macaco.ipc.invoke('set-collection'))
      this.entry(macaco.t('context.reload'), () => macaco.ipc.invoke('reload-collection'))
    } else if (state.kind === 'content') {
      const list = macaco.collection.contents[macaco.collection.folder] || []
      this.entry(macaco.t('context.selectAll'), () => {
        macaco.collection.selection = [...list]
        macaco.events.invoke('update-collection-selection', macaco.collection.selection)
      }, true, false, !list.length)
      this.separator()
      this.entry(macaco.t('context.newFolder'), () => macaco.events.invoke('library-new-folder', ''))
      this.entry(macaco.t('context.reload'), () => macaco.ipc.invoke('reload-collection'))
    } else {
      const cards = state.cards
      const plural = cards.length > 1 ? 's' : ''
      const single = state.card || cards[0]
      const name = (single && single.metadata && single.metadata.name) || (single && single.identifier)

      // open only ever shows the clicked card, the rest acts on the selection
      this.head(name)
      this.entry(macaco.t('context.open'), () => macaco.events.invoke('set-overlay-image', state.image))

      if (cards.length > 1) {
        this.separator()
        this.head(macaco.t('context.selected', cards.length))
      }

      this.entry(macaco.t(plural ? 'context.downloadMany' : 'context.download'), () => macaco.ipc.invoke('download-images', cards))
      this.entry(macaco.t('context.move'), () => this.folders(), false, true)
      this.separator()
      this.entry(macaco.t('context.delete', cards.length), () => this.remove(cards))
    }

    this.style.display = 'block'
    this.position()
  }

  // replaces the menu in place, so the pointer stays where it is
  folders () {
    const cards = this.state.cards
    this.dom.menu.innerHTML = ''

    this.head(macaco.t('context.move'))
    this.entry(macaco.t('context.back'), () => this.show(this.state), false)
    this.separator()

    for (const folder of Object.keys(macaco.collection.contents)) {
      if (folder === macaco.collection.folder) continue

      // the root is named after the collection folder, not after its path
      const label = folder === '.'
        ? (macaco.collection.path || '').split('/').filter(Boolean).pop() || macaco.t('library.root')
        : folder
      this.entry(label, () => macaco.ipc.invoke('set-card-folder', cards, folder))
    }

    this.position()
  }

  remove (cards) {
    macaco.events.invoke('set-overlay-dialog', {
      title: macaco.t('context.deleteTitle'),
      label: macaco.t('context.deleteLabel', cards.length),
      yes: {
        label: macaco.t('common.yes'),
        function: (ev) => {
          macaco.events.invoke('set-statistics-selection', [])
          macaco.ipc.invoke('delete-card', cards)
        }
      },
      no: {
        label: macaco.t('common.cancel'),
        function: (ev) => {}
      }
    })
  }

  // cards live inside a shadow root, so place the menu from viewport coordinates
  position () {
    const box = this.dom.menu.getBoundingClientRect()
    const left = Math.max(4, Math.min(this.state.x, window.innerWidth - box.width - 4))
    const top = Math.max(4, Math.min(this.state.y, window.innerHeight - box.height - 4))

    this.dom.menu.style.left = `${left}px`
    this.dom.menu.style.top = `${top}px`
  }

  hide () {
    if (!this.state) return

    this.state = null
    this.style.display = 'none'
  }

  constructor () {
    super()

    this.shadow = this.attachShadow({ mode: 'open' })
    this.shadow.adoptedStyleSheets = [this.constructor.style]
    this.shadow.append(document.importNode(this.constructor.template, true))

    for (const e of this.shadow.querySelectorAll('*')) {
      if (e.id) this.dom[e.id] = this.shadow.getElementById(e.id)
    }

    this.dom.backdrop.onclick = () => this.hide()

    macaco.events.register('set-context-menu', (ev, state) => this.show(state))

    // the backdrop blocks scrolling, a resize invalidates the position
    window.addEventListener('resize', () => this.hide())

    // escape closes the menu without clearing the selection behind it
    document.addEventListener('keydown', (ev) => {
      if (ev.code !== 'Escape' || !this.state) return
      ev.stopPropagation()
      this.hide()
    }, true)
  }
}

customElements.define('ui-window-context', UIWindowContext)
