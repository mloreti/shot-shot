import { expect, test } from 'vitest'
import { distanceYd, fromXY, lengthYd } from '../src/domain/geo'
import { findStops, readTrack, thin, type Fix } from '../tools/stops'

// A made-up walk: 60 s at the tee, 240 yd north, 40 s at the ball, then 100 yd east
const O = { lat: 40, lng: -100 }
const walk: Fix[] = []
const add = (t: number, x: number, y: number) => walk.push({ t, ...fromXY(O, { x, y }) })
for (let t = 0; t <= 60; t += 10) add(t, (t / 10) % 2, 0)
for (let t = 70; t < 240; t += 10) add(t, 0, (t - 60) * (240 / 180))
for (let t = 240; t <= 280; t += 10) add(t, 0, 240 + ((t / 10) % 2))
for (let t = 290; t <= 350; t += 10) add(t, (t - 280) * 1.4, 240)

test('finds where the walk stopped, and for how long', () => {
  const s = findStops(walk)
  expect(s).toHaveLength(2)
  expect(s[0]!.seconds).toBe(60)
  expect(s[1]!.seconds).toBe(40)
  expect(Math.abs(distanceYd(s[0]!, s[1]!) - 240)).toBeLessThan(3)
})
test('thins a path without losing its corners', () => {
  const t = thin(walk)
  expect(t.length).toBeLessThan(6)
  expect(Math.abs(lengthYd(t) - (240 + 98))).toBeLessThan(6)
})
test('reads Garmin details, skipping fixes without a position', () => {
  const d = { metricDescriptors: [{ key: 'directLongitude', metricsIndex: 0 }, { key: 'directTimestamp', metricsIndex: 1 }, { key: 'directLatitude', metricsIndex: 2 }], activityDetailMetrics: [{ metrics: [null, 1000, null] }, { metrics: [-100, 5000, 40] }, { metrics: [-100, 9000, 41] }] }
  expect(readTrack(d)).toEqual([{ t: 0, lat: 40, lng: -100 }, { t: 4, lat: 41, lng: -100 }])
  expect(() => readTrack({ ...d, metricDescriptors: [] })).toThrow(/no GPS/)
})
