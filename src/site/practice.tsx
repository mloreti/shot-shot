import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { plan } from '../data/plan'
import { ROUNDS } from '../data/rounds'
import { byCategory, GROUPS, groupTotals, mistakes, scoreRound, sum } from './score'
import { Sg } from './Sg'
import './site.css'

registerSW({ immediate: true })
const scored = ROUNDS.map((r) => scoreRound(r)), groups = groupTotals(scored), holes = sum(scored.map((r) => r.length))
const max = Math.max(...groups.map((g) => Math.abs(g.per9)))
/** Numbered across all courses, oldest first */
const label = (i: number) => <><a href={`../${ROUNDS[i]!.id}/`}>Round {ROUNDS.length - i}</a><small>{ROUNDS[i]!.course.name}, {ROUNDS[i]!.tees.toLowerCase()}</small></>

const now = mistakes(scored[0]!)
const COUNTS = [['drives', 'Bad drives'], ['chunks', 'Chunks'], ['threePutts', 'Three-putts']] as const

function Practice() {
  return (
    <main className="practice">
      <div className="hero"><div className="wrap one">
        <nav className="all"><a href="../">All rounds</a></nav>
        <h1>Practice</h1>
        <p className="rule">{plan.cue}</p>
      </div></div>
      <div className="wrap cols">
        <section>
          <h2>One hour</h2>
          <ol className="session">{plan.session.map((x) => <li key={x.what}><b>{x.what}</b><b>{x.minutes} min</b><span>{x.drill}</span><small>Goal: {x.goal}</small>
            <details><summary>How to do it</summary>
              {x.setup.map((t) => <p key={t}>{t}</p>)}
              {x.table && <table className="gaps"><tbody>{x.table.map(([club, back]) => <tr key={club}><th scope="row">{club}</th><td>{back}</td></tr>)}</tbody></table>}
              <ol className="steps">{x.steps.map(([title, how, pass]) => <li key={title}><span><b>{title}</b>{how}{pass && <em>Move on at {pass}.</em>}</span></li>)}</ol>
              {x.back && <p>{x.back}</p>}
              <p><b>Hit the goal two sessions in a row?</b> {x.up}</p>
            </details></li>)}</ol>
        </section>
        <div>
          <section>
            <h2>Every iron</h2>
            <ol className="steps">{plan.course.map((x) => <li key={x}>{x}</li>)}</ol>
          </section>
          <section>
            <h2>Next round</h2>
            <table className="fin cmp">
              <thead><tr><th scope="col" /><th scope="col">Last time</th><th scope="col">Goal</th></tr></thead>
              <tbody>{COUNTS.map(([k, name]) => <tr key={k}><th scope="row">{name}</th><td>{now[k]}</td><td><b>{plan.targets[k]}</b></td></tr>)}</tbody>
            </table>
          </section>
        </div>
      </div>
      <div className="wrap"><details className="numbers">
        <summary>The numbers, from {ROUNDS.length} rounds</summary>
        <p className="hint">Strokes against a Tour player, per nine holes. Some shots are guesses, and {holes} holes is a small sample.</p>
        <dl className="bars">{groups.map((g) => (
          <div key={g.group}><dt>{GROUPS[g.group]}</dt><dd><span className="track"><i className={g.per9 < 0 ? 'down' : 'up'} style={{ width: `${(Math.abs(g.per9) / max) * 50}%` }} /></span><Sg v={g.per9} /></dd></div>
        ))}</dl>
        <div className="scroll"><table className="fin cmp">
          <thead><tr><th scope="col">Round</th><th scope="col">Tee</th><th scope="col">Approach</th><th scope="col">Short</th><th scope="col">Putting</th></tr></thead>
          <tbody>{scored.map((r, i) => { const c = byCategory(r), k = 9 / r.length; return <tr key={ROUNDS[i]!.id}><th scope="row">{label(i)}</th>{(['ott', 'approach', 'short', 'putting'] as const).map((x) => <td key={x}><Sg v={c[x] * k} /></td>)}</tr> })}</tbody>
        </table></div>
      </details></div>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><Practice /></StrictMode>)
