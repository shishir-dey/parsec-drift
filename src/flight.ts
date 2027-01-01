import { Euler, MathUtils, Quaternion, Vector3 } from 'three/webgpu'
import type { Located } from './catalogue.ts'

export const CRUISE = 0.08
const JUMP_TIME = 1.85
const start = new Euler(-0.06, 1.74, 0, 'YXZ')
const turn = new Euler(0, 0, 0, 'YXZ')
const rotation = new Quaternion()
const forward = new Vector3()

export class Flight {
  position = new Vector3()
  attitude = new Quaternion().setFromEuler(start)
  stopped = false
  speed = CRUISE
  power = 1
  yaw = 0
  pitch = 0
  warp = 0
  arrival: Located | null = null
  jump: { star: Located, elapsed: number, from: Vector3, to: Vector3, rotation: Quaternion } | null = null

  home() {
    this.jump = this.arrival = null
    this.position.set(0, 0, 0)
    this.attitude.setFromEuler(start)
    this.yaw = this.pitch = this.warp = 0
    this.stopped = false
    this.speed = CRUISE
    this.power = 1
  }

  travel(star: Located) {
    if (this.jump) return
    // Approach slightly off-axis, so the star passes the canopy as we resume.
    const to = star.position.clone()
    if (star.pc !== 0) to.add(new Vector3(.066, -.061, .42).applyQuaternion(this.attitude))
    this.jump = { star, to, from: this.position.clone(), elapsed: 0, rotation: this.attitude.clone() }
    this.stopped = false
    this.yaw = this.pitch = 0
    this.arrival = null
  }

  toggleStop() {
    if (this.jump) return
    this.stopped = !this.stopped
    if (this.stopped) this.speed = 0
  }

  step(dt: number, horizontal: number, vertical: number, boost: boolean) {
    if (this.jump) {
      const jump = this.jump
      jump.elapsed += dt
      const t = Math.min(1, jump.elapsed / JUMP_TIME)
      this.warp = Math.sin(Math.PI * t) ** 2
      this.power = 1 + this.warp * 2
      const progress = MathUtils.smootherstep(t, .17, .85)
      this.position.lerpVectors(jump.from, jump.to, progress)
      if (jump.star.pc === 0) {
        this.attitude.slerpQuaternions(jump.rotation, rotation.setFromEuler(start), progress)
      }
      if (t === 1) {
        this.arrival = jump.star
        this.speed = CRUISE
        this.jump = null
        this.warp = 0
      }
      return
    }
    this.yaw = MathUtils.damp(this.yaw, horizontal, 7, dt)
    this.pitch = MathUtils.damp(this.pitch, vertical, 7, dt)
    const rate = (this.stopped ? 1.25 : .94) * dt
    rotation.setFromEuler(turn.set(this.pitch * rate, -this.yaw * rate, 0))
    this.attitude.multiply(rotation).normalize()
    this.power = MathUtils.damp(this.power, this.stopped ? 0 : boost ? 2 : 1, 5, dt)
    // A variable travel scale keeps both the solar neighborhood and deep space navigable.
    const extra = Math.min(300, this.position.length() * .65)
    const target = this.stopped ? 0 : boost ? 1.5 + extra : CRUISE
    this.speed = MathUtils.damp(this.speed, target, boost ? 3 : 10, dt)
    forward.set(0, 0, -1).applyQuaternion(this.attitude)
    this.position.addScaledVector(forward, this.speed * dt)
    if (this.arrival && this.arrival.position.distanceToSquared(this.position) > .55 ** 2) {
      this.arrival = null
    }
  }
}
