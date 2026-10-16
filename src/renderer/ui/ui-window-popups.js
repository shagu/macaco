import { html, css } from '../widgets/m-template.js'

export default class UIWindowPopups extends HTMLElement {
  static shadow = null

  static template = html`
  `

  static style = css`
    :host {
      position: fixed;
      bottom: 24px;

      left: 50%;
      transform: translate(-50%, 0);
      width: 250px;

      pointer-events: none;
      z-index: 128;
    }

    #popup {
      display: grid;
      grid-auto-flow: row;
      justify-content: stretch;
      align-items: center;
      text-align: left;

      width: 100%;
      overflow: hidden;

      gap: 2px;
      margin: 8px;
      padding: 8px;

      box-sizing: border-box;
      border: 1px rgba(0,0,0,.95);
      border-radius: 8px;
      box-shadow: 0px 0px 8px #000;

      color: rgba(255,255,255,1);
      background: rgba(0,0,0,.85);

      transition: opacity 1s linear;
    }

    #popup:hover {
      visibility: 0;
    }

    #title {
      font-weight: bold;
    }

    #text {
    }

    #small {
      font-size: small;
    }

    #progress {
      width: 100%;
      accent-color: var(--color-accent);
    }
  `

  dom = {}
  popups = []

  popup (title, text, small, progress) {
    // try to reuse existing popup
    let popup = this.popups.find((obj) => obj.title === title)

    // create a new object if nothing is found, its nodes are built once and updated in place
    if (!popup) {
      popup = { title, dom: document.createElement('div'), nodes: {} }
      popup.dom.setAttribute('id', 'popup')

      for (const name of ['title', 'text', 'small', 'progress']) {
        const node = document.createElement(name === 'progress' ? 'progress' : 'div')
        node.setAttribute('id', name)
        popup.nodes[name] = node
        popup.dom.appendChild(node)
      }

      this.popups.push(popup)
      this.shadow.appendChild(popup.dom)
    }

    this.update(popup, 'title', title)
    this.update(popup, 'text', text)
    this.update(popup, 'small', small)
    this.update(popup, 'progress', progress)

    // restart the fade timeline, a popup only expires once it stops reporting
    popup.dom.style.opacity = '1'
    clearTimeout(popup.fade)
    clearTimeout(popup.expire)

    popup.fade = setTimeout(() => { popup.dom.style.opacity = '0' }, 3000)
    popup.expire = setTimeout(() => {
      popup.dom.remove()
      this.popups.splice(this.popups.indexOf(popup), 1)
    }, 4000)
  }

  update (popup, name, value) {
    const node = popup.nodes[name]

    if (!value && value !== 0) {
      node.style.display = 'none'
      return
    }

    node.style.display = ''

    if (name === 'progress') {
      node.value = value / 100
    } else if (node.innerHTML !== value) {
      node.innerHTML = value
    }
  }

  constructor () {
    super()

    this.shadow = this.attachShadow({ mode: 'open' })
    this.shadow.adoptedStyleSheets = [this.constructor.style]
    this.shadow.append(document.importNode(this.constructor.template, true))

    for (const e of this.shadow.querySelectorAll('*')) {
      if (e.id) this.dom[e.id] = this.shadow.getElementById(e.id)
    }

    // register for backend popups
    macaco.ipc.register('set-popup', (ev, title, text, small, progress) => {
      this.popup(title, text, small, progress)
      macaco.events.invoke('update-popup', title, text, small, progress)
    })

    // register for frontend popups
    macaco.events.register('set-popup', (ev, title, text, small, progress) => {
      this.popup(title, text, small, progress)
      macaco.events.invoke('update-popup', title, text, small, progress)
    })
  }
}

customElements.define('ui-window-popups', UIWindowPopups)
