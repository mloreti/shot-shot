import { useState } from 'react'
import * as act from '../actions'
import { db, deleteSample } from '../db'
import { addFromLibrary, LIBRARY } from '../library'
import { sampleRounds } from '../domain/sample'
import { practiceNext } from '../domain/practice'
import { holeCheck, roundTotals, type ScoredShot } from '../domain/sg'
import { analysable, byNewest, computeStats, extremes, holedCount, scoreRound, sgByCategory, sum } from '../domain/stats'
import { CATEGORIES, CATEGORY_LABEL, type RoundData } from '../domain/types'
import { Back, BackupReminder, Seg, Sg, Sheet, SgBar, confirmDelete, from, localDate, showDate, signed, toPar } from './bits'
import { Icon, Mark } from './Icon'
import { Scorecard } from './Scorecard'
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

/** The answer to "where am I losing strokes?", before anything else */
function Overview() {
  const { rounds, expected, tour, settings, baseline } = useData()
  const { rounds: base, sample } = analysable(rounds)
  const used = base.slice(0, 10)
  const holes = sum(used.map(holedCount))
  if (!holes) return null
  const shots = used.flatMap((r) => scoreRound(r, expected, settings.shortGameCutoffYd))
  const cat = sgByCategory(shots)
  const per18 = (v: number) => (v * 18) / holes
  const max = Math.max(...CATEGORIES.map((c) => Math.abs(per18(cat[c].sg))))
  const top = practiceNext(used, tour, settings.targetHandicap, settings.shortGameCutoffYd).areas[0]
  return (
    <>
      <section className="hero-card">
        <header><span>{used.length === 1 ? 'Latest round' : `Last ${used.length} rounds`}</span>{sample && <em>Sample data</em>}</header>
        <div className="big"><b>{signed(per18(sum(shots.map((s) => s.sg))), 1)}</b><span>strokes gained per 18<small>vs {baseline}</small></span></div>
        <div className="hero-cats">{CATEGORIES.map((c) => <div key={c}><span>{CATEGORY_LABEL[c]}</span><SgBar value={per18(cat[c].sg)} max={max} /><b>{signed(per18(cat[c].sg), 1)}</b></div>)}</div>
      </section>
      {top && top.lostPer18 > 0 && <a className="card focus" href="#/practice"><span><small>Practice next</small><b>{top.label}</b><small>{top.lostPer18.toFixed(1)} strokes lost per 18{top.lowConfidence && ' · low confidence'}</small></span><Icon name="next" /></a>}
    </>
  )
}

export function Home() {
  const { rounds, expected, settings, backupDue } = useData()
  const sorted = [...rounds].sort(byNewest)
  const active = sorted.filter((r) => r.round.status === 'active')
  const done = sorted.filter((r) => r.round.status === 'finished')
  const sample = rounds.some((r) => r.round.isSample)
  return (
    <main>
      <header className="brand"><Mark /><h1>Shot Shot</h1><a className="btn primary small" href="#/new"><Icon name="plus" size={18} />New round</a></header>
      {active.map((r) => <div key={r.round.id} className="card live draft">
        <a className="focus" href={`#/play/${r.round.id}`}><span><b>Resume round</b><small>{r.round.course || 'Unnamed course'}, hole {r.round.currentHole} · {showDate(r.round.date)}</small></span><Icon name="next" /></a>
        <button className="round" aria-label={`Delete unfinished round at ${r.round.course || 'unnamed course'}`} onClick={() => void confirmDelete(r)}><Icon name="trash" size={20} /></button>
      </div>)}
      {backupDue && <BackupReminder />}
      <Overview />
      {done.length ? <section>
        <h2>Finished rounds</h2>
        <ul className="card list">{done.map((r) => {
          const t = roundTotals(r)
          const sg = sum(scoreRound(r, expected, settings.shortGameCutoffYd).map((s) => s.sg))
          return <li key={r.round.id}><a href={`#/round/${r.round.id}`}>
            <b className="score">{t.score}<small>{toPar(t.toPar)}</small></b><span>{r.round.course || 'Unnamed course'}<small>{showDate(r.round.date)}{t.played !== 18 && ` · ${t.played} holes`}</small></span><Sg value={sg} digits={1} />
          </a></li>
        })}</ul>
      </section> : <section className="empty">
        <h2>Find where your strokes go</h2>
        <p>No rounds yet. Enter one after you play to see which part of your game costs the most.</p>
        {!sample && <button onClick={() => void addSample()}>Try it with sample data</button>}
      </section>}
      {settings.currentHandicap === null && <a className="card focus" href="#/settings"><span><b>Set up your bag and handicap</b><small>For club suggestions and the gap to your target.</small></span><Icon name="next" /></a>}
      {sample && <button className="danger" onClick={() => void deleteSample()}>Delete sample data</button>}
    </main>
  )
}

