import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { plan } from '../data/plan'
import { ROUNDS } from '../data/rounds'
import { byCategory, GROUPS, groupTotals, mistakes, scoreRound, signed, sum } from './score'
import { Sg } from './Sg'
import './site.css'

registerSW({ immediate: true })
const scored = ROUNDS.map((r) => scoreRound(r)), groups = groupTotals(scored), holes = sum(scored.map((r) => r.length))
const max = Math.max(...groups.map((g) => Math.abs(g.per9)))
/** Numbered across all courses, oldest first */
const label = (i: number) => <><a href={`../${ROUNDS[i]!.id}/`}>Round {ROUNDS.length - i}</a><small>{ROUNDS[i]!.course.name}, {ROUNDS[i]!.tees.toLowerCase()}</small></>

function Practice() {
  return (
    <main className="practice">
      <div className="hero"><div className="wrap one">
        <nav className="all"><a href="../">All rounds</a></nav>
        <h1>Practice</h1>
        <p className="where">From {ROUNDS.length} rounds, {holes} holes</p>
        <p className="rule">{plan.rule}</p>
      </div></div>
      <div className="wrap cols">
        <section className="plan">
          <h2>At the range</h2>
          <dl>{plan.range.map((x) => { const g = groups.find((y) => y.group === x.group); return (
            <div key={x.group}><dt>{GROUPS[x.group]}<b>{x.share}%</b></dt>{g && <dd className="hint">{g.shots} shots, {signed(g.per9)} per nine holes</dd>}<dd>{x.how}</dd></div>) })}</dl>
          {plan.why.map((x) => <p key={x} className="hint">{x}</p>)}
        </section>
        <section className="plan">
          <h2>On the course</h2>
          <ul>{plan.course.map((x) => <li key={x}>{x}</li>)}</ul>
          <h3>Next round</h3>
          <p>{plan.next}</p>
        </section>
      </div>
      <div className="wrap cols">
        <section>
          <h2>Where strokes go</h2>
          <p className="hint">Strokes gained or lost against a Tour player, per nine holes, over every round. Worst first.</p>
          <dl className="bars">{groups.map((g) => (
            <div key={g.group}><dt>{GROUPS[g.group]}<small>{g.shots} shots</small></dt><dd><span className="track"><i className={g.per9 < 0 ? 'down' : 'up'} style={{ width: `${(Math.abs(g.per9) / max) * 50}%` }} /></span><Sg v={g.per9} /></dd></div>
          ))}<div className="total"><dt>Total</dt><dd><span className="track" /><Sg v={sum(groups.map((g) => g.per9))} /></dd></div></dl>
        </section>
        <div>
          <section>
            <h2>Mistakes to cut</h2>
            <div className="scroll"><table className="fin cmp">
              <thead><tr><th scope="col">Round</th><th scope="col">Bad drives</th><th scope="col">Chunks</th><th scope="col">Three-putts</th></tr></thead>
              <tbody>{scored.map((r, i) => { const m = mistakes(r); return <tr key={ROUNDS[i]!.id}><th scope="row">{label(i)}</th><td>{m.drives}</td><td>{m.chunks}</td><td>{m.threePutts}</td></tr> })}</tbody>
            </table></div>
            <p className="hint">Bad drives were topped or had to be punched out. Chunks are the ones the player called chunks.</p>
          </section>
          <section>
            <h2>Round by round</h2>
            <div className="scroll"><table className="fin cmp">
              <thead><tr><th scope="col">Round</th><th scope="col">Tee</th><th scope="col">Approach</th><th scope="col">Short</th><th scope="col">Putting</th></tr></thead>
              <tbody>{scored.map((r, i) => { const c = byCategory(r), k = 9 / r.length; return <tr key={ROUNDS[i]!.id}><th scope="row">{label(i)}</th>{(['ott', 'approach', 'short', 'putting'] as const).map((x) => <td key={x}><Sg v={c[x] * k} /></td>)}</tr> })}</tbody>
            </table></div>
            <p className="hint">Against a Tour player, per nine holes. Short game is 50 yards and in.</p>
          </section>
        </div>
      </div>
      <div className="wrap"><p className="hint foot">The numbers come from every round on this site, including shots marked there as guesses. The priorities are a judgment and the drills are general coaching advice, not something the shot data proves. {holes < 54 && `${holes} holes is a small sample.`}</p></div>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><Practice /></StrictMode>)
