import type { Expected } from './benchmark'
import { holeScore, roundTotals, scoreHole, sortShots, type ScoredShot } from './sg'
import { CATEGORIES, type Category, type HoleData, type Lie, type RoundData, type Settings } from './types'

export interface Filter {
  category: Category | ''
  lie: Lie | ''
  club: string
  course: string
  from: string
  to: string
  /** Yards off the green, feet on it */
  min: number | null
  max: number | null
}
export const NO_FILTER: Filter = { category: '', lie: '', club: '', course: '', from: '', to: '', min: null, max: null }

export const scoreRound = (r: RoundData, e: Expected, cutoffYd: number): ScoredShot[] =>
  r.holes.flatMap((h) => scoreHole(h, e, cutoffYd))

export const roundMatches = (r: RoundData, f: Filter) =>
  (!f.course || r.round.course === f.course) && (!f.from || r.round.date >= f.from) && (!f.to || r.round.date <= f.to)

export const shotMatches = (s: Pick<ScoredShot, 'shot' | 'category'>, f: Filter) =>
  (!f.category || s.category === f.category) && (!f.lie || s.shot.startLie === f.lie) &&
  (!f.club || s.shot.club === f.club) &&
  (f.min === null || s.shot.startDistance >= f.min) && (f.max === null || s.shot.startDistance <= f.max)

/** Newest first. Holes scored for strokes gained are the ones holed out. */
export const byNewest = (a: RoundData, b: RoundData) =>
  b.round.date.localeCompare(a.round.date) || b.round.createdAt.localeCompare(a.round.createdAt)

/** Finished rounds to analyse. Sample rounds only count until a real one exists. */
export function analysable(all: RoundData[]): { rounds: RoundData[]; sample: boolean } {
  const done = all.filter((r) => r.round.status === 'finished').sort(byNewest)
  const real = done.filter((r) => !r.round.isSample)
  return real.length ? { rounds: real, sample: false } : { rounds: done, sample: done.length > 0 }
}

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
export const holedCount = (r: RoundData) => r.holes.filter((h) => h.hole.status === 'holed').length

export function sgByCategory(shots: ScoredShot[]): Record<Category, { sg: number; shots: number }> {
  return Object.fromEntries(CATEGORIES.map((c) => {
    const s = shots.filter((x) => x.category === c)
    return [c, { sg: sum(s.map((x) => x.sg)), shots: s.length }]
  })) as Record<Category, { sg: number; shots: number }>
}

export interface Rate { made: number; of: number }
export interface Stats {
  fairways: Rate; greens: Rate; drivesInPlay: Rate; upAndDowns: Rate; threePutts: Rate
  bigMisses: Rate; shortSided: Rate
  penaltyStrokes: number; holes: number; putts: number
  makeRates: { label: string; rate: Rate }[]
}

const PUTT_BANDS: [string, number, number][] = [
  ['0–3 ft', 0, 3], ['4–6 ft', 3, 6], ['7–10 ft', 6, 10], ['11–15 ft', 10, 15], ['16–25 ft', 15, 25], ['26+ ft', 25, Infinity],
]

