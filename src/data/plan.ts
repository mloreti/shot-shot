/**
 * What a coach would hand over: short. A judgment, so read it again after adding a round.
 *
 * Where the setup numbers come from (read December 2026). Ball counts and goals are this site's own.
 * - Towel: teachers put it 3 to 6 inches back. https://golf.com/instruction/approach-shots/use-towel-better-ball-striking-peter-kostis/
 *   and https://golf.com/instruction/approach-shots/using-towel-can-help-you-flush-iron-shots/
 * - Strike wedge: the maker's placement card. https://strikewedge.com/pages/owners
 * - 70% on the lead foot: https://www.performancegolf.com/blog/how-to-hit-your-golf-irons-pure-with-grant-horvat
 * - Mirror: https://eyelinegolf.com/pages/mirror-and-gate-drill
 * - Gate, about 5 inches ahead and just wider than the ball: https://golf.com/instruction/putting/four-tee-putting-drill-golf-video/
 */
export const plan = {
  cue: 'Brush the grass at the ball, not behind it.',
  session: [
    {
      what: 'Irons', minutes: 20, drill: '30 balls, from half swings to full.', goal: '8 of the last 10 clean',
      setup: ['Set the strike wedge this far behind the ball. No strike wedge? Use a towel, folded flat, at the same distance.'],
      table: [['4-iron', '6 in'], ['5-iron', '5½ in'], ['6- and 7-iron', '5 in'], ['8-iron to pitching wedge', '4½ in'], ['Gap and sand wedge', '4 in'], ['Lob wedge', '3½ in'], ['Chip', '3 in']],
      steps: [
        ['10 half swings', '8-iron, 70% of your weight on your left foot, start to finish.', '8 clean'],
        ['5 three-quarter swings', '8-iron, same 70%.', '4 clean'],
        ['5 full swings', '7-iron, normal stance, 80% effort. Get onto your left foot before you hit.', '4 clean'],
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
      what: 'Putts', minutes: 15, drill: '35 putts. Mirror, gate, then neither.', goal: '6 of 10 from 5 feet, 7 of 10 from 13',
      setup: ['Mirror: flat under the ball, on a straight 5-foot putt. Eyes over the ball or just inside it, shoulders square to the line.', 'Gate: 5 inches in front of the ball, just wider than the ball.'],
      steps: [
        ['5 with the mirror and gate', '5 feet. Check your eyes and shoulders before every putt.', ''],
        ['10 with the gate only', '5 feet. Roll it through without touching.', '8 through'],
        ['10 with neither', '5 feet. Change spots every putt. Count makes.', ''],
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
