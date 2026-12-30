import { expect, test } from 'vitest'
import { dispersion, fullShots } from '../src/domain/dispersion'
import { NO_FILTER } from '../src/domain/stats'
import { sampleRounds } from '../src/domain/sample'
import type { RoundData } from '../src/domain/types'
import { hole } from './helpers'

const at = (missRightYd: number | null, missLongYd: number | null, more = {}) => ({ club: '7 iron', missRightYd, missLongYd, ...more })
const round = (...holes: RoundData['holes']): RoundData => ({ round: { ...sampleRounds()[0]!.round, isSample: false }, holes })
test('summarises misses by club and says what is left out', () => {
  const r = round(
    hole(4, [['tee', 400, { club: 'Driver', missRightYd: 20, missLongYd: 0 }], ['fairway', 150, at(6, 8)], ['green', 20], ['green', 2]], { id: 'a' }),
    hole(3, [['tee', 150, at(-3, 4)], ['rough', 20, at(3, null)], ['green', 5]], { id: 'b' }),
    // Picked up after losing a ball: still a miss with this club
    hole(3, [['tee', 150, at(30, -40, { penaltyStrokes: 1 })], ['rough', 60, at(null, null)]], { id: 'c', status: 'pickup', pickupScore: 6 }),
    // The shot being entered right now is not counted yet
    hole(3, [['tee', 150, at(null, null)]], { id: 'd', status: 'open' }),
  )
  const all = fullShots([r], NO_FILTER, 50)
  const d = dispersion(all.filter((x) => x.shot.club === '7 iron'))
  expect(d.shots.map((m) => [m.rightYd, m.longYd])).toEqual([[6, 8], [-3, 4], [30, -40]])
  expect(d).toMatchObject({ unknown: 2, medianRightYd: 6, medianLongYd: 4, halfWithinYd: 10 })
  expect(fullShots([r], { ...NO_FILTER, club: 'Driver' }, 50)).toHaveLength(1)
  expect(fullShots([r], { ...NO_FILTER, category: 'short' }, 50)).toHaveLength(1)
})
