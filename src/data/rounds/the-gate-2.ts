import course from '../courses/the-gate.json'
import type { Course } from '../../domain/types'
import { putts, type Hole, type Round, type Spot } from './types'

// Positions come from a GPS watch track, everything else from the player's recap. Where the two differ,
// the recap wins and the ball or flag is moved to match it. The watch stopped twice near most tees: first
// at the blue tee, then at the forward tee, where the player waited for the others.
const holes: Hole[] = [
  { number: 1, par: 4, pin: [26.17533, -81.69321], note: 'A good drive, then a chunked 4-iron. On from 100 yards, but three putts from about 22 feet made it a double.', shots: [
    { lie: 'tee', distance: 441, what: 'Driver', at: [26.17518, -81.68917] },
    { lie: 'fairway', distance: 194, what: '4-iron, chunked', at: [26.17542, -81.69143], finish: 'short' },
    { lie: 'fairway', distance: 100, what: 'Approach', at: [26.17544, -81.6923], guess: true, finish: 'on' },
    ...putts(22, 4, 1)] },
  { number: 2, par: 4, pin: [26.17789, -81.69481], note: 'Chunked the first approach, then hit the next one to 20 feet and holed it. The best putt of the round saved par.', shots: [
    { lie: 'tee', distance: 342, what: 'Driver', at: [26.17524, -81.69376] },
    { lie: 'rough', distance: 133, what: 'Approach, chunked', at: [26.17705, -81.69402], finish: 'short' },
    { lie: 'fairway', distance: 67, what: 'Wedge', at: [26.17755, -81.69432], guess: true, finish: 'on' },
    ...putts(20)] },
  { number: 3, par: 5, pin: [26.1834, -81.69535], past: true, note: 'Right off the tee and a punch out. The 3-wood went left into trouble, and a 7-iron into the wind came up short.', shots: [
    { lie: 'tee', distance: 594, what: 'Driver', at: [26.17851, -81.69534], result: 'Missed right, had to punch out' },
    { lie: 'recovery', distance: 388, what: '7-iron, punched out', at: [26.18025, -81.6948], byWatch: true },
    { lie: 'rough', distance: 311, what: '3-wood', at: [26.18085, -81.6954], guess: true, result: 'Missed left' },
    { lie: 'rough', distance: 155, what: '7-iron, into the wind', at: [26.18213, -81.69546], finish: 'short' },
    { lie: 'fairway', distance: 30, what: 'Pitch', at: [26.18318, -81.69523], guess: true, finish: 'long', result: 'On, 30 ft past' },
    ...putts(30, 2)] },
  { number: 4, par: 3, pin: [26.18248, -81.69436], note: 'A 7-iron over the bunker, into the rough. Chip and two putts.', shots: [
    { lie: 'tee', distance: 174, what: '7-iron', at: [26.1839, -81.69449], finish: 'short', result: 'Missed right' },
    { lie: 'rough', distance: 23, what: 'Chip', at: [26.18257, -81.69454], byWatch: true },
    { ...putts(15)[0]!, guess: true }, ...putts(2)] },
  { number: 5, par: 4, pin: [26.18139, -81.68986], note: 'A topped driver, the costliest swing of the round. A 7-iron back to the fairway and a 3-wood from 230 got it close to the green.', shots: [
    { lie: 'tee', distance: 445, what: 'Driver, topped', at: [26.18205, -81.69387] },
    { lie: 'rough', distance: 345, what: '7-iron', at: [26.18189, -81.69297], byWatch: true },
    { lie: 'fairway', distance: 230, what: '3-wood', at: [26.18172, -81.69193], finish: 'short', result: 'Short right' },
    { lie: 'rough', distance: 20, what: 'Chip', at: [26.18134, -81.69004], guess: true },
    ...putts(20, 2)] },
  { number: 6, par: 4, pin: [26.18065, -81.69316], note: 'The best approach of the round: 8-iron from 162 yards in the rough to 12 feet. The birdie putt missed on the high side.', shots: [
    { lie: 'tee', distance: 389, what: 'Driver', at: [26.18076, -81.68993] },
    { lie: 'rough', distance: 162, what: '8-iron', at: [26.18135, -81.6919], finish: 'on' },
    ...putts(12, 1)] },
  { number: 7, par: 3, pin: [26.17905, -81.69445], past: true, note: 'The laser said 167 but it played 150, so the 7-iron ran to the far end. Three putts from 70 feet, the second a miss from 5.', shots: [
    { lie: 'tee', distance: 150, what: '7-iron', at: [26.18018, -81.69389], finish: 'on' },
    ...putts(70, 5, 1)] },
  { number: 8, par: 4, pin: [26.17581, -81.69334], note: 'Three shots from the sand to reach the green, then an 8-footer for bogey. The start of this hole is missing from the recap, so the sand shots are placed where the watch stopped.', shots: [
    { lie: 'tee', distance: 298, what: 'Driver', at: [26.17821, -81.69391] },
    { lie: 'sand', distance: 75, what: 'Bunker shot', at: [26.17633, -81.69296], guess: true, byWatch: true, finish: 'short', result: 'Into the next bunker' },
    { lie: 'sand', distance: 28, what: 'Bunker shot', at: [26.17604, -81.69341], byWatch: true, finish: 'short', result: 'Still in the sand' },
    { lie: 'sand', distance: 17, what: 'Bunker shot', at: [26.17593, -81.69342], byWatch: true, finish: 'on' },
    ...putts(8)] },
  { number: 9, par: 4, pin: [26.1762, -81.6895], note: 'Fairway, then a gap wedge from 108 yards to about 13 feet. The birdie putt missed on the left.', shots: [
    { lie: 'tee', distance: 337, what: 'Driver', at: [26.17602, -81.69258] },
    { lie: 'fairway', distance: 108, what: 'Gap wedge', at: [26.1763, -81.69048], finish: 'on' },
    ...putts(13, 1)] },
]

