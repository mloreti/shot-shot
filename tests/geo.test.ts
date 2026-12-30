import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, test } from 'vitest'
import * as act from '../src/actions'
import { courseFile, makeBackup, parseBackup, parseCourseFile, restoreBackup } from '../src/backup'
import { ShotDb, deleteCourse, putCourse } from '../src/db'
import { bearing, centroid, courseHole, distanceYd, fromXY, greenCenter, holeYardage, inside, missFrom, orientLine, spotAt, toHole } from '../src/domain/geo'
import type { Course, Feature, FeatureKind, LatLng } from '../src/domain/types'

// A made-up place, not a real course
const O: LatLng = { lat: 40, lng: -100 }
const at = (x: number, y: number) => fromXY(O, { x, y })
const box = (kind: FeatureKind, x: number, y: number, w: number, h: number, hole: number | null = 1): Feature =>
  ({ id: `${kind}${x},${y}`, kind, hole, source: 'drawn', ring: [at(x - w, y - h), at(x + w, y - h), at(x + w, y + h), at(x - w, y + h)] })
export const course = (): Course => ({
  id: 'c', name: 'Made Up', tees: 'Blue', center: O, osmImportedAt: null, createdAt: '', updatedAt: '',
  holes: [{ number: 1, par: 4, yardageYd: null, line: [at(0, 0), at(0, 250), at(50, 400)] }, { number: 2, par: 3, yardageYd: 160, line: null }],
  features: [box('fairway', 0, 200, 20, 100), box('green', 50, 400, 12, 15), box('bunker', 70, 400, 6, 8), box('water', -60, 200, 20, 50), box('ob', 200, 200, 50, 300), box('trees', 40, 200, 10, 50)],
})
let n = 0
const open = () => new ShotDb(`geo-${n++}`)

describe('miss from the target line', () => {
  const start = at(10, 20)
  const dirs: [string, number][] = [['north', 0], ['east', 90], ['south', 180], ['west', 270], ['northeast', 45]]
  test.each(dirs)('aimed %s', (_, deg) => {
    const a = (deg * Math.PI) / 180
    // Forward and right of the shot, turned to the compass direction
    const place = (fwd: number, right: number) => at(10 + fwd * Math.sin(a) + right * Math.cos(a), 20 + fwd * Math.cos(a) - right * Math.sin(a))
    const target = place(150, 0)
    expect(Math.abs(((bearing(start, target) - deg + 540) % 360) - 180)).toBeLessThan(0.1)
    expect(missFrom(start, target, place(150, 12))).toEqual({ missRightYd: 12, missLongYd: 0 })
    expect(missFrom(start, target, place(150, -12))).toEqual({ missRightYd: -12, missLongYd: 0 })
    expect(missFrom(start, target, place(140, 0))).toEqual({ missRightYd: 0, missLongYd: -10 })
    expect(missFrom(start, target, place(165, 0))).toEqual({ missRightYd: 0, missLongYd: 15 })
    expect(missFrom(start, target, place(130, -25))).toEqual({ missRightYd: -25, missLongYd: -20 })
  })
  test('no direction when the target is the start', () => expect(missFrom(start, start, at(0, 0))).toBeNull())
})

