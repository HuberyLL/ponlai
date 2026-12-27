// The nine-tailed fox ( 九尾狐 ), white: a fox's head with long amber eyes on a slender neck, long downy legs, and nine brushes that rise from its rump,
// bow over and come down again. A lady of the Tang's rouge at the end of its eyes and on its brow, and the tip of each brush as if dipped in cinnabar.
import { DOWN, EYES, fur, HIDES, STUFFS, whiskers } from '../Coats.ts';
import type { Card } from '../Card.ts';
import { blend, SILK, unitVector, type Layer, type Trail, type Triple } from '../../../../packages/render/creatures.ts';
import { TONES } from '../Palette.ts';

const DEG = Math.PI / 180;
/** A way out from the rump: so far round from straight behind to the left, and so high above the level. */
const toward = ( round: number, high: number ): Triple => [ Math.sin( round * DEG ) * Math.cos( high * DEG ), Math.sin( high * DEG ), - Math.cos( round * DEG ) * Math.cos( high * DEG ) ];

/** The middle tail and the four of the left side, from the highest to the lowest: how long each is, and which way it goes from its root, over its bow and at its end, spread and carried low. */
const TAILS = [
	{ long: 940, fan: [ [ 0, 80 ], [ 0, 34 ], [ 0, - 54 ] ] },
	{ long: 920, fan: [ [ 66, 74 ], [ 40, 42 ], [ 66, - 50 ] ] },
	{ long: 980, fan: [ [ 44, 52 ], [ 52, 20 ], [ 44, - 52 ] ] },
	{ long: 950, fan: [ [ 86, 34 ], [ 74, 6 ], [ 66, - 52 ] ] },
	{ long: 880, fan: [ [ 68, 4 ], [ 60, - 8 ], [ 48, - 60 ] ] },
].map( ( { long, fan }, i ) => {

	// ( low, they trail behind it in a sheaf, the middle one on top, and none on the ground )
	const [ way, mid, tip ] = fan.map( ( [ round, high ] ) => toward( round, high ) ), aside = [ 0, 13, 7, 24, 18 ][ i ], hang = { way: toward( 1.6 * aside, 40 - 8 * i ), mid: toward( aside, 12 - 5 * i ), tip: toward( 0.8 * aside, - 34 - i ) };
	return { name: `tail${ i }_`, long, rest: unitVector( blend( hang.way, way, 0.5 ) ), hang, fan: { way, mid, tip } };

} );

const LINKS = 8, [ middle, ...others ] = TAILS;
/** How much stouter each link of a brush is than it grows out of the rump: thin where nine stand side by side, then swelling, and pointed; and the same for its own tail, which is no thread to begin with. */
const PLUME = [ 1.05, 2, 3.3, 4.8, 6.2, 7.2, 6.4, 2.6 ], OWN = [ 0.55, 0.95, 1.6, 2.4, 3.2, 3.9, 3.8, 1.8 ];
const brush = ( name: string, by: number[] ) => Object.fromEntries( by.map( ( g, k ) => [ `${ name }${ k + 1 }`, g ] ) );

const carried = ( { hang, fan }: typeof TAILS[ number ], i: number ): Omit<Trail, 'bones'> => ( { hang, fan, both: i > 0, swing: [ 2.8, 1.5 ], damp: 0.6, weight: 0.3, late: 0.07 * i, sway: { far: [ 9, 15 ], often: 0.22, from: 0.23 * i } } );

/** Round the eyes a soft smoky shade on the lid, deepest over its outer half, and the lids' own dark rims, no more: no line runs on from the eye. */
const SHADED: Layer[] = [
	{ tones: { umber: 0.45, smoke: 0.55 }, where: { line: [ [ - 0.7, 0.62, 0.12 ], [ 0, 0.86, 0.3 ], [ 0.7, 0.74, 0.32 ], [ 1.2, 0.5, 0.1 ] ], soft: 0.3 }, share: 0.6 },
	// ( and the red a lady of the Tang wore at the end of her eyes, drawn up and out )
	{ tones: { rouge: 1 }, where: { line: [ [ 0.1, 0.58, 0.05 ], [ 0.75, 0.42, 0.2 ], [ 1.25, 0.3, 0.24 ], [ 1.8, 0.4, 0.13 ], [ 2.3, 0.62, 0.03 ] ], soft: 0.2, ragged: 0.05 }, share: 0.8 },
	{ tones: { black: 1 }, where: { beside: [ 'lid', 1.5 ], soft: 0.12, ragged: 0.02 }, share: 0.92 },
];
/** The flower she wore on her brow: one drop, broad below and drawn out upward. */
const FLOWER: Layer = { tones: { rouge: 1 }, where: { on: 'head', along: [ 0.98, 1.3 ], high: [ [ [ 0.98, 1 ], [ 1.05, 0.958 ], [ 1.12, 0.962 ], [ 1.3, 1 ] ], 1 ], soft: 0.02, ragged: 0.015 }, share: 0.95 };

