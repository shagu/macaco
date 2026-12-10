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
      min-width: 160px;
      max-height: max-content;

      background: var(--surface-panel);
      border: var(--border-width) var(--border-normal) solid;
      border-radius: var(--radius);
      box-shadow: var(--shadow);
      backdrop-filter: var(--blur);

      padding: 5px;
    }

    m-button {
      white-space: nowrap;
      min-width: 100%;
      margin: 1px;
    }
  `

  dom = {}
  state = null

  entry (label, run, close = true) {
    const button = document.createElement('m-button')
    button.innerHTML = label

    button.onclick = (ev) => {
      ev.stopPropagation()
      run()
      if (close) this.hide()
    }

    this.dom.menu.appendChild(button)
  }

  show (state) {
    this.state = state
    this.dom.menu.innerHTML = ''

    const cards = state.cards
    const plural = cards.length > 1 ? 's' : ''

    this.entry(macaco.t('context.open'), () => macaco.events.invoke('set-overlay-image', state.image))
    this.entry(macaco.t(plural ? 'context.downloadMany' : 'context.download'), () => macaco.ipc.invoke('download-images', cards))
    this.entry(macaco.t('context.move'), () => this.folders(), false)
    this.entry(macaco.t('context.delete', cards.length), () => this.remove(cards))

    this.style.display = 'block'
    this.position()
  }

  // replaces the menu in place, so the pointer stays where it is
  folders () {
    const cards = this.state.cards
    this.dom.menu.innerHTML = ''

    for (const folder of Object.keys(macaco.collection.contents)) {
      if (folder === macaco.collection.folder) continue
      this.entry(folder, () => macaco.ipc.invoke('set-card-folder', cards, folder))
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
