import { useState } from 'react'
import * as act from '../actions'
import { db, deleteRounds, deleteSample } from '../db'
import { sampleRounds } from '../domain/sample'
import { holeCheck, holeScore, roundTotals, type ScoredShot } from '../domain/sg'
import { byNewest, computeStats, extremes, holedCount, scoreRound, sgByCategory, sum } from '../domain/stats'
import { CATEGORIES, CATEGORY_LABEL, type RoundData } from '../domain/types'
import { BackupReminder, Seg, Sheet, SgBar, from, localDate, showDate, signed, toPar } from './bits'
import { useData } from './data'
import { StatList } from './Stats'
import { missText } from './Miss'

async function addSample() {
  const s = sampleRounds()
  await db.transaction('rw', db.rounds, db.holes, db.shots, async () => {
    await db.rounds.bulkAdd(s.map((r) => r.round))
    await db.holes.bulkAdd(s.flatMap((r) => r.holes.map((h) => h.hole)))
    await db.shots.bulkAdd(s.flatMap((r) => r.holes.flatMap((h) => h.shots)))
  })
}

export function Home() {
  const { rounds, expected, settings, backupDue } = useData()
  const sorted = [...rounds].sort(byNewest)
  const active = sorted.filter((r) => r.round.status === 'active')
  const done = sorted.filter((r) => r.round.status === 'finished')
  const sample = rounds.some((r) => r.round.isSample)
  return (
    <main>
      <h1>Shot Shot</h1>
      {active.map((r) => <a key={r.round.id} className="btn resume" href={`#/play/${r.round.id}`}><b>Resume round</b><small>{r.round.course || 'Unnamed course'}, hole {r.round.currentHole}</small></a>)}
      <a className={`btn ${active.length ? '' : 'primary'}`} href="#/new">New round</a>
      {backupDue && <BackupReminder />}
      {settings.currentHandicap === null && <p className="note">Add your handicap and club carries in <a href="#/settings">Settings</a> to get club suggestions and a gap to your target.</p>}
      <h2>Finished rounds</h2>
      {!done.length && <p>None yet. Enter a round after you play and it will show up here.</p>}
      <ul className="list">{done.map((r) => {
        const t = roundTotals(r)
        const sg = sum(scoreRound(r, expected, settings.shortGameCutoffYd).map((s) => s.sg))
        return <li key={r.round.id}><a href={`#/round/${r.round.id}`}>
          <b className="score">{t.score}</b><span>{r.round.course || 'Unnamed course'}<small>{showDate(r.round.date)} · {toPar(t.toPar)}{t.played !== 18 && ` · ${t.played} holes`}</small></span><em>{signed(sg, 1)}<small>SG</small></em>
        </a></li>
      })}</ul>
      {sample
        ? <button className="danger" onClick={() => void deleteSample()}>Delete sample data</button>
        : !done.length && <button onClick={() => void addSample()}>Try it with sample data</button>}
    </main>
  )
}

export function NewRound() {
  const { rounds } = useData()
  const real = rounds.filter((r) => !r.round.isSample).sort(byNewest)
  const last = real[0]?.round
  const [date, setDate] = useState(localDate())
  const [course, setCourse] = useState(last?.course ?? '')
  const [tees, setTees] = useState(last?.tees ?? '')
  const [holes, setHoles] = useState('1-18')
  const [busy, setBusy] = useState(false)
  const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))]
  return (
    <main>
      <a href="#/">‹ Home</a>
      <h1>New round</h1>
      <form className="stack" onSubmit={async (e) => {
        e.preventDefault()
        if (busy) return
        setBusy(true)
        const [a, b] = holes.split('-').map(Number) as [number, number]
        const id = await act.createRound({ date, course, tees, notes: '', first: a, count: b - a + 1 })
        location.replace(`#/play/${id}`)
      }}>
        <label>Course<input required list="courses" value={course} onChange={(e) => setCourse(e.target.value)} autoComplete="off" /></label>
        <datalist id="courses">{uniq(real.map((r) => r.round.course)).map((c) => <option key={c} value={c} />)}</datalist>
        <label>Tees<input list="tees" value={tees} onChange={(e) => setTees(e.target.value)} autoComplete="off" /></label>
        <datalist id="tees">{uniq(real.map((r) => r.round.tees)).map((c) => <option key={c} value={c} />)}</datalist>
        <label>Date<input type="date" required max={localDate()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <Seg label="Holes" value={holes} options={[['1-18', '18 holes'], ['1-9', 'Front 9'], ['10-18', 'Back 9']]} onChange={setHoles} />
        <p className="hint">Pars and yardages fill in by themselves the next time you play the same course and tees.</p>
        <button className="primary" disabled={busy}>Start entering</button>
      </form>
    </main>
  )
}

