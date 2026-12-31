import { describe, expect, it } from 'vitest'
import { BUILT_IN_CSV, averageScore, parseBenchmark, referenceTotal, targetExpected, tourExpected } from '../src/domain/benchmark'
import { categorize, holeScore, scoreHole, type Played } from '../src/domain/sg'
import { LIES } from '../src/domain/types'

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
  it.each([0, 3, 10, 18])('calibrates a %i handicap to its average score', (h) => {
    expect(referenceTotal(targetExpected(tour, h))).toBeCloseTo(averageScore(h), 8)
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
    const h: Played[] = [{ lie: 'tee', distance: 400 }, { lie: 'fairway', distance: 150 }, { lie: 'green', distance: 20 }, { lie: 'green', distance: 3 }]
    // fairway 150 lies halfway between 2.91 and 2.98
    const want = [3.99 - 2.945 - 1, 2.945 - 1.874 - 1, 1.874 - 1.048 - 1, 1.048 - 1]
    scoreHole(h, tour).forEach((sg, i) => expect(sg).toBeCloseTo(want[i]!, 6))
    expect(holeScore(h)).toBe(4)
  })
  it('out of bounds with a replay from the same spot is exactly -2', () => {
    const h: Played[] = [{ lie: 'tee', distance: 400, penalty: 1 }, { lie: 'tee', distance: 400 }, { lie: 'fairway', distance: 150 }, { lie: 'green', distance: 5 }]
    expect(scoreHole(h, e)[0]).toBeCloseTo(-2, 10)
    expect(holeScore(h)).toBe(5)
  })
  it('adds up to expected minus score for 2,000 random holes, with penalties and every lie', () => {
    let seed = 7
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let n = 0; n < 2000; n++) {
      const h: Played[] = Array.from({ length: 1 + Math.floor(r() * 9) }, (_, i) => {
        const lie = i === 0 ? 'tee' : LIES[Math.floor(r() * 6)]!
        return { lie, distance: 1 + Math.floor(r() * (lie === 'green' ? 80 : 600)), penalty: r() < 0.2 ? 1 + Math.floor(r() * 2) : 0 }
      })
      for (const x of [e, tour]) expect(scoreHole(h, x).reduce((a, b) => a + b, 0)).toBeCloseTo(x('tee', h[0]!.distance) - holeScore(h), 9)
    }
  })
  it('sorts shots into categories', () => {
    const c = (par: number, lie: Played['lie'], distance: number) => categorize({ lie, distance }, par)
    expect([c(4, 'tee', 400), c(5, 'tee', 500), c(3, 'tee', 160), c(3, 'tee', 45), c(4, 'fairway', 51), c(4, 'fairway', 50), c(4, 'green', 90)]).toEqual(['ott', 'ott', 'approach', 'approach', 'approach', 'short', 'putting'])
  })
})
