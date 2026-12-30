import { useState } from 'react'
import { NO_FILTER, analysable, computeStats, definitions, holedCount, roundMatches, scoreRound, sgByCategory, shotMatches, sum, type Filter, type Rate, type Stats } from '../domain/stats'
import { CATEGORIES, CATEGORY_LABEL, LIES, LIE_LABEL, type Category, type Lie } from '../domain/types'
import { SampleNote, Seg, Sg, SgBar, Sheet, pct, showDate, signed } from './bits'
import { DispersionCard } from './Dispersion'
import { Icon } from './Icon'
import { useData } from './data'

export function StatList({ stats: s }: { stats: Stats }) {
  const { settings } = useData()
  const [open, setOpen] = useState<string | null>(null)
  const defs = new Map(definitions(settings))
  const tile = (name: string, value: string, note: string, share: number | null) => (
    <button key={name} className="tile" onClick={() => setOpen(name)}><small>{name}</small><b>{value}</b>{share !== null && <i className="track" aria-hidden><i style={{ width: `${share * 100}%` }} /></i>}<small>{note}</small></button>
  )
  const rate = (name: string, r: Rate) => tile(name, pct(r), r.of ? `${r.made} of ${r.of}` : 'None yet', r.of ? r.made / r.of : 0)
  return (
    <>
      <div className="tiles">
        {rate('Fairways', s.fairways)}{rate('Greens', s.greens)}{rate('Drives in play', s.drivesInPlay)}{rate('Up-and-downs', s.upAndDowns)}{rate('Three-putts', s.threePutts)}{rate('Big misses', s.bigMisses)}{rate('Short-sided', s.shortSided)}
        {tile('Penalties', String(s.penaltyStrokes), `in ${s.holes} holes`, null)}
      </div>
      <button className="card makes" onClick={() => setOpen('Make rate')}>
        <b>Make rate by distance</b>
        {s.makeRates.map((m) => <span key={m.label}><span>{m.label}</span><i className="track" aria-hidden><i style={{ width: `${m.rate.of ? (100 * m.rate.made) / m.rate.of : 0}%` }} /></i><b>{pct(m.rate)}</b><small>{m.rate.made} of {m.rate.of}</small></span>)}
      </button>
      <p className="hint">Tap any stat to see how it is counted.</p>
      {open && <Sheet title={open} onClose={() => setOpen(null)}><p>{defs.get(open)}</p></Sheet>}
    </>
  )
}

interface Pt { label: string; value: number }
function TrendLine({ points }: { points: Pt[] }) {
  const [sel, setSel] = useState<number | null>(null)
  const i = sel !== null && sel < points.length ? sel : points.length - 1
  const W = 340, H = 180, L = 30, R = 10, T = 12, B = 12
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
      <figcaption><b>{signed(p.value, 1)}</b><span>{p.label}</span></figcaption>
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
  const [filtering, setFiltering] = useState(false)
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
  if (!base.length) return <main><h1>Trends</h1><p className="card pad">Finish a round to see trends. You can also load sample data from <a href="#/">Rounds</a>.</p></main>
  return (
    <main>
      <header className="title"><h1>Trends</h1><button className="small" onClick={() => setFiltering(true)}><Icon name="filter" size={18} />Filters{active ? ` (${active})` : ''}</button></header>
      {sample && <SampleNote />}
      <Seg label="Rounds to include" value={n} options={[[5, 'Last 5'], [10, 'Last 10'], [20, 'Last 20'], [0, 'All']]} onChange={setN} />
      {filtering && <Sheet title="Filters" onClose={() => setFiltering(false)}>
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
        <button className="primary" onClick={() => setFiltering(false)}>Show {all.length} shots</button>
        <button className="tint" onClick={() => setF(NO_FILTER)}>Clear filters</button>
      </Sheet>}
      {!used.length || !all.length ? <p>No shots match these filters.</p> : <>
        <section className="card pad"><h2>Strokes gained per 18</h2><p className="hint">vs {baseline}</p>
          <TrendLine points={points} />
          <p className="hint">{used.length} round{used.length === 1 ? '' : 's'}, {all.length} shots, average {signed(sum(all.map((s) => s.sg)) / all.length)} a shot.</p>
        </section>
        <section><h2>By category, per 18</h2><div className="card cats">{CATEGORIES.filter((c) => cat[c].shots).map((c) => { const v = per18(cat[c].sg, holes); return <div key={c}><span>{CATEGORY_LABEL[c]}<small>{cat[c].shots} shots</small></span><SgBar value={v} max={max} /><Sg value={v} /></div> })}</div></section>
        <DispersionCard rounds={used} filter={f} />
        <section><h2>Stats</h2>{(f.category || f.lie || f.club || f.min !== null || f.max !== null) && <p className="hint">These count whole holes, so only the course and date filters apply.</p>}<StatList stats={computeStats(used.flatMap((r) => r.holes), expected, settings)} /></section>
      </>}
    </main>
  )
}
