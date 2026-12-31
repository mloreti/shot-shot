/** What a coach would hand over: short. A judgment, so read it again after adding a round. */
export const plan = {
  cue: 'Brush the grass at the ball, not behind it.',
  session: [
    { what: 'Irons', minutes: 20, drill: '1 ball with the strike wedge, 3 without. New club each time.', goal: '8 of 10 clean' },
    { what: 'Pitches', minutes: 15, drill: '30, 50 and 80 yards, in turn.', goal: '7 of 10 not long' },
    { what: 'Putts', minutes: 15, drill: '20 from 5 feet, 10 from 30 feet.', goal: '12 made, 8 inside 3 feet' },
    { what: 'Driver', minutes: 10, drill: '10 balls at one target.', goal: '7 in play' },
  ],
  course: ['Practice swing. Look where it brushes.', 'Behind the ball? Swing again.', 'Pick a blade of grass in front of the ball. Go.'],
  /** The most allowed next round */
  targets: { drives: 1, chunks: 1, threePutts: 1 },
}
