import './style.css'
import { located, makeStar, type RecordData } from './catalogue.ts'
import { Flight } from './flight.ts'
import { sceneFor } from './scene.ts'
import { createFinder, el } from './finder.ts'
import { createHud } from './hud.ts'
import { Soundscape } from './sound.ts'

async function start() {
  const flight = new Flight()
  const audio = new Soundscape()
  const response = await fetch('./data/stars.json')
  if (!response.ok) throw new Error('Catalogue failed to load')
  const rows: RecordData[] = await response.json()
  const catalogue = rows.map(makeStar)
  const canvas = el<HTMLCanvasElement>('space')
  const scene = await sceneFor(canvas, flight, catalogue.filter(located))
  const guide = el<HTMLDialogElement>('guide')
  const keys = new Set<string>()
  let cockpit = false
  let sound = false
  let noticeTimer: number
  function notice(text: string, duration = 1700) {
    const box = el('notice')
    clearTimeout(noticeTimer)
    box.textContent = text
    box.classList.add('show')
    noticeTimer = window.setTimeout(() => box.classList.remove('show'), duration)
  }

  const finder = createFinder(catalogue, star => {
    if (flight.jump) return
    flight.travel(star)
    audio.jump()
    notice('Jumping to ' + star.name, 1500)
  })
  const hud = createHud(flight, finder.choose)
  function home() {
    finder.reset()
    flight.home()
    notice('Home · Solar System')
  }
  function view() {
    cockpit = !cockpit
    document.body.classList.toggle('cockpit', cockpit)
    const label = cockpit ? 'Chase view' : 'Cockpit view'
    el('view').setAttribute('aria-pressed', String(cockpit))
    el('view').setAttribute('aria-label', label)
    el('view').title = label + ' (C)'
  }
  function mute() {
    sound = !sound
    audio.enable(sound)
    const label = sound ? 'Mute sound' : 'Turn sound on'
    el('sound').setAttribute('aria-pressed', String(sound))
    el('sound').setAttribute('aria-label', label)
    el('sound').title = label + ' (M)'
  }
  function help() {
    keys.clear()
    finder.reset()
    guide.showModal()
  }
  el('home').onclick = home
  el('view').onclick = view
  el('sound').onclick = mute
  el('help').onclick = help
  el('brake').onclick = () => flight.toggleStop()
  guide.onclose = () => el("help").blur()
  guide.onclick = e => {
    const r = guide.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) guide.close()
  }
  // Keep Space bound to flight after a pointer interaction with a HUD button.
  document.addEventListener('click', e => {
    if (e.detail && e.target instanceof Element) e.target.closest('button')?.blur()
  })

  const movement = ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']
  finder.input.addEventListener('focus', () => keys.clear())
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || guide.open) return
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return
    if (movement.includes(e.code)) {
      keys.add(e.code)
      e.preventDefault()
      return
    }
    if (e.repeat) return
    switch (e.code) {
      case 'KeyJ': finder.jump(); break
      case 'KeyC': view(); break
      case 'KeyM': mute(); break
      case 'Space': flight.toggleStop(); break
      case 'Home': home(); break
      case 'Escape': finder.reset(); break
      case 'Slash': e.shiftKey ? help() : finder.input.focus(); break
      default: return
    }
    e.preventDefault()
  })
  window.addEventListener('keyup', e => keys.delete(e.code))

  let drag: { id: number, x: number, y: number, radius: number } | null = null
  let dx = 0, dy = 0, boosting = false
  const knob = el('stickKnob')
  function release() {
    drag = null
    dx = dy = 0
    knob.style.transform = ''
  }
  function steer(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return
    const x = e.clientX - drag.x, y = e.clientY - drag.y
    const r = Math.max(drag.radius, Math.hypot(x,y))
    dx = x/r
    dy = -y/r
    knob.style.transform = 'translate(' + dx*27 + 'px,' + -dy*27 + 'px)'
  }
  for (const area of [canvas, el('stick')]) {
    area.onpointerdown = e => {
      if (drag || e.button !== 0) return
      const rect = area.getBoundingClientRect()
      const stick = area !== canvas
      drag = {
        id: e.pointerId, x: stick ? rect.left + rect.width/2 : e.clientX,
        y: stick ? rect.top + rect.height/2 : e.clientY, radius: stick ? rect.width*.36 : 72,
      }
      area.setPointerCapture(e.pointerId)
      steer(e)
    }
    area.onpointermove = steer
    area.onlostpointercapture = e => { if (e.pointerId === drag?.id) release() }
  }
  const boost = el('boost')
  boost.onpointerdown = e => {
    boost.setPointerCapture(e.pointerId)
    boosting = true
  }
  boost.onlostpointercapture = () => { boosting = false }
  window.addEventListener('blur', () => {
    keys.clear()
    release()
    boosting = false
  })

  const held = (key: string, alternate: string) => Number(keys.has(key) || keys.has(alternate))
  let last = performance.now()
  function animate(t: number) {
    const dt = guide.open ? 0 : Math.max(0, Math.min(.08, (t - last)/1000))
    last = t
    const yaw = dx || held('KeyD','ArrowRight') - held('KeyA','ArrowLeft')
    const pitch = dy || held('KeyW','ArrowUp') - held('KeyS','ArrowDown')
    const jumping = flight.jump
    flight.step(dt, yaw, pitch, boosting || !!held('ShiftLeft','ShiftRight'))
    if (jumping && !flight.jump) notice('Arrived · ' + jumping.star.name)
    const closest = scene.render(dt, cockpit)
    hud(closest, scene.markers, cockpit)
    audio.update(flight.power)
    requestAnimationFrame(animate)
  }
  animate(last)
  el('loading').remove()
}

start().catch(error => {
  console.error(error)
  el('loading').textContent = 'Could not start the flight. Check your connection and enable WebGPU or WebGL 2, then reload.'
})
