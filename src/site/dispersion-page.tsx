import { StrictMode, useState, type MouseEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { ROUNDS } from '../data/rounds'
import { approaches, drives, fromFlag, median, yardage, YARDAGES, type Mark } from './dispersion'
import { NAMES } from './score'
import './update'
import './site.css'

const D = drives(ROUNDS), A = approaches(ROUNDS)
const wide = Math.max(...D.filter((m) => m.good).map((m) => Math.abs(m.right)))
const yd = (n: number) => `${Math.round(Math.abs(n))} yd`
const side = (m: Mark) => (Math.abs(m.right) < 0.5 ? '' : `${yd(m.right)} ${m.right < 0 ? 'left' : 'right'}`)
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1)
const driveText = (m: Mark) => [`~${yd(m.long)}`, side(m) ? `${side(m)} of the middle` : 'middle', m.good ? 'fairway' : 'missed the fairway'].join(', ')
const approachText = (m: Mark) => (m.ring ? `${yd(m.ring)} from the flag, side unknown` : [Math.abs(m.long) < 0.5 ? '' : `${yd(m.long)} ${m.long < 0 ? 'short' : 'long'}`, side(m)].filter(Boolean).join(', ')) + (m.good ? ', on the green' : ', missed the green')

/** Seen from behind the ball: x is yards right, y yards away. Same scale both ways. */
function Plot({ marks, box: [w, far, near], text, label, children }: { marks: Mark[]; box: [number, number, number]; text: (m: Mark) => string; label: string; children: React.ReactNode }) {
  const [at, setAt] = useState<Mark | null>(null), on = at && marks.includes(at) ? at : null, r = w / 50
  const pick = (e: MouseEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width - 0.5) * 2 * w, y = far - ((e.clientY - b.top) / b.height) * (far - near)
    const away = (m: Mark) => (m.ring ? Math.abs(Math.hypot(x, y) - m.ring) : Math.hypot(m.right - x, m.long - y))
    const best = [...marks].sort((a, c) => away(a) - away(c))[0]
    setAt(best && away(best) < w / 5 ? best : null)
  }
  return (
    <div className="plot">
      <svg viewBox={`${-w} ${-far} ${2 * w} ${far - near}`} role="img" aria-label={label} onClick={pick} onMouseMove={pick} style={{ fontSize: w / 13 }}>
        {children}
        {marks.map((m, i) => m.ring
          ? <circle key={i} className={`unknown ${m === on ? 'on' : ''}`} r={m.ring} strokeWidth={r * 0.55} strokeDasharray={`${r * 1.1} ${r}`} />
          : <circle key={i} className={`${m.good ? 'hit-it' : 'missed'} ${m === on ? 'on' : ''}`} cx={m.right} cy={-m.long} r={m === on ? r * 1.7 : r * 1.15} strokeWidth={r * 0.55} />)}
      </svg>
      <p className="picked" role="status">{on ? <><b>{on.what}, round {on.round}, hole {on.hole}</b>{text(on)}</> : 'Tap a shot for details.'}</p>
    </div>
  )
}
const Pick = <T extends string | number>({ label, options, value, set }: { label: string; options: [T, string][]; value: T; set: (v: T) => void }) => (
  <div className="seg many" role="group" aria-label={label}>{options.map(([k, t]) => <button key={k} aria-pressed={value === k} onClick={() => set(k)}>{t}</button>)}</div>
)
const Every = ({ marks, text, from }: { marks: Mark[]; text: (m: Mark) => string; from?: boolean }) => (
  <details><summary>Every shot</summary><ul className="shots">{marks.map((m) => <li key={`${m.round}-${m.hole}-${m.from}`}><b>{m.what}{from && `, ${m.from} yd`}</b><small>Round {m.round}, hole {m.hole}</small><span>{cap(text(m))}</span></li>)}</ul></details>
)

