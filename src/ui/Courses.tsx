import { Suspense, lazy, useMemo, useRef, useState } from 'react'
import { courseFile, parseCourseFile, saveFile } from '../backup'
import { courseNamed, db, deleteCourse, putCourse, uid } from '../db'
import { bearing, distanceYd, fromXY, greenCenter, lengthYd, orientLine } from '../domain/geo'
import { photoFor } from '../domain/imagery'
import { lineLooksOff, mergeOsm, missing, readOsm, type OsmResult } from '../domain/osm'
import { parsePlace } from '../domain/place'
import { FEATURE_KINDS, type Course, type CourseHole, type Feature, type FeatureKind, type LatLng } from '../domain/types'
import { fetchOsm } from '../osmFetch'
import { LIBRARY, addFromLibrary } from '../library'
import { Back, Seg, Sheet } from './bits'
import type { MapView, Pin } from './CourseMap'
import { Icon } from './Icon'
import { useData } from './data'

const CourseMap = lazy(() => import('./CourseMap'))
export const KIND_LABEL: Record<FeatureKind, string> = { tee: 'Tee', fairway: 'Fairway', green: 'Green', bunker: 'Bunker', water: 'Water', rough: 'Rough', trees: 'Trees', ob: 'Out of bounds' }
const PARS: [number, string][] = [[3, 'Par 3'], [4, 'Par 4'], [5, 'Par 5'], [6, 'Par 6']]
const blankHoles = (n: number): CourseHole[] => Array.from({ length: n }, (_, i) => ({ number: i + 1, par: 4, yardageYd: null, line: null }))
const readyHoles = (c: Course) => c.holes.filter((h) => !missing(c, h).length).length

export function CoursesPage() {
  const { courses } = useData()
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const open = async (f: File) => {
    try {
      const c = parseCourseFile(await f.text())
      if ((await courseNamed(c.name)) && !confirm(`Replace your map of ${c.name} with this file?`)) return
      location.hash = `#/course/${await putCourse(c)}`
    } catch (e) { setMsg((e as Error).message) }
  }
  // Offered until it is added, and again if the map you have under that name is still blank
  const offers = LIBRARY.map((l) => ({ ...l, mine: courses.find((c) => c.name.trim().toLowerCase() === l.name.toLowerCase()) })).filter((l) => !l.mine || (!l.mine.features.length && l.mine.holes.every((h) => !h.line)))
  return (
    <main>
      <header className="title"><h1>Courses</h1><a className="btn primary small" href="#/new-course"><Icon name="plus" size={18} />Add</a></header>
      {courses.length ? <ul className="card list">{[...courses].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
        <li key={c.id}><a href={`#/course/${c.id}`}><span>{c.name}<small>{readyHoles(c) === c.holes.length ? `All ${c.holes.length} holes mapped` : `${readyHoles(c)} of ${c.holes.length} holes mapped`}</small></span><Icon name="next" /></a></li>
      ))}</ul> : <section className="empty">
        <h2>Map a course, then tap your shots</h2>
        <p>Import a course from OpenStreetMap or draw it over a satellite photo. Distances and lies then fill in by themselves.</p>
      </section>}
      {offers.length > 0 && <><h2>Ready to add</h2><ul className="card list">{offers.map((l) => (
        <li key={l.name}><button onClick={() => { if (!l.mine || confirm(`Replace your blank map of ${l.name}?`)) addFromLibrary(l).then((c) => { location.hash = `#/course/${c.id}` }, (e: Error) => setMsg(e.message)) }}><span>{l.name}<small>{l.note}</small></span><Icon name="plus" /></button></li>
      ))}</ul></>}
      <button onClick={() => file.current?.click()}>Open a course file</button>
      <input ref={file} type="file" accept=".json,application/json" hidden data-testid="course-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void open(f) }} />
      {msg && <p className="note" role="status">{msg}</p>}
      <p className="hint">Maps are optional. Rounds at any other course use the keypad.</p>
    </main>
  )
}

