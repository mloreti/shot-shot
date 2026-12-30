import { parseCourseFile } from './backup'
import { db, putCourse, type ShotDb } from './db'
import type { Course } from './domain/types'

/** Courses that ship with the app, in the same format as a saved course file. Each loads only when it is added. */
export interface LibraryCourse { name: string; tees: string; holes: number; note: string; load: () => Promise<{ default: string }> }
export const LIBRARY: LibraryCourse[] = [
  { name: 'The Gate', tees: 'Back', holes: 9, note: '7 of 9 holes mapped, from a 2026 photo', load: () => import('./data/courses/the-gate.json?raw') },
]

export async function addFromLibrary(l: LibraryCourse, d: ShotDb = db): Promise<Course> {
  const c = parseCourseFile((await l.load()).default)
  return { ...c, id: await putCourse(c, d) }
}