function Drives() {
  const [round, setRound] = useState(0), marks = D.filter((m) => !round || m.round === round)
  const miss = marks.filter((m) => !m.good), topped = miss.filter((m) => m.what.includes('topped')).length, left = miss.filter((m) => m.right < 0 && !m.what.includes('topped')).length, right = miss.length - left - topped
  return (
    <section>
      <h2>Driver</h2>
      <Pick label="Round" value={round} set={setRound} options={[[0, 'All'], ...ROUNDS.map((_, i): [number, string] => [ROUNDS.length - i, `Round ${ROUNDS.length - i}`])]} />
      <dl className="facts"><div><dt>Fairways</dt><dd>{marks.length - miss.length} of {marks.length}</dd></div><div><dt>Missed left</dt><dd>{left}</dd></div><div><dt>Missed right</dt><dd>{right}</dd></div>{topped > 0 && <div><dt>Topped</dt><dd>{topped}</dd></div>}<div><dt>Typical length</dt><dd>~{yd(median(marks.map((m) => m.long)))}</dd></div></dl>
      <Plot marks={marks} box={[70, 300, 85]} text={driveText} label={`${marks.length} drives: ${marks.length - miss.length} on the fairway, ${left} missed left, ${right} missed right${topped ? `, ${topped} topped` : ''}`}>
        <rect className="g-fairway" x={-wide} y={-300} width={wide * 2} height={215} />
        {[100, 150, 200, 250].map((y) => <g key={y}><line className="grid" x1={-70} x2={70} y1={-y} y2={-y} /><text x={-68} y={-y - 1.5}>{y}</text></g>)}
        {[-40, 40].map((x) => <text key={x} x={x} y={-87} textAnchor="middle">40 {x < 0 ? 'left' : 'right'}</text>)}
      </Plot>
      <p className="hint">Yards. Filled dots found the fairway, hollow ones missed. The band is as wide as your fairway hits spread. Spots come from a GPS watch, so allow about 10 yards.</p>
      <Every marks={marks} text={driveText} />
    </section>
  )
}

function Approaches() {
  const [at, setAt] = useState(0), marks = A.filter((m) => !at || yardage(m.from) === at), rings = marks.filter((m) => m.ring).length
  return (
    <section>
      <h2>Approach shots</h2>
      <Pick label="Yards to the flag" value={at} set={setAt} options={[[0, 'All'], ...YARDAGES.map((y): [number, string] => [y, `${y}`])]} />
      <Plot marks={marks} box={[50, 35, -108]} text={approachText} label={`${marks.length} approach shots around the flag, ${marks.filter((m) => m.good).length} on the green`}>
        <circle className="g-fairway" r={10} />
        {[-25, -50, -75, -100].map((y) => <g key={y}><line className="grid" x1={-50} x2={50} y1={-y} y2={-y} /><text x={-48.5} y={-y - 1.2}>{-y} short</text></g>)}
        <path className="cup" d="M-2 0h4M0 -2v4" />
      </Plot>
      <p className="hint">Yards from the flag, marked with a cross. The circle is 10 yards around it. Filled dots finished on the green, hollow ones missed.{rings > 0 && ` Dashed rings are ${NAMES[rings] ?? rings} shot${rings > 1 ? 's' : ''} on the green where only the distance is known, not the side.`}</p>
      <table className="fin cmp spread">
        <thead><tr><th scope="col">Yards</th><th scope="col">Shots</th><th scope="col">On the green</th><th scope="col">Typical miss</th></tr></thead>
        <tbody>{YARDAGES.map((y) => { const g = A.filter((m) => yardage(m.from) === y); return <tr key={y}><th scope="row">{y}</th><td>{g.length}</td><td>{g.filter((m) => m.good).length}</td><td><b>{g.length ? yd(median(g.map(fromFlag))) : ''}</b></td></tr> })}</tbody>
      </table>
      <p className="hint">Each row covers about 12 yards either side, and 200 goes up to 225. Typical miss is the middle distance from the flag: half finished closer. These are very few shots.</p>
      <Every marks={marks} text={approachText} from />
    </section>
  )
}

const missed = D.filter((m) => !m.good), lefts = missed.filter((m) => m.right < 0).length
createRoot(document.getElementById('root')!).render(<StrictMode>
  <main className="practice spreads">
    <div className="hero"><div className="wrap one">
      <nav className="all"><a href="../">All rounds</a><a href="../practice/">Practice</a></nav>
      <h1>Dispersion</h1>
      <p className="rule">{lefts * 2 > missed.length ? `${cap(NAMES[lefts] ?? `${lefts}`)} of ${NAMES[missed.length] ?? missed.length} missed fairways went left.` : 'Where shots finish.'}</p>
    </div></div>
    <div className="wrap cols"><Drives /><Approaches /></div>
  </main>
</StrictMode>)
