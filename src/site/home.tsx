import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { plan } from '../data/plan'
import { ROUNDS } from '../data/rounds'
import { NAMES, scoreRound, totals, versusPar } from './score'
import './update'
import './site.css'

const last = totals(scoreRound(ROUNDS[0]!))
const LINKS = [
  ['rounds', 'Rounds', `${ROUNDS.length} so far. Last one: ${last.score}, ${versusPar(last.toPar)}.`],
  ['dispersion', 'Dispersion', 'Where drives and approach shots finish.'],
  ['practice', 'Practice', `One hour, ${NAMES[plan.session.length]} drills.`],
] as const

createRoot(document.getElementById('root')!).render(<StrictMode>
  <main className="wrap list home"><header><h1>Shot Shot</h1></header>
    <nav>{LINKS.map(([to, name, line]) => <a key={to} href={`./${to}/`} aria-label={name} aria-describedby={`${to}-line`}><b>{name}</b><span id={`${to}-line`}>{line}</span></a>)}</nav>
  </main>
</StrictMode>)
