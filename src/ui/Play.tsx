import { useEffect, useMemo, useState } from 'react'
import * as act from '../actions'
import { db } from '../db'
import { useLiveQuery } from 'dexie-react-hooks'
import { suggestClub } from '../domain/clubs'
import { categorize, holeScore, roundTotals } from '../domain/sg'
import { LIES, LIE_LABEL, unitFor, type Club, type HoleData, type Lie, type RoundData, type Shot } from '../domain/types'
import { Seg, Sheet, from, toPar } from './bits'
import { useData } from './data'
import { MissPicker, missText, type MissValue } from './Miss'

const PAR: [number, string][] = [[3, 'Par 3'], [4, 'Par 4'], [5, 'Par 5'], [6, 'Par 6']]
const END_LIES: Lie[] = ['fairway', 'rough', 'sand', 'recovery', 'green']
const inRange = (n: number, lie: Lie) => Number.isInteger(n) && n >= 1 && n <= (lie === 'green' ? 200 : 700)

function Keypad({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="keypad">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => <button key={k} onClick={() => onChange((value + k).slice(0, 3))}>{k}</button>)}
      <button onClick={() => onChange('')} aria-label="Clear number">C</button>
      <button onClick={() => onChange(value ? (value + '0').slice(0, 3) : '')}>0</button>
      <button onClick={() => onChange(value.slice(0, -1))} aria-label="Delete last digit">⌫</button>
    </div>
  )
}

function ClubGrid({ clubs, value, onPick }: { clubs: Club[]; value: string | null; onPick: (c: string | null) => void }) {
  return (
    <div className="grid4">
      {clubs.map((c) => <button key={c.id} aria-pressed={c.name === value} onClick={() => onPick(c.name)}>{c.name}</button>)}
      <button aria-pressed={value === null} onClick={() => onPick(null)}>Skip</button>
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
      <div className="readout"><span>Yardage</span><b data-testid="yardage">{yd || '–'}</b><span>yd</span></div>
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
        <Seg label="Lie" value={lie} options={LIES.map((l) => [l, LIE_LABEL[l]])} onChange={setLie} />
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
      {s.startLie !== 'green' && <MissPicker value={s} onChange={(m) => set({ ...s, ...m })} />}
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
  <ol className="shots">
    {shots.map((s) => (
      <li key={s.id}><button onClick={() => onPick(s)}>
        <b>{s.order}</b><span>{from(s)}<small>{[s.club, s.penaltyStrokes ? `+${s.penaltyStrokes} penalty` : '', s.gimme ? 'gimme' : '', s.shortSided ? 'short-sided' : '', missText(s)].filter(Boolean).join(' · ')}</small></span><em>Edit</em>
      </button></li>
    ))}
  </ol>
)

function CurrentShot({ data, shot }: { data: HoleData; shot: Shot }) {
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
      <div className="where"><small>Shot {shot.order}</small><b>{from(shot)}</b></div>
      <div className="row three">
        <button onClick={() => setOpen('club')}><small>Club</small>{club ?? 'Choose'}</button>
        <button onClick={() => setPenalty((penalty + 1) % 3)} aria-pressed={penalty > 0}><small>Penalty</small>{penalty ? `+${penalty}` : 'None'}</button>
        {putting
          ? <button onClick={() => act.holeOut(hole, shot, { ...patch, penaltyStrokes: penalty, gimme: true })}><small>Conceded</small>Gimme</button>
          : <button onClick={() => setOpen('miss')} aria-pressed={!!missText(miss)}><small>Miss</small>{missText(miss) || 'Optional'}</button>}
      </div>
      <p className="lbl">{penalty ? 'Where did you play the next shot from?' : 'Where did it finish?'}</p>
      <div className="lies">{END_LIES.map((l) => <button key={l} aria-pressed={l === lie} onClick={() => { setLie(l); if (unitFor(l) !== unitFor(lie)) setDist('') }}>{LIE_LABEL[l]}</button>)}</div>
      <div className="readout"><span>To the hole</span><b data-testid="distance">{dist || '–'}</b><span>{unitFor(lie) === 'ft' ? 'feet' : 'yards'}</span></div>
      <Keypad value={dist} onChange={setDist} />
      <div className="row extras">
        {canShort && <button aria-pressed={shortSided} onClick={() => setShortSided(!shortSided)}>Short-sided</button>}
        {!putting && <button onClick={() => act.nextShot(hole, shot, { ...patch, penaltyStrokes: 1, shortSided: false }, shot.startLie, shot.startDistance)}>OB, replay (+1)</button>}
      </div>
      <div className="row finish">
        <button className="holed" onClick={() => act.holeOut(hole, shot, { ...patch, shortSided: false })}>In the hole</button>
        <button className="primary" disabled={!inRange(n, lie)} onClick={() => act.nextShot(hole, shot, patch, lie, n)}>Next shot</button>
      </div>
      {open === 'club' && <Sheet title="Club" onClose={() => setOpen(null)}><ClubGrid clubs={clubs} value={club} onPick={(c) => { setPicked(c); setOpen(null) }} /></Sheet>}
      {open === 'miss' && <Sheet title="Miss from target" onClose={() => setOpen(null)}><MissPicker value={miss} onChange={setMiss} /><button className="primary" onClick={() => setOpen(null)}>Done</button></Sheet>}
    </div>
  )
}

