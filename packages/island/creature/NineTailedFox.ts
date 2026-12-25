// The nine-tailed fox ( 九尾狐, Classic of Mountains and Seas: "in shape like a fox, with nine tails" ):
// the red fox at a shoulder of 0.6 m, its rump broad enough to carry nine brushes. All else is the fox's.
//
// The tails stand on an arch round the end of the pelvis, one in the middle and four to each side. In
// the resting body they lie half way between hanging and spread, so that neither stretches the skin far.
import type { Bone } from '../../render/creature/Bones.ts';
import type { Place } from '../../render/creature/Coat.ts';
import type { Kind } from '../../render/creature/Creature.ts';
import type { Trail } from '../../render/creature/Trail.ts';
import { add, blend, sub, throughout, unit, type Vec } from '../../render/creature/Vec.ts';
import { FOX } from './Fox.ts';
import { FOX_COAT } from './FoxCoat.ts';
import { gallop, trot, walk } from './Gaits.ts';

const UNIT = 0.00158, LINKS = 8, LONG = 400, DEG = Math.PI / 180;

interface Tail { name: string; path: Vec[]; hang: { way: Vec; tip: Vec }; fan: { way: Vec; tip: Vec } }

/** The middle tail and the four of the left side. */
const TAILS: Tail[] = [ 0, 1, 2, 3, 4 ].map( ( i ) => {

	const a = i * 20 * DEG, root: Vec = [ 36 * Math.sin( a ), [ 330, 328, 322, 313, 302 ][ i ], [ - 236, - 235, - 233, - 231, - 228 ][ i ] ];
	// (hanging, they lie in a bundle behind it: three above, the rest below and beside)
	const [ aside, above ] = [ [ 0, 34 ], [ 48, 26 ], [ 23, - 12 ], [ 78, - 10 ], [ 50, - 48 ] ][ i ];
	const lies: Vec = [ aside, 316 - 0.5 * 200 + 0.87 * above, - 233 - 0.87 * 200 - 0.5 * above ], hang = { way: unit( sub( lies, root ) ), tip: unit( [ aside * 0.003, - 0.14 + above * 0.0012, - 1 ] ) };
	// (spread, they stand in a fan that leans back, and their ends bow over)
	const way: Vec = [ Math.sin( a ), 0.883 * Math.cos( a ), - 0.469 * Math.cos( a ) ], fan = { way, tip: unit( add( [ 0, - 0.3, - 0.5 ], way, 0.72 ) ) };
	const rest = unit( blend( hang.way, way, 0.5 ) );
	return { name: `tail${ i }_`, path: Array.from( { length: LINKS + 1 }, ( _, k ) => add( root, rest, LONG * k / LINKS ) ), hang, fan };

} );

const joints = ( { name, path }: Tail ): Bone[] => path.slice( 1 ).map( ( to, k ) => ( { name: `${ name }${ k + 1 }`, parent: k ? `${ name }${ k }` : 'pelvis', from: path[ k ], to } ) );

/** A brush: slender at its root, fullest past the middle, dark on its back, white at the tip. */
const brush = ( { name, path }: Tail ): Place[] => path.flatMap( ( at, k ): Place[] => {

	const s = k / LINKS, long = throughout( [ 0, 0.15, 0.45, 0.75, 1 ], [ 34, 48, 64, 62, 50 ] )( s ), of = [ `${ name }*` ], shape = { of, at, reach: 30, length: long, lift: 64, lie: s > 0.9 ? 10 : 22, flow: 'along' as const, lock: 0.34, thick: 1.15 };
	if ( s > 0.84 ) return [ { ...shape, tones: { white: 1 }, lock: 0.38 } ];
	const dark = 0.35 + 0.45 * s;
	return [ { ...shape, facing: [ 0, 0.8, - 0.6 ], tones: { sable: dark, rust: 0.95 - dark, bay: 0.05 } }, { ...shape, facing: [ 0, - 0.8, 0.6 ], tones: { sable: dark * 0.6, rust: 0.8 - dark * 0.6, tan: 0.2 } } ];

} );

const trail = ( { name, hang, fan }: Tail, i: number ): Trail => ( {
	bones: Array.from( { length: LINKS }, ( _, k ) => `${ name }${ k + 1 }` ), hang, fan, both: i > 0,
	swing: [ 4.4, 2.8 ], damp: 0.62, weight: 0.3, late: 0.07 * i, sway: { far: [ 6, 16 ], often: 0.38, from: 0.23 * i },
} );

const stands = FOX.acts!.look.keys[ 0 ][ 1 ];

export const NINE_TAILED_FOX: Kind = {
	...FOX,
	name: 'ninetails',
	unit: UNIT,
	bones: [ ...FOX.bones.filter( ( b ) => ! b.name.startsWith( 'tail' ) ), ...TAILS.flatMap( joints ) ],
	coat: { ...FOX_COAT, places: [ ...FOX_COAT.places.filter( ( p ) => ! p.of?.includes( 'tail*' ) ), ...TAILS.flatMap( brush ) ], marks: FOX_COAT.marks.filter( ( m ) => ! m.of?.includes( 'tail*' ) ) },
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
