import { html, css } from '../widgets/m-template.js'

export default class UIWindowContentCard extends HTMLElement {
  static shadow = null
  static observer = null

  static template = html`
  `

  static style = css`
    :host {
      display: inline-block;
      margin: 4px;
      padding: 8px;
      overflow: hidden;
      width: 128px;
      min-height: 200px;
      border: 1px rgba(0,0,0,0) solid;
      border-radius: var(--radius-sm);
      position: relative;
      z-index: 1;
    }

    :host(:hover) {
      background: var(--color-hover);
    }

    :host(.active), :host(.active:hover) {
      background: var(--color-accent);
    }

    :host(.recent) {
      background: var(--color-hover);
      border-color: var(--color-notify);
    }

    * {
      pointer-events: none;
    }

    #title {
      white-space: nowrap;
      text-overflow: ellipsis;
      overflow: hidden;
      text-align: center;
      font-size: 10pt;
      width: 100%;
    }

    #frame {
      width: 128px;
      height: 176px;
      outline: 1px var(--border-normal) solid;
    }

    #image {
      display: block;
      width: 128px;
      height: 176px;
      opacity: 0;
      transition: opacity 0.12s ease-in;
    }

    /* cards of the database that the collection does not own */
    :host(.missing) {
      opacity: 0.55;
    }

    :host(.missing) #image {
      filter: grayscale(1);
    }

    :host(.sets) #count {
      display: none !important;
    }

    #price {
      display: inline-block;
      background-color: rgba(0, 0, 0, 0.75);
      position: absolute;
      text-align: right;
      font-size: small;
      padding: 5px 10px;
      right: 8px;
      top: 25px;
    }

    #count {
      background-color: rgba(0, 0, 0, 0.75);
      position: absolute;
      font-size: large;
      padding: 5px 10px;
      margin-left: auto;
      margin-right: auto;
      width: min-content;
      color: #fff;
      left: 0;
      right: 0;
      bottom: 50px;
      text-align: center;
    }
  `

  selector (multiselect, drag) {
    let hasSelected = false
    let allSelected = true

    for (const card of this.cards) {
      if (macaco.collection.selection.includes(card)) {
        hasSelected = true
      } else {
        allSelected = false
      }
    }

    if (multiselect) {
      if (allSelected && !drag) {
        // remove every card from selection
        for (const card of this.cards) {
          macaco.collection.selection.splice(macaco.collection.selection.indexOf(card), 1)
        }
      } else {
        // add every card to selection
        for (const card of this.cards) {
          if (!macaco.collection.selection.includes(card)) {
            macaco.collection.selection.push(card)
          }
        }
      }
    } else {
      // deselect everything in most cases
      if (!hasSelected || !drag) {
        macaco.collection.selection = []
      }

      // select current card if not already selected
      if (this.cards[0] && !macaco.collection.selection.includes(this.cards[0])) {
        macaco.collection.selection.push(this.cards[0])
      }
    }

    // trigger ui collection-selection updates
    macaco.events.invoke('update-collection-selection', macaco.collection.selection)
  }

  static contextmenu (ev) {
    ev.preventDefault()
    ev.stopPropagation()

    // the collection menu does not apply to database printings
    if (macaco.mode === 'sets') return

    const card = this.cards[0]
    if (!card) return

    // right clicking inside a selection keeps it, otherwise select this card
    if (!macaco.collection.selection.includes(card)) {
      macaco.collection.anchor = this
      this.selector(false)
    }

    macaco.events.invoke('set-context-menu', {
      kind: 'cards',
      x: ev.clientX,
      y: ev.clientY,
      cards: [...macaco.collection.selection],
      card,
      image: card.mtime ? `${card.fsurl}?d=${card.mtime}` : card.fsurl
    })
  }

  static dragend (ev) {
    macaco.events.invoke('set-dragging', false)
  }

  static click (ev) {
    // the database view has no selection, it only shows the preview
    if (macaco.mode === 'sets') {
      ev.stopPropagation()
      macaco.events.invoke('sets-select-card', this.cards[0])
      return
    }

    // shift+click extends the selection from the anchor
    if (ev.shiftKey && macaco.collection.anchor) {
      macaco.events.invoke('select-card-range', this)
    } else {
      macaco.collection.anchor = this
      this.selector(ev.ctrlKey)
    }
    ev.stopPropagation()
  }

