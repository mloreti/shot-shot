import type { Played } from '../../domain/sg'
import type { Course } from '../../domain/types'

/**
 * A translated round: ball positions from a Garmin track, plus the player's own recap.
 * The repo and site are public, so leave out names, dates, times, heart rate, links to the
 * activity, and any track away from the course.
 */
export type Spot = [lat: number, lng: number]
export interface Shot extends Played {
  what: string
  /** Where it was played from. Left out for putts, which are too short to draw. */
  at?: Spot
  /** The player did not say: the lie was read from the map or assumed, or the distance was assumed */
  guess?: true
  /** The yards left were measured by the watch, because the player did not say. Shown with a ~. */
  byWatch?: true
  /** How far it went, where the player said */
  wentYd?: number
  /** Position drawn from the recap, not from the watch */
  placed?: true
  /** Where a shot at the green finished. `short` also covers wide. */
  finish?: 'short' | 'on' | 'long'
  result?: string
  /** For a shot that finished on the green: which side of the flag, seen from where it was hit. Left out when nobody said. */
  side?: 'left' | 'right' | 'short' | 'long'
  /** Counted on the practice page. `drive` was topped or had to be punched out; `chunk` is what the player called one. */
  mistake?: 'drive' | 'chunk'
}
export interface Hole {
  number: number
  par: number
  /** Drawn on the green at the yardage the player had in, not a recorded position */
  pin: Spot
  /** The shot onto the green ran past the hole */
  past?: true
  shots: Shot[]
  note: string
}
export interface Round {
  /** Also the folder of its page */
  id: string
  course: Course
  /** Which tees were played, for telling rounds apart */
  tees: string
  headline: string
  holes: Hole[]
  /** Yards to the middle of the green by the watch, next to what the player had to the flag */
  watch: { hole: number; shot: string; watchYd: number; playerYd: number }[]
  /** Where the watch went, from each tee to the next, thinned to about 3 yards */
  walk: Spot[][]
  /** What was assumed, and where the hole shapes came from */
  notes: string[]
}
export const putts = (...ft: number[]): Shot[] => ft.map((distance) => ({ lie: 'green', distance, what: 'Putt' }))
