/** Turns OpenStreetMap golf features into a course. Tags: https://wiki.openstreetmap.org/wiki/Key:golf */
import { along, centroid, distanceToLineYd, distanceToShapeYd, inside, lengthYd, orientLine } from './geo'
import type { Course, CourseHole, Feature, FeatureKind, LatLng } from './types'

type Tags = Record<string, string>
export type OsmElement =
  | { type: 'node'; id: number; lat: number; lon: number; tags?: Tags }
  | { type: 'way'; id: number; nodes: number[]; tags?: Tags }
  | { type: 'relation'; id: number; members: { type: string; ref: number; role: string }[]; tags?: Tags }

export const SEARCH_RADIUS_M = 1500
export const osmQuery = ({ lat, lng }: LatLng) => {
  const near = `(around:${SEARCH_RADIUS_M},${lat.toFixed(5)},${lng.toFixed(5)})`
  return `[out:json][timeout:25];(nwr[leisure=golf_course]${near};way[golf]${near};relation[golf]${near};wr[natural=water]${near};way[natural=wood]${near};);out body;>;out skel qt;`
}

const KIND: Record<string, FeatureKind> = {
  tee: 'tee', fairway: 'fairway', green: 'green', bunker: 'bunker', rough: 'rough', water_hazard: 'water', lateral_water_hazard: 'water', out_of_bounds: 'ob',
}
const kindOf = (t: Tags = {}): FeatureKind | null => KIND[t.golf ?? ''] ?? (t.natural === 'water' ? 'water' : t.natural === 'wood' ? 'trees' : null)

/** Joins way pieces end to end into closed rings */
function closeRings(pieces: number[][]): number[][] {
  const left = pieces.filter((p) => p.length > 1).map((p) => [...p]), out: number[][] = []
  while (left.length) {
    let ring = left.shift()!
    while (ring[0] !== ring[ring.length - 1]) {
      const end = ring[ring.length - 1], i = left.findIndex((p) => p[0] === end || p[p.length - 1] === end)
      if (i < 0) break
      const [next] = left.splice(i, 1) as [number[]]
      ring = [...ring, ...(next[0] === end ? next : next.reverse()).slice(1)]
    }
    if (ring.length > 3 && ring[0] === ring[ring.length - 1]) out.push(ring.slice(0, -1))
  }
  return out
}

export interface HoleReport { number: number; par: number | null; line: boolean; green: boolean; tee: boolean; fairways: number; bunkers: number; issues: string[] }
export interface OsmResult { name: string; holes: CourseHole[]; features: Feature[]; report: HoleReport[]; issues: string[] }

