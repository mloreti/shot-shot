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
