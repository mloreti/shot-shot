import course from '../courses/the-gate.json'
import type { Course } from '../../domain/types'
import { putts, type Hole, type Round, type Spot } from './types'

// Positions come from a GPS watch track, everything else from the player's recap and scorecard. Where they
// differ from the watch, they win and the ball or flag is moved to match. On hole 2 the
// first of two putts was from the fringe, so it isn't counted as a putt, and the fringe is scored as fairway.
// On hole 8 the watch, not the player, shows the approach finished short of the flag.
const holes: Hole[] = [
  { number: 1, par: 4, pin: [26.17528, -81.69312], note: 'Fairway, then a 6-iron from 173 yards to just right of the flag. Holed the putt for birdie.', shots: [
    { lie: 'tee', distance: 459, what: 'Driver', at: [26.17527, -81.68891] },
    { lie: 'fairway', distance: 173, what: '6-iron', at: [26.1752, -81.69153], finish: 'on', side: 'right' },
    ...putts(22)] },
  { number: 2, par: 4, pin: [26.17791, -81.69478], note: 'Another good drive, then a pitching wedge just past the flag, on the fringe to the left. Putted from there to a foot and tapped in for par.', shots: [
    { lie: 'tee', distance: 365, what: 'Driver', at: [26.17506, -81.69381] },
    { lie: 'fairway', distance: 133, what: 'Pitching wedge', at: [26.17705, -81.69406], finish: 'short', result: 'Fringe, left' },
    { lie: 'fairway', distance: 9, what: 'Putt from the fringe', at: [26.17788, -81.69486], byWatch: true },
    ...putts(1)] },
  { number: 3, par: 5, pin: [26.18335, -81.69523], note: 'Off the toe into the trees, and the punch out clipped another one. A 3-wood into the wind and a sand wedge to 15 feet. The par putt burned the edge.', shots: [
    { lie: 'tee', distance: 603, what: 'Driver, off the toe', mistake: 'drive', at: [26.17838, -81.69521], result: 'Left, into the trees' },
    { lie: 'recovery', distance: 420, what: '7-wood, punched out', at: [26.1799, -81.69561], byWatch: true, result: 'Clipped the trees' },
    { lie: 'rough', distance: 255, what: '3-wood, into the wind', at: [26.18126, -81.69544], guess: true, wentYd: 200, result: 'Missed right' },
    { lie: 'rough', distance: 60, what: 'Sand wedge', at: [26.18291, -81.69498], guess: true, finish: 'on' },
    ...putts(15, 1)] },
  { number: 4, par: 3, pin: [26.1825, -81.69435], note: 'Pulled a 4-iron a little left of the green. The chip left 15 feet, and the putt just missed.', shots: [
    { lie: 'tee', distance: 198, what: '4-iron', at: [26.18412, -81.69461], finish: 'short', result: 'Missed left' },
    { lie: 'rough', distance: 30, what: 'Chip', at: [26.18255, -81.69408], guess: true, byWatch: true },
    ...putts(15, 1)] },
  { number: 5, par: 4, pin: [26.18142, -81.68987], note: 'A slight toe ball that still found the fairway. The 3-wood from 233 yards ran long. Chipped to 10 feet and missed.', shots: [
    { lie: 'tee', distance: 471, what: 'Driver, slightly off the toe', at: [26.18203, -81.69413] },
    { lie: 'fairway', distance: 233, what: '3-wood', at: [26.18195, -81.69192], wentYd: 240, finish: 'long' },
    { lie: 'rough', distance: 29, what: 'Chip', at: [26.18165, -81.68981], guess: true, byWatch: true },
    ...putts(10, 1)] },
  { number: 6, par: 4, pin: [26.18066, -81.69318], past: true, note: 'A good drive, then one more club for the upslope: a 9-iron to 18 feet. The birdie putt came up short.', shots: [
    { lie: 'tee', distance: 402, what: 'Driver', at: [26.181, -81.68961] },
    { lie: 'fairway', distance: 140, what: '9-iron', at: [26.18113, -81.69201], finish: 'on', side: 'long' },
    ...putts(18, 1)] },
  { number: 7, par: 3, pin: [26.17901, -81.69445], past: true, note: 'A 7-iron downwind to 20 feet past the hole. The putt back down the slope just missed.', shots: [
    { lie: 'tee', distance: 169, what: '7-iron, downwind', at: [26.18028, -81.69384], finish: 'on', side: 'long' },
    ...putts(20, 1)] },
  { number: 8, par: 4, pin: [26.17572, -81.69339], note: 'Hooked off the toe, next to the cart path. An 8-iron from an awkward stance found the green, 50 feet away. The first putt ran 12 feet past, and that made three.', shots: [
    { lie: 'tee', distance: 341, what: 'Driver, off the toe', at: [26.1784, -81.69435] },
    { lie: 'rough', distance: 155, what: '8-iron', at: [26.17693, -81.69294], guess: true, finish: 'on', side: 'short' },
    ...putts(50, 12, 1)] },
  { number: 9, par: 4, pin: [26.17611, -81.68944], note: 'Off the toe and behind a tree. A punched 4-iron, drawn through the trees, was struck perfectly and ran just long. Chip and two putts.', shots: [
    { lie: 'tee', distance: 363, what: 'Driver, off the toe', mistake: 'drive', at: [26.176, -81.69277], result: 'Left, behind a tree' },
    { lie: 'recovery', distance: 173, what: '4-iron, punched', at: [26.1765, -81.69097], finish: 'long' },
    { lie: 'rough', distance: 15, what: 'Chip', at: [26.17608, -81.6893], guess: true },
    ...putts(15, 1)] },
]