export function NewRound() {
  const { rounds, courses } = useData()
  const real = rounds.filter((r) => !r.round.isSample).sort(byNewest)
  const last = real[0]?.round
  const [date, setDate] = useState(localDate())
  const [course, setCourse] = useState(last?.course ?? '')
  const [typedTees, setTees] = useState<string | null>(null)
  const mapFor = (name: string) => courses.find((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase())
  const map = mapFor(course)
  const ready = map ? undefined : LIBRARY.find((l) => l.name.toLowerCase() === course.trim().toLowerCase())
  // Until you type: the tees you last played here, or the ones the map was measured from
  const tees = typedTees ?? real.find((r) => r.round.course.trim().toLowerCase() === course.trim().toLowerCase())?.round.tees ?? map?.tees ?? ready?.tees ?? ''
  const nine = (map?.holes.length ?? ready?.holes) === 9
  const [picked, setHoles] = useState<string | null>(null)
  const holes = picked ?? (nine ? '1-9' : '1-18')
  const [busy, setBusy] = useState(false)
  const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))]
  return (
    <main>
      <Back href="#/">Rounds</Back>
      <h1>New round</h1>
      <form className="stack card pad" onSubmit={async (e) => {
        e.preventDefault()
        if (busy) return
        setBusy(true)
        const [a, b] = holes.split('-').map(Number) as [number, number]
        const id = await act.createRound({ date, course, tees, notes: '', first: a, count: b - a + 1, map: ready ? await addFromLibrary(ready) : map })
        location.replace(`#/play/${id}`)
      }}>
        <label>Course<input required list="courses" value={course} onChange={(e) => setCourse(e.target.value)} autoComplete="off" /></label>
        <datalist id="courses">{uniq([...courses.map((c) => c.name), ...LIBRARY.map((l) => l.name), ...real.map((r) => r.round.course)]).map((c) => <option key={c} value={c} />)}</datalist>
        <label>Tees<input list="tees" value={tees} onChange={(e) => setTees(e.target.value)} autoComplete="off" /></label>
        <datalist id="tees">{uniq(real.map((r) => r.round.tees)).map((c) => <option key={c} value={c} />)}</datalist>
        <label>Date<input type="date" required max={localDate()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <Seg label="Holes" value={holes} options={nine ? [['1-9', '9 holes'], ['1-18', '18, twice around']] : [['1-18', '18 holes'], ['1-9', 'Front 9'], ['10-18', 'Back 9']]} onChange={setHoles} />
        <p className="hint">{map || ready ? 'This course has a map, so you can tap where each shot finished.' : 'Pars and yardages fill in by themselves the next time you play the same course and tees.'}</p>
        <button className="primary" disabled={busy}>Start entering</button>
      </form>
    </main>
  )
}

