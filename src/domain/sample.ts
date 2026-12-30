/** Made-up rounds for trying the app. Not real golf data. */
import { unitFor, type Hole, type HoleData, type Lie, type RoundData } from './types'

export const SAMPLE_COURSE = 'Sample course (made up)'
const PARS = [4, 5, 3, 4, 4, 4, 3, 5, 4, 4, 4, 3, 5, 4, 4, 3, 4, 5]
const YARDS = [385, 510, 165, 410, 372, 401, 178, 498, 390, 402, 365, 152, 525, 418, 380, 190, 395, 515]

export function sampleRounds(count = 8, today = new Date()): RoundData[] {
  let seed = 20260
  const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const bell = () => (r() + r() + r() + r() - 2) / 0.577
  const club = (lie: Lie, d: number) =>
    lie === 'green' ? 'Putter' : lie === 'tee' && d > 230 ? 'Driver' : d > 205 ? '3 wood' : d > 185 ? 'Hybrid' : d > 170 ? '5 iron' : d > 158 ? '6 iron'
      : d > 146 ? '7 iron' : d > 134 ? '8 iron' : d > 122 ? '9 iron' : d > 108 ? 'PW' : d > 90 ? 'GW' : 'SW'
  return Array.from({ length: count }, (_, n) => {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 7 * (count - n), 12)
    const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
    const id = `sample-${n}`
    const holes = PARS.map((par, i): HoleData => {
      const hole: Hole = { id: `${id}-h${i + 1}`, roundId: id, number: i + 1, par, yardageYd: YARDS[i]!, status: 'holed', pickupScore: null, tee: null, pin: null }
      const shots: HoleData['shots'] = []
      let lie: Lie = 'tee'
      let d = YARDS[i]!
      for (let k = 1; k <= 14; k++) {
        const s = {
          id: `${hole.id}-s${k}`, roundId: id, holeId: hole.id, order: k, club: club(lie, d), startLie: lie, startDistance: d, startUnit: unitFor(lie),
          penaltyStrokes: 0, gimme: false, shortSided: false, missRightYd: null as number | null, missLongYd: null as number | null, target: null, finish: null,
        }
        shots.push(s)
        if (lie === 'green') {
          if (k === 14 || r() < Math.min(0.99, 1.25 * Math.exp(-d / 9))) break
          d = Math.max(1, Math.round(Math.abs(bell()) * d * 0.13 + 1))
          continue
        }
        const full = d > 60
        const reach = lie === 'tee' && d > 230 ? 238 : lie === 'recovery' ? 90 : 215
        const aim = Math.min(d, reach)
        const long = bell() * aim * (full ? 0.05 : 0.16)
        const side = bell() * aim * (full ? 0.065 : 0.1)
        if (full) { s.missRightYd = Math.round(side) + 0; s.missLongYd = Math.round(long) + 0 }
        const left = Math.max(1, Math.round(Math.hypot(d - aim - long, side)))
        if (Math.abs(side) > 34 && r() < 0.4) { s.penaltyStrokes = 1; lie = 'rough'; d = Math.max(20, left); continue }
        d = left
        if (left <= 13) { lie = 'green'; d = Math.max(2, left * 3 - 1) }
        else if (left < 45) { lie = r() < 0.25 ? 'sand' : 'rough'; s.shortSided = full && r() < 0.25 }
        else lie = Math.abs(side) < 15 ? 'fairway' : Math.abs(side) > 28 ? 'recovery' : 'rough'
      }
      return { hole, shots }
    })
    const at = day.toISOString()
    return { round: { id, date, course: SAMPLE_COURSE, courseId: null, tees: 'Sample', notes: 'Made-up data', status: 'finished', currentHole: 18, createdAt: at, finishedAt: at, isSample: true }, holes }
  })
}
