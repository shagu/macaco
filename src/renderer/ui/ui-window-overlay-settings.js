import { html, css } from '../widgets/m-template.js'

export default class UIWindowOverlaySettings extends HTMLElement {
  static shadow = null

  static template = html`
    <div class="section">${macaco.t('settings.appearance')}</div>
    <div class="themes" id="themes"></div>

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
      <m-button id="close">${macaco.t('settings.close')}</m-button>
    </div>
  `

  static style = css`
    :host {
      display: block;
      width: 560px;
      box-sizing: border-box;
      padding: 8px;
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

    /* one color icon per theme, the palette is set inline from shared/themes.js */
    .themes {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 4px;
      padding: 0 4px 2px;
    }

    .theme {
      display: grid;
      grid-template-rows: 26px auto;
      gap: 4px;
      box-sizing: border-box;
      appearance: none;

      margin: 0;
      padding: 4px;
      border: var(--border-width) var(--border-light) solid;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--font-normal);
      font: inherit;
      font-size: 8pt;
      line-height: 1.1;
      text-align: center;
      cursor: pointer;
    }

    .theme:hover {
      background: var(--color-hover);
    }

    .theme.active {
      background: var(--color-accent);
      border-color: var(--color-notify);
    }

    .theme:focus-visible {
      outline: 1px var(--color-notify) solid;
    }

    .theme .preview {
      position: relative;
      display: flex;
      overflow: hidden;
      border: 1px var(--border-light) solid;
      border-radius: var(--radius-sm);
    }

    .theme .half {
      position: relative;
      flex: 1;
    }

    .theme .bar {
      position: absolute;
      left: 0;
      right: 0;
      top: 0;
      height: 7px;
    }

    .theme .side {
      position: absolute;
      left: 0;
      top: 7px;
      bottom: 0;
      width: 22%;
    }

    .theme .dot {
      position: absolute;
      right: 4px;
      bottom: 4px;
      width: 5px;
      height: 5px;
      border-radius: 50%;
    }

    .theme .name {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 20px;
      line-height: 1.1;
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
      border: var(--border-width) var(--border-normal) solid;
      border-radius: var(--radius-sm);
      background: var(--widget-normal);
      color: var(--font-normal);
      padding: 4px;
    }

    #summary {
      padding: 0 4px 6px;
      color: var(--font-dark);
      font-size: small;
    }

    #actions {
      display: none;
    }

    .action {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;

      padding: 4px;
      border: var(--border-width) var(--border-light) solid;
      border-radius: var(--radius-sm);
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

      /* the dialog scrolls on small windows, keep the close button in reach */
      position: sticky;
      bottom: 0;
      background: var(--surface-panel);
    }
  `

  dom = {}
  report = { entries: [], broken: [] }
  theme = macaco.themes.fallback
  request = 0
  loaded = 'en'

  unit (bytes) {
    if (!bytes) return '0 B'

    const sizes = ['B', 'KB', 'MB', 'GB']
    const index = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))

    return `${(bytes / Math.pow(1024, index)).toFixed(index === 0 ? 0 : 1)} ${sizes[index]}`
  }

  // a small window icon per theme: header bar, sidebar and an accent dot.
  // system themes show the light and the dark palette side by side
  buildThemes () {
    for (const key of macaco.themes.list) {
      const theme = macaco.themes.get(key)
      const modes = theme.scheme === 'system' ? ['light', 'dark'] : [theme.scheme]

      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'theme'
      button.dataset.key = key
      button.title = theme.label
      button.setAttribute('aria-pressed', 'false')

      const preview = document.createElement('span')
      preview.className = 'preview'

      // the icon carries the palette and the corner radius of the theme
      const primary = macaco.themes.parse(key, modes[0])
      preview.style.borderRadius = primary['--radius']

      for (const mode of modes) {
        const tokens = macaco.themes.parse(key, mode)

        const half = document.createElement('span')
        half.className = 'half'
        half.style.background = tokens['--surface-content']

        const bar = document.createElement('span')
        bar.className = 'bar'
        bar.style.background = tokens['--surface-header']
        half.appendChild(bar)

        const side = document.createElement('span')
        side.className = 'side'
        side.style.background = tokens['--surface-sidebar']
        half.appendChild(side)

        preview.appendChild(half)
      }

      const dot = document.createElement('span')
      dot.className = 'dot'
      dot.style.background = primary['--color-notify']
      preview.appendChild(dot)

      const name = document.createElement('span')
      name.className = 'name'
      name.textContent = theme.label

      button.append(preview, name)
      button.onclick = () => this.selectTheme(key)

      this.dom.themes.appendChild(button)
    }
  }

  markTheme (key) {
    this.theme = key

    for (const element of this.dom.themes.querySelectorAll('.theme')) {
      const active = element.dataset.key === key
      element.classList.toggle('active', active)
      element.setAttribute('aria-pressed', `${active}`)
    }
  }

  selectTheme (key) {
    this.markTheme(key)
    this.apply()
  }

  fill (settings) {
    this.dom.path.innerHTML = settings.path || macaco.t('settings.notSelected')

    this.markTheme(macaco.themes.list.includes(settings.theme) ? settings.theme : macaco.themes.fallback)
    this.dom.uiLanguage.value = settings.uiLanguage || 'en'
    this.dom.language.value = settings.language
    this.dom.currency.value = settings.currency
    this.dom.emptyFolders.checked = !!settings.emptyFolders
  }

  // every control writes right away, there is no save button
  apply () {
    const values = {
      ...macaco.settings,
      theme: this.theme,
      uiLanguage: this.dom.uiLanguage.value,
      language: this.dom.language.value,
      currency: this.dom.currency.value,
      emptyFolders: this.dom.emptyFolders.checked
    }

    // apply locally first, a theme switch must not wait for the disk
    macaco.settings = values
    macaco.events.invoke('update-settings', values)

    const request = ++this.request

    macaco.ipc.invoke('set-settings', values).then((settings) => {
      if (!settings) return

      // the texts are rendered once, so a language change needs a reload,
      // also when a later change made this response stale
      if (settings.uiLanguage !== this.loaded) {
        window.location.reload()
        return
      }

      // a slow currency rescan must not overwrite a later change
      if (request !== this.request) return

      macaco.settings = settings
      macaco.events.invoke('update-settings', settings)
    })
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
    this.dom.actions.style.display = 'block'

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
    // the language the texts were rendered with, a change reloads the window
    this.loaded = macaco.settings.uiLanguage || 'en'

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

    // no save button: every change is written immediately
    this.dom.uiLanguage.onchange = () => this.apply()
    this.dom.language.onchange = () => this.apply()
    this.dom.currency.onchange = () => this.apply()
    this.dom.emptyFolders.onchange = () => this.apply()

    this.dom.close.onclick = (ev) => parent.hide()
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

    this.buildThemes()
    this.markTheme(this.theme)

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

UIWindowOverlaySettings.title = 'settings.title'

customElements.define('ui-window-overlay-settings', UIWindowOverlaySettings)
