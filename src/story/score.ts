import course from '../data/courses/the-gate.json'
import { HOLES, type StoryHole, type StoryShot } from '../data/rounds/the-gate'
import { BUILT_IN_CSV, parseBenchmark, targetExpected, tourExpected, type Expected } from '../domain/benchmark'
import { scoreHole, type ScoredShot } from '../domain/sg'
import type { Category, Course, HoleData, LatLng, Shot } from '../domain/types'

/** Same short game cutoff as the app's default */
const CUTOFF_YD = 50
export const COURSE = course.course as Course
export const tour: Expected = tourExpected(parseBenchmark(BUILT_IN_CSV))
export const scratch: Expected = targetExpected(tour, 0)
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
export const ll = ([lat, lng]: [number, number]): LatLng => ({ lat, lng })

export interface StoryScore { hole: StoryHole; score: number; sg: number; putts: number; pin: LatLng; shots: (StoryShot & { sg: number; category: Category; spot: LatLng | null })[] }

export function scoreRound(expected: Expected = tour): StoryScore[] {
  return HOLES.map((h) => {
    const data = {
      hole: { number: h.number, par: h.par, status: 'holed' },
      shots: h.shots.map((s, i) => ({ order: i + 1, startLie: s.lie, startDistance: s.distance, penaltyStrokes: 0 }) as Shot),
    } as HoleData
    const scored: ScoredShot[] = scoreHole(data, expected, CUTOFF_YD)
    return {
      hole: h, score: h.shots.length, sg: sum(scored.map((s) => s.sg)), putts: h.shots.filter((s) => s.lie === 'green').length,
      pin: ll(h.pin),
      shots: h.shots.map((s, i) => ({ ...s, sg: scored[i]!.sg, category: scored[i]!.category, spot: s.at ? ll(s.at) : null })),
    }
  })
}
export const byCategory = (r: StoryScore[]): Record<Category, number> => {
  const of = (c: Category) => sum(r.flatMap((h) => h.shots.filter((s) => s.category === c).map((s) => s.sg)))
  return { ott: of('ott'), approach: of('approach'), short: of('short'), putting: of('putting') }
}
/** Two shots that agree to a tenth should never print as -0.0 */
export const signed = (n: number, digits = 1) => { const t = Math.abs(n).toFixed(digits); return Number(t) === 0 ? t : `${n > 0 ? '+' : '−'}${t}` }
