import { html, css } from '../widgets/m-template.js'

export default class UIWindowOverlaySettings extends HTMLElement {
  static shadow = null

  static template = html`
    <m-grid vertical="1">
      <div id="title">Settings</div>
      <hr/>
      <m-grid horizontal="1">
        <div class="label">Collection</div>
        <div class="value" id="path"></div>
      </m-grid>
      <m-grid horizontal="1">
        <div class="label"></div>
        <m-button id="browse">Change Collection</m-button>
      </m-grid>
      <hr/>
      <m-grid horizontal="1">
        <div class="label">Default Language</div>
        <select id="language"></select>
      </m-grid>
      <m-grid horizontal="1">
        <div class="label">Currency</div>
        <select id="currency">
          <option value="eur">Euro (Cardmarket)</option>
          <option value="usd">Dollar (CardKingdom)</option>
        </select>
      </m-grid>
      <hr/>
      <m-grid horizontal="1">
        <m-button id="save">Save</m-button>
        <m-button id="cancel">Cancel</m-button>
      </m-grid>
    </m-grid>
  `

  static style = css`
    m-grid, .label, .value {
      padding: 4px;
    }

    .label {
      min-width: 130px;
    }

    .value {
      font-size: small;
      color: var(--font-dark);
      word-break: break-all;
    }

    #title {
      font-size: larger;
    }

    hr {
      width: 100%;
      height: 0px;
      background-color: var(--border-light);
      border: none;
      margin: 5px;
    }

    select {
      box-sizing: border-box;
      border: 1px var(--border-normal) solid;
      background: var(--widget-normal);
      padding: 4px;
    }

    m-button {
      min-width: 100px;
    }
  `

  dom = {}

  save (parent) {
    const values = {
      ...macaco.settings,
      language: this.dom.language.value,
      currency: this.dom.currency.value
    }

    // apply locally first, the reload triggered by the main process must already use it
    macaco.settings = values
    macaco.events.invoke('update-settings', values)

    macaco.ipc.invoke('set-settings', values).then((settings) => {
      if (!settings) return
      macaco.settings = settings
      macaco.events.invoke('update-settings', settings)
    })

    parent.hide()
  }

  fill (settings) {
    this.dom.path.innerHTML = settings.path || 'Not selected'
    this.dom.language.value = settings.language
    this.dom.currency.value = settings.currency
  }

  set (parent) {
    // ask the main process, the renderer mirror can be stale after a collection change
    macaco.ipc.invoke('get-settings').then((settings) => {
      if (!settings) return
      macaco.settings = settings
      this.fill(settings)
    })

    this.fill(macaco.settings)

    this.dom.browse.onclick = (ev) => {
      parent.hide()
      macaco.ipc.invoke('set-collection')
    }

    this.dom.save.onclick = (ev) => this.save(parent)
    this.dom.cancel.onclick = (ev) => parent.hide()
  }

  constructor () {
    super()

    this.shadow = this.attachShadow({ mode: 'open' })
    this.shadow.adoptedStyleSheets = [this.constructor.style]
    this.shadow.append(document.importNode(this.constructor.template, true))

    for (const e of this.shadow.querySelectorAll('*')) {
      if (e.id) this.dom[e.id] = this.shadow.getElementById(e.id)
    }

    // one language list for the sidebar and the settings, see shared/languages.js
    for (const language of macaco.languages) {
      const option = document.createElement('option')
      option.value = language.code
      option.text = language.name
      this.dom.language.appendChild(option)
    }
  }
}

customElements.define('ui-window-overlay-settings', UIWindowOverlaySettings)
