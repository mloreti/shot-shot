/**
 * What a coach would hand over: short. A judgment, so read it again after adding a round.
 *
 * Where the setup numbers come from (read December 2026). Ball counts and goals are this site's own.
 * - Towel: teachers put it 3 to 6 inches back. https://golf.com/instruction/approach-shots/use-towel-better-ball-striking-peter-kostis/
 *   and https://golf.com/instruction/approach-shots/using-towel-can-help-you-flush-iron-shots/
 * - Strike wedge: a card in the box gives the distance for each club. https://strikewedge.com/products/strike-wedge
 * - 70% on the lead foot: https://www.performancegolf.com/blog/how-to-hit-your-golf-irons-pure-with-grant-horvat
 */
export const plan = {
  cue: 'Brush the grass at the ball, not behind it.',
  session: [
    {
      what: 'Irons', minutes: 20, drill: '30 balls, from half swings to full.', goal: '8 of the last 10 clean',
      setup: ['Strike wedge: use the distance on its card for your club. Closer for wedges, farther for long irons.', 'Or a towel: folded flat, near edge 4 inches behind the ball. That’s about a hand’s width.'],
      steps: [
        ['10 half swings', '70% of your weight on your left foot, start to finish.', '8 clean'],
        ['5 three-quarter swings', 'Same 70%.', '4 clean'],
        ['5 full swings', 'Normal stance, 80% effort. Get onto your left foot before you hit.', '4 clean'],
        ['10 full swings, no wedge or towel', 'New club and target every ball.', ''],
      ],
      back: 'Two fat in a row? Go back a step.', up: 'Start at the full swings.',
    },
    {
      what: 'Pitches', minutes: 15, drill: '25 balls at 30, 50 and 80 yards.', goal: '7 of the last 10 not long',
      setup: ['One wedge. Same tempo every time, only the length of the swing changes.'],
      steps: [
        ['5 to 30 yards', 'Hands to thigh height. Adjust until it lands right.', ''],
        ['5 to 50 yards', 'Hands to waist height.', ''],
        ['5 to 80 yards', 'Hands to chest height.', ''],
        ['10 mixed', 'New distance every ball.', ''],
      ],
      back: 'Going long? Shorten the backswing. Don’t slow down.', up: 'Use 40, 60 and 70 yards.',
    },
    {
      what: 'Putts', minutes: 15, drill: '20 from 5 feet, 10 from 13 feet.', goal: '12 made, then 7 of 10 in or just past',
      setup: ['Mark four spots 5 feet from the hole. No room all the way around? Use the spots you can.'],
      steps: [
        ['20 from 5 feet', 'Change spots every putt.', ''],
        ['10 from 13 feet', 'In the hole, or no more than 1 foot past. Short doesn’t count.', ''],
      ],
      back: 'Before you play: 5 putts from 30 feet on the course’s green. Stop each within 3 feet.', up: 'Move the 5-footers to 6 feet.',
    },
    {
      what: 'Driver', minutes: 10, drill: '3 easy, then 10 that count.', goal: '7 of 10 in play',
      setup: ['Pick two markers about 30 yards apart. That’s your fairway.'],
      steps: [
        ['3 easy swings', '70% effort.', ''],
        ['10 that count', 'Step back and pick your target every time. 80% effort.', ''],
      ],
      back: '', up: 'Make the fairway 25 yards.',
    },
  ],
  course: ['Practice swing. Look where it brushes.', 'Behind the ball? Swing again.', 'Pick a blade of grass in front of the ball. Go.'],
  /** The most allowed next round */
  targets: { drives: 1, chunks: 1, threePutts: 1 },
}
