import { useState } from 'react'
import { NO_FILTER, analysable, computeStats, definitions, holedCount, roundMatches, scoreRound, sgByCategory, shotMatches, sum, type Filter, type Rate, type Stats } from '../domain/stats'
import { CATEGORIES, CATEGORY_LABEL, LIES, LIE_LABEL, type Category, type Lie } from '../domain/types'
import { SampleNote, Seg, SgBar, pct, showDate, signed } from './bits'
import { useData } from './data'

export function StatList({ stats: s }: { stats: Stats }) {
  const { settings } = useData()
  const defs = new Map(definitions(settings))
  const rate = (name: string, r: Rate) => <Row key={name} name={name} def={defs.get(name)} value={pct(r)} note={r.of ? `${r.made} of ${r.of}` : 'none yet'} />
  return (
    <div className="stats">
      {rate('Fairways', s.fairways)}{rate('Drives in play', s.drivesInPlay)}{rate('Greens', s.greens)}{rate('Up-and-downs', s.upAndDowns)}{rate('Three-putts', s.threePutts)}
      <Row name="Penalties" def={defs.get('Penalties')} value={String(s.penaltyStrokes)} note={`in ${s.holes} holes`} />
      {rate('Big misses', s.bigMisses)}{rate('Short-sided', s.shortSided)}
      <details><summary><span>Make rate by distance</span></summary><p className="hint">{defs.get('Make rate')}</p><table><tbody>{s.makeRates.map((m) => <tr key={m.label}><th scope="row">{m.label}</th><td className="num">{pct(m.rate)}</td><td className="num"><small>{m.rate.made} of {m.rate.of}</small></td></tr>)}</tbody></table></details>
      <p className="hint">Tap a stat to see how it is counted.</p>
    </div>
  )
}
const Row = ({ name, def, value, note }: { name: string; def?: string | undefined; value: string; note: string }) => (
  <details><summary><span>{name}</span><small>{note}</small><b>{value}</b></summary><p className="hint">{def}</p></details>
)

