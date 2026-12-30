import { useEffect, useRef, useState } from 'react'
import { Map as GlMap, Marker, setWorkerUrl, type GeoJSONSource, type PaddingOptions } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { fromXY, toXY } from '../domain/geo'
import type { Feature as GeoFeature, FeatureCollection } from 'geojson'
import type { PhotoLayer } from '../domain/imagery'
import type { Feature, FeatureKind, LatLng } from '../domain/types'
import './photo'

setWorkerUrl(workerUrl)

export interface Pin { id: string; at: LatLng; kind: 'start' | 'target' | 'finish' | 'pin' | 'vertex' | 'mid' | 'past' | 'label'; text?: string; label?: string; onMove?: (p: LatLng) => void; onTap?: () => void }
export interface MapView {
  /** Changing the key moves the camera. Anything else leaves it where the player put it. */
  key: string
  points: LatLng[]
  bearing?: number
}
export interface CourseMapProps {
  features: Feature[]
  selected?: string | null
  /** The shape or line being drawn */
  draft?: { points: LatLng[]; closed: boolean } | null
  lines?: { points: LatLng[]; kind: 'hole' | 'aim' | 'shot' }[]
  pins?: Pin[]
  photo: PhotoLayer | null
  view: MapView
  padding?: Partial<PaddingOptions>
  onTap?: (p: LatLng, feature: string | null) => void
}

const FILL: Record<FeatureKind, string> = { rough: '#4c8a4a', trees: '#2b5a33', ob: '#8c8f8d', fairway: '#7fbf68', tee: '#98cf80', green: '#b9e88c', bunker: '#ead9a4', water: '#5b9fc4' }
const ORDER: FeatureKind[] = ['ob', 'rough', 'trees', 'fairway', 'tee', 'water', 'bunker', 'green']
const LAND = '#5d9a57'
const ll = (p: LatLng): [number, number] => [p.lng, p.lat]
const collection = (features: GeoFeature[]): FeatureCollection => ({ type: 'FeatureCollection', features })

const shapes = (fs: Feature[], selected?: string | null) => collection(fs.map((f) => ({
  type: 'Feature', properties: { id: f.id, color: FILL[f.kind], sort: ORDER.indexOf(f.kind), on: f.id === selected },
  geometry: { type: 'Polygon', coordinates: [[...f.ring, f.ring[0]!].map(ll)] },
})))
const strokes = (p: CourseMapProps) => {
  const out: GeoFeature[] = (p.lines ?? []).filter((l) => l.points.length > 1).map((l) => ({ type: 'Feature', properties: { kind: l.kind }, geometry: { type: 'LineString', coordinates: l.points.map(ll) } }))
  const d = p.draft
  if (d && d.points.length > 1) out.push({ type: 'Feature', properties: { kind: 'draft' }, geometry: { type: 'LineString', coordinates: (d.closed && d.points.length > 2 ? [...d.points, d.points[0]!] : d.points).map(ll) } })
  return collection(out)
}

/** Camera that fits the points with the given bearing at the top */
function camera(map: GlMap, v: MapView, pad: Required<PaddingOptions>) {
  const o = v.points[0]!, b = ((v.bearing ?? 0) * Math.PI) / 180
  // Fit in the turned frame: MapLibre's own bounds are north-up and leave too much space around a slanted hole
  const turned = v.points.map((p) => { const q = toXY(o, p); return { x: q.x * Math.cos(b) - q.y * Math.sin(b), y: q.x * Math.sin(b) + q.y * Math.cos(b) } })
  const xs = turned.map((p) => p.x), ys = turned.map((p) => p.y)
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const el = map.getContainer(), w = el.clientWidth - pad.left - pad.right, h = el.clientHeight - pad.top - pad.bottom
  const ydPerPx = Math.max((x1 - x0) / Math.max(w, 40), (y1 - y0) / Math.max(h, 40), 0.04)
  const cx = (x0 + x1) / 2 + ((pad.right - pad.left) / 2) * ydPerPx, cy = (y0 + y1) / 2 + ((pad.top - pad.bottom) / 2) * ydPerPx
  const c = fromXY(o, { x: cx * Math.cos(b) + cy * Math.sin(b), y: -cx * Math.sin(b) + cy * Math.cos(b) })
  const zoom = Math.log2((40075016.686 * Math.cos((o.lat * Math.PI) / 180)) / (512 * ydPerPx * 0.9144))
  return { center: ll(c), zoom: Math.min(zoom, 21), bearing: v.bearing ?? 0 }
}

