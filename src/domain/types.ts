export const LIES = ['tee', 'fairway', 'rough', 'sand', 'recovery', 'green'] as const
export type Lie = (typeof LIES)[number]
export type Unit = 'yd' | 'ft'
export const unitFor = (lie: Lie): Unit => (lie === 'green' ? 'ft' : 'yd')
export type Category = 'ott' | 'approach' | 'short' | 'putting'

export interface LatLng { lat: number; lng: number }
export type FeatureKind = 'tee' | 'fairway' | 'green' | 'bunker' | 'water' | 'rough' | 'trees' | 'ob'
/** A closed shape. The last point joins the first and is not repeated. */
export interface Feature { id: string; kind: FeatureKind; hole: number | null; ring: LatLng[] }
export interface Course {
  id: string
  name: string
  center: LatLng
  /** `line` runs from tee to green, or is null if the hole is not mapped */
  holes: { number: number; par: number; yardageYd: number | null; line: LatLng[] | null }[]
  features: Feature[]
}
