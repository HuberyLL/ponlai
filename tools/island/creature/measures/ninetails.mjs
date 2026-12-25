// The nine-tailed fox: the red fox's body, its own tail for the middle one and four more to each side, grown
// out of the skin of its rump on an arch round the end of the pelvis; then a small head with long eyes and a
// slender muzzle on a full neck and breast, and long legs.
import { add } from '../../../../packages/render/creature/Vec.ts';
import { LINKS, TAILS } from '../../../../packages/island/creature/NineTailedFox.ts';
import { lidLines } from '../lids.ts';
import { EAR, LIDS } from './fox-head.mjs';
import fox from './fox.mjs';

// Long, larger than a fox's and looking more ahead: a pointed almond, the inner corner low towards the nose, the outer one
// drawn out and up. The upper lid is round over the inner half, so that it does not frown, and hangs a little over the
// iris; from there it runs out long to the corner, and the lower one rises to it.
const EYE = { at: [ 23.6, 0.2, - 2.2 ], ball: 10.4, lid: 12, out: [ 0.643, 0, 0.766 ], across: [ 0.766, 0.02, - 0.643 ], edge: [
	{ at: - 16.4, top: - 4, bottom: - 4 }, { at: - 13, top: 1, bottom: - 5.5 }, { at: - 9, top: 5, bottom: - 6.1 }, { at: - 4.4, top: 6.9, bottom: - 5.8 }, { at: 0, top: 7.1, bottom: - 4.9 },
	{ at: 4.4, top: 6.7, bottom: - 3.5 }, { at: 8.8, top: 5.9, bottom: - 1.4 }, { at: 13, top: 4.9, bottom: 1.4 }, { at: 17, top: 4, bottom: 4 },
] }, LID = lidLines( EYE );

// Half as long again as a fox's, broad at its foot, its hollow open down to the head, its tip pointed: each row's radius, and how far its sheet goes round.
const LEAF = [ [ 19, 92, 104 ], [ 25, 86, 100 ], [ 28.5, 80, 94 ], [ 29, 74, 82 ], [ 25.5, 70, 76 ], [ 21, 66, 71 ], [ 15.5, 57, 61 ], [ 9, 42, 45 ], [ 3, 14, 14 ] ];

const R = [ 6.4, 6, 5.7, 5.4, 5.1, 4.7, 4.2, 3.7, 3.1, 2.2 ], [ middle ] = TAILS, path = Array.from( { length: LINKS + 1 }, ( _, k ) => add( [ 0, 330, - 236 ], middle.rest, middle.long * k / LINKS ) );
// ( thin at the root, where nine have to stand side by side; then the flesh of it swells to two thirds of its length, and thins to a point: a brush )
const PLUME = [ 1.05, 1.8, 2.9, 4.1, 5.4, 6.6, 7.2, 5.6, 2.2 ];

export default {
	...fox, name: 'ninetails',
	bones: [ ...fox.bones.filter( ( b ) => ! b.name.startsWith( 'tail' ) ), ...path.slice( 1 ).map( ( to, k ) => ( { name: `${ middle.name }${ k + 1 }`, parent: k ? `${ middle.name }${ k }` : 'pelvis', from: path[ k ], to } ) ) ],
	marks: { ...fox.marks, tail: [ '', ...path[ LINKS ] ] },
	eye: EYE, fine: fox.fine.map( ( f, i ) => i === 1 ? { ...f, reach: 18 } : f ), ear: { ...EAR, rows: EAR.rows.map( ( r, i ) => { const [ round, front = r.front, back = r.back ] = LEAF[ i ]; return { ...r, round, front, back }; } ) },
	bare: { ...fox.bare, lid: [ { ...fox.bare.lid[ 0 ], points: LID.above, r: LID.above.map( () => 0.2 ) }, { ...fox.bare.lid[ 1 ], points: LID.below, r: LID.below.map( ( _, i ) => i === 0 ? 0.8 : 0.35 ) } ] },
	parts: { ...fox.parts, tail: {
		...fox.parts.tail, onto: path, high: R.map( ( r, i ) => [ i, 2 * r ] ), form: { ...fox.parts.tail.form, line: path.map( ( _, i ) => [ 0, 313.5 - i, - 200 - i * 230 / LINKS ] ) },
		bones: path.slice( 1 ).map( ( _, i ) => [ i, `${ middle.name }${ i + 1 }` ] ),
	} },
	// ( each begins where the way out from the pelvis' end leaves the skin: a palm's breadth of rump, evenly shared )
	limbs: TAILS.slice( 1 ).map( ( { name, rest, long }, i ) => { const a = [ 18, 36, 59, 88 ][ i ] * Math.PI / 180; return { name, parent: 'pelvis', from: [ 0, 305, - 190 ], way: [ Math.sin( a ), 0.75 * Math.cos( a ), - 0.8 ], rest, long, links: LINKS, r: R, hole: 5.2, step: 4 }; } ),
	build: {
		swells: [
			// ( the throat a little full, so that the jaw's line runs on into the neck's )
			{ at: [ 0, 318, 300 ], reach: [ 58, 52, 66 ], by: [ 1.14, 1.08, 1 ], move: [ 0, - 11, 6 ], both: false },
			// ( the skull is the red fox's: the bridge low, a step up to the brow; the muzzle a little shorter, its leather a little broader )
			{ at: [ 0, 335, 428 ], reach: [ 60, 60, 84 ], move: [ 0, 0, - 9 ], both: false },
			{ at: [ 0, 337, 422 ], reach: [ 16, 15, 17 ], by: [ 1.12, 1.06, 1 ], both: false },
		],
		long: { humerus: 1.1, radius: 1.24, hand: 1.24, fingers: 1.1, femur: 1.1, tibia: 1.18, foot: 1.24, toes: 1.1, neck1: 1.3, neck2: 1.3, neck3: 1.3, neck4: 1.2, head: 1.06, jaw: 1.06, ear: 1.6 },
		girth: {
			pelvis: [ 1.2, 1.12 ], loin: [ 1.3, 1.24 ], back: [ 1.46, 1.36 ], chest: [ 1.62, 1.42 ], neck1: [ 1.8, 1.42 ], neck2: [ 1.86, 1.46 ], neck3: [ 1.72, 1.38 ], neck4: [ 1.44, 1.3 ], head: 1.06, jaw: 1.06, ear: [ 1.2, 1.12 ],
			scapula: 1.16, humerus: 1.34, radius: 1.56, hand: 1.56, fingers: 1.34, femur: 1.22, tibia: 1.44, foot: 1.56, toes: 1.34,
			...Object.fromEntries( TAILS.flatMap( ( t ) => PLUME.map( ( g, k ) => [ `${ t.name }${ k + 1 }`, g ] ) ) ),
		},
		// ( the ears stand wide apart, their hollows ahead and to the sides )
		lean: { ear: [ 0, 2, 14 ] },
	},
};
