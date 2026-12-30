import type { LatLng } from './types'

/** Reads "26.1, -81.7", or a pasted Google Maps, Apple Maps or OpenStreetMap link. */
export function parsePlace(text: string): LatLng | null {
  const N = '(-?\\d{1,3}(?:\\.\\d+)?)'
  const t = decodeURIComponent(text.replace(/%(?![0-9a-f]{2})/gi, '%25')).replace(/−/g, '-').trim()
  const m = t.match(new RegExp(`!3d${N}!4d${N}`)) ?? t.match(new RegExp(`@${N},${N}`)) ?? t.match(new RegExp(`#map=[\\d.]+/${N}/${N}`))
    ?? t.match(new RegExp(`[?&](?:ll|q|query|center|coordinate)=${N},\\s*${N}`)) ?? t.match(new RegExp(`^\\(?${N}\\s*[, ]\\s*${N}\\)?$`))
  if (!m) return null
  const lat = Number(m[1]), lng = Number(m[2])
  return Math.abs(lat) <= 85 && Math.abs(lng) <= 180 ? { lat, lng } : null
}
