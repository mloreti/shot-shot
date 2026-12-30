import { Seg } from './bits'

const AMOUNTS: [number, string][] = [5, 10, 15, 20, 30, 40].map((n) => [n, String(n)])
function Axis({ label, neg, mid, pos, value, onChange }: { label: string; neg: string; mid: string; pos: string; value: number | null; onChange: (v: number | null) => void }) {
  const side = value === null ? null : Math.sign(value)
  const size = Math.abs(value ?? 0) || 10
  return (
    <div>
      <Seg label={label} value={side} options={[[-1, neg], [0, mid], [1, pos]]} onChange={(s) => onChange(s === side ? null : s === 0 ? 0 : s * size)} />
      {side ? <Seg label={`${label} yards`} value={Math.abs(value!)} options={AMOUNTS} onChange={(a) => onChange(side * a)} /> : null}
    </div>
  )
}
export interface MissValue { missRightYd: number | null; missLongYd: number | null }
export const MissPicker = ({ value, onChange }: { value: MissValue; onChange: (v: MissValue) => void }) => (
  <div className="stack">
    <Axis label="Left or right of target" neg="Left" mid="On line" pos="Right" value={value.missRightYd} onChange={(missRightYd) => onChange({ ...value, missRightYd })} />
    <Axis label="Short or long of target" neg="Short" mid="Pin high" pos="Long" value={value.missLongYd} onChange={(missLongYd) => onChange({ ...value, missLongYd })} />
    <p className="hint">Yards from where you aimed, not from the flag. Tap a choice again to clear it.</p>
  </div>
)
export function missText({ missRightYd: r, missLongYd: l }: MissValue): string {
  const t = [r === null ? '' : r === 0 ? 'on line' : `${Math.abs(r)} ${r > 0 ? 'right' : 'left'}`, l === null ? '' : l === 0 ? 'pin high' : `${Math.abs(l)} ${l > 0 ? 'long' : 'short'}`]
  return t.filter(Boolean).join(', ')
}
