import { html, css } from '../widgets/m-template.js'

export default class UIWindowLibraryFolder extends HTMLElement {
  static shadow = null

  static template = html`
    <div id="folder">
      <div id="caption">
        <div id="icon"></div>
        <div id="label"></div>
        <div id="count"></div>
      </div>
    </div>
  `

  static style = css`
    #folder {
      margin: 1px;
      padding: 6px;
      text-overflow: ellipsis;
      border: var(--border-width) var(--surface-sidebar) solid;
      border-radius: var(--radius-sm);

      display: grid;
      grid-template-columns: 1fr auto;
      grid-template-areas: 'title count';
      align-items: center;
      white-space: nowrap;
    }

    #folder:hover {
      background: var(--color-hover);
      border-color: var(--color-hover);
    }

    #folder.active {
      background: var(--color-select);
      border-color: var(--color-select);
    }

    #folder.recent {
      border-color: var(--color-accent);
    }

    #folder.drag {
      background: var(--color-accent);
      border-color: var(--color-accent);
    }

    #caption {
      grid-area: title;
      display: grid;
      min-width: 0;
      grid-template-columns: auto 1fr;
      grid-template-areas: 'icon label count';
      justify-content: center;
      align-items: center;
      pointer-events: none;
    }

    #icon {
      display: grid;
      place-items: center;

      height: 16px;
      aspect-ratio: 1/1;
      margin-right: 4px;
      grid-area: icon;
    }

    #icon img,
    #icon svg {
      height: 16px;
      aspect-ratio: 1/1;
    }

    #icon svg {
      fill: var(--font-dark);
    }

    /* folders without cards are placeholders only */
    #folder.empty {
      opacity: 0.55;
    }

    #label {
      text-align: left;
      grid-area: label;

      /* the list width bounds the text, long names are cut with an ellipsis */
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    #count {
      grid-area: count;
      font-size: small;
      text-align: right;
      color: var(--font-dark);
      padding-left: 4px;
      margin-left: 4px;
      pointer-events: none;
    }

    #count b {
      color: var(--font-light);
    }

    :host {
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

    this.dom.folder.onclick = (ev) => {
      // set view to this path
      macaco.events.invoke('set-collection-folder', this.path)
      ev.stopPropagation()
    }

    this.dom.folder.oncontextmenu = (ev) => {
      ev.preventDefault()
      ev.stopPropagation()
      if (macaco.mode !== 'collection') return
      const absolute = this.path === '.' ? macaco.collection.path : `${macaco.collection.path}/${this.path}`
      macaco.events.invoke('set-context-menu', { kind: 'folder', x: ev.clientX, y: ev.clientY, folder: this.path, absolute })
    }

    this.dom.folder.ondragover = (ev) => {
      // required to all drops on this element
      ev.preventDefault()
    }

    this.dom.folder.ondragenter = (ev) => {
      // set drag highlight
      ev.preventDefault()
      ev.target.classList.add('drag')
    }

    this.dom.folder.ondragleave = (ev) => {
      // remove drag highlight
      ev.preventDefault()
      ev.target.classList.remove('drag')
    }

    this.dom.folder.ondrop = (ev) => {
      // remove drag highlight
      ev.preventDefault()
      ev.target.classList.remove('drag')

      // merge all cards into this path
      macaco.ipc.invoke('set-card-folder', macaco.collection.selection, this.path)
    }
  }

  connectedCallback () {
    // the root is named after the collection folder, not after its path
    const root = (macaco.collection.path || '').split('/').filter(Boolean).pop()
    this.dom.label.innerHTML = this.path === '.' ? (root || macaco.t('library.root')) : this.path
    this.dom.count.innerHTML = this.cards.length > 0 ? this.cards.length : ''

    if (this.cards.length > 0) {
      const image = document.createElement('img')
      image.src = `../../assets/mana/${macaco.statistics.icon(this.cards)}.png`
      this.dom.icon.appendChild(image)
      this.dom.folder.classList.remove('empty')
    } else {
      this.dom.icon.innerHTML = macaco.icons.emptyFolder
      this.dom.folder.classList.add('empty')
    }

    // detect current folder
    if (macaco.collection.folder === this.path) {
      this.dom.folder.classList.add('active')
    } else {
      this.dom.folder.classList.remove('active')
    }

    // detect recent change
    if (macaco.collection.diff.includes(this.path)) {
      this.dom.folder.classList.add('recent')
    } else {
      this.dom.folder.classList.remove('recent')
    }
  }
}

customElements.define('ui-window-library-folder', UIWindowLibraryFolder)
