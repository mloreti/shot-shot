import { useEffect, useMemo, useState } from 'react'
import * as act from '../actions'
import { db } from '../db'
import { useLiveQuery } from 'dexie-react-hooks'
import { suggestClub } from '../domain/clubs'
import { categorize, holeScore, roundTotals } from '../domain/sg'
import { LIES, LIE_LABEL, unitFor, type HoleData, type Lie, type RoundData, type Shot } from '../domain/types'
import { ClubGrid, END_LIES, Seg, Sheet, Swatch, confirmDelete, from, toPar } from './bits'
import { courseHole } from '../domain/geo'
import { Icon } from './Icon'
import { MapShot } from './MapShot'
import { Scorecard } from './Scorecard'
import { useData } from './data'
import { MissPicker, missText, type MissValue } from './Miss'

const PAR: [number, string][] = [[3, 'Par 3'], [4, 'Par 4'], [5, 'Par 5'], [6, 'Par 6']]
const inRange = (n: number, lie: Lie) => Number.isInteger(n) && n >= 1 && n <= (lie === 'green' ? 200 : 700)

function Keypad({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="keypad">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => <button key={k} onClick={() => onChange((value + k).slice(0, 3))}>{k}</button>)}
      <button onClick={() => onChange('')} aria-label="Clear number" className="word">Clear</button>
      <button onClick={() => onChange(value ? (value + '0').slice(0, 3) : '')}>0</button>
      <button onClick={() => onChange(value.slice(0, -1))} aria-label="Delete last digit"><Icon name="delete" size={26} /></button>
    </div>
  )
}

function HoleSetup({ data, onDone }: { data: HoleData; onDone?: () => void }) {
  const [par, setPar] = useState(data.hole.par)
  const [yd, setYd] = useState(data.hole.yardageYd?.toString() ?? '')
  const n = Number(yd)
  return (
    <div className="stack">
      <Seg label="Par" value={par} options={PAR} onChange={setPar} />
      <div className="readout"><span>Yardage</span><b data-testid="yardage" className={yd ? '' : 'blank'}>{yd || '0'}</b><span>yards</span></div>
      <Keypad value={yd} onChange={setYd} />
      <button className="primary" disabled={!inRange(n, 'tee')} onClick={async () => { await act.setHole(data.hole, par, n); onDone?.() }}>
        {data.shots.length ? 'Save hole' : `Start hole ${data.hole.number}`}
      </button>
    </div>
  )
}

function ShotEditor({ data, shot, onClose }: { data: HoleData; shot: Shot; onClose: () => void }) {
  const { clubs, settings } = useData()
  const [s, set] = useState(shot)
  const [dist, setDist] = useState(String(shot.startDistance))
  const [adding, setAdding] = useState(false)
  const [lie, setLie] = useState<Lie>('fairway')
  const [addDist, setAddDist] = useState('')
  const n = Number(dist)
  const isLast = shot.order === data.shots.length
  const next = data.shots.find((x) => x.order === shot.order + 1)
  const cat = categorize({ ...s, startDistance: n }, data.hole.par, settings.shortGameCutoffYd)
  const canShort = cat === 'approach' && !!next && next.startLie !== 'green'
  if (adding) {
    return (
      <Sheet title={`Add a shot after shot ${shot.order}`} onClose={onClose}>
        <p>Where was the forgotten shot played from?</p>
        <Seg label="Played from" value={lie} options={LIES.map((l) => [l, LIE_LABEL[l]])} onChange={setLie} />
        <label>Distance to the hole ({unitFor(lie) === 'ft' ? 'feet' : 'yards'})<input inputMode="numeric" value={addDist} onChange={(e) => setAddDist(e.target.value)} /></label>
        <button className="primary" disabled={!inRange(Number(addDist), lie)} onClick={async () => { await act.insertAfter(data.hole, shot, lie, Number(addDist)); onClose() }}>Add shot</button>
      </Sheet>
    )
  }
  return (
    <Sheet title={`Shot ${shot.order}`} onClose={onClose}>
      <Seg label="Played from" value={s.startLie} options={LIES.map((l) => [l, LIE_LABEL[l]])} onChange={(startLie) => set({ ...s, startLie })} />
      <label>Distance to the hole ({unitFor(s.startLie) === 'ft' ? 'feet' : 'yards'})<input inputMode="numeric" value={dist} onChange={(e) => setDist(e.target.value)} /></label>
      {shot.order > 1 && <p className="hint">This is also where shot {shot.order - 1} finished.</p>}
      <label>Club<select value={s.club ?? ''} onChange={(e) => set({ ...s, club: e.target.value || null })}>
        <option value="">Not recorded</option>
        {s.club && !clubs.some((c) => c.name === s.club) && <option>{s.club}</option>}
        {clubs.map((c) => <option key={c.id}>{c.name}</option>)}
      </select></label>
      <div><p className="lbl">Penalty strokes</p><Seg label="Penalty strokes" value={s.penaltyStrokes} options={[[0, 'None'], [1, '1'], [2, '2']]} onChange={(penaltyStrokes) => set({ ...s, penaltyStrokes })} /></div>
      {s.startLie !== 'green' && <div><p className="lbl">Miss from target</p><MissPicker value={s} onChange={(m) => set({ ...s, ...m })} /></div>}
      {canShort && <label className="check"><input type="checkbox" checked={s.shortSided} onChange={(e) => set({ ...s, shortSided: e.target.checked })} />Short-sided</label>}
      {isLast && s.startLie === 'green' && data.hole.status === 'holed' && <label className="check"><input type="checkbox" checked={s.gimme} onChange={(e) => set({ ...s, gimme: e.target.checked })} />Gimme</label>}
      <button className="primary" disabled={!inRange(n, s.startLie)} onClick={async () => {
        const green = s.startLie === 'green'
        await act.editShot(data.hole, shot, {
          startLie: s.startLie, startDistance: n, club: s.club, penaltyStrokes: s.penaltyStrokes, shortSided: s.shortSided && canShort,
          gimme: s.gimme && green && isLast, missRightYd: green ? null : s.missRightYd, missLongYd: green ? null : s.missLongYd,
        })
        onClose()
      }}>Save shot</button>
      <div className="row">
        <button onClick={() => setAdding(true)}>Add shot after</button>
        {shot.order > 1 && <button className="danger" onClick={async () => { await act.deleteShot(data.hole, shot); onClose() }}>Delete shot</button>}
      </div>
    </Sheet>
  )
}

