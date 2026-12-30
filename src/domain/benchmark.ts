import tourCsv from '../data/benchmark-tour.csv?raw'
import averagesCsv from '../data/average-score-by-handicap.csv?raw'
import referenceCsv from '../data/reference-course.csv?raw'
import { LIES, unitFor, type Lie } from './types'

export interface Point { distance: number; strokes: number; source: string }
export type Table = Record<Lie, Point[]>
/** Expected strokes to hole out. Distance is yards off the green, feet on it. */
export type Expected = (lie: Lie, distance: number) => number

export const BUILT_IN_CSV = tourCsv
const rows = (csv: string) => csv.trim().split(/\r?\n/).slice(1).map((l) => l.split(',').map((c) => c.trim()))

/** Parses and checks a benchmark CSV. Throws a readable message if it is unusable. */
export function parseBenchmark(csv: string): Table {
  const lines = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/)
  if (!/^lie,distance,unit,expected_strokes/.test(lines[0] ?? '')) {
    throw new Error('The first line must be: lie,distance,unit,expected_strokes,source')
  }
  const table = Object.fromEntries(LIES.map((l) => [l, [] as Point[]])) as Table
  lines.slice(1).forEach((line, i) => {
    if (!line.trim()) return
    const [lie = '', dist = '', unit, val = '', source = ''] = line.split(',').map((c) => c.trim())
    const at = `Line ${i + 2}`
    if (!(LIES as readonly string[]).includes(lie)) throw new Error(`${at}: unknown lie "${lie}"`)
    const l = lie as Lie
    if (unit !== unitFor(l)) throw new Error(`${at}: ${lie} must use ${unitFor(l)}`)
    const distance = Number(dist)
    const strokes = Number(val)
    if (!dist || !Number.isFinite(distance) || distance < 0) throw new Error(`${at}: bad distance`)
    if (!val || !Number.isFinite(strokes) || strokes < 1) throw new Error(`${at}: expected strokes must be 1 or more`)
    table[l].push({ distance, strokes, source })
  })
  for (const l of LIES) {
    const p = table[l].sort((a, b) => a.distance - b.distance)
    if (p.length < 2) throw new Error(`${l}: needs at least two rows`)
    if (p.some((q, i) => i > 0 && q.distance === p[i - 1]!.distance)) throw new Error(`${l}: repeated distance`)
  }
  return table
}

/** Linear between points; held flat beyond the ends of the table. */
export function interpolate(points: { distance: number; strokes: number }[], d: number): number {
  const first = points[0]!
  const last = points[points.length - 1]!
  if (d <= first.distance) return first.strokes
  if (d >= last.distance) return last.strokes
  const i = points.findIndex((p) => p.distance >= d)
  const a = points[i - 1]!
  const b = points[i]!
  return a.strokes + ((b.strokes - a.strokes) * (d - a.distance)) / (b.distance - a.distance)
}

export const tourExpected = (table: Table): Expected => (lie, d) => interpolate(table[lie], d)

const AVERAGES = rows(averagesCsv).map(([h, s]) => ({ distance: Number(h), strokes: Number(s) }))
export const MAX_HANDICAP = AVERAGES[AVERAGES.length - 1]!.distance
/** Typical average score (not best score) for a handicap */
export const averageScore = (handicap: number) => interpolate(AVERAGES, handicap)

const REFERENCE = rows(referenceCsv).map(([, yd, n]) => ({ yd: Number(yd), count: Number(n) }))
/** Expected 18-hole total on the reference course */
export const referenceTotal = (e: Expected) => REFERENCE.reduce((t, h) => t + h.count * e('tee', h.yd), 0)

/**
 * How the extra strokes are shared out. `power` above 1 puts more of them in
 * the long game, below 1 in the short game. `putting` scales the putting part.
 */
export interface Split { power: number; putting: number }
export const DEFAULT_SPLIT: Split = { power: 1, putting: 1 }
export const ALTERNATIVE_SPLITS: Split[] = [
  { power: 1.5, putting: 0.5 },
  { power: 0.5, putting: 1.5 },
]

/**
 * Broadie (2012) p. 152: a golfer averaging 90 holes half their putts from
 * 5 ft (tour 8 ft) and averages two putts from 19 ft (tour 33 ft). So a putt
 * plays like a tour putt this many times longer.
 */
function stretchFor90(ft: number): number {
  const near = 8 / 5
  const far = 33 / 19
  const t = Math.log(Math.max(ft, 0.1) / 5) / Math.log(19 / 5)
  return near + (far - near) * Math.min(1, Math.max(0, t))
}

/** ESTIMATED baseline for a handicap. Method: docs/benchmark-method.md */
export function targetExpected(tour: Expected, handicap: number, split: Split = DEFAULT_SPLIT): Expected {
  const base = referenceTotal(tour)
  const extra = averageScore(handicap) - base
  const weight = REFERENCE.reduce((t, h) => t + h.count * (tour('tee', h.yd) - 1) ** split.power, 0)
  const k = extra / weight
  const skill = (extra / (90 - base)) * split.putting
  return (lie, d) => {
    if (lie === 'green') return tour('green', d * Math.max(0.5, 1 + skill * (stretchFor90(d) - 1)))
    const t = tour(lie, d)
    return t + k * (t - 1) ** split.power
  }
}
