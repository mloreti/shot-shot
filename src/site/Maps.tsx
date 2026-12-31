import { toXY, type XY } from '../domain/geo'
import type { FeatureKind, LatLng } from '../domain/types'
import type { Round } from '../data/rounds/types'
import { ll, type ScoredHole } from './score'

const ORDER: FeatureKind[] = ['fairway', 'water', 'tee', 'bunker', 'green']
type Project = (p: LatLng) => XY
const pts = (ring: LatLng[], to: Project) => ring.map((p) => { const { x, y } = to(p); return `${x.toFixed(1)},${y.toFixed(1)}` }).join(' ')
/** Read from the watch, which was not always next to the ball */
export const about = (yd: number) => `~${Math.round(yd / 5) * 5}`
const tone = (sg: number) => (sg > 0.05 ? 'up' : sg < -0.05 ? 'down' : 'even')
const Ground = ({ r, to }: { r: Round; to: Project }) => <g>{ORDER.flatMap((k) => r.course.features.filter((f) => f.kind === k).map((f) => <polygon key={f.id} className={`g-${k}`} points={pts(f.ring, to)} />))}</g>

const Walk = ({ r, to, w }: { r: Round; to: Project; w: number }) => <g>{r.walk.map((t, i) => <polyline key={i} className="walk" strokeWidth={w} strokeDasharray={`0 ${w * 2.6}`} points={pts(t.map(ll), to)} />)}</g>

/** Each full shot as a line. Putts are too short to draw at this scale, so the last line ends on the green. */
function legs(h: ScoredHole, to: Project) {
  const off = h.shots.filter((s) => s.spot), pin = to(h.pin)
  return off.map((s, i) => {
    const next = off[i + 1], a = to(s.spot!)
    let b = next ? to(next.spot!) : pin
    if (!next) {
      // The first putt starts this far from the hole, on the near side unless the ball ran past
      const ft = h.shots.find((x) => x.lie === 'green')!.distance, d = Math.hypot(pin.x - a.x, pin.y - a.y) || 1, k = ((h.hole.past ? 1 : -1) * ft) / 3 / d
      b = { x: pin.x + (pin.x - a.x) * k, y: pin.y + (pin.y - a.y) * k }
    }
    return { a, b, sg: s.sg, label: s.wentYd ?? (i > 0 && s.finish && !s.byWatch ? s.distance : null), placed: s.placed, yd: Math.hypot(b.x - a.x, b.y - a.y) }
  })
}

/** `plain` is a picture for the list of rounds; otherwise the hole numbers are links */
export function CourseMap({ r, round, plain }: { r: Round; round: ScoredHole[]; plain?: boolean }) {
  const o = r.course.center, to: Project = (p) => { const q = toXY(o, p); return { x: q.x, y: -q.y } }
  const all = [...round.flatMap((h) => [h.pin, ...h.shots.flatMap((s) => (s.spot ? [s.spot] : []))]), ...r.course.features.flatMap((f) => f.ring)].map(to)
  const x0 = Math.min(...all.map((p) => p.x)) - 40, x1 = Math.max(...all.map((p) => p.x)) + 40, y0 = Math.min(...all.map((p) => p.y)) - 30, y1 = Math.max(...all.map((p) => p.y)) + 40
  return (
    <svg className="map course" viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} {...(plain ? { 'aria-hidden': true } : { role: 'group', 'aria-label': 'Map of every hole with every full shot. Choose a hole number to jump to it.' })}>
      <Ground r={r} to={to} />
      <Walk r={r} to={to} w={4} />
      {round.map((h, i) => <g key={h.hole.number}>{legs(h, to).map((l, k) => <line key={k} className="trace" pathLength={1} style={{ animationDelay: `${i * 0.16 + k * 0.05}s` }} x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} />)}</g>)}
      {!plain && round.map((h) => { const t = to(h.shots[0]!.spot!); return (
        <a key={h.hole.number} href={`#hole-${h.hole.number}`} aria-label={`Hole ${h.hole.number}`}><circle className="hit" cx={t.x} cy={t.y} r={48} /><circle className="num" cx={t.x} cy={t.y} r={20} /><text className="num-t" x={t.x} y={t.y + 9}>{h.hole.number}</text></a>) })}
    </svg>
  )
}

export function HoleMap({ r, h }: { r: Round; h: ScoredHole }) {
  const tee = h.shots[0]!.spot!, g = toXY(tee, h.pin), a = Math.atan2(g.x, g.y)
  // Turned so the hole always plays up the page
  const to: Project = (p) => { const q = toXY(tee, p); return { x: q.x * Math.cos(a) - q.y * Math.sin(a), y: -(q.x * Math.sin(a) + q.y * Math.cos(a)) } }
  const ls = legs(h, to), ps = [...ls.flatMap((l) => [l.a, l.b]), to(h.pin)]
  const ys = ps.map((p) => p.y), xs = ps.map((p) => p.x), tall = Math.max(...ys) - Math.min(...ys), H = tall * 1.22, W = H * 0.8
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, u = H / 100, pin = to(h.pin)
  const mapped = r.course.features.some((f) => f.kind === 'fairway' && f.hole === h.hole.number) || h.hole.par === 3
  return (
    <svg className="map" viewBox={`${cx - W / 2} ${cy - H / 2} ${W} ${H}`} role="img" aria-label={`Hole ${h.hole.number}: ${ls.map((l) => `${l.label ?? about(l.yd)} yards`).join(', then ')}`}>
      <Ground r={r} to={to} />
      <Walk r={r} to={to} w={u * 0.7} />
      {ls.map((l, i) => <line key={i} className={`leg ${tone(l.sg)}`} strokeWidth={u * 0.9} strokeDasharray={l.placed ? `${u * 1.6} ${u * 1.4}` : undefined} x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} />)}
      <g className="flag" strokeWidth={u * 0.6}><line x1={pin.x} y1={pin.y} x2={pin.x} y2={pin.y - u * 7} /><path d={`M${pin.x} ${pin.y - u * 7}l${u * 4} ${u * 1.5}l${-u * 4} ${u * 1.5}z`} /></g>
      {ls.map((l, i) => <circle key={i} className={h.shots[i]!.placed ? 'ball placed' : 'ball'} strokeWidth={u * 0.7} cx={l.a.x} cy={l.a.y} r={u * 1.5} />)}
      {ls.map((l, i) => l.yd > H * 0.13 && <text key={i} className="yd" fontSize={u * 4.6} strokeWidth={u * 1.3} x={(l.a.x + l.b.x) / 2 + u * 2.6} y={(l.a.y + l.b.y) / 2 + u * 1.5}>{l.label ?? about(l.yd)} yd</text>)}
      {!mapped && <text className="unmapped" fontSize={u * 3.5} x={cx - W / 2 + u * 4} y={cy + H / 2 - u * 4}>Fairway not mapped yet</text>}
    </svg>
  )
}
