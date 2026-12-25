// The nine-tailed fox ( 九尾狐, Classic of Mountains and Seas: "in shape like a fox, with nine tails" ):
// the red fox at a shoulder of 0.6 m, and nine brushes that grow out of its rump. All else is the fox's.
//
// The tails stand on an arch round the end of the pelvis, one in the middle and four to each side. In the
// resting body they lie half way between hanging and spread, so that neither stretches the skin far
// ( tools/island/creature/measures/ninetails.mjs ).
import type { Kind } from '../../render/creature/Creature.ts';
import type { Trail } from '../../render/creature/Trail.ts';
import { blend, sub, unit, type Vec } from '../../render/creature/Vec.ts';
import { FOX } from './Fox.ts';
import { gallop, trot, walk } from './Gaits.ts';

const UNIT = 0.00158, DEG = Math.PI / 180;
export const LINKS = 8;

/** A way in the fan that the tails stand in: so far round from upright, and leaning back by so much. */
const fanned = ( round: number, back: number ): Vec => [ Math.sin( round * DEG ), Math.cos( round * DEG ) * Math.cos( back * DEG ), - Math.cos( round * DEG ) * Math.sin( back * DEG ) ];

/** The middle tail and the four of the left side: how long each is, and which way it lies at rest, hanging and spread. */
export const TAILS = [ 0, 1, 2, 3, 4 ].map( ( i ) => {

	const root: Vec = [ [ 0, 12, 22, 28, 30 ][ i ], [ 330, 337, 331, 319, 303 ][ i ], [ - 236, - 227, - 223, - 217, - 214 ][ i ] ], round = 21 * i;
	// ( hanging, they lie in a bundle behind it: three above, the rest below and beside )
	const [ aside, above ] = [ [ 0, 34 ], [ 48, 26 ], [ 23, - 12 ], [ 78, - 10 ], [ 50, - 48 ] ][ i ];
	const lies: Vec = [ aside, 316 - 0.5 * 200 + 0.87 * above, - 233 - 0.87 * 200 - 0.5 * above ], hang = { way: unit( sub( lies, root ) ), tip: unit( [ aside * 0.003, 0.02 + above * 0.0012, - 1 ] as Vec ) };
	// ( spread, each sweeps outward and back, and its end curls up again )
	const fan = { way: fanned( 0.8 * round, 36 ), mid: fanned( 1.36 * round + 3, 56 ), tip: fanned( 0.72 * round, - 14 ) };
	return { name: `tail${ i }_`, long: [ 520, 495, 530, 500, 480 ][ i ], root, rest: unit( blend( hang.way, fan.way, 0.5 ) ), hang, fan };

} );

const trail = ( { name, hang, fan }: typeof TAILS[ number ], i: number ): Trail => ( {
	bones: Array.from( { length: LINKS }, ( _, k ) => `${ name }${ k + 1 }` ), hang, fan, both: i > 0,
	swing: [ 4.4, 2.8 ], damp: 0.62, weight: 0.3, late: 0.07 * i, sway: { far: [ 6, 16 ], often: 0.38, from: 0.23 * i },
} );

const stands = FOX.acts!.look.keys[ 0 ][ 1 ], { fur, tones, paint } = FOX.coat!;

export const NINE_TAILED_FOX: Kind = {
	...FOX,
	name: 'ninetails',
	unit: UNIT,
	// ( nine brushes stand side by side: each is thin where it begins, and fullest past its middle )
	coat: { tones, paint: [ ...paint.slice( 0, - 1 ), { tones: { rust: 0.6, sable: 0.28, tan: 0.12 }, where: { on: 'tail', along: [ 0.05, 1 ] } }, { tones: { white: 1 }, where: { on: 'tail', along: [ 0.8, 1 ], soft: 0.04, ragged: 0.08 } } ], fur: { ...fur, long: { ...fur.long, tailRoot: 26, tail: 74, tailTip: 46 } } },
	gaits: { walk: walk( 325, UNIT ), trot: trot( 325, UNIT ), gallop: gallop( 325, UNIT ) },
	breath: 0.33,
	acts: {
		...FOX.acts,
		// it stands with its tails down, sees who is there, spreads them, and lets them down again
		spread: { seconds: 8.4, keys: [
			[ 0, { ...stands, neck: [ - 16, 4, 0 ], head: [ 2, 6, 0 ], trail: [ 4, 2, 0, 0 ], fan: 0 } ],
			[ 0.9, { neck: [ - 17, 8, 0 ], head: [ 2, 12, 0 ], fan: 0 } ],
			[ 1.6, { move: [ 4, - 3, 2 ], shoulders: [ - 4, 3, - 1 ], neck: [ - 27, 11, 2 ], head: [ 3, 21, 3 ], ears: [ 0, 0, 0, 0 ], gaze: [ 3, 1 ] } ],
			[ 3, { fan: 1, neck: [ - 25, 12, 2 ], head: [ 6, 24, 4 ], gaze: [ 0, 1 ] } ],
			[ 4.4, { ears: [ 0, 0, 0, 0 ] } ], [ 4.6, { ears: [ 0, 0, 40, 8 ] } ], [ 4.9, { ears: [ 0, 0, 4, 2 ] } ],
			[ 6, { move: [ 4, - 3, 2 ], shoulders: [ - 4, 3, - 1 ], neck: [ - 25, 12, 2 ], head: [ 6, 23, 3 ], fan: 1 } ],
			[ 7.8, { move: [ 4, - 4, 0 ], shoulders: [ - 2, 1, - 1 ], neck: [ - 20, 8, 0 ], head: [ 0, 14, 0 ], gaze: [ 2, 0 ], fan: 0 } ],
		] },
	},
	trails: TAILS.map( trail ),
};
