import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { ShotDb } from '../src/db'
import { greenCenter, lengthYd } from '../src/domain/geo'
import { LIBRARY, addFromLibrary } from '../src/library'

test.each(LIBRARY)('$name ships complete enough to use, and is added only once', async (l) => {
  const d = new ShotDb(`library-${l.name}`)
  const c = await addFromLibrary(l, d)
  expect(c).toMatchObject({ name: l.name, tees: l.tees })
  expect(c.holes).toHaveLength(l.holes)
  const mapped = c.holes.filter((h) => h.line)
  expect(l.note).toContain(`${mapped.length} of ${l.holes} holes mapped`)
  for (const h of mapped) {
    expect(greenCenter(c, h), `hole ${h.number} has a green`).toBeTruthy()
    // The traced line should agree with the club's own yardage, where there is one
    if (h.yardageYd) expect(Math.abs(lengthYd(h.line!) / h.yardageYd - 1), `hole ${h.number}`).toBeLessThan(0.02)
  }
  await addFromLibrary(l, d)
  expect(await d.courses.count()).toBe(1)
})