function ShotRow({ s }: { s: ScoredShot }) {
  const end = !s.end ? (s.shot.gimme ? 'gimme' : 'holed') : `to ${s.end.lie}, ${s.end.distance} ${s.end.lie === 'green' ? 'ft' : 'yd'}`
  return <li><span>Hole {s.hole.number}, shot {s.shot.order}{s.shot.club && ` · ${s.shot.club}`}<small>{from(s.shot)} {end}{s.shot.penaltyStrokes ? `, +${s.shot.penaltyStrokes} penalty` : ''}{missText(s.shot) && ` · ${missText(s.shot)}`}</small></span><em>{signed(s.sg)}</em></li>
}

export function RoundView({ data }: { data: RoundData }) {
  const { expected, settings, baseline, backupDue } = useData()
  const { round, holes } = data
  const [details, setDetails] = useState(false)
  const shots = scoreRound(data, expected, settings.shortGameCutoffYd)
  const t = roundTotals(data)
  const cat = sgByCategory(shots)
  const total = sum(shots.map((s) => s.sg))
  const { best, worst } = extremes(shots)
  const max = Math.max(...CATEGORIES.map((c) => Math.abs(cat[c].sg)))
  const broken = holes.filter((h) => Math.abs(holeCheck(h, expected, settings.shortGameCutoffYd)) > 1e-6)
  const out = holes.length - holedCount(data)
  return (
    <main>
      <a href="#/">‹ Home</a>
      <h1>{round.course || 'Unnamed course'}</h1>
      <p>{showDate(round.date)}{round.tees && ` · ${round.tees} tees`}{round.isSample && ' · sample data'}</p>
      {backupDue && !round.isSample && <BackupReminder />}
      <div className="hero"><div><b data-testid="score">{t.score}</b><small>{toPar(t.toPar)}, {t.played} holes</small></div><div><b data-testid="sg-total">{signed(total, 1)}</b><small>strokes gained</small></div></div>
      <section>
        <h2>Where the strokes went</h2>
        <p className="hint">Compared with: {baseline}</p>
        <table className="cats"><tbody>{CATEGORIES.map((c) => <tr key={c}><th scope="row">{CATEGORY_LABEL[c]}<small>{cat[c].shots} shots</small></th><td className="bar-cell"><SgBar value={cat[c].sg} max={max} /></td><td className="num" data-testid={`sg-${c}`}>{signed(cat[c].sg)}</td></tr>)}</tbody></table>
        {out > 0 && <p className="hint">{out} hole{out === 1 ? '' : 's'} picked up or unfinished: left out here.</p>}
        {broken.length > 0 && <p className="note warn">Strokes gained do not add up on hole {broken.map((h) => h.hole.number).join(', ')}. Please report this.</p>}
      </section>
      {worst.length > 0 && <section><h2>Costliest shots</h2><ul className="list flat">{worst.map((s) => <ShotRow key={s.shot.id} s={s} />)}</ul></section>}
      {best.length > 0 && <section><h2>Best shots</h2><ul className="list flat">{best.map((s) => <ShotRow key={s.shot.id} s={s} />)}</ul></section>}
      <section><h2>Stats</h2><StatList stats={computeStats(holes, expected, settings)} /></section>
      <section><h2>Scorecard</h2><div className="card-grid">{holes.map((h) => <button key={h.hole.id} aria-label={`Edit hole ${h.hole.number}`} onClick={async () => { await act.goToHole(round.id, h.hole.number); location.hash = `#/play/${round.id}` }}><small>{h.hole.number}</small><b>{holeScore(h) ?? '·'}</b><small>par {h.hole.par}</small></button>)}</div><p className="hint">Tap a hole to edit its shots.</p></section>
      {round.notes && <section><h2>Notes</h2><p className="notes">{round.notes}</p></section>}
      <button onClick={() => setDetails(true)}>Edit course, date or notes</button>
      <button className="danger" onClick={async () => { if (confirm('Delete this round? This cannot be undone.')) { await deleteRounds([round.id]); location.hash = '#/' } }}>Delete round</button>
      {details && <Details data={data} onClose={() => setDetails(false)} />}
    </main>
  )
}

function Details({ data: { round }, onClose }: { data: RoundData; onClose: () => void }) {
  const [r, set] = useState({ course: round.course, tees: round.tees, date: round.date, notes: round.notes })
  return (
    <Sheet title="Round details" onClose={onClose}>
      <label>Course<input value={r.course} onChange={(e) => set({ ...r, course: e.target.value })} /></label>
      <label>Tees<input value={r.tees} onChange={(e) => set({ ...r, tees: e.target.value })} /></label>
      <label>Date<input type="date" value={r.date} onChange={(e) => set({ ...r, date: e.target.value })} /></label>
      <label>Notes<textarea rows={4} value={r.notes} onChange={(e) => set({ ...r, notes: e.target.value })} /></label>
      <button className="primary" disabled={!r.date} onClick={async () => { await db.rounds.update(round.id, r); onClose() }}>Save</button>
    </Sheet>
  )
}
