import { html, css } from '../widgets/m-template.js'

export default class UIWindowMenuMain extends HTMLElement {
  static shadow = null

  static template = html`
    <m-button id="metadata">${macaco.t('menu.metadata')}</m-button>
    <m-button id="import" disabled>${macaco.t('menu.import')}</m-button>
    <m-button id="export" disabled>${macaco.t('menu.export')}</m-button>
    <m-button id="settings">${macaco.t('menu.settings')}</m-button>
  `

  static style = css`
    :host {
      display: none;

      position: fixed;

      width: min-content;
      max-height: max-content;

      background: var(--surface-panel);
      border: var(--border-width) var(--border-normal) solid;
      border-radius: var(--radius);
      box-shadow: var(--shadow);
      backdrop-filter: var(--blur);

      padding: 5px;
      z-index: 16;
    }

    m-button {
      white-space: nowrap;
      min-width: 100%;
      margin: 1px;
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

    this.dom.settings.onclick = (e) => {
      macaco.events.invoke('set-overlay-settings')
      e.stopPropagation()
    }

    this.dom.metadata.onclick = (e) => {
      macaco.ipc.invoke('reload-metadata', true)
    }

    this.dom.import.onclick = (e) => {
      macaco.ipc.invoke('import-textfile', macaco.collection.folder)
    }

    this.dom.export.onclick = (e) => {
      const dialog = {
        title: macaco.t('menu.export'),
        label: macaco.t('dialog.exportLabel'),
        yes: {
          label: macaco.t('dialog.exportCollection'),
          function: (ev) => { macaco.ipc.invoke('export-textfile', macaco.collection.contents) }
        },
        no: {
          label: macaco.t('dialog.exportFolder'),
          function: (ev) => { macaco.ipc.invoke('export-textfile', macaco.collection.contents[macaco.collection.folder]) }
        }
      }

      macaco.events.invoke('set-overlay-dialog', dialog)
    }

    // import and export stay disabled while nothing is loaded
    macaco.events.register('update-collection-contents', (ev, contents) => {
      this.dom.import.disabled = false
      this.dom.export.disabled = false
    })
  }
}

customElements.define('ui-window-menu-main', UIWindowMenuMain)
