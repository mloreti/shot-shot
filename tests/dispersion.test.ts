import { expect, test } from 'vitest'
import { ROUNDS } from '../src/data/rounds'
import { approaches, drives, fromFlag, median, offMiddle, yardage } from '../src/site/dispersion'

const at = (x: number, y: number) => ({ lat: 26 + y / 121609, lng: -81 + x / 109302 })
test('left is negative, and a mapped fairway beats the line', () => {
  const line = [at(0, 0), at(0, 300)], fairway = [at(0, 200), at(40, 200), at(40, 260), at(0, 260)]
  expect(offMiddle(line, [], at(-15, 200))).toBeCloseTo(-15, 0)
  // Measured in steps of a yard
  expect(Math.abs(offMiddle(line, [fairway], at(-15, 230)) + 35)).toBeLessThanOrEqual(1)
})
test('every drive is counted, and the sides match what the player said', () => {
  const d = drives(ROUNDS)
  expect(d).toHaveLength(ROUNDS.flatMap((r) => r.holes).filter((h) => h.par > 3).length)
  ROUNDS.forEach((r, i) => r.holes.forEach((h) => {
    const said = h.par > 3 && h.shots[0]!.result?.match(/left|right/i)?.[0].toLowerCase(), m = d.find((x) => x.round === ROUNDS.length - i && x.hole === h.number)
    if (said) expect(Math.sign(m!.right), `${r.id} hole ${h.number}`).toBe(said === 'left' ? -1 : 1)
  }))
  // A drive on the fairway should never plot wider than one that missed, apart from a topped one
  const wide = Math.max(...d.filter((m) => m.good).map((m) => Math.abs(m.right)))
  for (const m of d) if (!m.good && !m.what.includes('topped')) expect(Math.abs(m.right), `round ${m.round} hole ${m.hole}`).toBeGreaterThan(wide)
})
test('approaches are as far from the flag as the recap says', () => {
  const a = approaches(ROUNDS)
  for (const m of a) {
    const h = ROUNDS[ROUNDS.length - m.round]!.holes[m.hole - 1]!, i = h.shots.findIndex((s) => s.distance === m.from && s.what === m.what), n = h.shots[i + 1]!
    expect(Math.abs(fromFlag(m) - (n.lie === 'green' ? n.distance / 3 : n.distance)), `round ${m.round} hole ${m.hole}`).toBeLessThan(3.5)
    const said = h.shots[i]!.result?.match(/left|right/i)?.[0].toLowerCase()
    if (said) expect(Math.sign(m.right)).toBe(said === 'left' ? -1 : 1)
  }
})
test('sorts yardages and finds the middle', () => {
  expect([87, 88, 112, 113, 140, 162, 163, 188, 225, 226].map(yardage)).toEqual([null, 100, 100, 125, 150, 150, 175, 200, 200, null])
  expect([median([3, 1, 2]), median([4, 1, 2, 3])]).toEqual([2, 2.5])
})
