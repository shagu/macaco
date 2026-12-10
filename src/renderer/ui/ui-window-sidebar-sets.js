import { html, css } from '../widgets/m-template.js'

// read only preview of a database printing, laid out like the collection sidebar
export default class UIWindowSidebarSets extends HTMLElement {
  static shadow = null

  static template = html`
    <m-grid vertical=1>
      <div>
        <img id="image" src="../../assets/cards/background.jpg" />
      </div>

      <m-grid horizontal=1 id="variants">
        <div class="left" id="variant-label"></div>
        <div class="right">
          <m-button id="previous">‹</m-button>
          <m-button id="next">›</m-button>
        </div>
      </m-grid>

      <m-grid horizontal=1>
        <div class="left" id="edition-label">${macaco.t('sidebar.edition')}</div>
        <div class="right" id="edition-value"></div>
      </m-grid>

      <m-grid horizontal=1>
        <div class="left" id="number-label">${macaco.t('sidebar.number')}</div>
        <div class="right" id="number-value"></div>
      </m-grid>

      <m-grid horizontal=1>
        <div class="left" id="owned-label">${macaco.t('sidebar.owned')}</div>
        <div class="right" id="owned-value"></div>
      </m-grid>

      <m-grid horizontal=1>
        <div class="left" id="price-cm-label">Card Market</div>
        <div class="right" id="price-cm-value">${macaco.t('common.na')}</div>
      </m-grid>

      <m-grid horizontal=1>
        <div class="left" id="price-ck-label">Card Kingdom</div>
        <div class="right" id="price-ck-value">${macaco.t('common.na')}</div>
      </m-grid>

      <div id="metadata"></div>
    </m-grid>
  `

  static style = css`
    :host {
      display: none;
    }

    :host(.visible) {
      display: block;
    }

    #image {
      width: 100%;
      aspect-ratio: 2.5/3.5;
      border: var(--border-width) var(--border-normal) solid;
      border-radius: var(--radius-sm);
      box-sizing: border-box;
    }

    #metadata {
      overflow: auto;
      border: var(--border-width) var(--border-normal) solid;
      background: var(--surface-content);
      color: var(--font-normal);
      padding: 4px;
      line-height: 20px;
      text-align: left;
      margin: 4px 0px;
      border-radius: var(--radius-sm);

      /* the box sits on the content surface again, undo the sidebar palette */
      --font-dark: var(--content-font-dark);
      --font-normal: var(--content-font-normal);
      --font-light: var(--content-font-light);
      --border-dark: var(--content-border-dark);
      --border-normal: var(--content-border-normal);
      --border-light: var(--content-border-light);
    }

    #metadata img {
      height: 14px;
      vertical-align: middle;
      margin: 0px 1px;
    }

    #metadata small img {
      height: 12px;
      vertical-align: middle;
      margin: 0px 1px;
    }

    #metadata #quote {
      font-style: italic;
      color: var(--font-dark);

      border-top: var(--border-width) var(--border-normal) solid;
      padding: 2px 0px;
      margin: 4px 0px;
    }

    #metadata #type {
      border-bottom: var(--border-width) var(--border-normal) solid;
      padding: 2px 0px;
      margin: 4px 0px;
    }

    #metadata div.vspacer {
      height: 8px;
    }

    #metadata-mana {
      float: right;
    }

    #metadata-mana img {
      height: 16px;
    }

    m-grid[vertical] {
      padding: 8px;
    }

    m-grid[horizontal] {
      padding: 4px 0px;
    }

    #variants m-button {
      padding: 0 8px;
      margin-left: 4px;
      font-size: 14px;
    }

    .left {
      text-align: left;
    }

    .right {
      text-align: right;
    }
  `

  dom = {}
  card = null

  set (card) {
    this.card = card || null
    this.render()
  }

  render () {
    const card = this.card

    this.dom.image.src = '../../assets/cards/background.jpg'
    this.dom.metadata.innerHTML = ''
    this.dom['variant-label'].innerText = ''
    this.dom.variants.style.display = 'none'
    this.dom['edition-value'].innerText = ''
    this.dom['number-value'].innerText = ''
    this.dom['owned-value'].innerText = ''

    this.dom['price-cm-value'].innerHTML = macaco.t('common.na')
    this.dom['price-cm-value'].style.color = 'var(--font-normal)'
    this.dom['price-ck-value'].innerHTML = macaco.t('common.na')
    this.dom['price-ck-value'].style.color = 'var(--font-normal)'

    if (!card) return

    macaco.sets.details(card).then((data) => {
      if (this.card !== card) return
      this.fill(card, data || {})
    })
  }

  fill (card, data) {
    // a printing can have several files, for example a scan next to the official image.
    // the cached thumbnail shows right away, the full image replaces it once fetched
    const variants = data.variants && data.variants.length ? data.variants : []
    const images = variants.length ? variants : [{ path: data.image || card.image }]
    let index = 0

    const show = () => {
      const current = images[index]

      this.dom.image.src = current.path || '../../assets/cards/background.jpg'
      this.dom.variants.style.display = images.length > 1 ? 'grid' : 'none'

      const parts = [`${index + 1} / ${images.length}`]
      if (current.language) parts.push(current.language)
      if (current.foil) parts.push('foil')
      this.dom['variant-label'].innerText = parts.join(' · ')
    }

    this.dom.previous.onclick = (ev) => {
      index = (index + images.length - 1) % images.length
      show()
    }

    this.dom.next.onclick = (ev) => {
      index = (index + 1) % images.length
      show()
    }

    // printings without an image get one fetched once
    if (!data.image) {
      macaco.sets.image(card).then((path) => {
        if (!path || this.card !== card) return

        images[0].path = path
        show()
      })
    }

    show()

    const name = data.name || macaco.t('common.unknownCard')
    const type = data.type || ''
    const flavor = data.flavor || false
    const text = macaco.getTextHtml(data.text)
    const mana = macaco.getTextHtml(data.mana)

    this.dom.metadata.innerHTML = `
      <span id="metadata-mana">
        ${mana}
      </span>
      <b>${name}</b><br/>
      <div id=type>${type}</div>
      ${text}
      ${flavor && flavor != null ? `<div id=quote>${flavor}</div>` : ''}
    `

    if (data.prices && data.prices.length) {
      const cm = macaco.cards.cardmarket(data.prices, false)
      const ck = macaco.cards.cardkingdom(data.prices, false)

      this.dom['price-cm-value'].innerHTML = `${cm.toFixed(2)} €`
      this.dom['price-cm-value'].style.color = macaco.cards.priceColor(cm) || 'var(--font-normal)'

      this.dom['price-ck-value'].innerHTML = `${ck.toFixed(2)} $`
      this.dom['price-ck-value'].style.color = macaco.cards.priceColor(ck) || 'var(--font-normal)'
    }

    this.dom['edition-value'].innerText = macaco.sets.name(card.edition)
    this.dom['number-value'].innerText = card.number
    this.dom['owned-value'].innerText = data.owned ? macaco.t('common.yes') : macaco.t('common.no')
  }

  constructor () {
    super()

    this.shadow = this.attachShadow({ mode: 'open' })
    this.shadow.adoptedStyleSheets = [this.constructor.style]
    this.shadow.append(document.importNode(this.constructor.template, true))

    for (const e of this.shadow.querySelectorAll('*')) {
      if (e.id) this.dom[e.id] = this.shadow.getElementById(e.id)
    }

    macaco.events.register('update-sets-selection', (ev, card) => this.set(card))
  }
}

customElements.define('ui-window-sidebar-sets', UIWindowSidebarSets)
