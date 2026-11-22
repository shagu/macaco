import { html, css } from '../widgets/m-template.js'

export default class UIWindowOverlaySettings extends HTMLElement {
  static shadow = null

  static template = html`
    <div id="title">${macaco.t('settings.title')}</div>
    <hr/>

    <div class="section">${macaco.t('settings.general')}</div>
    <div class="row">
      <div class="label">${macaco.t('settings.uiLanguage')}</div>
      <div class="control"><select id="uiLanguage"></select></div>
    </div>
    <div class="hint">${macaco.t('settings.uiLanguageHint')}</div>

    <div class="section">${macaco.t('settings.library')}</div>
    <div class="row">
      <div class="label">${macaco.t('settings.collection')}</div>
      <div class="value" id="path"></div>
    </div>
    <div class="row">
      <div class="label"></div>
      <div class="control"><m-button id="browse">${macaco.t('settings.change')}</m-button></div>
    </div>
    <div class="row">
      <div class="label">${macaco.t('settings.emptyFolders')}</div>
      <div class="control">
        <label class="check">
          <input type="checkbox" id="emptyFolders"/>
          ${macaco.t('settings.showEmpty')}
        </label>
      </div>
    </div>
    <div class="hint">${macaco.t('settings.emptyHint')}</div>

    <div class="section">${macaco.t('settings.cards')}</div>
    <div class="row">
      <div class="label">${macaco.t('settings.language')}</div>
      <div class="control"><select id="language"></select></div>
    </div>
    <div class="hint">${macaco.t('settings.languageHint')}</div>
    <div class="row">
      <div class="label">${macaco.t('settings.currency')}</div>
      <div class="control">
        <select id="currency">
          <option value="eur">${macaco.t('settings.currencyEur')}</option>
          <option value="usd">${macaco.t('settings.currencyUsd')}</option>
        </select>
      </div>
    </div>
    <div class="hint">${macaco.t('settings.currencyHint')}</div>

    <div class="section">${macaco.t('settings.maintenance')}</div>
    <div id="summary"></div>

    <div id="actions">
      <div class="action" id="brokenRow">
        <div class="text" id="brokenLabel"></div>
        <m-button id="repairAll">${macaco.t('settings.repair')}</m-button>
      </div>
      <div id="broken"></div>

      <div class="action" id="placeholderRow">
        <div class="text" id="placeholdersLabel"></div>
        <m-button id="deletePlaceholders">${macaco.t('settings.delete')}</m-button>
      </div>
      <div class="action" id="unusedRow">
        <div class="text" id="unusedLabel"></div>
        <m-button id="deleteUnused">${macaco.t('settings.delete')}</m-button>
      </div>
      <div id="allGood">${macaco.t('settings.clean')}</div>
    </div>

    <hr/>

    <div id="footer">
      <m-button id="save">${macaco.t('settings.save')}</m-button>
    </div>
  `

  static style = css`
    :host {
      display: block;
      width: 520px;
      box-sizing: border-box;
      padding: 8px;
    }

    #title {
      font-size: larger;
      padding: 4px;
    }

    .section {
      padding: 12px 4px 4px;

      color: var(--font-dark);
      font-size: small;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    .row {
      display: grid;
      grid-template-columns: 130px 1fr;
      gap: 8px;
      align-items: center;
      padding: 3px 4px;
    }

    .label {
      color: var(--font-normal);
    }

    .value {
      color: var(--font-dark);
      font-size: small;
      word-break: break-all;
    }

    .hint {
      padding: 0 4px 4px 142px;
      color: var(--font-dark);
      font-size: small;
    }

    .check {
      display: flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
    }

    select {
      box-sizing: border-box;
      width: 100%;
      border: 1px var(--border-normal) solid;
      background: var(--widget-normal);
      padding: 4px;
    }

    #summary {
      padding: 0 4px 6px;
      color: var(--font-dark);
      font-size: small;
    }

    .action {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;

      padding: 4px;
      border: 1px var(--border-light) solid;
      margin-bottom: 4px;
    }

    .action .text {
      color: var(--font-normal);
    }

    #broken {
      display: grid;
      grid-template-columns: repeat(auto-fill, 64px);
      gap: 6px;
      padding: 0 4px 6px;
      max-height: 16vh;
      overflow-y: auto;
    }

    #broken .card {
      width: 64px;
      cursor: pointer;
    }

    #broken .card img {
      display: block;
      width: 64px;
      height: 90px;
      background: var(--widget-dark);
      outline: 1px var(--color-notify) solid;
      border-radius: 2px;
    }

    #broken .card span {
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 9pt;
      text-align: center;
      color: var(--font-dark);
    }

    #allGood {
      padding: 4px;
      color: var(--font-dark);
    }

    hr {
      width: 100%;
      height: 0px;
      background-color: var(--border-light);
      border: none;
      margin: 8px 0;
    }

    #footer {
      display: flex;
      justify-content: flex-end;
      padding: 4px;
    }
  `

  dom = {}
  report = { entries: [], broken: [] }