// Hole 9 is left out: its green isn't mapped, so the watch has no middle to measure to
const watch: Round['watch'] = [
  { hole: 1, shot: '4-iron', watchYd: 194, playerYd: 194 },
  { hole: 1, shot: 'Approach', watchYd: 101, playerYd: 100 },
  { hole: 2, shot: 'Approach', watchYd: 127, playerYd: 133 },
  { hole: 2, shot: 'Wedge', watchYd: 49, playerYd: 67 },
  { hole: 3, shot: '3-wood', watchYd: 316, playerYd: 311 },
  { hole: 3, shot: '7-iron', watchYd: 163, playerYd: 155 },
  { hole: 3, shot: 'Pitch', watchYd: 32, playerYd: 30 },
  { hole: 5, shot: '3-wood', watchYd: 208, playerYd: 230 },
  { hole: 6, shot: '8-iron', watchYd: 174, playerYd: 162 },
]

const walk: Spot[][] = [
  [[26.17518, -81.68917], [26.17508, -81.68938], [26.17509, -81.69003], [26.17526, -81.69047], [26.17536, -81.69134], [26.17543, -81.69146], [26.17543, -81.69143], [26.17538, -81.69153], [26.17537, -81.69167], [26.17544, -81.69231], [26.17544, -81.69228], [26.17537, -81.69265], [26.17533, -81.69266], [26.17539, -81.69291], [26.17526, -81.69302], [26.17534, -81.6931], [26.17533, -81.69326], [26.17523, -81.69307], [26.17528, -81.69311], [26.17536, -81.69308], [26.17547, -81.69327], [26.17536, -81.6935], [26.17547, -81.69371], [26.17526, -81.69373]],
  [[26.17526, -81.69373], [26.17524, -81.69378], [26.17542, -81.69386], [26.17563, -81.69389], [26.17604, -81.69407], [26.17626, -81.69409], [26.1766, -81.69403], [26.17676, -81.69394], [26.17701, -81.69395], [26.17703, -81.69401], [26.17714, -81.69399], [26.17749, -81.69438], [26.17756, -81.69439], [26.17758, -81.69435], [26.1777, -81.69449], [26.1778, -81.69478], [26.1779, -81.69481], [26.1778, -81.69471], [26.17782, -81.69494], [26.17788, -81.69506], [26.17822, -81.69517], [26.17854, -81.69535]],
  [[26.17854, -81.69535], [26.1785, -81.69535], [26.17883, -81.69537], [26.17905, -81.69531], [26.17947, -81.69529], [26.17994, -81.69508], [26.18021, -81.69485], [26.1803, -81.69486], [26.18029, -81.69483], [26.18027, -81.69486], [26.18026, -81.69479], [26.18026, -81.69492], [26.18035, -81.69509], [26.18034, -81.69523], [26.18047, -81.69523], [26.1807, -81.69538], [26.18086, -81.6954], [26.18121, -81.69532], [26.18202, -81.69543], [26.18215, -81.69553], [26.18204, -81.69537], [26.18211, -81.69547], [26.18254, -81.69558], [26.18281, -81.6954], [26.18281, -81.69535], [26.18304, -81.69525], [26.18319, -81.69523], [26.18321, -81.69513], [26.18342, -81.69504], [26.18347, -81.69506], [26.18344, -81.69517], [26.18347, -81.69517], [26.18335, -81.6952], [26.18337, -81.69502], [26.18357, -81.69509], [26.18396, -81.69494], [26.18407, -81.69483], [26.18409, -81.69468], [26.18391, -81.69452]],
  [[26.18391, -81.69452], [26.18392, -81.69447], [26.18378, -81.69449], [26.18366, -81.69445], [26.18287, -81.6945], [26.1825, -81.69449], [26.18258, -81.69453], [26.18257, -81.69459], [26.18253, -81.69442], [26.18254, -81.69421], [26.18254, -81.69432], [26.18256, -81.69421], [26.18254, -81.69434], [26.18253, -81.6942], [26.18237, -81.69411], [26.18217, -81.69407], [26.18203, -81.69385]],
  [[26.18203, -81.69385], [26.18205, -81.6939], [26.18216, -81.69355], [26.18211, -81.69351], [26.18211, -81.69311], [26.18189, -81.69294], [26.18187, -81.69299], [26.18211, -81.69277], [26.18213, -81.69264], [26.18209, -81.69245], [26.1818, -81.69204], [26.18175, -81.69188], [26.1817, -81.69185], [26.18169, -81.69189], [26.1816, -81.69165], [26.1818, -81.69148], [26.18173, -81.69111], [26.18152, -81.69086], [26.18136, -81.6904], [26.18134, -81.69011], [26.18138, -81.69008], [26.18134, -81.69009], [26.18133, -81.68993], [26.18134, -81.68989], [26.18136, -81.68997], [26.1814, -81.68994], [26.18143, -81.68999], [26.1814, -81.68996], [26.18148, -81.68992], [26.18126, -81.68991], [26.18103, -81.68976], [26.18086, -81.68981], [26.18078, -81.68995]],
  [[26.18078, -81.68995], [26.18074, -81.68992], [26.18079, -81.68993], [26.18079, -81.68989], [26.18079, -81.68995], [26.18082, -81.68992], [26.1808, -81.68993], [26.18091, -81.69019], [26.18096, -81.69024], [26.18076, -81.69026], [26.18088, -81.69091], [26.18109, -81.69112], [26.18116, -81.69145], [26.18134, -81.6919], [26.18137, -81.69187], [26.18078, -81.69249], [26.18062, -81.69296], [26.1806, -81.69311], [26.18065, -81.69315], [26.18063, -81.69312], [26.18085, -81.69274], [26.18109, -81.69244], [26.18089, -81.69254], [26.18078, -81.69269], [26.18066, -81.69293], [26.18061, -81.6931], [26.18063, -81.69312], [26.1813, -81.69297], [26.18166, -81.69281], [26.18205, -81.69257], [26.18212, -81.69257], [26.18215, -81.69263], [26.18211, -81.69256], [26.18195, -81.6926], [26.18127, -81.69297], [26.18107, -81.69319], [26.18069, -81.69347], [26.18033, -81.69354], [26.18012, -81.69387], [26.18012, -81.69393], [26.18016, -81.69389], [26.18019, -81.69392]],
  [[26.18019, -81.69392], [26.18016, -81.69386], [26.17995, -81.69386], [26.17994, -81.69392], [26.17978, -81.69388], [26.17939, -81.69409], [26.17899, -81.6946], [26.17884, -81.69449], [26.17884, -81.69468], [26.17891, -81.69442], [26.17903, -81.69441], [26.17878, -81.6942], [26.17844, -81.69417], [26.17833, -81.69395], [26.17821, -81.69389]],
  [[26.17821, -81.69389], [26.1782, -81.69395], [26.17822, -81.69389], [26.17807, -81.69359], [26.17794, -81.6936], [26.17708, -81.69339], [26.17662, -81.69316], [26.1765, -81.69313], [26.17628, -81.69296], [26.17633, -81.69295], [26.17642, -81.69298], [26.17631, -81.69302], [26.17624, -81.69322], [26.17605, -81.69342], [26.17593, -81.69342], [26.17607, -81.69343], [26.17607, -81.69339], [26.176, -81.69334], [26.17589, -81.69342], [26.17571, -81.69343], [26.17572, -81.69338], [26.17576, -81.69339], [26.17577, -81.69346], [26.17577, -81.6933], [26.17607, -81.69282], [26.17605, -81.69257]],
  [[26.17605, -81.69257], [26.17602, -81.69261], [26.17599, -81.69252], [26.17614, -81.69257], [26.17644, -81.69237], [26.17649, -81.69205], [26.17633, -81.69128], [26.17644, -81.69075], [26.17641, -81.69066], [26.17631, -81.69049], [26.1763, -81.69036], [26.17615, -81.69033], [26.17605, -81.69043], [26.17612, -81.69034], [26.17612, -81.69023], [26.17617, -81.6901], [26.17624, -81.68968], [26.17619, -81.68951], [26.17615, -81.68956]],
]