interface Pt { label: string; value: number }
function TrendLine({ points }: { points: Pt[] }) {
  const [sel, setSel] = useState<number | null>(null)
  const i = sel !== null && sel < points.length ? sel : points.length - 1
  const W = 340, H = 170, L = 34, R = 14, T = 14, B = 14
  const vs = points.map((p) => p.value)
  const raw = Math.max(1, ...vs.map(Math.abs))
  const step = [0.5, 1, 2, 5, 10, 20].find((s) => raw / s <= 4) ?? 50
  const hi = Math.max(0, Math.ceil(Math.max(...vs) / step) * step)
  const lo = Math.min(0, Math.floor(Math.min(...vs) / step) * step)
  const x = (k: number) => (points.length === 1 ? (L + W - R) / 2 : L + (k * (W - L - R)) / (points.length - 1))
  const y = (v: number) => T + ((hi - v) * (H - T - B)) / (hi - lo || 1)
  const ticks: number[] = []
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(v)
  const p = points[i]!
  return (
    <figure>
      <figcaption><b>{signed(p.value, 1)}</b> {p.label}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Strokes gained per 18 holes across ${points.length} rounds. The same numbers are in the table below.`}
        onPointerDown={(e) => pick(e)} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) pick(e) }}>
        {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className={v === 0 ? 'zero' : 'gridline'} /><text x={L - 6} y={y(v) + 4} textAnchor="end">{v === 0 ? '0' : signed(v, step < 1 ? 1 : 0)}</text></g>)}
        <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} className="cursor" />
        <polyline points={points.map((q, k) => `${x(k)},${y(q.value)}`).join(' ')} className="series" />
        {(points.length <= 20 ? points.map((_, k) => k) : [i]).map((k) => <circle key={k} cx={x(k)} cy={y(points[k]!.value)} r={k === i ? 6 : 4} className="dot" />)}
      </svg>
      <details><summary><span>Show as a table</span></summary><table><tbody>{[...points].reverse().map((q, k) => <tr key={k}><th scope="row">{q.label}</th><td className="num">{signed(q.value, 1)}</td></tr>)}</tbody></table></details>
    </figure>
  )
  function pick(e: React.PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    const at = ((e.clientX - box.left) / box.width) * W
    setSel(points.reduce((b, _, k) => (Math.abs(x(k) - at) < Math.abs(x(b) - at) ? k : b), 0))
  }
}

export function Trends() {
  const { rounds, clubs, expected, settings, baseline } = useData()
  const [n, setN] = useState(10)
  const [f, setF] = useState<Filter>(NO_FILTER)
  const { rounds: base, sample } = analysable(rounds)
  const set = <K extends keyof Filter>(k: K, v: Filter[K]) => setF({ ...f, [k]: v })
  const num = (v: string) => (v === '' || !Number.isFinite(Number(v)) ? null : Number(v))
  const used = base.filter((r) => roundMatches(r, f)).slice(0, n || undefined)
  const holes = sum(used.map(holedCount))
  const per18 = (v: number, h: number) => (h ? (v * 18) / h : 0)
  const scored = used.map((r) => ({ r, h: holedCount(r), shots: scoreRound(r, expected, settings.shortGameCutoffYd).filter((s) => shotMatches(s, f)) }))
  const all = scored.flatMap((s) => s.shots)
  const cat = sgByCategory(all)
  const max = Math.max(...CATEGORIES.map((c) => Math.abs(per18(cat[c].sg, holes))))
  const points = scored.filter((s) => s.h > 0).reverse().map((s) => ({ label: `${showDate(s.r.round.date)}, ${s.r.round.course}`, value: per18(sum(s.shots.map((x) => x.sg)), s.h) }))
  const active = Object.entries(f).filter(([, v]) => v !== '' && v !== null).length
  const allClubs = [...new Set([...clubs.map((c) => c.name), ...base.flatMap((r) => r.holes.flatMap((h) => h.shots.map((s) => s.club ?? '')))])].filter(Boolean)
  if (!base.length) return <main><h1>Trends</h1><p>Finish a round to see trends. You can also load sample data from <a href="#/">Rounds</a>.</p></main>
  return (
    <main>
      <h1>Trends</h1>
      {sample && <SampleNote />}
      <Seg label="Rounds to include" value={n} options={[[5, 'Last 5'], [10, 'Last 10'], [20, 'Last 20'], [0, 'All']]} onChange={setN} />
      <details className="filters"><summary><span>Filters{active ? ` (${active} on)` : ''}</span></summary>
        <div className="two">
          <label>Category<select value={f.category} onChange={(e) => set('category', e.target.value as Category | '')}><option value="">All</option>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</select></label>
          <label>Played from<select value={f.lie} onChange={(e) => set('lie', e.target.value as Lie | '')}><option value="">Any lie</option>{LIES.map((l) => <option key={l} value={l}>{LIE_LABEL[l]}</option>)}</select></label>
          <label>Club<select value={f.club} onChange={(e) => set('club', e.target.value)}><option value="">All</option>{allClubs.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Course<select value={f.course} onChange={(e) => set('course', e.target.value)}><option value="">All</option>{[...new Set(base.map((r) => r.round.course))].map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Min distance<input inputMode="numeric" value={f.min ?? ''} onChange={(e) => set('min', num(e.target.value))} /></label>
          <label>Max distance<input inputMode="numeric" value={f.max ?? ''} onChange={(e) => set('max', num(e.target.value))} /></label>
          <label>From<input type="date" value={f.from} onChange={(e) => set('from', e.target.value)} /></label>
          <label>To<input type="date" value={f.to} onChange={(e) => set('to', e.target.value)} /></label>
        </div>
        <p className="hint">Distances are yards off the green and feet for putts.</p>
        <button onClick={() => setF(NO_FILTER)}>Clear filters</button>
      </details>
      {!used.length || !all.length ? <p>No shots match these filters.</p> : <>
        <section><h2>Strokes gained per 18</h2><p className="hint">Compared with: {baseline}. {used.length} round{used.length === 1 ? '' : 's'}, {all.length} shots, average {signed(sum(all.map((s) => s.sg)) / all.length)} a shot.</p>
          <TrendLine points={points} />
        </section>
        <section><h2>By category, per 18</h2><table className="cats"><tbody>{CATEGORIES.filter((c) => cat[c].shots).map((c) => { const v = per18(cat[c].sg, holes); return <tr key={c}><th scope="row">{CATEGORY_LABEL[c]}<small>{cat[c].shots} shots</small></th><td className="bar-cell"><SgBar value={v} max={max} /></td><td className="num">{signed(v)}</td></tr> })}</tbody></table></section>
        <section><h2>Stats</h2>{(f.category || f.lie || f.club || f.min !== null || f.max !== null) && <p className="hint">These count whole holes, so only the course and date filters apply.</p>}<StatList stats={computeStats(used.flatMap((r) => r.holes), expected, settings)} /></section>
      </>}
    </main>
  )
}
