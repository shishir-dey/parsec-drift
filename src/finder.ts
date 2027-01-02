import { distance, located, LY, search, type Located, type Star } from './catalogue.ts'

export function el<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T
}

export function createFinder(catalogue: Star[], travel: (star: Located) => void) {
  const input = el<HTMLInputElement>('search')
  const lookup = el<HTMLDialogElement>('lookup')
  const trigger = el('openSearch')
  const results = el('results')
  const target = el('target')
  let selected: Star | null = null
  const picks = ['Sirius', 'Proxima Centauri', 'Vega', 'Betelgeuse', 'Polaris', 'Sun']
    .map(name => catalogue.find(s => s.name === name)!)
  let items: Star[] = []
  let cursor = -1
  let closing = false

  // A search takes one same-document history entry. Back leaves the flight
  // intact. Explicit dismissal and selection also consume this entry.
  function open() {
    if (lookup.open) return
    selected = null
    target.hidden = true
    if (!history.state?.parsecSearch) history.pushState({ parsecSearch: true }, '')
    lookup.showModal()
    input.setAttribute('aria-expanded', 'true')
    input.focus({ preventScroll: true })
    populate()
  }

  function close() {
    if (!lookup.open) return
    lookup.close()
    input.setAttribute('aria-expanded', 'false')
    input.removeAttribute('aria-activedescendant')
    input.value = ''
    if (!closing && history.state?.parsecSearch) {
      closing = true
      history.back()
    }
  }

  window.addEventListener('popstate', event => {
    if (event.state?.parsecSearch) {
      // Forward can restore the dialog, but never start a flight from Home.
      if (trigger.getClientRects().length) open()
      else history.replaceState(null, '')
    } else if (closing && lookup.open) {
      // Opening again before the previous history.back() finished.
      history.pushState({ parsecSearch: true }, '')
    } else {
      close()
    }
    closing = false
  })

  function reset() {
    selected = null
    target.hidden = true
    close()
  }

  function choose(star: Star) {
    close()
    selected = star
    el('targetName').textContent = star.name + ' · ' + star.constellation
    el('targetInfo').textContent = [
      star.type, star.mag == null ? 'Brightness unknown' : star.mag.toFixed(2) + ' mag',
      star.pc == null ? '' : distance(star.pc) + ' from Sun',
      located(star) ? '' : 'position unknown',
    ].filter(Boolean).join('  ·  ')
    el('jump').hidden = !located(star)
    target.hidden = false
  }

  function jump() {
    const star = selected ?? items[cursor]
    if (!star || !located(star)) return
    reset()
    travel(star)
  }

  function highlight(index: number) {
    results.children[cursor]?.setAttribute('aria-selected', 'false')
    cursor = index
    const option = results.children[cursor]
    if (!option) return
    option.setAttribute('aria-selected', 'true')
    input.setAttribute('aria-activedescendant', option.id)
    option.scrollIntoView({ block: 'nearest' })
  }

  function populate() {
    const query = input.value.trim()
    const matches = query ? search(catalogue, query) : picks
    items = matches.slice(0, 60)
    el('resultTitle').textContent = query ? matches.length.toLocaleString('en-US') +
      (matches.length === 1 ? ' star' : ' stars') : 'Suggested stars'
    results.replaceChildren()
    input.removeAttribute('aria-activedescendant')
    cursor = -1
    for (const [i, star] of items.entries()) {
      const row = document.createElement('div')
      row.id = 'star-' + i
      row.className = 'result'
      row.setAttribute('role', 'option')
      const dot = document.createElement('i')
      dot.style.setProperty('--star', star.color)
      const details = document.createElement('div')
      const name = document.createElement('strong')
      name.textContent = star.name
      const subtitle = document.createElement('small')
      subtitle.textContent = [star.constellation, star.aliases.find(a => a.startsWith('HR ')) ?? star.aliases[0]].filter(Boolean).join(' · ')
      const measurement = document.createElement('span')
      measurement.textContent = located(star)
        ? star.pc.toFixed(2) + ' pc\n' + (star.pc * LY).toFixed(2) + ' ly'
        : 'position unknown'
      details.append(name, subtitle)
      row.append(dot, details, measurement)
      row.onclick = () => choose(star)
      results.append(row)
    }
    if (items.length) highlight(0)
    el('searchFoot').textContent = !items.length ? 'No matches. Try Sirius or HR 2491.' :
      matches.length > items.length ? 'Showing the first 60. Type more to narrow the list.' :
        'Select a star for details' + (matchMedia('(pointer: coarse)').matches ? '' : '  ·  Enter to select, J to jump')
  }

  trigger.onclick = open
  lookup.oncancel = event => {
    event.preventDefault()
    close()
  }
  lookup.onclick = event => {
    if (event.target !== lookup) return
    const rect = lookup.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) close()
  }
  input.oninput = populate
  input.onkeydown = e => {
    e.stopPropagation()
    if (e.isComposing) return
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      if (items.length) highlight((cursor + (e.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length)
    } else if (e.key === 'Enter' && items[cursor]) {
      e.preventDefault()
      choose(items[cursor])
    } else if (e.code === 'KeyJ' && items[cursor] && input.value.length > 1 &&
      !search(catalogue, input.value + e.key).length) {
      e.preventDefault()
      choose(items[cursor])
      jump()
    }
  }
  el('clear').onclick = reset
  el('dismiss').onclick = reset
  el('jump').onclick = jump
  const size = () => document.documentElement.style.setProperty('--available', (visualViewport?.height ?? innerHeight) + 'px')
  visualViewport?.addEventListener('resize', size)
  size()

  return { input, reset, choose, open, jump: () => selected ? jump() : open() }
}
