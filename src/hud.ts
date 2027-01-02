import { distance, type Star } from './catalogue.ts'
import type { Flight } from './flight.ts'
import type { Marker } from './sky.ts'
import { el } from './finder.ts'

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
  // Reserve the star, line and label together so another name can't cover them.
  const bounds = { left: 0, top: 0, right: 0, bottom: 0 }
  function show(m: Marker, close: boolean, x: number, y: number, width: number, height: number) {
    if (current !== m.star) {
      const star = current = m.star
      name.textContent = star.name
      region.textContent = star.constellation
      spectrum.textContent = [star.type, star.mag == null ? 'Magnitude unknown' : star.mag.toFixed(2) + ' mag'].join('  ·  ')
      range.textContent = distance(star.pc) + ' from Sun'
      button.title = distance(star.pc) + ' from Sun'
      anchor.style.setProperty('--star', star.color)
    }
    anchor.hidden = false
    anchor.classList.toggle('close', close)
    anchor.style.transform = 'translate3d(' + m.x + 'px,' + m.y + 'px,0)'
    const dx = x - m.x, dy = y - m.y
    const end = dx < 0 ? Math.min(0, dx + width) : dx
    const lineY = Math.abs(end) < 1 ? dy - Math.sign(dy) * height / 2 : dy
    line.style.width = Math.hypot(end, lineY) + 'px'
    line.style.transform = 'rotate(' + Math.atan2(lineY,end) + 'rad)'
    button.style.transform = 'translate(' + dx + 'px,' + dy + 'px) translateY(-50%)'
    bounds.left = Math.min(x,m.x)
    bounds.top = Math.min(y-height/2,m.y)
    bounds.right = Math.max(x+width,m.x)
    bounds.bottom = Math.max(y+height/2,m.y)
  }
  return { anchor, bounds, show }
}

export function createHud(flight: Flight, choose: (s: Star) => void) {
  const pool = Array.from({ length: 4 }, () => makeLabel(choose))
  const brake = el('brake')
  const search = el<HTMLButtonElement>('openSearch')
  const target = el('target')
  let stopped = false
  return function update(markers: Marker[], cockpit: boolean) {
    if (stopped !== flight.stopped) {
      stopped = flight.stopped
      brake.setAttribute('aria-label', stopped ? 'Resume' : 'Stop')
      brake.setAttribute('aria-pressed', String(stopped))
    }
    if (search.disabled !== !!flight.jump) search.disabled = !!flight.jump
    const w = innerWidth, h = innerHeight
    const compact = w < 680 || h < 520
    const limit = compact ? 3 : pool.length
    let total = 0
    markers.sort((a,b) => a.rank - b.rank)
    for (const m of markers) {
      if (total >= limit || flight.jump) break
      const { x, y, star } = m
      const close = m.distance < 1
      const width = close ? (compact ? 178 : 204) : 16 + star.name.length * 8
      const height = close ? 98 : 30
      const gap = close ? Math.max(42, Math.min(80, m.size * .095)) : 22
      const left = x + gap + width < w - 10
        ? x + gap : Math.max(10, x - gap - width)
      let mid = y - (close ? 52 : 20)
      if (close) {
        // Keep the details attached to the star even at the edges of the glass.
        const min = left + width > w - 275 ? 124 : 64
        mid = Math.max(min, Math.min(h - (cockpit || compact ? 148 : 64), mid))
        if (left < x && left + width > x) mid = y > min + 85 ? y - 85 : y + 85
      } else {
        if (x < 18 || x > w - 18 || mid < 40 || left + width > w - 10) continue
        if (mid < 98 && left + width > w - 300) continue
        if (y > h * (compact ? .74 : .91)) continue
        if (!cockpit && y > h*.49 && y < h*.79 && left + width > w*.5 - h*.15 && left < w*.5 + h*.15) continue
        if (cockpit && (x < w*.12 || left + width > w*.88 || y > h*.74)) continue
        if (Math.abs(x - w*.5) < 45 && Math.abs(y - h*(cockpit ? .5 : .45)) < 42) continue
      }
      if (!target.hidden && mid < 195 && Math.abs(x-w*.5) < 320) continue
      // A pair like Sirius A/B shares almost the same sightline. Prefer the
      // jump target, then the nearer component, without stacking their labels.
      const pad = close ? 14 : Math.min(w*.07, 70)
      let blocked = false
      for (let i = 0; i < total; i++) {
        const box = pool[i].bounds
        if (Math.min(x,left) < box.right+pad && Math.max(x,left+width) > box.left-pad &&
            Math.min(y,mid-height/2) < box.bottom+40 && Math.max(y,mid+height/2) > box.top-40) {
          blocked = true
          break
        }
      }
      if (!blocked) pool[total++].show(m, close, left, mid, width, height)
    }
    for (; total < pool.length; total++) pool[total].anchor.hidden = true
  }
}
