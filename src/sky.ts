import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage,
  InstancedBufferAttribute, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial,
  MirroredRepeatWrapping, PointsNodeMaterial, SphereGeometry, Sprite, SRGBColorSpace, Vector3,
  type Texture, type Scene, type PerspectiveCamera,
} from 'three/webgpu'
import { instancedBufferAttribute, instancedDynamicBufferAttribute, uv, vec3 } from 'three/tsl'
import type { Located } from './catalogue.ts'
import type { Flight } from './flight.ts'

export type Marker = { star: Located, x: number, y: number, distance: number, size: number, rank: number }

// No geometry in this layer carries absolute astronomical coordinates.
export function createSky(scene: Scene, flight: Flight, stars: Located[], texture: Texture) {
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = MirroredRepeatWrapping
  texture.repeat.set(-2, 2.45)
  texture.offset.set(2.015, -.725)
  const globe = new SphereGeometry(420, 128, 96)
  const tint = []
  // Fade the decorative panorama at the celestial poles.
  for (let i = 0; i < globe.attributes.uv.count; i++) {
    const v = Math.abs(globe.attributes.uv.getY(i) - .5)
    const amount = .43 * Math.exp(-Math.max(0, v - .12) * 23)
    tint.push(amount * .88, amount, amount * 1.14)
  }
  globe.setAttribute('color', new BufferAttribute(new Float32Array(tint), 3))
  const band = new Mesh(globe, new MeshBasicMaterial({
    side: BackSide, map: texture, vertexColors: true, depthWrite: false, fog: false,
  }))
  band.renderOrder = -10
  band.quaternion.copy(flight.attitude)
  band.rotateZ(.32)
  band.rotateX(.035)
  scene.add(band)

  // WebGPU point primitives are limited to 1 px. A single instanced Three
  // point cloud supports smooth, variable-sized stellar profiles on both APIs.
  const centers = new InstancedBufferAttribute(new Float32Array(stars.length * 3), 3)
  const radii = new InstancedBufferAttribute(new Float32Array(stars.length), 1)
  const colors = new InstancedBufferAttribute(new Float32Array(stars.length * 3), 3)
  const base = new Float32Array(stars.length)
  const color = new Color()
  for (let i = 0; i < stars.length; i++) {
    const star = stars[i]
    const brightness = Math.max(.1, Math.min(1.3, (7 - (star.mag ?? 6)) / 6.5))
    base[i] = 10 + brightness ** 2 * 42
    color.set(star.color).multiplyScalar(.25 + brightness * .95)
    colors.setXYZ(i, color.r, color.g, color.b)
  }
  const points = new PointsNodeMaterial({
    transparent: true, blending: AdditiveBlending, sizeAttenuation: false, depthWrite: false,
  })
  points.positionNode = instancedDynamicBufferAttribute(centers, 'vec3')
  points.sizeNode = instancedDynamicBufferAttribute(radii, 'float')
  const hue = instancedBufferAttribute<'vec3'>(colors, 'vec3')
  const p = uv().sub(.5).mul(2).abs()
  const r = p.length()
  const core = r.mul(r).mul(-410).exp()
  const halo = r.mul(-6.2).exp().mul(.45).add(r.mul(-22).exp())
  const rays = p.x.min(p.y).mul(-105).sub(r.mul(6)).exp().mul(.55)
  points.colorNode = hue.mul(halo.add(rays).add(core.mul(2))).add(vec3(core.mul(.82)))
  const cloud = new Sprite(points)
  cloud.count = stars.length
  cloud.frustumCulled = false
  cloud.renderOrder = -5
  scene.add(cloud)

  const dust = driftParticles(scene)
  const view = new Matrix4()
  const rel = new Vector3()
  const markers: Marker[] = []
  function update(camera: PerspectiveCamera, dt: number) {
    // Translate in double precision, then project directions onto a shell.
    // This avoids clipping and keeps even very long journeys jitter free.
    view.makeRotationFromQuaternion(camera.quaternion).transpose()
    const focal = innerHeight * camera.projectionMatrix.elements[5] * .5
    const center = innerHeight * .5
    const halfWidth = innerWidth * .5
    let closest = stars[0]
    let minimum = Infinity
    let count = 0
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i]
      rel.subVectors(s.position, flight.position)
      const distance = rel.length()
      if (distance < minimum) {
        minimum = distance
        closest = s
      }
      const size = Math.min(1100, (base[i] + 51 / (distance + .078) + 52 / (distance * distance + .02)) * Math.min(1, 4000 / distance))
      radii.setX(i, distance > 1e-6 ? size : 0)
      rel.multiplyScalar(200 / Math.max(1e-6, distance))
      centers.setXYZ(i, rel.x, rel.y, rel.z)
      if ((!s.named && distance > 3.9) || distance < 1e-6 || distance > 800) continue
      rel.applyMatrix4(view)
      if (rel.z > -1) continue
      const x = halfWidth - focal * rel.x / rel.z
      const y = center + focal * rel.y / rel.z
      if (x < 16 || x > innerWidth - 16 || y < 45 || y > innerHeight - 50) continue
      const m = markers[count] ??= { star: s, x, y, distance, size, rank: 0 }
      m.star = s
      m.x = x
      m.y = y
      m.distance = distance
      m.size = size
      m.rank = distance < .6 ? -8 : (s.mag ?? 8) + Math.log1p(distance) * .62
      if (s === flight.arrival) m.rank -= 30
      count++
    }
    markers.length = count
    centers.needsUpdate = radii.needsUpdate = true
    dust(camera, flight, dt)
    return closest
  }
  return { update, markers }
}