// Hole 9 is left out: its green isn't mapped, so the watch has no middle to measure to
const watch: Round['watch'] = [
  { hole: 1, shot: '6-iron', watchYd: 183, playerYd: 173 },
  { hole: 2, shot: 'Pitching wedge', watchYd: 121, playerYd: 133 },
  { hole: 3, shot: '3-wood', watchYd: 264, playerYd: 255 },
  { hole: 3, shot: 'Sand wedge', watchYd: 72, playerYd: 60 },
  { hole: 4, shot: '4-iron', watchYd: 201, playerYd: 198 },
  { hole: 5, shot: '3-wood', watchYd: 219, playerYd: 233 },
  { hole: 6, shot: '9-iron', watchYd: 151, playerYd: 140 },
  { hole: 7, shot: '7-iron', watchYd: 171, playerYd: 169 },
  { hole: 8, shot: '8-iron', watchYd: 142, playerYd: 155 },
]

const walk: Spot[][] = [
  [[26.17527, -81.68896], [26.17527, -81.68889], [26.17506, -81.68942], [26.1751, -81.68974], [26.1751, -81.69023], [26.17525, -81.69105], [26.17519, -81.69153], [26.17516, -81.69149], [26.17522, -81.69154], [26.17529, -81.69204], [26.1754, -81.69239], [26.17531, -81.69283], [26.17513, -81.69317], [26.17526, -81.6932], [26.17531, -81.69316], [26.17536, -81.69319], [26.17537, -81.69314], [26.17538, -81.6932], [26.17532, -81.69314], [26.17537, -81.69313], [26.17516, -81.69317], [26.17509, -81.69329], [26.17498, -81.69367], [26.17499, -81.69372], [26.17505, -81.69376]],
  [[26.17505, -81.69376], [26.17509, -81.69382], [26.17503, -81.69381], [26.17505, -81.69383], [26.17533, -81.6939], [26.17563, -81.69389], [26.17594, -81.69404], [26.17633, -81.69396], [26.17671, -81.69395], [26.177, -81.69403], [26.17744, -81.69436], [26.17766, -81.69459], [26.17788, -81.69492], [26.17787, -81.69482], [26.17788, -81.69492], [26.17807, -81.69512], [26.1784, -81.69529], [26.17845, -81.69521], [26.17845, -81.69517], [26.1784, -81.6952]],
  [[26.1784, -81.6952], [26.17839, -81.69523], [26.17852, -81.69528], [26.17888, -81.69529], [26.17941, -81.69538], [26.17973, -81.69549], [26.1799, -81.69562], [26.18045, -81.69545], [26.18049, -81.69537], [26.18043, -81.69542], [26.18063, -81.69544], [26.18104, -81.69532], [26.18122, -81.69535], [26.1813, -81.69543], [26.18127, -81.69545], [26.18166, -81.69531], [26.18184, -81.69517], [26.18193, -81.69521], [26.182, -81.69543], [26.18212, -81.6955], [26.18229, -81.69539], [26.18249, -81.69512], [26.18265, -81.69508], [26.18281, -81.69523], [26.18277, -81.69517], [26.1829, -81.69497], [26.1831, -81.69508], [26.18331, -81.69507], [26.18342, -81.69511], [26.18346, -81.69523], [26.18343, -81.6953], [26.18336, -81.69525], [26.1834, -81.69515], [26.18392, -81.69492], [26.18414, -81.69457], [26.1841, -81.69455], [26.18412, -81.69461]],
  [[26.18412, -81.69461], [26.18407, -81.69466], [26.18379, -81.69458], [26.18348, -81.69456], [26.18327, -81.69459], [26.18306, -81.69455], [26.1828, -81.69439], [26.18255, -81.69412], [26.18257, -81.69406], [26.18254, -81.69409], [26.18262, -81.69417], [26.18256, -81.69425], [26.18258, -81.69429], [26.18243, -81.69438], [26.18265, -81.69419], [26.18249, -81.69414], [26.18223, -81.69417], [26.18195, -81.69414], [26.18194, -81.69403], [26.182, -81.69413]],
  [[26.182, -81.69413], [26.18204, -81.69415], [26.1821, -81.69395], [26.18218, -81.69325], [26.18214, -81.69261], [26.18205, -81.69223], [26.18192, -81.6919], [26.18197, -81.69195], [26.18196, -81.69192], [26.1819, -81.69178], [26.18181, -81.69172], [26.18186, -81.69159], [26.18184, -81.69139], [26.18187, -81.69131], [26.18183, -81.69105], [26.1819, -81.69045], [26.18163, -81.69022], [26.18164, -81.68998], [26.18157, -81.68989], [26.18159, -81.68992], [26.18167, -81.68981], [26.18146, -81.69001], [26.18141, -81.68995], [26.18142, -81.68988], [26.1814, -81.68995], [26.18143, -81.68988], [26.18154, -81.68992], [26.18124, -81.6897], [26.18099, -81.68959], [26.18097, -81.68969], [26.181, -81.68961]],
  [[26.181, -81.68961], [26.18087, -81.68984], [26.18081, -81.69051], [26.1809, -81.69082], [26.18095, -81.69127], [26.18114, -81.69202], [26.18113, -81.692], [26.18099, -81.69227], [26.18095, -81.69261], [26.18087, -81.69287], [26.18063, -81.69321], [26.18069, -81.69316], [26.18065, -81.69321], [26.18074, -81.69318], [26.18076, -81.69309], [26.18046, -81.69321], [26.18035, -81.69335], [26.18031, -81.69363], [26.18033, -81.69377], [26.1803, -81.69381], [26.18034, -81.69392], [26.18031, -81.69395], [26.18029, -81.69384]],
  [[26.18029, -81.69384], [26.18002, -81.69395], [26.17974, -81.6939], [26.17929, -81.69409], [26.17916, -81.69421], [26.17895, -81.69429], [26.17891, -81.69447], [26.17893, -81.69453], [26.17906, -81.69445], [26.17896, -81.69445], [26.17894, -81.69451], [26.17896, -81.69453], [26.17899, -81.69448], [26.17894, -81.69428], [26.17877, -81.69423], [26.17848, -81.69422], [26.17841, -81.69427], [26.17838, -81.69437], [26.17837, -81.69434]],
  [[26.17837, -81.69434], [26.17842, -81.69434], [26.17842, -81.69441], [26.17844, -81.69425], [26.17829, -81.69404], [26.17784, -81.69377], [26.17709, -81.69353], [26.17668, -81.69346], [26.17661, -81.69348], [26.17661, -81.69353], [26.17657, -81.69351], [26.17653, -81.69346], [26.17673, -81.69344], [26.17677, -81.69353], [26.17671, -81.69356], [26.17667, -81.69352], [26.17676, -81.69334], [26.17676, -81.69323], [26.17694, -81.69291], [26.1769, -81.69298], [26.17675, -81.69304], [26.17636, -81.6933], [26.17586, -81.69321], [26.17586, -81.69333], [26.17568, -81.69342], [26.17568, -81.69338], [26.17581, -81.69333], [26.17598, -81.69308], [26.17604, -81.69291], [26.17603, -81.69278], [26.17599, -81.69279], [26.17597, -81.69275], [26.17602, -81.69281], [26.17604, -81.69279]],
  [[26.17604, -81.69279], [26.17596, -81.69275], [26.17604, -81.69276], [26.17613, -81.69259], [26.17628, -81.69249], [26.17641, -81.69233], [26.17643, -81.69183], [26.17655, -81.69101], [26.1764, -81.69082], [26.17638, -81.69073], [26.17638, -81.69022], [26.17631, -81.68978], [26.17624, -81.68948], [26.17616, -81.68932], [26.17621, -81.68931], [26.17609, -81.68933], [26.1761, -81.68943]],
]

export const theGate3: Round = {
  id: 'the-gate-3',
  course: course.course as Course,
  tees: 'Black',
  headline: 'No chunks. Four drives off the toe.',
  holes, watch, walk,
  notes: [
    '* The player didn’t say, so this is a guess. Lies were read from the map or assumed.',
    'Where the recap had no yardage, the distance is from the watch and marked ~. Second putts nobody measured are set at 1 or 2 feet, which doesn’t change the putting total.',
    'Hole shapes were traced from the Collier County Property Appraiser’s 2026 aerial photo, taken before the course was finished. They are not a survey.',
  ],
}
