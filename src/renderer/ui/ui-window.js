import { html, css } from '../widgets/m-template.js'

export default class UIWindow extends HTMLElement {
  static shadow = null

  static template = html`
    <!-- Layout -->
    <ui-window-header id="header"></ui-window-header>
    <ui-window-library id="library"></ui-window-library>
    <ui-window-content id="content"></ui-window-content>
    <ui-window-sidebar id="sidebar"></ui-window-sidebar>
    <ui-window-popups id="popups"></ui-window-popups>
    <ui-window-footer id="footer"></ui-window-footer>

    <!-- Overlays -->
    <ui-window-menu></ui-window-menu>
    <ui-window-context></ui-window-context>
    <ui-window-overlay></ui-window-overlay>
  `

  static style = css`
    :host {
      width: 100%;
      height: 100%;

      display: grid;
      grid-template-areas:
        'header   header  header'
        'library  content sidebar'
        'library  popups  sidebar'
        'library  footer  sidebar'
      ;

      gap: 0px;
      grid-template-columns: auto 1fr auto;
      grid-template-rows: auto 1fr auto auto;

      border: var(--border-width) var(--border-dark) solid;
      background: var(--surface-page);
      box-sizing: border-box;
    }

    #header {
      grid-area: header;
    }

    #library {
      grid-area: library;
      min-width: 8px;
      overflow-y: auto;
      overflow-x: hidden;
    }

    #content {
      grid-area: content;
      overflow-y: auto;
      overflow-x: hidden;

      background: var(--surface-content);
      padding: 5px;

      border-left: var(--border-width) var(--border-normal) solid;
      border-right: var(--border-width) var(--border-normal) solid;
      border-bottom: var(--border-width) var(--border-normal) solid;
    }

    #sidebar {
      grid-area: sidebar;
      overflow-y: auto;
      overflow-x: hidden;

      min-width: 8px;
    }

    /* the popups are a row of their own, so they never cut the scrollbar of the content */
    #popups {
      grid-area: popups;
    }

    #footer {
      grid-area: footer;
    }
  `

  constructor () {
    super()

    this.shadow = this.attachShadow({ mode: 'open' })
    this.shadow.adoptedStyleSheets = [UIWindow.style]
    this.shadow.append(document.importNode(UIWindow.template, true))
  }
}

customElements.define('ui-window', UIWindow)
