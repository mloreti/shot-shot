import { useEffect, useRef, type ReactNode } from 'react'
import { makeBackup, saveFile } from '../backup'
import { db, deleteRounds } from '../db'
import type { Rate } from '../domain/stats'
import type { Club, Lie, RoundData, Shot } from '../domain/types'
import { LIE_LABEL } from '../domain/types'
import { Icon } from './Icon'

export const signed = (n: number, digits = 2) => {
  const s = Math.abs(n).toFixed(digits)
  return Number(s) === 0 ? s : `${n > 0 ? '+' : '−'}${s}`
}
export const toPar = (n: number) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `−${-n}`)
export const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const showDate = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
export const from = (s: Pick<Shot, 'startLie' | 'startDistance' | 'startUnit'>) => `${LIE_LABEL[s.startLie]}, ${s.startDistance} ${s.startUnit}`
export const pct = (r: Rate) => (r.of ? `${Math.round((100 * r.made) / r.of)}%` : '–')

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="sheet-in">
        <header><h2>{title}</h2><button className="round" aria-label="Close" onClick={onClose}><Icon name="close" size={20} /></button></header>
        {children}
      </div>
    </dialog>
  )
}

export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T | null; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  )
}

/** Bar around a zero line. Blue gains to the right, red loses to the left. */
export function SgBar({ value, max }: { value: number; max: number }) {
  const w = Math.min(50, (Math.abs(value) / (max || 1)) * 50)
  return <div className="sgbar" aria-hidden><i className={value >= 0 ? 'gain' : 'loss'} style={{ width: `${w}%`, [value >= 0 ? 'left' : 'right']: '50%' }} /></div>
}

/** Strokes gained with a direction mark, so the meaning never rests on color alone */
export const Sg = ({ value, digits = 2 }: { value: number; digits?: number }) => {
  const text = signed(value, digits)
  const dir = /^[+−]/.test(text) ? (value > 0 ? 'up' : 'dn') : 'flat'
  return <span className={`sg ${dir}`}><i aria-hidden />{text}</span>
}
export const Back = ({ href, children }: { href: string; children: ReactNode }) => <a className="back" href={href}><Icon name="back" size={20} />{children}</a>

export async function backUpNow() {
  const b = await makeBackup()
  const ok = await saveFile(`shot-shot-backup-${localDate()}.json`, JSON.stringify(b), 'application/json')
  if (ok) await db.meta.delete('backupDue')
}
export const BackupReminder = () => (
  <div className="note act"><p><b>Back up your rounds.</b><small>They only exist on this device.</small></p><button className="small" onClick={() => void backUpNow()}>Back up now</button></div>
)
export const SampleNote = () => <p className="note"><b>Sample data</b><small>Made-up rounds. They stop counting once you finish a real one.</small></p>

export const END_LIES: Lie[] = ['fairway', 'rough', 'sand', 'recovery', 'green']
export const Swatch = ({ lie }: { lie: Lie }) => <i className={`swatch ${lie}`} aria-hidden />
export function ClubGrid({ clubs, value, onPick }: { clubs: Club[]; value: string | null; onPick: (c: string | null) => void }) {
  return (
    <div className="grid4">
      {clubs.map((c) => <button key={c.id} aria-pressed={c.name === value} onClick={() => onPick(c.name)}>{c.name}</button>)}
      <button aria-pressed={value === null} onClick={() => onPick(null)}>Skip</button>
    </div>
  )
}

/** Asks first, then deletes. Resolves true if the round is gone. */
export async function confirmDelete({ round, holes }: RoundData): Promise<boolean> {
  const played = holes.filter((h) => h.hole.status !== 'open' || h.shots.length > 1).length
  if (!confirm(`Delete this round at ${round.course || 'an unnamed course'}? ${played ? `${played} hole${played === 1 ? ' has' : 's have'} shots entered. ` : 'No shots are entered. '}This cannot be undone.`)) return false
  await deleteRounds([round.id])
  return true
}
