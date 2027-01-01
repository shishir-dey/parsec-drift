import { distance, type Located, type Star } from './catalogue.ts'
import type { Flight } from './flight.ts'
import type { Marker } from './sky.ts'
import { el } from './finder.ts'

// Draw a decorative spectral-type portrait once when the nearby star changes.
function portrait(star: Star) {
  const ctx = el<HTMLCanvasElement>('orb').getContext('2d')!
  const hue = star.color
  const edge = hue === '#ffdb87' ? '#ff912c' : hue
  ctx.clearRect(0, 0, 192, 192)
  ctx.save()
  const glow = ctx.createRadialGradient(96,96,56,96,96,96)
  glow.addColorStop(0, hue)
  glow.addColorStop(.12, edge + '70')
  glow.addColorStop(.46, edge + '30')
  glow.addColorStop(1, edge + '00')
  ctx.fillStyle = glow
  ctx.fillRect(0,0,192,192)
  const surface = ctx.createRadialGradient(85,82,1,96,96,60)
  surface.addColorStop(0, '#fffce3')
  surface.addColorStop(.43, hue)
  surface.addColorStop(.92, edge)
  surface.addColorStop(1, '#fff8da')
  ctx.beginPath()
  ctx.arc(96,96,60,0,Math.PI*2)
  ctx.fillStyle = surface
  ctx.fill()
  ctx.clip()
  for (let i = 0; i < 6000; i++) {
    const size = Math.random() ** 3 * 5 + 1
    ctx.fillStyle = Math.random() < .38 ? '#3b0d031b' : '#fffee644'
    ctx.fillRect(36 + Math.random()*120,36 + Math.random()*120,size,size * .75)
  }
  ctx.restore()
}

export function createHud(flight: Flight, choose: (s: Star) => void) {
  const labels = el('labels')
  const pool = Array.from({ length: 5 }, () => {
    const button = document.createElement('button')
    button.className = 'marker'
    labels.append(button)
    const item = { button, marker: null as Marker | null }
    button.onclick = () => { if (item.marker) choose(item.marker.star) }
    return item
  })
  let previous: Star | null = null
  function updateNearby(s: Located) {
    if (s !== previous) {
      previous = s
      portrait(s)
      el('starName').textContent = s.name
      el('region').textContent = s.constellation
      el('spectral').textContent = s.type
      el('magnitude').textContent = s.mag == null ? 'Magnitude unknown' : s.mag.toFixed(2) + ' mag'
    }
    const range = s.pc === 0 ? distance(flight.position.length()) + ' away' : distance(s.pc) + ' from Sun'
    if (el('range').textContent !== range) el('range').textContent = range
  }
  function drawMarkers(markers: Marker[], cockpit: boolean) {
    const w = innerWidth, h = innerHeight
    const portrait = w < h
    const short = h <= 640 && !portrait
    const limit = w < 800 ? 3 : 5
    const notice = el("notice").classList.contains("show")
    let total = 0
    markers.sort((a,b) => a.rank - b.rank)
    for (const m of markers) {
      if (total >= limit || flight.jump) break
      const { x, y, star } = m
      const edge = 28 + star.name.length * 8
      if (notice && y < Math.max(210,h*.21+60) && Math.abs(x-w*.5) < 170) continue
      if (x < 25 || x + edge > w - 20 || y < (w <= 800 && !short ? 160 : short ? 90 : 128)) continue
      if (y > h * (portrait ? .62 : .8) || (short && x > w - 215 && y < 190)) continue
      if (!cockpit && y > h*.42 && x + edge > w*.5 - h*.24 && x < w*.5 + h*.24) continue
      if (cockpit && (x < w*.125 || x > w*.82 || y > h*.72)) continue
      if (Math.abs(x - w*.5) < 55 && Math.abs(y - h*(cockpit ? .5 : .43)) < 48) continue
      if (!el('target').hidden && y < 205 && Math.abs(x - w*.5) < 300) continue
      if (pool.slice(0, total).some(({marker}) => marker && Math.abs(marker.x-x) < Math.min(225,w*.34) && Math.abs(marker.y-y) < h*.17)) continue
      const item = pool[total++]
      item.marker = m
      const button = item.button
      button.hidden = false
      if (button.textContent !== star.name) {
        button.textContent = star.name
        button.title = distance(star.pc) + ' from Sun'
      }
      button.style.transform = 'translate3d(' + (x+21) + 'px,' + (y-34) + 'px,0)'
    }
    for (; total < pool.length; total++) pool[total].button.hidden = true
  }

  const mode = el('mode'), speed = el('speed'), fill = el('thrust').firstElementChild as HTMLElement
  return function update(closest: Located, markers: Marker[], cockpit: boolean) {
    drawMarkers(markers, cockpit)
    const state = flight.jump ? 'Jumping' : flight.stopped ? 'Stopped' : flight.power > 1.25 ? 'Boost' : 'Cruise'
    if (mode.textContent !== state) {
      mode.textContent = state
      const text = flight.stopped ? 'Resume' : 'Stop'
      el('stopLabel').textContent = text
      el('brake').setAttribute('aria-label', text)
      el('brake').setAttribute('aria-pressed', String(flight.stopped))
    }
    const reading = flight.jump ? '—' : flight.speed.toFixed(flight.speed >= 10 ? 1 : 2)
    if (speed.textContent !== reading) speed.textContent = reading
    fill.style.transform = 'scaleX(' + Math.min(1, flight.power ** 1.54 * .32) + ')'
    el('near').hidden = !!flight.jump
    if (!flight.jump) {
      const star = flight.arrival ?? closest
      const caption = star === closest ? 'Nearest star' : 'Arrival star'
      if (el('nearTitle').textContent !== caption) el('nearTitle').textContent = caption
      updateNearby(star)
    }
  }
}
