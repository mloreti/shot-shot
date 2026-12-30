import type { Club, RoundData, Shot } from './types'

/** Best first guess at the club, or null when there is nothing to go on. */
export function suggestClub(shot: Pick<Shot, 'startLie' | 'startDistance'>, par: number, clubs: Club[], rounds: RoundData[]): string | null {
  const has = (n: string) => clubs.find((c) => c.name.toLowerCase() === n.toLowerCase())?.name ?? null
  if (shot.startLie === 'green') return has('Putter')
  if (shot.startLie === 'tee' && par >= 4) return has('Driver')
  const usable = clubs.filter((c) => c.name.toLowerCase() !== 'putter' && !(shot.startLie !== 'tee' && c.name.toLowerCase() === 'driver'))
  const carries = usable.filter((c) => c.carryYd !== null).sort((a, b) => a.carryYd! - b.carryYd!)
  if (carries.length && shot.startDistance >= carries[0]!.carryYd! * 0.8) {
    return carries.reduce((a, b) => (Math.abs(b.carryYd! - shot.startDistance) < Math.abs(a.carryYd! - shot.startDistance) ? b : a)).name
  }
  // Otherwise: what you hit from the most similar distance before
  const group = (l: string) => (l === 'tee' ? 'tee' : l === 'sand' ? 'sand' : 'turf')
  const near = rounds.filter((r) => !r.round.isSample).flatMap((r) => r.holes.flatMap((h) => h.shots))
    .filter((s) => s.club && usable.some((c) => c.name === s.club) && s.startLie !== 'green' && group(s.startLie) === group(shot.startLie))
    .map((s) => ({ club: s.club!, gap: Math.abs(s.startDistance - shot.startDistance) }))
    .filter((s) => s.gap <= 15).sort((a, b) => a.gap - b.gap)
  return near[0]?.club ?? (shot.startDistance <= 50 ? has('SW') : null)
}
