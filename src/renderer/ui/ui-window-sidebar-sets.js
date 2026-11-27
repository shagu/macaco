import { html, css } from '../widgets/m-template.js'

export default class UIWindowSidebarSets extends HTMLElement {
  static shadow = null

  static template = html`
    <div id="content"></div>
  `

  static style = css`
    :host {
      display: none;
    }

    :host(.visible) {
      display: block;
    }

    #content {
      margin: 8px;
    }

    #content img {
      display: block;
      width: 100%;
      aspect-ratio: 2.5/3.5;
      background: var(--widget-dark);
    }

    #content .title {
      padding-top: 8px;
      font-weight: bold;
    }

    #content .line {
      padding-top: 4px;
      color: var(--font-dark);
    }

    #content .line button {
      padding: 0 8px;
      margin-right: 4px;
      font-size: 14px;
      background: var(--widget-light);
      color: inherit;
      border: 1px var(--border-normal) solid;
      border-radius: 3px;
      cursor: pointer;
    }

    #content .text {
      padding-top: 8px;
      line-height: 1.4;
      white-space: pre-wrap;
    }

    #content .prices {
      padding-top: 8px;
      color: var(--font-dark);
      font-size: small;
    }
  `

  dom = {}
  card = null

  set (card) {
    this.card = card || null
    this.render()
  }

  render () {
    const content = this.dom.content
    content.innerHTML = ''

    const card = this.card
    if (!card) return

    macaco.sets.details(card).then((data) => {
      if (this.card !== card) return
      this.fill(content, card, data || {})
    })
  }

  fill (content, card, data) {
    const variants = data.variants && data.variants.length ? data.variants : []
    const images = variants.length ? variants : [{ path: data.image }]
    let index = 0

    const image = document.createElement('img')
    content.appendChild(image)

    const caption = document.createElement('div')
    caption.className = 'line'
    content.appendChild(caption)

    const show = () => {
      const current = images[index]

      if (current.path) {
        image.src = current.path
      } else {
        image.src = '../../assets/cards/background.jpg'
      }

      if (images.length < 2) {
        caption.textContent = ''
        return
      }

      const parts = [`${index + 1} / ${images.length}`]
      if (current.language) parts.push(current.language)
      if (current.foil) parts.push('foil')
      caption.textContent = parts.join(' · ')
    }

    if (images.length > 1) {
      const controls = document.createElement('div')
      controls.className = 'line'

      const previous = document.createElement('button')
      previous.textContent = '‹'
      previous.onclick = () => {
        index = (index + images.length - 1) % images.length
        show()
      }

      const next = document.createElement('button')
      next.textContent = '›'
      next.onclick = () => {
        index = (index + 1) % images.length
        show()
      }

      controls.appendChild(previous)
      controls.appendChild(next)
      content.appendChild(controls)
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

    const title = document.createElement('div')
    title.className = 'title'
    title.textContent = data.name || `${card.edition} ${card.number}`
    content.appendChild(title)

    const meta = document.createElement('div')
    meta.className = 'line'
    meta.textContent = [macaco.sets.name(card.edition), card.number, data.rarity].filter(Boolean).join(' · ')
    content.appendChild(meta)

    if (data.owned) {
      const owned = document.createElement('div')
      owned.className = 'line'
      owned.textContent = macaco.t('sets.owned')
      content.appendChild(owned)
    }

    if (data.type) {
      const type = document.createElement('div')
      type.className = 'line'
      type.textContent = data.type
      content.appendChild(type)
    }

    if (data.text) {
      const text = document.createElement('div')
      text.className = 'text'
      text.textContent = data.text
      content.appendChild(text)
    }

    if (data.prices && data.prices.length) {
      const prices = document.createElement('div')
      prices.className = 'prices'
      prices.textContent = `Cardmarket ${(data.prices[2] || 0).toFixed(2)} € · CardKingdom ${(data.prices[0] || 0).toFixed(2)} $`
      content.appendChild(prices)
    }

    if (data.flavor) {
      const flavor = document.createElement('div')
      flavor.className = 'prices'
      flavor.textContent = data.flavor
      content.appendChild(flavor)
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

    macaco.events.register('update-sets-selection', (ev, card) => this.set(card))
  }
}

customElements.define('ui-window-sidebar-sets', UIWindowSidebarSets)
