import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { LY, located, makeStar, search } from '../src/catalogue.ts'
import { Flight, CRUISE } from '../src/flight.ts'

const stars = JSON.parse(readFileSync('public/data/stars.json', 'utf8')).map(makeStar)
const first = q => search(stars, q)[0]
const run = (flight, seconds, yaw = 0, pitch = 0, boost = false) => {
  for (let i = 0; i < seconds * 60; i++) flight.step(1/60, yaw, pitch, boost)
}

test('complete catalogue, finite positions, missing distances excluded and reported', () => {
  assert.equal(stars.length, 9282)
  assert.equal(stars.filter(s => s.hyg != null).length, 9137)
  assert.equal(stars.filter(located).length, 8911)
  const report = readFileSync('MATCHES.md', 'utf8')
  for (const s of stars) {
    if (!located(s)) {
      assert.ok(report.includes('| ' + s.name + ' |'))
      assert.ok(s.pc == null || s.ra == null || s.dec == null)
      continue
    }
    assert.ok(s.ra >= 0 && s.ra < 24 && Math.abs(s.dec) <= 90)
    assert.ok(s.pc >= 0 && s.pc < 100000)
    assert.ok(Math.abs(s.position.length() - s.pc) < 1e-9)
    assert.equal(s.pc === 0, s.name === 'Sun')
  }
})

test('all original nearby distances survive, including stars with no coordinates', () => {
  const source = readFileSync('data/Milky-Way-Star-Catalogue.md', 'utf8').split('## Full catalogue')[1]
  const near = [...source.matchAll(/^\| ([^|]+) \| [^|]+ · ([\d.]+) ly \|/gm)]
  assert.equal(near.length, 33)
  for (const [, name, ly] of near) {
    const s = first(name.replaceAll('*',''))
    assert.equal((s.pc * LY).toFixed(2), ly)
  }
  assert.equal(first('Teegarden').position, null)
})

test('search normalizes punctuation, names and numeric designations', () => {
  for (const q of ['HR2491', 'hd 48915', 'Dog Star', 'Sirius A']) assert.equal(first(q).name, 'Sirius')
  assert.equal(first('alpha centauri c').name, 'Proxima Centauri')
  assert.equal(first('barnard’s star').name, "Barnard's Star")
  assert.equal(first('TRAPPIST-1').position, null)
  assert.equal(first('Sol').position.length(), 0)
})

test('cruise, boost, stop and look around, then resume and return home', () => {
  const f = new Flight()
  run(f, 1)
  assert.ok(Math.abs(f.position.length() - CRUISE) < 1e-10)
  run(f, 1, 1, 0, true)
  assert.ok(f.speed > 1)
  f.toggleStop()
  const anchor = f.position.clone(), orientation = f.attitude.clone()
  run(f, 2, 0, 1)
  assert.ok(f.position.equals(anchor))
  assert.ok(f.attitude.angleTo(orientation) > 1)
  f.toggleStop()
  run(f, 1)
  assert.ok(f.position.distanceTo(anchor) > .05)
  f.home()
  assert.ok(f.position.equals(first('Sun').position))
})

test('a jump arrives close to its real target and continues indefinitely', () => {
  const f = new Flight()
  const target = first('Rigel')
  f.travel(target)
  run(f, 1)
  assert.ok(f.warp > .9)
  run(f, 1)
  assert.equal(f.jump, null)
  assert.equal(f.arrival, target)
  assert.ok(f.position.distanceTo(target.position) < .5)
  run(f, 60*60, .2, -.1, true)
  assert.ok(f.position.toArray().every(Number.isFinite))
  assert.ok(Math.abs(1 - f.attitude.length()) < 1e-10)
  assert.ok(f.speed > 0)
  f.travel(first('Sun'))
  run(f, 2)
  assert.ok(f.position.length() < .02)
  assert.equal(f.stopped, false)
})
