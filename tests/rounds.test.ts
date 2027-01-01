import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { ROUNDS } from '../src/data/rounds'
import { distanceYd, lieAt } from '../src/domain/geo'
import { byCategory, groupTotals, mistakes, scoreRound, scratch, sum, totals, tour } from '../src/site/score'

test('every round has its own page and id', () => {
  expect(new Set(ROUNDS.map((r) => r.id)).size).toBe(ROUNDS.length)
  for (const r of ROUNDS) {
    expect(existsSync(`${r.id}/index.html`), `${r.id}/index.html`).toBe(true)
    expect(readFileSync(`${r.id}/index.html`, 'utf8')).toContain(`data-round="${r.id}"`)
  }
})

describe.each(ROUNDS)('$id', (r) => {
  test('strokes gained add up, hole by hole and by category', () => {
    for (const e of [tour, scratch]) {
      const s = scoreRound(r, e)
      for (const h of s) expect(h.sg).toBeCloseTo(e(h.shots[0]!.lie, h.shots[0]!.distance) - h.score, 9)
      expect(sum(Object.values(byCategory(s)))).toBeCloseTo(sum(s.map((h) => h.sg)), 9)
    }
  })
  test('can be drawn: every shot off the green has a place, and flags are on mapped greens', () => {
    expect(r.walk).toHaveLength(r.holes.length)
    for (const h of scoreRound(r)) {
      if (r.course.features.some((f) => f.kind === 'green' && f.hole === h.hole.number)) expect(lieAt(r.course, h.pin), `flag ${h.hole.number}`).toBe('green')
      for (const s of h.shots) expect(!!s.spot, `hole ${h.hole.number}, ${s.what}`).toBe(s.lie !== 'green')
    }
  })
})

test('The Gate matches what the player said', () => {
  const s = scoreRound(ROUNDS.find((r) => r.id === 'the-gate')!)
  expect(s.map((h) => h.score)).toEqual([4, 4, 6, 4, 5, 4, 3, 4, 5])
  expect(totals(s)).toMatchObject({ score: 39, toPar: 4, putts: 16, greens: 4 })
  for (const h of s) for (const x of h.shots.slice(1)) {
    // Hole 3: the player had 218 to a back flag, and the traced green only reaches back to about 202
    if (x.finish) expect(Math.abs(distanceYd(x.spot!, h.pin) - x.distance), `hole ${h.hole.number}, ${x.what}`).toBeLessThan(h.hole.number === 3 ? 17 : 3)
  }
})

test('the second round at The Gate matches what the player said', () => {
  const s = scoreRound(ROUNDS.find((r) => r.id === 'the-gate-2')!)
  expect(s.map((h) => h.score - h.hole.par)).toEqual([2, 0, 2, 1, 2, 0, 1, 1, 0])
  expect(totals(s)).toMatchObject({ score: 44, toPar: 9, putts: 18, greens: 3 })
  for (const h of s) for (const x of h.shots) {
    // Hole 6 bends, so from the tee it plays longer than a straight line
    if (x.spot && !(h.hole.number === 6 && x.lie === 'tee')) expect(Math.abs(distanceYd(x.spot, h.pin) - x.distance), `hole ${h.hole.number}, ${x.what}`).toBeLessThan(3)
  }
})

test('the third round at The Gate matches what the player said', () => {
  const s = scoreRound(ROUNDS.find((r) => r.id === 'the-gate-3')!)
  expect(s.map((h) => h.score - h.hole.par)).toEqual([-1, 0, 1, 1, 1, 0, 0, 1, 1])
  expect(totals(s)).toMatchObject({ score: 39, toPar: 4, putts: 17, greens: 4 })
  expect(mistakes(s)).toEqual({ drives: 2, chunks: 0, threePutts: 1 })
  for (const h of s) for (const x of h.shots) {
    // Hole 6 bends, so from the tee it plays longer than a straight line
    if (x.spot && !(h.hole.number === 6 && x.lie === 'tee')) expect(Math.abs(distanceYd(x.spot, h.pin) - x.distance), `hole ${h.hole.number}, ${x.what}`).toBeLessThan(3)
  }
})

test('the practice page counts every shot of every round once', () => {
  const all = ROUNDS.map((r) => scoreRound(r)), g = groupTotals(all), holes = sum(all.map((r) => r.length))
  expect(sum(g.map((x) => x.shots))).toBe(sum(all.flat().map((h) => h.shots.length)))
  expect(sum(g.map((x) => x.per9))).toBeCloseTo((sum(all.flat().map((h) => h.sg)) * 9) / holes, 9)
  expect(mistakes(scoreRound(ROUNDS.find((r) => r.id === 'the-gate-2')!))).toEqual({ drives: 2, chunks: 2, threePutts: 2 })
})