export function Play({ data }: { data: RoundData }) {
  const { round, holes } = data
  const h = holes.find((x) => x.hole.number === round.currentHole) ?? holes[0]!
  const { hole, shots } = h
  const [edit, setEdit] = useState<string | null>(null)
  const [sheet, setSheet] = useState<'hole' | 'shots' | 'pickup' | 'card' | null>(null)
  const [pick, setPick] = useState(0)
  const canUndo = useLiveQuery(() => db.undo.where({ roundId: round.id }).count(), [round.id])
  useEffect(() => { if (hole.status === 'open' && !shots.length && hole.yardageYd !== null) void act.ensureTeeShot(hole) }, [hole.id, hole.status, shots.length, hole.yardageYd])
  useEffect(() => { window.scrollTo(0, 0) }, [hole.id])
  const t = roundTotals(data)
  const current = shots[shots.length - 1]
  const editing = shots.find((s) => s.id === edit)
  const go = (d: number) => holes.find((x) => x.hole.number === hole.number + d)?.hole.number
  const left = holes.filter((x) => x.hole.status === 'open').length
  const score = holeScore(h)
  const finish = async () => {
    if (left && !confirm(`${left} hole${left === 1 ? ' is' : 's are'} not finished. Finish the round anyway?`)) return
    await act.finishRound(round.id)
    location.hash = `#/round/${round.id}`
  }
  return (
    <main className="play">
      <header className="bar">
        <a href={round.status === 'finished' ? `#/round/${round.id}` : '#/'} aria-label="Leave entry">‹ {round.status === 'finished' ? 'Round' : 'Home'}</a>
        <button className="plain" onClick={() => setSheet('card')}>{t.played ? `${t.score} (${toPar(t.toPar)}) thru ${t.played}` : 'Scorecard'}</button>
        <button className="plain" disabled={!canUndo} onClick={() => act.undo(round.id)}>Undo</button>
      </header>
      <div className="holebar">
        <button aria-label="Previous hole" disabled={!go(-1)} onClick={() => act.goToHole(round.id, go(-1)!)}>‹</button>
        <button className="holename" onClick={() => setSheet('hole')}><b>Hole {hole.number}</b><small>{hole.yardageYd ? `Par ${hole.par} · ${hole.yardageYd} yd` : 'Set par and yardage'}</small></button>
        <button aria-label="Next hole" disabled={!go(1)} onClick={() => act.goToHole(round.id, go(1)!)}>›</button>
      </div>
      {!shots.length && hole.status === 'open' && <HoleSetup key={hole.id} data={h} />}
      {hole.status === 'open' && current && <>
        <CurrentShot key={`${current.id}-${current.startLie}-${current.startDistance}`} data={h} shot={current} />
        <div className="row foot">
          <button className="plain" onClick={() => setSheet('shots')}>Edit shots ({shots.length})</button>
          <button className="plain" onClick={() => { setPick(hole.par + 2); setSheet('pickup') }}>Picked up</button>
        </div>
      </>}
      {hole.status !== 'open' && <div className="stack">
        <p className="result"><b>{score}</b> {score !== null && `(${toPar(score - hole.par)})`}{hole.status === 'pickup' && <small>Picked up: left out of strokes gained</small>}</p>
        <ShotList shots={shots} onPick={(s) => setEdit(s.id)} />
        {hole.status === 'pickup' && <button onClick={() => act.reopenHole(hole)}>Finish this hole instead</button>}
        {left ? <button className="primary" onClick={() => act.goToHole(round.id, (holes.find((x) => x.hole.status === 'open' && x.hole.number > hole.number) ?? holes.find((x) => x.hole.status === 'open'))!.hole.number)}>Next unfinished hole</button> : null}
      </div>}
      {round.status === 'active' && t.played > 0 && (hole.status !== 'open' || !left) && <button className={left ? '' : 'primary'} onClick={finish}>Finish round</button>}
      {round.status === 'finished' && <a className="btn" href={`#/round/${round.id}`}>Done editing</a>}
      {sheet === 'hole' && <Sheet title={`Hole ${hole.number}`} onClose={() => setSheet(null)}><HoleSetup data={h} onDone={() => setSheet(null)} /></Sheet>}
      {sheet === 'shots' && <Sheet title="Shots on this hole" onClose={() => setSheet(null)}><ShotList shots={shots} onPick={(s) => { setSheet(null); setEdit(s.id) }} /></Sheet>}
      {sheet === 'pickup' && <Sheet title="Picked up" onClose={() => setSheet(null)}>
        <p>Score to write down for this hole:</p>
        <div className="stepper"><button aria-label="One less" onClick={() => setPick(Math.max(1, pick - 1))}>−</button><b>{pick}</b><button aria-label="One more" onClick={() => setPick(pick + 1)}>+</button></div>
        <p className="hint">The score counts, but the hole is left out of strokes gained.</p>
        <button className="primary" onClick={async () => { await act.pickUp(hole, pick); setSheet(null) }}>Save score</button>
      </Sheet>}
      {sheet === 'card' && <Sheet title="Scorecard" onClose={() => setSheet(null)}>
        <div className="card-grid">{holes.map((x) => <button key={x.hole.id} aria-current={x.hole.id === hole.id} onClick={async () => { await act.goToHole(round.id, x.hole.number); setSheet(null) }}><small>{x.hole.number}</small><b>{holeScore(x) ?? '·'}</b><small>par {x.hole.par}</small></button>)}</div>
        {round.status === 'active' && t.played > 0 && <button onClick={finish}>Finish round</button>}
      </Sheet>}
      {editing && <ShotEditor key={editing.id} data={h} shot={editing} onClose={() => setEdit(null)} />}
    </main>
  )
}