const ShotList = ({ shots, onPick }: { shots: Shot[]; onPick: (s: Shot) => void }) => (
  <ol className="shots card">
    {shots.map((s) => (
      <li key={s.id}><button onClick={() => onPick(s)}>
        <b>{s.order}</b><span>{from(s)}<small>{[s.club, s.penaltyStrokes ? `+${s.penaltyStrokes} penalty` : '', s.gimme ? 'gimme' : '', s.shortSided ? 'short-sided' : '', missText(s)].filter(Boolean).join(' · ')}</small></span><em>Edit</em>
      </button></li>
    ))}
  </ol>
)

function CurrentShot({ data, shot, onShots, onPickup }: { data: HoleData; shot: Shot; onShots: () => void; onPickup: () => void }) {
  const { clubs, rounds, settings } = useData()
  const { hole } = data
  const suggested = useMemo(() => suggestClub(shot, hole.par, clubs, rounds), [shot.id, shot.startDistance, shot.startLie, hole.par, clubs])
  const [picked, setPicked] = useState<string | null | undefined>(undefined)
  const club = picked === undefined ? shot.club ?? suggested : picked
  const [penalty, setPenalty] = useState(0)
  const [miss, setMiss] = useState<MissValue>({ missRightYd: null, missLongYd: null })
  const [shortSided, setShortSided] = useState(false)
  const [lie, setLie] = useState<Lie>(shot.startLie === 'tee' && hole.par >= 4 ? 'fairway' : 'green')
  const [dist, setDist] = useState('')
  const [open, setOpen] = useState<'club' | 'miss' | null>(null)
  const putting = shot.startLie === 'green'
  const n = Number(dist)
  const cat = categorize(shot, hole.par, settings.shortGameCutoffYd)
  const canShort = cat === 'approach' && lie !== 'green'
  const patch: act.ShotPatch = { club, penaltyStrokes: penalty, shortSided: canShort && shortSided, ...miss }
  return (
    <div className="current">
      <div className="lie-panel">
        <button className="at" onClick={onShots}><small>Shot {shot.order}</small><b>{shot.startDistance}<i>{shot.startUnit === 'ft' ? 'ft' : 'yd'}</i></b><span><Swatch lie={shot.startLie} />{LIE_LABEL[shot.startLie]}<u>Edit shots ({data.shots.length})</u></span></button>
        <button className="club-pick" onClick={() => setOpen('club')}><small>Club</small><span>{club ?? 'Choose'}<Icon name="down" size={18} /></span></button>
      </div>
      <div className="chips">
        <button onClick={() => setPenalty((penalty + 1) % 3)} aria-pressed={penalty > 0}>{penalty ? `Penalty +${penalty}` : 'Penalty'}</button>
        {!putting && <button onClick={() => setOpen('miss')} aria-pressed={!!missText(miss)}>{missText(miss) || 'Miss'}</button>}
        {!putting && <button onClick={() => act.nextShot(hole, shot, { ...patch, penaltyStrokes: 1, shortSided: false }, shot.startLie, shot.startDistance)}>OB, replay</button>}
        {canShort && <button aria-pressed={shortSided} onClick={() => setShortSided(!shortSided)}>Short-sided</button>}
        {putting && <button onClick={() => act.holeOut(hole, shot, { ...patch, penaltyStrokes: penalty, gimme: true })}>Gimme</button>}
      </div>
      <div className="ask"><p>{penalty ? 'Next shot played from?' : 'Where did it finish?'}</p><button className="plain" onClick={onPickup}>Picked up</button></div>
      <div className="lies">{END_LIES.map((l) => <button key={l} aria-pressed={l === lie} onClick={() => { setLie(l); if (unitFor(l) !== unitFor(lie)) setDist('') }}><Swatch lie={l} />{LIE_LABEL[l]}</button>)}</div>
      <div className="readout"><span>To the hole</span><b data-testid="distance" className={dist ? '' : 'blank'}>{dist || '0'}</b><span>{unitFor(lie) === 'ft' ? 'feet' : 'yards'}</span></div>
      <Keypad value={dist} onChange={setDist} />
      <div className="finish">
        <button className={putting && !dist ? 'primary' : 'tint'} onClick={() => act.holeOut(hole, shot, { ...patch, shortSided: false })}>In the hole</button>
        <button className={putting && !dist ? 'tint' : 'primary'} disabled={!inRange(n, lie)} onClick={() => act.nextShot(hole, shot, patch, lie, n)}>Next shot</button>
      </div>
      {open === 'club' && <Sheet title="Club" onClose={() => setOpen(null)}><ClubGrid clubs={clubs} value={club} onPick={(c) => { setPicked(c); setOpen(null) }} /></Sheet>}
      {open === 'miss' && <Sheet title="Miss from target" onClose={() => setOpen(null)}><MissPicker value={miss} onChange={setMiss} /><button className="primary" onClick={() => setOpen(null)}>Done</button></Sheet>}
    </div>
  )
}

