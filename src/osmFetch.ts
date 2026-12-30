import { osmQuery, type OsmElement } from './domain/osm'
import type { LatLng } from './domain/types'

// Public server run by FOSSGIS. Usage rules and sources: docs/map-sources.md
const URL = 'https://overpass-api.de/api/interpreter'
const WAIT_MS = 30_000
let last = 0

/** One request per tap, never retried by itself, and at least 30 seconds apart. */
export async function fetchOsm(center: LatLng): Promise<OsmElement[]> {
  const wait = Math.ceil((last + WAIT_MS - Date.now()) / 1000)
  if (wait > 0) throw new Error(`The map server is shared by everyone. Try again in ${wait} seconds.`)
  last = Date.now()
  let r: Response
  try {
    r = await fetch(URL, { method: 'POST', body: new URLSearchParams({ data: osmQuery(center) }), signal: AbortSignal.timeout(40_000) })
  } catch { throw new Error('Could not reach OpenStreetMap. Check your connection and try again.') }
  if (r.status === 429 || r.status === 504) throw new Error('OpenStreetMap’s server is busy. Try again in a few minutes.')
  if (!r.ok) throw new Error(`OpenStreetMap’s server answered with error ${r.status}.`)
  const d = (await r.json()) as { elements?: OsmElement[]; remark?: string }
  if (!d.elements || d.remark) throw new Error('OpenStreetMap’s server did not finish. Try again in a few minutes.')
  return d.elements
}
