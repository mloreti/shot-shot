import course from '../courses/the-gate.json'
import type { Course } from '../../domain/types'
import { putts, type Hole, type Round, type Spot } from './types'

// Positions come from a GPS watch track, everything else from the player's recap. Where the two differ,
// the recap wins and the ball or flag is moved to match it.
const holes: Hole[] = [
  { number: 1, par: 4, pin: [26.17529, -81.69314], note: 'Drive in the rough, then 130 yards to 18 feet and two putts, the first one uphill.', shots: [
    { lie: 'tee', distance: 372, what: 'Driver', at: [26.17512, -81.68975] },
    { lie: 'rough', distance: 130, what: 'Approach', at: [26.17503, -81.69199], finish: 'on' },
    ...putts(18, 1)] },
  { number: 2, par: 4, pin: [26.17783, -81.69465], note: 'The one wedge that behaved: 56 yards from the rough to 20 feet.', shots: [
    { lie: 'tee', distance: 287, what: 'Driver', at: [26.1756, -81.69379] },
    { lie: 'rough', distance: 56, what: 'Wedge', at: [26.17741, -81.69444], finish: 'on' },
    ...putts(20, 1)] },
  { number: 3, par: 5, pin: [26.18357, -81.69526], note: 'Fairway, a 170-yard layup, then a long one to a flag at the very back. It missed right, and a chunked chip left 40 feet. Two good putts kept it to a bogey.', shots: [
    { lie: 'tee', distance: 595, what: 'Driver', at: [26.17872, -81.69531] },
    { lie: 'fairway', distance: 372, what: 'Layup', at: [26.18055, -81.69522], wentYd: 170 },
    { lie: 'rough', distance: 218, what: 'Approach', at: [26.18193, -81.69498], guess: true, finish: 'short', result: 'Missed right' },
    { lie: 'rough', distance: 15, what: 'Chip, chunked', at: [26.1835, -81.69515], guess: true },
    ...putts(40, 2)] },
  { number: 4, par: 3, pin: [26.18247, -81.69434], note: 'Pitching wedge, long and left. The chip came up 25 feet away.', shots: [
    { lie: 'tee', distance: 145, what: 'Pitching wedge', at: [26.18367, -81.69455], finish: 'long', result: 'Missed long left' },
    { lie: 'rough', distance: 15, what: 'Chip', at: [26.1824, -81.69423], guess: true, placed: true },
    ...putts(25, 2)] },
  { number: 5, par: 4, pin: [26.18148, -81.68999], note: 'Bunker, short, long. Then a putter from 60 feet off the green, to 3 feet, saved a bogey.', shots: [
    { lie: 'tee', distance: 395, what: 'Driver', at: [26.18206, -81.69349] },
    { lie: 'sand', distance: 160, what: '7-iron', at: [26.18195, -81.69136], finish: 'short' },
    { lie: 'rough', distance: 50, what: 'Wedge', at: [26.18152, -81.69045], guess: true, finish: 'long', result: 'Over the green' },
    { lie: 'fairway', distance: 20, what: 'Putter, off the green', at: [26.18146, -81.68981], guess: true, placed: true },
    ...putts(3)] },
  { number: 6, par: 4, pin: [26.18053, -81.69337], note: 'The best full swing of the day: 8-iron from 148 yards to 10 feet. The birdie putt slid by on the right.', shots: [
    { lie: 'tee', distance: 373, what: 'Driver', at: [26.18085, -81.69024] },
    { lie: 'fairway', distance: 148, what: '8-iron', at: [26.18122, -81.69226], guess: true, finish: 'on' },
    ...putts(10, 1)] },
  { number: 7, par: 3, pin: [26.17902, -81.69449], note: 'A little long, then a chip to a foot. The best chip of the round saved par.', shots: [
    { lie: 'tee', distance: 131, what: 'Tee shot', at: [26.17999, -81.69409], finish: 'long', result: 'Missed long' },
    { lie: 'rough', distance: 15, what: 'Chip', at: [26.1789, -81.69447], guess: true, placed: true },
    ...putts(1)] },
  { number: 8, par: 4, pin: [26.17589, -81.69331], past: true, note: 'Thirty yards out in one. The pitch ran 30 feet past, so a birdie chance became a two-putt par.', shots: [
    { lie: 'tee', distance: 280, what: 'Driver', at: [26.17811, -81.69384] },
    { lie: 'fairway', distance: 30, what: 'Pitch', at: [26.17613, -81.69324], guess: true, finish: 'long', result: 'On, 30 ft past' },
    ...putts(30, 2)] },
  { number: 9, par: 4, pin: [26.1759, -81.68938], note: 'The longest drive, then the costliest shot: 78 yards, over the green. The 10-foot par putt missed.', shots: [
    { lie: 'tee', distance: 337, what: 'Driver', at: [26.17645, -81.69239] },
    { lie: 'fairway', distance: 78, what: 'Wedge', at: [26.17615, -81.69004], guess: true, finish: 'long', result: 'Missed long' },
    { lie: 'rough', distance: 15, what: 'Chip', at: [26.17585, -81.68926], guess: true, placed: true },
    ...putts(10, 2)] },
]