function ShotRow({ s }: { s: ScoredShot }) {
  const end = !s.end ? (s.shot.gimme ? 'gimme' : 'holed') : `to ${s.end.lie}, ${s.end.distance} ${s.end.lie === 'green' ? 'ft' : 'yd'}`
  return <li><span>Hole {s.hole.number}, shot {s.shot.order}{s.shot.club && ` · ${s.shot.club}`}<small>{from(s.shot)} {end}{s.shot.penaltyStrokes ? `, +${s.shot.penaltyStrokes} penalty` : ''}{missText(s.shot) && ` · ${missText(s.shot)}`}</small></span><Sg value={s.sg} /></li>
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
      <Back href="#/">Rounds</Back>
      <div><h1>{round.course || 'Unnamed course'}</h1>
      <p className="hint">{showDate(round.date)}{round.tees && ` · ${round.tees} tees`}{round.isSample && ' · sample data'}</p></div>
      {backupDue && !round.isSample && <BackupReminder />}
      <section className="hero-card">
        <div className="pair"><div><b data-testid="score">{t.score}</b><span>{toPar(t.toPar)}, {t.played} holes</span></div><div><b data-testid="sg-total">{signed(total, 1)}</b><span>strokes gained</span></div></div>
        <div className="hero-cats">{CATEGORIES.map((c) => <div key={c}><span>{CATEGORY_LABEL[c]}<small>{cat[c].shots} shots</small></span><SgBar value={cat[c].sg} max={max} /><b data-testid={`sg-${c}`}>{signed(cat[c].sg)}</b></div>)}</div>
        <footer>Compared with: {baseline}.{out > 0 && ` ${out} hole${out === 1 ? '' : 's'} picked up or unfinished: left out here.`}</footer>
      </section>
      {broken.length > 0 && <p className="note">Strokes gained do not add up on hole {broken.map((h) => h.hole.number).join(', ')}. Please report this.</p>}
      <section><h2>Scorecard</h2><div className="card"><Scorecard holes={holes} onPick={async (h) => { await act.goToHole(round.id, h.hole.number); location.hash = `#/play/${round.id}` }} /></div><p className="hint">Tap a hole to edit its shots.</p></section>
      {worst.length > 0 && <section><h2>Costliest shots</h2><ul className="card list flat">{worst.map((s) => <ShotRow key={s.shot.id} s={s} />)}</ul></section>}
      {best.length > 0 && <section><h2>Best shots</h2><ul className="card list flat">{best.map((s) => <ShotRow key={s.shot.id} s={s} />)}</ul></section>}
      <section><h2>Stats</h2><StatList stats={computeStats(holes, expected, settings)} /></section>
      {round.notes && <section><h2>Notes</h2><p className="card pad notes">{round.notes}</p></section>}
      <button onClick={() => setDetails(true)}>Edit course, date or notes</button>
      <button className="danger" onClick={async () => { if (await confirmDelete(data)) location.hash = '#/' }}>Delete round</button>
      {details && <Details data={data} onClose={() => setDetails(false)} />}
    </main>
  )
}

function Details({ data: { round }, onClose }: { data: RoundData; onClose: () => void }) {
  const { courses } = useData()
  const [r, set] = useState({ course: round.course, tees: round.tees, date: round.date, notes: round.notes })
  return (
    <Sheet title="Round details" onClose={onClose}>
      <label>Course<input value={r.course} onChange={(e) => set({ ...r, course: e.target.value })} /></label>
      <label>Tees<input value={r.tees} onChange={(e) => set({ ...r, tees: e.target.value })} /></label>
      <label>Date<input type="date" value={r.date} onChange={(e) => set({ ...r, date: e.target.value })} /></label>
      <label>Notes<textarea rows={4} value={r.notes} onChange={(e) => set({ ...r, notes: e.target.value })} /></label>
      <button className="primary" disabled={!r.date} onClick={async () => { await db.rounds.update(round.id, { ...r, courseId: courses.find((c) => c.name.trim().toLowerCase() === r.course.trim().toLowerCase())?.id ?? null }); onClose() }}>Save</button>
    </Sheet>
  )
}
