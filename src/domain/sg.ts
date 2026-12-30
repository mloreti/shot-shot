import type { Expected } from './benchmark'
import type { Category, Hole, HoleData, Lie, RoundData, Shot } from './types'

export interface ScoredShot {
  shot: Shot
  hole: Hole
  category: Category
  sg: number
  /** Where the next shot is played from, or null when holed */
  end: { lie: Lie; distance: number } | null
}

export const sortShots = (shots: Shot[]) => [...shots].sort((a, b) => a.order - b.order)

export function categorize(shot: Shot, par: number, cutoffYd: number): Category {
  if (shot.startLie === 'green') return 'putting'
  if (shot.startLie === 'tee') return par >= 4 ? 'ott' : 'approach'
  return shot.startDistance > cutoffYd ? 'approach' : 'short'
}

/** Strokes gained for a hole. Empty unless the hole was holed out. */
export function scoreHole({ hole, shots }: HoleData, expected: Expected, cutoffYd: number): ScoredShot[] {
  if (hole.status !== 'holed') return []
  const s = sortShots(shots)
  return s.map((shot, i) => {
    const next = s[i + 1]
    const end = next ? { lie: next.startLie, distance: next.startDistance } : null
    const after = end ? expected(end.lie, end.distance) : 0
    const sg = expected(shot.startLie, shot.startDistance) - after - 1 - shot.penaltyStrokes
    return { shot, hole, category: categorize(shot, hole.par, cutoffYd), sg, end }
  })
}

export function holeScore({ hole, shots }: HoleData): number | null {
  if (hole.status === 'pickup') return hole.pickupScore
  if (hole.status === 'open') return null
  return shots.reduce((t, s) => t + 1 + s.penaltyStrokes, 0)
}

/** Total SG minus (expected first shot - score). Must be 0. */
export function holeCheck(h: HoleData, expected: Expected, cutoffYd: number): number {
  const first = sortShots(h.shots)[0]
  const score = holeScore(h)
  if (h.hole.status !== 'holed' || !first || score === null) return 0
  const total = scoreHole(h, expected, cutoffYd).reduce((t, s) => t + s.sg, 0)
  return total - (expected(first.startLie, first.startDistance) - score)
}

export function roundTotals(r: RoundData) {
  let score = 0, par = 0, played = 0
  for (const h of r.holes) {
    const s = holeScore(h)
    if (s === null) continue
    score += s; par += h.hole.par; played++
  }
  return { score, par, played, toPar: score - par }
}
