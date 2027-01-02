import type { Drill } from '../domain/session'

/**
 * What a coach would hand over: short. A judgment, so read it again after adding a round.
 *
 * Where the setup numbers come from (read December 2026). Ball counts and goals are this site's own.
 * - Towel: teachers put it 3 to 6 inches back. https://golf.com/instruction/approach-shots/use-towel-better-ball-striking-peter-kostis/
 *   and https://golf.com/instruction/approach-shots/using-towel-can-help-you-flush-iron-shots/
 * - Strike wedge: the maker's placement card. https://strikewedge.com/pages/owners
 * - 70% on the lead foot: https://www.performancegolf.com/blog/how-to-hit-your-golf-irons-pure-with-grant-horvat
 * - Mirror: https://eyelinegolf.com/pages/mirror-and-gate-drill
 * - Tour make rates, 70% from 6 feet, 53% from 8 and about 41% from 10: https://pgatour.com/stats/stat.344.html,
 *   https://golf.com/instruction/putting/pga-tour-putting-make-percentages-distance/ and https://pgatour.com/stats/stat.348.html
 * - Gate, about 5 inches ahead and just wider than the ball: https://golf.com/instruction/putting/four-tee-putting-drill-golf-video/
 * - Driver, something inside the ball to miss: https://golftec.com/blog-posts/fix-my-fault-eliminate-toe-hits
 * - Strike wedge beside the ball for the toe, in front of it for the driver: the maker's pictures, https://strikewedge.com/pages/owners
 * - In front, about a foot: https://golf.com/instruction/driving/how-use-headcover-hit-longer-higher-drives/ (18 inches) and others
 * - Driver setup: https://golfmonthly.com/videos/golf-swing-tips/weight-distribution-in-the-golf-swing
 * - Foot spray: https://golfmonthly.com/tips/how-to-hit-your-driver-out-the-middle-and-find-more-fairways
 * - Ball toward the heel: https://golf.com/instruction/10-fixes-stop-hitting-toe-golf-club/
 */
