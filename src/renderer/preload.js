const { ipcRenderer } = require('electron')

// settings are needed before the page scripts render their texts
window.macacoSettings = ipcRenderer.sendSync('get-settings-sync')

window.addEventListener('DOMContentLoaded', () => {
  // list of all events sent from main process to frontend
  const events = [
    'update-collection',
    'update-card-preview',
    'browser-progress',
    'set-popup'
  ]

  // ipc-on: register all events to macaco functions
  for (const event of events) {
    ipcRenderer.on(event, (...args) => {
      macaco.ipc.on[event] = macaco.ipc.on[event] || []
      for (const runner of macaco.ipc.on[event]) {
        runner(...args)
      }
    })
  }

  // ipc-invoke: store ipc function on all triggers
  macaco.ipc.invoke = (ev, ...args) => {
    return ipcRenderer.invoke(ev, ...args)
  }
})
