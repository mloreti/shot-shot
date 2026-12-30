import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import * as act from '../src/actions'
import { makeBackup, parseBackup, restoreBackup, shotsCsv } from '../src/backup'
import { ShotDb, deleteSample, loadAll } from '../src/db'
import { BUILT_IN_CSV, parseBenchmark, targetExpected, tourExpected } from '../src/domain/benchmark'
import { suggestClub } from '../src/domain/clubs'
import { AREAS, practiceNext } from '../src/domain/practice'
import { sampleRounds } from '../src/domain/sample'
import { holeCheck, holeScore } from '../src/domain/sg'
import { analysable, computeStats, extremes, scoreRound } from '../src/domain/stats'
import { DEFAULT_SETTINGS } from '../src/domain/types'
import { hole } from './helpers'

const tour = tourExpected(parseBenchmark(BUILT_IN_CSV))
const e = targetExpected(tour, 0)
let d: ShotDb
let n = 0
beforeEach(() => { d = new ShotDb(`t${n++}`) })

const seed = async () => {
  const s = sampleRounds()
  await d.rounds.bulkAdd(s.map((r) => r.round))
  await d.holes.bulkAdd(s.flatMap((r) => r.holes.map((h) => h.hole)))
  await d.shots.bulkAdd(s.flatMap((r) => r.holes.flatMap((h) => h.shots)))
}
const start = async () => {
  const id = await act.createRound({ date: '2026-12-01', course: 'Test', tees: 'Blue', notes: 'windy, "cold"\nand é', first: 1, count: 2 }, d)
  const get = async (i = 0) => (await loadAll(d)).find((r) => r.round.id === id)!.holes[i]!
  await act.setHole((await get()).hole, 4, 400, d)
  return { id, get }
}

describe('entry actions', () => {
  it('plays a hole, storing each position once', async () => {
    const { get } = await start()
    let h = await get()
    await act.nextShot(h.hole, h.shots[0]!, { club: 'Driver' }, 'fairway', 150, d)
    h = await get()
    await act.nextShot(h.hole, h.shots[1]!, { club: '7 iron' }, 'green', 20, d)
    h = await get()
    await act.holeOut(h.hole, h.shots[2]!, {}, d)
    h = await get()
    expect(h.shots.map((s) => [s.startLie, s.startDistance, s.startUnit])).toEqual([['tee', 400, 'yd'], ['fairway', 150, 'yd'], ['green', 20, 'ft']])
    expect(holeScore(h)).toBe(3)
    expect(holeCheck(h, e, 50)).toBeCloseTo(0, 10)
  })
  it('undo steps back one change at a time, to the start', async () => {
    const { id, get } = await start()
    const h = await get()
    await act.nextShot(h.hole, h.shots[0]!, { club: 'Driver', penaltyStrokes: 1 }, 'tee', 400, d)
    await act.pickUp(h.hole, 8, d)
    await act.undo(id, d)
    expect((await get()).hole.status).toBe('open')
    await act.undo(id, d)
    expect(await get()).toEqual(h)
    await act.undo(id, d)
    expect((await get()).shots).toEqual([])
    await act.undo(id, d)
    expect((await get()).shots).toEqual([])
  })
  it('edits, inserts and deletes past shots and keeps the order clean', async () => {
    const { get } = await start()
    let h = await get()
    await act.nextShot(h.hole, h.shots[0]!, {}, 'fairway', 150, d)
    h = await get()
    await act.insertAfter(h.hole, h.shots[0]!, 'rough', 250, d)
    h = await get()
    expect(h.shots.map((s) => [s.order, s.startDistance])).toEqual([[1, 400], [2, 250], [3, 150]])
    await act.editShot(h.hole, h.shots[2]!, { startLie: 'green', startDistance: 30 }, d)
    await act.deleteShot(h.hole, h.shots[1]!, d)
    h = await get()
    expect(h.shots.map((s) => [s.order, s.startLie, s.startDistance, s.startUnit])).toEqual([[1, 'tee', 400, 'yd'], [2, 'green', 30, 'ft']])
    await act.editShot(h.hole, h.shots[0]!, { startDistance: 380 }, d)
    expect((await get()).hole.yardageYd).toBe(380)
  })
  it('remembers pars and yardages for the same course and tees', async () => {
    await start()
    const id = await act.createRound({ date: '2026-12-02', course: ' test ', tees: 'blue', notes: '', first: 1, count: 2 }, d)
    const r = (await loadAll(d)).find((x) => x.round.id === id)!
    expect(r.holes.map((h) => h.hole.yardageYd)).toEqual([400, null])
  })
})

describe('backup', () => {
  it('restores every table exactly, onto a different device', async () => {
    await seed()
    const { id } = await start()
    await act.finishRound(id, d)
    await d.settings.update('settings', { currentHandicap: 7.4, benchmarkCsv: BUILT_IN_CSV })
    await d.clubs.update('club-0', { carryYd: 251 })
    const text = JSON.stringify(await makeBackup(d))
    const other = new ShotDb(`t${n++}`)
    await other.rounds.add({ ...sampleRounds(1)[0]!.round, id: 'should-disappear' })
    await restoreBackup(parseBackup(text), other)
    for (const t of ['rounds', 'holes', 'shots', 'clubs', 'settings'] as const) {
      expect(await other[t].toArray()).toStrictEqual(await d[t].toArray())
    }
    expect((await loadAll(other)).flatMap((r) => scoreRound(r, e, 50).map((s) => s.sg))).toEqual((await loadAll(d)).flatMap((r) => scoreRound(r, e, 50).map((s) => s.sg)))
  })
  it('rejects damaged files before changing anything', async () => {
    await seed()
    const b = await makeBackup(d)
    expect(() => parseBackup('{}')).toThrow(/not a Shot Shot/)
    expect(() => parseBackup(JSON.stringify({ ...b, holes: b.holes.slice(1) }))).toThrow(/damaged/)
    expect(() => parseBackup(JSON.stringify({ ...b, shots: [{ ...b.shots[0], startUnit: 'ft' }] }))).toThrow(/damaged/)
  })
  it('exports one CSV row per shot and escapes text', async () => {
    const r = { round: { ...sampleRounds(1)[0]!.round, course: '=A1,"x"' }, holes: [hole(4, [['tee', 400], ['green', 9]])] }
    const lines = shotsCsv([r], e, 50, 'x').trim().split('\r\n')
    expect(lines).toHaveLength(3)
    expect(lines[1]).toContain(`"'=A1,""x"""`)
  })
})