export function Play({ data }: { data: RoundData }) {
  const { round, holes } = data
  const { courses } = useData()
  const course = courses.find((c) => c.id === round.courseId)
  const h = holes.find((x) => x.hole.number === round.currentHole) ?? holes[0]!
  const { hole, shots } = h
  const [edit, setEdit] = useState<string | null>(null)
  const [sheet, setSheet] = useState<'hole' | 'shots' | 'pickup' | 'card' | null>(null)
  const [pick, setPick] = useState(0)
  const canUndo = useLiveQuery(() => db.undo.where({ roundId: round.id }).count(), [round.id])
  useEffect(() => { if (hole.status === 'open' && !shots.length && hole.yardageYd !== null) void act.ensureTeeShot(hole) }, [hole.id, hole.status, shots.length, hole.yardageYd])
  useEffect(() => { window.scrollTo(0, 0) }, [hole.id])
  const [keypad, setKeypad] = useState(false)
  /** Putts use the keypad unless the map is asked for: a tap is too coarse for feet */
  const [puttOnMap, setPuttOnMap] = useState<string | null>(null)
  const t = roundTotals(data)
  const current = shots[shots.length - 1]
  const editing = shots.find((s) => s.id === edit)
  const mapHole = course && courseHole(course, hole.number)
  const canMap = !!mapHole?.line && hole.status === 'open' && !!current
  const onMap = canMap && (current.startLie === 'green' ? puttOnMap === current.id : !keypad)
  const pickup = () => { setPick(hole.par + 2); setSheet('pickup') }
  const go = (d: number) => holes.find((x) => x.hole.number === hole.number + d)?.hole.number
  const left = holes.filter((x) => x.hole.status === 'open').length
  const score = holeScore(h)
  const finish = async () => {
    if (left && !confirm(`${left} hole${left === 1 ? ' is' : 's are'} not finished. Finish the round anyway?`)) return
    await act.finishRound(round.id)
    location.hash = `#/round/${round.id}`
  }
  return (
    <main className={onMap ? 'play mapper' : 'play'}>
      <header className="bar">
        <div className="left"><a className="round" href={round.status === 'finished' ? `#/round/${round.id}` : '#/'} aria-label="Leave entry"><Icon name="close" size={20} /></a>
          {canMap && <button className="round" aria-label={onMap ? 'Use the keypad' : 'Use the map'} onClick={() => { if (current.startLie === 'green') setPuttOnMap(onMap ? null : current.id); else setKeypad(onMap) }}><Icon name={onMap ? 'keypad' : 'map'} size={20} /></button>}</div>
        <button className="pill" onClick={() => setSheet('card')}>{t.played ? `${t.score} (${toPar(t.toPar)}) thru ${t.played}` : 'Scorecard'}<Icon name="down" size={16} /></button>
        <button className="undo" disabled={!canUndo} onClick={() => act.undo(round.id)}><Icon name="undo" size={20} />Undo</button>
      </header>
      <div className="ticks" aria-hidden>{holes.map((x) => <i key={x.hole.id} className={x.hole.id === hole.id ? 'here' : x.hole.status === 'open' ? '' : 'done'} />)}</div>
      <div className="holebar">
        <button aria-label="Previous hole" disabled={!go(-1)} onClick={() => act.goToHole(round.id, go(-1)!)}><Icon name="back" /></button>
        <button className="holename" onClick={() => setSheet('hole')}><b>Hole {hole.number}</b><small>{hole.yardageYd ? `Par ${hole.par} · ${hole.yardageYd} yd` : 'Set par and yardage'}</small></button>
        <button aria-label="Next hole" disabled={!go(1)} onClick={() => act.goToHole(round.id, go(1)!)}><Icon name="next" /></button>
      </div>
      {!shots.length && hole.status === 'open' && <HoleSetup key={hole.id} data={h} />}
      {onMap && <MapShot key={current.id} course={course!} mapHole={mapHole!} data={h} shot={current} onShots={() => setSheet('shots')} onPickup={pickup} />}
      {hole.status === 'open' && current && !onMap && <CurrentShot key={`${current.id}-${current.startLie}-${current.startDistance}`} data={h} shot={current} onShots={() => setSheet('shots')} onPickup={pickup} />}
      {hole.status !== 'open' && <div className="stack">
        <div className="lie-panel result"><div><small>{hole.status === 'pickup' ? 'Picked up' : 'Holed out'}</small><b>{score}</b><span>{score === null ? '' : score === hole.par ? 'Par' : `${toPar(score - hole.par)} to par`}</span></div></div>
        {hole.status === 'pickup' && <p className="hint">Left out of strokes gained.</p>}
        <ShotList shots={shots} onPick={(s) => setEdit(s.id)} />
        {hole.status === 'pickup' && <button onClick={() => act.reopenHole(hole)}>Finish this hole instead</button>}
        {left ? <button className="primary" onClick={() => act.goToHole(round.id, (holes.find((x) => x.hole.status === 'open' && x.hole.number > hole.number) ?? holes.find((x) => x.hole.status === 'open'))!.hole.number)}>Next unfinished hole</button> : null}
      </div>}
      {round.status === 'active' && t.played > 0 && (hole.status !== 'open' || !left) && <button className={left ? '' : 'primary'} onClick={finish}>Finish round</button>}
      {round.status === 'finished' && <a className="btn tint" href={`#/round/${round.id}`}>Done editing</a>}
      {sheet === 'hole' && <Sheet title={`Hole ${hole.number}`} onClose={() => setSheet(null)}><HoleSetup data={h} onDone={() => setSheet(null)} /></Sheet>}
      {sheet === 'shots' && <Sheet title="Shots on this hole" onClose={() => setSheet(null)}><ShotList shots={shots} onPick={(s) => { setSheet(null); setEdit(s.id) }} /></Sheet>}
      {sheet === 'pickup' && <Sheet title="Picked up" onClose={() => setSheet(null)}>
        <p>Score to write down for this hole:</p>
        <div className="stepper"><button aria-label="One less" onClick={() => setPick(Math.max(1, pick - 1))}>−</button><b>{pick}</b><button aria-label="One more" onClick={() => setPick(pick + 1)}>+</button></div>
        <p className="hint">The score counts, but the hole is left out of strokes gained.</p>
        <button className="primary" onClick={async () => { await act.pickUp(hole, pick); setSheet(null) }}>Save score</button>
      </Sheet>}
      {sheet === 'card' && <Sheet title="Scorecard" onClose={() => setSheet(null)}>
        <Scorecard holes={holes} current={hole.id} onPick={async (x) => { await act.goToHole(round.id, x.hole.number); setSheet(null) }} />
        {round.status === 'active' && t.played > 0 && <button onClick={finish}>Finish round</button>}
        <button className="danger" onClick={async () => { if (await confirmDelete(data)) location.hash = '#/' }}>Delete round</button>
      </Sheet>}
      {editing && <ShotEditor key={editing.id} data={h} shot={editing} onClose={() => setEdit(null)} />}
    </main>
  )
}
