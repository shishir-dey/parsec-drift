import * as THREE from 'three/webgpu'

type Point = [x: number, y: number, depth: number]
type Profile = [x: number, y: number, depth: number, paint: number]
const shadow = 0x070a10, rubber = 0x10151e, black = 0x161c27, iron = 0x272f3c
const steel = 0x495263, rim = 0x8896a7, amber = 0xcc782a, brass = 0x79421a
const warm = 0xffbe52, cool = 0x8beaf7

/** Project cross sections through a unit viewing frustum. Refit the frustum on FOV changes. */
class Cabin {
  private vertices: number[] = []
  private colors: number[] = []
  private uvs: number[] = []

  quad(paint: number, a: Point, b: Point, c: Point, d: Point) {
    const color = new THREE.Color(paint)
    for (const [x,y,z] of [a,b,c,a,c,d]) {
      this.vertices.push(x*z,y*z,-z)
      this.colors.push(color.r,color.g,color.b)
      this.uvs.push(x*3.7+z,y*2.15+z)
    }
  }

  sweep(path: Point[], section: Profile[]) {
    const point = ([x,y,z]: Point, [dx,dy,dz]: Profile): Point => [x+dx,y+dy,z+dz]
    for (let i = 1; i < path.length; i++) {
      const a = path[i-1], b = path[i]
      for (let j = 1; j < section.length; j++) {
        const p = section[j-1], q = section[j]
        this.quad(p[3],point(a,p),point(b,p),point(b,q),point(a,q))
      }
    }
  }

  tile(paint: number, x: number, y: number, z: number, w: number, h: number) {
    this.quad(paint,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z])
  }

  fastener(x: number, y: number, z: number, r: number, stretch = 1) {
    const edge = (i: number, scale: number): Point => {
      const a = i*Math.PI/5
      return [x + r*scale*Math.cos(a),y + r*scale*stretch*Math.sin(a),z]
    }
    for (let i = 0; i < 10; i++) {
      this.quad(i < 5 ? shadow : steel, edge(i,1),edge(i+1,1),edge(i+1,.75),edge(i,.75))
      this.quad(i < 5 ? steel : iron, edge(i,.75),edge(i+1,.75),edge(i+1,.38),edge(i,.38))
      this.quad(shadow,edge(i,.38),edge(i+1,.38),[x,y,z],[x,y,z])
    }
  }

  mesh(map: THREE.Texture) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices,3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors,3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs,2))
    return new THREE.Mesh(geo,new THREE.MeshBasicMaterial({
      map,vertexColors:true,side:THREE.DoubleSide,toneMapped:false,
    }))
  }
}

