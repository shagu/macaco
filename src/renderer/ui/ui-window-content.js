import { html, css } from '../widgets/m-template.js'

export default class UIWindowContent extends HTMLElement {
  static shadow = null

  static template = html`
    <div id="sets-toolbar">
      <m-toggle id="sets-filter" value="all">
        <button type="button" value="all">${macaco.t('content.all')}</button>
        <button type="button" value="missing">${macaco.t('content.missing')}</button>
        <button type="button" value="owned">${macaco.t('content.owned')}</button>
      </m-toggle>

      <span id="sets-summary"></span>

      <m-button id="sets-download" disabled>${macaco.icons.download}<span id="sets-download-label">${macaco.t('content.present')}</span></m-button>
    </div>

    <div id="cards">
      <div id="welcome">
        <div id="icon">
          <img src="../../icon.png"/>
        </div>
        <div id="header">${macaco.t('content.title')}</div>
        <div id="text">
          ${macaco.t('content.welcome')}
        </div>
      </div>
      <div id="select-rect"></div>
    </div>
  `

  static style = css`
    #cards {
      position: relative;
      min-width: 100%;
      min-height: 100%;
    }

    #sets-toolbar {
      display: none;
      align-items: center;
      gap: 12px;

      position: sticky;
      top: -5px;
      z-index: 5;

      /* cancel the padding of the content box, so the bar reaches its edges */
      margin: -5px -5px 0 -5px;
      padding: 6px;

      background: var(--surface-header);
      border-bottom: var(--border-width) var(--border-dark) solid;
    }

    :host(.sets) #sets-toolbar {
      display: flex;
    }

    #sets-filter {
      height: 30px;
    }

    #sets-filter button {
      padding: 0 10px;
    }

    #sets-summary {
      flex: 1;
      text-align: center;

      color: var(--font-dark);
      white-space: nowrap;
    }

    #sets-download {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    #sets-download svg {
      height: 14px;
      aspect-ratio: 1/1;
      fill: currentColor;
      pointer-events: none;
    }

    #select-rect {
      position: absolute;
      display: none;
      border: 1px var(--color-notify) solid;
      background: var(--color-accent);
      opacity: 0.4;
      z-index: 10;
      pointer-events: none;
    }

    #welcome {
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);

      display: grid;
      grid-template-areas:
        'icon  header'
        'icon  text'
      ;

      align-items: center;
      justify-content: center;

      gap: 4px;

      color: var(--font-dark);
      width: 50%;
      max-width: 460px;
      height: min-content;
    }

    #welcome #header {
      grid-area: header;
      font-size: 24pt;
    }

    #welcome #text {
      grid-area: text;
      font-size: 12pt;
    }

    #welcome #icon {
      grid-area: icon;
    }

    #welcome #icon img {
      margin: 0px 4px;
      filter: grayscale(0.9) opacity(50%);
      max-height: 80px;
      aspect-ratio: 1/1;
    }
  `

  dom = {}
  cards = []
  view = []