describe('shapes', () => {
  test('distance matches a known length', () => {
    // One degree of latitude on a 6,371,008.8 m sphere is 111,195 m
    expect(distanceYd({ lat: 40, lng: -100 }, { lat: 41, lng: -100 }) * 0.9144).toBeCloseTo(111195.08, 1)
    expect(distanceYd(at(0, 0), at(300, 400))).toBeCloseTo(500, 0)
  })
  test('inside and middle', () => {
    const g = box('green', 50, 400, 12, 15).ring
    expect(inside(at(50, 400), g)).toBe(true)
    expect(inside(at(63, 400), g)).toBe(false)
    expect(distanceYd(centroid(g), at(50, 400))).toBeLessThan(0.1)
  })
  test('lies, with greens and bunkers on top of what surrounds them', () => {
    const c = course(), lie = (x: number, y: number) => spotAt(c, at(x, y))
    expect(lie(0, 200)).toEqual({ lie: 'fairway', hazard: null })
    expect(lie(50, 400)).toEqual({ lie: 'green', hazard: null })
    expect(lie(70, 400)).toEqual({ lie: 'sand', hazard: null })
    expect(lie(40, 200)).toEqual({ lie: 'recovery', hazard: null })
    expect(lie(-60, 200).hazard).toBe('water')
    expect(lie(200, 200).hazard).toBe('ob')
    expect(lie(0, 350)).toEqual({ lie: 'rough', hazard: null })
  })
  test('hole direction comes from the green', () => {
    const c = course(), line = c.holes[0]!.line!, g = [c.features[1]!.ring]
    expect(orientLine(line, g)).toEqual({ line, sure: true })
    expect(orientLine([...line].reverse(), g)).toEqual({ line, sure: true })
    expect(orientLine(line, [])).toEqual({ line, sure: false })
    // A green at both ends proves nothing
    expect(orientLine(line, [...g, box('green', 0, 0, 10, 10).ring]).sure).toBe(false)
  })
  test('yardage follows the bends, nine holes repeat as 10 to 18', () => {
    const c = course()
    expect(holeYardage(c.holes[0]!)).toBe(Math.round(250 + Math.hypot(50, 150)))
    expect(holeYardage(c.holes[1]!)).toBe(160)
    expect(courseHole(c, 3)!.number).toBe(1)
    expect(distanceYd(greenCenter(c, c.holes[0]!)!, at(50, 400))).toBeLessThan(0.1)
    expect(greenCenter(c, c.holes[1]!)).toBeNull()
  })
})

describe('rounds on a map', () => {
  async function start(d: ShotDb) {
    const c = course()
    await d.courses.add(c)
    const id = await act.createRound({ date: '2026-01-02', course: 'Made Up', tees: 'Blue', notes: '', first: 1, count: 3, map: c }, d)
    const hole = async () => (await d.holes.where({ roundId: id }).sortBy('number'))[0]!
    const shots = async () => d.shots.where({ holeId: (await hole()).id }).sortBy('order')
    await act.ensureTeeShot(await hole(), d)
    await act.placeStart(await hole(), (await shots())[0]!, at(0, 0), d)
    const hit = async (target: LatLng, finish: LatLng, lie: 'fairway' | 'rough' | 'green') => {
      const s = (await shots()).at(-1)!, from = s.order === 1 ? (await hole()).tee! : (await shots()).at(-2)!.finish!
      await act.nextShot(await hole(), s, { target, finish, ...missFrom(from, target, finish) }, lie, toHole(finish, at(50, 400), lie), d)
    }
    return { id, hole, shots, hit }
  }
  test('par and yardage come from the course', async () => {
    const d = open(), { id } = await start(d)
    const holes = await d.holes.where({ roundId: id }).sortBy('number')
    expect(holes.map((h) => [h.par, h.yardageYd])).toEqual([[4, 408], [3, 160], [4, 408]])
    const other = await act.createRound({ date: '2026-01-03', course: 'Made Up', tees: 'Red', notes: '', first: 1, count: 1, map: course() }, d)
    expect((await d.holes.where({ roundId: other }).first())!.yardageYd).toBeNull()
  })
  test('moving the pin updates mapped distances and undo puts them back', async () => {
    const d = open(), { id, hole, shots, hit } = await start(d)
    await hit(at(0, 250), at(10, 240), 'fairway')
    await hit(at(50, 400), at(50, 390), 'green')
    const before = await shots()
    expect(before.map((s) => s.startDistance)).toEqual([408, 165, 30])
    expect(before[0]).toMatchObject({ missRightYd: 10, missLongYd: -10 })
    await act.placePin(await hole(), at(50, 410), d)
    expect((await shots()).map((s) => s.startDistance)).toEqual([408, 175, 60])
    await act.undo(id, d)
    expect(await shots()).toEqual(before)
    expect((await hole()).pin).toBeNull()
  })
  test('a typed correction, a deleted shot and an added shot keep positions honest', async () => {
    const d = open(), { id, hole, shots, hit } = await start(d)
    await hit(at(0, 250), at(10, 240), 'fairway')
    await hit(at(50, 400), at(50, 370), 'rough')
    await act.editShot(await hole(), (await shots())[1]!, { startDistance: 150 }, d)
    expect((await shots())[0]!.finish).toBeNull()
    await act.undo(id, d)
    await act.editShot(await hole(), (await shots())[1]!, { club: '7 iron', startLie: 'fairway', startDistance: 165 }, d)
    expect((await shots())[0]!.finish).toEqual(at(10, 240))
    await act.deleteShot(await hole(), (await shots())[1]!, d)
    expect((await shots())[0]).toMatchObject({ finish: at(50, 370), missRightYd: 50, missLongYd: 120 })
    await act.insertAfter(await hole(), (await shots())[0]!, 'fairway', 165, d)
    const s = await shots()
    expect(s[0]).toMatchObject({ finish: null, missRightYd: null })
    expect(s[1]!.finish).toEqual(at(50, 370))
  })
  test('courses survive a backup, and deleting one keeps its rounds', async () => {
    const d = open(), { id, hit } = await start(d)
    await hit(at(0, 250), at(10, 240), 'fairway')
    const b = await makeBackup(d), e = open()
    await restoreBackup(parseBackup(JSON.stringify(b)), e)
    expect({ ...(await makeBackup(e)), exportedAt: '' }).toEqual({ ...b, exportedAt: '' })
    const bad = JSON.parse(JSON.stringify(b)); bad.courses[0].features[0].ring[0].lat = 'x'
    expect(() => parseBackup(JSON.stringify(bad))).toThrow(/course/)
    await deleteCourse('c', e)
    expect((await e.rounds.get(id))!.courseId).toBeNull()
    expect(await e.shots.count()).toBe(2)
  })
})