export function readOsm(elements: OsmElement[], center: LatLng): OsmResult {
  const at = new Map<number, LatLng>(), ways = new Map<number, number[]>()
  for (const e of elements) {
    if (e.type === 'node') at.set(e.id, { lat: e.lat, lng: e.lon })
    if (e.type === 'way') ways.set(e.id, e.nodes)
  }
  const points = (ids: number[]) => ids.map((i) => at.get(i)).filter((p) => p !== undefined)
  const ringsOf = (e: OsmElement): LatLng[][] => e.type === 'node' ? []
    : closeRings(e.type === 'way' ? [e.nodes] : e.members.filter((m) => m.type === 'way' && m.role !== 'inner').map((m) => ways.get(m.ref) ?? [])).map(points).filter((r) => r.length > 2)

  // Neighbouring courses can fall inside the search, so keep to the one asked for
  const courses = elements.filter((e) => e.tags?.leisure === 'golf_course').map((e) => ({ name: e.tags!.name ?? '', rings: ringsOf(e) })).filter((c) => c.rings.length)
    .map((c) => ({ ...c, away: Math.min(...c.rings.map((r) => distanceToShapeYd(center, r))) })).sort((a, b) => a.away - b.away)
  const course = courses[0]
  const within = (p: LatLng) => !course || course.rings.some((r) => distanceToShapeYd(p, r) < 30)
  /** How much of a hole lies on this course, from 0 to 1 */
  const share = (line: LatLng[]) => !course ? 1 : along(line, 12).filter((p) => course.rings.some((r) => inside(p, r))).length / 12
  const issues: string[] = []
  if (!course) issues.push('No course outline was found here, so features from a neighbouring course may be mixed in.')

  const shapes = elements.flatMap((e) => { const kind = kindOf(e.tags); return kind ? ringsOf(e).map((ring, i) => ({ id: `osm-${e.type}-${e.id}-${i}`, kind, ring, mid: centroid(ring) })) : [] })
    .filter((s) => within(s.mid) || (course && ['water', 'trees'].includes(s.kind) && s.ring.some(within)))
  const greens = shapes.filter((s) => s.kind === 'green'), tees = shapes.filter((s) => s.kind === 'tee')

  const notes = new Map<number, string[]>(), pars = new Map<number, number>(), found = new Map<number, LatLng[]>()
  let unnumbered = 0
  const lines = elements.flatMap((e) => (e.type === 'way' && e.tags?.golf === 'hole' ? [{ raw: points(e.nodes), tags: e.tags }] : []))
    .filter((l) => l.raw.length > 1).map((l) => ({ ...l, share: share(l.raw) })).filter((l) => l.share >= 0.6).sort((x, y) => y.share - x.share)
  for (const { raw, tags, share: on } of lines) {
    const n = Number(tags.ref)
    if (!Number.isInteger(n) || n < 1 || n > 18) { unnumbered++; continue }
    if (found.has(n)) {
      // Two lines fully on the course is a real conflict. A partial one belongs next door.
      if (on > 0.9) notes.get(n)!.push('more than one hole has this number; check the line')
      continue
    }
    const { line, sure } = orientLine(raw, greens.map((g) => g.ring)), say: string[] = []
    notes.set(n, say); found.set(n, line)
    const par = Number(tags.par)
    if (par >= 3 && par <= 6) pars.set(n, par); else say.push('par not given')
    if (!sure) say.push('direction not certain')
  }
  if (unnumbered) issues.push(`${unnumbered} hole line${unnumbered === 1 ? ' has' : 's have'} no usable number and ${unnumbered === 1 ? 'was' : 'were'} left out.`)

  // The hole each shape belongs to. Water, trees and rough are often shared, so they stay with the course.
  const owner = new Map<string, number>()
  for (const [n, line] of found) {
    const end = line[line.length - 1]!, start = line[0]!
    const g = greens.map((s) => ({ s, d: distanceToShapeYd(end, s.ring) })).sort((a, b) => a.d - b.d)
    if (g[0] && g[0].d < 40) {
      const taken = owner.get(g[0].s.id)
      if (taken !== undefined) { notes.get(n)!.push(`shares a green with hole ${taken}`) } else owner.set(g[0].s.id, n)
      if (g[0].d > 0 && g[1] && g[1].d < 40) notes.get(n)!.push('two greens near the end; check which is right')
    }
    for (const t of tees) if (distanceToShapeYd(start, t.ring) < 25 && !owner.has(t.id)) owner.set(t.id, n)
  }
  for (const s of shapes) {
    if (owner.has(s.id) || !['fairway', 'bunker', 'tee'].includes(s.kind) || !found.size) continue
    const near = [...found].map(([n, line]) => ({ n, d: distanceToLineYd(s.mid, line) })).sort((a, b) => a.d - b.d)[0]!
    if (near.d < 60) owner.set(s.id, near.n)
  }

  const count = found.size && Math.max(...found.keys()) > 9 ? 18 : 9
  const holes = Array.from({ length: count }, (_, i): CourseHole => ({ number: i + 1, par: pars.get(i + 1) ?? 4, yardageYd: null, line: found.get(i + 1) ?? null }))
  const features = shapes.map((s): Feature => ({ id: s.id, kind: s.kind, hole: owner.get(s.id) ?? null, ring: s.ring, source: 'osm' }))
  const report = holes.map(({ number: n, line }): HoleReport => {
    const of = (k: FeatureKind) => features.filter((f) => f.kind === k && f.hole === n).length
    const shared = notes.get(n)?.some((t) => t.startsWith('shares')) ?? false
    return { number: n, par: pars.get(n) ?? null, line: !!line, green: of('green') > 0 || shared, tee: of('tee') > 0, fairways: of('fairway'), bunkers: of('bunker'), issues: notes.get(n) ?? [] }
  })
  return { name: course?.name ?? '', holes, features, report, issues }
}

/** Puts imported features into a course. Anything drawn by hand stays, and so do pars and yardages. */
export function mergeOsm(c: Course, r: OsmResult, now: string): Course {
  const count = Math.max(c.holes.length, r.report.some((h) => h.line && h.number > c.holes.length) ? r.holes.length : 0)
  const fresh = !c.osmImportedAt && !c.features.length && c.holes.every((h) => !h.line && h.yardageYd === null)
  return {
    ...c, osmImportedAt: now, updatedAt: now,
    holes: Array.from({ length: count }, (_, i): CourseHole => {
      const mine = c.holes[i], osm = r.holes[i]
      if (!mine) return osm!
      return { ...mine, par: fresh ? osm?.par ?? mine.par : mine.par, line: osm?.line ?? mine.line }
    }),
    features: [...c.features.filter((f) => f.source === 'drawn'), ...r.features],
  }
}

/** What each hole still needs before its map can be used to log shots */
export const missing = (c: Course, h: CourseHole): string[] => [
  h.line ? '' : 'playing line', c.features.some((f) => f.kind === 'green' && (f.hole === h.number || (h.line && inside(h.line[h.line.length - 1]!, f.ring)))) ? '' : 'green',
].filter(Boolean)
export const lineLooksOff = (h: CourseHole) => !!h.line && h.yardageYd !== null && Math.abs(lengthYd(h.line) / h.yardageYd - 1) > 0.15
