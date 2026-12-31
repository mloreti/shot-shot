import type { Expected } from './benchmark'
import type { Category, Lie } from './types'

/** Where a shot was played from. Its end is the next shot's start, so it is never stored twice. */
export interface Played {
  lie: Lie
  /** Yards off the green, feet on it */
  distance: number
  /** Penalty strokes this shot cost */
  penalty?: number
}

/** Shots from this distance and closer, off the green, are short game */
export const SHORT_GAME_YD = 50

export function categorize(shot: Played, par: number): Category {
  if (shot.lie === 'green') return 'putting'
  if (shot.lie === 'tee') return par >= 4 ? 'ott' : 'approach'
  return shot.distance > SHORT_GAME_YD ? 'approach' : 'short'
}

/** Strokes gained per shot on a hole that was holed out: expected before, minus expected after, minus the strokes used. */
export const scoreHole = (shots: Played[], expected: Expected): number[] => shots.map((s, i) => {
  const next = shots[i + 1]
  return expected(s.lie, s.distance) - (next ? expected(next.lie, next.distance) : 0) - 1 - (s.penalty ?? 0)
})
export const holeScore = (shots: Played[]) => shots.reduce((n, s) => n + 1 + (s.penalty ?? 0), 0)
