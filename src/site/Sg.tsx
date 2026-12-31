import { signed } from './score'

/** Strokes gained, colored and signed */
export const Sg = ({ v, digits = 1 }: { v: number; digits?: number }) => <span className={`sg ${v > 0.05 ? 'up' : v < -0.05 ? 'down' : ''}`}>{signed(v, digits)}</span>
