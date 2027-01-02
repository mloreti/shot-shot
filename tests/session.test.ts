import { expect, test } from 'vitest'
import { plan } from '../src/data/plan'
import { back, call, finish, good, next, restore, shouldDrop, start, streak, tap, undo, verdict, type Entry, type Progress } from '../src/domain/session'

const irons = plan.session[0]!
const hit = (p: Progress, shots: boolean[]) => shots.reduce((x, ok) => tap(x, irons.steps[x.step]!, ok), p)

test('the plan makes sense: goals fit, every drill has a score, and it fills an hour', () => {
  expect(plan.session.reduce((a, d) => a + d.minutes, 0)).toBe(60)
  for (const d of plan.session) {
    expect(d.steps.some((s) => s.goal), d.id).toBe(true)
    for (const s of d.steps) expect(Math.max(s.pass ?? 0, s.goal ?? 0), s.title).toBeLessThanOrEqual(s.balls)
  }
})
test('counts balls, stops at the end of a step, and undoes', () => {
  const p = hit(start(1), Array(7).fill(true))
  expect(p.shots).toHaveLength(5)
  expect(good(undo(p))).toBe(4)
})
test('two fat in a row goes back a step, but not from the first', () => {
  expect(shouldDrop(hit(start(1), [false, false]), irons)).toBe(false)
  const two = next(hit(start(1), Array(5).fill(true)))
  expect(shouldDrop(hit(two, [false, true, false]), irons)).toBe(false)
  expect(shouldDrop(hit(two, [true, false, false]), irons)).toBe(true)
  expect(back(hit(two, [false, false]))).toMatchObject({ step: 0, shots: [], results: [] })
})
test('scores only the steps with a goal', () => {
  const putts = plan.session.find((d) => d.id === 'putts-tour')!, p = { ...start(1), step: 5, results: [5, 9, 7, 4, 7] }
  expect(finish(p, putts, 'x')).toEqual({ drill: 'putts-tour', day: 'x', score: 18, of: 30, hit: true })
  expect(finish({ ...p, results: [5, 9, 10, 3, 10] }, putts, 'x').hit).toBe(false)
})
test('calls never repeat back to back, use everything, and survive a reload', () => {
  const calls = ['a', 'b', 'c']
  for (let seed = 0; seed < 300; seed++) {
    const got = Array.from({ length: 30 }, (_, i) => call(calls, seed, i))
    got.forEach((c, i) => { expect(calls).toContain(c); if (i) expect(c).not.toBe(got[i - 1]) })
    expect(new Set(got).size).toBe(3)
    expect(call(calls, seed, 7)).toBe(got[7])
  }
})
test('streaks count back from the latest', () => {
  const e = (h: boolean, drill = 'irons'): Entry => ({ drill, day: 'x', score: 8, of: 10, hit: h })
  expect(streak([e(true), e(false), e(true), e(false, 'putts'), e(true)], 'irons')).toBe(2)
  expect(streak([], 'irons')).toBe(0)
})
test('damaged or outdated saves are dropped, not crashed on', () => {
  for (const t of [null, '', '{', '[]', '{"now":{}}']) expect(restore(t, plan.session)).toEqual({ now: {}, log: [] })
  const now = { irons: { step: 9, shots: [], results: [], seed: 1 }, gone: start(1), 'putts-tour': start(3) }
  expect(restore(JSON.stringify({ now, log: [] }), plan.session).now).toEqual({ 'putts-tour': start(3) })
})
test('the driver test adds up each setup and only calls a clear gap', () => {
  const e = finish({ ...start(1), step: 4, results: [1, 4, 2, 5] }, plan.test, 'x')
  expect(e).toEqual({ drill: 'driver-test', day: 'x', score: 9, of: 10, hit: true, versus: [3, 9] })
  expect([[3, 9], [5, 7], [7, 5], [8, 5]].map((v) => verdict(v as [number, number]))).toEqual(['second', 'close', 'close', 'first'])
  expect(restore(JSON.stringify({ now: {}, log: [e] }), plan.session).log).toEqual([e])
})
