import { html, css } from '../widgets/m-template.js'

export default class UIWindowOverlayMaintenance extends HTMLElement {
  static shadow = null

  static template = html`
    <m-grid vertical="1">
      <div id="title">Maintenance</div>
      <hr/>
      <div id="summary"></div>

      <m-grid horizontal="1">
        <div class="label" id="brokenLabel"></div>
        <m-button id="repairAll">Repair All</m-button>
      </m-grid>
      <div id="broken"></div>

      <hr/>

      <div id="cache"></div>
      <m-grid horizontal="1">
        <div class="label" id="placeholdersLabel"></div>
        <m-button id="deletePlaceholders">Delete</m-button>
      </m-grid>
      <m-grid horizontal="1">
        <div class="label" id="unusedLabel"></div>
        <m-button id="deleteUnused">Delete</m-button>
      </m-grid>

      <hr/>
      <m-grid horizontal="1">
        <m-button id="close">Close</m-button>
      </m-grid>
    </m-grid>
  `

  static style = css`
    m-grid, #title, #summary {
      padding: 4px;
    }

    #title {
      font-size: larger;
    }

    #summary,
    .label {
      color: var(--font-dark);
      font-size: small;
    }

    #summary {
      line-height: 1.6;
    }

    .label {
      align-self: center;
      min-width: 280px;
    }

    #broken {
      display: grid;
      grid-template-columns: repeat(auto-fill, 80px);
      gap: 6px;
      padding: 4px;
      max-height: 30vh;
      overflow-y: auto;
    }

    #broken .card {
      width: 80px;
      cursor: pointer;
    }

    #broken .card img {
      display: block;
      width: 80px;
      height: 112px;
      background: var(--widget-dark);
      outline: 1px var(--color-notify) solid;
      border-radius: 2px;
    }

    #broken .card span {
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 10pt;
      text-align: center;
    }

    hr {
      width: 100%;
      height: 0px;
      background-color: var(--border-light);
      border: none;
      margin: 5px;
    }

    m-button {
      min-width: 100px;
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

  refresh () {
    this.dom.summary.innerText = 'checking the collection...'

    return macaco.ipc.invoke('cache-check').then((report) => {
      this.report = report || { entries: [], broken: [] }
      this.render()
    })
  }

  render () {
    const broken = this.report.broken
    const entries = this.report.entries
    const problems = entries.filter((entry) => entry.problem)
    const unused = entries.filter((entry) => !entry.used)
    const total = entries.reduce((sum, entry) => sum + entry.size, 0)

    this.dom.summary.innerText = `Checked ${macaco.collection.contents ? Object.values(macaco.collection.contents).reduce((sum, cards) => sum + cards.length, 0) : 0} cards, ${entries.length} cached images (${this.unit(total)}).`

    this.dom.brokenLabel.innerText = broken.length === 0
      ? 'All cards have a usable image'
      : `${broken.length} card${broken.length > 1 ? 's' : ''} without a usable image`

    this.dom.repairAll.disabled = broken.length === 0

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

      element.onclick = (ev) => this.repair([card])
      element.title = `${card.reason}, click to reload`
      this.dom.broken.appendChild(element)
    }

    this.dom.placeholdersLabel.innerText = `${problems.length} cached file${problems.length === 1 ? '' : 's'} empty, foreign or just the card back`
    this.dom.deletePlaceholders.disabled = problems.length === 0

    this.dom.unusedLabel.innerText = `${unused.length} cached file${unused.length === 1 ? '' : 's'} not used by this collection (${this.unit(unused.reduce((sum, entry) => sum + entry.size, 0))})`
    this.dom.deleteUnused.disabled = unused.length === 0
  }

  repair (cards) {
    this.dom.summary.innerText = `repairing ${cards.length} card${cards.length === 1 ? '' : 's'}...`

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

    this.dom.summary.innerText = 'deleting...'

    return macaco.ipc.invoke('cache-delete', names).then(() => this.refresh())
  }

  set (parent) {
    this.refresh()

    this.dom.repairAll.onclick = (ev) => this.repair(this.report.broken)

    this.dom.deletePlaceholders.onclick = (ev) => {
      this.remove(this.report.entries.filter((entry) => entry.problem).map((entry) => entry.name))
    }

    this.dom.deleteUnused.onclick = (ev) => {
      this.remove(this.report.entries.filter((entry) => !entry.used).map((entry) => entry.name))
    }

    this.dom.close.onclick = (ev) => parent.hide()
  }

  constructor () {
    super()

    this.shadow = this.attachShadow({ mode: 'open' })
    this.shadow.adoptedStyleSheets = [this.constructor.style]
    this.shadow.append(document.importNode(this.constructor.template, true))

    for (const e of this.shadow.querySelectorAll('*')) {
      if (e.id) this.dom[e.id] = this.shadow.getElementById(e.id)
    }
  }
}

customElements.define('ui-window-overlay-maintenance', UIWindowOverlayMaintenance)