export function computeStats(holes: HoleData[], e: Expected, s: Settings): Stats {
  const zero = (): Rate => ({ made: 0, of: 0 })
  const out: Stats = {
    fairways: zero(), greens: zero(), drivesInPlay: zero(), upAndDowns: zero(), threePutts: zero(), bigMisses: zero(), shortSided: zero(),
    penaltyStrokes: 0, holes: 0, putts: 0, makeRates: PUTT_BANDS.map(([label]) => ({ label, rate: zero() })),
  }
  const add = (r: Rate, yes: boolean) => { r.of++; if (yes) r.made++ }
  for (const h of holes) {
    if (h.hole.status !== 'holed') continue
    out.holes++
    const shots = scoreHole(h, e, s.shortGameCutoffYd)
    const first = shots[0]
    if (first && h.hole.par >= 4) {
      const end = first.end?.lie
      const clean = first.shot.penaltyStrokes === 0
      add(out.fairways, clean && (!end || end === 'fairway' || end === 'green'))
      add(out.drivesInPlay, clean && end !== 'recovery')
    }
    let strokes = 0
    let onGreenIn: number | null = null
    for (const x of shots) {
      strokes += 1 + x.shot.penaltyStrokes
      out.penaltyStrokes += x.shot.penaltyStrokes
      if (onGreenIn === null && (!x.end || x.end.lie === 'green')) onGreenIn = strokes
      if (x.shot.missRightYd !== null && x.category !== 'putting') add(out.bigMisses, Math.abs(x.shot.missRightYd) > s.bigMissYd)
      if (x.category === 'approach' && x.end && x.end.lie !== 'green') add(out.shortSided, x.shot.shortSided)
    }
    add(out.greens, onGreenIn !== null && onGreenIn <= h.hole.par - 2)
    const si = shots.findIndex((x) => x.category === 'short')
    if (si >= 0) add(out.upAndDowns, sum(shots.slice(si).map((x) => 1 + x.shot.penaltyStrokes)) <= 2)
    const putts = shots.filter((x) => x.category === 'putting')
    out.putts += putts.length
    if (putts.length) add(out.threePutts, putts.length >= 3)
    for (const p of putts) {
      if (p.shot.gimme) continue
      const band = PUTT_BANDS.findIndex(([, lo, hi]) => p.shot.startDistance > lo && p.shot.startDistance <= hi)
      if (band >= 0) add(out.makeRates[band]!.rate, p.end === null)
    }
  }
  return out
}

/** Shown in the app next to each number. */
export const definitions = (s: Settings): [string, string][] => [
  ['Strokes gained', 'How much better (+) or worse (−) a shot was than the baseline expects: expected strokes before it, minus expected strokes after it, minus 1, minus penalties.'],
  ['Off the tee', 'Tee shots on par 4s and 5s.'],
  ['Approach', `Par 3 tee shots, and every other shot from more than ${s.shortGameCutoffYd} yards.`],
  ['Short game', `Shots from ${s.shortGameCutoffYd} yards or less that are not on the green.`],
  ['Putting', 'Every shot from the green.'],
  ['Fairways', 'Par 4s and 5s where the first tee shot finished on the fairway or green with no penalty.'],
  ['Drives in play', 'Par 4s and 5s where the first tee shot had no penalty and did not finish in a recovery lie.'],
  ['Greens', 'Holes where the ball was on the green (or holed) in par minus 2 strokes or fewer, penalties included.'],
  ['Penalties', 'Total penalty strokes.'],
  ['Big misses', `Shots more than ${s.bigMissYd} yards left or right of your target, out of shots where you entered a left/right miss. Putts are left out.`],
  ['Dispersion', 'Where shots finish compared with where you aimed, measured along your own target line. A ball lost to a penalty counts where it went if you tapped that spot. Picked-up holes are included.'],
  ['Short-sided', 'Approaches you marked short-sided, out of all approaches that missed the green.'],
  ['Up-and-downs', 'Holes finished in 2 strokes or fewer from the first short game shot, penalties included.'],
  ['Three-putts', 'Holes with three or more putts, out of holes with a putt.'],
  ['Make rate', 'Putts holed out of putts hit from that distance. Gimmes are left out because they were not hit.'],
  ['Gimme', 'Counts as one holed putt in your score and in strokes gained.'],
  ['Picked-up holes', 'Keep the score you enter. They are left out of strokes gained and every stat above, because there is no final shot.'],
  ['Per 18', 'Totals divided by the holes you finished, times 18, so 9-hole rounds count fairly.'],
]

/** Best and worst shots of a round, no overlap between the lists */
export function extremes(shots: ScoredShot[], n = 5) {
  const s = [...shots].sort((a, b) => b.sg - a.sg)
  const k = Math.min(n, Math.floor(s.length / 2))
  return { best: s.slice(0, k), worst: k ? s.slice(-k).reverse() : [] }
}

export { holeScore, roundTotals, sortShots }
