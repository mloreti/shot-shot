import { useState } from 'react'
import { averageScore, MAX_HANDICAP } from '../domain/benchmark'
import { MIN_ROUNDS, MIN_SHOTS, practiceNext, type Area } from '../domain/practice'
import { analysable, sum, holedCount } from '../domain/stats'
import { SampleNote, Seg } from './bits'
import { useData } from './data'

const lost = (v: number) => (v >= 0 ? `${v.toFixed(2)} lost` : `${(-v).toFixed(2)} gained`)
const one = (v: number) => (Math.abs(v) < 0.05 ? '0.0' : v.toFixed(1).replace('-', '−'))
const Range = ({ a }: { a: Area }) => <>{a.shots} shots{a.shots > 1 && <>, likely {one(a.range[0])} to {one(a.range[1])} lost</>}</>

export function PracticePage() {
  const { rounds, tour, settings } = useData()
  const [n, setN] = useState(10)
  const { rounds: base, sample } = analysable(rounds)
  const used = base.slice(0, n || undefined)
  const p = practiceNext(used, tour, settings.targetHandicap, settings.shortGameCutoffYd)
  const losing = p.areas.filter((a) => a.lostPer18 > 0)
  const winning = p.areas.filter((a) => a.lostPer18 <= 0)
  const h = settings.currentHandicap
  return (
    <main>
      <h1>Practice next</h1>
      {sample && <SampleNote />}
      <p>Areas ranked by strokes lost per 18 holes against a <b>{settings.targetHandicap} handicap (estimated)</b>.</p>
      {h !== null && h <= MAX_HANDICAP && h > settings.targetHandicap && <p className="note">A {h} handicap typically averages about {averageScore(h).toFixed(1)}, and a {settings.targetHandicap} about {averageScore(settings.targetHandicap).toFixed(1)}. That is roughly {(averageScore(h) - averageScore(settings.targetHandicap)).toFixed(1)} strokes a round to find.</p>}
      {!p.areas.length ? <p>Finish a round to see what to work on.</p> : <>
        <Seg label="Rounds to include" value={n} options={[[5, 'Last 5'], [10, 'Last 10'], [20, 'Last 20'], [0, 'All']]} onChange={setN} />
        <p className="hint">{used.length} round{used.length === 1 ? '' : 's'}, {sum(used.map(holedCount))} holes.</p>
        {p.alsoTop.length > 0 && <p className="note warn"><b>The top spot is uncertain.</b> With an equally reasonable way of splitting the target between long and short game, the biggest loss would be: {p.alsoTop.join('; ')}.</p>}
        {!losing.length && <p>You are not losing strokes to your target in any area. Nice.</p>}
        <ol className="areas">{losing.map((a, i) => <li key={a.id}>
          <div className="area-head"><b>{a.label}</b><span className="num">{lost(a.lostPer18)}</span></div>
          <div className="meter" aria-hidden><i style={{ width: `${(100 * a.lostPer18) / losing[0]!.lostPer18}%` }} /></div>
          <small><Range a={a} /></small>
          {a.lowConfidence && <p className="low">Low confidence: {a.reason.toLowerCase()}</p>}
          {i < 3 && <p className="idea">Try: {a.idea}</p>}
        </li>)}</ol>
        {winning.length > 0 && <section><h2>Already at target</h2><ul className="list flat">{winning.map((a) => <li key={a.id}><span>{a.label}<small><Range a={a} />{a.lowConfidence ? '. Low confidence' : ''}</small></span><em>{lost(a.lostPer18)}</em></li>)}</ul></section>}
        <details><summary><span>How to read this</span></summary>
          <p>"Low confidence" means fewer than {MIN_SHOTS} shots or {MIN_ROUNDS} rounds, or a loss small enough to be normal ups and downs.</p>
          <p>The target baseline is an estimate. It starts from PGA Tour averages (2003–2010) and is raised until an 18-hole total matches the average score for that handicap. How those extra strokes split between parts of the game is an assumption.</p>
          <p>The practice ideas are general suggestions, not from your data.</p>
        </details>
      </>}
    </main>
  )
}
