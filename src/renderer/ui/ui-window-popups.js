import { html, css } from '../widgets/m-template.js'

export default class UIWindowPopups extends HTMLElement {
  static shadow = null

  static template = html`
  `

  static style = css`
    :host {
      overflow: hidden;
    }

    /* a transform would slide the bar over the status bar, the height moves the flow instead */
    @keyframes popup-open {
      from { height: 0px; }
    }

    .popup {
      display: flex;
      align-items: center;
      gap: 12px;

      /* auto has no start value, so the bar needs a fixed height to unfold from */
      width: 100%;
      height: 30px;
      overflow: hidden;

      padding: 0px 12px;
      box-sizing: border-box;

      border-top: var(--border-width) var(--border-dark) solid;
      background: var(--surface-header);

      animation: popup-open 0.25s ease-out;
      transition: height 0.25s ease-in, border-top-width 0.25s ease-in, opacity 0.25s ease-in;
    }

    .popup.closing {
      height: 0px;
      border-top-width: 0px;
      opacity: 0;
    }

    .title {
      font-weight: bold;
      white-space: nowrap;
    }

    .text {
      flex: 1;

      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .small {
      font-size: small;
      color: var(--font-dark);
      white-space: nowrap;
    }

    /* a plain div instead of <progress>, the native bar keeps its own colours and radius */
    .progress {
      flex: none;
      width: 200px;
      height: 8px;

      /* stays flush right even without a description */
      margin-left: auto;

      background: var(--widget-dark);
      border-radius: var(--radius-sm);
    }

    .fill {
      height: 100%;

      background: var(--color-notify);
    }
  `

  popups = []

  popup (title, text, small, progress) {
    // the title is the key of a popup, two concurrent tasks need their own or they share one bar
    let popup = this.popups.find((obj) => obj.title === title)

    // create a new object if nothing is found, its nodes are built once and updated in place
    if (!popup) {
      popup = { title, dom: document.createElement('div'), nodes: {} }
      popup.dom.setAttribute('class', 'popup')

      for (const name of ['title', 'text', 'small']) {
        const node = document.createElement('div')
        node.setAttribute('class', name)
        popup.nodes[name] = node
        popup.dom.appendChild(node)
      }

      const track = document.createElement('div')
      track.setAttribute('class', 'progress')

      const fill = document.createElement('div')
      fill.setAttribute('class', 'fill')
      track.appendChild(fill)

      popup.nodes.progress = track
      popup.nodes.fill = fill
      popup.dom.appendChild(track)

      this.popups.push(popup)
      this.shadow.appendChild(popup.dom)
    }

    this.update(popup, 'title', title)
    this.update(popup, 'text', text)
    this.update(popup, 'small', small)
    this.update(popup, 'progress', progress)

    // restart the timeline, a popup only leaves once it stops reporting
    popup.dom.classList.remove('closing')
    clearTimeout(popup.close)
    clearTimeout(popup.remove)

    popup.close = setTimeout(() => {
      popup.dom.classList.add('closing')

      // must match the css transition, the bar is cut otherwise
      popup.remove = setTimeout(() => {
        popup.dom.remove()
        this.popups.splice(this.popups.indexOf(popup), 1)
      }, 250)
    }, 3000)
  }

  update (popup, name, value) {
    const node = popup.nodes[name]

    if (!value && value !== 0) {
      node.style.display = 'none'
      return
    }

    node.style.display = ''

    if (name === 'progress') {
      popup.nodes.fill.style.width = `${value}%`
    } else if (node.innerHTML !== value) {
      node.innerHTML = value
    }
  }

  constructor () {
    super()

    this.shadow = this.attachShadow({ mode: 'open' })
    this.shadow.adoptedStyleSheets = [this.constructor.style]
    this.shadow.append(document.importNode(this.constructor.template, true))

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