function enamel() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#f3f3f3'
  ctx.fillRect(0,0,256,256)
  let seed = 18
  const random = () => (seed = seed*16807%2147483647)/2147483647
  for (let i = 0; i < 12000; i++) {
    ctx.fillStyle = i%34 ? '#2b1c141d' : '#2010089f'
    ctx.fillRect(random()*256,random()*256,random()*2,random()*(i%34 ? 2 : 7))
  }
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function canopy(cabin: Cabin, s: number) {
  // The pillars kick outward above the side glass, leaving the header unobstructed.
  const points: Point[] = [[.91,-.85,1.27],[.78,-.03,1.86],[.753,.27,1.94],[.795,.42,1.9],[1.1,.805,1.45]]
  const path = points.map(([x,y,z]): Point => [x*s,y,z])
  const profile: Profile[] = [
    [0,0,0,steel],[.003,0,-.01,black],[.012,0,-.02,shadow],[.019,0,-.021,rim],
    [.021,0,-.026,iron],[.027,0,-.041,black],[.059,0,-.041,shadow],[.064,0,-.02,steel],
    [.066,0,-.022,rubber],[.079,0,-.02,shadow],[.082,0,0,shadow],
  ]
  for (const point of profile) point[0] *= s
  cabin.sweep(path,profile)
  // Amber handholds, bolted joints, and a row of status lamps.
  const at = (segment: number, t: number): Point => {
    const [x,y,z] = path[segment], [u,v,w] = path[segment+1]
    return [x+t*(u-x),y+t*(v-y),1/((1-t)/z+t/w)]
  }
  for (const [seg,start,end] of [[0,.5,.82],[2,.06,.34],[3,.32,.74]]) {
    cabin.sweep([at(seg,start),at(seg,end)],[
      [.027*s,0,-.05,brass],[.031*s,0,-.055,amber],[.04*s,0,-.055,brass],[.046*s,0,-.05,shadow],
    ])
  }
  for (const [seg,t] of [[0,.39],[0,.885],[1,.73],[2,.62],[3,.21]]) {
    const [x,y,z] = at(seg,t)
    cabin.fastener(x+s*.043,y,z-.079,.0085,1.62)
  }
  for (let i = 0; i < 4; i++) {
    const [x,y,z] = at(1,.06+i*.13)
    const lit = s < 0 ? 0x523622 : 0x1b3a4a
    cabin.tile(shadow,x+s*.043,y,z-.063,.021,.033)
    cabin.tile(i === 2 ? rubber : lit,x+s*.043,y,z-.067,.016,.026)
    cabin.tile(i===2 ? iron : s < 0 ? warm : cool,x+s*.043,y,z-.071,.009,.017)
  }

  const base: Point[] = [[0,-.8,1.55],[s*.34,-.755,1.5],[s*.66,-.673,1.42],[s*1.12,-.424,1.1]]
  cabin.sweep(base,[
    [0,0,0,rim],[0,-.006,-.01,iron],[0,-.027,-.025,shadow],[0,-.038,-.035,steel],
    [0,-.044,-.047,black],[0,-.099,-.1,iron],[0,-.107,-.105,rubber],
    [0,-.148,-.125,shadow],[0,-.166,-.15,black],[0,-.171,-.16,0x0b0e15],[0,-.8,-.34,shadow],
  ])
  cabin.sweep([[s*.38,-.802,1.41],[s*.66,-.733,1.324],[s*.925,-.59,1.12]],[
    [0,0,0,brass],[0,-.009,0,shadow],[0,-.016,0,black],
  ])
  // Recessed demister vents and reinforcement plates sit behind the flight HUD.
  for (let i = 0; i < 14; i++) {
    const x = .692 + i*.018, y = -.728 + i*.0097
    cabin.quad(shadow,[s*x,y,1.017],[s*(x+.011),y+.006,1.017],
      [s*(x+.017),y-.022,1.002],[s*(x+.006),y-.028,1.002])
  }
  for (let i = 0; i < 4; i++)
    cabin.fastener(s*(.43+i*.065),-.803+i*.016,1.24,.006,1.55)
}

function consoleShell(cabin: Cabin) {
  const hood: Point[] = [
    [-.695,-1.116,1.02],[-.513,-.745,1.09],[-.422,-.655,1.127],[-.29,-.636,1.14],
    [.29,-.636,1.14],[.422,-.655,1.127],[.513,-.745,1.09],[.695,-1.116,1.02],
  ]
  cabin.sweep(hood,[
    [0,0,0,rim],[0,-.007,-.01,iron],[0,-.036,-.055,steel],[0,-.044,-.061,black],
    [0,-.059,-.062,shadow],[0,-.079,-.074,0x101620],[0,-.49,-.088,black],
  ])
  cabin.tile(shadow,0,-.877,.993,.783,.317)
  cabin.tile(iron,0,-.878,.976,.767,.306)
  cabin.tile(steel,0,-.877,.973,.744,.29)
  cabin.tile(shadow,0,-.879,.966,.735,.283)
  for (const s of [-1,1]) {
    cabin.fastener(s*.408,-.769,.964,.015)
    cabin.fastener(s*.442,-.972,.944,.015)
    for (let i = 0; i < 3; i++) {
      const x = s*(.42+i*.021), y = -.825-i*.051
      cabin.tile(iron,x,y,.962,.069,.043)
      cabin.tile(shadow,x,y,.954,.057,.04)
      cabin.tile(i===1 ? brass : black,x,y,.94,.048,.027)
      cabin.tile(i===1 ? warm : steel,x,y+.011,.928,.048,.006)
    }
    for (let i = 0; i < 6; i++) {
      const x = s*(.126+i*.03)
      cabin.tile(shadow,x,-.68,1.03,.027,.025)
      const on = i !== 2 && i !== 5
      if (on) cabin.tile(s < 0 ? 0x57341c : 0x1e4254,x,-.679,1.026,.023,.017)
      cabin.tile(on ? s < 0 ? warm : cool : iron,x,-.679,1.02,.019,.01)
    }
  }
}

