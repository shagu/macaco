const fs = require('fs')
const filesystem = require('./filesystem.js')

class TextFile {
  sort (a, b) {
    if ((a.edition || 0) !== (b.edition || 0)) {
      return a.edition < b.edition ? -1 : 1
    }

    const as = a.number; const bs = b.number
    return as.localeCompare(bs, undefined, { numeric: true })
  }

  // sorted copy with duplicates grouped, the caller still owns the live array
  grouped (cards, key) {
    const groups = []
    const seen = new Map()

    for (const card of [...cards].sort(this.sort)) {
      const id = key(card)
      if (!seen.has(id)) {
        seen.set(id, [])
        groups.push(seen.get(id))
      }
      seen.get(id).push(card)
    }

    return groups
  }

  cards (cards, folder) {
    let string = ''

    for (const group of this.grouped(cards, (card) => filesystem.identifier(card))) {
      const card = group[0]
      const line = `${group.length}x ${card.name} [${filesystem.identifier(card)}]`

      if (folder) {
        // windows folder keys use the platform separator, the file format keeps slashes
        string += `${folder.replaceAll('\\', '/').replace(':', '\\:')}: ${line}\r\n`
      } else {
        string += `${line}\r\n`
      }
    }

    return string
  }

  manaboxCards (cards) {
    let string = ''

    // manaBox knows no language, copies of a printing merge into one line
    for (const group of this.grouped(cards, (card) => `${card.edition}.${card.number}${card.foil ? '.f' : ''}`)) {
      const card = group[0]
      string += `${group.length} ${card.name} (${card.edition.toUpperCase()}) ${card.number}${card.foil ? ' F' : ''}\r\n`
    }

    return string
  }

  deckstatsCards (cards) {
    let string = ''

    // deckstats knows no language either, copies of a printing merge into one line
    for (const group of this.grouped(cards, (card) => `${card.edition}.${card.number}${card.foil ? '.f' : ''}`)) {
      const card = group[0]
      string += `${group.length} [${card.edition.toUpperCase()}#${card.number}] ${card.name}${card.foil ? ' *F*' : ''}\r\n`
    }

    return string
  }

  meta (string) {
    if (!string) return []

    const meta = string.split('.')
    return [meta[0], meta[1], meta[2], !!meta[3]]
  }

  parse (line, dir) {
    line = line.replaceAll('\\:', '_!COLON!_')
    const collection = line.match(/(.*?): (.*?)x (.*?) ?\[(.*)\]/i)
    const decklist = line.match(/(.*?)x (.*?) ?\[(.*)\]/i)
    const manabox = line.match(/^\s*(\d+)x?\s+(.+?)\s*\(([a-zA-Z0-9]+)\)\s+(\S+)(?:\s+(F))?\s*$/i)
    const deckstats = line.match(/^\s*(\d+)x?\s+\[([a-zA-Z0-9]+)#([^\s\]]+)\]\s+(.+?)\s*$/i)

    let card = {}

    if (collection && collection[1]) {
      const [edition, number, language, foil] = this.meta(collection[4])
      const folder = collection[1].replaceAll('_!COLON!_', ':').replaceAll('\\', '/')
      const amount = collection[2]
      const name = collection[3].replaceAll('_!COLON!_', ':')
      card = { folder, amount, name, edition, number, language, foil }
    } else if (decklist && decklist[1]) {
      const [edition, number, language, foil] = this.meta(decklist[3])
      const folder = dir
      const amount = decklist[1]
      const name = decklist[2].replaceAll('_!COLON!_', ':')
      card = { folder, amount, name, edition, number, language, foil }
    } else if (manabox && manabox[1]) {
      // manaBox carries no language, the importer fills in the card language
      const folder = dir
      const amount = manabox[1]
      const name = manabox[2].replaceAll('_!COLON!_', ':')
      const edition = manabox[3].toLowerCase()
      const number = manabox[4]
      const foil = !!manabox[5]
      card = { folder, amount, name, edition, number, foil }
    } else if (deckstats && deckstats[1]) {
      // deckstats carries no language either, tags after # are dropped
      const folder = dir
      const amount = deckstats[1]
      let name = deckstats[4].replaceAll('_!COLON!_', ':').split('#')[0].trim()
      const foil = /\*F\*/.test(name) || /\sF$/.test(name)
      name = name.replace(/\*F\*/g, '').replace(/\sF$/, '').trim()
      const edition = deckstats[2].toLowerCase()
      const number = deckstats[3]
      card = { folder, amount, name, edition, number, foil }
    } else if (line.length > 0) {
      console.log(`ERROR: Could not parse line: "${line.replaceAll('_!COLON!_', ':')}"`)
    }

    return card
  }

  async export (file, contents) {
    let string = ''

    if (Array.isArray(contents)) {
      string += this.cards(contents)
    } else {
      for (const [folder, cards] of Object.entries(contents)) {
        string += this.cards(cards, folder)
      }
    }

    fs.writeFileSync(file, string)
  }

  async exportManabox (file, contents) {
    let string = ''

    if (Array.isArray(contents)) {
      string += this.manaboxCards(contents)
    } else {
      for (const cards of Object.values(contents)) {
        string += this.manaboxCards(cards)
      }
    }

    fs.writeFileSync(file, string)
  }

  async exportDeckstats (file, contents) {
    let string = '//Main\r\n'

    if (Array.isArray(contents)) {
      string += this.deckstatsCards(contents)
    } else {
      for (const cards of Object.values(contents)) {
        string += this.deckstatsCards(cards)
      }
    }

    fs.writeFileSync(file, string)
  }

  async import (file, folder) {
    const contents = fs.readFileSync(file, 'utf-8')
    const lines = contents.split(/\r?\n/)

    const cards = []
    let section = ''

    for (const line of lines) {
      // deckstats sections, sideboard and maybeboard land in named subfolders
      if (line.trim().startsWith('//')) {
        section = line.trim().slice(2).trim().toLowerCase()
        continue
      }

      const sub = section === 'sideboard' ? 'Sideboard' : section === 'maybeboard' ? 'Maybeboard' : null
      const dir = sub ? (folder === '.' ? sub : `${folder}/${sub}`) : folder
      const card = this.parse(line, dir)

      for (let i = 1; i <= card.amount; i++) {
        cards.push({
          edition: card.edition,
          number: card.number,
          foil: card.foil,
          language: card.language,
          folder: card.folder
        })
      }
    }

    return cards
  }
}

module.exports = new TextFile()
