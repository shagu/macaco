const interval = 250

class Shared {
  static rootdir
  static userdir
  static window
  static popups = {}

  static unit = (bytes) => {
    if (bytes === 0 || !bytes) return '0'

    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = parseInt(Math.floor(Math.log(bytes) / Math.log(1024)))

    if (i === 0) {
      return bytes + ' ' + sizes[i]
    } else {
      return (bytes / Math.pow(1024, i)).toFixed(1) + ' ' + sizes[i]
    }
  }

  // the title identifies a popup in the renderer, concurrent tasks need their own
  static popup (title, text, small, progress) {
    const state = Shared.popups[title] || (Shared.popups[title] = { time: 0, timer: 0 })

    const send = () => {
      state.time = Date.now()
      state.timer = 0
      Shared.window.webContents.send('set-popup', title, text, small, progress)
    }

    // a scan sends one message per card, the renderer needs only a few per second
    const burst = Date.now() - state.time < interval

    clearTimeout(state.timer)
    state.timer = 0

    if (!burst) {
      send()
      return
    }

    // coalesce a burst into one trailing message, so the final progress is never lost
    state.timer = setTimeout(send, interval)
  }
}

module.exports = Shared
