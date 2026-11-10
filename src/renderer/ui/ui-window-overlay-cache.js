import { html, css } from '../widgets/m-template.js'

export default class UIWindowOverlayCache extends HTMLElement {
  static shadow = null

  static template = html`
    <m-grid vertical="1">
      <div id="title">Image Cache</div>
      <hr/>
      <div id="summary"></div>
      <div id="list"></div>
      <hr/>
      <m-grid horizontal="1">
        <m-button id="orphans">Delete Orphans</m-button>
        <m-button id="all">Delete All</m-button>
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

    #summary {
      color: var(--font-dark);
      font-size: small;
      line-height: 1.6;
    }

    #list {
      max-height: 40vh;
      min-width: 420px;
      overflow-y: auto;
      border: 1px var(--border-light) solid;
    }

    #list .entry {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 2px 6px;
      font-size: small;
      white-space: nowrap;
    }

    #list .entry.orphan {
      color: var(--color-notify);
    }

    #list .entry .size {
      color: var(--font-dark);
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
  entries = []

  unit (bytes) {
    if (!bytes) return '0 B'

    const sizes = ['B', 'KB', 'MB', 'GB']
    const index = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))

    return `${(bytes / Math.pow(1024, index)).toFixed(index === 0 ? 0 : 1)} ${sizes[index]}`
  }

  render (entries) {
    this.entries = entries

    const sum = (list) => list.reduce((total, entry) => total + entry.size, 0)
    const full = entries.filter((entry) => entry.kind === 'full')
    const preview = entries.filter((entry) => entry.kind === 'preview')
    const orphans = entries.filter((entry) => !entry.used)

    this.dom.summary.innerHTML = [
      `${entries.length} files, ${this.unit(sum(entries))} on disk`,
      `${full.length} full (${this.unit(sum(full))}), ${preview.length} preview (${this.unit(sum(preview))})`,
      `${orphans.length} not used by this collection (${this.unit(sum(orphans))})`
    ].join('<br/>')

    this.dom.list.innerHTML = ''

    for (const entry of entries.slice(0, 300)) {
      const row = document.createElement('div')
      row.className = entry.used ? 'entry' : 'entry orphan'
      row.innerHTML = `<span>${entry.name}</span><span class="size">${this.unit(entry.size)}</span>`
      this.dom.list.appendChild(row)
    }

    if (entries.length > 300) {
      const row = document.createElement('div')
      row.className = 'entry'
      row.innerHTML = `<span>... and ${entries.length - 300} more</span>`
      this.dom.list.appendChild(row)
    }
  }

  set (parent) {
    const remove = (names) => {
      if (!names.length) return
      macaco.ipc.invoke('cache-delete', names).then((entries) => this.render(entries))
    }

    macaco.ipc.invoke('cache-list').then((entries) => this.render(entries || []))

    this.dom.orphans.onclick = (ev) => {
      remove(this.entries.filter((entry) => !entry.used).map((entry) => entry.name))
    }

    // the second click within three seconds is the confirmation
    let armed = 0

    this.dom.all.onclick = (ev) => {
      if (!armed) {
        armed = setTimeout(() => {
          armed = 0
          this.dom.all.innerText = 'Delete All'
        }, 3000)

        this.dom.all.innerText = 'Really Delete All?'
        return
      }

      clearTimeout(armed)
      armed = 0
      this.dom.all.innerText = 'Delete All'
      remove(this.entries.map((entry) => entry.name))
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

customElements.define('ui-window-overlay-cache', UIWindowOverlayCache)