  static dragstart (ev) {
    // database printings cannot be dragged into the collection
    if (macaco.mode === 'sets') {
      ev.preventDefault()
      return
    }

    // empty folders have to show up as drop targets
    macaco.events.invoke('set-dragging', true)

    macaco.collection.anchor = this
    // handle click event
    this.selector(ev.ctrlKey, true)

    // set the current selection to the object
    const selection = JSON.stringify(macaco.collection.selection)
    ev.dataTransfer.setData('text/plain', selection)
    ev.dataTransfer.effectAllowed = 'copy'
    ev.dataTransfer.dropEffect = 'copy'

    // set drag image
    const dragger = document.createElement('div')
    document.body.appendChild(dragger)

    dragger.setAttribute('id', 'dragger')
    dragger.style = `
      position: absolute;
      height: 0px;
      width: 0px;
      top: -1500px;
      background: #0f0;
      clear: both;
    `

    let spacer = 0
    let count = 0
    const seen = new Set()
    for (const card of macaco.collection.selection) {
      // the grid shows one element per identity, so identical cards must not add a spacer
      const id = macaco.identity(card)
      if (seen.has(id)) continue
      seen.add(id)

      if (card.fsurl && count <= 10) {
        const image = document.createElement('img')
        dragger.appendChild(image)

        // same url as the grid, so the browser paints the already decoded image
        image.src = card.fsurl
        if (card.mtime) image.src += '?d=' + card.mtime

        image.style = `
          position: absolute;
          margin: ${spacer}px 0px;
          width: 96px;
          height: 132px;
        `

        spacer += 10
        count += 1
      }
    }

    setTimeout(() => { document.body.removeChild(dragger) }, 1)
    ev.dataTransfer.setDragImage(dragger, -10, -10)
  }

  state (state) {
    this.className = state || 'normal'
  }

  disconnectedCallback () {
    if (UIWindowContentCard.observer) UIWindowContentCard.observer.unobserve(this)
  }

  connectedCallback () {
    const observer = UIWindowContentCard.observer

    if (observer) {
      observer.observe(this)
      return
    }

    // the cards scroll inside their shadow host, so that host must be the observer
    // root, a rootMargin on the viewport is clipped away by the scroll container
    const root = this.getRootNode().host

    UIWindowContentCard.observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.populate()
        } else {
          entry.target.release()
        }
      })
    }, { root, rootMargin: '2000px 0px' })

    UIWindowContentCard.observer.observe(this)
  }

  dom = {}
  frame = null
  image = null
  populated = false

  populate () {
    // abort here on missing card data
    if (!this.cards || !this.cards[0]) return

    if (this.populated) {
      this.render()
      return
    }

    // set basics
    this.setAttribute('draggable', true)
    this.ondragend = UIWindowContentCard.dragend
    this.ondragstart = UIWindowContentCard.dragstart
    this.onclick = UIWindowContentCard.click
    this.oncontextmenu = UIWindowContentCard.contextmenu

    // attach meta information
    const card = this.cards[0]
    const amount = this.cards.length

    const title = document.createElement('div')
    title.setAttribute('id', 'title')
    title.innerHTML = Object.keys(card.metadata).length > 0
      ? card.name
      : `${card.edition}: ${card.number}`
    this.shadow.appendChild(title)

    const count = document.createElement('div')
    count.setAttribute('id', 'count')
    count.innerHTML = `${amount}x`
    this.shadow.appendChild(count)

    if (amount > 0) {
      count.style.display = 'inline-block'
    } else {
      count.style.display = 'none'
    }

    const price = document.createElement('div')
    price.setAttribute('id', 'price')

    const currency = macaco.settings.currency
    const worth = card.metadata && card.metadata.prices ? macaco.cards.price(card.metadata.prices, card.foil, currency) : null

    if (worth !== null) {
      price.innerHTML = `${worth.toFixed(2)}${macaco.cards.symbol(currency)}`
      price.style.color = macaco.cards.priceColor(worth) || '#fff'
    } else {
      price.innerHTML = macaco.t('common.na')
      price.style.color = '#555'
    }

    this.shadow.appendChild(price)

    this.populated = true
    this.render()
  }

  // the artwork is dropped when a card leaves the viewport, so it is added here
  render () {
    if (this.frame) return

    const card = this.cards[0]
    const frame = document.createElement('div')
    frame.setAttribute('id', 'frame')

    const image = document.createElement('img')
    image.setAttribute('id', 'image')

    // database printings point straight at their image file, unknown ones show the card back
    image.src = card.image || card.fsurl || '../../assets/cards/background.jpg'
    if (card.mtime) image.src += '?d=' + card.mtime

    // fade only the artwork, the frame stays visible while scrolling
    image.addEventListener('load', () => { image.style.opacity = 1 }, { once: true })

    frame.appendChild(image)
    this.frame = frame
    this.image = image
    this.shadow.insertBefore(frame, this.shadow.firstChild)
  }

  // swap the artwork, used when a downloaded image arrives after the card is drawn
  artwork (path) {
    if (this.image) this.image.src = path
  }

  release () {
    if (!this.frame) return

    this.frame.remove()
    this.frame = null
    this.image = null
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

customElements.define('ui-window-content-card', UIWindowContentCard)
