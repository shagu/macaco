// interface translations, every locale has the same keys as en.js
const locales = {
  en: require('./en.js'),
  de: require('./de.js'),
  fr: require('./fr.js'),
  es: require('./es.js'),
  pt: require('./pt.js'),
  it: require('./it.js')
}

// languages a user can pick for the interface, the names are shown as they are
const uiLanguages = [
  { code: 'en', name: 'English' },
  { code: 'de', name: 'Deutsch' },
  { code: 'fr', name: 'Français' },
  { code: 'es', name: 'Español' },
  { code: 'pt', name: 'Português' },
  { code: 'it', name: 'Italiano' }
]

// translate a key with {0}, {1}, .. placeholders, unknown keys fall back to english
const translate = (language, key, ...args) => {
  const locale = locales[language] || locales.en
  const text = locale[key] !== undefined ? locale[key] : locales.en[key]

  if (text === undefined) return key

  return text.replace(/\{(\d+)\}/g, (match, index) => {
    return args[index] !== undefined ? args[index] : match
  })
}

module.exports = { translate, uiLanguages }