export function OsmReport({ r }: { r: OsmResult }) {
  const lines = r.report.filter((h) => h.line).length
  return (
    <div className="stack">
      <p><b>{r.name || 'Unnamed course'}</b><br />{lines ? `${lines} hole${lines === 1 ? '' : 's'} mapped, ${r.features.length} shapes.` : r.features.length ? `No holes are mapped, only ${r.features.length} loose shape${r.features.length === 1 ? '' : 's'}.` : 'Nothing useful is mapped here. You can draw the course instead.'}</p>
      {r.issues.map((t) => <p key={t} className="note">{t}</p>)}
      {lines > 0 && <table className="report"><thead><tr><th>Hole</th><th>Par</th><th>Line</th><th>Green</th><th>Tee</th></tr></thead>
        <tbody>{r.report.map((h) => <tr key={h.number}><th scope="row">{h.number}{h.issues.length > 0 && <small>{h.issues.join('; ')}</small>}</th><td>{h.par ?? '–'}</td>{[h.line, h.green, h.tee].map((ok, i) => <td key={i}>{ok ? 'Yes' : 'No'}</td>)}</tr>)}</tbody></table>}
      <p className="hint">Check the shapes against the course. OpenStreetMap can be out of date after a rebuild.</p>
    </div>
  )
}

