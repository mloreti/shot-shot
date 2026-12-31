/** Flat-earth geometry in yards. Holes are short enough that the curve of the earth does not matter. */
import type { Course, LatLng, Lie } from './types'

const YD_PER_DEG = (Math.PI / 180) * 6371008.8 / 0.9144
export interface XY { x: number; y: number }
/** Yards east and north of the origin */
export const toXY = (o: LatLng, p: LatLng): XY => ({ x: (p.lng - o.lng) * YD_PER_DEG * Math.cos((o.lat * Math.PI) / 180), y: (p.lat - o.lat) * YD_PER_DEG })
export const fromXY = (o: LatLng, { x, y }: XY): LatLng => ({ lat: o.lat + y / YD_PER_DEG, lng: o.lng + x / (YD_PER_DEG * Math.cos((o.lat * Math.PI) / 180)) })
export const distanceYd = (a: LatLng, b: LatLng) => { const p = toXY(a, b); return Math.hypot(p.x, p.y) }
export const lengthYd = (line: LatLng[]) => line.slice(1).reduce((n, p, i) => n + distanceYd(line[i]!, p), 0)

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

/** The lie the map suggests. Anything not drawn counts as rough, and a tee box you end up on as fairway. */
export function lieAt(c: Course, p: LatLng): Lie {
  const on = new Set(c.features.filter((f) => inside(p, f.ring)).map((f) => f.kind))
  return on.has('green') ? 'green' : on.has('bunker') ? 'sand' : on.has('trees') ? 'recovery' : on.has('fairway') || on.has('tee') ? 'fairway' : 'rough'
}