  constructor () {
    super()

    this.shadow = this.attachShadow({ mode: 'open' })
    this.shadow.adoptedStyleSheets = [this.constructor.style]
    this.shadow.append(document.importNode(this.constructor.template, true))

    for (const e of this.shadow.querySelectorAll('*')) {
      if (e.id) this.dom[e.id] = this.shadow.getElementById(e.id)
    }

    // right click on empty space offers the folder wide actions
    this.dom.cards.oncontextmenu = (ev) => {
      ev.preventDefault()
      if (macaco.mode !== 'collection') return
      macaco.events.invoke('set-context-menu', { kind: 'content', x: ev.clientX, y: ev.clientY })
    }

    // rectangle selection state
    let rect = null
    let rectStart = null
    let rectAdditive = false
    let rectDrawn = false
    let rectBase = []
    let rectAnchor = null

    const rectShow = (box) => {
      this.dom['select-rect'].style.left = `${box.x}px`
      this.dom['select-rect'].style.top = `${box.y}px`
      this.dom['select-rect'].style.width = `${box.w}px`
      this.dom['select-rect'].style.height = `${box.h}px`
      this.dom['select-rect'].style.display = 'block'
    }

    const rectHide = () => {
      this.dom['select-rect'].style.display = 'none'
    }

    const rectCoords = (ev) => {
      const bounds = this.dom.cards.getBoundingClientRect()
      const x = Math.max(0, Math.min(ev.clientX - bounds.left, this.dom.cards.offsetWidth))
      const y = Math.max(0, Math.min(ev.clientY - bounds.top, this.dom.cards.offsetHeight))
      return { x, y }
    }

    const rectStop = () => {
      document.removeEventListener('mousemove', rectMove)
      document.removeEventListener('mouseup', rectFinish)
      window.removeEventListener('blur', rectFinish)
      rectHide()
      rect = null
      rectStart = null
      rectDrawn = false
    }

    const rectMove = (ev) => {
      if (!rectStart) return

      // a lost mouseup would leave the rectangle on screen
      if (ev.buttons === 0) {
        rectFinish()
        return
      }

      const pos = rectCoords(ev)
      if (!rectDrawn) {
        // ignore tiny movements, a plain click should still work
        if (Math.abs(pos.x - rectStart.x) < 4 && Math.abs(pos.y - rectStart.y) < 4) return
        rectDrawn = true
      }

      rect = {
        x: Math.min(rectStart.x, pos.x),
        y: Math.min(rectStart.y, pos.y),
        w: Math.abs(pos.x - rectStart.x),
        h: Math.abs(pos.y - rectStart.y)
      }
      rectShow(rect)
      rectSelect(rect)
    }

    // select every card whose bounds are touched by the rectangle
    const rectSelect = (box) => {
      const selection = []
      let anchor = null
      for (const element of this.cards) {
        const l = element.offsetLeft
        const t = element.offsetTop
        const r = l + element.offsetWidth
        const b = t + element.offsetHeight
        if (l <= box.x + box.w && r >= box.x && t <= box.y + box.h && b >= box.y) {
          for (const card of element.cards) selection.push(card)
          anchor = element
        }
      }

      // merge with the existing selection in additive mode
      if (rectAdditive) {
        for (const card of selection) {
          if (!macaco.collection.selection.includes(card)) {
            macaco.collection.selection.push(card)
          }
        }
      } else {
        macaco.collection.selection = selection
      }

      macaco.collection.anchor = anchor
      macaco.events.invoke('update-collection-selection', macaco.collection.selection)
    }

    const rectFinish = () => {
      // the selection is already applied live while dragging
      const drawn = rectDrawn
      rectStop()
      if (!drawn) return

      // suppress the click event right after a rectangle drag
      this.rectDragged = true
    }

    document.addEventListener('keydown', (event) => {
      /* ignore while a text input owns the focus */
      if (macaco.isTyping(event)) return

      /* shortcuts act on the collection, not on the card database */
      if (macaco.mode === 'sets') return

      /* escape cancels an active rectangle selection */
      if (event.code === 'Escape' && rectStart) {
        // restore the selection from before the drag
        macaco.collection.selection = rectBase
        macaco.collection.anchor = rectAnchor
        macaco.events.invoke('update-collection-selection', macaco.collection.selection)
        rectStop()
        return
      }

      if (event.ctrlKey && event.code === 'KeyA') {
        macaco.collection.selection = []
        for (const cluster of this.view) {
          cluster.forEach((card) => macaco.collection.selection.push(card))
        }
        macaco.events.invoke('update-collection-selection', macaco.collection.selection)
      } else if (event.code === 'Delete') {
        if (macaco.collection.selection.length > 0) {
          /* clone current selection */
          const selection = []
          macaco.collection.selection.forEach((el) => selection.push(el))

          /* show dialog */

          const dialog = {
            title: macaco.t('context.deleteTitle'),
            label: macaco.t('context.deleteLabel', selection.length),
            yes: {
              label: macaco.t('common.yes'),
              function: (ev) => {
                macaco.events.invoke('set-statistics-selection', [])
                macaco.ipc.invoke('delete-card', selection)
              }
            },
            no: {
              label: macaco.t('common.cancel'),
              function: (ev) => {}
            }
          }

          macaco.events.invoke('set-overlay-dialog', dialog)
        }
      } else if (event.code === 'Escape') {
        macaco.collection.selection = []
        macaco.events.invoke('update-collection-selection', macaco.collection.selection)
      }
    })

    this.dom.cards.onmousedown = (ev) => {
      // the database view has no selection
      if (macaco.mode === 'sets') return

      // start a rectangle selection on empty space
      if (ev.button !== 0) return
      if (this.cards.length === 0) return
      if (ev.target.closest('ui-window-content-card')) return

      ev.preventDefault()
      rectStart = rectCoords(ev)
      rectAdditive = ev.ctrlKey || ev.shiftKey
      rectDrawn = false
      rectBase = [...macaco.collection.selection]
      rectAnchor = macaco.collection.anchor
      document.addEventListener('mousemove', rectMove)
      document.addEventListener('mouseup', rectFinish)
      window.addEventListener('blur', rectFinish)
    }

    this.dom.cards.onclick = (ev) => {
      // ignore the click event right after a rectangle drag
      if (this.rectDragged) {
        this.rectDragged = false
        return
      }

      macaco.collection.selection = []
      macaco.events.invoke('update-collection-selection', macaco.collection.selection)
    }

    const resolveAnchor = () => {
      const anchor = macaco.collection.anchor
      if (!anchor) return -1

      // anchor element might be gone after a view rebuild
      const index = this.cards.indexOf(anchor)
      if (index >= 0) return index

      const ref = anchor.cards && anchor.cards[0]
      if (!ref) return -1
      return this.cards.findIndex((element) => element.cards[0] === ref)
    }

    macaco.events.register('select-card-range', (ev, element) => {
      // select every card between the anchor and the clicked element
      const from = resolveAnchor()
      const to = this.cards.indexOf(element)

      // no valid anchor, fall back to a plain click
      if (from < 0 || to < 0) {
        macaco.collection.anchor = element
        element.selector(false)
        return
      }

      const [first, last] = from < to ? [from, to] : [to, from]
      const selection = []
      for (let i = first; i <= last; i++) {
        for (const card of this.cards[i].cards) {
          selection.push(card)
        }
      }

      macaco.collection.selection = selection
      macaco.collection.anchor = this.cards[last]
      macaco.events.invoke('update-collection-selection', selection)
    })

    const updateSelection = (ev, selection) => {
      // remove previous selections
      for (const element of this.cards) {
        element.classList.remove('active')
        element.classList.remove('recent')
      }

      // add active class to selected groups
      for (const element of this.cards) {
        for (const selected of macaco.collection.selection) {
          if (element.cards.includes(selected)) {
            element.classList.add('active')
          }
        }
      }

      // add recent class to recently changed groups
      for (const element of this.cards) {
        for (const card of element.cards) {
          if (macaco.collection.diff.includes(card.fsurl)) {
            this.scrollTop = element.offsetTop - element.offsetHeight
            element.classList.add('recent')
          }
        }
      }
    }

    const updateView = (ev, view) => {
      // clear current view
      this.dom.cards.innerHTML = ''

      // keep the selection rectangle attached to the cards container
      this.dom.cards.appendChild(this.dom['select-rect'])

      // cache dom object of same cards
      this.cards = []
      this.view = view

      // add card for each entry in view
      for (const cluster of view) {
        const element = document.createElement('ui-window-content-card')
        element.cards = cluster
        this.dom.cards.appendChild(element)
        this.cards.push(element)
      }

      // update selected cards
      updateSelection()
    }

    /* set browser mode */
    const renderSetsToolbar = () => {
      const sets = macaco.sets
      const owned = sets.cards.filter((card) => card.owned).length
      const shown = sets.view().length

      this.dom['sets-filter'].value = sets.filter

      this.dom['sets-summary'].innerText = sets.query
        ? macaco.t('sets.results', shown, owned)
        : macaco.t('sets.summary', owned, sets.cards.length, shown)

      const missing = sets.missing()

      this.dom['sets-download'].toggleAttribute('disabled', !missing)
      if (!this.downloading) {
        this.dom['sets-download-label'].textContent = missing ? macaco.t('content.download', missing) : macaco.t('content.present')
      }
    }

    this.dom['sets-filter'].addEventListener('change', (ev) => {
      macaco.events.invoke('sets-filter', this.dom['sets-filter'].value)
    })

    this.dom['sets-download'].onclick = (ev) => {
      this.downloading = true
      this.dom['sets-download'].toggleAttribute('disabled', true)
      this.dom['sets-download-label'].textContent = macaco.t('content.downloading')
      macaco.sets.download()
    }

    macaco.ipc.register('browser-progress', (ev, info) => {
      if (info.done < info.total) {
        this.dom['sets-download-label'].textContent = macaco.t('content.progress', info.done, info.total)
        return
      }

      this.downloading = false
      this.dom['sets-download-label'].textContent = info.total ? macaco.t('content.present') : macaco.t('content.nothing')

      // reload the set so the fetched images show up
      if (info.edition === macaco.sets.edition) macaco.sets.select(info.edition)
    })

    const updateSetsView = (ev, view) => {
      if (macaco.mode !== 'sets') return

      this.dom.cards.innerHTML = ''
      this.dom.cards.appendChild(this.dom['select-rect'])

      this.cards = []

      for (const card of view) {
        const element = document.createElement('ui-window-content-card')
        element.cards = [card]
        element.classList.add('sets')
        if (!card.owned) element.classList.add('missing')
        this.dom.cards.appendChild(element)
        this.cards.push(element)
      }

      renderSetsToolbar()
    }

    macaco.events.register('update-sets-view', updateSetsView)

    // a downloaded image replaces the placeholder of its card
    macaco.events.register('update-sets-image', (ev, card, path) => {
      const element = this.cards.find((entry) => entry.cards[0] === card)
      if (element) element.artwork(path)

      // the card is no longer missing, so the download label counts one less
      if (this.classList.contains('sets')) renderSetsToolbar()
    })

    macaco.events.register('update-mode', (ev, mode) => {
      this.classList.toggle('sets', mode === 'sets')
      this.downloading = false

      if (mode === 'sets') {
        updateSetsView(null, macaco.sets.view())
        return
      }

      this.dom.cards.innerHTML = ''
      this.dom.cards.appendChild(this.dom['select-rect'])
      this.cards = []

      macaco.events.invoke('set-collection-view')
    })

    macaco.events.register('update-collection-selection', updateSelection)
    macaco.events.register('update-collection-view', updateView)
  }
}

customElements.define('ui-window-content', UIWindowContent)
