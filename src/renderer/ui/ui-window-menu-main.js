import { html, css } from '../widgets/m-template.js'

export default class UIWindowMenuMain extends HTMLElement {
  static shadow = null

  static template = html`
    <m-button id="metadata">${macaco.t('menu.metadata')}</m-button>
    <m-button id="importDelver" disabled>${macaco.t('menu.importDelver')}</m-button>
    <m-button id="importTextFile" disabled>${macaco.t('menu.importText')}</m-button>
    <m-button id="exportTextFile" disabled>${macaco.t('menu.exportText')}</m-button>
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

    this.dom.importDelver.onclick = (e) => {
      macaco.ipc.invoke('import-delver')
    }

    this.dom.importTextFile.onclick = (e) => {
      macaco.ipc.invoke('import-textfile', macaco.collection.folder)
    }

    this.dom.exportTextFile.onclick = (e) => {
      const dialog = {
        title: macaco.t('dialog.exportTitle'),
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

    // disable delver import button while nothing is loaded
    macaco.events.register('update-collection-contents', (ev, contents) => {
      this.dom.importDelver.disabled = false
      this.dom.importTextFile.disabled = false
      this.dom.exportTextFile.disabled = false
    })
  }
}

customElements.define('ui-window-menu-main', UIWindowMenuMain)
