/** Every change to a round goes through here, so each one is saved and can be undone. */
import { db, loadAll, uid, type ShotDb } from './db'
import { byNewest } from './domain/stats'
import { unitFor, type Hole, type Lie, type Round, type Shot } from './domain/types'

const UNDO_LIMIT = 60

export function newShot(hole: Hole, order: number, startLie: Lie, startDistance: number): Shot {
  return {
    id: uid(), roundId: hole.roundId, holeId: hole.id, order, club: null, startLie, startDistance, startUnit: unitFor(startLie),
    penaltyStrokes: 0, gimme: false, shortSided: false, missRightYd: null, missLongYd: null, target: null, finish: null,
  }
}

export async function createRound(
  o: { date: string; course: string; tees: string; notes: string; first: number; count: number }, d: ShotDb = db,
): Promise<string> {
  const id = uid()
  // Reuse pars and yardages from the last time this course and tee set was played
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  const past = (await loadAll(d)).filter((r) => !r.round.isSample && same(r.round.course, o.course) && same(r.round.tees, o.tees)).sort(byNewest)
  const known = (n: number) => past.flatMap((r) => r.holes).find((h) => h.hole.number === n && h.hole.yardageYd !== null)?.hole
  const round: Round = {
    id, date: o.date, course: o.course.trim(), tees: o.tees.trim(), notes: o.notes, status: 'active',
    currentHole: o.first, createdAt: new Date().toISOString(), finishedAt: null, isSample: false,
  }
  const holes = Array.from({ length: o.count }, (_, i): Hole => {
    const k = known(o.first + i)
    return { id: uid(), roundId: id, number: o.first + i, par: k?.par ?? 4, yardageYd: k?.yardageYd ?? null, status: 'open', pickupScore: null }
  })
  await d.transaction('rw', d.rounds, d.holes, async () => { await d.rounds.add(round); await d.holes.bulkAdd(holes) })
  return id
}

/** Runs a change with the round's previous state saved for undo. */
async function change(roundId: string, fn: () => Promise<void>, d: ShotDb) {
  await d.transaction('rw', d.rounds, d.holes, d.shots, d.undo, async () => {
    const round = await d.rounds.get(roundId)
    if (!round) return
    await d.undo.add({
      roundId, currentHole: round.currentHole,
      holes: await d.holes.where({ roundId }).toArray(), shots: await d.shots.where({ roundId }).toArray(),
    })
    const old = await d.undo.where({ roundId }).primaryKeys()
    if (old.length > UNDO_LIMIT) await d.undo.bulkDelete(old.slice(0, old.length - UNDO_LIMIT))
    await fn()
  })
}

export async function undo(roundId: string, d: ShotDb = db) {
  await d.transaction('rw', d.rounds, d.holes, d.shots, d.undo, async () => {
    const last = await d.undo.where({ roundId }).last()
    if (!last) return
    await d.holes.where({ roundId }).delete()
    await d.shots.where({ roundId }).delete()
    await d.holes.bulkAdd(last.holes)
    await d.shots.bulkAdd(last.shots)
    await d.rounds.update(roundId, { currentHole: last.currentHole })
    await d.undo.delete(last.id)
  })
}

/** After a hole is finished, move on if the next one has not been played. */
async function advance(d: ShotDb, hole: Hole) {
  const next = await d.holes.where({ roundId: hole.roundId }).filter((h) => h.number === hole.number + 1).first()
  if (next?.status === 'open') await d.rounds.update(hole.roundId, { currentHole: next.number })
}

const holeShots = (d: ShotDb, holeId: string) => d.shots.where({ holeId }).sortBy('order')

export const goToHole = (roundId: string, n: number, d: ShotDb = db) => d.rounds.update(roundId, { currentHole: n })

/** Sets par and yardage. The tee shot starts at the hole's yardage, so it follows along. */
export const setHole = (hole: Hole, par: number, yardageYd: number, d: ShotDb = db) =>
  change(hole.roundId, async () => {
    await d.holes.update(hole.id, { par, yardageYd })
    const [first] = await holeShots(d, hole.id)
    if (!first) await d.shots.add(newShot(hole, 1, 'tee', yardageYd))
    else if (first.startLie === 'tee') await d.shots.update(first.id, { startDistance: yardageYd })
  }, d)

