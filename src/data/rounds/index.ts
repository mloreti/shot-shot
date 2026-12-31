import { theGate } from './the-gate'
import { theGate2 } from './the-gate-2'
import type { Round } from './types'

/** Newest first. Each also needs a page: copy `the-gate/index.html` into a folder named after its id. */
export const ROUNDS: Round[] = [theGate2, theGate]

/** The newest round with a practice plan. Every page links to it. */
export const PLAN: Round | undefined = ROUNDS.find((r) => r.plan)