  unit (bytes) {
    if (!bytes) return '0 B'

    const sizes = ['B', 'KB', 'MB', 'GB']
    const index = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))

    return `${(bytes / Math.pow(1024, index)).toFixed(index === 0 ? 0 : 1)} ${sizes[index]}`
  }

  fill (settings) {
    this.dom.path.innerHTML = settings.path || macaco.t('settings.notSelected')
    this.dom.uiLanguage.value = settings.uiLanguage || 'en'
    this.dom.language.value = settings.language
    this.dom.currency.value = settings.currency
    this.dom.emptyFolders.checked = !!settings.emptyFolders
  }

  save (parent) {
    const previous = macaco.settings.uiLanguage
    const values = {
      ...macaco.settings,
      uiLanguage: this.dom.uiLanguage.value,
      language: this.dom.language.value,
      currency: this.dom.currency.value,
      emptyFolders: this.dom.emptyFolders.checked
    }

    // apply locally first, the reload triggered by the main process must already use it
    macaco.settings = values
    macaco.events.invoke('update-settings', values)

    const reload = values.uiLanguage !== previous

    macaco.ipc.invoke('set-settings', values).then((settings) => {
      if (!settings) return
      macaco.settings = settings
      macaco.events.invoke('update-settings', settings)

      // the texts are rendered once, so a language change needs a reload
      if (reload && settings.uiLanguage === values.uiLanguage) window.location.reload()
    })

    parent.hide()
  }

  /* maintenance */

  refresh () {
    this.dom.summary.innerText = macaco.t('settings.checking')

    return macaco.ipc.invoke('cache-check').then((report) => {
      this.report = report || { entries: [], broken: [] }
      this.renderMaintenance()
    })
  }

  renderMaintenance () {
    const broken = this.report.broken
    const entries = this.report.entries
    const problems = entries.filter((entry) => entry.problem)
    const unused = entries.filter((entry) => !entry.used)
    const total = entries.reduce((sum, entry) => sum + entry.size, 0)
    const cards = macaco.collection.contents ? Object.values(macaco.collection.contents).reduce((sum, list) => sum + list.length, 0) : 0

    this.dom.summary.innerText = macaco.t('settings.checked', cards, entries.length, this.unit(total))

    this.dom.brokenRow.style.display = broken.length ? 'flex' : 'none'
    this.dom.brokenLabel.innerText = macaco.t('settings.broken', broken.length)

    this.dom.broken.innerHTML = ''

    for (const card of broken) {
      const element = document.createElement('div')
      element.className = 'card'

      const image = document.createElement('img')
      image.src = card.fsurl || '../../assets/cards/background.jpg'
      element.appendChild(image)

      const name = document.createElement('span')
      name.textContent = card.identifier
      element.appendChild(name)

      element.onclick = () => this.repair([card])
      element.title = `${card.reason}, click to download a fresh image`

      this.dom.broken.appendChild(element)
    }

    this.dom.placeholderRow.style.display = problems.length ? 'flex' : 'none'
    this.dom.placeholdersLabel.innerText = macaco.t('settings.brokenCache', problems.length)

    this.dom.unusedRow.style.display = unused.length ? 'flex' : 'none'
    this.dom.unusedLabel.innerText = macaco.t('settings.unused', unused.length, this.unit(unused.reduce((sum, entry) => sum + entry.size, 0)))

    const clean = broken.length === 0 && problems.length === 0 && unused.length === 0
    this.dom.allGood.style.display = clean ? 'block' : 'none'
  }

  repair (cards) {
    this.dom.summary.innerText = macaco.t('settings.downloading', cards.length)

    const queries = cards.map((card) => ({
      edition: card.edition,
      number: card.number,
      language: card.language,
      foil: card.foil,
      fsurl: card.fsurl,
      folder: card.folder,
      collection: card.collection
    }))

    return macaco.ipc.invoke('download-images', queries).then(() => this.refresh())
  }

  remove (names) {
    if (!names.length) return

    this.dom.summary.innerText = macaco.t('settings.deleting')

    return macaco.ipc.invoke('cache-delete', names).then(() => this.refresh())
  }

  set (parent) {
    macaco.ipc.invoke('get-settings').then((settings) => {
      if (!settings) return
      macaco.settings = settings
      this.fill(settings)
    })

    this.fill(macaco.settings)
    this.refresh()

    this.dom.browse.onclick = (ev) => {
      parent.hide()
      macaco.ipc.invoke('set-collection')
    }

    this.dom.save.onclick = (ev) => this.save(parent)
    this.dom.repairAll.onclick = (ev) => this.repair(this.report.broken)

    this.dom.deletePlaceholders.onclick = (ev) => {
      this.remove(this.report.entries.filter((entry) => entry.problem).map((entry) => entry.name))
    }

    this.dom.deleteUnused.onclick = (ev) => {
      this.remove(this.report.entries.filter((entry) => !entry.used).map((entry) => entry.name))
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

    // interface languages, see shared/locale/index.js
    for (const language of macaco.locale.uiLanguages) {
      const option = document.createElement('option')
      option.value = language.code
      option.text = language.name
      this.dom.uiLanguage.appendChild(option)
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
