import { useEffect, useMemo, useState } from 'react'
import { PLAN } from '../data/rounds'
import type { Round, Shot } from '../data/rounds/types'
import type { Category } from '../domain/types'
import { about, CourseMap, HoleMap } from './Maps'
import { byCategory, costliest, NAMES, scoreRound, scratch, signed, sum, totals, tour, versusPar, type ScoredHole } from './score'

const CATS: [Category, string][] = [['ott', 'Off the tee'], ['approach', 'Approach'], ['short', 'Short game'], ['putting', 'Putting']]
const COST: Record<Category, string> = { ott: 'Tee shots', approach: 'Approach shots', short: 'The short game', putting: 'Putting' }
const RESULT: Record<number, string> = { [-2]: 'Eagle', [-1]: 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double' }
/** Yards left, with a ~ when only the watch measured them */
const yards = (s: Shot) => (s.byWatch ? about(s.distance) : `${s.distance}`)
const LIE = { tee: 'tee', fairway: 'fairway', rough: 'rough', sand: 'bunker', recovery: 'trees', green: 'green' } as const
const Sg = ({ v, digits = 1 }: { v: number; digits?: number }) => <span className={`sg ${v > 0.05 ? 'up' : v < -0.05 ? 'down' : ''}`}>{signed(v, digits)}</span>

function Categories({ r }: { r: Round }) {
  const [vs, setVs] = useState<'tour' | 'scratch'>('tour')
  const c = useMemo(() => ({ tour: byCategory(scoreRound(r, tour)), scratch: byCategory(scoreRound(r, scratch)) }), [r])
  const max = Math.max(...Object.values(c.tour).concat(Object.values(c.scratch)).map(Math.abs)), now = c[vs]
  return (
    <section>
      <h2>{COST[costliest(c.tour)[0]]} cost the most</h2>
      <div className="seg" role="group" aria-label="Compare with">{([['tour', 'Tour player'], ['scratch', 'Scratch (estimated)']] as const).map(([k, t]) => <button key={k} aria-pressed={vs === k} onClick={() => setVs(k)}>{t}</button>)}</div>
      <dl className="bars">{CATS.map(([k, name]) => (
        <div key={k}><dt>{name}</dt><dd><span className="track"><i className={now[k] < 0 ? 'down' : 'up'} style={{ width: `${(Math.abs(now[k]) / max) * 50}%` }} /></span><Sg v={now[k]} /></dd></div>
      ))}<div className="total"><dt>Total</dt><dd><span className="track" /><Sg v={sum(Object.values(now))} /></dd></div></dl>
      <p className="hint">Strokes gained or lost over {NAMES[r.holes.length] ?? r.holes.length} holes. Short game is anything from 50 yards and in.</p>
    </section>
  )
}

function Finishes({ round }: { round: ScoredHole[] }) {
  const rows = round.flatMap((h) => h.shots.flatMap((s, i) => (s.finish ? [{ ...s, hole: h.hole.number, next: h.shots[i + 1]! }] : []))).sort((a, b) => a.distance - b.distance)
  const wedges = rows.filter((r) => r.distance <= 80), long = wedges.filter((r) => r.finish === 'long'), lost = sum(long.map((r) => r.sg)), total = sum(round.map((h) => h.sg))
  return (
    <section>
      {long.length > 1 && long.length * 2 > wedges.length ? <>
        <h2>Inside 80 yards, {NAMES[long.length]} of {NAMES[wedges.length]} went long</h2>
        <p>Those {NAMES[long.length]} shots, from {long.map((r) => r.distance).sort((a, b) => b - a).join(', ').replace(/, (\d+)$/, ' and $1')} yards, cost about {Math.abs(lost).toFixed(1)} strokes. That is {Math.round((lost / total) * 100)}% of everything lost in the round.</p>
      </> : <h2>Every shot at a green</h2>}
      <div className="scroll"><table className="fin">
        <thead><tr><th scope="col">From</th><th scope="col">Short or wide</th><th scope="col">On</th><th scope="col">Long</th><th scope="col">Gained</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={`${r.hole}-${r.distance}`} className={r === wedges[wedges.length - 1] ? 'cut' : ''}><th scope="row">{yards(r)} yd<small>Hole {r.hole}</small></th>
            {(['short', 'on', 'long'] as const).map((z) => <td key={z} className={`z-${z}`}>{r.finish === z && <><i className="dot" /><small>{r.result?.replace(/^Missed (.)/, (_, c: string) => c.toUpperCase()) ?? (r.next.lie === 'green' ? `${r.next.distance} ft` : `${yards(r.next)} yd left`)}</small></>}</td>)}
            <td><Sg v={r.sg} /></td></tr>
        ))}</tbody>
      </table></div>
      <p className="hint">Every shot played at a green, shortest first. Feet are the length of the first putt.</p>
    </section>
  )
}

function Plan({ p }: { p: NonNullable<Round['plan']> }) {
  return (
    <section className="plan" id="plan">
      <h2>Practice plan</h2>
      <p className="rule">{p.rule}</p>
      <h3>At the range</h3>
      <dl>{p.range.map((x) => <div key={x.what}><dt>{x.what}<b>{x.share}%</b></dt><dd>{x.how}</dd></div>)}</dl>
      <h3>On the course</h3>
      <ul>{p.course.map((x) => <li key={x}>{x}</li>)}</ul>
      <h3>Track next round</h3>
      <p>{p.track}</p>
      <p className="hint">{p.basis} The drills are general coaching advice, not something the shot data proves.</p>
    </section>
  )
}

