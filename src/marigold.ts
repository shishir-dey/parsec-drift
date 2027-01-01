import * as THREE from 'three/webgpu'

type Point = [number, number, number]
type Section = [z: number, halfWidth: number, halfHeight: number, yOffset?: number]

const TAU = Math.PI * 2
const bone = 0xe6decb, white = 0xfff5dd, grey = 0x9fa5a2, ash = 0x777d83
const coal = 0x242632, iron = 0x454854, dark = 0x0c1018, brass = 0xb66b30
const gold = 0xffa01f, ochre = 0xda6616, rust = 0x90412a, steel = 0xb5c0c1

/** Bake the many individual plates, pipes and fittings down to one draw per surface. */
class Plating {
  private positions: number[] = []
  private colors: number[] = []
  private coords: number[] = []

  // Project the wear map onto the dominant plane of each face.
  face(points: Point[], paint: number, shade = 1) {
    const color = new THREE.Color(paint).multiplyScalar(shade)
    const [a, b, c] = points
    const edge = (p: Point) => new THREE.Vector3(p[0] - a[0], p[1] - a[1], p[2] - a[2])
    const n = edge(b).cross(edge(c))
    const side = Math.abs(n.x) > Math.max(Math.abs(n.y), Math.abs(n.z))
    const top = Math.abs(n.y) > Math.abs(n.z)
    for (let i = 2; i < points.length; i++) {
      for (const [x, y, z] of [a, points[i-1], points[i]]) {
        this.positions.push(x, y, z)
        this.colors.push(color.r, color.g, color.b)
        this.coords.push((side ? y : x) * .48, (side || top ? z : y) * .48)
      }
    }
  }

  // Successive chamfered frames create tapered, sloping hull plates.
  hull(paint: number, x: number, y: number, bevel: number, frames: Section[]) {
    let prev: Point[] | undefined
    for (const [z, w, h, offset = 0] of frames) {
      const s = Math.min(w, h) * bevel
      const next: Point[] = [
        [w, h-s], [w-s, h], [-w+s, h], [-w, h-s],
        [-w, -h+s], [-w+s, -h], [w-s, -h], [w, -h+s],
      ].map(([u,v]): Point => [x+u, y+v+offset, z])
      if (!prev) this.face(next.slice().reverse(), paint)
      else for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8
        this.face([prev[i], prev[j], next[j], next[i]], paint)
      }
      prev = next
    }
    if (prev) this.face(prev, paint)
  }

  box(paint: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    const frame = (dz: number): Point[] => [
      [x+w/2,y+h/2,z+dz], [x-w/2,y+h/2,z+dz],
      [x-w/2,y-h/2,z+dz], [x+w/2,y-h/2,z+dz],
    ]
    const a = frame(-d/2), b = frame(d/2)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      this.face([a[i], a[j], b[j], b[i]], paint)
    }
    this.face(a.reverse(), paint)
    this.face(b, paint)
  }

  pipe(paint: number, radius: number, ...path: Point[]) {
    for (let i = 1; i < path.length; i++) {
      const a = new THREE.Vector3(...path[i - 1])
      const b = new THREE.Vector3(...path[i])
      const d = b.clone().sub(a).normalize()
      const u = new THREE.Vector3(0, 1, 0)
      if (Math.abs(d.y) > .9) u.set(1, 0, 0)
      const v = d.clone().cross(u).normalize()
      u.crossVectors(v, d)
      const point = (center: THREE.Vector3, j: number) => center.clone()
        .addScaledVector(u, radius * Math.cos(TAU*j/6))
        .addScaledVector(v, radius * Math.sin(TAU*j/6)).toArray() as Point
      for (let j = 0; j < 6; j++)
        this.face([point(a, j), point(a, j+1), point(b, j+1), point(b, j)], paint)
    }
  }

  barrel(paint: number, x: number, y: number, z: number, r: number, length: number, endRadius = r) {
    const point = (i: number, radius: number, dz: number): Point =>
      [x+radius*Math.cos(TAU*i/36), y+radius*Math.sin(TAU*i/36), z+dz]
    for (let i = 0; i < 36; i++) {
      this.face([
        point(i, r, 0), point(i+1, r, 0),
        point(i+1, endRadius, length), point(i, endRadius, length),
      ], paint)
    }
  }

  mesh(material: THREE.Material) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.coords, 2))
    geometry.computeVertexNormals()
    return new THREE.Mesh(geometry, material)
  }
}

