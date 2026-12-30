export const LIES = ['tee', 'fairway', 'rough', 'sand', 'recovery', 'green'] as const
export type Lie = (typeof LIES)[number]
export type Unit = 'yd' | 'ft'
export const CATEGORIES = ['ott', 'approach', 'short', 'putting'] as const
export type Category = (typeof CATEGORIES)[number]
export const CATEGORY_LABEL: Record<Category, string> = {
  ott: 'Off the tee', approach: 'Approach', short: 'Short game', putting: 'Putting',
}
export const LIE_LABEL: Record<Lie, string> = {
  tee: 'Tee', fairway: 'Fairway', rough: 'Rough', sand: 'Sand', recovery: 'Recovery', green: 'Green',
}

export interface LatLng { lat: number; lng: number }

export interface Round {
  id: string
  /** Local calendar date, YYYY-MM-DD */
  date: string
  course: string
  /** The mapped course, if there is one */
  courseId: string | null
  tees: string
  notes: string
  status: 'active' | 'finished'
  /** Hole number being played, so an unfinished round can be resumed */
  currentHole: number
  createdAt: string
  finishedAt: string | null
  isSample: boolean
}

export interface Hole {
  id: string
  roundId: string
  number: number
  par: number
  yardageYd: number | null
  status: 'open' | 'holed' | 'pickup'
  /** Only for a pickup: the score taken for the hole */
  pickupScore: number | null
  /** Where the tee shot was played from. Later shots start where the one before finished. */
  tee: LatLng | null
  /** The day's pin. Null means the middle of the green. */
  pin: LatLng | null
}

export interface Shot {
  id: string
  roundId: string
  holeId: string
  /** 1-based position within the hole. Penalties do not use up an order number. */
  order: number
  club: string | null
  startLie: Lie
  /** Yards off the green, feet on it: see startUnit */
  startDistance: number
  startUnit: Unit
  penaltyStrokes: number
  /** Conceded putt, counted as one holed putt */
  gimme: boolean
  shortSided: boolean
  /** Miss from target. Right is positive, left is negative. */
  missRightYd: number | null
  /** Miss from target. Long is positive, short is negative. */
  missLongYd: number | null
  target: LatLng | null
  /** Where the next shot is played from, which after a penalty is the drop */
  finish: LatLng | null
}

export interface Club { id: string; name: string; carryYd: number | null; sort: number }

export interface Settings {
  id: 'settings'
  currentHandicap: number | null
  targetHandicap: number
  handedness: 'right' | 'left' | null
  shortGameCutoffYd: number
  bigMissYd: number
  compareTo: 'target' | 'tour'
  /** Replacement for the built-in tour table, if one was imported */
  benchmarkCsv: string | null
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings', currentHandicap: null, targetHandicap: 0, handedness: null,
  shortGameCutoffYd: 50, bigMissYd: 20, compareTo: 'target', benchmarkCsv: null,
}

export interface HoleData { hole: Hole; shots: Shot[] }
export interface RoundData { round: Round; holes: HoleData[] }

export const unitFor = (lie: Lie): Unit => (lie === 'green' ? 'ft' : 'yd')

export const FEATURE_KINDS = ['tee', 'fairway', 'green', 'bunker', 'water', 'rough', 'trees', 'ob'] as const
export type FeatureKind = (typeof FEATURE_KINDS)[number]
export type MapSource = 'drawn' | 'osm'

/** A closed shape. The last point joins the first and is not repeated. */
export interface Feature { id: string; kind: FeatureKind; hole: number | null; ring: LatLng[]; source: MapSource }
export interface CourseHole {
  number: number
  par: number
  yardageYd: number | null
  /** Playing line from tee to green, or null if not mapped */
  line: LatLng[] | null
}
export interface Course {
  id: string
  name: string
  /** The tee set the yardages belong to. Blank if not said. */
  tees: string
  center: LatLng
  holes: CourseHole[]
  features: Feature[]
  osmImportedAt: string | null
  createdAt: string
  updatedAt: string
}
