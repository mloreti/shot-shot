import { Suspense, lazy, useMemo, useState } from 'react'
import * as act from '../actions'
import { suggestClub } from '../domain/clubs'
import { bearing, distanceYd, greenCenter, missFrom, spotAt, startOf, toHole } from '../domain/geo'
import { photoFor } from '../domain/imagery'
import { categorize } from '../domain/sg'
import { LIE_LABEL, type Course, type CourseHole, type HoleData, type LatLng, type Lie, type Shot } from '../domain/types'
import { ClubGrid, END_LIES, Sheet, Swatch } from './bits'
import type { MapView, Pin } from './CourseMap'
import { Icon } from './Icon'
import { missText } from './Miss'
import { useData } from './data'

const CourseMap = lazy(() => import('./CourseMap'))
// Remembered while the app is open, so it is not asked for on every hole
let photoWanted = false

/** Logs one shot by tapping where it was aimed and where it finished. */
export function MapShot({ course, mapHole, data, shot, onShots, onPickup }: { course: Course; mapHole: CourseHole; data: HoleData; shot: Shot; onShots: () => void; onPickup: () => void }) {
  const { clubs, rounds, settings } = useData()
  const { hole, shots } = data
  const line = mapHole.line!
  const flag = hole.pin ?? greenCenter(course, mapHole)!
  const start = startOf(hole, shots, shot.order) ?? (shot.order === 1 ? line[0]! : null)
  const putting = shot.startLie === 'green'

  const suggested = useMemo(() => suggestClub(shot, hole.par, clubs, rounds), [shot.id, shot.startDistance, shot.startLie, hole.par, clubs])
  const [picked, setPicked] = useState<string | null | undefined>(undefined)
  const club = picked === undefined ? shot.club ?? suggested : picked
  const [target, setTarget] = useState<LatLng | null>(null)
  const [noTarget, setNoTarget] = useState(putting)
  const [finish, setFinish] = useState<LatLng | null>(null)
  /** Where a ball that cost a penalty went. The miss is measured to here, not to the drop. */
  const [lost, setLost] = useState<LatLng | null>(null)
  const [penalty, setPenalty] = useState(0)
  const [override, setOverride] = useState<Lie | null>(null)
  const [shortSided, setShortSided] = useState(false)
  const [pinning, setPinning] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [photoOn, setPhoto] = useState(photoWanted)
  const layer = photoFor(course.center)

  const spot = finish && spotAt(course, finish)
  const lie = override ?? spot?.lie ?? 'rough'
  const left = finish ? toHole(finish, flag, lie) : 0
  const ended = lost ?? finish
  // A penalty without a tap for the lost ball leaves the miss unknown, because the drop is not where it went
  const miss = start && target && ended && (lost || !penalty) ? missFrom(start, target, ended) : null
  const cat = categorize(shot, hole.par, settings.shortGameCutoffYd)
  const canShort = cat === 'approach' && !!finish && lie !== 'green'
  const patch: act.ShotPatch = { club, penaltyStrokes: penalty, shortSided: canShort && shortSided, target, finish, missRightYd: miss?.missRightYd ?? null, missLongYd: miss?.missLongYd ?? null }
  const tee = shot.order === 1 && start ? start : undefined

  const step = pinning ? 'pin' : !start ? 'start' : !target && !noTarget ? 'target' : !finish ? 'finish' : spot?.hazard && !penalty ? 'hazard' : 'confirm'
  const tap = (p: LatLng) => {
    if (step === 'pin') { setPinning(false); void act.placePin(hole, p) }
    else if (step === 'start') void act.placeStart(hole, shot, p)
    else if (step === 'target') setTarget(p)
    else { setFinish(p); setOverride(null) }
  }
  const replay = () => void act.nextShot(hole, shot, { ...patch, penaltyStrokes: 1, shortSided: false, finish: start }, shot.startLie, shot.startDistance, undefined, tee)

  const pins = useMemo((): Pin[] => {
    const out: Pin[] = [{ id: 'flag', at: flag, kind: 'pin', label: 'Flag' }]
    for (const s of shots) if (s.order < shot.order) { const at = startOf(hole, shots, s.order); if (at) out.push({ id: `past${s.order}`, at, kind: 'past' }) }
    if (start) out.push({ id: 'start', at: start, kind: 'start', label: 'Played from', onMove: (p) => void act.placeStart(hole, shot, p) })
    if (target) out.push({ id: 'target', at: target, kind: 'target', label: 'Target', onMove: setTarget })
    if (lost) out.push({ id: 'lost', at: lost, kind: 'past', label: 'Lost ball' })
    if (finish) out.push({ id: 'finish', at: finish, kind: 'finish', label: 'Finish', onMove: (p) => { setFinish(p); setOverride(null) } })
    return out
  }, [shots, hole, shot, target, finish, lost, flag.lat, flag.lng, start?.lat, start?.lng])
  const lines = useMemo(() => {
    const out: { points: LatLng[]; kind: 'hole' | 'aim' | 'shot' }[] = []
    for (const s of shots) { const a = startOf(hole, shots, s.order); if (a && s.finish && s.order < shot.order) out.push({ points: [a, s.finish], kind: 'shot' }) }
    if (start && target) out.push({ points: [start, target], kind: 'aim' })
    if (start && (lost ?? finish)) out.push({ points: [start, (lost ?? finish)!], kind: 'shot' })
    return out
  }, [shots, hole, target, finish, lost, start?.lat, start?.lng])

  // The tee shot shows the whole hole. Later shots zoom in on what is left, with the green at the top.
  const green = course.features.find((f) => f.kind === 'green' && f.hole === mapHole.number)?.ring ?? []
  const near = start && shot.order > 1
  const view: MapView = near
    ? { key: `${shot.id}-near`, points: [start, flag, ...green], bearing: distanceYd(start, flag) > 5 ? bearing(start, flag) : bearing(line[0]!, line[line.length - 1]!) }
    : { key: `${shot.id}-hole`, points: [...line, flag, ...green, ...(start ? [start] : [])], bearing: bearing(line[0]!, line[line.length - 1]!) }

  const ask = { pin: 'Tap where the flag was', start: 'Tap where you played this shot from', target: 'Tap where you aimed', finish: penalty ? 'Tap where you played next from' : 'Tap where it finished', hazard: spot?.hazard === 'ob' ? 'That’s out of bounds' : 'That’s in the water', confirm: '' }[step]
  return (
    <>
      <div className="lie-panel">
        <button className="at" onClick={onShots}><small>Shot {shot.order}</small><b>{shot.startDistance}<i>{shot.startUnit}</i></b><span><Swatch lie={shot.startLie} />{LIE_LABEL[shot.startLie]}<u>Edit shots ({shots.length})</u></span></button>
        <button className="club-pick" onClick={() => setChoosing(true)}><small>Club</small><span>{club ?? 'Choose'}<Icon name="down" size={18} /></span></button>
      </div>
      <div className="map-box">
        <Suspense fallback={<p className="map-msg">Loading the map…</p>}>
          <CourseMap features={course.features} lines={lines} pins={pins} photo={photoOn ? layer : null} view={view} padding={{ top: 46, bottom: 40 }} onTap={tap} />
        </Suspense>
        {layer && <button className="map-btn" aria-pressed={photoOn} aria-label={layer.label} onClick={() => { photoWanted = !photoOn; setPhoto(!photoOn) }}><Icon name="photo" size={20} />Photo</button>}
      </div>
      <div className="panel">
        {step === 'confirm' ? <>
          <div className="dist"><b data-testid="left">{left} {lie === 'green' ? 'ft' : 'yd'} left</b><small>{miss ? missText({ missRightYd: miss.missRightYd, missLongYd: miss.missLongYd }) : 'Tap again to move it'}</small></div>
          <div className="lies">{END_LIES.map((l) => <button key={l} aria-pressed={l === lie} onClick={() => setOverride(l)}><Swatch lie={l} />{LIE_LABEL[l]}</button>)}</div>
        </> : <div className="ask"><p>{ask}</p>
          {step === 'target' && <span className="row">{(cat !== 'ott') && <button className="plain" onClick={() => setTarget(flag)}>At the flag</button>}<button className="plain" onClick={() => setNoTarget(true)}>Skip</button></span>}
          {step === 'finish' && target && !penalty && <button className="plain" onClick={() => setTarget(null)}>Change target</button>}
          {step === 'pin' && <button className="plain" onClick={() => setPinning(false)}>Cancel</button>}
        </div>}
        {step !== 'hazard' && <div className="chips">
          <button aria-pressed={penalty > 0} onClick={() => setPenalty((penalty + 1) % 3)}>{penalty ? `Penalty +${penalty}` : 'Penalty'}</button>
          {step === 'confirm' && canShort ? <button aria-pressed={shortSided} onClick={() => setShortSided(!shortSided)}>Short-sided</button> : <button onClick={replay}>OB, replay</button>}
          <button aria-pressed={pinning} onClick={() => setPinning(!pinning)}>Move flag</button>
          <button onClick={onPickup}>Picked up</button>
        </div>}
        {step === 'hazard' ? <div className="finish">
          <button className="tint" onClick={() => { setLost(finish); setPenalty(1); setFinish(null) }}>Drop, +1</button>
          {spot!.hazard === 'ob' ? <button className="primary" onClick={replay}>Replay, +1</button>
            : <button className="primary" onClick={() => setFinish(null)}>Wrong spot</button>}
        </div> : <div className="finish">
          <button className="tint" onClick={() => void act.holeOut(hole, shot, { ...patch, finish: null, missRightYd: null, missLongYd: null, shortSided: false }, undefined, tee)}>In the hole</button>
          <button className="primary" disabled={step !== 'confirm'} onClick={() => void act.nextShot(hole, shot, patch, lie, left, undefined, tee)}>Next shot</button>
        </div>}
      </div>
      {choosing && <Sheet title="Club" onClose={() => setChoosing(false)}><ClubGrid clubs={clubs} value={club} onPick={(c) => { setPicked(c); setChoosing(false) }} /></Sheet>}
    </>
  )
}
