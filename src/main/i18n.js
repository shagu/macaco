const settings = require('./settings.js')
const { translate } = require('../shared/locale/index.js')

// translate with the interface language chosen in the settings
module.exports = {
  t: (key, ...args) => translate(settings.read().uiLanguage, key, ...args)
}
