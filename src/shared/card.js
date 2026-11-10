// card helpers shared by the main process and the renderer

// file name form of a card, used for cache entries and generated file names
const identifier = (card) => {
  return `${card.edition}.${card.number}.${card.language}${card.foil ? '.f' : ''}`
}

// grouping key of the grid, depends on the combine mode
const identity = (card, combine) => {
  if (combine === 'name' && card.metadata) return `[${card.metadata.name}]`
  if (combine === 'id') return `[${identifier(card)}]`
  return `${card.fsurl}`
}

// the price array holds [cardkingdom, cardkingdom foil, cardmarket, cardmarket foil]
const cardkingdom = (prices, foil) => {
  return (prices || [])[foil ? 1 : 0] || 0
}

const cardmarket = (prices, foil) => {
  return (prices || [])[foil ? 3 : 2] || 0
}

// cardmarket is quoted in euro, cardkingdom in dollar, the currency picks the primary one
const price = (prices, foil, currency) => {
  if (currency === 'usd') return cardkingdom(prices, foil) || cardmarket(prices, foil)
  return cardmarket(prices, foil) || cardkingdom(prices, foil)
}

const symbol = (currency) => currency === 'usd' ? '$' : '€'

// shared thresholds, null means the caller picks its own base colour
const priceColor = (value) => {
  if (value >= 10) return '#f22'
  if (value >= 5) return '#f62'
  if (value >= 1) return '#fa2'
  return null
}

module.exports = { identifier, identity, cardkingdom, cardmarket, price, priceColor, symbol }