test('a course file opens on another phone and links rounds already entered there', async () => {
  const c = parseCourseFile(courseFile(course())), d = open()
  expect(c).toEqual(course())
  const round = await act.createRound({ date: '2026-01-02', course: ' made up', tees: '', notes: '', first: 1, count: 1 }, d)
  const id = await putCourse(c, d)
  expect((await d.rounds.get(round))!.courseId).toBe(id)
  expect(await putCourse({ ...c, tees: 'Red' }, d)).toBe(id) // replaces, never doubles
  expect(await d.courses.toArray()).toEqual([{ ...c, tees: 'Red', id }])
  expect(() => parseCourseFile('nope')).toThrow(/not a course file/)
  expect(() => parseCourseFile(courseFile({ ...course(), holes: [] }))).toThrow(/damaged/)
  const b = JSON.stringify(await makeBackup(d))
  expect(() => parseCourseFile(b)).toThrow(/full backup/)
  expect(() => parseBackup(courseFile(course()))).toThrow(/not a Shot Shot backup/)
})

test('a phone or backup from the first version upgrades without losing anything', async () => {
  const name = `old-${n++}`, old = new Dexie(name)
  old.version(1).stores({ rounds: 'id, date', holes: 'id, roundId', shots: 'id, roundId, holeId', clubs: 'id, sort', settings: 'id', undo: '++id, roundId', meta: 'key' })
  const round = { id: 'r', date: '2026-01-01', course: 'A', tees: '', notes: '', status: 'active', currentHole: 1, createdAt: '', finishedAt: null, isSample: false }
  const hole = { id: 'h', roundId: 'r', number: 1, par: 4, yardageYd: 400, status: 'open', pickupScore: null }
  const shot = { id: 's', roundId: 'r', holeId: 'h', order: 1, club: 'Driver', startLie: 'tee', startDistance: 400, startUnit: 'yd', penaltyStrokes: 0, gimme: false, shortSided: false, missRightYd: null, missLongYd: null, target: null, finish: null }
  await old.table('rounds').add(round); await old.table('holes').add(hole); await old.table('shots').add(shot)
  await old.table('undo').add({ roundId: 'r', currentHole: 1, holes: [hole], shots: [] })
  old.close()
  const d = new ShotDb(name)
  expect(await d.rounds.toArray()).toEqual([{ ...round, courseId: null }])
  expect(await d.holes.toArray()).toEqual([{ ...hole, tee: null, pin: null }])
  expect(await d.shots.toArray()).toEqual([shot])
  expect((await d.undo.toArray())[0]!.holes).toEqual([{ ...hole, tee: null, pin: null }])
  expect(await d.courses.count()).toBe(0)

  const { courses: _, ...v1 } = await makeBackup(open())
  const b = parseBackup(JSON.stringify({ ...v1, formatVersion: 1, rounds: [round], holes: [hole], shots: [shot] }))
  expect(b).toMatchObject({ formatVersion: 2, courses: [], rounds: [{ courseId: null }], holes: [{ tee: null, pin: null }] })
})
