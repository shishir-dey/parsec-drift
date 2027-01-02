import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parse } from 'csv-parse/sync'

const LY_PER_PC = 3.26
const source = readFileSync('data/Milky-Way-Star-Catalogue.md', 'utf8')
const subset = 'data/hyg-v41.csv'

// These cross-identifications only supply names for lookup, never positions.
// See https://ieti.org/articles/crossref.pdf rows 11, 21, 27–29 and 34.
const glieseAliases = new Map([
  ['Sirius B', 'GJ 244B'], ['Procyon B', 'GJ 280B'],
  ['Groombridge 34 A', 'GJ 15A'], ['Groombridge 34 B', 'GJ 15B'],
  ['DX Cancri', 'GJ 1111'], ['YZ Ceti', 'GJ 54.1'],
])

function readCatalogue() {
  const index = source.split('## Constellation index')[1].split('## Full catalogue')[0]
  const names = new Set([...index.matchAll(/^\| \[.+?\]\(.+?\) \| \d+ \| (.+) \|$/gm)]
    .flatMap(([, group]) => group === '—' ? [] : group.split(', ')))
  assert.equal(names.size, 702)
  const near = source.split('## Nearest stars')[1].split('## Stars of scientific interest')[0]
  const nearby = new Map()
  for (const [, name, alt, ly] of near.matchAll(/^\| ([^|]+?)(?: \(([^)]+)\))? \| \[.*\]\(.*\) \| ([\d.]+) \|$/gm)) {
    nearby.set(name, { alt, ly: Number(ly) })
  }
  assert.equal(nearby.size, 33)
  const rows = []
  let constellation
  const full = source.split('## Full catalogue')[1].split('## Coverage and sources')[0]
  for (const line of full.split(/\r?\n/)) {
    if (line.startsWith('### ')) constellation = line.slice(4)
    if (!line.startsWith('| ') || line.startsWith('| Star |') || line.startsWith('| ---')) continue
    const fields = line.slice(2, -2).replaceAll('**', '').replaceAll('`', '').split(' | ')
    assert.equal(fields.length, 4, line)
    const [name, ids, type, magnitude] = fields
    const aliases = ids.split(' · ')
    const distance = aliases.find(id => id.endsWith(' ly'))
    const neighbour = nearby.get(name)
    if (neighbour || distance) assert.equal(neighbour?.ly, parseFloat(distance), name)
    if (neighbour?.alt && !aliases.includes(neighbour.alt)) aliases.push(neighbour.alt)
    if (glieseAliases.has(name)) aliases.push(glieseAliases.get(name))
    const all = [name, ...aliases]
    const hr = all.find(id => /^HR \d+$/.test(id))
    const hd = all.find(id => /^HD \d+$/.test(id))
    // Prefer the explicit catalogue identifiers. Aliases include HIP, GJ and variable names.
    const keys = [...new Set([hr, hd, ...all].filter(id => id && id !== distance).map(key))]
    rows.push({
      name, aliases: aliases.filter(id => id !== distance), constellation,
      named: names.has(name) || !hr || Boolean(neighbour),
      iau: names.has(name) || undefined,
      nearby: neighbour ? true : undefined,
      type, mag: magnitude === '—' ? null : Number(magnitude),
      ly: neighbour?.ly ?? null, keys,
    })
  }
  assert.equal(rows.length, 9282)
  assert.equal(rows.filter(row => row.ly !== null).length, 33)
  return rows
}

// Retain explicit component letters. Do not confuse a companion with the primary.
function key(name) {
  return name.normalize('NFC').toLowerCase().replace(/^gl(?:iese)?\s*(?=\d)/, 'gj ')
    .replace(/\s+/g, '')
}

function identifiers(row) {
  return [row.hr && 'HR ' + row.hr, row.hd && 'HD ' + row.hd, row.proper,
    row.hip && 'HIP ' + row.hip, row.gl, row.var && row.con && row.var + ' ' + row.con]
    .filter(Boolean).map(key)
}

