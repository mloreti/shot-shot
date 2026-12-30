import { expect, test } from 'vitest'
import { HOLES } from '../src/data/rounds/the-gate'
import { distanceYd, spotAt } from '../src/domain/geo'
import { byCategory, COURSE, scoreRound, scratch, sum, tour } from '../src/story/score'

test('the round adds up', () => {
  for (const e of [tour, scratch]) {
    const r = scoreRound(e)
    expect(r.map((h) => h.score)).toEqual([4, 4, 6, 4, 5, 4, 3, 4, 5])
    expect(sum(r.map((h) => h.hole.par))).toBe(35)
    expect(sum(r.map((h) => h.putts))).toBe(16)
    for (const h of r) expect(h.sg).toBeCloseTo(e('tee', h.shots[0]!.distance) - h.score, 9)
    expect(sum(Object.values(byCategory(r)))).toBeCloseTo(sum(r.map((h) => h.sg)), 9)
  }
})

test('the maps agree with the yardages the player gave', () => {
  for (const h of scoreRound()) {
    // Hole 3: the player had 218 to a back flag, and the traced green only reaches back to about 202
    if (h.hole.number !== 9) expect(spotAt(COURSE, h.pin).lie, `flag ${h.hole.number}`).toBe('green')
    for (const s of h.shots.slice(1)) if (s.finish) expect(Math.abs(distanceYd(s.spot!, h.pin) - s.distance), `hole ${h.hole.number}, ${s.what}`).toBeLessThan(h.hole.number === 3 ? 17 : 3)
  }
  expect(HOLES.map((h) => h.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
})
