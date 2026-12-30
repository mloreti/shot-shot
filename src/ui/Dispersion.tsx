import { useState } from 'react'
import { MIN_CLUB_SHOTS, dispersion, fullShots } from '../domain/dispersion'
import type { Filter } from '../domain/stats'
import type { RoundData } from '../domain/types'
import { missText } from './Miss'
import { useData } from './data'

const side = (v: number, pos: string, neg: string) => (Math.round(v) === 0 ? null : `${Math.abs(Math.round(v))} yd ${v > 0 ? pos : neg}`)

/** Where shots finish around the target, one club at a time */
export function DispersionCard({ rounds, filter }: { rounds: RoundData[]; filter: Filter }) {
  const { settings, clubs } = useData()
  const [picked, setPicked] = useState<string | null>(null)
  const [sel, setSel] = useState<string | null>(null)
  const all = fullShots(rounds, filter, settings.shortGameCutoffYd)
  const count = new Map<string, number>()
  for (const { shot: s } of all) if (s.club && s.missRightYd !== null && s.missLongYd !== null) count.set(s.club, (count.get(s.club) ?? 0) + 1)
  const order = clubs.map((c) => c.name)
  const names = [...count.keys()].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
  if (!names.length) return <section><h2>Dispersion</h2><p className="card pad hint">Log shots on a course map, or use Miss when you enter a shot, to see where each club really finishes.</p></section>
  const club = picked && count.has(picked) ? picked : names.reduce((a, b) => (count.get(b)! > count.get(a)! ? b : a))
  const d = dispersion(all.filter((x) => x.shot.club === club))
  const reach = Math.max(10, ...d.shots.flatMap((m) => [Math.abs(m.rightYd), Math.abs(m.longYd)]))
  const step = [5, 10, 20, 50, 100].find((s) => reach / s <= 3) ?? 200
  const edge = Math.ceil(reach / step) * step
  const W = 340, H = 300, C = { x: W / 2, y: H / 2 }, k = (H / 2 - 22) / edge
  const ticks = Array.from({ length: Math.round(edge / step) }, (_, i) => (i + 1) * step)
  const chosen = d.shots.find((m) => m.shot.id === sel)
  const bias = [side(d.medianRightYd, 'right', 'left'), side(d.medianLongYd, 'long', 'short')].filter(Boolean).join(', ')
  const lost = d.shots.some((m) => m.shot.penaltyStrokes > 0)
  const tap = (e: React.PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * W, y = ((e.clientY - b.top) / b.height) * H
    const near = d.shots.map((m) => ({ m, r: Math.hypot(C.x + m.rightYd * k - x, C.y - m.longYd * k - y) })).sort((a, b) => a.r - b.r)[0]
    setSel(near && near.r < 24 ? near.m.shot.id : null)
  }
  return (
    <section>
      <h2>Dispersion</h2>
      <div className="card pad stack">
        <label>Club<select value={club} onChange={(e) => { setPicked(e.target.value); setSel(null) }}>{names.map((n) => <option key={n} value={n}>{n} ({count.get(n)} shot{count.get(n) === 1 ? '' : 's'})</option>)}</select></label>
        <figure className="scatter">
          <figcaption><b>{Math.round(d.halfWithinYd)} yd</b><span>{chosen ? `${missText(chosen.shot)}: ${chosen.label}` : 'Half your shots finish this close to the target'}</span></figcaption>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Where ${d.shots.length} ${club} shots finished around the target. The same numbers are in the table below.`} onPointerDown={tap} onPointerMove={(e) => { if (e.pointerType === 'mouse') tap(e) }}>
            {ticks.map((t) => <g key={t}><circle cx={C.x} cy={C.y} r={t * k} className="gridline ring" /><text x={C.x + 4} y={C.y - t * k - 3}>{t}</text></g>)}
            <line x1={C.x} x2={C.x} y1={C.y - edge * k} y2={C.y + edge * k} className="gridline" /><line x1={C.x - edge * k} x2={C.x + edge * k} y1={C.y} y2={C.y} className="gridline" />
            <circle cx={C.x} cy={C.y} r={d.halfWithinYd * k} className="half" />
            {d.shots.map((m) => <circle key={m.shot.id} cx={C.x + m.rightYd * k} cy={C.y - m.longYd * k} r={m.shot.id === sel ? 7 : 4.5} className={m.shot.penaltyStrokes ? 'dot cost' : 'dot'} />)}
            <path d={`M${C.x - 6} ${C.y}h12M${C.x} ${C.y - 6}v12`} className="aim" />
            <text x={6} y={C.y + 4}>Left</text><text x={W - 6} y={C.y + 4} textAnchor="end">Right</text><text x={C.x - 6} y={14} textAnchor="end">Long</text><text x={C.x - 6} y={H - 6} textAnchor="end">Short</text>
          </svg>
        </figure>
        <p>{bias ? <>Your shots center <b>{bias}</b> of the target.</> : 'No clear lean to one side.'} {d.shots.length} shot{d.shots.length === 1 ? '' : 's'}{d.unknown > 0 && `, and ${d.unknown} more with no miss recorded`}.</p>
        {d.shots.length < MIN_CLUB_SHOTS && <p className="low">Low confidence: fewer than {MIN_CLUB_SHOTS} shots</p>}
        <p className="hint">Rings are yards from the target. The dashed circle holds half your shots.{lost && ' Hollow dots cost a penalty.'}</p>
        <details><summary><span>Show as a table</span></summary><table><tbody>{d.shots.map((m) => <tr key={m.shot.id}><th scope="row">{m.label}</th><td className="num">{missText(m.shot)}</td></tr>)}</tbody></table></details>
      </div>
    </section>
  )
}
