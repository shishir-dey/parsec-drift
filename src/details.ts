import { distance, LY, type Star } from './catalogue.ts'
import { notes } from './notes.ts'

const hyg = 'https://github.com/astronexus/HYG-Database/tree/main/hyg'
const yale = 'https://heasarc.gsfc.nasa.gov/W3Browse/all/bsc5p.html'
const iau = 'https://exopla.net/star-names/modern-iau-star-names/'
const neighbours = 'https://github.com/shishir-dey/parsec-drift/blob/main/data/Milky-Way-Star-Catalogue.md#nearest-stars'
const years = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 })

function context(star: Star, catalogue: Star[]) {
  const facts = []
  if (star.pc) {
    facts.push('Light from ' + star.name + ' takes about ' + years.format(star.pc * LY) + ' years to reach the Sun.')
  }
  if (star.mag !== null) {
    // Compare apparent magnitudes only within the supplied catalogue.
    let brightest = star.name, magnitude = star.mag
    for (const other of catalogue) {
      if (other.constellation === star.constellation && other.mag !== null && other.mag < magnitude) {
        brightest = other.name
        magnitude = other.mag
      }
    }
    const ratio = 10 ** ((star.mag - magnitude) / 2.5)
    if (ratio === 1) {
      facts.push(star.name + ' has the brightest apparent magnitude in this catalogue’s list for ' + star.constellation + '.')
    } else if (ratio < 1.1) {
      facts.push('From Earth, ' + star.name + ' appears almost as bright as ' + brightest + ' in the same constellation.')
    } else {
      const factor = ratio.toLocaleString('en-US', { maximumSignificantDigits: 2 })
      facts.push('From Earth, ' + brightest + ' appears about ' + factor + ' times as bright as ' + star.name + '.')
    }
  }
  if (facts.length) return facts.join(' ')
  const source = star.iau ? 'The International Astronomical Union' : 'The catalogue'
  return source + ' lists ' + star.name + ' in ' + star.constellation +
    '. Look for ' + star.aliases[0] + ' in astronomical catalogues.'
}

export function profile(star: Star, catalogue: Star[]) {
  const note = notes.get(star.name)
  const sources = new Map<string, string>()
  const ids = [star.name, ...star.aliases]
  const hr = ids.find(id => /^HR \d+$/.test(id))
  if (note) sources.set(note.source, note.url)
  if (star.hyg != null) sources.set('HYG v4.1', hyg)
  if (hr) sources.set('Yale Bright Star Catalogue', yale)
  if (star.iau) sources.set('IAU star names', iau + '#:~:text=' + encodeURIComponent(star.name))
  if (star.nearby) sources.set('Nearby stars', neighbours)
  const rows = new Map<string, string>()
  if (star.pc !== null) rows.set('Distance from Sun', distance(star.pc))
  if (star.type && star.type !== '—') rows.set('Spectral type', star.type)
  if (star.mag !== null) rows.set('Apparent magnitude', star.mag.toFixed(2))
  if (star.pc === 0) {
    rows.set('Position', 'Origin')
  } else {
    if (star.ra !== null && star.dec !== null) {
      rows.set('Right ascension (J2000)', star.ra.toFixed(5) + ' h')
      rows.set('Declination (J2000)', star.dec.toFixed(5) + '°')
    }
    if (!star.position) rows.set('Navigation', 'position unknown')
  }
  const aliases = [...star.aliases]
  if (star.hyg !== null) aliases.push('HYG ' + star.hyg)
  return { description: note?.text ?? context(star, catalogue), rows, aliases, sources }
}

// A small sky chart as seen from the Sun. Project catalogue directions onto
// the tangent plane at the selected star, with north up and east to the left.
function drawChart(canvas: HTMLCanvasElement, star: Star, catalogue: Star[]) {
  const ctx = canvas.getContext('2d')
  canvas.hidden = !ctx || star.ra === null || star.dec === null || star.pc === 0
  if (canvas.hidden || !ctx || star.ra === null || star.dec === null) return
  canvas.setAttribute('aria-label', 'Sky around ' + star.name + ' seen from the Sun, north up')
  const w = canvas.width, h = canvas.height
  const rad = Math.PI / 180
  const centre = star.ra * 15 * rad
  const sin = Math.sin(star.dec * rad), cos = Math.cos(star.dec * rad)
  ctx.clearRect(0, 0, w, h)
  for (const s of catalogue) {
    if (s.ra === null || s.dec === null || s.pc === 0 || s === star) continue
    const a = s.ra * 15 * rad - centre, b = s.dec * rad
    const u = Math.sin(b), v = Math.cos(b) * Math.cos(a)
    const depth = sin * u + cos * v
    if (depth <= 0) continue
    const x = w/2 - 620 * Math.cos(b) * Math.sin(a) / depth
    const y = h/2 - 620 * (cos * u - sin * v) / depth
    if (x < 0 || x > w || y < 0 || y > h) continue
    const radius = Math.max(1, 3.2 - .38 * (s.mag ?? 6))
    ctx.fillStyle = s.color
    ctx.beginPath()
    ctx.arc(x,y,radius,0,2*Math.PI)
    ctx.fill()
  }
  const glow = ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,96)
  glow.addColorStop(0,'#fff')
  glow.addColorStop(.06,star.color)
  glow.addColorStop(.2,star.color+'75')
  glow.addColorStop(1,star.color+'00')
  ctx.fillStyle = glow
  ctx.fillRect(0,0,w,h)
  ctx.beginPath()
  ctx.strokeStyle = '#ffffffbd'
  ctx.lineWidth = 2
  ctx.arc(w/2,h/2,25,0,2*Math.PI)
  ctx.stroke()
}

export function renderDetails(star: Star, catalogue: Star[]) {
  const panel = document.querySelector<HTMLDialogElement>('#starDetails')!
  const find = (id: string) => panel.querySelector<HTMLElement>('#' + id)!
  const data = profile(star, catalogue)
  panel.querySelector('article')!.scrollTop = 0
  panel.style.setProperty('--star', star.color)
  find('detailName').textContent = star.name
  find('detailRegion').textContent = star.constellation
  find('description').textContent = data.description
  find('identifiers').textContent = data.aliases.map(id => id.replaceAll(' ', '\u00a0')).join(' · ')
  const list = find('measurements')
  list.replaceChildren()
  for (const [label, value] of data.rows) {
    const row = document.createElement('div')
    const term = document.createElement('dt')
    const measurement = document.createElement('dd')
    term.textContent = label
    measurement.textContent = value
    row.append(term, measurement)
    list.append(row)
  }
  const references = find('references')
  references.replaceChildren()
  for (const [label, url] of data.sources) {
    const link = document.createElement('a')
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.href = url
    link.textContent = label
    references.append(link)
  }
  drawChart(panel.querySelector('canvas')!, star, catalogue)
}