function paintMap(size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.scale(size, size)
  draw(ctx)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function wearMap() {
  let seed = 581
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const texture = paintMap(512, ctx => {
    ctx.fillStyle = '#f9f6f3'
    ctx.fillRect(0, 0, 1, 1)
    for (let i = 0; i < 250; i++) {
      const x = rand(), y = rand()
      const grime = ctx.createRadialGradient(x, y, 0, x, y, .012 + rand()*.085)
      grime.addColorStop(0, '#31180730')
      grime.addColorStop(1, '#31180700')
      ctx.fillStyle = grime
      ctx.fillRect(x-.1, y-.1, .2, .2)
    }
    for (let i = 0; i < 17000; i++) {
      ctx.fillStyle = i % 19 ? '#221f1a35' : '#31180583'
      ctx.fillRect(rand(), rand(), rand() * .005, rand() * (i%19 ? .006 : .04))
    }
    ctx.lineWidth = .002
    for (let i = 0; i < 120; i++) {
      const x = rand(), y = rand()
      ctx.strokeStyle = i % 3 ? '#c5b2a5' : '#28211e90'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + rand()*.048, y + rand()*.08)
      ctx.stroke()
    }
  })
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

function bridge(h: Plating, glass: Plating, lamps: Plating) {
  h.hull(iron, 0, -.11, .55, [[-6.38,.42,.19], [-5.92,.73,.38], [-4.52,.61,.33]])
  h.hull(bone, 0, -.22, .5, [[-6.42,.42,.17], [-6.0,.74,.28], [-5.02,.72,.32], [-4.72,.53,.31]])
  glass.hull(0x2c5877, 0, .34, .87, [
    [-6.34,.43,.18,-.17], [-5.82,.69,.49,.06], [-5.12,.66,.49,.025], [-4.88,.55,.43],
  ])
  h.hull(gold, 0, .19, .75, [[-5.19,.69,.54,.02], [-4.92,.69,.56], [-4.65,.55,.43]])
  h.hull(coal, 0, .14, .72, [[-4.8,.6,.51], [-4.47,.57,.47]])
  h.hull(grey, 0, .384, .83, [[-5.91,.665,.448], [-5.85,.701,.498]])
  for (const s of [-1, 1]) {
    h.pipe(steel, .024, [s*.23,.35,-6.32], [s*.28,.905,-5.82], [s*.28,.866,-5.13], [s*.215,.756,-4.86])
    lamps.pipe(0x90d7f4, .014, [s*.335,.834,-5.82], [s*.33,.804,-5.12])
    h.pipe(iron, .036, [s*.43,.135,-6.31], [s*.7,.32,-5.82], [s*.683,.32,-5.01])
    h.box(coal,s*.655,0,-5.27,.24,.22,1.25)
    lamps.box(0xdffaff, s*.734,.12,-5.71,.068,.046,.25)
  }
  h.pipe(coal, .023, [0,.35,-6.33], [0,.903,-5.82], [0,.844,-4.99])
}

function spine(h: Plating, lamps: Plating) {
  h.hull(coal, 0, 0, .55, [[-4.65,.515,.55], [-.2,.57,.59], [2.36,.8,.59]])
  h.hull(iron, 0, -.4, .45, [[-4.2,.35,.28], [.2,.41,.43], [2.75,.56,.26]])
  for (let i = 0; i < 10; i++) {
    const z = -4.46 + i*.55
    const w = .49 + .01*i
    h.hull(i === 2 || i === 8 ? gold : (i === 3 ? grey : bone), 0, .04, .39,
      [[z,w,.518],[z+.042,w+.018,.566],[z+.483,w+.018,.566],[z+.53,w,.52]])
    for (const s of [-1, 1]) {
      h.box(iron, s*(w-.12), .48, z+.164, .105, .255, .068)
      h.box(coal, s*.235, .603, z+.079, .08, .023, .033)
    }
  }
  h.box(iron, -.11, .57, -1.81, .21, .104, 5.38)
  h.box(ochre, -.11, .627, -1.81, .102, .016, 5.32)
  for (const side of [-1, 1]) {
    for (const y of [-.29, -.11, .1]) {
      const x = side * .6
      h.pipe(y === -.11 ? brass : grey, .053, [x*.79,y,-4.54], [x*.927,y,-4.28],
        [x,y,-1.05], [x*1.64,y,-.56])
    }
  }
  // A small raised communications mast, off center to clear the cockpit.
  h.box(iron, .41, .58, -.12, .23, .22, .53)
  h.pipe(steel, .044, [.41,.65,-.18], [.41,1.13,.04])
  h.pipe(coal, .018, [.41,1.08,.02], [.41,1.64,.25])
  lamps.box(0xff5834, .41, 1.64, .25, .044, .06, .044)
}

function cargoPod(h: Plating, lamps: Plating, s: number) {
  const x = s * 1.42
  const primary = s < 0 ? gold : bone
  const trim = s < 0 ? bone : gold
  const bow = s < 0 ? -1.54 : -1.28
  // A tapered freight module with a dark inner frame and interchangeable armor.
  h.hull(iron, x, -.09, .57, [
    [bow-.33,.43,.35,-.14],[bow,.71,.57], [2.12,.74,.67], [2.87,.57,.54],
  ])
  h.hull(ash, x, -.1, .57, [[bow-.32,.43,.35,-.14],[bow-.11,.64,.54,-.05]])
  h.hull(trim, x, -.09, .59, [[bow-.12,.65,.55,-.05],[bow+.02,.73,.64]])
  const panel = (color: number, start: number, end: number) => {
    h.hull(color, x, -.068, .58, [
      [start,.727,.655], [start+.048,.76,.697], [end-.055,.76,.697], [end,.725,.657],
    ])
  }
  panel(primary, bow+.046, -.47)
  panel(trim, -.434, -.181)
  panel(primary, -.152, .843)
  panel(s < 0 ? ochre : white, .88, 1.43)
  panel(grey, 1.47, 1.73)
  panel(primary, 1.78, 2.13)
  h.box(iron, x, -.48, 1.35, 1.08, .38, 3.31)
  h.box(coal, x, -.7, 1.24, .75, .21, 3.4)
  h.box(iron, x, .636, .365, .48, .031, .679)
  if (s > 0) {
    h.box(white, x, .66, .35, .427, .02, .58)
    for (const z of [.16,.34,.52])
      h.face([[x-.21,.674,z+.076],[x+.21,.674,z],[x+.21,.674,z-.078],[x-.21,.674,z]], ochre)
  } else {
    for (let i = 0; i < 7; i++)
      h.box(i===4 ? rust : ash, x, .661, .1+i*.09, .406, .042, .044)
  }
  h.box(coal, x-s*.23, .628, bow+.411, .23, .016, .47)
  for (let i = 0; i < 5; i++)
    h.box(ash, x-s*.23, .643, bow+.237 + .085*i, .2, .03, .035)

  // Runners, tie-downs and the exposed pipes in the channels between the pods.
  for (const z of [-.51, .869, 1.57]) {
    h.box(grey,x-s*.65,.17,z,.264,.65,.12)
    h.box(steel,x+s*.59,.25,z,.29,.483,.117)
    h.box(coal,x+s*.554,.5,z,.12,.035,.063)
  }
  for (let i = 0; i < 3; i++) {
    const ax = s * (.648 + i*.089)
    h.pipe([steel, brass, ash][i], .042, [ax,.31,bow+.07], [ax,.52,bow+.36],
      [ax,.53,1.21], [ax,.24,1.54])
  }
  // Auxiliary heat exchangers, guards, and short raked stabilizers.
  const rail = s*2.265
  h.hull(coal, rail, -.18, .37, [
    [-.52,.075,.073], [.12,.263,.298], [2.18,.27,.335], [2.715,.176,.227],
  ])
  h.hull(primary, rail, -.16, .3, [[-.45,.11,.116],[.12,.277,.326],[.462,.277,.324]])
  for (let i = 0; i < 9; i++)
    h.box(i % 4 ? ash : grey,rail,.068,.556+.132*i,.46,.277,.059)
  h.hull(trim,rail,-.13,.37,[[1.68,.254,.276],[1.81,.29,.335],[2.52,.297,.337],[2.72,.213,.25]])
  h.pipe(steel,.045,[s*2.44,0,.1],[s*2.58,0,.36],[s*2.58,0,2.35],[s*2.46,0,2.63])
  h.hull(iron,s*2.36,.25,.51,[[1.42,.049,.09],[2.13,.077,.33,.16],[2.54,.083,.44,.225]])
  h.hull(primary,s*2.36,.48,.41,[[1.58,.049,.05,-.105],[2.29,.066,.17,.25],[2.562,.067,.23,.29]])
  h.box(coal,s*2.36,.964,2.405,.155,.103,.35)
  lamps.box(s < 0 ? 0xff3c26 : 0x4ffffa,s*2.36,1.026,2.438,.123,.06,.24)
  h.box(iron,s*2.67,-.194,2.171,.274,.154,.313)
  lamps.box(0xffe6bd,s*2.66,-.182,2.34,.186,.058,.03)
}

function nacelle(h: Plating, lamps: Plating, x: number, y: number, z: number, r: number) {
  const collar = (paint: number, start: number, end: number, ra: number, rb = ra) =>
    h.barrel(paint, x, y, start+z, ra*r, end-start, rb*r)
  h.hull(iron,x,y,.71,[[z-2.38,r*1.02,r*1.04],[z-1.21,r*1.13,r*1.12],[z-.52,r,r]])
  h.hull(x ? bone : gold,x,y+.015,.68,[
    [z-1.54,r*1.11,r*1.12], [z-1.463,r*1.17,r*1.18], [z-1.15,r*1.14,r*1.15],
    [z-.86,r*1.075,r*1.08],
  ])
  h.hull(x ? gold : bone,x,y+.015,.68,[[z-.84,r*1.104,r*1.12],[z-.68,r*1.087,r*1.1]])
  h.box(coal,x,y+r*1.139,z-1.076,r*.61,.074,.681)
  for (let i = 0; i < 5; i++) h.box(ash,x,y+r*1.202,z-1.318+i*.107,r*.52,.042,.059)
  for (const s of [-1,1]) {
    h.pipe(steel,.036,[x+s*r*.49,y+r*.827,z-1.63],[x+s*r*.49,y+r*1.09,z-1.48],
      [x+s*r*.49,y+r,z-.826],[x+s*r*.49,y+r*.7,z-.36])
    lamps.box(0xffcb6b,x+s*r*.942,y+r*.52,z-.658,.071,.086,.058)
  }
  // A stepped, heat-discolored nozzle, recessed aperture and copper throat.
  collar(iron,-.72,-.625,1.12,1.09)
  collar(ash,-.625,-.56,1.09,1.02)
  collar(dark,-.56,-.29,1.02,.946)
  for (let i = 0; i < 4; i++) {
    const a = -.531+i*.063
    collar(i === 3 ? brass : ash,a,a+.021,1.054-i*.017)
    collar(iron,a+.021,a+.035,1.054-i*.017,.95)
  }
  collar(iron,-.29,-.112,.946,1.05)
  collar(steel,-.112,-.086,1.05)
  collar(coal,-.086,-.026,1.05,1.01)
  collar(grey,-.026,0,1.01,.96)
  collar(iron,0,0,.96,.865)
  collar(brass,0,-.019,.865,.833)
  collar(rust,-.019,-.071,.833,.76)
  collar(ochre,-.071,-.074,.76,.69)
}

function aperture() {
  return paintMap(256, ctx => {
    ctx.translate(.5,.5)
    const glow = ctx.createRadialGradient(0,0,0,0,0,.5)
    for (const [stop, color] of [
      [0,'#fffffc'], [.53,'#fff9ce'], [.67,'#ffcd50'], [.735,'#ff6a09'],
      [.748,'#cb4104'], [.79,'#ff830a'], [.87,'#ffbc29'],
      [.90,'#fff1a6'], [.95,'#ff9f0e'], [.98,'#fd7103'], [1,'#ec5401'],
    ] as const) glow.addColorStop(stop,color)
    ctx.fillStyle = glow
    ctx.fillRect(-.5,-.5,1,1)
    ctx.strokeStyle = '#7d2704ab'
    ctx.lineWidth = .011
    for (let i = 0; i < 32; i++) {
      ctx.rotate(TAU/32)
      ctx.beginPath()
      ctx.moveTo(.375, 0)
      ctx.lineTo(.5, .009)
      ctx.stroke()
    }
  })
}

function haloMap() {
  return paintMap(128, ctx => {
    const gradient = ctx.createRadialGradient(.5,.5,0,.5,.5,.5)
    gradient.addColorStop(0,'#fff')
    for (let i = 1; i <= 40; i++) {
      const d = i / 40
      const decay = (1-d*d)**6 * (.54 * Math.exp(-d*d*7) + .46)
      gradient.addColorStop(d,'rgba(255,255,255,'+decay+')')
    }
    ctx.fillStyle = gradient
    ctx.fillRect(0,0,1,1)
  })
}

// Crossed, feathered beams stay aligned with the nozzle when the ship banks.
function plume() {
  const map = paintMap(128, ctx => {
    const width = ctx.createLinearGradient(0,0,1,0)
    width.addColorStop(0,'#ff5b0000')
    width.addColorStop(.27,'#ff730081')
    width.addColorStop(.5,'#fff1cc')
    width.addColorStop(.73,'#ff730081')
    width.addColorStop(1,'#ff5b0000')
    ctx.fillStyle = width
    ctx.fillRect(0,0,1,1)
    ctx.globalCompositeOperation = 'destination-in'
    const length = ctx.createLinearGradient(0,0,0,1)
    length.addColorStop(0,'#fff')
    length.addColorStop(.37,'#ffffff56')
    length.addColorStop(.73,'#ffffff17')
    length.addColorStop(1,'#ffffff00')
    ctx.fillStyle = length
    ctx.fillRect(0,0,1,1)
  })
  const material = new THREE.MeshBasicMaterial({
    map, transparent: true, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
  })
  material.forceSinglePass = true
  const positions: number[] = [], uv: number[] = []
  for (let i = 0; i < 6; i++) {
    const x = Math.cos(i*Math.PI/6), y = Math.sin(i*Math.PI/6)
    positions.push(-x,-y,0, x,y,0, .44*x,.44*y,1, -x,-y,0, .44*x,.44*y,1, -.44*x,-.44*y,1)
    uv.push(0,1, 1,1, 1,0, 0,1, 1,0, 0,0)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return {geometry, material}
}

export function createMarigold() {
  const group = new THREE.Group()
  group.name = 'Marigold'
  const hull = new Plating(), glass = new Plating(), lamps = new Plating()
  bridge(hull, glass, lamps)
  spine(hull, lamps)
  hull.hull(coal,0,-.14,.4,[[.12,1.43,.376],[1.32,1.68,.596],[2.45,1.45,.49],[2.83,1.18,.29]])
  hull.hull(bone,0,0,.49,[[.9,.55,.6],[1.32,.744,.673],[2.85,.721,.555]])
  hull.box(ochre,0,.663,1.463,1.03,.044,.154)
  hull.box(iron,0,.657,1.979,.73,.061,.75)
  for (let i = 0; i < 8; i++) hull.box(ash,0,.7,1.669+i*.088,.654,.05,.041)

  const halo = haloMap()
  const haloMaterial = new THREE.SpriteMaterial({
    map: halo, color: 0xff730f, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
  })
  const discMaterial = new THREE.MeshBasicMaterial({map:aperture(), toneMapped:false})
  const glow = (x: number, y: number, z: number, size: number, material: THREE.SpriteMaterial) => {
    const light = new THREE.Sprite(material)
    light.scale.set(size,size,1)
    light.position.set(x,y,z)
    group.add(light)
    return light
  }
  const jet = plume()
  const plumes: THREE.Mesh[] = []
  for (const s of [-1,0,1]) {
    if (s) {
      cargoPod(hull, lamps, s)
      const nav = haloMaterial.clone()
      nav.color.set(s < 0 ? 0xff3020 : 0x5dfff6)
      glow(s*2.36,1.05,2.455,.92,nav)
    }
    const x = s*1.42, y = s ? -.092 : -.047, z = s ? 3.51 : 4.157
    const r = s ? .589 : .664
    nacelle(hull, lamps, x, y, z, r)
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r*.782,48),discMaterial)
    disc.position.set(x,y,z-.066)
    group.add(disc)
    glow(x,y,z+.41,r*7.7,haloMaterial)
    const tail = new THREE.Mesh(jet.geometry,jet.material)
    tail.position.set(x,y,z-.055)
    tail.scale.set(r,r,1)
    plumes.push(tail)
    group.add(tail)
  }
  group.add(hull.mesh(new THREE.MeshStandardMaterial({
    vertexColors:true, roughness:.63, metalness:.28, map:wearMap(),
  })))
  const canopy = glass.mesh(new THREE.MeshStandardMaterial({
    vertexColors:true, roughness:.16, metalness:.26, emissive:0x071322,
  }))
  // Tint the facets like smoked glass catching a cool sky above the pilot.
  const {position, color} = canopy.geometry.attributes
  const tint = new THREE.Color(), horizon = new THREE.Color(0x6eb7e8)
  for (let i = 0; i < position.count; i++) {
    const reflection = Math.pow(Math.max(0, position.getY(i)) / .89, 6)
    tint.set(0x081326).lerp(horizon, reflection)
    color.setXYZ(i, tint.r, tint.g, tint.b)
  }
  group.add(canopy)
  group.add(lamps.mesh(new THREE.MeshBasicMaterial({vertexColors:true, toneMapped:false})))

  function update(timeSeconds: number, power: number) {
    const ripple = Math.sin(timeSeconds*19.2)*.023 + Math.sin(timeSeconds*33)*.012
    const thrust = power * (1+ripple)
    haloMaterial.opacity = .13 + .39*Math.min(1,thrust) + .12*thrust
    discMaterial.color.setScalar(.32 + .68*Math.min(1,thrust))
    jet.material.opacity = Math.min(.46,thrust*.36)
    for (const tail of plumes) tail.scale.z = .08 + thrust*1.43 + Math.min(1,thrust)*1.08
  }
  update(0,1)
  return {group, update}
}
