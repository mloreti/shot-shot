/** Keeping score while practicing. Pure: the page saves it on the phone and nowhere else. */
export interface Step {
  title: string
  how: string
  balls: number
  /** What the two buttons say */
  good: string
  bad: string
  /** Good ones needed before moving on */
  pass?: number
  /** Good ones wanted. These steps are the score. */
  goal?: number
  /** Called out one at a time, never the same twice in a row */
  calls?: string[]
}
export interface Drill { id: string; what: string; minutes: number; drill: string; goal: string; setup: string[]; table?: string[][]; steps: Step[]; tip: string; /** Two bad in a row means go back a step */ dropBack?: boolean; up: string; /** A test, not a drill: the steps take turns between these two */ versus?: [string, string] }
export interface Progress { step: number; shots: boolean[]; results: number[]; seed: number }
export interface Entry { drill: string; day: string; score: number; of: number; hit: boolean; /** Good ones for each side of a test */ versus?: [number, number] }
export interface Saved { now: Record<string, Progress>; log: Entry[] }

export const start = (seed: number): Progress => ({ step: 0, shots: [], results: [], seed })
export const good = (p: Progress) => p.shots.filter(Boolean).length
export const tap = (p: Progress, s: Step, ok: boolean): Progress => (p.shots.length < s.balls ? { ...p, shots: [...p.shots, ok] } : p)
export const undo = (p: Progress): Progress => ({ ...p, shots: p.shots.slice(0, -1) })
export const again = (p: Progress): Progress => ({ ...p, shots: [] })
export const next = (p: Progress): Progress => ({ ...p, step: p.step + 1, shots: [], results: [...p.results, good(p)] })
export const back = (p: Progress): Progress => ({ ...p, step: Math.max(0, p.step - 1), shots: [], results: p.results.slice(0, -1) })
/** Two bad in a row, with an easier step to go back to */
export const shouldDrop = (p: Progress, d: Drill) => !!d.dropBack && p.step > 0 && p.shots.length > 1 && !p.shots.at(-1) && !p.shots.at(-2)

/** The same list every time for one session, so a reload doesn't change the call */
export function call(calls: string[], seed: number, ball: number): string {
  let r = (seed % 2147483646) + 1, at = -1
  for (let i = 0; i <= ball; i++) {
    r = (r * 16807) % 2147483647
    at = at < 0 ? r % calls.length : (at + 1 + (r % (calls.length - 1))) % calls.length
  }
  return calls[at]!
}
export function finish(p: Progress, d: Drill, day: string): Entry {
  if (d.versus) {
    const side = (k: number) => p.results.filter((_, i) => i % 2 === k).reduce((a, x) => a + x, 0), versus: [number, number] = [side(0), side(1)]
    return { drill: d.id, day, score: versus[1], of: d.steps.reduce((a, s, i) => a + (i % 2 ? s.balls : 0), 0), hit: versus[1] - versus[0] >= CLEAR, versus }
  }
  const scored = d.steps.flatMap((s, i) => (s.goal ? [{ got: p.results[i] ?? 0, s }] : []))
  return { drill: d.id, day, score: scored.reduce((a, x) => a + x.got, 0), of: scored.reduce((a, x) => a + x.s.balls, 0), hit: scored.every((x) => x.got >= x.s.goal!) }
}
/** A smaller gap than this, out of 10, could easily be luck. A judgment, not a statistic. */
export const CLEAR = 3
export const verdict = ([a, b]: [number, number]): 'first' | 'second' | 'close' => (b - a >= CLEAR ? 'second' : a - b >= CLEAR ? 'first' : 'close')
export const history = (log: Entry[], drill: string) => log.filter((e) => e.drill === drill)
/** Goals hit in a row, counting back from the latest */
export const streak = (log: Entry[], drill: string) => { const h = history(log, drill).reverse(), miss = h.findIndex((e) => !e.hit); return miss < 0 ? h.length : miss }

/** Reads what was saved, dropping anything that no longer fits the plan */
export function restore(text: string | null, drills: Drill[]): Saved {
  try {
    const s = JSON.parse(text ?? '') as Saved
    const now = Object.fromEntries(Object.entries(s.now).filter(([id, p]) => {
      const d = drills.find((x) => x.id === id), step = d?.steps[p.step]
      return !!step && Array.isArray(p.shots) && p.shots.length <= step.balls && p.results.length === p.step && Number.isFinite(p.seed)
    }))
    return { now, log: s.log.filter((e) => typeof e.drill === 'string' && Number.isFinite(e.score) && Number.isFinite(e.of)) }
  } catch { return { now: {}, log: [] } }
}
