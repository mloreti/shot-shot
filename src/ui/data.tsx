import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { db, loadAll } from '../db'
import { BUILT_IN_CSV, parseBenchmark, targetExpected, tourExpected, type Expected } from '../domain/benchmark'
import { DEFAULT_SETTINGS, type Club, type Course, type RoundData, type Settings } from '../domain/types'

interface Data {
  rounds: RoundData[]; clubs: Club[]; courses: Course[]; settings: Settings
  tour: Expected
  /** The baseline chosen in settings. Everything is recalculated from it on the fly. */
  expected: Expected
  baseline: string
  backupDue: boolean
}
const Ctx = createContext<Data | null>(null)
export const useData = () => useContext(Ctx)!

export function DataProvider({ children }: { children: ReactNode }) {
  const rounds = useLiveQuery(() => loadAll())
  const clubs = useLiveQuery(() => db.clubs.orderBy('sort').toArray())
  const courses = useLiveQuery(() => db.courses.toArray())
  const settings = useLiveQuery(async () => (await db.settings.get('settings')) ?? DEFAULT_SETTINGS)
  const due = useLiveQuery(async () => !!(await db.meta.get('backupDue')))
  const csv = settings?.benchmarkCsv ?? BUILT_IN_CSV
  const tour = useMemo(() => tourExpected(parseBenchmark(csv)), [csv])
  const target = settings?.targetHandicap ?? 0
  const mode = settings?.compareTo ?? 'target'
  const expected = useMemo(() => (mode === 'tour' ? tour : targetExpected(tour, target)), [tour, target, mode])
  if (!rounds || !clubs || !courses || !settings || due === undefined) return <p className="pad">Loading…</p>
  const baseline = mode === 'tour' ? 'PGA Tour 2003–2010' : `${target} handicap (estimated)`
  return <Ctx.Provider value={{ rounds, clubs, courses, settings, tour, expected, baseline, backupDue: due }}>{children}</Ctx.Provider>
}
