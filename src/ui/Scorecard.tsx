import { holeScore } from '../domain/sg'
import type { HoleData } from '../domain/types'

/** Usual scorecard marks: circles under par, squares over */
const mark = (d: number) => (d <= -2 ? 'c2' : d === -1 ? 'c1' : d === 0 ? '' : d === 1 ? 's1' : 's2')

/** Par is unknown until the hole has been set up */
const known = ({ hole: h }: HoleData) => h.yardageYd !== null || h.status !== 'open'

export function Scorecard({ holes, current, onPick }: { holes: HoleData[]; current?: string; onPick: (h: HoleData) => void }) {
  const nines = [holes.filter((h) => h.hole.number <= 9), holes.filter((h) => h.hole.number > 9)].filter((n) => n.length)
  return (
    <div className="scorecard">{nines.map((nine) => {
      const total = nine.reduce((t, h) => t + (holeScore(h) ?? 0), 0)
      return (
        <div className="nine" key={nine[0]!.hole.number}>
          {nine.map((h) => {
            const s = holeScore(h)
            return <button key={h.hole.id} aria-current={h.hole.id === current} aria-label={`Hole ${h.hole.number}, ${known(h) ? `par ${h.hole.par}` : 'par not set'}, ${s === null ? 'not played' : `score ${s}`}`} onClick={() => onPick(h)}>
              <small>{h.hole.number}</small><small>{known(h) ? h.hole.par : '–'}</small><b className={s === null ? 'none' : mark(s - h.hole.par)}>{s ?? '–'}</b>
            </button>
          })}
          <div className="sum"><small>{nine[0]!.hole.number > 9 ? 'In' : 'Out'}</small><small>{nine.filter(known).reduce((t, h) => t + h.hole.par, 0) || '–'}</small><b>{total || '–'}</b></div>
        </div>
      )
    })}</div>
  )
}