function Watch({ r }: { r: Round }) {
  return (
    <section>
      <h2>The watch, checked against the player</h2>
      <p>The watch measured to the middle of the green. The player knew the yardage to the flag. Where they differ, this page uses the player’s number.</p>
      <table className="fin cmp">
        <thead><tr><th scope="col">Shot</th><th scope="col">Watch</th><th scope="col">Player</th><th scope="col">Difference</th></tr></thead>
        <tbody>{r.watch.map((w) => <tr key={`${w.hole}${w.shot}`}><th scope="row">{w.shot}<small>Hole {w.hole}</small></th><td>{w.watchYd} yd</td><td><b>{w.playerYd} yd</b></td><td>{Math.abs(w.playerYd - w.watchYd)} yd</td></tr>)}</tbody>
      </table>
    </section>
  )
}

function HoleCard({ r, h }: { r: Round; h: ScoredHole }) {
  const off = h.shots.filter((s) => s.lie !== 'green'), putts = h.shots.filter((s) => s.lie === 'green'), over = h.score - h.hole.par
  return (
    <article className="hole" id={`hole-${h.hole.number}`}>
      <HoleMap r={r} h={h} />
      <div className="body">
        <header><h3>Hole {h.hole.number}<small>Par {h.hole.par}, {h.shots[0]!.distance} yd</small></h3><p className="score"><b>{h.score}</b><small>{RESULT[over] ?? versusPar(over)}</small></p></header>
        <p>{h.hole.note}</p>
        <ol>{off.map((s, i) => { const n = h.shots[i + 1]!; return (
          <li key={i}><span>{s.what}{i > 0 && `, ${s.lie === 'fairway' && s.distance === 20 ? '60 ft' : `${yards(s)} yd`}${s.guess && h.shots[i - 1]!.result ? `, ${LIE[s.lie]}*` : ''}`}<small>{s.result ?? (n.lie === 'green' ? `To ${n.distance} ft` : `${yards(n)} yd left, ${LIE[n.lie]}`)}{n.guess && !s.result ? '*' : ''}</small></span><Sg v={s.sg} digits={2} /></li>) })}
          {putts.length > 0 && <li><span>{NAMES[putts.length]![0]!.toUpperCase() + NAMES[putts.length]!.slice(1)} putt{putts.length > 1 && 's'}<small>From {putts[0]!.distance} ft</small></span><Sg v={sum(putts.map((s) => s.sg))} digits={2} /></li>}</ol>
        <p className="sumline"><span>Against a Tour player</span><Sg v={h.sg} digits={2} /></p>
      </div>
    </article>
  )
}

export function RoundPage({ r }: { r: Round }) {
  const round = useMemo(() => scoreRound(r), [r]), t = totals(round)
  // The page is drawn after it loads, so the browser can't find the linked section by itself.
  // Waits for the font, because text changes height when it arrives.
  useEffect(() => {
    if (location.hash) void document.fonts.ready.then(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }))
  }, [])
  return (
    <main>
      <div className="hero"><div className="wrap">
        <nav className="all"><a href="../">All rounds</a>{PLAN && <a href={PLAN === r ? '#plan' : `../${PLAN.id}/#plan`}>Practice plan</a>}</nav>
        <div className="lead">
          <p className="where">{r.course.name}, {NAMES[r.holes.length] ?? r.holes.length} holes, {r.tees.toLowerCase()} tees</p>
          <p className="big">{t.score}<small>{versusPar(t.toPar)}</small></p>
          <h1>{r.headline}</h1>
          <dl className="facts"><div><dt>Against a Tour player</dt><dd>{signed(t.sg)}</dd></div><div><dt>Greens hit</dt><dd>{t.greens} of {round.length}</dd></div><div><dt>Putts</dt><dd>{t.putts}</dd></div></dl>
        </div>
        <figure><CourseMap r={r} round={round} /><figcaption>Solid lines are shots. The dotted line is the walk recorded by a GPS watch. Tap a number to jump to that hole.</figcaption></figure>
      </div></div>
      <div className="wrap cols"><Categories r={r} /><Finishes round={round} /></div>
      <div className="wrap"><section>
        <h2>Hole by hole</h2>
        <p className="key"><span><i className="up" />Gained strokes</span><span><i className="down" />Lost strokes</span><span><i />About even</span><span><i className="dots" />Walked, by GPS watch</span></p>
        <p className="hint">On approaches, the map shows the yards the player had to the flag. Lengths marked ~ come from the watch, so they are approximate.</p>
        <div className="holes">{round.map((h) => <HoleCard key={h.hole.number} r={r} h={h} />)}</div>
      </section></div>
      <div className="wrap cols">
        <div><section className="take"><h2>What to practice</h2>
          {r.practice.map((p) => <p key={p.title}><b>{p.title}</b> {p.text}</p>)}
        </section>{r.plan && <Plan p={r.plan} />}<Watch r={r} /></div>
        <section className="how"><h2>How this was worked out</h2>
          <p>Drive lengths and the spots on the map come from where a GPS watch stopped, so they are approximate: it wasn’t always next to the ball. Yardages into greens, chips and putts come from the player’s recap.</p>
          <p>Flag positions weren’t recorded. Flags are drawn where they match the player’s yardage. Dashed lines and hollow dots were placed from the recap.</p>
          {r.notes.map((n) => <p key={n}>{n}</p>)}
          <p>Strokes gained compares each shot with PGA Tour averages from <a href="https://business.columbia.edu/sites/default/files-efs/pubfiles/4996/assessing_golfer_performance.full.pdf">Mark Broadie’s 2012 paper</a>. The scratch comparison is this site’s own estimate. {round.length < 18 && `${round.length} holes is a small sample.`}</p>
        </section>
      </div>
    </main>
  )
}
