import { categorize } from './sg'
import { shotMatches, type Filter } from './stats'
import type { RoundData, Shot } from './types'

export const MIN_CLUB_SHOTS = 30
export interface Miss { shot: Shot; label: string; rightYd: number; longYd: number }
export interface Dispersion {
  shots: Miss[]
  /** Shots with this club that have no full miss recorded, so are not on the chart */
  unknown: number
  medianRightYd: number; medianLongYd: number
  /** Half of the shots finished within this many yards of the target */
  halfWithinYd: number
}
export const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1
  return !s.length ? 0 : s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

/** Every full shot that fits the filters. Picked-up holes count here: leaving them out would hide bad misses. */
export const fullShots = (rounds: RoundData[], f: Filter, cutoffYd: number): { shot: Shot; label: string }[] =>
  rounds.flatMap((r) => r.holes.flatMap((h) => h.shots
    // On an unfinished hole the last shot has not been described yet
    .filter((s, i) => s.startLie !== 'green' && (h.hole.status !== 'open' || i < h.shots.length - 1) && shotMatches({ shot: s, category: categorize(s, h.hole.par, cutoffYd) }, f))
    .map((shot) => ({ shot, label: `${r.round.course || 'Unnamed course'}, hole ${h.hole.number}` }))))

export function dispersion(shots: { shot: Shot; label: string }[]): Dispersion {
  const on = shots.flatMap(({ shot, label }): Miss[] => (shot.missRightYd === null || shot.missLongYd === null ? [] : [{ shot, label, rightYd: shot.missRightYd, longYd: shot.missLongYd }]))
  return {
    shots: on, unknown: shots.length - on.length,
    medianRightYd: median(on.map((m) => m.rightYd)), medianLongYd: median(on.map((m) => m.longYd)),
    halfWithinYd: median(on.map((m) => Math.hypot(m.rightYd, m.longYd))),
  }
}
