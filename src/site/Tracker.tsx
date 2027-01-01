import { useEffect, useState, useSyncExternalStore } from 'react'
import { plan } from '../data/plan'
import { again, back, call, finish, good, history, next, restore, shouldDrop, start, streak, tap, undo, verdict, type Drill, type Progress, type Saved } from '../domain/session'

const KEY = 'shot-shot-practice', drills = plan.session, all = [...drills, plan.test]
const VERDICT = { second: 'It’s your setup. Use the driver setup.', first: 'Weight forward isn’t the problem.', close: 'Too close to call.' }
const NEXT = { second: 'Keep weight forward for your irons only.', first: 'Work on the strike wedge beside the ball.', close: 'The setup may not be the cause. Keep doing the driver drill.' }
let saved: Saved = restore(read(), all)
const watchers = new Set<() => void>()
function read() { try { return localStorage.getItem(KEY) } catch { return null } }
/** Saved on every tap, so a locked phone or a reload loses nothing */
function save(s: Saved) {
  saved = s
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private browsing: keep score until the page closes */ }
  watchers.forEach((f) => f())
}
const useSaved = () => useSyncExternalStore((f) => { watchers.add(f); return () => { watchers.delete(f) } }, () => saved)
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** The drill being tracked lives in the address, so the phone's back button leaves it */
export function useDrill(): Drill | undefined {
  const hash = useSyncExternalStore((f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, () => location.hash.slice(1))
  return all.find((d) => d.id === hash)
}

const How = ({ d, open }: { d: Drill; open?: boolean }) => (
  <details open={open}><summary>{open === undefined ? 'How to do it' : 'Setup'}</summary>
    {d.setup.map((t) => <p key={t}>{t}</p>)}
    {d.table && <table className="gaps"><tbody>{d.table.map(([club, gap]) => <tr key={club}><th scope="row">{club}</th><td>{gap}</td></tr>)}</tbody></table>}
    {open === undefined && <ol className="steps">{d.steps.map((s, i) => <li key={i}><span><b>{s.balls} balls: {s.title.toLowerCase()}</b>{s.how}{s.pass && <em>Move on at {s.pass}.</em>}</span></li>)}</ol>}
    {d.tip && <p>{d.tip}</p>}
    {open === undefined && d.up && <p><b>Hit the goal two sessions in a row?</b> {d.up}</p>}
  </details>
)

/** The list of drills, with today's progress */
export function Session() {
  const { now, log } = useSaved(), [copied, setCopied] = useState(false), day = today()
  const done = drills.flatMap((d) => { const e = history(log, d.id).filter((x) => x.day === day).at(-1); return e ? [{ d, e }] : [] })
  const share = async () => {
    const text = ['Practice', ...done.map(({ d, e }) => `${d.what}: ${e.score} of ${e.of}${e.hit ? ', goal hit' : ''}`)].join('\n')
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); setCopied(true) } } catch { /* closed the share sheet */ }
  }
  return (
    <>
      <p className="today" role="status">{done.length === drills.length ? 'All four done today.' : `${done.length} of ${drills.length} done today`}</p>
      <ol className="session">{drills.map((d) => {
        const h = history(log, d.id), t = done.find((x) => x.d === d), p = now[d.id], run = streak(log, d.id)
        return (
          <li key={d.id}><b>{d.what}{t && <span className="tick" aria-label="Done today"> ✓</span>}</b><b>{d.minutes} min</b><span>{d.drill}</span><small>Goal: {d.goal}</small>
            {h.length > 0 && <small className="past">Scores: {h.slice(-5).map((e) => e.score).join(', ')} of {h.at(-1)!.of}{run > 1 && `. ${run} goals in a row. ${d.up}`}</small>}
            <a className="go" href={`#${d.id}`}>{p ? `Keep going, step ${p.step + 1}` : t ? 'Go again' : 'Start'}<span className="sr"> {d.what}</span></a>
            <How d={d} /></li>)
      })}</ol>
      <TestCard d={plan.test} />
      {done.length > 0 && <button className="plain" onClick={() => void share()}>{copied ? 'Copied' : 'Share today’s scores'}</button>}
    </>
  )
}

/** Kept apart from the hour: it answers a question once */
function TestCard({ d }: { d: Drill }) {
  const { now, log } = useSaved(), last = history(log, d.id).at(-1)?.versus, p = now[d.id]
  return (
    <div className="session test"><div><b>{d.what}</b><b>{d.minutes} min</b><span>{d.drill}</span>
      {last && <small>{d.versus![0]} {last[0]}, {d.versus![1].toLowerCase()} {last[1]}, of 10. {VERDICT[verdict(last)]}</small>}
      <a className="go" href={`#${d.id}`}>{p ? `Keep going, step ${p.step + 1}` : last ? 'Test again' : 'Start'}<span className="sr"> {d.what}</span></a>
      <How d={d} /></div></div>
  )
}

