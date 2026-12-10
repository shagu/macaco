import { html, css } from './m-template.js'

// segmented control: exactly one of the slotted options is active at a time
export default class MToggle extends HTMLElement {
  static observedAttributes = ['value']
  static shadow = null

  static template = html`
    <slot></slot>
  `

  static style = css`
    :host {
      display: inline-grid;
      grid-auto-flow: column;
      align-items: stretch;

      box-sizing: border-box;
      border: var(--border-width) var(--border-normal) solid;
      border-radius: var(--radius-sm);
      overflow: hidden;
      background: var(--widget-light);
    }

    ::slotted(*) {
      border: none;
      background: transparent;
      color: var(--font-dark);
      cursor: pointer;
    }

    ::slotted(.segment) {
      border-left: var(--border-width) var(--border-normal) solid;
    }

    ::slotted(:hover) {
      background: var(--widget-normal);
    }

    ::slotted(.active) {
      background: var(--widget-dark);
      color: var(--font-normal);
    }
  `

  get value () {
    return this.getAttribute('value') || ''
  }

  set value (value) {
    this.setAttribute('value', value)
  }

  attributeChangedCallback () {
    this.render()
  }

  render () {
    const options = [...this.children]

    for (const [index, option] of options.entries()) {
      const active = option.getAttribute('value') === this.value

      option.classList.toggle('active', active)
      option.classList.toggle('segment', index > 0)
      option.setAttribute('aria-pressed', `${active}`)
    }
  }

  connectedCallback () {
    this.render()

    this.addEventListener('click', (ev) => {
      const option = ev.target.closest('[value]')
      if (!option || option.parentElement !== this) return

      this.value = option.getAttribute('value')
      this.dispatchEvent(new Event('change'))
    })
  }

  constructor () {
    super()

    this.shadow = this.attachShadow({ mode: 'open' })
    this.shadow.adoptedStyleSheets = [this.constructor.style]
    this.shadow.append(document.importNode(this.constructor.template, true))
  }
}

customElements.define('m-toggle', MToggle)
