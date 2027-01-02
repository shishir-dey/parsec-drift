import { distance, type Star } from './catalogue.ts'
import type { Flight } from './flight.ts'
import type { Marker } from './sky.ts'
import { el } from './finder.ts'

type Rect = { left: number, top: number, right: number, bottom: number }
function overlaps(a: Rect, b: Rect, gap = 0) {
  return a.left < b.right + gap && a.right > b.left - gap &&
    a.top < b.bottom + gap && a.bottom > b.top - gap
}

function makeLabel(choose: (star: Star) => void) {
  const anchor = document.createElement('div')
  anchor.className = 'anchor'
  const line = document.createElement('i')
  const button = document.createElement('button')
  button.className = 'marker'
  const name = document.createElement('strong')
  const region = document.createElement('span')
  const spectrum = document.createElement('span')
  const range = document.createElement('span')
  button.append(name, region, spectrum, range)
  anchor.append(line, button)
  el('labels').append(anchor)

  let current: Star | null = null
  button.onclick = () => { if (current) choose(current) }
  const bounds = { left: 0, top: 0, right: 0, bottom: 0 }
  function show(m: Marker, card: Rect) {
    if (current !== m.star) {
      const star = current = m.star
      name.textContent = star.name
      region.textContent = star.constellation
      spectrum.textContent = [star.type, star.mag == null ? 'Magnitude unknown' : star.mag.toFixed(2) + ' mag'].join(' · ')
      range.textContent = distance(star.pc) + ' from Sun'
      anchor.style.setProperty('--star', star.color)
    }
    anchor.hidden = false
    anchor.style.transform = 'translate3d(' + m.x + 'px,' + m.y + 'px,0)'
    const dx = card.left - m.x
    const dy = (card.top + card.bottom) / 2 - m.y
    const end = dx < 0 ? Math.min(0, card.right - m.x) : dx
    line.style.width = Math.hypot(end,dy) + 'px'
    line.style.transform = 'rotate(' + Math.atan2(dy,end) + 'rad)'
    button.style.transform = 'translate(' + dx + 'px,' + dy + 'px) translateY(-50%)'
    bounds.left = Math.min(card.left,m.x)
    bounds.top = Math.min(card.top,m.y)
    bounds.right = Math.max(card.right,m.x)
    bounds.bottom = Math.max(card.bottom,m.y)
  }
  return { anchor, bounds, show }
}

export function createHud(flight: Flight, choose: (s: Star) => void) {
  const pool = Array.from({ length: 4 }, () => makeLabel(choose))
  const brake = el('brake')
  const search = el<HTMLButtonElement>('openSearch')
  const target = el('target')
  const touch = matchMedia('(max-width: 800px), (pointer: coarse)')
  let stopped = false
  return function update(markers: Marker[], cockpit: boolean) {
    if (stopped !== flight.stopped) {
      stopped = flight.stopped
      brake.setAttribute('aria-label', stopped ? 'Resume' : 'Stop')
      brake.setAttribute('aria-pressed', String(stopped))
    }
    if (search.disabled !== !!flight.jump) search.disabled = !!flight.jump
    const w = innerWidth, h = innerHeight
    const compact = w <= 680 || h <= 520
    const limit = compact ? 2 : w < 1100 ? 3 : pool.length
    const width = compact ? 180 : 208
    const top = touch.matches ? 68 : 94
    const bottom = Math.min(h - (touch.matches ? (h <= 540 ? 104 : 140) : 16), cockpit ? h*.75 : h)
    const shipHalfWidth = Math.min(w*.19, h*.17)
    const ship = { left: w/2 - shipHalfWidth, right: w/2 + shipHalfWidth, top: h*.50, bottom: h*.79 }
    const aim = h * (cockpit ? .50 : .45)
    const reticle = { left:w/2-32, right:w/2+32, top:aim-16, bottom:aim+16 }
    const selection = target.hidden ? null : target.getBoundingClientRect()
    let total = 0
    markers.sort((a,b) => a.rank - b.rank)
    for (const m of markers) {
      if (total >= limit || flight.jump) break
      const { x, y, star } = m
      if (x < 9 || x > w-9 || y < 12 || y > bottom) continue
      if (y < top && (x < 92 || x > w - 268)) continue
      const point = { left:x-5, right:x+5, top:y-5, bottom:y+5 }
      if ((!cockpit && overlaps(point,ship)) || (selection && overlaps(point,selection))) continue

      // Every name gets its full readout. Try the outward side first, then
      // the opposite side and finally above or below on narrow screens.
      const gap = Math.max(compact ? 23 : 30, Math.min(74, m.size * .085))
      const half = (compact ? 44 : 49) + (star.type.length > 14 || star.mag == null ? 9 : 0)
      const side = x < w/2 ? -1 : 1
      for (let i = 0; i < 4; i++) {
        const direction = i === 0 ? side : -side
        const left = i < 2 ? (direction > 0 ? x + gap : x - gap - width)
          : Math.min(w-width-10, Math.max(10, x - width/2))
        if (left < 9 || left + width > w-9) continue
        const offset = i < 2 ? (y < top + half + 35 ? 35 : -35) : (i === 2 ? -1 : 1) * (half + gap)
        const mid = Math.max(top + half, Math.min(bottom - half, y + offset))
        if (i >= 2 && Math.abs(mid-y) < half+15) continue
        const card = { left, top:mid-half, right:left+width, bottom:mid+half }
        if (card.bottom > bottom || overlaps(card,reticle) || (!cockpit && overlaps(card,ship))) continue
        if (selection && overlaps(card,selection,8)) continue
        // Include the star and leader in collision checks, so binary pairs
        // don't get overlapping readouts. A jump target has first priority.
        const footprint = { left: Math.min(left,x), top: Math.min(card.top,y),
          right: Math.max(card.right,x), bottom: Math.max(card.bottom,y) }
        if (pool.some(({bounds}, j) => j < total && overlaps(footprint,bounds,compact ? 15 : 32))) continue
        pool[total++].show(m, card)
        break
      }
    }
    for (; total < pool.length; total++) pool[total].anchor.hidden = true
  }
}