export function NewCourse() {
  const { rounds, courses } = useData()
  const [name, setName] = useState('')
  const [tees, setTees] = useState('')
  const [count, setCount] = useState(18)
  const [place, setPlace] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [found, setFound] = useState<OsmResult | null>(null)
  const center = parsePlace(place)
  const taken = courses.some((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase())
  const ok = !!name.trim() && !!center && !taken
  const add = async (r?: OsmResult) => {
    const now = new Date().toISOString()
    const c: Course = { id: uid(), name: name.trim(), tees: tees.trim(), center: center!, holes: blankHoles(count), features: [], osmImportedAt: null, createdAt: now, updatedAt: now }
    const id = await putCourse(r ? mergeOsm(c, r, now) : c)
    location.replace(`#/course/${id}`)
  }
  return (
    <main>
      <Back href="#/courses">Courses</Back>
      <h1>Add a course</h1>
      <div className="stack card pad">
        <label>Name<input list="played" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />{taken && <small className="err">You already have a course with this name</small>}</label>
        <datalist id="played">{[...new Set(rounds.filter((r) => !r.round.isSample).map((r) => r.round.course))].map((c) => <option key={c} value={c} />)}</datalist>
        <label>Tees you play<input value={tees} onChange={(e) => setTees(e.target.value)} autoComplete="off" /></label>
        <Seg label="Holes" value={count} options={[[18, '18 holes'], [9, '9 holes']]} onChange={setCount} />
        <label>Where it is<input value={place} onChange={(e) => { setPlace(e.target.value); setMsg('') }} autoComplete="off" placeholder="40.12, −100.34" />{place.trim() && !center && <small className="err">No location in that. It should look like 40.12, −100.34.</small>}</label>
        <p className="hint">In Google Maps, find the course and press and hold on it. Copy the two numbers that appear, then paste them here.</p>
        <button className="tint" onClick={() => {
          setMsg('Finding you…')
          navigator.geolocation?.getCurrentPosition((p) => { setPlace(`${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}`); setMsg('') },
            () => setMsg('Your location is not available. Paste a map link instead.'), { enableHighAccuracy: true, timeout: 15_000 })
        }}>I’m at the course now</button>
        {msg && <p className="note" role="status">{msg}</p>}
      </div>
      <button className="primary" disabled={!ok || busy} onClick={async () => {
        setBusy(true); setMsg('Asking OpenStreetMap…')
        try { setFound(readOsm(await fetchOsm(center!), center!)); setMsg('') } catch (e) { setMsg((e as Error).message) }
        setBusy(false)
      }}>{busy ? 'Looking…' : 'Look on OpenStreetMap'}</button>
      <button disabled={!ok || busy} onClick={() => void add()}>Draw it myself</button>
      {found && <Sheet title="What’s mapped" onClose={() => setFound(null)}>
        <OsmReport r={found} />
        {found.features.length > 0 && <button className="primary" onClick={() => void add(found)}>Import this course</button>}
        <button onClick={() => void add()}>Draw it myself</button>
      </Sheet>}
    </main>
  )
}

/** A hole's own points, or the whole course, or the ground around its location */
export function holeView(c: Course, h: CourseHole): MapView {
  const own = [...(h.line ?? []), ...c.features.filter((f) => f.hole === h.number && ['green', 'tee'].includes(f.kind)).flatMap((f) => f.ring)]
  if (h.line) return { key: `${h.number}-line`, points: own, bearing: bearingOf(h.line) }
  const all = c.features.flatMap((f) => f.ring).concat(c.holes.flatMap((x) => x.line ?? []))
  const r = 350
  return { key: 'all', points: all.length > 8 ? all : [fromXY(c.center, { x: -r, y: -r }), fromXY(c.center, { x: r, y: r })] }
}
const bearingOf = (line: LatLng[]) => bearing(line[0]!, line[line.length - 1]!)

type Tool = FeatureKind | 'line'
const HOW: Record<Tool, string> = {
  line: 'Tap the tee, each bend, then the middle of the green',
  tee: 'Tap around the edge of the tee', fairway: 'Tap around the edge of the fairway', green: 'Tap around the edge of the green', bunker: 'Tap around the edge of the bunker',
  water: 'Tap around the edge of the water', rough: 'Tap around the edge of the rough', trees: 'Tap around the trees', ob: 'Tap around the out-of-bounds area',
}

export function CourseEditor({ course: c }: { course: Course }) {
  const [n, setN] = useState(1)
  const [tool, setTool] = useState<Tool | null>(null)
  const [pts, setPts] = useState<LatLng[]>([])
  const [sel, setSel] = useState<string | null>(null)
  const [sheet, setSheet] = useState<'hole' | 'course' | 'osm' | null>(null)
  const [photoOn, setPhotoOn] = useState(true)
  const [past, setPast] = useState<Course[]>([])
  const [osm, setOsm] = useState<OsmResult | null>(null)
  const [msg, setMsg] = useState('')
  const latest = useRef(c)
  latest.current = c
  const h = c.holes.find((x) => x.number === n) ?? c.holes[0]!
  const layer = photoFor(c.center)
  const picked = c.features.find((f) => f.id === sel) ?? null
  const editingLine = sel === 'line' && h.line

  const save = async (fn: (c: Course) => Course) => {
    const before = latest.current
    setPast((p) => [...p.slice(-29), before])
    const next = { ...fn(before), updatedAt: new Date().toISOString() }
    latest.current = next
    await db.courses.put(next)
  }
  const setHole = (p: Partial<CourseHole>) => save((c) => ({ ...c, holes: c.holes.map((x) => (x.number === h.number ? { ...x, ...p } : x)) }))
  const setRing = (id: string, ring: LatLng[]) => save((c) => ({ ...c, features: c.features.map((f) => (f.id === id ? { ...f, ring, source: 'drawn' } : f)) }))
  const go = (d: number) => { setN(n + d); setSel(null); setTool(null); setPts([]) }
  const stop = () => { setTool(null); setPts([]) }
  const enough = tool === 'line' ? pts.length > 1 : pts.length > 2
  const done = async () => {
    if (tool === 'line') await setHole({ line: orientLine(pts, c.features.filter((f) => f.kind === 'green' && f.hole === h.number).map((f) => f.ring)).line })
    else if (tool) await save((c) => ({ ...c, features: [...c.features, { id: uid(), kind: tool, hole: ['water', 'trees', 'ob', 'rough'].includes(tool) ? null : h.number, ring: pts, source: 'drawn' }] }))
    stop()
  }

  // Corners can be dragged. A faint handle on each side adds a corner.
  const handles = (ring: LatLng[], closed: boolean, set: (r: LatLng[]) => void): Pin[] => ring.flatMap((p, i) => {
    const q = ring[i + 1] ?? (closed ? ring[0] : undefined), min = closed ? 3 : 2
    const out: Pin[] = [{ id: `v${i}`, at: p, kind: 'vertex', label: `Corner ${i + 1}`, onMove: (m) => set(ring.map((x, k) => (k === i ? m : x))), onTap: ring.length > min ? () => { if (confirm('Remove this corner?')) set(ring.filter((_, k) => k !== i)) } : undefined }]
    if (q && ring.length < 40) out.push({ id: `m${i}`, at: { lat: (p.lat + q.lat) / 2, lng: (p.lng + q.lng) / 2 }, kind: 'mid', onMove: (m) => set([...ring.slice(0, i + 1), m, ...ring.slice(i + 1)]) })
    return out
  })
  const pins = useMemo((): Pin[] => {
    if (tool) return pts.map((at, i) => ({ id: `d${i}`, at, kind: 'vertex', onMove: (m) => setPts((p) => p.map((x, k) => (k === i ? m : x))) }))
    if (picked) return handles(picked.ring, true, (r) => void setRing(picked.id, r))
    if (editingLine) return handles(h.line!, false, (line) => void setHole({ line }))
    return c.holes.flatMap((x): Pin[] => { const at = greenCenter(c, x); return at ? [{ id: `g${x.number}`, at, kind: 'label', text: String(x.number), label: `Hole ${x.number}`, onTap: () => { setN(x.number); setSel(null) } }] : [] })
  }, [tool, pts, picked, sel, c, n])
  const lines = useMemo(() => c.holes.filter((x) => x.line && !(tool === 'line' && x.number === n)).map((x) => ({ points: x.line!, kind: 'hole' as const })), [c, tool, n])
  const need = missing(c, h)

  return (
    <main className="play mapper">
      <header className="bar">
        <a className="round" href="#/courses" aria-label="Leave the map"><Icon name="close" size={20} /></a>
        <button className="pill" onClick={() => setSheet('course')}><span>{c.name}</span><Icon name="down" size={16} /></button>
        <button className="undo" disabled={!past.length || !!tool} onClick={async () => { const last = past[past.length - 1]!; setPast(past.slice(0, -1)); setSel(null); latest.current = last; await db.courses.put(last) }}><Icon name="undo" size={20} />Undo</button>
      </header>
      <div className="holebar">
        <button aria-label="Previous hole" disabled={n <= 1} onClick={() => go(-1)}><Icon name="back" /></button>
        <button className="holename" onClick={() => setSheet('hole')}><b>Hole {n}</b><small>Par {h.par}{h.yardageYd ? ` · ${h.yardageYd} yd` : h.line ? ` · ${Math.round(lengthYd(h.line))} yd on the map` : ' · set yardage'}</small></button>
        <button aria-label="Next hole" disabled={n >= c.holes.length} onClick={() => go(1)}><Icon name="next" /></button>
      </div>
      <div className="map-box">
        <Suspense fallback={<p className="map-msg">Loading the map…</p>}>
          <CourseMap features={c.features} selected={sel} draft={tool ? { points: pts, closed: tool !== 'line' } : null} lines={lines} pins={pins} photo={photoOn ? layer : null} view={holeView(c, h)}
            onTap={(p, id) => { if (tool) setPts((x) => [...x, p]); else if (id) setSel(id); else setSel(h.line && nearLine(p, h.line) ? 'line' : null) }} />
        </Suspense>
        {layer && <button className="map-btn" aria-pressed={photoOn} onClick={() => setPhotoOn(!photoOn)}><Icon name="photo" size={20} />{layer.label}</button>}
      </div>
      {tool ? <div className="panel">
        <p><b>{HOW[tool]}</b><small>{pts.length ? `${pts.length} point${pts.length === 1 ? '' : 's'}. Drag any point to fix it.` : 'Pinch to zoom, twist to turn.'}</small></p>
        <div className="row"><button onClick={stop}>Cancel</button><button disabled={!pts.length} onClick={() => setPts(pts.slice(0, -1))}>Undo tap</button><button className="primary" disabled={!enough} onClick={() => void done()}>Done</button></div>
      </div> : picked ? <Picked f={picked} holes={c.holes} onDone={() => setSel(null)}
        onChange={(p) => void save((c) => ({ ...c, features: c.features.map((f) => (f.id === picked.id ? { ...f, ...p, source: 'drawn' } : f)) }))}
        onDelete={() => { setSel(null); void save((c) => ({ ...c, features: c.features.filter((f) => f.id !== picked.id) })) }} />
      : editingLine ? <div className="panel">
        <p><b>Hole {n} playing line</b><small>{Math.round(lengthYd(h.line!))} yards. Drag a point to fix it.</small></p>
        <div className="row"><button className="danger" onClick={() => { setSel(null); void setHole({ line: null }) }}>Delete</button><button onClick={() => void setHole({ line: [...h.line!].reverse() })}>Reverse</button><button className="primary" onClick={() => setSel(null)}>Done</button></div>
      </div> : <div className="panel">
        <p><b>{need.length ? `Draw the ${need.join(' and ')}` : 'This hole is ready'}</b><small>{lineLooksOff(h) ? `The line measures ${Math.round(lengthYd(h.line!))} yards, but the card says ${h.yardageYd}. Check both.` : need.length ? 'Then add anything else that changes a shot.' : 'Tap any shape to change it.'}</small></p>
        <div className="tools">
          <button className={h.line ? '' : 'primary'} onClick={() => { setSel(null); setTool('line') }}>Playing line</button>
          {FEATURE_KINDS.map((k) => <button key={k} onClick={() => { setSel(null); setTool(k) }}><i className={`swatch ${k}`} aria-hidden />{k === 'ob' ? 'OB' : KIND_LABEL[k]}</button>)}
        </div>
      </div>}
      {sheet === 'hole' && <HoleSheet h={h} onClose={() => setSheet(null)} onSave={(p) => { setSheet(null); void setHole(p) }} />}
      {sheet === 'course' && <CourseSheet c={c} msg={msg} onClose={() => { setSheet(null); setMsg('') }} onSave={(p) => { setSheet(null); void save((c) => ({ ...c, ...p })) }}
        onOsm={async () => { setMsg('Asking OpenStreetMap…'); try { setOsm(readOsm(await fetchOsm(c.center), c.center)); setMsg(''); setSheet('osm') } catch (e) { setMsg((e as Error).message) } }} />}
      {sheet === 'osm' && osm && <Sheet title="What’s mapped" onClose={() => setSheet(null)}>
        <OsmReport r={osm} />
        <p className="hint">Importing replaces earlier OpenStreetMap shapes. Everything you drew stays.</p>
        <button className="primary" disabled={!osm.features.length} onClick={() => { setSheet(null); void save((c) => mergeOsm(c, osm, new Date().toISOString())) }}>Import</button>
      </Sheet>}
    </main>
  )
}

/** A tap within about 15 yards of the line counts */
const nearLine = (p: LatLng, line: LatLng[]) => line.slice(1).some((b, i) => { const a = line[i]!, d = distanceYd(a, b); return distanceYd(a, p) + distanceYd(p, b) - d < Math.min(4, d) })

function Picked({ f, holes, onChange, onDelete, onDone }: { f: Feature; holes: CourseHole[]; onChange: (p: Partial<Feature>) => void; onDelete: () => void; onDone: () => void }) {
  return (
    <div className="panel">
      <div className="two">
        <label>Type<select value={f.kind} onChange={(e) => onChange({ kind: e.target.value as FeatureKind })}>{FEATURE_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select></label>
        <label>Belongs to<select value={f.hole ?? ''} onChange={(e) => onChange({ hole: e.target.value ? Number(e.target.value) : null })}><option value="">Whole course</option>{holes.map((h) => <option key={h.number} value={h.number}>Hole {h.number}</option>)}</select></label>
      </div>
      <div className="row"><button className="danger" onClick={onDelete}>Delete</button><button className="primary" onClick={onDone}>Done</button></div>
    </div>
  )
}

function HoleSheet({ h, onSave, onClose }: { h: CourseHole; onSave: (p: Partial<CourseHole>) => void; onClose: () => void }) {
  const [par, setPar] = useState(h.par)
  const [yd, setYd] = useState(h.yardageYd?.toString() ?? '')
  const n = Number(yd), ok = !yd || (Number.isInteger(n) && n >= 50 && n <= 700)
  return (
    <Sheet title={`Hole ${h.number}`} onClose={onClose}>
      <Seg label="Par" value={par} options={PARS} onChange={setPar} />
      <label>Yardage on the card<input inputMode="numeric" value={yd} onChange={(e) => setYd(e.target.value)} aria-invalid={!ok} /></label>
      <p className="hint">{h.line ? `Leave it blank to use the map: ${Math.round(lengthYd(h.line))} yards along the playing line.` : 'Leave it blank to measure it once the playing line is drawn.'}</p>
      <button className="primary" disabled={!ok} onClick={() => onSave({ par, yardageYd: yd ? n : null })}>Save hole</button>
    </Sheet>
  )
}

function CourseSheet({ c, msg, onSave, onClose, onOsm }: { c: Course; msg: string; onSave: (p: Partial<Course>) => void; onClose: () => void; onOsm: () => void }) {
  const [name, setName] = useState(c.name)
  const [tees, setTees] = useState(c.tees)
  return (
    <Sheet title="Course" onClose={onClose}>
      <label>Name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label>Tees the yardages are for<input value={tees} onChange={(e) => setTees(e.target.value)} /></label>
      <button className="primary" disabled={!name.trim()} onClick={() => onSave({ name: name.trim(), tees: tees.trim() })}>Save</button>
      <button onClick={onOsm}>{c.osmImportedAt ? 'Import from OpenStreetMap again' : 'Import from OpenStreetMap'}</button>
      {msg && <p className="note" role="status">{msg}</p>}
      <button onClick={() => void saveFile(`${c.name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}-course.json`, courseFile(c), 'application/json')}>Save as a file</button>
      <button className="danger" onClick={async () => { if (confirm(`Delete the map of ${c.name}? Rounds played there are kept.`)) { location.hash = '#/courses'; await deleteCourse(c.id) } }}>Delete this map</button>
    </Sheet>
  )
}
