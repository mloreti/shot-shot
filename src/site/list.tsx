import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ROUNDS } from '../data/rounds'
import type { Round } from '../data/rounds/types'
import { CourseMap } from './Maps'
import { byCategory, costliest, scoreRound, signed, totals, versusPar } from './score'
import './update'
import './site.css'


const LOST = { ott: 'off the tee', approach: 'on approach shots', short: 'in the short game', putting: 'putting' } as const

function Card({ r }: { r: Round }) {
  const round = scoreRound(r), t = totals(round), [worst, lost] = costliest(byCategory(round))
  // Rounds at the same course are numbered, oldest first, because dates stay off the site
  const same = ROUNDS.filter((x) => x.course.name === r.course.name)
  return (
    <li><a className="card" href={`./${r.id}/`}>
      <CourseMap r={r} round={round} plain />
      <div>
        <h2>{r.course.name}<small>{same.length > 1 && `Round ${same.length - same.indexOf(r)}, `}{r.holes.length} holes, {r.tees.toLowerCase()} tees</small></h2>
        <p className="tot">{t.score}<small>{versusPar(t.toPar)}</small></p>
        <p className="line">{r.headline}</p>
        <p className="hint"><b>{signed(t.sg)}</b> strokes against a Tour player{lost < 0 && <>, <b>{signed(lost)}</b> of it {LOST[worst]}</>}</p>
      </div>
    </a></li>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode>
  <main className="wrap list"><header><p>Shot Shot</p><h1>Rounds</h1><nav className="to"><a className="to-plan" href="./practice/">Practice plan</a><a className="to-plan" href="./dispersion/">Shot dispersion</a></nav></header><ul>{ROUNDS.map((r) => <Card key={r.id} r={r} />)}</ul></main>
</StrictMode>)
