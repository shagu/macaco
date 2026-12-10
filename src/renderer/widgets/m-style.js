// the theme applier: flattens the active theme into css custom properties on
// :root. the theme scheme decides the mode, system follows the os setting.
const themes = macaco.themes
const root = document.documentElement
const media = window.matchMedia('(prefers-color-scheme: dark)')

let current = null

const apply = () => {
  const name = macaco.settings.theme
  const theme = themes.get(name)
  const mode = theme.scheme === 'system' ? (media.matches ? 'dark' : 'light') : theme.scheme

  current = theme
  root.style.colorScheme = mode

  for (const [token, value] of Object.entries(themes.parse(name, mode))) {
    root.style.setProperty(token, value)
  }
}

apply()

// only themes that follow the system react to a mode switch, the main process
// forces the native scheme for all others
media.addEventListener('change', () => {
  if (current && current.scheme === 'system') apply()
})

macaco.events.register('update-settings', () => apply())