export const NINE_TAILS: Card = {
	name: 'jiuwei', tall: 0.78,
	body: {
		// ( the fennec's small face and fine nose, with as much of the dog's muzzle as makes a grown fox of it )
		parts: { body: { dog: 0.55, fennec: 0.25, cat: 0.2 }, head: { fennec: 0.66, dog: 0.34 }, muzzle: { fennec: 0.55, dog: 0.45 }, eye: { fennec: 0.5, dog: 0.5 }, ear: 'dog', tail: 'cat' },
		grow: { head: 0.96, ear: 1.5, legs: 1.06, muzzle: 0.94, nose: 0.9 },
		neck: 54, nose: 16, eyes: { long: 1.3, open: 0.6, slant: 15 },
		limbs: others.map( ( { name, rest, long }, i ) => { const a = [ 18, 36, 59, 88 ][ i ] * Math.PI / 180; return { name, parent: 'pelvis', from: [ 0, 404, - 236 ], way: [ Math.sin( a ), 0.75 * Math.cos( a ), - 0.8 ], rest, long, links: LINKS, r: [ 6.4, 6, 5.6, 5.2, 4.8, 4.3, 3.7, 3, 2.2 ], hole: 5.2, step: 4 }; } ),
		first: { long: brush( 'tail', OWN.map( () => 2.2 ) ) },
		build: {
			long: { neck1: 1.1, neck2: 1.1, neck3: 1.1, radius: 1.06, hand: 1.08, tibia: 1.04, foot: 1.08 },
			girth: { chest: [ 0.94, 1 ], back: [ 0.92, 0.96 ], loin: [ 0.9, 0.94 ], neck2: 0.94, neck3: 0.92, radius: 0.92, hand: 0.94, tibia: 0.94, foot: 0.94, ...brush( 'tail', OWN ), ...Object.assign( {}, ...others.map( ( t ) => brush( t.name, PLUME ) ) ) },
			lean: { ear: [ 0, 2, 10 ] },
		},
	},
	coat: { tones: TONES, fur: fur( DOWN, 1, { sort: SILK, but: {
		cheek: { lock: 1.3, wild: 1.2 }, bib: { lift: 0.85, lock: 1.8, wild: 1.45 }, breast: { lift: 0.85, lock: 1.8, wild: 1.4 }, throat: { lift: 1.15, lock: 1.6, wild: 1.2 }, nape: { lock: 0.7, wild: 0.6 }, back: { lift: 0.85, lock: 0.55, wild: 0.5 }, flank: { lift: 0.85, lock: 0.6, wild: 0.5 }, rump: { lift: 0.85, lock: 0.55, wild: 0.5 }, arm: { lift: 0.9, lock: 0.6, wild: 0.5 }, thigh: { lift: 0.9, lock: 0.6, wild: 0.5 },
		tailRoot: { lift: 0.8, lock: 0.5, wild: 0.4, droop: 0 }, tail: { lift: 0.64, lock: 0.55, wild: 0.4, droop: 0.25, stout: 1.25 }, tailTip: { lift: 0.4, lock: 0.4, wild: 0.4, droop: 0.16, stout: 1.25 },
	} } ), paint: [
		{ tones: { ivory: 0.65, snow: 0.35 } },
		{ tones: { ash: 0.6, snow: 0.4 }, where: { on: [ 'fore', 'hind' ], along: [ 0.42, 1 ], soft: 0.16 } },
		{ tones: { ash: 0.3, snow: 0.4, ivory: 0.3 }, where: { on: 'head' } },
		// ( a breath of grey over the brow and the bridge, white from the eye down )
		{ tones: { mist: 0.7, ash: 0.3 }, where: { on: 'head', along: [ 0.75, 1.85 ], high: [ 0.45, 1 ], soft: 0.18 }, share: 0.6 },
		{ tones: { snow: 0.85, ivory: 0.15 }, where: { on: 'head', along: [ 0, 1.6 ], high: [ - 1, [ [ 0.3, 0.3 ], [ 0.9, 0.22 ], [ 1.5, 0 ] ] ], soft: 0.08 }, share: 0.9 },
		...SHADED,
		FLOWER,
		{ tones: { ash: 0.6, mist: 0.4 }, where: { on: 'ear', inner: false } },
		{ tones: { ivory: 0.55, ash: 0.45 }, where: { on: 'ear', inner: true } },
		{ tones: { umber: 0.35, smoke: 0.65 }, where: { on: 'ear', inner: [ 0.6, 1 ], along: [ 0.02, 0.9 ], soft: 0.12 }, share: 0.7 },
		{ tones: { ivory: 0.8, snow: 0.2 }, where: { on: 'tail' } },
		// ( each brush as if its tip had been dipped in cinnabar )
		{ tones: { rouge: 1 }, where: { on: 'tail', along: [ 0.8, 1 ], soft: 0.3 }, share: 0.3 },
		{ tones: { rouge: 1 }, where: { on: 'tail', along: [ 0.95, 1 ], soft: 0.2 }, share: 0.7 },
	] },
	eyes: { ...EYES.fox, pupil: [ 0.34, 0.68 ] }, whiskers: whiskers( 104, 0.18, 0.15 ), hide: HIDES.white, horn: STUFFS,
	walks: [ 6, 2 ], bears: { neck: 8, nose: 0 }, lids: 0.16,
	tail: carried( middle, 0 ),
	trails: others.map( ( t, i ) => ( { bones: Array.from( { length: LINKS }, ( _, k ) => `${ t.name }${ k + 1 }` ), ...carried( t, i + 1 ) } ) ),
};