function instruments() {
  const canvas = document.createElement('canvas')
  canvas.width = 576
  canvas.height = 208
  const ctx = canvas.getContext('2d')!
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.712*.95,.257*.95),
    new THREE.MeshBasicMaterial({map,toneMapped:false}))
  screen.position.set(0,-.879*.95,-.95)
  const gold = '#ffb751', cyan = '#85e6f1', muted = '#324857'
  function line(color: string, x: number, y: number, u: number, v: number, width = 3) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(u,v)
    ctx.stroke()
  }
  function arc(color: string, radius: number, width: number, a=0, b=Math.PI*2) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(0,0,radius,a,b)
    ctx.stroke()
  }

  let previous = -1
  function draw(t: number, power: number, yaw: number, pitch: number, speed: number | null) {
    if (t - previous < 1/24) return
    previous = t
    ctx.fillStyle = '#06141e'
    ctx.fillRect(0,0,576,208)
    const shade = ctx.createLinearGradient(0,0,0,208)
    shade.addColorStop(0,'#3072a342')
    shade.addColorStop(.52,'#24538308')
    shade.addColorStop(1,'#06192936')
    ctx.fillStyle = shade
    ctx.fillRect(0,0,576,208)
    line(muted,157,14,157,194)
    line(muted,419,14,419,194)
    // Power dial
    ctx.save()
    ctx.translate(78,107)
    const angle = Math.PI*.75
    const level = Math.min(1,.38*power)
    arc(muted,62,8,angle,angle+Math.PI*1.5)
    arc(gold,62,9,angle,angle+Math.PI*1.5*level)
    for (let i = 0; i <= 24; i++) {
      ctx.save()
      ctx.rotate(angle+i*Math.PI/16)
      line(i%4 ? muted : cyan,45,0,i%4 ? 49 : 54,0,4)
      ctx.restore()
    }
    ctx.rotate(angle+level*Math.PI*1.5)
    line(gold,-8,0,51,0,5)
    arc(gold,7,6)
    ctx.restore()
    // Keep speed centered between the power dial and the three engine strips.
    const reading = speed === null ? '—' : speed.toFixed(speed >= 10 ? 1 : 2)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#f5fbff'
    ctx.font = '600 96px "Space Grotesk Variable", sans-serif'
    ctx.fillText(reading,288,108,236)
    ctx.fillStyle = gold
    ctx.font = '52px "IBM Plex Mono", monospace'
    ctx.fillText('pc/s',288,166)
    // Pitch and bank cues flank the unit label.
    for (const s of [-1,1]) {
      const x = 288+s*92
      const y = 151 + pitch*12 - s*yaw*14
      line(muted,x-18,151,x+18,151,4)
      line(cyan,x-18,y+yaw*5,x+18,y-yaw*5,6)
    }
    // Individual engine indicators
    for (let i = 0; i < 3; i++) {
      const x = 458 + i*40
      const active = Math.round(level * (14 + .55*Math.sin(t*4+i*2)))
      for (let j = 0; j < 14; j++)
        line(j < active ? (j < 8 ? cyan : gold) : muted,x-10,166-j*10,x+10,166-j*10,6)
      line(gold,x-10,182,x+10,182,4)
    }
    map.needsUpdate = true
  }
  return {screen,draw}
}

export function createCockpit() {
  const group = new THREE.Group()
  const panel = new THREE.Group()
  const dashboard = new Cabin(), shell = new Cabin()
  const map = enamel()
  canopy(dashboard,-1)
  canopy(dashboard,1)
  consoleShell(shell)
  const gauges = instruments()
  panel.add(shell.mesh(map),gauges.screen)
  panel.matrixAutoUpdate = false
  group.add(dashboard.mesh(map),panel)
  function update(time: number, power: number, yaw: number, pitch: number, aspect: number, fovDegrees: number, speed: number | null) {
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(fovDegrees/2))
    group.scale.set(aspect*halfHeight,halfHeight,1)
    group.position.set(-.014*yaw*halfHeight,.009*pitch*halfHeight + .0013*Math.sin(time*1.7),0)
    const fit = Math.min(1,aspect/.98)
    // Anchor the whole binnacle to the lower edge even where its faces have different depths.
    panel.matrix.set(
      fit/aspect,0,0,0,
      0,fit,1-fit-.045,0,
      0,0,1,0,
      0,0,0,1,
    )
    panel.matrixWorldNeedsUpdate = true
    gauges.draw(time,power,yaw,pitch,speed)
  }
  return {group,update}
}
