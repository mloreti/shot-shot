import { theGate } from './the-gate'
import { theGate2 } from './the-gate-2'
import { theGate3 } from './the-gate-3'
import type { Round } from './types'

/** Newest first. Each also needs a page: copy `the-gate/index.html` into a folder named after its id. */
export const ROUNDS: Round[] = [theGate3, theGate2, theGate]
