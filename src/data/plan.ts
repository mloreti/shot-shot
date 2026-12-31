import type { Group } from '../site/score'

/**
 * What to work on next. The numbers beside it come from every round when the page loads, but the
 * priorities are a judgment: read them again after adding a round.
 */
export const plan: { rule: string; why: string[]; range: { group: Group; share: number; how: string }[]; course: string[]; next: string } = {
  rule: 'Before every iron and pitch, look at where the practice swing brushes the ground. Don’t hit until one brushes level with the ball or just past it.',
  why: [
    'Irons come first because they lost strokes in both rounds and the chunks are still there.',
    'Driver has lost the most, but about half of that came from two swings in round 2. If the next round looks the same, it moves to the top.',
  ],
  range: [
    { group: 'irons', share: 35, how: 'Pick a spot just ahead of the ball and swing through it. Use the strike wedge for no more than half the shots. Change club and target every ball, and hit from grass when possible.' },
    { group: 'pitches', share: 25, how: 'Hit to 30, 50 and 80 yards and note how far each one carries. The usual miss is long.' },
    { group: 'shortPutts', share: 20, how: '20 putts from 4 to 6 feet, moving around the hole. Then 10 from 20 to 40 feet, each to finish within 3 feet, to stop the three-putts.' },
    { group: 'driver', share: 20, how: 'Pick a fairway-width target. Count how many of 10 are in play, not how far they go.' },
  ],
  course: [
    'Brushed behind the ball? Get a little more weight forward or move the ball back slightly, then try again.',
    'Still behind after three tries? Take a shorter club, swing three-quarters and play to a safe spot.',
    'Over the ball, look at a blade of grass just in front of it, and go.',
    'Warm up with 10 to 15 balls, or 20 brush-the-grass swings. Both chunks in round 2 came on the first two holes.',
  ],
  next: 'For every iron, note where the practice swing brushed and whether the shot was clean or fat.',
}
