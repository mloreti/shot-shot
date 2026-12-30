import type { Hole, HoleData, Lie, Shot } from '../src/domain/types'
import { unitFor } from '../src/domain/types'

type S = [lie: Lie, distance: number, extra?: Partial<Shot>]
export function hole(par: number, shots: S[], extra: Partial<Hole> = {}): HoleData {
  const h: Hole = { id: extra.id ?? 'h', roundId: 'r', number: 1, par, yardageYd: shots[0]?.[1] ?? null, status: 'holed', pickupScore: null, tee: null, pin: null, ...extra }
  return {
    hole: h,
    shots: shots.map(([startLie, startDistance, e], i) => ({
      id: `${h.id}-${i}`, roundId: h.roundId, holeId: h.id, order: i + 1, club: null, startLie, startDistance,
      startUnit: unitFor(startLie), penaltyStrokes: 0, gimme: false, shortSided: false,
      missRightYd: null, missLongYd: null, target: null, finish: null, ...e,
    })),
  }
}
