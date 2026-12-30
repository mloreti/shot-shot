import { ALTERNATIVE_SPLITS, targetExpected, type Expected } from './benchmark'
import type { ScoredShot } from './sg'
import { holedCount, scoreRound, sum } from './stats'
import type { RoundData } from './types'

interface AreaDef { id: string; label: string; idea: string; test: (s: ScoredShot) => boolean }
const yards = (lo: number, hi: number) => (s: ScoredShot) =>
  s.category === 'approach' && s.shot.startLie !== 'recovery' && s.shot.startDistance > lo && s.shot.startDistance <= hi
const feet = (lo: number, hi: number) => (s: ScoredShot) =>
  s.category === 'putting' && s.shot.startDistance > lo && s.shot.startDistance <= hi

/** Every shot falls in exactly one area. */
export const AREAS: AreaDef[] = [
  { id: 'ott', label: 'Tee shots, par 4s and 5s', idea: 'Pick a fairway-width gap on the range and count how many of 10 finish in it.', test: (s) => s.category === 'ott' },
  { id: 'app100', label: 'Approach, 100 yards and in', idea: 'Hit to three wedge distances in random order. Note how far each finishes from the flag.', test: yards(0, 100) },
  { id: 'app150', label: 'Approach, 101–150 yards', idea: 'Change club every ball and score how many of 10 would find a green.', test: yards(100, 150) },
  { id: 'app200', label: 'Approach, 151–200 yards', idea: 'Change club every ball and score how many of 10 would find a green.', test: yards(150, 200) },
  { id: 'app201', label: 'Approach, over 200 yards', idea: 'Practice the club you use most from here, aiming at a wide target.', test: yards(200, Infinity) },
  { id: 'recovery', label: 'Recovery shots over the cutoff', idea: 'Rehearse low punch-outs to a set distance.', test: (s) => s.category === 'approach' && s.shot.startLie === 'recovery' },
  { id: 'sand', label: 'Greenside sand', idea: 'Hit 10 bunker shots to one flag, then putt each one out.', test: (s) => s.category === 'short' && s.shot.startLie === 'sand' },
  { id: 'short', label: 'Chips and pitches', idea: 'Drop 10 balls in different lies and play each one until holed. Beat your total next time.', test: (s) => s.category === 'short' && s.shot.startLie !== 'sand' },
  { id: 'putt6', label: 'Putts up to 6 feet', idea: 'Putt from 3, 4, 5 and 6 feet around one hole. Count makes out of 20.', test: feet(-1, 6) },
  { id: 'putt20', label: 'Putts of 7–20 feet', idea: 'Putt from 10, 15 and 20 feet, one ball each, full routine.', test: feet(6, 20) },
  { id: 'putt21', label: 'Putts over 20 feet', idea: 'Lag from 30, 40 and 50 feet. Count how many finish within 3 feet.', test: feet(20, Infinity) },
]

export interface Area {
  id: string; label: string; idea: string
  shots: number
  /** Strokes lost per 18 holes. Negative means gained. */
  lostPer18: number
  /** 95% range of lostPer18 from shot-to-shot spread */
  range: [number, number]
  lowConfidence: boolean
  reason: string
}
export const MIN_SHOTS = 30
export const MIN_ROUNDS = 5

function measure(rounds: RoundData[], e: Expected, cutoffYd: number): Area[] {
  const holes = sum(rounds.map(holedCount))
  const all = rounds.flatMap((r) => scoreRound(r, e, cutoffYd))
  if (!holes) return []
  return AREAS.map(({ id, label, idea, test }) => {
    const x = all.filter(test).map((s) => -s.sg)
    const n = x.length
    const total = sum(x)
    const mean = n ? total / n : 0
    const sd = n > 1 ? Math.sqrt(sum(x.map((v) => (v - mean) ** 2)) / (n - 1)) : 0
    const per18 = 18 / holes
    const half = 1.96 * sd * Math.sqrt(n) * per18
    const lostPer18 = total * per18
    const reason = n < MIN_SHOTS ? `Only ${n} shot${n === 1 ? '' : 's'}`
      : rounds.length < MIN_ROUNDS ? `Only ${rounds.length} round${rounds.length === 1 ? '' : 's'}`
      : lostPer18 - half <= 0 && lostPer18 > 0 ? 'Could be normal ups and downs' : ''
    return { id, label, idea, shots: n, lostPer18, range: [lostPer18 - half, lostPer18 + half] as [number, number], lowConfidence: reason !== '', reason }
  }).filter((a) => a.shots > 0).sort((a, b) => b.lostPer18 - a.lostPer18)
}

export interface Practice {
  areas: Area[]
  /** Labels that come out on top under other equally valid splits of the target baseline */
  alsoTop: string[]
}

/** Ranked against the target handicap, whatever baseline the rest of the app shows. */
export function practiceNext(rounds: RoundData[], tour: Expected, handicap: number, cutoffYd: number): Practice {
  const areas = measure(rounds, targetExpected(tour, handicap), cutoffYd)
  const top = areas[0]
  const others = ALTERNATIVE_SPLITS.map((s) => measure(rounds, targetExpected(tour, handicap, s), cutoffYd)[0])
    .filter((a): a is Area => !!a && a.id !== top?.id).map((a) => a.label)
  return { areas, alsoTop: [...new Set(others)] }
}