/** One step at a time, one tap per ball */
export function Tracker({ d }: { d: Drill }) {
  const { now, log } = useSaved(), [ended, setEnded] = useState(false)
  const [fresh] = useState(() => start(Math.floor(Math.random() * 1e9)))
  const p = now[d.id] ?? fresh, s = d.steps[p.step]!
  const set = (x: Progress) => save({ ...saved, now: { ...saved.now, [d.id]: x } })
  useEffect(() => { scrollTo({ top: 0, behavior: 'instant' }) }, [p.step, ended])
  const leave = () => { location.hash = ''; }
  const h = history(log, d.id), last = h.at(-1)

  if (ended && last?.versus) {
    const v = verdict(last.versus)
    return (
      <main className="tracker"><div className="wrap">
        <p className="where">{d.what}</p>
        <div className="pair">{d.versus!.map((name, i) => <p key={name} className="count">{last.versus![i]}<small>of 10 center<br />{name}</small></p>)}</div>
        <h1>{VERDICT[v]}</h1>
        <p className="how" role="status">{NEXT[v]}</p>
        <div className="end"><a className="go" href="#driver-strike">Next: Driver</a><button className="plain" onClick={leave}>Done</button></div>
      </div></main>
    )
  }
  if (ended && last) {
    const best = Math.max(...h.slice(0, -1).map((e) => e.score), 0), run = streak(log, d.id), rest = drills.filter((x) => !log.some((e) => e.drill === x.id && e.day === today()))
    return (
      <main className="tracker"><div className="wrap">
        <p className="where">{d.what}</p>
        <p className="count" role="status">{last.score}<small>of {last.of}</small></p>
        <h1>{last.hit ? 'Goal hit.' : 'Not yet.'}{h.length > 1 && last.score > best && ' New best.'}</h1>
        <p className="how">{last.hit ? (run > 1 ? `${run} in a row. Next time: ${d.up}` : 'Do it again next session to level up.') : `Goal: ${d.goal}.`}</p>
        <div className="end">
          {rest[0] ? <a className="go" href={`#${rest[0].id}`}>Next: {rest[0].what}</a> : <p className="how">That’s the hour.</p>}
          <button className="plain" onClick={leave}>Done</button>
        </div>
      </div></main>
    )
  }

  const got = good(p), left = s.balls - p.shots.length, over = left === 0, need = s.pass ?? 0, final = p.step === d.steps.length - 1
  const best = Math.max(0, ...h.map((e) => e.score))
  const move = () => {
    if (!final) return set(next(p))
    const { [d.id]: _, ...others } = saved.now
    save({ now: others, log: [...saved.log, finish(next(p), d, today())] })
    setEnded(true)
  }
  return (
    <main className="tracker"><div className="wrap">
      <nav><button className="plain" onClick={leave}>Close</button><span>{d.what}, step {p.step + 1} of {d.steps.length}</span></nav>
      <h1>{s.title}</h1>
      <p className="how">{s.how}</p>
      {s.calls && !over && <p className="call" aria-live="polite">{call(s.calls, p.seed + p.step, p.shots.length)}</p>}
      <p className="count" role="status">{got}<small>of {over ? s.balls : p.shots.length || s.balls}{!over && p.shots.length > 0 && `, ${left} to go`}</small></p>
      <p className="dots" aria-hidden="true">{Array.from({ length: s.balls }, (_, i) => <i key={i} className={i < p.shots.length ? (p.shots[i] ? 'in' : 'out') : ''} />)}</p>
      <p className="target">{s.goal ? `Goal ${s.goal}` : s.pass ? `Move on at ${s.pass}` : d.versus ? 'Same swing, same effort' : 'Warm-up'}{final && !d.versus && best > 0 && `. Your best session: ${best}`}</p>
      <div className="taps">
        {over ? <>
          {got >= need ? <button className="yes" onClick={move}>{final ? 'Finish' : 'Next step'}</button> : <><button className="yes" onClick={() => set(again(p))}>Do it again</button><button className="no" onClick={move}>Move on anyway</button></>}
        </> : <>
          <button className="no" onClick={() => set(tap(p, s, false))}>{s.bad}</button><button className="yes" onClick={() => set(tap(p, s, true))}>{s.good}</button>
        </>}
      </div>
      <div className="more">
        {shouldDrop(p, d) && !over ? <button className="plain" onClick={() => set(back(p))}>Two in a row. Go back a step</button> : <span />}
        {p.shots.length > 0 && <button className="plain" onClick={() => set(undo(p))}>Undo</button>}
      </div>
      <How d={d} open={p.step === 0 && p.shots.length === 0} />
    </div></main>
  )
}
