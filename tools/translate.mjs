// Turns a public Garmin Connect link into a list of stops and a map to work from.
//   npm run translate -- <garmin link, or a saved details.json> <course id> [stop numbers of each tee, then of the last green]
// Everything lands in private/, which git ignores: the track has times and heart rate in it.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { runnerImport } from 'vite'

const [source, courseId, tees] = process.argv.slice(2)
if (!source || !courseId) { console.error('Usage: npm run translate -- <garmin link or details.json> <course id> [tee stops, e.g. 1,9,14]'); process.exit(1) }
mkdirSync('private', { recursive: true })

async function fetchDetails(link) {
  const id = link.match(/activity\/(\d+)/)?.[1]
  if (!id) throw new Error('No activity number in that link.')
  const { chromium } = await import('@playwright/test')
  const browser = await chromium.launch()
  try {
    // Opens the shared page like any visitor and keeps the track it loads. Private activities will not work.
    const page = await browser.newPage()
    const wait = page.waitForResponse((r) => r.url().includes(`/activity/${id}/details`) && r.ok(), { timeout: 30000 })
    const [res] = await Promise.all([wait, page.goto(`https://connect.garmin.com/modern/activity/${id}`, { waitUntil: 'domcontentloaded' })])
    const file = `private/${id}.json`
    writeFileSync(file, await res.text())
    return file
  } finally { await browser.close() }
}

const file = source.startsWith('http') ? await fetchDetails(source) : source
const { module: t } = await runnerImport('./tools/stops.ts', { configFile: false, logLevel: 'error' })
const { module: geo } = await runnerImport('./src/domain/geo.ts', { configFile: false, logLevel: 'error' })
const { course } = JSON.parse(readFileSync(`src/data/courses/${courseId}.json`, 'utf8'))
const track = t.readTrack(JSON.parse(readFileSync(file, 'utf8'))), stops = t.findStops(track)
console.table(t.describe(stops, course))

const xy = (p) => { const q = geo.toXY(course.center, p); return [q.x.toFixed(1), (-q.y).toFixed(1)] }
const all = [...track, ...course.features.flatMap((f) => f.ring)].map(xy).map((p) => p.map(Number))
const x0 = Math.min(...all.map((p) => p[0])) - 30, y0 = Math.min(...all.map((p) => p[1])) - 30, w = Math.max(...all.map((p) => p[0])) - x0 + 30, h = Math.max(...all.map((p) => p[1])) - y0 + 30
const FILL = { fairway: '#205645', green: '#4a8d77', tee: '#34705b', bunker: '#a39c78', water: '#2a5d70' }
writeFileSync('private/stops.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}" width="${Math.round(w * 2)}" font-family="sans-serif"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#0b2c22"/>
${course.features.map((f) => `<polygon fill="${FILL[f.kind] ?? '#2a5f4d'}" points="${f.ring.map((p) => xy(p).join()).join(' ')}"/>`).join('\n')}
<polyline fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.5" points="${track.map((p) => xy(p).join()).join(' ')}"/>
${stops.map((s, i) => { const [x, y] = xy(s); return `<circle cx="${x}" cy="${y}" r="4" fill="#fff"/><text x="${+x + 6}" y="${+y + 4}" font-size="13" fill="#fff" stroke="#0b2c22" stroke-width="3" paint-order="stroke">${i + 1}</text>` }).join('\n')}
</svg>`)
console.log(`${stops.length} stops. Map: private/stops.svg`)

if (tees) {
  const n = tees.split(',').map((k) => stops[Number(k) - 1])
  const walk = n.slice(0, -1).map((a, i) => t.thin(track.filter((p) => p.t >= a.at && p.t <= n[i + 1].at + (i === n.length - 2 ? 60 : 0))).map((p) => [+p.lat.toFixed(5), +p.lng.toFixed(5)]))
  writeFileSync('private/walk.json', walk.map((l) => JSON.stringify(l)).join(',\n'))
  console.log('Walk from each tee to the next: private/walk.json')
}
