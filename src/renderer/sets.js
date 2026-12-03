// state of the set browser mode, the whole card database instead of the collection
class Sets {
  edition = null
  cards = []
  list = []
  filter = 'all'
  query = ''
  selected = null
  timer = 0

  async load () {
    this.list = await macaco.ipc.invoke('metadata-sets') || []
    macaco.events.invoke('update-sets-list', this.list)

    // start on a set the user owns something of
    const first = this.list.find((set) => set.owned > 0) || this.list[0]
    if (first) await this.select(first.edition)
  }

  async select (edition) {
    this.edition = edition
    this.query = ''
    this.selected = null

    const cards = await macaco.ipc.invoke('metadata-set-cards', edition) || []
    if (this.edition !== edition) return

    this.cards = cards
    this.refresh()
    macaco.events.invoke('update-sets-list', this.list)
  }

  async search (query) {
    this.query = query

    if (!query) return this.select(this.edition)

    const cards = await macaco.ipc.invoke('metadata-search', query) || []
    if (this.query !== query) return

    this.selected = null
    this.cards = cards
    this.refresh()
  }

  setFilter (filter) {
    this.filter = filter
    this.refresh()
  }

  // readable name of an edition, the code is the fallback
  name (edition) {
    const set = this.list.find((entry) => entry.edition === edition)
    return set ? set.name : edition
  }

  count (filter) {
    return this.cards.filter((card) => {
      if (filter === 'missing') return !card.owned
      if (filter === 'owned') return card.owned
      return true
    }).length
  }

  view () {
    const candidates = this.cards.filter((card) => {
      if (this.filter === 'missing') return !card.owned
      if (this.filter === 'owned') return card.owned
      return true
    })

    return macaco.filter.view(candidates)
  }

  refresh () {
    macaco.events.invoke('update-sets-view', this.view())
  }

  download () {
    if (this.edition) macaco.ipc.invoke('download-set-images', this.edition)
  }

  missing () {
    return this.cards.filter((card) => !card.owned && !card.cached).length
  }

  async details (card) {
    return macaco.ipc.invoke('metadata-card', card.edition, card.number)
  }

  async image (card) {
    // the preview panel shows the artwork large, so it needs the full image
    const path = await macaco.ipc.invoke('metadata-image', card.edition, card.number, true)
    if (!path) return path

    card.image = path
    card.cached = true

    macaco.events.invoke('update-sets-image', card, path)
    return path
  }
}

module.exports = new Sets()
