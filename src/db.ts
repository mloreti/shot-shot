import Dexie, { type EntityTable } from 'dexie'
import { DEFAULT_SETTINGS, type Club, type Course, type Hole, type RoundData, type HoleData, type Round, type Settings, type Shot } from './domain/types'
import { sortShots } from './domain/sg'

/** Version 1 rounds and holes, from before courses had maps */
export const roundV2 = (r: Round): Round => ({ ...r, courseId: r.courseId ?? null })
export const holeV2 = (h: Hole): Hole => ({ ...h, tee: h.tee ?? null, pin: h.pin ?? null })

export interface UndoEntry { id: number; roundId: string; currentHole: number; holes: Hole[]; shots: Shot[] }
export interface Meta { key: string; value: string }

/** Never edit a released version. Add the next one with an .upgrade(). */
export class ShotDb extends Dexie {
  rounds!: EntityTable<Round, 'id'>
  holes!: EntityTable<Hole, 'id'>
  shots!: EntityTable<Shot, 'id'>
  clubs!: EntityTable<Club, 'id'>
  settings!: EntityTable<Settings, 'id'>
  courses!: EntityTable<Course, 'id'>
  /** Device-only: never part of a backup */
  undo!: EntityTable<UndoEntry, 'id'>
  meta!: EntityTable<Meta, 'key'>
  constructor(name = 'shot-shot') {
    super(name)
    this.version(1).stores({
      rounds: 'id, date', holes: 'id, roundId', shots: 'id, roundId, holeId',
      clubs: 'id, sort', settings: 'id', undo: '++id, roundId', meta: 'key',
    })
    this.version(2).stores({ courses: 'id' }).upgrade(async (tx) => {
      await tx.table<Round>('rounds').toCollection().modify((r, ref) => { ref.value = roundV2(r) })
      await tx.table<Hole>('holes').toCollection().modify((h, ref) => { ref.value = holeV2(h) })
      await tx.table<UndoEntry>('undo').toCollection().modify((u) => { u.holes = u.holes.map(holeV2) })
    })
    this.on('populate', () => {
      const names = ['Driver', '3 wood', '5 wood', 'Hybrid', '4 iron', '5 iron', '6 iron', '7 iron', '8 iron', '9 iron', 'PW', 'GW', 'SW', 'LW', 'Putter']
      this.clubs.bulkAdd(names.map((name, sort) => ({ id: `club-${sort}`, name, carryYd: null, sort })))
      this.settings.add({ ...DEFAULT_SETTINGS })
    })
  }
}
export const db = new ShotDb()
export const uid = () => crypto.randomUUID()

function groupBy<T>(xs: T[], key: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const x of xs) { const k = key(x); const g = m.get(k); if (g) g.push(x); else m.set(k, [x]) }
  return m
}

export function assemble(rounds: Round[], holes: Hole[], shots: Shot[]): RoundData[] {
  const byHole = groupBy(shots, (s) => s.holeId)
  const byRound = groupBy(holes, (h) => h.roundId)
  return rounds.map((round) => ({
    round,
    holes: (byRound.get(round.id) ?? []).sort((a, b) => a.number - b.number)
      .map((hole): HoleData => ({ hole, shots: sortShots(byHole.get(hole.id) ?? []) })),
  }))
}
export const loadAll = async (d: ShotDb = db) =>
  d.transaction('r', d.rounds, d.holes, d.shots, async () => assemble(await d.rounds.toArray(), await d.holes.toArray(), await d.shots.toArray()))

export async function deleteRounds(ids: string[], d: ShotDb = db) {
  await d.transaction('rw', d.rounds, d.holes, d.shots, d.undo, async () => {
    await d.rounds.bulkDelete(ids)
    for (const t of [d.holes, d.shots, d.undo]) await t.where('roundId').anyOf(ids).delete()
  })
}
export async function deleteSample(d: ShotDb = db) {
  await deleteRounds((await d.rounds.filter((r) => r.isSample).toArray()).map((r) => r.id), d)
}

/** Removes the map. Rounds played there keep their shots. */
export async function deleteCourse(id: string, d: ShotDb = db) {
  await d.transaction('rw', d.courses, d.rounds, async () => {
    await d.courses.delete(id)
    await d.rounds.filter((r) => r.courseId === id).modify({ courseId: null })
  })
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
export const courseNamed = async (name: string, d: ShotDb = db) => (await d.courses.toArray()).find((c) => sameName(c.name, name))
/** Adds a course, or replaces the one with the same name. Rounds entered under that name can use its map from now on. */
export async function putCourse(c: Course, d: ShotDb = db): Promise<string> {
  return d.transaction('rw', d.courses, d.rounds, async () => {
    const id = (await courseNamed(c.name, d))?.id ?? uid()
    await d.courses.put({ ...c, id })
    await d.rounds.filter((r) => !r.isSample && sameName(r.course, c.name)).modify({ courseId: id })
    return id
  })
}
