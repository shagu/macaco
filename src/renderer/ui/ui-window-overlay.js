import { html, css } from '../widgets/m-template.js'

export default class UIWindowOverlay extends HTMLElement {
  static shadow = null

  static template = html`
    <div id="bar">
      <div id="title"></div>
      <m-button id="bar-close">${macaco.icons.close}</m-button>
    </div>

    <m-button id='close'>${macaco.icons.close}</m-button>
    <div id="popup"></div>
  `

  static style = css`
    :host {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      z-index: 32;

      display: flex;
      flex-direction: column;
      max-height: 92vh;

      background: var(--surface-panel);
      border: var(--border-width) var(--border-normal) solid;
      border-radius: var(--radius);
      box-shadow: var(--shadow);
      backdrop-filter: var(--blur);
      overflow: hidden;

      visibility: hidden;
      opacity: 0;
      width: auto;
    }

    :host(.visible) {
      visibility: visible;
      opacity: 1;
    }

    #bar {
      display: none;
      flex: none;
      align-items: center;
      justify-content: space-between;
      gap: 24px;

      padding: 5px 4px;
      height: 26px;

      background: var(--surface-header);
      border-bottom: var(--border-width) var(--border-dark) solid;
    }

    :host(.bar) #bar {
      display: flex;
    }

    :host(.bar) #close {
      display: none;
    }

    /* tall dialogs scroll under their title bar instead of growing off screen */
    #popup {
      min-height: 0;
      overflow-y: auto;
    }

    #title {
      font-size: larger;
      padding-left: 4px;
    }

    #bar-close {
      height: 26px !important;
      width: 26px !important;
      margin: auto 4px;

      display: grid;
      justify-items: center;
      align-items: center;
    }

    #close {
      position: absolute;
      top: 4px;
      right: 4px;

      height: 26px !important;
      width: 26px !important;

      display: grid;
      justify-items: center;
      align-items: center;
    }
  `

  dom = {}

  set (mode, data, ...args) {
    // ignore other events during dialog mode
    if (mode !== 'dialog' && this.mode === 'dialog') return

    if (mode && data) {
      // change visibility
      this.show()

      // create and set content element
      const content = document.createElement(`ui-window-overlay-${mode}`)
      this.dom.popup.appendChild(content)

      // pages that carry a title get the title bar of the main window
      const title = content.constructor.title
      this.classList.toggle('bar', !!title)
      this.dom.title.innerText = title ? macaco.t(title) : ''

      content.set(this, data, ...args)
    } else {
      this.hide()
    }

    // save current mode
    this.mode = mode
  }

  show () {
    this.dom.popup.innerHTML = ''
    this.classList = 'visible'
  }

  hide () {
    this.mode = false
    this.dom.popup.innerHTML = ''
    this.classList = ''
  }

  constructor () {
    super()

    this.shadow = this.attachShadow({ mode: 'open' })
    this.shadow.adoptedStyleSheets = [this.constructor.style]
    this.shadow.append(document.importNode(this.constructor.template, true))

    for (const e of this.shadow.querySelectorAll('*')) {
      if (e.id) this.dom[e.id] = this.shadow.getElementById(e.id)
    }

    this.classList = 'invisible'

    document.addEventListener('keydown', (event) => {
      if (macaco.isTyping(event)) return
      if (event.code === 'Escape') this.hide()
    })

    this.dom.close.onclick = (ev) => { this.hide() }
    this.dom['bar-close'].onclick = (ev) => { this.hide() }

    macaco.events.register('set-overlay-image', (ev, path) => {
      this.lastImage = path !== this.lastImage || !this.mode ? path : false
      this.set('image', this.lastImage)
    })

    macaco.events.register('set-overlay-dialog', (ev, dialog) => {
      this.set('dialog', dialog)
    })

    macaco.events.register('set-overlay-draw', (ev, cards) => {
      this.set('draw', cards)
    })

    macaco.events.register('set-overlay-settings', (ev) => {
      this.set('settings', true)
    })
  }
}

customElements.define('ui-window-overlay', UIWindowOverlay)
