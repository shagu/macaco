import { html, css } from '../widgets/m-template.js'

export default class UIWindowSidebar extends HTMLElement {
  static shadow = null

  static template = html`
    <div id='container-box'>
      <ui-window-sidebar-single id="single"></ui-window-sidebar-single>
      <ui-window-sidebar-multi id="multi"></ui-window-sidebar-multi>
      <ui-window-sidebar-sets id="sets"></ui-window-sidebar-sets>
    </div>
  `

  static style = css`
    :host {
      background: var(--surface-sidebar);
      color: var(--font-normal);

      /* see ui-window-library.js, the sidebar mirrors its palette */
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

    #container-box {
      min-width: 280px;
      max-width: 280px;
    }
  `

  dom = {}

  constructor () {
    super()

    this.shadow = this.attachShadow({ mode: 'open' })
    this.shadow.adoptedStyleSheets = [this.constructor.style]
    this.shadow.append(document.importNode(this.constructor.template, true))

    for (const e of this.shadow.querySelectorAll('*')) {
      if (e.id) this.dom[e.id] = this.shadow.getElementById(e.id)
    }

    this.dom['container-box'].style.display = 'none'
    macaco.events.register('update-collection-contents', (ev, contents) => {
      this.dom['container-box'].style.display = 'block'
    })

    macaco.events.register('update-mode', (ev, mode) => {
      this.dom.sets.classList.toggle('visible', mode === 'sets')

      if (mode === 'sets') {
        this.dom.single.style.display = 'none'
        this.dom.multi.style.display = 'none'
        return
      }

      this.dom.single.style.display = 'block'
      this.dom.multi.style.display = 'none'
    })

    macaco.events.register('update-collection-selection', (ev, selection) => {
      /* the database preview has its own pane */
      if (macaco.mode === 'sets') return

      /* change visibility based on selection contents */
      if (selection.length === 0 || (selection.length === 1)) {
        this.dom.single.style.display = 'block'
        this.dom.multi.style.display = 'none'
      } else {
        this.dom.single.style.display = 'none'
        this.dom.multi.style.display = 'block'
      }

      /* hackfix: width doesn't reload when scrollbar visibility changes */
      this.dom['container-box'].style.width = '0px'
      setTimeout(() => { this.dom['container-box'].style.width = '100%' }, 10)
    })
  }
}

customElements.define('ui-window-sidebar', UIWindowSidebar)
