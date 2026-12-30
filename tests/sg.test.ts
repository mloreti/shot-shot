import { describe, expect, it } from 'vitest'
import { BUILT_IN_CSV, averageScore, parseBenchmark, referenceTotal, targetExpected, tourExpected, ALTERNATIVE_SPLITS, DEFAULT_SPLIT } from '../src/domain/benchmark'
import { categorize, holeCheck, holeScore, scoreHole } from '../src/domain/sg'
import { LIES } from '../src/domain/types'
import { hole } from './helpers'

const table = parseBenchmark(BUILT_IN_CSV)
const tour = tourExpected(table)

describe('benchmark', () => {
  it('returns published values and interpolates between them', () => {
    expect(tour('tee', 400)).toBe(3.99)
    expect(tour('fairway', 100)).toBe(2.8)
    expect(tour('fairway', 110)).toBeCloseTo(2.825)
    expect(tour('sand', 600)).toBe(6.1)
  })
  it('matches the putting facts stated in the paper', () => {
    expect(tour('green', 33)).toBeCloseTo(2, 1)
    expect(tour('green', 60)).toBeGreaterThan(2.2)
  })
  it('putting rises with distance', () => {
    for (let d = 1; d < 150; d++) expect(tour('green', d + 1)).toBeGreaterThan(tour('green', d))
  })
  it.each([0, 3, 10, 18])('calibrates a %i handicap to its average score under every split', (h) => {
    for (const s of [DEFAULT_SPLIT, ...ALTERNATIVE_SPLITS]) {
      expect(referenceTotal(targetExpected(tour, h, s))).toBeCloseTo(averageScore(h), 8)
    }
  })
  it('a higher handicap is never expected to do better', () => {
    const a = targetExpected(tour, 0), b = targetExpected(tour, 15)
    for (const l of LIES) for (let d = 3; d < 600; d += 7) {
      if (l === 'green' && d > 80) continue
      expect(b(l, d)).toBeGreaterThanOrEqual(a(l, d))
      expect(a(l, d)).toBeGreaterThanOrEqual(tour(l, d))
    }
  })
  it('reproduces the 90-shooter putting anchors', () => {
    // 89.3 is a 15 handicap, close to the 90 average the anchors describe
    expect(targetExpected(tour, 15)('green', 19)).toBeCloseTo(2, 1)
  })
  it('rejects bad CSV with a line number', () => {
    expect(() => parseBenchmark('nope')).toThrow(/first line/)
    expect(() => parseBenchmark('lie,distance,unit,expected_strokes,source\ngreen,5,yd,1.2,x')).toThrow(/Line 2/)
  })
})

describe('strokes gained', () => {
  const e = targetExpected(tour, 0)
  it('works through a par 4 by hand', () => {
    const h = hole(4, [['tee', 400], ['fairway', 150], ['green', 20], ['green', 3]])
    const sg = scoreHole(h, tour, 50).map((s) => s.sg)
    // fairway 150 lies halfway between 2.91 and 2.98
    expect(sg[0]).toBeCloseTo(3.99 - 2.945 - 1, 6)
    expect(sg[1]).toBeCloseTo(2.945 - 1.874 - 1, 6)
    expect(sg[2]).toBeCloseTo(1.874 - 1.048 - 1, 6)
    expect(sg[3]).toBeCloseTo(1.048 - 1, 6)
    expect(holeScore(h)).toBe(4)
  })
  it('out of bounds with a replay from the same spot is exactly -2', () => {
    const h = hole(4, [['tee', 400, { penaltyStrokes: 1 }], ['tee', 400], ['fairway', 150], ['green', 5]])
    expect(scoreHole(h, e, 50)[0]!.sg).toBeCloseTo(-2, 10)
    expect(holeScore(h)).toBe(5)
  })
  it('hole check is zero for 2,000 random holes, with penalties and every lie', () => {
    let seed = 7
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let n = 0; n < 2000; n++) {
      const count = 1 + Math.floor(r() * 9)
      const h = hole(3 + Math.floor(r() * 3), Array.from({ length: count }, (_, i) => {
        const lie = i === 0 ? 'tee' : LIES[Math.floor(r() * 6)]!
        return [lie, 1 + Math.floor(r() * (lie === 'green' ? 80 : 600)), { penaltyStrokes: r() < 0.2 ? 1 + Math.floor(r() * 2) : 0 }] as const
      }).map((x) => [...x]))
      expect(Math.abs(holeCheck(h, e, 50))).toBeLessThan(1e-9)
      expect(Math.abs(holeCheck(h, tour, 50))).toBeLessThan(1e-9)
    }
  })
  it('leaves pickups out but keeps their score', () => {
    const h = hole(4, [['tee', 400], ['rough', 150]], { status: 'pickup', pickupScore: 7 })
    expect(scoreHole(h, e, 50)).toEqual([])
    expect(holeScore(h)).toBe(7)
  })
  it('sorts shots into categories, honouring the cutoff', () => {
    const c = (par: number, lie: Parameters<typeof tour>[0], d: number, cut = 50) => categorize(hole(par, [[lie, d]]).shots[0]!, par, cut)
    expect(c(4, 'tee', 400)).toBe('ott')
    expect(c(5, 'tee', 500)).toBe('ott')
    expect(c(3, 'tee', 160)).toBe('approach')
    expect(c(3, 'tee', 45)).toBe('approach')
    expect(c(4, 'fairway', 51)).toBe('approach')
    expect(c(4, 'fairway', 50)).toBe('short')
    expect(c(4, 'sand', 30, 25)).toBe('approach')
    expect(c(4, 'green', 90)).toBe('putting')
  })
})
