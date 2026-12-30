import { useRef, useState } from 'react'
import { parseBackup, restoreBackup, saveFile, shotsCsv } from '../backup'
import { db, uid } from '../db'
import { BUILT_IN_CSV, MAX_HANDICAP, parseBenchmark } from '../domain/benchmark'
import { byNewest, definitions } from '../domain/stats'
import type { Club, Settings } from '../domain/types'
import { Seg, backUpNow, localDate } from './bits'
import { Icon } from './Icon'
import { useData } from './data'

function NumberField({ label, value, min, max, step, onSave, empty }: { label: string; value: number | null; min: number; max: number; step?: string; empty?: boolean; onSave: (v: number | null) => void }) {
  const [t, setT] = useState(value === null ? '' : String(value))
  const n = Number(t)
  const ok = t.trim() === '' ? !!empty : Number.isFinite(n) && n >= min && n <= max
  return <label>{label}<input inputMode={step ? 'decimal' : 'numeric'} value={t} aria-invalid={!ok} onChange={(e) => {
    const v = e.target.value.replace(',', '.')
    setT(v)
    const x = Number(v)
    if (v.trim() === '') { if (empty) onSave(null) } else if (Number.isFinite(x) && x >= min && x <= max) onSave(x)
  }} />{!ok && <small className="err">Enter a number from {min} to {max}</small>}</label>
}

function ClubRow({ club }: { club: Club }) {
  const [name, setName] = useState(club.name)
  const rename = async () => {
    const to = name.trim()
    if (!to || to === club.name || (await db.clubs.filter((c) => c.name === to).count())) return setName(club.name)
    await db.transaction('rw', db.clubs, db.shots, async () => {
      await db.clubs.update(club.id, { name: to })
      await db.shots.filter((s) => s.club === club.name).modify({ club: to })
    })
  }
  return <div className="club"><input aria-label="Club name" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => void rename()} />
    <input aria-label={`${club.name} carry in yards`} placeholder="carry" inputMode="numeric" defaultValue={club.carryYd ?? ''} onChange={(e) => { const n = Number(e.target.value); void db.clubs.update(club.id, { carryYd: n > 0 && n < 400 ? Math.round(n) : null }) }} />
    <button aria-label={`Remove ${club.name}`} className="round" onClick={() => void db.clubs.delete(club.id)}><Icon name="close" size={18} /></button></div>
}

export function SettingsPage() {
  const { settings: s, clubs, rounds, expected, baseline } = useData()
  const [msg, setMsg] = useState('')
  const restore = useRef<HTMLInputElement>(null)
  const bench = useRef<HTMLInputElement>(null)
  const save = (p: Partial<Settings>) => void db.settings.update('settings', p)
  const guard = async (fn: () => Promise<string>) => { try { setMsg(await fn()) } catch (e) { setMsg((e as Error).message) } }
  return (
    <main>
      <h1>Settings</h1>
      {msg && <p className="note" role="status">{msg}</p>}
      <h2>You</h2><section className="stack card pad">
        <div className="two">
          <NumberField label="Handicap now" value={s.currentHandicap} min={-8} max={54} step="0.1" empty onSave={(currentHandicap) => save({ currentHandicap })} />
          <NumberField label="Target handicap" value={s.targetHandicap} min={0} max={MAX_HANDICAP} step="0.1" onSave={(v) => save({ targetHandicap: v! })} />
        </div>
        <Seg label="Handedness" value={s.handedness} options={[['right', 'Right-handed'], ['left', 'Left-handed']]} onChange={(handedness) => save({ handedness })} />
      </section>
      <h2>Compare my shots with</h2><section className="stack card pad">
        <Seg label="Baseline" value={s.compareTo} options={[['target', 'My target (estimated)'], ['tour', 'PGA Tour']]} onChange={(compareTo) => save({ compareTo })} />
        <p className="hint">Changing this recalculates every past round. "Practice next" always uses your target.</p>
        <div className="two">
          <NumberField label="Short game cutoff (yd)" value={s.shortGameCutoffYd} min={10} max={150} onSave={(v) => save({ shortGameCutoffYd: v! })} />
          <NumberField label="Big miss is over (yd)" value={s.bigMissYd} min={5} max={80} onSave={(v) => save({ bigMissYd: v! })} />
        </div>
      </section>
      <h2>Clubs</h2><section className="stack card pad"><p className="hint">Carry distances are used to suggest a club.</p>
        <div className="clubs">{clubs.map((c) => <ClubRow key={c.id} club={c} />)}</div>
        <button onClick={async () => { const names = clubs.map((c) => c.name); let i = 1; while (names.includes(`Club ${i}`)) i++; await db.clubs.add({ id: uid(), name: `Club ${i}`, carryYd: null, sort: Math.max(0, ...clubs.map((c) => c.sort)) + 1 }) }}>Add a club</button>
      </section>
      <h2>Your data</h2><section className="stack card pad"><p className="hint">Rounds and courses stay on this device. A backup is the only other copy. Maps go online only when you turn on the photo or import from OpenStreetMap, which tells those services the area you are looking at.</p>
        <button className="primary" onClick={() => void backUpNow()}>Back up (JSON)</button>
        <button onClick={() => restore.current?.click()}>Restore a backup</button>
        <input ref={restore} type="file" accept=".json,application/json" hidden data-testid="restore" onChange={(e) => {
          const file = e.target.files?.[0]; e.target.value = ''
          if (file) void guard(async () => {
            const b = parseBackup(await file.text())
            if (!confirm(`Replace everything on this device with ${b.rounds.length} round${b.rounds.length === 1 ? '' : 's'} and ${b.courses.length} mapped course${b.courses.length === 1 ? '' : 's'} from this backup?`)) return 'Restore cancelled.'
            await restoreBackup(b); return 'Backup restored.'
          })
        }} />
        <button onClick={() => void saveFile(`shot-shot-shots-${localDate()}.csv`, shotsCsv([...rounds].sort(byNewest), expected, s.shortGameCutoffYd, baseline), 'text/csv')}>Export shots (CSV)</button>
      </section>
      <h2>Benchmark table</h2><section className="stack card pad">
        <p className="hint">{s.benchmarkCsv ? 'Using a table you imported.' : 'PGA Tour 2003–2010, from Broadie, "Assessing Golfer Performance on the PGA TOUR", Interfaces 42(2), 2012. Putting was read from the paper’s chart. Rows marked estimated-fill are extensions we added.'}</p>
        <button onClick={() => void saveFile('shot-shot-benchmark.csv', s.benchmarkCsv ?? BUILT_IN_CSV, 'text/csv')}>Download table to edit</button>
        <button onClick={() => bench.current?.click()}>Import an edited table</button>
        <input ref={bench} type="file" accept=".csv,text/csv" hidden data-testid="benchmark" onChange={(e) => {
          const file = e.target.files?.[0]; e.target.value = ''
          if (file) void guard(async () => { const t = await file.text(); parseBenchmark(t); await db.settings.update('settings', { benchmarkCsv: t }); return 'Benchmark imported. Every round now uses it.' })
        }} />
        {s.benchmarkCsv && <button onClick={() => save({ benchmarkCsv: null })}>Go back to the built-in table</button>}
      </section>
      <section><h2>What everything means</h2><dl className="card pad">{definitions(s).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>
    </main>
  )
}
