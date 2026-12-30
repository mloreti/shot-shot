/** Flat-earth geometry in yards. Holes are short enough that the curve of the earth does not matter. */
import type { Course, CourseHole, Feature, Hole, LatLng, Lie, Shot } from './types'

const YD_PER_DEG = (Math.PI / 180) * 6371008.8 / 0.9144
export interface XY { x: number; y: number }
/** Yards east and north of the origin */
export const toXY = (o: LatLng, p: LatLng): XY => ({ x: (p.lng - o.lng) * YD_PER_DEG * Math.cos((o.lat * Math.PI) / 180), y: (p.lat - o.lat) * YD_PER_DEG })
export const fromXY = (o: LatLng, { x, y }: XY): LatLng => ({ lat: o.lat + y / YD_PER_DEG, lng: o.lng + x / (YD_PER_DEG * Math.cos((o.lat * Math.PI) / 180)) })
export const distanceYd = (a: LatLng, b: LatLng) => { const p = toXY(a, b); return Math.hypot(p.x, p.y) }
/** Compass bearing in degrees: 0 is north, 90 is east */
export const bearing = (a: LatLng, b: LatLng) => { const p = toXY(a, b); return ((Math.atan2(p.x, p.y) * 180) / Math.PI + 360) % 360 }
export const lengthYd = (line: LatLng[]) => line.slice(1).reduce((n, p, i) => n + distanceYd(line[i]!, p), 0)

/** Evenly spaced points along a line */
export function along(line: LatLng[], count: number): LatLng[] {
  const total = lengthYd(line)
  return Array.from({ length: count }, (_, i) => {
    let left = (total * i) / (count - 1)
    for (let k = 1; k < line.length; k++) {
      const a = line[k - 1]!, b = line[k]!, d = distanceYd(a, b)
      if (left <= d && d > 0) return { lat: a.lat + ((b.lat - a.lat) * left) / d, lng: a.lng + ((b.lng - a.lng) * left) / d }
      left -= d
    }
    return line[line.length - 1]!
  })
}

/** Miss measured along and across the line from start to target, whichever way it points. */
export function missFrom(start: LatLng, target: LatLng, finish: LatLng): { missRightYd: number; missLongYd: number } | null {
  const t = toXY(start, target), f = toXY(start, finish)
  const d = Math.hypot(t.x, t.y)
  if (d < 1) return null
  const ux = t.x / d, uy = t.y / d
  return { missRightYd: Math.round(f.x * uy - f.y * ux) + 0, missLongYd: Math.round(f.x * ux + f.y * uy - d) + 0 }
}

export function inside(p: LatLng, ring: LatLng[]): boolean {
  let c = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!, b = ring[j]!
    if (a.lat > p.lat !== b.lat > p.lat && p.lng < ((b.lng - a.lng) * (p.lat - a.lat)) / (b.lat - a.lat) + a.lng) c = !c
  }
  return c
}
/** Middle of a shape, weighted by area */
export function centroid(ring: LatLng[]): LatLng {
  const o = ring[0]!, ps = ring.map((p) => toXY(o, p))
  let a = 0, x = 0, y = 0
  ps.forEach((p, i) => { const q = ps[(i + 1) % ps.length]!, k = p.x * q.y - q.x * p.y; a += k; x += (p.x + q.x) * k; y += (p.y + q.y) * k })
  if (Math.abs(a) < 1e-6) return fromXY(o, { x: ps.reduce((n, p) => n + p.x, 0) / ps.length, y: ps.reduce((n, p) => n + p.y, 0) / ps.length })
  return fromXY(o, { x: x / (3 * a), y: y / (3 * a) })
}
export function distanceToLineYd(p: LatLng, line: LatLng[]): number {
  if (line.length === 1) return distanceYd(p, line[0]!)
  let best = Infinity
  for (let i = 1; i < line.length; i++) {
    const a = toXY(p, line[i - 1]!), b = toXY(p, line[i]!)
    const dx = b.x - a.x, dy = b.y - a.y
    const t = Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / (dx * dx + dy * dy || 1)))
    best = Math.min(best, Math.hypot(a.x + t * dx, a.y + t * dy))
  }
  return best
}
/** Zero when the point is inside the shape */
export const distanceToShapeYd = (p: LatLng, ring: LatLng[]) => (inside(p, ring) ? 0 : distanceToLineYd(p, [...ring, ring[0]!]))

/** Turns a line so it runs tee to green, using the green shapes. `sure` is false when they cannot settle it. */
export function orientLine(line: LatLng[], greens: LatLng[][]): { line: LatLng[]; sure: boolean } {
  if (!greens.length) return { line, sure: false }
  const near = (p: LatLng) => Math.min(...greens.map((g) => distanceToShapeYd(p, g)))
  const first = near(line[0]!), last = near(line[line.length - 1]!)
  return { line: first < last ? [...line].reverse() : line, sure: (Math.min(first, last) === 0 && Math.max(first, last) > 5) || (Math.min(first, last) < 15 && Math.max(first, last) > 25) }
}

/** Holes 10 to 18 on a nine-hole course are the same nine again. */
export const courseHole = (c: Course, n: number): CourseHole | undefined => c.holes.find((h) => h.number === n) ?? c.holes.find((h) => h.number === ((n - 1) % c.holes.length) + 1)

export const greenOf = (c: Course, h: CourseHole): Feature | undefined => {
  const greens = c.features.filter((f) => f.kind === 'green')
  const own = greens.filter((f) => f.hole === h.number)
  const end = h.line?.[h.line.length - 1]
  const pool = own.length ? own : end ? greens.filter((g) => distanceToShapeYd(end, g.ring) < 40) : []
  return end ? [...pool].sort((a, b) => distanceToShapeYd(end, a.ring) - distanceToShapeYd(end, b.ring))[0] : pool[0]
}
/** Middle of the green, or the end of the playing line if the green is not drawn or is shared */
export const greenCenter = (c: Course, h: CourseHole): LatLng | null => {
  const g = greenOf(c, h), end = h.line?.[h.line.length - 1] ?? null
  if (!g) return end
  const mid = centroid(g.ring)
  // On a green shared by two holes, the middle belongs to neither
  return end && inside(end, g.ring) && distanceYd(end, mid) > 20 ? end : mid
}
/** Card yardage if known, otherwise measured along the playing line */
export const holeYardage = (h: CourseHole): number | null => h.yardageYd ?? (h.line ? Math.round(lengthYd(h.line)) : null)

export interface Spot { lie: Lie; hazard: 'water' | 'ob' | null }
/** The lie the map suggests. Anything not drawn counts as rough, and a tee box you end up on as fairway. */
export function spotAt(c: Course, p: LatLng): Spot {
  const on = new Set(c.features.filter((f) => inside(p, f.ring)).map((f) => f.kind))
  const hazard = on.has('ob') ? 'ob' : on.has('water') && !on.has('green') ? 'water' : null
  const lie: Lie = on.has('green') ? 'green' : on.has('bunker') ? 'sand' : on.has('trees') ? 'recovery' : on.has('fairway') || on.has('tee') ? 'fairway' : 'rough'
  return { lie, hazard }
}
/** Where a shot was played from on the map: the tee, or where the shot before it finished */
export const startOf = (hole: Hole, shots: Shot[], order: number): LatLng | null => (order === 1 ? hole.tee : shots.find((s) => s.order === order - 1)?.finish ?? null)

/** Whole yards off the green and whole feet on it, never below 1 */
export const toHole = (p: LatLng, pin: LatLng, lie: Lie) => Math.max(1, Math.round(distanceYd(p, pin) * (lie === 'green' ? 3 : 1)))
