import './ui-style.js'

import './ui-window.js'
import './ui-window-popups.js'

import './ui-window-header.js'

import './ui-window-library.js'
import './ui-window-library-folder.js'

import './ui-window-content.js'
import './ui-window-content-card.js'

import './ui-window-overlay.js'
import './ui-window-context.js'
import './ui-window-overlay-image.js'
import './ui-window-overlay-dialog.js'
import './ui-window-overlay-draw.js'
import './ui-window-overlay-settings.js'
import './ui-window-overlay-maintenance.js'

import './ui-window-menu.js'
import './ui-window-menu-filter.js'
import './ui-window-menu-main.js'
import './ui-window-menu-statistics.js'

import './ui-window-sidebar.js'
import './ui-window-sidebar-single.js'
import './ui-window-sidebar-multi.js'
import './ui-window-sidebar-sets.js'

import './ui-window-footer.js'

// mirror the persisted settings once the preload has published the ipc bridge
window.addEventListener('DOMContentLoaded', () => {
  macaco.ipc.invoke('get-settings').then((settings) => {
    if (!settings) return
    macaco.settings = settings
    macaco.events.invoke('update-settings', settings)
  })
})

export default {}
