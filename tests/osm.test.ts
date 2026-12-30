import { describe, expect, test } from 'vitest'
import { bearing, distanceYd, fromXY, greenCenter, lengthYd } from '../src/domain/geo'
import { photoFor, planTile, PHOTO_LAYERS } from '../src/domain/imagery'
import { mergeOsm, missing, osmQuery, readOsm, type OsmElement } from '../src/domain/osm'
import { parsePlace } from '../src/domain/place'
import type { Course, LatLng } from '../src/domain/types'

// Made-up layout, not a real course
const O: LatLng = { lat: 40, lng: -100 }
class Builder {
  els: OsmElement[] = []
  id = 1
  way(pts: [number, number][], tags?: Record<string, string>, close = false) {
    const nodes = pts.map(([x, y]) => { const p = fromXY(O, { x, y }); this.els.push({ type: 'node', id: this.id, lat: p.lat, lon: p.lng }); return this.id++ })
    if (close) nodes.push(nodes[0]!)
    const id = this.id++
    this.els.push({ type: 'way', id, nodes, tags })
    return { id, nodes }
  }
  box(x: number, y: number, w: number, h: number, tags: Record<string, string>) { return this.way([[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], tags, true) }
}
function layout() {
  const b = new Builder()
  b.box(100, 200, 200, 300, { leisure: 'golf_course', name: 'Made Up' })
  b.box(700, 200, 200, 300, { leisure: 'golf_course', name: 'Next Door' })
  b.way([[0, 0], [0, 300]], { golf: 'hole', ref: '1', par: '4' })
  b.way([[200, 0], [200, 160]], { golf: 'hole', ref: '2', par: '3' }) // drawn from green to tee
  b.way([[700, 0], [700, 300]], { golf: 'hole', ref: '1', par: '5' }) // the neighbour's first hole
  b.way([[100, 0], [100, 200]], { golf: 'hole', par: '4' }) // no number
  b.box(0, 300, 12, 12, { golf: 'green' })
  b.box(200, 0, 12, 12, { golf: 'green' })
  b.box(700, 300, 12, 12, { golf: 'green' })
  b.box(0, 0, 5, 5, { golf: 'tee' })
  b.box(0, 150, 15, 80, { golf: 'fairway' })
  b.box(20, 290, 4, 4, { golf: 'bunker' })
  // Water split into two pieces, joined by a relation
  const p = b.way([[60, 100], [90, 100], [90, 140]]), q = b.way([[60, 140]])
  ;(q as { nodes: number[] }).nodes = [p.nodes[2]!, q.nodes[0]!, p.nodes[0]!]
  ;(b.els.find((e) => e.type === 'way' && e.id === q.id) as { nodes: number[] }).nodes = q.nodes
  b.els.push({ type: 'relation', id: 900, members: [{ type: 'way', ref: p.id, role: 'outer' }, { type: 'way', ref: q.id, role: 'outer' }], tags: { type: 'multipolygon', natural: 'water' } })
  return b.els
}
const empty = (n: number): Course => ({ id: 'c', name: 'X', tees: '', center: O, features: [], osmImportedAt: null, createdAt: '', updatedAt: '', holes: Array.from({ length: n }, (_, i) => ({ number: i + 1, par: 4, yardageYd: null, line: null })) })

describe('reading OpenStreetMap', () => {
  const r = readOsm(layout(), fromXY(O, { x: 50, y: 100 }))
  test('keeps to the chosen course and reports what is unclear', () => {
    expect(r.name).toBe('Made Up')
    expect(r.holes).toHaveLength(9)
    expect(r.report[0]).toMatchObject({ par: 4, line: true, green: true, tee: true, fairways: 1, bunkers: 1, issues: [] })
    expect(r.report[1]).toMatchObject({ par: 3, line: true, green: true, tee: false, issues: [] })
    expect(r.report[2]).toMatchObject({ line: false, green: false })
    expect(r.issues).toEqual(['1 hole line has no usable number and was left out.'])
    expect(r.features.filter((f) => f.kind === 'green')).toHaveLength(2)
  })
  test('turns every hole to run tee to green', () => {
    const line = r.holes[1]!.line!
    expect(bearing(line[0]!, line[1]!)).toBeCloseTo(180, 0)
    expect(lengthYd(line)).toBeCloseTo(160, 0)
  })
  test('joins split outlines', () => expect(r.features.filter((f) => f.kind === 'water').map((f) => f.ring.length)).toEqual([4]))
  test('flags two holes with the same number', () => {
    const b = layout(), extra = new Builder(); extra.id = 5000
    extra.way([[50, 0], [50, 200]], { golf: 'hole', ref: '1', par: '4' })
    expect(readOsm([...b, ...extra.els], O).report[0]!.issues.join()).toMatch(/more than one hole/)
  })
  test('importing keeps hand-drawn shapes, pars and yardages', () => {
    const fresh = mergeOsm(empty(9), r, 'now')
    expect(fresh.holes[1]!.par).toBe(3)
    expect(missing(fresh, fresh.holes[0]!)).toEqual([])
    expect(missing(fresh, fresh.holes[2]!)).toEqual(['playing line', 'green'])
    const mine = { ...fresh, features: [...fresh.features, { id: 'mine', kind: 'ob' as const, hole: null, ring: fresh.features[0]!.ring, source: 'drawn' as const }], holes: fresh.holes.map((h) => ({ ...h, par: 5, yardageYd: 500 })) }
    const again = mergeOsm(mine, r, 'later')
    expect(again.features).toHaveLength(mine.features.length)
    expect(again.features.some((f) => f.id === 'mine')).toBe(true)
    expect(again.holes[0]).toMatchObject({ par: 5, yardageYd: 500 })
  })
  test('a shared green uses each hole’s own end', () => {
    const c = mergeOsm(empty(9), r, 'now'), g = c.features.find((f) => f.kind === 'green' && f.hole === 1)!
    g.ring = [[-12, 288], [120, 288], [120, 312], [-12, 312]].map(([x, y]) => fromXY(O, { x: x!, y: y! }))
    expect(distanceYd(greenCenter(c, c.holes[0]!)!, fromXY(O, { x: 0, y: 300 }))).toBeLessThan(1)
  })
  test('the request names the spot and a time limit', () => expect(osmQuery(O)).toMatch(/^\[out:json\]\[timeout:25\];.*around:1500,40\.00000,-100\.00000/))
})

test('pasted places', () => {
  const want = { lat: 40.5, lng: -100.25 }
  for (const t of ['40.5, -100.25', '40.5, −100.25', '(40.5, -100.25)', '40.5 -100.25', 'https://www.google.com/maps/place/X/@40.5,-100.25,17z/data=!4m2', 'https://maps.apple.com/?ll=40.5,-100.25&q=X', 'https://www.openstreetmap.org/#map=16/40.5/-100.25', 'https://www.google.com/maps/search/?api=1&query=40.5%2C-100.25']) expect(parsePlace(t), t).toEqual(want)
  expect(parsePlace('https://x/@1,2,3z/data=!3d40.5!4d-100.25')).toEqual(want)
  for (const t of ['', 'Some Golf Club', '95, 10', '100% golf']) expect(parsePlace(t), t).toBeNull()
})

test('photo tiles line up with the map grid', () => {
  const l = PHOTO_LAYERS[0]!, p = { lat: (l.south + l.north) / 2, lng: (l.west + l.east) / 2 }
  expect(photoFor(p)).toBe(l)
  expect(photoFor(O)).toBeNull()
  const z = 18, n = 2 ** z, x = Math.floor(((p.lng + 180) / 360) * n), y = Math.floor(((1 - Math.asinh(Math.tan((p.lat * Math.PI) / 180)) / Math.PI) / 2) * n)
  const t = planTile(l, z, x, y, 256)
  expect(t.res).toBeCloseTo(0.6096, 3)
  // The source tiles must cover the whole map tile
  const s = 256 * t.res, w = 256 * t.pixel
  expect(l.originX + t.cols[0] * s).toBeLessThanOrEqual(t.left)
  expect(l.originX + (t.cols[1] + 1) * s).toBeGreaterThanOrEqual(t.left + w - t.pixel)
  expect(l.originY - t.rows[0] * s).toBeGreaterThanOrEqual(t.top)
  expect(l.originY - (t.rows[1] + 1) * s).toBeLessThanOrEqual(t.top - w + t.pixel)
})