export const theGate2: Round = {
  id: 'the-gate-2',
  course: course.course as Course,
  tees: 'Blue',
  headline: 'Two bad drives. Two chunked irons.',
  holes, watch, walk,
  practice: [
    { title: 'Get the driver in play.', text: 'The topped drive on 5 and the miss right on 3 cost about 1.8 strokes between them.' },
    { title: 'Clean contact with the irons.', text: 'The chunks on 1 and 2 cost about 1.2 strokes. The 8-iron on 6, 162 yards to 12 feet, gained half a stroke.' },
    { title: 'Get out of the sand in one.', text: 'Hole 8 took three bunker shots, which cost about 1.3 strokes.' },
    { title: 'Avoid three-putts.', text: 'The ones on 1 and 7 cost about 1.8 strokes. The putts on the other seven holes gained 0.4, thanks to the 20-footer on 2.' },
  ],
  plan: {
    rule: 'Before every iron and pitch, look at where the practice swing brushes the ground. Don’t hit until one brushes level with the ball or just past it.',
    range: [
      { what: 'Irons', share: 35, how: 'Pick a spot just ahead of the ball and swing through it. Use the strike wedge for no more than half the shots. Change club and target every ball, and hit from grass when possible.' },
      { what: 'Pitches, 30 to 80 yards', share: 25, how: 'Hit to 30, 50 and 80 yards and note how far each one carries. The usual miss is long.' },
      { what: 'Putting', share: 20, how: '20 putts from 4 to 6 feet, moving around the hole. Then 10 from 20 to 40 feet, each to finish within 3 feet.' },
      { what: 'Driver', share: 20, how: 'Pick a fairway-width target. Count how many of 10 are in play, not how far they go.' },
    ],
    course: [
      'Brushed behind the ball? Get a little more weight forward or move the ball back slightly, then try again.',
      'Still behind after three tries? Take a shorter club, swing three-quarters and play to a safe spot.',
      'Over the ball, look at a blade of grass just in front of it, and go.',
      'Warm up with 10 to 15 balls, or 20 brush-the-grass swings. Both chunks came on the first two holes.',
    ],
    track: 'Drives out of play, chunks and three-putts. This round had two of each. For every iron, note where the practice swing brushed and whether the shot was clean or fat.',
    basis: 'The shares are a judgment based on the first two rounds.',
  },
  notes: [
    '* The player didn’t say, so this is a guess. Lies were read from the map or assumed. On hole 4 the first putt is set at 15 feet.',
    'Where the recap had no yardage, the distance is from the watch and marked ~. Second putts nobody measured are set at 1 to 4 feet, which doesn’t change the putting total.',
    'Hole shapes were traced from the Collier County Property Appraiser’s 2026 aerial photo, taken before the course was finished. They are not a survey.',
  ],
}
