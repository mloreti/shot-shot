import { centroid, distanceToShapeYd, distanceYd, fromXY, lieAt, toXY } from '../src/domain/geo'
import type { Course, LatLng } from '../src/domain/types'

export interface Fix extends LatLng { /** Seconds from the start */ t: number }
export interface Stop extends LatLng { at: number; seconds: number }

/** Garmin Connect's activity details, as its own web page loads them */
export function readTrack(d: { metricDescriptors: { key: string; metricsIndex: number }[]; activityDetailMetrics: { metrics: (number | null)[] }[] }): Fix[] {
  const i = (key: string) => d.metricDescriptors.find((m) => m.key === key)?.metricsIndex ?? -1
  const T = i('directTimestamp'), A = i('directLatitude'), O = i('directLongitude')
  if (T < 0 || A < 0 || O < 0) throw new Error('This activity has no GPS track.')
  const f = d.activityDetailMetrics.map((r) => r.metrics).filter((m) => m[T] != null && m[A] != null && m[O] != null).map((m) => ({ t: m[T]! / 1000, lat: m[A]!, lng: m[O]! }))
  return f.map((p) => ({ ...p, t: p.t - f[0]!.t }))
}

const mean = (o: LatLng, ps: LatLng[], w: number[]) => {
  const n = w.reduce((a, b) => a + b, 0) || 1, xy = ps.map((p) => toXY(o, p))
  return fromXY(o, { x: xy.reduce((s, p, i) => s + p.x * w[i]!, 0) / n, y: xy.reduce((s, p, i) => s + p.y * w[i]!, 0) / n })
}
/** Stretches slower than 0.55 yd/s (walking is about 1.4) lasting 9 s or more, split when they drift over 9 yd */
export function findStops(track: Fix[]): Stop[] {
  const groups: Fix[][] = []
  let cur: Fix[] | null = null
  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1]!, b = track[i]!
    if (distanceYd(a, b) / Math.max(b.t - a.t, 1) < 0.55) {
      if (cur && distanceYd(mean(a, cur, cur.map(() => 1)), b) < 9) cur.push(b)
      else { if (cur) groups.push(cur); cur = [a, b] }
    } else if (cur) { groups.push(cur); cur = null }
  }
  if (cur) groups.push(cur)
  return groups.map((g) => ({ g, seconds: g[g.length - 1]!.t - g[0]!.t })).filter((x) => x.seconds >= 9).map(({ g, seconds }) => {
    // Each fix counts for the time spent around it
    const w = g.map((_, k) => (g[Math.min(k + 1, g.length - 1)]!.t - g[Math.max(k - 1, 0)]!.t) / 2)
    return { ...mean(g[0]!, g, w), at: g[0]!.t, seconds }
  })
}

/** What each stop is next to: a first guess at which hole and shot it was */
export function describe(stops: Stop[], c: Course) {
  const greens = c.features.filter((f) => f.kind === 'green')
  return stops.map((s, i) => {
    const near = [...c.features].filter((f) => f.hole !== null).sort((a, b) => distanceToShapeYd(s, a.ring) - distanceToShapeYd(s, b.ring))[0]
    const green = [...greens].sort((a, b) => distanceYd(s, centroid(a.ring)) - distanceYd(s, centroid(b.ring)))[0]
    return {
      stop: i + 1, minute: +(s.at / 60).toFixed(1), seconds: Math.round(s.seconds), fromLastYd: i ? Math.round(distanceYd(stops[i - 1]!, s)) : 0, mapLie: lieAt(c, s),
      nearest: near ? `${near.kind} ${near.hole}, ${Math.round(distanceToShapeYd(s, near.ring))} yd` : '', green: green ? `${green.hole}: ${Math.round(distanceYd(s, centroid(green.ring)))} yd` : '',
      at: `[${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}]`,
    }
  })
}

/** Drops fixes that sit within `yd` of a straight line, for the walked path */
export function thin(track: LatLng[], yd = 3): LatLng[] {
  if (track.length < 3) return track
  const a = track[0]!, b = track[track.length - 1]!, e = toXY(a, b), L = Math.hypot(e.x, e.y) || 1
  let far = 0, at = 0
  track.forEach((p, i) => { const q = toXY(a, p), t = Math.max(0, Math.min(1, (q.x * e.x + q.y * e.y) / (L * L))), d = Math.hypot(q.x - t * e.x, q.y - t * e.y); if (d > far) { far = d; at = i } })
  return far <= yd ? [a, b] : [...thin(track.slice(0, at + 1), yd).slice(0, -1), ...thin(track.slice(at), yd)]
}