// Regenerate the offline snapshot from the verified upstream HYG file on request.
function extract(file, wanted) {
  const raw = readFileSync(file)
  assert.equal(createHash('sha256').update(raw).digest('hex'),
    'd9f69fd86bbf90a4e4d52b4c5c53eacfa6dfc0bfdef85bfd94f095e0bebe4ebd')
  const columns = 'id,hip,hd,hr,gl,proper,ra,dec,dist,mag,spect,var,con'
  const selected = columns.split(',')
  const output = [columns]
  for (const row of parse(raw, { columns: true })) {
    if (!identifiers(row).some(id => wanted.has(id))) continue
    output.push(selected.map(field => {
      const value = row[field]
      return /[",\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value
    }).join(','))
  }
  writeFileSync(subset, output.join('\n') + '\n')
}

const catalogue = readCatalogue()
if (process.argv[2] === '--extract') {
  extract(process.argv[3], new Set(catalogue.flatMap(row => row.keys)))
}

const index = new Map()
for (const row of parse(readFileSync(subset), { columns: true })) {
  for (const id of new Set(identifiers(row))) {
    if (!index.has(id)) index.set(id, [])
    index.get(id).push(row)
  }
}

function resolve(star) {
  for (const id of star.keys) {
    const candidates = index.get(id)
    if (!candidates) continue
    // Never silently reassign an absent HR component to a different HR via a shared name.
    const rows = candidates.filter(row =>
      (!row.hr || !star.keys.some(k => /^hr\d+$/.test(k)) || star.keys.includes('hr' + row.hr)) &&
      (!row.hd || !star.keys.some(k => /^hd\d+$/.test(k)) || star.keys.includes('hd' + row.hd)))
    if (!rows.length) continue
    if (rows.length === 1) return rows[0]
    // A few HYG pairs share both HR and HD. Accept an unambiguous magnitude
    // or exact spectral classification, never a position averaged across components.
    if (star.mag !== null) {
      const close = rows.filter(row => row.mag && Math.abs(Number(row.mag) - star.mag) < 0.25)
      if (close.length === 1) return close[0]
      const exact = close.filter(row => key(row.spect) === key(star.type))
      if (exact.length === 1) return exact[0]
    }
    return null
  }
  return null
}

const unknown = []
const stars = catalogue.map(({ly, keys, ...star}) => {
  const match = resolve({ ...star, keys })
  const sun = star.name === 'Sun'
  const ra = match?.ra ? Number(match.ra) : null
  const dec = match?.dec ? Number(match.dec) : null
  const distance = Number(match?.dist)
  const pc = ly !== null ? ly / LY_PER_PC : sun ? 0 :
    distance > 0 && distance < 100000 ? distance : null
  if (ra === null || dec === null || pc === null) {
    const reason = !match ? 'No unique HYG match' : 'Missing or doubtful HYG parallax'
    unknown.push(`| ${star.name} | ${star.aliases.join(' · ')} | ${star.constellation} | ${reason} |`)
  }
  if (match) {
    assert.ok(ra !== null && ra >= 0 && ra < 24 && dec !== null && Math.abs(dec) <= 90)
    if (star.mag === null && match.mag) star.mag = Number(match.mag)
    if (star.type === '—' && match.spect) star.type = match.spect
    if (match.hip && !star.aliases.includes('HIP ' + match.hip)) star.aliases.push('HIP ' + match.hip)
  }
  return { ...star, hyg: match ? Number(match.id) : null, ra, dec, pc }
})

const matches = stars.filter(star => star.hyg !== null)
assert.equal(new Set(matches.map(star => star.hyg)).size, matches.length, 'Repeated HYG identity')
assert.equal(stars[0].name, 'Sun')
assert.equal(stars[0].hyg, 0)
assert.equal(stars[0].pc, 0)
const count = n => n.toLocaleString('en-US')
const rate = n => (100 * n / stars.length).toFixed(2) + '%'
const plotted = stars.length - unknown.length
const summary = `${count(plotted)} of ${count(stars.length)} stars have usable positions (${rate(plotted)}). ${unknown.length} remain searchable as “position unknown”.`
const report = `# Parsec Drift catalogue matches

${summary}

${count(matches.length)} entries matched a HYG identity (${rate(matches.length)}), including the Sun.
Of those, ${matches.length - plotted} lack a reliable distance. The other ${stars.length - matches.length} entries have no unique HYG identity.
All 33 supplied nearby distances are preserved using 3.26 light-years per parsec.
${stars.filter(s => s.pc !== null && s.ra === null).length} of those distances have no matching sky coordinates.

The build searches HR, then HD, then exact names and aliases including HIP and Gliese designations.
For shared identifiers it checks the listed visual magnitude and spectral type.
No companion inherits another star’s position. HYG distances of 100,000 pc or more are unknown.
Only records with all three coordinates are plotted. RA is in hours, declination in degrees (J2000)
and heliocentric distance in parsecs. The Sun sits at the origin.

Positions, supplementary identifiers and missing spectral types and magnitudes are adapted from
[HYG v4.1 by David Nash / Astronexus](https://github.com/astronexus/HYG-Database/tree/main/hyg).
The HYG extract, matched star data and this report are licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Entries without a complete position

| Star | Identifiers | Region | Reason |
| --- | --- | --- | --- |
${unknown.join('\n')}
`

mkdirSync('public/data', { recursive: true })
writeFileSync('public/data/stars.json', JSON.stringify(stars))
writeFileSync('public/data/MATCHES.md', report)
writeFileSync('MATCHES.md', report)
console.log(summary)
