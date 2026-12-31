import type { Hole, Round, Shot } from '../data/rounds/types'
import { BUILT_IN_CSV, parseBenchmark, targetExpected, tourExpected, type Expected } from '../domain/benchmark'
import { categorize, holeScore, scoreHole } from '../domain/sg'
import type { Category, LatLng } from '../domain/types'

export const tour: Expected = tourExpected(parseBenchmark(BUILT_IN_CSV))
export const scratch: Expected = targetExpected(tour, 0)
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
export const ll = ([lat, lng]: [number, number]): LatLng => ({ lat, lng })

export interface ScoredHole { hole: Hole; score: number; sg: number; putts: number; pin: LatLng; shots: (Shot & { sg: number; category: Category; spot: LatLng | null })[] }

export const scoreRound = (r: Round, expected: Expected = tour): ScoredHole[] => r.holes.map((h) => {
  const sg = scoreHole(h.shots, expected)
  return {
    hole: h, score: holeScore(h.shots), sg: sum(sg), putts: h.shots.filter((s) => s.lie === 'green').length, pin: ll(h.pin),
    shots: h.shots.map((s, i) => ({ ...s, sg: sg[i]!, category: categorize(s, h.par), spot: s.at ? ll(s.at) : null })),
  }
})
export const byCategory = (r: ScoredHole[]): Record<Category, number> => {
  const of = (c: Category) => sum(r.flatMap((h) => h.shots.filter((s) => s.category === c).map((s) => s.sg)))
  return { ott: of('ott'), approach: of('approach'), short: of('short'), putting: of('putting') }
}
export const totals = (r: ScoredHole[]) => ({
  score: sum(r.map((h) => h.score)), toPar: sum(r.map((h) => h.score - h.hole.par)), sg: sum(r.map((h) => h.sg)), putts: sum(r.map((h) => h.putts)),
  greens: r.filter((h) => h.score - h.putts <= h.hole.par - 2).length,
})
/** Two shots that agree to a tenth should never print as -0.0 */
export const signed = (n: number, digits = 1) => { const t = Math.abs(n).toFixed(digits); return Number(t) === 0 ? t : `${n > 0 ? '+' : '−'}${t}` }
export const versusPar = (n: number) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `−${-n}`)
export const NAMES = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
/** The category that lost the most */
export const costliest = (c: Record<Category, number>) => (Object.entries(c) as [Category, number][]).sort((a, b) => a[1] - b[1])[0]!

/** Every shot belongs to exactly one group, so the groups add up to the total */
export const GROUPS = {
  driver: 'Driver', long: 'Long shots, over 235 yards', irons: 'Irons, 81 to 235 yards', pitches: 'Pitches, 30 to 80 yards', chips: 'Chips, under 30 yards',
  sand: 'Bunkers, 80 yards and in', longPutts: 'Putts, 16 feet and up', shortPutts: 'Putts, 4 to 15 feet', tapIns: 'Putts, 3 feet and in',
} as const
export type Group = keyof typeof GROUPS
export const groupOf = ({ lie, distance: d, category }: Pick<ScoredHole['shots'][number], 'lie' | 'distance' | 'category'>): Group =>
  category === 'ott' ? 'driver' : lie === 'green' ? (d <= 3 ? 'tapIns' : d <= 15 ? 'shortPutts' : 'longPutts')
    : d > 235 ? 'long' : d > 80 ? 'irons' : lie === 'sand' ? 'sand' : d >= 30 ? 'pitches' : 'chips'

/** Strokes gained per nine holes and shots taken in each group, worst first */
export function groupTotals(rounds: ScoredHole[][]) {
  const holes = sum(rounds.map((r) => r.length)), shots = rounds.flat().flatMap((h) => h.shots)
  return (Object.keys(GROUPS) as Group[]).map((group) => {
    const s = shots.filter((x) => groupOf(x) === group)
    return { group, shots: s.length, per9: (sum(s.map((x) => x.sg)) * 9) / holes }
  }).filter((g) => g.shots > 0).sort((a, b) => a.per9 - b.per9)
}
export const mistakes = (r: ScoredHole[]) => {
  const of = (m: Shot['mistake']) => r.flatMap((h) => h.shots).filter((s) => s.mistake === m).length
  return { drives: of('drive'), chunks: of('chunk'), threePutts: r.filter((h) => h.putts > 2).length }
}
