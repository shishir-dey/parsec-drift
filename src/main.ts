import './style.css'
import { located, makeStar, type RecordData } from './catalogue.ts'
import { Flight } from './flight.ts'
import { sceneFor } from './scene.ts'
import { createFinder, el } from './finder.ts'
import { createHud } from './hud.ts'
import { Soundscape } from './sound.ts'
import { setupFullscreen } from './fullscreen.ts'

async function start() {
  const flight = new Flight()
  const audio = new Soundscape()
  const response = await fetch('./data/stars.json')
  if (!response.ok) throw new Error('Catalogue failed to load')
  const rows: RecordData[] = await response.json()
  const catalogue = rows.map(makeStar)
  const canvas = el<HTMLCanvasElement>('space')
  const scene = await sceneFor(canvas, flight, catalogue.filter(located))
  const menu = el('menu')
  const game = el('game')
  const startButton = el<HTMLButtonElement>('start')
  const lookup = el<HTMLDialogElement>('lookup')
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

  setupFullscreen(notice)
  const finder = createFinder(catalogue, star => {
    if (flight.jump) return
    flight.travel(star)
    audio.jump()
    notice('Jumping to ' + star.name, 1500)
  })
  const hud = createHud(flight, finder.choose)
  function home() {
    cancelAnimationFrame(frame)
    releaseControls()
    finder.reset()
    audio.enable(false)
    clearTimeout(noticeTimer)
    el('notice').classList.remove('show')
    if (cockpit) view()
    flight.home()
    game.hidden = true
    menu.hidden = false
    scene.render(0, false, true)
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
  el('home').onclick = home
  el('view').onclick = view
  el('sound').onclick = mute
  el('brake').onclick = () => flight.toggleStop()
  // Keep Space bound to flight after a pointer interaction with a HUD button.
  document.addEventListener('click', e => {
    if (e.detail && e.target instanceof Element) e.target.closest('button')?.blur()
  })

  const movement = ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']
  finder.input.addEventListener('focus', releaseControls)
  window.addEventListener('keydown', e => {
    if (game.hidden || lookup.open || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return
    if (movement.includes(e.code)) {
      keys.add(e.code)
      e.preventDefault()
      return
    }
    if (e.repeat) return
    switch (e.code) {
      case 'KeyJ': if (!flight.jump) finder.jump(); break
      case 'KeyC': view(); break
      case 'KeyM': mute(); break
      case 'Space': flight.toggleStop(); break
      case 'Home': home(); break
      case 'Escape': finder.reset(); break
      case 'Slash': if (!flight.jump) finder.open(); break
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
      if (game.hidden || lookup.open || drag || e.button !== 0) return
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
  function releaseControls() {
    keys.clear()
    release()
    boosting = false
  }
  window.addEventListener('blur', releaseControls)

  const swap = el('swap')
  const touch = el('touch')
  function setSwapped(swapped: boolean) {
    touch.classList.toggle('swapped', swapped)
    swap.setAttribute('aria-pressed', String(swapped))
  }
  const layoutKey = 'parsec-drift.stick-side'
  try { setSwapped(localStorage.getItem(layoutKey) === 'right') } catch { /* Storage is optional. */ }
  swap.onclick = () => {
    releaseControls()
    const swapped = !touch.classList.contains('swapped')
    setSwapped(swapped)
    try { localStorage.setItem(layoutKey, swapped ? 'right' : 'left') } catch { /* Use this layout for the session. */ }
  }

  const held = (key: string, alternate: string) => Number(keys.has(key) || keys.has(alternate))
  let frame = 0, last = 0
  function animate(t: number) {
    frame = requestAnimationFrame(animate)
    const dt = Math.max(0, Math.min(.08, (t - last)/1000))
    last = t
    if (lookup.open) {
      audio.update(0)
      return
    }
    const yaw = dx || held('KeyD','ArrowRight') - held('KeyA','ArrowLeft')
    const pitch = dy || held('KeyW','ArrowUp') - held('KeyS','ArrowDown')
    flight.step(dt, yaw, pitch, boosting || !!held('ShiftLeft','ShiftRight'))
    scene.render(dt, cockpit)
    hud(scene.markers, cockpit)
    audio.update(flight.power)
  }

  // Home is a still composition. The simulation and input loop only run in flight.
  window.addEventListener('resize', () => {
    if (game.hidden) scene.render(0, false, true)
  })
  startButton.onclick = () => {
    if (!game.hidden) return
    menu.hidden = true
    game.hidden = false
    if (sound) audio.enable(true)
    last = performance.now()
    animate(last)
  }
  scene.render(0, false, true)
  el('loading').remove()
  startButton.disabled = false
}

start().catch(error => {
  console.error(error)
  el('loading').textContent = 'Could not start the flight. Check your connection and enable WebGPU or WebGL 2, then reload.'
})