/** For a net: nothing here needs to see where the ball goes */
const session: Drill[] = [
  {
    id: 'irons', what: 'Irons', minutes: 10, drill: '20 balls, from half swings to full.', goal: '8 of the last 10 clean',
    setup: ['Set the strike wedge this far behind the ball. No strike wedge? Use a towel, folded flat, at the same distance.'],
    table: [['4-iron', '6 in'], ['5-iron', '5½ in'], ['6- and 7-iron', '5 in'], ['8-iron to pitching wedge', '4½ in'], ['Gap and sand wedge', '4 in'], ['Lob wedge', '3½ in'], ['Chip', '3 in']],
    steps: [
      { title: 'Half swings', how: '8-iron, 70% of your weight on your left foot, start to finish.', balls: 5, pass: 4, good: 'Clean', bad: 'Fat' },
      { title: 'Full swings', how: '7-iron, normal stance, 80% effort. Get onto your left foot before you hit.', balls: 5, pass: 4, good: 'Clean', bad: 'Fat' },
      { title: 'Full swings, no wedge or towel', how: 'New club every ball. Step away in between.', balls: 10, goal: 8, good: 'Clean', bad: 'Fat', calls: ['6-iron', '7-iron', '8-iron', '9-iron', 'Pitching wedge'] },
    ],
    tip: 'Two fat in a row? Go back a step.', dropBack: true, up: 'Start at the full swings.',
  },
  {
    id: 'driver-round', what: 'Driver', minutes: 20, drill: 'Warm up, then play a full round of drives.', goal: '11 of 14 in the center',
    setup: ['Ball inside your left heel, weight even, upper body tilted slightly back.', 'Spray the face with foot spray. Check the mark after every ball and wipe it off.', 'No strike wedge? Use a headcover in the same spots.'],
    steps: [
      { title: 'Strike wedge beside the ball', how: 'On your side, wall piece on, so your driver just clears it. Clip it and you pulled in. 70% effort.', balls: 5, pass: 4, good: 'Center', bad: 'Toe or clip' },
      { title: 'Strike wedge in front', how: 'Flat, a foot past the ball, thin end toward you. Swing up over it. 80% effort.', balls: 5, pass: 4, good: 'Center', bad: 'Toe or clip' },
      { title: 'A round of drives', how: 'No strike wedge. One smooth swing, 80% effort, same every time. Step away and do your full routine.', balls: 14, goal: 11, good: 'Center', bad: 'Toe or heel' },
    ],
    tip: 'Still off the toe? Start with the ball a little toward the heel.', dropBack: true, up: 'Skip the first step.',
  },
  {
    id: 'pitch-contact', what: 'Pitches', minutes: 10, drill: '25 balls at three swing heights.', goal: '8 of the last 10 clean',
    setup: ['Strike wedge 4 inches behind the ball for a gap or sand wedge. Same tempo every time, only the height changes.'],
    steps: [
      { title: 'Thigh high', how: 'Hands to your thigh, back and through.', balls: 5, pass: 4, good: 'Clean', bad: 'Fat' },
      { title: 'Waist high', how: 'Hands to your waist.', balls: 5, pass: 4, good: 'Clean', bad: 'Fat' },
      { title: 'Chest high', how: 'Hands to your chest.', balls: 5, pass: 4, good: 'Clean', bad: 'Fat' },
      { title: 'Mixed, no strike wedge', how: 'New height every ball. Step away in between.', balls: 10, goal: 8, good: 'Clean', bad: 'Fat', calls: ['Thigh high', 'Waist high', 'Chest high'] },
    ],
    tip: 'Every few weeks, set up the launch monitor and note how far each height carries.', dropBack: true, up: 'Leave the strike wedge out from the start.',
  },
  {
    id: 'putts-tour', what: 'Putts', minutes: 20, drill: '45 putts. Groove it, then take on a Tour player.', goal: '7 of 10 from 6 feet, 4 of 10 from 10, 7 of 10 speed',
    setup: ['Mirror: flat under the ball, on a straight 6-foot putt. Eyes over the ball or just inside it, shoulders square to the line.', 'Gate: 5 inches in front of the ball, just wider than the ball.'],
    steps: [
      { title: 'Mirror and gate', how: '6 feet. Check your eyes and shoulders before every putt.', balls: 5, good: 'Through', bad: 'Touched' },
      { title: 'Gate only', how: '6 feet. Roll it through without touching.', balls: 10, pass: 8, good: 'Through', bad: 'Touched' },
      { title: '6 feet', how: 'A Tour player makes 7. New spot and full routine every putt.', balls: 10, goal: 7, good: 'Made', bad: 'Missed' },
      { title: '10 feet', how: 'A Tour player makes 4. New spot and full routine every putt.', balls: 10, goal: 4, good: 'Made', bad: 'Missed' },
      { title: '13 feet, speed', how: 'In the hole, or no more than 1 foot past. Short doesn’t count.', balls: 10, goal: 7, good: 'In or just past', bad: 'Short or long' },
    ],
    tip: 'Before you play: 5 putts from 30 feet on the course’s green. Stop each within 3 feet.', up: 'Move the 6-footers to 8 feet. A Tour player makes 5.',
  },
]
const forward = { title: 'Weight forward', how: 'Like your irons: weight on your left foot.', balls: 5, good: 'Center', bad: 'Toe or clip' }
const driver = { title: 'Driver setup', how: 'Ball inside your left heel, weight even, upper body tilted slightly back.', balls: 5, good: 'Center', bad: 'Toe or clip' }
/** Done once, outside the hour: does keeping the weight forward cause the toe strikes? */
const test: Drill = {
  id: 'driver-test', what: 'Driver test', minutes: 15, drill: 'Is weight forward causing the toe strikes? 20 balls, once.', goal: 'Find out which setup hits the center more',
  setup: ['Strike wedge beside the ball, on your side, wall piece on, so your driver just clears it. Don’t move it during the test.', 'Spray the face with foot spray. Check the mark after every ball and wipe it off.'],
  steps: [forward, driver, forward, driver], versus: ['Weight forward', 'Driver setup'],
  tip: '', up: '',
}
export const plan = {
  cue: 'Brush the grass at the ball, not behind it.',
  session,
  test,
  course: ['Practice swing. Look where it brushes.', 'Behind the ball? Swing again.', 'Pick a blade of grass in front of the ball. Go.'],
  /** The most allowed next round */
  targets: { drives: 1, chunks: 0, threePutts: 0 },
}
