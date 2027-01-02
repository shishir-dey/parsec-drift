import { createCockpit } from './cockpit.ts'
import {
  DirectionalLight, Euler, Group, HemisphereLight, MathUtils, PerspectiveCamera, Quaternion,
  Scene, TextureLoader, WebGPURenderer,
} from 'three/webgpu'
import { createMarigold } from './marigold.ts'
import { createSky } from './sky.ts'
import type { Located } from './catalogue.ts'
import type { Flight } from './flight.ts'

export async function sceneFor(canvas: HTMLCanvasElement, flight: Flight, stars: Located[]) {
  const renderer = new WebGPURenderer({
    canvas, alpha: false, antialias: true,
    forceWebGL: new URLSearchParams(location.search).has('webgl'),
  })
  const [panorama] = await Promise.all([new TextureLoader().loadAsync('./galaxy.webp'), renderer.init()])
  const camera = new PerspectiveCamera(58, 1, .1, 520)
  const scene = new Scene()
  const sky = createSky(scene, flight, stars, panorama)
  const rig = new Group()
  const ship = createMarigold()
  const cabin = createCockpit()
  camera.add(cabin.group)
  rig.add(ship.group)
  scene.add(camera)
  camera.add(rig)
  function light(color: number, power: number, x: number, y: number, z: number) {
    const source = new DirectionalLight(color, power)
    source.position.set(x, y, z)
    rig.add(source, source.target)
  }
  rig.add(new HemisphereLight(0xe0efff, 0x9097ab, .55))
  light(0xffe8ca, 3, -4, 5, 2)
  light(0x99c1ff, 1, 1, .25, 3)
  light(0x9cc7ff, 5, 3, 1, -4)
  function resize() {
    camera.aspect = innerWidth / innerHeight
    renderer.setPixelRatio(Math.max(.8, Math.min(devicePixelRatio, 2, Math.sqrt(3000000 / (innerWidth * innerHeight)))))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  let time = 0
  let boost = 0
  const parked = new Quaternion()
  const pose = new Quaternion()
  const lean = new Euler(0, 0, 0, 'YXZ')
  let orbiting = false
  function render(dt: number, cockpit: boolean, menu = false) {
    time += dt
    rig.visible = !cockpit
    boost = menu ? 0 : MathUtils.damp(boost, Math.max(0, flight.power - 1), 5, dt)
    const warp = flight.warp
    camera.fov = 58 + boost * 5 + warp * 10
    cabin.group.visible = cockpit
    if (cockpit) cabin.update(time, flight.power, flight.yaw, flight.pitch, camera.aspect, camera.fov,
      flight.jump ? null : flight.speed)
    camera.updateProjectionMatrix()
    camera.quaternion.copy(flight.attitude)
    const portrait = camera.aspect < 1
    const pitchOffset = (menu ? -.16 : .1) / camera.projectionMatrix.elements[5]
    camera.rotateX(cockpit ? 0 : -Math.atan(pitchOffset))
    camera.rotateZ(-flight.yaw * .095)
    const distance = 21 + Math.max(0, 1 / camera.aspect - 1) * 11
    const height = menu ? .247 : portrait ? .115 : .15
    rig.position.set(.12 * flight.yaw, -distance * height + Math.sin(time * .98) * .04, -distance)
    rig.rotation.set(.305, 0, 0)
    if (flight.stopped && !cockpit) {
      // In a stationary orbit the player can inspect the hull from every side.
      if (!orbiting) parked.copy(flight.attitude)
      pose.copy(flight.attitude).invert().multiply(parked)
      orbiting = true
    } else {
      orbiting = false
      pose.setFromEuler(lean.set(
        .105 * flight.pitch + .009 * Math.sin(time * .86),
        -.24 * flight.yaw + .014 * Math.sin(time * .63),
        -.47 * flight.yaw + .017 * Math.sin(time * .77)))
    }
    if (menu) ship.group.rotation.set(.04, -.48, .07, 'YXZ')
    else ship.group.quaternion.slerp(pose, dt === 0 ? 1 : 1 - Math.exp(-12 * dt))
    ship.update(time, flight.power)
    sky.update(camera, dt)
    renderer.render(scene, camera)
  }
  return { render, markers: sky.markers }
}
