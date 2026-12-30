/** Satellite photo layers. Sources and terms: docs/map-sources.md */
import type { LatLng } from './types'

/** An ArcGIS tiled image service: 256 px LERC tiles on its own grid, so they are redrawn to fit the map's. */
export interface PhotoLayer {
  id: string; label: string; credit: string; tileUrl: string
  originX: number; originY: number
  /** Metres per pixel, by the service's own level number */
  levels: { level: number; res: number }[]
  west: number; south: number; east: number; north: number
}
// Grid and extent copied from the service's own description (…/ImageServer?f=json)
export const PHOTO_LAYERS: PhotoLayer[] = [{
  id: 'collier-2026', label: '2026 photo', credit: 'Photo: Collier County Property Appraiser, 2026',
  tileUrl: 'https://tiledimageservices2.arcgis.com/SlIq32SqARUHIhSx/arcgis/rest/services/ImageryAll2026/ImageServer/tile',
  originX: -20037507.8427882, originY: 30240971.4583861,
  levels: [{ level: 3, res: 39.0144780289562 }, { level: 4, res: 19.5072390144781 }, { level: 5, res: 9.75361950723904 }, { level: 6, res: 4.87680975361952 }, { level: 7, res: 2.43840487680976 }, { level: 8, res: 1.21920243840488 }, { level: 9, res: 0.60960121920244 }, { level: 10, res: 0.30480060960122 }, { level: 11, res: 0.15240030480061 }],
  west: -81.895801, south: 25.764953, east: -80.857027, north: 26.537177,
}]
export const photoFor = (p: LatLng): PhotoLayer | null => PHOTO_LAYERS.find((l) => p.lng > l.west && p.lng < l.east && p.lat > l.south && p.lat < l.north) ?? null

const HALF = 20037508.342789244
export interface TilePlan { level: number; res: number; left: number; top: number; pixel: number; cols: [number, number]; rows: [number, number] }
/** Which source tiles cover one map tile, and how its pixels line up with them. Metres in web mercator. */
export function planTile(l: PhotoLayer, z: number, x: number, y: number, size: number): TilePlan {
  const span = (2 * HALF) / 2 ** z, pixel = span / size
  const left = -HALF + x * span, top = HALF - y * span
  // The coarsest level that is still at least nearly as sharp as the map asks for
  const sorted = [...l.levels].sort((a, b) => b.res - a.res)
  const { level, res } = sorted.find((v) => v.res <= pixel * 1.1) ?? sorted[sorted.length - 1]!
  const t = 256 * res
  const range = (from: number, to: number): [number, number] => [Math.floor(from / t), Math.floor((to - pixel / 4) / t)]
  return { level, res, left, top, pixel, cols: range(left - l.originX, left + span - l.originX), rows: range(l.originY - top, l.originY - top + span) }
}
