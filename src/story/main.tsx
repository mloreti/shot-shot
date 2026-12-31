import { StrictMode, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { WATCH } from '../data/rounds/the-gate'
import type { Category } from '../domain/types'
import { CourseMap, HoleMap } from './Maps'
import { byCategory, scoreRound, scratch, signed, sum, tour, type StoryScore } from './score'
import './story.css'

const CATS: [Category, string][] = [['ott', 'Off the tee'], ['approach', 'Approach'], ['short', 'Short game'], ['putting', 'Putting']]
const LIE = { tee: 'tee', fairway: 'fairway', rough: 'rough', sand: 'bunker', recovery: 'trees', green: 'green' } as const
const NAMES = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const Sg = ({ v, digits = 1 }: { v: number; digits?: number }) => <span className={`sg ${v > 0.05 ? 'up' : v < -0.05 ? 'down' : ''}`}>{signed(v, digits)}</span>

function Categories() {
  const [vs, setVs] = useState<'tour' | 'scratch'>('tour')
  const c = useMemo(() => ({ tour: byCategory(scoreRound(tour)), scratch: byCategory(scoreRound(scratch)) }), [])
  const max = Math.max(...Object.values(c.tour).concat(Object.values(c.scratch)).map(Math.abs)), now = c[vs]
  return (
    <section>
      <h2>Approach shots cost the most</h2>
      <div className="seg" role="group" aria-label="Compare with">{([['tour', 'Tour player'], ['scratch', 'Scratch (estimated)']] as const).map(([k, t]) => <button key={k} aria-pressed={vs === k} onClick={() => setVs(k)}>{t}</button>)}</div>
      <dl className="bars">{CATS.map(([k, name]) => (
        <div key={k}><dt>{name}</dt><dd><span className="track"><i className={now[k] < 0 ? 'down' : 'up'} style={{ width: `${(Math.abs(now[k]) / max) * 50}%` }} /></span><Sg v={now[k]} /></dd></div>
      ))}<div className="total"><dt>Total</dt><dd><span className="track" /><Sg v={sum(Object.values(now))} /></dd></div></dl>
      <p className="hint">Strokes gained or lost over nine holes. Short game is anything from 50 yards and in.</p>
    </section>
  )
}

function Finishes({ round }: { round: StoryScore[] }) {
  const rows = round.flatMap((h) => h.shots.flatMap((s, i) => (s.finish ? [{ ...s, hole: h.hole.number, next: h.shots[i + 1]! }] : []))).sort((a, b) => a.distance - b.distance)
  const wedges = rows.filter((r) => r.distance <= 80), long = wedges.filter((r) => r.finish === 'long'), lost = sum(long.map((r) => r.sg)), total = sum(round.map((h) => h.sg))
  return (
    <section>
      <h2>Inside 80 yards, {NAMES[long.length]} of {NAMES[wedges.length]} went long</h2>
      <p>Those {NAMES[long.length]} shots, from {long.map((r) => r.distance).sort((a, b) => b - a).join(', ').replace(/, (\d+)$/, ' and $1')} yards, cost about {Math.abs(lost).toFixed(1)} strokes. That is {Math.round((lost / total) * 100)}% of everything lost in the round.</p>
      <div className="scroll"><table className="fin">
        <thead><tr><th scope="col">From</th><th scope="col">Short or wide</th><th scope="col">On</th><th scope="col">Long</th><th scope="col">Gained</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={`${r.hole}-${r.distance}`} className={r === wedges[wedges.length - 1] ? 'cut' : ''}><th scope="row">{r.distance} yd<small>Hole {r.hole}</small></th>
            {(['short', 'on', 'long'] as const).map((z) => <td key={z} className={`z-${z}`}>{r.finish === z && <><i className="dot" /><small>{r.result?.replace(/^Missed (.)/, (_, c: string) => c.toUpperCase()) ?? (r.next.lie === 'green' ? `${r.next.distance} ft` : `${r.next.distance} yd left`)}</small></>}</td>)}
            <td><Sg v={r.sg} /></td></tr>
        ))}</tbody>
      </table></div>
      <p className="hint">Every shot played at a green, shortest first. Feet are the length of the first putt.</p>
    </section>
  )
}

function Watch() {
  return (
    <section>
      <h2>The watch, checked against the player</h2>
      <p>The watch measured to the middle of the green. The player knew the yardage to the flag. Where they differ, this page uses the player’s number.</p>
      <table className="fin cmp">
        <thead><tr><th scope="col">Shot</th><th scope="col">Watch</th><th scope="col">Player</th><th scope="col">Difference</th></tr></thead>
        <tbody>{WATCH.map((w) => <tr key={`${w.hole}${w.shot}`}><th scope="row">{w.shot}<small>Hole {w.hole}</small></th><td>{w.watchYd} yd</td><td><b>{w.playerYd} yd</b></td><td>{Math.abs(w.playerYd - w.watchYd)} yd</td></tr>)}</tbody>
      </table>
    </section>
  )
}