// Flecks of dust close to the glass carry the motion cues even in deep space.
// They stretch along the direction of travel when jumping, never act as stars.
function driftParticles(scene: Scene) {
  const n = 1650
  const geometry = new BufferGeometry()
  const positions = new BufferAttribute(new Float32Array(n * 6), 3).setUsage(DynamicDrawUsage)
  const colors = new BufferAttribute(new Float32Array(n * 6), 3)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', colors)
  const material = new LineBasicMaterial({
    transparent: true, depthWrite: false, vertexColors: true, blending: AdditiveBlending,
  })
  const lines = new LineSegments(geometry, material)
  lines.frustumCulled = false
  lines.renderOrder = -4
  scene.add(lines)
  const flecks = Array.from({ length: n }, (_, i) => {
    const v = Math.random() ** 2 * .85 + .15
    colors.setXYZ(i * 2, v * .78, v * .89, v)
    colors.setXYZ(i * 2 + 1, 0, 0, .008)
    return new Vector3(Math.random() * 66 - 33, Math.random() * 40 - 20, -Math.random() * 45)
  })
  return (camera: PerspectiveCamera, flight: Flight, dt: number) => {
    const speed = flight.power ** 2
    const warp = flight.warp
    const count = Math.floor(380 + (n - 380) * warp)
    geometry.setDrawRange(0, count * 2)
    lines.quaternion.copy(camera.quaternion)
    material.opacity = Math.min(.83, .33 * flight.power + warp * .54)
    const length = .29 * speed + warp * 15
    for (let i = 0; i < count; i++) {
      const p = flecks[i]
      p.z += dt * (speed * 3 + warp * 100)
      if (p.z > -.1) p.z -= 45
      if (i < 380) {
        p.x -= flight.yaw * dt * 12
        p.y -= flight.pitch * dt * 12
        if (Math.abs(p.x) > 33) p.x -= Math.sign(p.x) * 66
        if (Math.abs(p.y) > 20) p.y -= Math.sign(p.y) * 40
      }
      positions.setXYZ(i * 2, p.x, p.y, p.z)
      positions.setXYZ(i * 2 + 1, p.x, p.y + length * .08, p.z - length)
    }
    positions.needsUpdate = true
  }
}