export default function CourseMap(p: CourseMapProps) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<GlMap>(null)
  const now = useRef(p)
  now.current = p
  const markers = useRef(new Map<string, Marker>())
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [photoFailed, setPhotoFailed] = useState(false)
  const moved = useRef(false)
  const pad: Required<PaddingOptions> = { top: 34, right: 26, bottom: 34, left: 26, ...p.padding }

  useEffect(() => {
    let m: GlMap
    try {
      m = new GlMap({
        container: box.current!, attributionControl: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0, maxZoom: 21.5, minZoom: 11, doubleClickZoom: false,
        style: {
          version: 8,
          sources: { shapes: { type: 'geojson', data: shapes([]) }, strokes: { type: 'geojson', data: collection([]) } },
          layers: [
            { id: 'land', type: 'background', paint: { 'background-color': LAND } },
            { id: 'shapes', type: 'fill', source: 'shapes', layout: { 'fill-sort-key': ['get', 'sort'] }, paint: { 'fill-color': ['get', 'color'] } },
            { id: 'edges', type: 'line', source: 'shapes', paint: { 'line-color': ['case', ['get', 'on'], '#ffffff', ['get', 'color']], 'line-width': ['case', ['get', 'on'], 4, 0] } },
            { id: 'hole', type: 'line', source: 'strokes', filter: ['==', ['get', 'kind'], 'hole'], paint: { 'line-color': '#ffffff', 'line-width': 2, 'line-opacity': 0.75, 'line-dasharray': [2, 2] } },
            { id: 'aim', type: 'line', source: 'strokes', filter: ['==', ['get', 'kind'], 'aim'], paint: { 'line-color': '#ffffff', 'line-width': 2.5, 'line-dasharray': [1.5, 1.5] } },
            { id: 'shot', type: 'line', source: 'strokes', filter: ['==', ['get', 'kind'], 'shot'], paint: { 'line-color': '#0f3b2e', 'line-width': 3.5 }, layout: { 'line-cap': 'round' } },
            { id: 'draft', type: 'line', source: 'strokes', filter: ['==', ['get', 'kind'], 'draft'], paint: { 'line-color': '#ffffff', 'line-width': 3 } },
          ],
        },
        ...(box.current ? { center: ll(now.current.view.points[0]!), zoom: 16 } : {}),
      })
    } catch { setFailed(true); return }
    map.current = m
    m.touchZoomRotate.enableRotation()
    m.on('load', () => setReady(true))
    // Panels below the map change height, so refit unless the player has moved the map
    m.on('movestart', (e) => { if ((e as { originalEvent?: Event }).originalEvent) moved.current = true })
    m.on('resize', () => { if (!moved.current && now.current.view.points.length) m.jumpTo(camera(m, now.current.view, pad)) })
    m.on('error', (e) => { if ((e as { sourceId?: string }).sourceId === 'photo') setPhotoFailed(true) })
    m.on('click', (e) => {
      const hit = m.queryRenderedFeatures(e.point, { layers: ['shapes'] }).sort((a, b) => Number(b.properties.sort) - Number(a.properties.sort))[0]
      now.current.onTap?.({ lat: e.lngLat.lat, lng: e.lngLat.lng }, (hit?.properties.id as string) ?? null)
    })
    return () => { markers.current.clear(); m.remove(); map.current = null }
  }, [])

  useEffect(() => { if (ready) (map.current!.getSource('shapes') as GeoJSONSource).setData(shapes(p.features, p.selected)) }, [ready, p.features, p.selected])
  useEffect(() => { if (ready) (map.current!.getSource('strokes') as GeoJSONSource).setData(strokes(now.current)) }, [ready, p.lines, p.draft])

  useEffect(() => {
    if (!ready) return
    const m = map.current!
    setPhotoFailed(false)
    if (m.getLayer('photo')) { m.removeLayer('photo'); m.removeSource('photo') }
    if (p.photo) {
      const l = p.photo
      m.addSource('photo', { type: 'raster', tiles: [`photo://${l.id}/{z}/{x}/{y}`], tileSize: 256, minzoom: 12, maxzoom: 20, bounds: [l.west, l.south, l.east, l.north] })
      m.addLayer({ id: 'photo', type: 'raster', source: 'photo', paint: { 'raster-fade-duration': 0 } }, 'shapes')
    }
    // Over a photo, shapes become outlines so the ground shows through
    m.setPaintProperty('shapes', 'fill-opacity', p.photo ? 0.16 : 1)
    m.setPaintProperty('edges', 'line-width', ['case', ['get', 'on'], 4, p.photo ? 2 : 0])
  }, [ready, p.photo?.id])

  useEffect(() => {
    if (!ready || !p.view.points.length) return
    moved.current = false
    map.current!.jumpTo(camera(map.current!, p.view, pad))
  }, [ready, p.view.key])

  useEffect(() => {
    if (!ready) return
    const m = map.current!, seen = new Set<string>()
    for (const pin of p.pins ?? []) {
      seen.add(pin.id)
      let mk = markers.current.get(pin.id)
      if (!mk) {
        const el = document.createElement(pin.onTap ? 'button' : 'div')
        el.append(document.createElement('i'))
        mk = new Marker({ element: el, anchor: pin.kind === 'pin' ? 'bottom-left' : 'center' }).setLngLat(ll(pin.at)).addTo(m)
        const current = () => now.current.pins?.find((x) => x.id === pin.id)
        mk.on('dragend', () => { const q = mk!.getLngLat(); current()?.onMove?.({ lat: q.lat, lng: q.lng }) })
        el.addEventListener('click', (e) => { const c = current(); if (c?.onTap) { e.stopPropagation(); c.onTap() } })
        markers.current.set(pin.id, mk)
      }
      const el = mk.getElement()
      for (const c of [...el.classList]) if (c.startsWith('mk')) el.classList.remove(c)
      el.classList.add('mk', `mk-${pin.kind}`)
      if (pin.label) el.setAttribute('aria-label', pin.label)
      el.firstElementChild!.textContent = pin.text ?? ''
      mk.setLngLat(ll(pin.at)).setDraggable(!!pin.onMove)
    }
    for (const [id, mk] of markers.current) if (!seen.has(id)) { mk.remove(); markers.current.delete(id) }
  }, [ready, p.pins])

  const osm = p.features.some((f) => f.source === 'osm')
  return (
    <div className="map">
      <div ref={box} className="map-gl" data-ready={ready} />
      {failed && <p className="map-msg">This browser cannot draw maps. Use the keypad instead.</p>}
      {photoFailed && <p className="map-msg">The photo needs a connection. Your drawn shapes still work.</p>}
      {(p.photo || osm) && <p className="credit">{p.photo?.credit}{p.photo && osm && ' · '}{osm && <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>}</p>}
    </div>
  )
}
