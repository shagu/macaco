// the theme applier: flattens the active theme into css custom properties on
// :root. the darkMode setting picks the mode, auto follows the os setting.
const themes = macaco.themes
const root = document.documentElement
const media = window.matchMedia('(prefers-color-scheme: dark)')

let current = null

const apply = () => {
  const name = macaco.settings.theme
  const theme = themes.get(name)
  const mode = themes.resolve(name, macaco.settings.darkMode, media.matches)

  current = theme
  root.style.colorScheme = mode

  for (const [token, value] of Object.entries(themes.parse(name, mode))) {
    root.style.setProperty(token, value)
  }
}

apply()

// only an auto choice on a system theme reacts to an os switch, the main
// process forces the native scheme for all other cases
media.addEventListener('change', () => {
  if (current && current.scheme === 'system' && macaco.settings.darkMode !== 'dark' && macaco.settings.darkMode !== 'light') apply()
})

macaco.events.register('update-settings', () => apply())
