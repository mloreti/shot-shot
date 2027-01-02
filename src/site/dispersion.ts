import type { Round, Shot } from '../data/rounds/types'
import { distanceYd, fromXY, inside, toXY } from '../domain/geo'
import type { LatLng } from '../domain/types'
import { ll, sum } from './score'

/** Where a shot finished. `right` is negative for left. On drives `long` is how far it went, on approaches yards past the flag. */
export interface Mark { round: number; hole: number; what: string; from: number; right: number; long: number; good: boolean; /** Yards from the flag when nobody said which side */ ring?: number }

/** Yards along a line from a toward b, and yards right of it */
function along(a: LatLng, b: LatLng, p: LatLng) {
  const u = toXY(a, b), q = toXY(a, p), len = Math.hypot(u.x, u.y)
  return { on: (q.x * u.x + q.y * u.y) / len, right: (q.x * u.y - q.y * u.x) / len, len }
}
/** The part of a line nearest to a point, with its last stretch carrying on */
function nearest(line: LatLng[], p: LatLng) {
  let best = Infinity, at = { a: line[0]!, b: line[1]!, right: 0 }
  line.slice(1).forEach((b, i) => {
    const a = line[i]!, t = along(a, b, p), over = t.on < 0 ? -t.on : t.on > t.len && i < line.length - 2 ? t.on - t.len : 0, d = Math.hypot(t.right, over)
    if (d < best) { best = d; at = { a, b, right: t.right } }
  })
  return at
}
/** Yards right of the middle of the fairway, straight across from the ball. Where no fairway is beside it, from the middle of the hole. */
export function offMiddle(line: LatLng[], fairways: LatLng[][], ball: LatLng): number {
  const { a, b, right } = nearest(line, ball), u = toXY(a, b), len = Math.hypot(u.x, u.y), across = { x: u.y / len, y: -u.x / len }
  const on = Array.from({ length: 161 }, (_, i) => i - 80).filter((k) => fairways.some((f) => inside(fromXY(ball, { x: across.x * k, y: across.y * k }), f)))
  return on.length ? -(on[0]! + on[on.length - 1]!) / 2 : right
}
const each = <T>(rounds: Round[], f: (r: Round, n: number) => T[]) => rounds.flatMap((r, i) => f(r, rounds.length - i))

export function drives(rounds: Round[]): Mark[] {
  return each(rounds, (r, round) => r.holes.filter((h) => h.par > 3).map((h) => {
    const tee = ll(h.shots[0]!.at!), ball = ll(h.shots[1]!.at!), line = r.course.holes.find((x) => x.number === h.number)?.line
    // No mapped fairway: its middle is taken as the average of the drives there that found it
    const hits = rounds.filter((x) => x.course.id === r.course.id).flatMap((x) => x.holes.filter((y) => y.number === h.number && y.shots[1]!.lie === 'fairway').map((y) => ll(y.shots[1]!.at!)))
    const mid = { lat: sum(hits.map((p) => p.lat)) / hits.length, lng: sum(hits.map((p) => p.lng)) / hits.length }
    return { round, hole: h.number, what: h.shots[0]!.what, from: h.shots[0]!.distance, right: offMiddle(line ?? [tee, mid], r.course.features.filter((f) => f.kind === 'fairway' && f.hole === h.number).map((f) => f.ring), ball), long: distanceYd(tee, ball), good: h.shots[1]!.lie === 'fairway' }
  }))
}

/** Each covers 12 yards either side, and the last everything up to 225 */
export const YARDAGES = [100, 125, 150, 175, 200] as const
export const yardage = (yd: number) => (yd < 88 || yd > 225 ? null : YARDAGES.reduce<number>((a, b) => (Math.abs(b - yd) < Math.abs(a - yd) ? b : a), 100))
const SIDE = { left: [-1, 0], right: [1, 0], short: [0, -1], long: [0, 1] } as const

export function approaches(rounds: Round[]): Mark[] {
  return each(rounds, (r, round) => r.holes.flatMap((h) => h.shots.flatMap((s: Shot, i) => {
    if (s.lie === 'green' || (i === 0 && h.par > 3) || yardage(s.distance) === null || !s.finish) return []
    const n = h.shots[i + 1]!, base = { round, hole: h.number, what: s.what, from: s.distance, good: n.lie === 'green' }
    if (n.at) { const t = along(ll(s.at!), ll(h.pin), ll(n.at)); return [{ ...base, right: t.right, long: t.on - t.len }] }
    const yd = n.distance / 3
    return [s.side ? { ...base, right: SIDE[s.side][0] * yd, long: SIDE[s.side][1] * yd } : { ...base, right: 0, long: 0, ring: yd }]
  })))
}
export const fromFlag = (m: Mark) => m.ring ?? Math.hypot(m.right, m.long)
export const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k]! : (s[k - 1]! + s[k]!) / 2 }
