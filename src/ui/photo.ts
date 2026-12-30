/** Draws county photo tiles onto the map's grid. Kept in memory only: nothing is saved for offline use. */
import { decode, load } from 'lerc'
import wasmUrl from 'lerc/lerc-wasm.wasm?url'
import { addProtocol } from 'maplibre-gl'
import { PHOTO_LAYERS, planTile, type PhotoLayer } from '../domain/imagery'

interface Source { bands: ArrayLike<number>[]; mask: Uint8Array | null; width: number }
const cache = new Map<string, Promise<Source | null>>()
let ready: Promise<void> | undefined

function sourceTile(l: PhotoLayer, level: number, row: number, col: number): Promise<Source | null> {
  const url = `${l.tileUrl}/${level}/${row}/${col}`
  const hit = cache.get(url)
  if (hit) { cache.delete(url); cache.set(url, hit); return hit }
  const job = (async () => {
    const r = await fetch(url, { signal: AbortSignal.timeout(20_000) })
    if (r.status === 404) return null
    if (!r.ok) throw new Error(`Photo server answered ${r.status}`)
    const buf = await r.arrayBuffer()
    if (!buf.byteLength) return null
    await (ready ??= load({ locateFile: () => wasmUrl }))
    const d = decode(buf)
    // Colors arrive either as separate bands or as one band with a depth of three
    const n = d.width * d.height
    const bands = d.pixels.length >= 3 ? d.pixels : [0, 1, 2].map((i) => d.pixels[0]!.subarray(i * n, (i + 1) * n))
    return { bands, mask: d.mask, width: d.width }
  })()
  cache.set(url, job)
  job.catch(() => cache.delete(url))
  if (cache.size > 160) cache.delete(cache.keys().next().value!)
  return job
}

export const PHOTO_TILE = 256
addProtocol('photo', async ({ url }, abort) => {
  const [id, z, x, y] = url.replace('photo://', '').split('/')
  const l = PHOTO_LAYERS.find((p) => p.id === id)!
  const p = planTile(l, Number(z), Number(x), Number(y), PHOTO_TILE)
  const img = new ImageData(PHOTO_TILE, PHOTO_TILE), px = img.data
  const jobs: Promise<void>[] = []
  for (let col = p.cols[0]; col <= p.cols[1]; col++) for (let row = p.rows[0]; row <= p.rows[1]; row++) {
    jobs.push(sourceTile(l, p.level, row, col).then((s) => {
      if (!s) return
      const [r, g, b] = s.bands as [ArrayLike<number>, ArrayLike<number>, ArrayLike<number>]
      for (let j = 0; j < PHOTO_TILE; j++) {
        const sy = Math.floor((l.originY - (p.top - (j + 0.5) * p.pixel)) / p.res) - row * 256
        if (sy < 0 || sy > 255) continue
        for (let i = 0; i < PHOTO_TILE; i++) {
          const sx = Math.floor((p.left + (i + 0.5) * p.pixel - l.originX) / p.res) - col * 256
          if (sx < 0 || sx > 255) continue
          const k = sy * s.width + sx, o = (j * PHOTO_TILE + i) * 4
          if (s.mask && !s.mask[k]) continue
          px[o] = r[k]!; px[o + 1] = g[k]!; px[o + 2] = b[k]!; px[o + 3] = 255
        }
      }
    }))
  }
  await Promise.all(jobs)
  abort.signal.throwIfAborted()
  return { data: await createImageBitmap(img) }
})
