import { html, css } from '../widgets/m-template.js'

export default class UIWindowFooter extends HTMLElement {
  static shadow = null

  static template = html`
    <b>Macaco</b> <small>- Manage Your <b>Ma</b>gic <b>Ca</b>rd <b>Co</b>llection</small>
  `

  static style = css`
    :host {
      padding: 4px;
      text-align: center;
    }
  `

  dom = {}
  tagline = ''
  statistics = false

  // the set browser reports the selected set, the collection reports its contents
  render () {
    // the list survives filters and searches, the loaded cards do not
    const set = macaco.mode === 'sets' && macaco.sets.list.find((entry) => entry.edition === macaco.sets.edition)

    if (set) {
      this.shadow.innerHTML = macaco.t('footer.set', set.name, set.owned, set.count)
      return
    }

    if (this.statistics) {
      const value = `${this.statistics.price.sum.toFixed(2)}${macaco.cards.symbol(macaco.settings.currency)}`
      this.shadow.innerHTML = macaco.t('footer.summary', this.statistics.cards, this.statistics.folders, value)
      return
    }

    this.shadow.innerHTML = this.tagline
  }

  constructor () {
    super()

    this.shadow = this.attachShadow({ mode: 'open' })
    this.shadow.adoptedStyleSheets = [this.constructor.style]
    this.shadow.append(document.importNode(this.constructor.template, true))

    for (const e of this.shadow.querySelectorAll('*')) {
      if (e.id) this.dom[e.id] = this.shadow.getElementById(e.id)
    }

    this.tagline = this.shadow.innerHTML

    macaco.events.register('update-mode', () => this.render())
    macaco.events.register('update-sets-list', () => this.render())

    macaco.events.register('update-statistics-contents', (ev, statistics) => {
      this.statistics = statistics
      this.render()
    })
  }
}

customElements.define('ui-window-footer', UIWindowFooter)
