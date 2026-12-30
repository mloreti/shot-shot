import { db, holeV2, roundV2, type ShotDb } from './db'
import type { Expected } from './domain/benchmark'
import { parseBenchmark } from './domain/benchmark'
import { scoreRound } from './domain/stats'
import { CATEGORY_LABEL, FEATURE_KINDS, LIES, unitFor, type Club, type Course, type Hole, type LatLng, type RoundData, type Round, type Settings, type Shot } from './domain/types'

export interface Backup {
  app: 'shot-shot'
  formatVersion: 2
  exportedAt: string
  rounds: Round[]; holes: Hole[]; shots: Shot[]; clubs: Club[]; settings: Settings[]; courses: Course[]
}

export const makeBackup = (d: ShotDb = db): Promise<Backup> =>
  d.transaction('r', [d.rounds, d.holes, d.shots, d.clubs, d.settings, d.courses], async () => ({
    app: 'shot-shot' as const, formatVersion: 2 as const, exportedAt: new Date().toISOString(),
    rounds: await d.rounds.toArray(), holes: await d.holes.toArray(), shots: await d.shots.toArray(),
    clubs: await d.clubs.toArray(), settings: await d.settings.toArray(), courses: await d.courses.toArray(),
  }))

const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
const at = (p: unknown) => num((p as LatLng)?.lat) && num((p as LatLng)?.lng)
const courseOk = (c: Course) => typeof c?.name === 'string' && typeof c.tees === 'string' && at(c.center) && Array.isArray(c.holes) && c.holes.length > 0 && Array.isArray(c.features)
  && c.holes.every((h) => num(h.number) && num(h.par) && (h.yardageYd === null || num(h.yardageYd)) && (h.line === null || (Array.isArray(h.line) && h.line.length > 1 && h.line.every(at))))
  && c.features.every((f) => typeof f.id === 'string' && FEATURE_KINDS.includes(f.kind) && Array.isArray(f.ring) && f.ring.length > 2 && f.ring.every(at))

/** One course on its own, to move between phones or share */
export const courseFile = (course: Course) => JSON.stringify({ app: 'shot-shot', kind: 'course', formatVersion: 1, course })
export function parseCourseFile(text: string): Course {
  let f: { app?: string; kind?: string; formatVersion?: number; course?: Course }
  try { f = JSON.parse(text) as typeof f } catch { throw new Error('This is not a course file.') }
  if (f?.app !== 'shot-shot') throw new Error('This is not a course file.')
  if (f.kind !== 'course') throw new Error('This is a full backup, not a course. Restore it in Settings.')
  if (f.formatVersion !== 1) throw new Error('This course file was made by a newer version of the app.')
  if (!f.course || !courseOk(f.course)) throw new Error('This course file is damaged. Nothing was changed.')
  return f.course
}