const watch: Round['watch'] = [
  { hole: 1, shot: 'Approach', watchYd: 141, playerYd: 130 },
  { hole: 2, shot: 'Wedge', watchYd: 62, playerYd: 56 },
  { hole: 3, shot: 'Approach', watchYd: 192, playerYd: 218 },
  { hole: 5, shot: '7-iron', watchYd: 159, playerYd: 160 },
  { hole: 5, shot: 'Wedge', watchYd: 64, playerYd: 50 },
  { hole: 6, shot: '8-iron', watchYd: 133, playerYd: 148 },
  { hole: 8, shot: 'Pitch', watchYd: 40, playerYd: 30 },
  { hole: 9, shot: 'Wedge', watchYd: 83, playerYd: 78 },
]

const walk: Spot[][] = [
  [[26.17513, -81.68974], [26.17513, -81.69034], [26.17505, -81.69092], [26.17508, -81.69169], [26.17502, -81.69196], [26.17495, -81.69183], [26.1751, -81.692], [26.17543, -81.69281], [26.17514, -81.69307], [26.17526, -81.69339], [26.17548, -81.6937], [26.17537, -81.69389], [26.17559, -81.69379]],
  [[26.17559, -81.69379], [26.17623, -81.69422], [26.17641, -81.69427], [26.17663, -81.69444], [26.17723, -81.69452], [26.17742, -81.69444], [26.17784, -81.69447], [26.17797, -81.69458], [26.17796, -81.69452], [26.17812, -81.69509], [26.17823, -81.69518], [26.1787, -81.6953]],
  [[26.1787, -81.6953], [26.17887, -81.69539], [26.17963, -81.69547], [26.17983, -81.69538], [26.17989, -81.69529], [26.18006, -81.69524], [26.18012, -81.69512], [26.18019, -81.69508], [26.18045, -81.69533], [26.18056, -81.69519], [26.18067, -81.69514], [26.18143, -81.69501], [26.18182, -81.69502], [26.18191, -81.69495], [26.18188, -81.69495], [26.18191, -81.69524], [26.18204, -81.69545], [26.18264, -81.69547], [26.18277, -81.69542], [26.18309, -81.69518], [26.18345, -81.69508], [26.1836, -81.69527], [26.18395, -81.6949], [26.18401, -81.69473], [26.18386, -81.69459], [26.18369, -81.69456]],
  [[26.18369, -81.69456], [26.18368, -81.69458], [26.18368, -81.69454], [26.18334, -81.69436], [26.18269, -81.69415], [26.18263, -81.69416], [26.18253, -81.69427], [26.18226, -81.69407], [26.18211, -81.69381], [26.18203, -81.69351]],
  [[26.18203, -81.69351], [26.18216, -81.6933], [26.18215, -81.69266], [26.1821, -81.69248], [26.18202, -81.6917], [26.1819, -81.69142], [26.18192, -81.69133], [26.18152, -81.69058], [26.18165, -81.69012], [26.1816, -81.68996], [26.18154, -81.68987], [26.18136, -81.6898], [26.18096, -81.68982], [26.18076, -81.68993], [26.1807, -81.69003], [26.18089, -81.69025]],
  [[26.18089, -81.69025], [26.1808, -81.69025], [26.18086, -81.69051], [26.18098, -81.69069], [26.18117, -81.6916], [26.18114, -81.69167], [26.18121, -81.69185], [26.18123, -81.69225], [26.1809, -81.69241], [26.18072, -81.69274], [26.18054, -81.69276], [26.18048, -81.69284], [26.18047, -81.69331], [26.18034, -81.69353], [26.18028, -81.69376], [26.18, -81.6941]],
  [[26.18, -81.6941], [26.17992, -81.69395], [26.17965, -81.69398], [26.17897, -81.69425], [26.17898, -81.69436], [26.17882, -81.69424], [26.17849, -81.69423], [26.17838, -81.69399], [26.17827, -81.6939], [26.17814, -81.69388]],
  [[26.17814, -81.69388], [26.17808, -81.69379], [26.17742, -81.6935], [26.17709, -81.69321], [26.17681, -81.69311], [26.17638, -81.69325], [26.17636, -81.6933], [26.17618, -81.69328], [26.17614, -81.69331], [26.17615, -81.69323], [26.17597, -81.69321], [26.17578, -81.69328], [26.17597, -81.69283], [26.17618, -81.69259], [26.17645, -81.69242]],
  [[26.17645, -81.69242], [26.17628, -81.69123], [26.17623, -81.69111], [26.17615, -81.69102], [26.17609, -81.69078], [26.17616, -81.69033], [26.17615, -81.69], [26.17583, -81.68946], [26.17589, -81.68935]],
]

export const theGate: Round = {
  id: 'the-gate',
  course: course.course as Course,
  tees: 'White',
  headline: 'The driver held up. The wedges flew long.',
  holes, watch, walk,
  practice: [
    { title: 'Distance control from 30 to 80 yards.', text: 'Pick three distances, such as 30, 50 and 80, and learn a swing that carries each one. Long was the miss every time.' },
    { title: 'Leave the driver alone.', text: 'Seven drives cost little, even against a Tour player.' },
    { title: 'Putting was steady.', text: 'No three-putts. Most of what it lost came from two missed 10-footers.' },
  ],
  notes: [
    '* The lie or chip length wasn’t recorded. Lies were read from the map or assumed, and chips were set at 15 yards. The total barely depends on this, but the split between approach and short game could move by about 0.8.',
    'On hole 3 the flag was at the very back, so it is drawn there. The map makes that approach about 202 yards. The player had 218, which is used here.',
    'Hole shapes were traced from the Collier County Property Appraiser’s 2026 aerial photo, taken before the course was finished. They are not a survey.',
  ],
}