function HoleCard({ h }: { h: StoryScore }) {
  const off = h.shots.filter((s) => s.lie !== 'green'), putts = h.shots.filter((s) => s.lie === 'green'), over = h.score - h.hole.par
  return (
    <article className="hole" id={`hole-${h.hole.number}`}>
      <HoleMap h={h} />
      <div className="body">
        <header><h3>Hole {h.hole.number}<small>Par {h.hole.par}, {h.shots[0]!.distance} yd</small></h3><p className="score"><b>{h.score}</b><small>{over ? 'Bogey' : 'Par'}</small></p></header>
        <p>{h.hole.note}</p>
        <ol>{off.map((s, i) => { const n = h.shots[i + 1]!; return (
          <li key={i}><span>{s.what}{i > 0 && `, ${s.lie === 'fairway' && s.distance === 20 ? '60 ft' : `${s.distance} yd`}`}<small>{s.result ?? (n.lie === 'green' ? `To ${n.distance} ft` : `${n.distance} yd left, ${LIE[n.lie]}`)}{n.guess && !s.result ? '*' : ''}</small></span><Sg v={s.sg} digits={2} /></li>) })}
          <li><span>{putts.length === 1 ? 'One putt' : 'Two putts'}<small>From {putts[0]!.distance} ft</small></span><Sg v={sum(putts.map((s) => s.sg))} digits={2} /></li></ol>
        <p className="sumline"><span>Against a Tour player</span><Sg v={h.sg} digits={2} /></p>
      </div>
    </article>
  )
}

function Story() {
  const round = useMemo(() => scoreRound(tour), []), score = sum(round.map((h) => h.score)), par = sum(round.map((h) => h.hole.par))
  const total = sum(round.map((h) => h.sg)), greens = round.filter((h) => h.score - h.putts <= h.hole.par - 2).length
  const drives = round.filter((h) => h.hole.par > 3)
  const ten = round.filter((h) => h.shots.some((s) => s.lie === 'green' && s.distance === 10) && h.putts === 2).length
  return (
    <main>
      <div className="hero"><div className="wrap">
        <div className="lead">
          <p className="where">The Gate, nine holes</p>
          <p className="big">{score}<small>+{score - par}</small></p>
          <h1>The driver held up. The wedges flew long.</h1>
          <dl className="facts"><div><dt>Against a Tour player</dt><dd>{signed(total)}</dd></div><div><dt>Greens hit</dt><dd>{greens} of 9</dd></div><div><dt>Putts</dt><dd>{sum(round.map((h) => h.putts))}</dd></div></dl>
        </div>
        <figure><CourseMap round={round} /><figcaption>Solid lines are shots. The dotted line is the walk recorded by a GPS watch. Tap a number to jump to that hole.</figcaption></figure>
      </div></div>
      <div className="wrap cols"><Categories /><Finishes round={round} /></div>
      <div className="wrap"><section>
        <h2>Hole by hole</h2>
        <p className="key"><span><i className="up" />Gained strokes</span><span><i className="down" />Lost strokes</span><span><i />About even</span><span><i className="dots" />Walked, by GPS watch</span></p>
        <p className="hint">On approaches, the map shows the yards the player had to the flag. Lengths marked ~ come from the watch, so they are approximate.</p>
        <div className="holes">{round.map((h) => <HoleCard key={h.hole.number} h={h} />)}</div>
      </section></div>
      <div className="wrap cols">
        <div><section className="take"><h2>What to practice</h2>
          <p><b>Distance control from 30 to 80 yards.</b> Pick three distances, such as 30, 50 and 80, and learn a swing that carries each one. Long was the miss every time.</p>
          <p><b>Leave the driver alone.</b> {NAMES[drives.length]![0]!.toUpperCase() + NAMES[drives.length]!.slice(1)} drives lost only {Math.abs(byCategory(round).ott).toFixed(1)} strokes to a Tour player in total.</p>
          <p><b>Putting was steady.</b> No three-putts. Most of what it lost came from {NAMES[ten]} missed 10-footers.</p>
        </section><Watch /></div>
        <section className="how"><h2>How this was worked out</h2>
          <p>Drives come from where the watch stopped. It rode in the bag, which wasn’t always next to the ball, so drive lengths and the spots on the map are approximate. The layup, yardages into greens, chips and putts come from the player’s recap.</p>
          <p>Flag positions weren’t recorded. Apart from hole 3, each flag is drawn on the green where it matches the player’s yardage. Dashed lines and hollow dots were placed from the recap.</p>
          <p>* The lie or chip length wasn’t recorded. Lies were read from the map or assumed, and chips were set at 15 yards. The total barely depends on this, but the split between approach and short game could move by about 0.8.</p>
          <p>On hole 3 the flag was at the very back, so it is drawn there. The map makes that approach about 202 yards. The player had 218, which is used here.</p>
          <p>Strokes gained compares each shot with the Tour averages in Mark Broadie’s <cite>Every Shot Counts</cite>. The scratch comparison is this site’s own estimate. Nine holes is a small sample.</p>
          <p>Hole shapes were traced from the Collier County Property Appraiser’s 2026 aerial photo, taken before the course was finished. They are not a survey.</p>
          <p><a href="../">Shot Shot</a></p>
        </section>
      </div>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><Story /></StrictMode>)