/** Creates the tee shot on a hole whose yardage is already known. Not an undo step. */
export const ensureTeeShot = (hole: Hole, d: ShotDb = db) =>
  d.transaction('rw', d.holes, d.shots, async () => {
    const h = await d.holes.get(hole.id)
    if (h && h.status === 'open' && h.yardageYd !== null && !(await d.shots.where({ holeId: hole.id }).count())) {
      await d.shots.add(newShot(h, 1, 'tee', h.yardageYd))
    }
  })

export type ShotPatch = Partial<Pick<Shot, 'club' | 'penaltyStrokes' | 'gimme' | 'shortSided' | 'missRightYd' | 'missLongYd' | 'startLie' | 'startDistance'>>
const withUnit = (p: ShotPatch) => (p.startLie ? { ...p, startUnit: unitFor(p.startLie) } : p)

/** Saves the current shot and starts the next one where it finished. */
export const nextShot = (hole: Hole, shot: Shot, patch: ShotPatch, lie: Lie, distance: number, d: ShotDb = db) =>
  change(hole.roundId, async () => {
    await d.shots.update(shot.id, withUnit(patch))
    await d.shots.add(newShot(hole, shot.order + 1, lie, distance))
  }, d)

/** The current shot went in (or was conceded). */
export const holeOut = (hole: Hole, shot: Shot, patch: ShotPatch, d: ShotDb = db) =>
  change(hole.roundId, async () => {
    await d.shots.update(shot.id, withUnit(patch))
    await d.holes.update(hole.id, { status: 'holed', pickupScore: null })
    await advance(d, hole)
  }, d)

export const pickUp = (hole: Hole, score: number, d: ShotDb = db) =>
  change(hole.roundId, async () => {
    await d.holes.update(hole.id, { status: 'pickup', pickupScore: score })
    await advance(d, hole)
  }, d)

/** Continue a finished hole: the last shot did not go in after all. */
export const reopenHole = (hole: Hole, d: ShotDb = db) =>
  change(hole.roundId, async () => { await d.holes.update(hole.id, { status: 'open', pickupScore: null }) }, d)

/** Edits a shot. Its start is also the previous shot's finish, so both update together. */
export const editShot = (hole: Hole, shot: Shot, patch: ShotPatch, d: ShotDb = db) =>
  change(hole.roundId, async () => {
    await d.shots.update(shot.id, withUnit(patch))
    if (shot.order === 1 && patch.startDistance !== undefined && (patch.startLie ?? shot.startLie) === 'tee') {
      await d.holes.update(hole.id, { yardageYd: patch.startDistance })
    }
  }, d)

async function renumber(d: ShotDb, holeId: string) {
  const shots = await holeShots(d, holeId)
  await d.shots.bulkPut(shots.map((s, i) => ({ ...s, order: i + 1 })))
}

export const deleteShot = (hole: Hole, shot: Shot, d: ShotDb = db) =>
  change(hole.roundId, async () => {
    await d.shots.delete(shot.id)
    await renumber(d, hole.id)
  }, d)

/** Adds a forgotten shot after this one. */
export const insertAfter = (hole: Hole, shot: Shot, lie: Lie, distance: number, d: ShotDb = db) =>
  change(hole.roundId, async () => {
    await d.shots.add(newShot(hole, shot.order + 0.5, lie, distance))
    await renumber(d, hole.id)
  }, d)

export const finishRound = (roundId: string, d: ShotDb = db) =>
  d.transaction('rw', d.rounds, d.meta, async () => {
    const now = new Date().toISOString()
    await d.rounds.update(roundId, { status: 'finished', finishedAt: now })
    await d.meta.put({ key: 'backupDue', value: now })
  })
export const resumeRound = (roundId: string, d: ShotDb = db) => d.rounds.update(roundId, { status: 'active' })