describe('sample data', () => {
  it('is flagged, passes the hole check, and deletes without touching real rounds', async () => {
    await seed()
    const { id } = await start()
    const all = await loadAll(d)
    for (const r of all) for (const h of r.holes) expect(Math.abs(holeCheck(h, e, 50))).toBeLessThan(1e-9)
    expect(analysable(all).sample).toBe(true)
    await act.finishRound(id, d)
    expect(analysable(await loadAll(d))).toMatchObject({ sample: false, rounds: [{ round: { id } }] })
    await deleteSample(d)
    expect((await d.rounds.toArray()).map((r) => r.id)).toEqual([id])
    expect(await d.holes.count()).toBe(2)
    expect(await d.shots.count()).toBe(1)
  })
})

describe('stats', () => {
  const s = { ...DEFAULT_SETTINGS }
  it('counts a hand-checked set of holes', () => {
    const st = computeStats([
      hole(4, [['tee', 400, { missRightYd: -25 }], ['fairway', 150, { missRightYd: 20 }], ['green', 20], ['green', 3]]), // FIR, GIR, 2 putts
      hole(4, [['tee', 400], ['recovery', 200], ['rough', 60, { shortSided: true }], ['sand', 15], ['green', 5]]), // up and down, short-sided 1 of 2
      hole(3, [['tee', 160, { penaltyStrokes: 1 }], ['rough', 40], ['green', 30], ['green', 6], ['green', 2, { gimme: true }]]), // penalty, 3 putts
      hole(5, [['tee', 500, { penaltyStrokes: 1 }], ['fairway', 250], ['green', 40], ['green', 1]]), // penalty off tee, on in 3 with penalty = GIR
      hole(4, [['tee', 400]], { status: 'pickup', pickupScore: 8 }),
    ], e, s)
    expect(st.holes).toBe(4)
    expect(st.fairways).toEqual({ made: 1, of: 3 })
    expect(st.drivesInPlay).toEqual({ made: 1, of: 3 })
    expect(st.greens).toEqual({ made: 2, of: 4 })
    expect(st.penaltyStrokes).toBe(2)
    expect(st.bigMisses).toEqual({ made: 1, of: 2 })
    expect(st.shortSided).toEqual({ made: 1, of: 3 })
    expect(st.upAndDowns).toEqual({ made: 1, of: 2 })
    expect(st.threePutts).toEqual({ made: 1, of: 4 })
    expect(st.makeRates[0]!.rate).toEqual({ made: 2, of: 2 }) // the gimme is left out
    expect(st.makeRates[1]!.rate).toEqual({ made: 1, of: 2 })
  })
  it('best and worst lists never overlap', () => {
    const x = scoreRound(sampleRounds(1)[0]!, e, 50)
    const { best, worst } = extremes(x)
    expect(best).toHaveLength(5)
    expect(worst).toHaveLength(5)
    expect(best[4]!.sg).toBeGreaterThanOrEqual(worst[4]!.sg)
    expect(extremes(x.slice(0, 3)).best).toHaveLength(1)
  })
})

describe('practice next', () => {
  const rounds = sampleRounds(8)
  it('puts every shot in exactly one area, and the areas add up to the total', () => {
    const all = rounds.flatMap((r) => scoreRound(r, e, 50))
    for (const x of all) expect(AREAS.filter((a) => a.test(x))).toHaveLength(1)
    const p = practiceNext(rounds, tour, 0, 50)
    const total = -all.reduce((t, x) => t + x.sg, 0) / 8
    expect(p.areas.reduce((t, a) => t + a.lostPer18, 0)).toBeCloseTo(total, 8)
    expect(p.areas.map((a) => a.lostPer18)).toEqual(p.areas.map((a) => a.lostPer18).sort((a, b) => b - a))
  })
  it('marks small samples as low confidence', () => {
    expect(practiceNext(rounds.slice(0, 1), tour, 0, 50).areas.every((a) => a.lowConfidence)).toBe(true)
  })
})

it('suggests clubs from carries, then history', () => {
  const clubs = [['Driver', 250], ['7 iron', 160], ['PW', 120], ['SW', null], ['Putter', null]].map(([name, carryYd], i) => ({ id: `${i}`, name: name as string, carryYd: carryYd as number | null, sort: i }))
  const g = (startLie: 'tee' | 'fairway' | 'green', startDistance: number, par = 4) => suggestClub({ startLie, startDistance }, par, clubs, [])
  expect(g('tee', 400)).toBe('Driver')
  expect(g('tee', 155, 3)).toBe('7 iron')
  expect(g('fairway', 118)).toBe('PW')
  expect(g('fairway', 300)).toBe('7 iron')
  expect(g('fairway', 30)).toBe('SW')
  expect(g('green', 10)).toBe('Putter')
})