/** Checks a file fully before anything on the phone is touched. */
export function parseBackup(text: string): Backup {
  let b: Backup
  try { b = JSON.parse(text) as Backup } catch { throw new Error('This file is not a Shot Shot backup.') }
  if (b?.app !== 'shot-shot' || (b as { kind?: string }).kind === 'course') throw new Error('This file is not a Shot Shot backup.')
  const version: number = b.formatVersion
  if (version !== 1 && version !== 2) throw new Error('This backup was made by a newer version of the app.')
  const bad = (what: string): never => { throw new Error(`The backup is damaged: ${what}. Nothing was changed.`) }
  if (version === 1) b.courses = []
  for (const k of ['rounds', 'holes', 'shots', 'clubs', 'settings', 'courses'] as const) {
    if (!Array.isArray(b[k])) bad(`${k} missing`)
    if (b[k].some((x) => typeof x?.id !== 'string')) bad(`${k} without an id`)
    if (new Set(b[k].map((x) => x.id)).size !== b[k].length) bad(`repeated ${k}`)
  }
  const roundIds = new Set(b.rounds.map((r) => r.id))
  const holes = new Map(b.holes.map((h) => [h.id, h]))
  if (b.rounds.some((r) => typeof r.date !== 'string' || typeof r.course !== 'string' || !['active', 'finished'].includes(r.status))) bad('a round is incomplete')
  if (b.holes.some((h) => !roundIds.has(h.roundId) || !num(h.par) || !num(h.number) || !['open', 'holed', 'pickup'].includes(h.status))) bad('a hole is incomplete')
  if (b.shots.some((s) => holes.get(s.holeId)?.roundId !== s.roundId || !LIES.includes(s.startLie) || !num(s.order) || !num(s.startDistance) || !num(s.penaltyStrokes) || s.startUnit !== unitFor(s.startLie))) bad('a shot is incomplete')
  if (b.settings.length !== 1 || b.settings[0]!.id !== 'settings' || !num(b.settings[0]!.targetHandicap) || !num(b.settings[0]!.shortGameCutoffYd)) bad('settings')
  if (b.settings[0]!.benchmarkCsv) parseBenchmark(b.settings[0]!.benchmarkCsv)
  const maybeAt = (p: unknown) => p === null || p === undefined || at(p)
  if (b.holes.some((h) => !maybeAt(h.tee) || !maybeAt(h.pin)) || b.shots.some((s) => !maybeAt(s.target) || !maybeAt(s.finish))) bad('a map position is wrong')
  if (!b.courses.every(courseOk)) bad('a course is incomplete')
  return version === 2 ? b : { ...b, formatVersion: 2, rounds: b.rounds.map(roundV2), holes: b.holes.map(holeV2) }
}

/** Replaces everything on this device with the backup, or changes nothing if it fails. */
export async function restoreBackup(b: Backup, d: ShotDb = db) {
  await d.transaction('rw', [d.rounds, d.holes, d.shots, d.clubs, d.settings, d.courses, d.undo], async () => {
    for (const t of [d.rounds, d.holes, d.shots, d.clubs, d.settings, d.courses, d.undo]) await t.clear()
    await d.rounds.bulkAdd(b.rounds); await d.holes.bulkAdd(b.holes); await d.shots.bulkAdd(b.shots)
    await d.clubs.bulkAdd(b.clubs); await d.settings.bulkAdd(b.settings); await d.courses.bulkAdd(b.courses)
  })
}

const cell = (v: unknown) => {
  let s = v === null || v === undefined ? '' : String(v)
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}` // stop spreadsheets running text as a formula
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

/** One row per shot. Strokes gained uses the baseline passed in. */
export function shotsCsv(rounds: RoundData[], e: Expected, cutoffYd: number, baseline: string): string {
  const head = ['date', 'course', 'tees', 'hole', 'par', 'yardage_yd', 'hole_status', 'pickup_score', 'shot', 'club', 'start_lie', 'start_distance', 'unit', 'penalty_strokes', 'gimme', 'short_sided', 'miss_right_yd', 'miss_long_yd', 'category', 'strokes_gained', 'baseline', 'sample']
  const out = [head.join(',')]
  for (const r of rounds) {
    const sg = new Map(scoreRound(r, e, cutoffYd).map((x) => [x.shot.id, x]))
    for (const { hole: h, shots } of r.holes) for (const s of shots) {
      const x = sg.get(s.id)
      out.push([r.round.date, r.round.course, r.round.tees, h.number, h.par, h.yardageYd, h.status, h.pickupScore, s.order, s.club, s.startLie, s.startDistance, s.startUnit,
        s.penaltyStrokes, s.gimme, s.shortSided, s.missRightYd, s.missLongYd, x ? CATEGORY_LABEL[x.category] : '', x ? Number(x.sg.toFixed(3)) : '', x ? baseline : '', r.round.isSample].map(cell).join(','))
    }
  }
  return out.join('\r\n') + '\r\n'
}

/** Shares on phones, downloads elsewhere. Resolves false if the user cancelled. */
export async function saveFile(name: string, text: string, type: string): Promise<boolean> {
  const file = new File([text], name, { type })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true } catch (err) {
      if ((err as Error).name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(file)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}
