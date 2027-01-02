import { Vector3 } from 'three/webgpu'

export type RecordData = {
  name: string
  aliases: string[]
  constellation: string
  named: boolean
  iau?: boolean
  nearby?: boolean
  type: string
  mag: number | null
  ra: number | null
  dec: number | null
  pc: number | null
  hyg: number | null
}

export const LY = 3.26

function normalized(value: string) {
  return value.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}

export function spectrum(type: string) {
  const colors: Record<string, string> = {
    O: '#699dff', B: '#89b9ff', A: '#bedbff', F: '#f4f9ff', G: '#ffdb87',
    K: '#ffa766', M: '#ff795b', D: '#b1d7ff', C: '#ff7a52', L: '#ec7157',
  }
  return colors[type.replace(/^(sd|[gdkc])/,'').charAt(0)] ?? '#dae7ff'
}

// Equatorial coordinates. RA is measured in hours, declination in degrees.
// Only absolute positions use parsecs. The renderer operates in camera space.
export function locate({ ra, dec, pc }: RecordData) {
  if (ra == null || dec == null || pc == null) return null
  const longitude = ra * Math.PI / 12
  const latitude = dec * Math.PI / 180
  const r = pc * Math.cos(latitude)
  return new Vector3(-r * Math.sin(longitude), pc * Math.sin(latitude), -r * Math.cos(longitude))
}

export function makeStar(row: RecordData) {
  const ids = [row.name, ...row.aliases]
  if (row.hyg != null) ids.push('HYG ' + row.hyg)
  return { ...row, keys: ids.map(normalized), position: locate(row), color: spectrum(row.type) }
}

export type Star = ReturnType<typeof makeStar>
export type Located = Star & { position: Vector3, pc: number }
export const located = (s: Star): s is Located => s.position !== null

export function search(stars: Star[], input: string): Star[] {
  const query = normalized(input)
  if (!query) return []
  const groups: Star[][] = [[], [], [], [], []]
  for (const s of stars) {
    const keys = s.keys
    if (keys[0] === query) groups[0].push(s)
    else if (keys.includes(query)) groups[1].push(s)
    else if (keys[0].startsWith(query)) groups[2].push(s)
    else if (keys.some(k => k.startsWith(query))) groups[3].push(s)
    else if (keys.some(k => k.includes(query))) groups[4].push(s)
  }
  return groups.flat()
}

const decimals = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export function distance(pc: number | null) {
  return pc == null ? 'Distance unknown' : decimals.format(pc) + ' pc  ·  ' + decimals.format(pc * LY) + ' ly'
}
