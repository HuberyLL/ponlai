// The founder's and the smith's parts: gilt studs, a lion with a ring in its mouth, plates on the corners
// of a door, a bell for the wind, and what is forged of iron or cast of brass for a plain one.
//
// The studs of a great door are hemispheres 100 mm across and stand one breadth apart; the plates on its
// corners are 2 mm thick, as broad as the frame they hold.
import type { Carved, PartMaterial, Placed, Point, DrawnStroke as Stroke, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { arc, cloud, disc, laid, petal, ringed } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y, Z, boarded, carved, jog, standing } from '../Laying.ts';
import { BRASS, CAST, DARK_BRONZE, GREEN_BRONZE, METAL, forged, hoop, outward, sharp } from '../Making.ts';
import { curled, lionHead, sized } from './Beasts.ts';
import { dragon } from './Dragon.ts';
import { COATED, PAINTINGS, VERMILION, lacquered } from './Paints.ts';

type Mineral = Extract<PartMaterial, { kind: 'mineral' }>;
const { lacquer, paint } = PAINTINGS.materials, iron = COMMON.materials.iron as Mineral;
const MATERIALS: Record<string, PartMaterial> = {
	lacquer, paint, iron, timber: COMMON.materials.timber, timberEnd: COMMON.materials.timberEnd,
	gilt: METAL.gilt, bronze: METAL.bronze,
};

const STUD: Carved = { ...CAST, form: { kind: 'turned', line: [ [ 0, 0 ], ...sharp( [ 0, 0.056 ], [ 0.0035, 0.056 ], [ 0.0045, 0.05 ] ), ...arc( 0.004, 0, 0.05, Math.PI / 2, 0, 8 ).slice( 1 ) ] } };
const DOOR: Carved = { ...COATED, form: { kind: 'box', size: [ 1.24, 1.02, 0.07 ] }, layers: lacquered( VERMILION, { gesso: 0, lacquer: 0.025, dull: 0.4, rough: 0.27 } ), fine: 0.0019 };

/** The face on a great door: a lion's, its mane in curls round a plate, and the ring it holds. */
const KNOCKER = {
	face: { ...CAST, ...DARK_BRONZE, fine: 0.0009, edge: 0.0012, form: { kind: 'joined', soft: 0.004, of: [
		outward( [ [ - 0.006, 0 ], ...sharp( [ - 0.006, 0.122 ] ), [ 0.004, 0.124 ], [ 0.009, 0.118 ], [ 0.007, 0.112 ], [ 0.012, 0.06 ], [ 0.012, 0 ] ] ),
		...( [ [ 24, 0.106, 0.0135, 0.007 ], [ 19, 0.0865, 0.0145, 0.013 ] ] as const ).flatMap( ( [ count, r, size, z ], row ) => Array.from( { length: count }, ( _, k ) => { const a = ( k + 0.5 * row ) / count * 2 * Math.PI; return curled( [ r * Math.sin( a ), r * Math.cos( a ), z ], [ 0.5 * Math.sin( a ), 0.5 * Math.cos( a ), 1 ], size, 0.002 ); } ) ),
		...sized( lionHead( [ [ 1.42, 3, 0.1, 0.085 ], [ 1.0, 7, 0.45, 0.095 ] ] ), 0.182, [ 0, 0.002, - 0.016 ] ),
	] } } as Carved,
	ring: { ...CAST, ...DARK_BRONZE, fine: 0.0008, form: hoop( 0.069, 0.0068 ) } as Carved,
	// what the ring strikes
	boss: { ...CAST, ...DARK_BRONZE, fine: 0.0007, form: { kind: 'turned', line: [ [ - 0.004, 0 ], ...sharp( [ - 0.004, 0.026 ] ), [ 0.003, 0.0265 ], [ 0.0065, 0.022 ], [ 0.0085, 0.013 ], [ 0.014, 0.0105 ], [ 0.017, 0.005 ], [ 0.0175, 0 ] ], ribs: { count: 12, deep: 0.0016 } } } as Carved,
	// a plain house has two cups of brass on six-sided plates
	cup: { ...CAST, ...BRASS, fine: 0.0009, form: { kind: 'joined', soft: 0.002, of: [ { form: { kind: 'sawn', straight: true, thick: 0.003, line: Array.from( { length: 6 }, ( _, k ): Point => [ 0.083 * Math.cos( k * Math.PI / 3 ), 0.083 * Math.sin( k * Math.PI / 3 ) ] ) }, carved: [ { on: 'front', of: [ { line: Array.from( { length: 7 }, ( _, k ): Point => [ 0.076 * Math.cos( k * Math.PI / 3 ), 0.076 * Math.sin( k * Math.PI / 3 ) ] ), straight: true, wide: 0.0014, high: 0.0012, cut: true }, ...Array.from( { length: 6 }, ( _, k ) => disc( 0.067 * Math.cos( k * Math.PI / 3 ), 0.067 * Math.sin( k * Math.PI / 3 ), 0.0045, { high: 0.003 } ) ) ] } ] }, outward( [ [ 0, 0 ], [ 0, 0.052 ], [ 0.004, 0.0535 ], [ 0.012, 0.049 ], [ 0.024, 0.036 ], [ 0.031, 0.02 ], [ 0.033, 0.0125 ], [ 0.037, 0.011 ], [ 0.041, 0.0065 ], [ 0.042, 0 ] ] ), { form: hoop( 0.0085, 0.0026 ), at: [ 0, - 0.004, 0.045 ], turn: [ 0, Math.PI / 2, 0 ] } ] } } as Carved,
	leaf: { ...CAST, ...BRASS, fine: 0.0008, form: { kind: 'sawn', thick: 0.0035, line: [ [ 0.004, 0 ], [ 0.007, - 0.02 ], [ 0.017, - 0.045 ], [ 0.02, - 0.075 ], [ 0.012, - 0.1 ], ...sharp( [ 0, - 0.114 ] ), [ - 0.012, - 0.1 ], [ - 0.02, - 0.075 ], [ - 0.017, - 0.045 ], [ - 0.007, - 0.02 ], [ - 0.004, 0 ] ], holes: [ arc( 0, - 0.008, 0.0028, 0, 6.28, 8 ) ] }, carved: [ { on: 'front', of: [ { line: [ [ 0, - 0.03 ], [ 0, - 0.105 ] ], wide: 0.0012, high: 0.0009, cut: true }, ...[ - 1, 1 ].flatMap( ( e ) => [ 0.05, 0.066, 0.082 ].map( ( y ): Stroke => ( { line: [ [ 0, - y ], [ e * 0.012, - y + 0.006 ] ], wide: 0.0008, high: 0.0007, cut: true } ) ) ) ] } ] } as Carved,
};

/** The end of a plate cut like a cloud with three lobes, from ( 0, - w ) round to ( 0, w ), x outward. */
const lobes = ( w: number ): Point[] => [ [ 0, - w ], [ 0, - w ], [ 0.35 * w, - 0.92 * w ], [ 0.55 * w, - 0.62 * w ], [ 0.55 * w, - 0.62 * w ], [ 0.95 * w, - 0.72 * w ], [ 1.25 * w, - 0.4 * w ], [ 1.62 * w, - 0.16 * w ], [ 1.85 * w, 0 ], [ 1.85 * w, 0 ], [ 1.62 * w, 0.16 * w ], [ 1.25 * w, 0.4 * w ], [ 0.95 * w, 0.72 * w ], [ 0.55 * w, 0.62 * w ], [ 0.55 * w, 0.62 * w ], [ 0.35 * w, 0.92 * w ], [ 0, w ], [ 0, w ] ];
const W = 0.043, GILDED = { high: 0.0016 } as const;
/** a line that follows a rim, so far inside it, and the heads of the nails between the two */
const rimmed = ( line: readonly Point[], inner: readonly Point[], studs: readonly Point[] ): Stroke[] => [ { line: [ ...line, line[ 0 ] ], wide: 0.0018, high: 0.0014, swell: 'flat' }, { line: [ ...inner, inner[ 0 ] ], wide: 0.0011, high: 0.0012 }, ...studs.map( ( [ x, y ] ) => disc( x, y, 0.0048, { high: 0.0042 } ) ) ];
const PLATES = ( () => {

	const L = 0.27, corner = ( w: number, by: number ): Point[] => { const end = lobes( w ), a = end.map( ( [ x, y ] ): Point => [ x + L - by, y ] ), b = end.map( ( [ x, y ] ): Point => [ - y, x + L - by ] ); return [ ...sharp( [ - w, - w ] ), ...a, ...sharp( [ w, w ] ), ...b ]; };
	const line = corner( W, 0 ), look = { high: 0.0052, head: 4.8, claws: 4, scales: true } as const;
	const bar = ( w: number, l: number ): Point[] => [ ...lobes( w ).map( ( [ x, y ] ): Point => [ x + l, y ] ), ...lobes( w ).map( ( [ x, y ] ): Point => [ - x - l, - y ] ) ];
	return {
		corner: { ...CAST, fine: 0.0008, form: { kind: 'sawn', line, thick: 0.002 }, carved: [ { on: 'front', of: [ ...rimmed( line, corner( 0.8 * W, 0.006 ), [ [ 0, 0 ], [ 0.95 * L, 0.028 ], [ 0.95 * L, - 0.028 ], [ 0.028, 0.95 * L ], [ - 0.028, 0.95 * L ], [ L + 0.055, 0 ], [ 0, L + 0.055 ], [ 0.13, 0.036 ], [ 0.13, - 0.036 ], [ 0.036, 0.13 ], [ - 0.036, 0.13 ] ] ),
			...dragon( [ [ 0.215, 0.004 ], [ 0.175, 0.018 ], [ 0.13, - 0.012 ], [ 0.085, 0.014 ], [ 0.045, - 0.016 ], [ 0.018, - 0.02 ] ], { ...look, thick: 0.0062, back: 1, legs: [ [ 0.2, - 1, 0.6 ], [ 0.6, 1, 0.55 ] ] } ), ...dragon( [ [ 0.004, 0.215 ], [ 0.018, 0.175 ], [ - 0.012, 0.13 ], [ 0.014, 0.085 ], [ - 0.016, 0.05 ], [ - 0.02, 0.03 ] ], { ...look, thick: 0.0062, back: - 1, legs: [ [ 0.2, 1, 0.6 ], [ 0.6, - 1, 0.55 ] ] } ), ...laid( cloud( 0.1, 0.05, 0.5 ), { at: [ 0.268, 0.004 ], size: 0.028 } ), ...laid( cloud( 0.1, 0.05, 0.5 ), { at: [ 0.004, 0.268 ], size: 0.028 } ) ] } ] } as Carved,
		middle: { ...CAST, fine: 0.0008, form: { kind: 'sawn', line: bar( W, 0.13 ), thick: 0.002 }, carved: [ { on: 'front', of: [ ...rimmed( bar( W, 0.13 ), bar( 0.8 * W, 0.124 ), [ [ 0.185, 0 ], [ - 0.185, 0 ], [ 0.125, 0.034 ], [ 0.125, - 0.034 ], [ - 0.125, 0.034 ], [ - 0.125, - 0.034 ], [ 0, 0.036 ], [ 0, - 0.036 ] ] ), ...dragon( [ [ 0.075, 0.012 ], [ 0.04, 0.02 ], [ 0.012, - 0.01 ], [ - 0.025, 0.01 ], [ - 0.06, - 0.014 ], [ - 0.1, 0.006 ], [ - 0.13, 0 ] ], { ...look, thick: 0.0064, back: 1, legs: [ [ 0.2, - 1, 0.6 ], [ 0.35, 1, 0.55 ], [ 0.68, - 1, 0.55 ] ] } ), ...laid( [ { line: petal( 0, 1, 0.3 ), filled: true, ...GILDED, high: 0.16 } ], { at: [ 0.15, 0 ], size: 0.018, turn: - Math.PI / 2 } ) ] } ] } as Carved,
	};

} )();
/** the corner of a door leaf, seen with the lattice it frames cut away */
const LEAF = ( size: Vec ): Carved => ( { ...DOOR, form: { kind: 'box', size }, fine: 0.0015 } );

/** What a tower ends in, one metre high: a bowl turned over, petals on it, rings of cast iron on a pole, each smaller than the one below, a canopy, a moon and two pearls. */
const SPIRE: Carved = { ...CAST, fine: 0.0045, form: { kind: 'turned', line: [
	[ - 0.12, 0 ], ...sharp( [ - 0.12, 0.1 ], [ 0, 0.13 ], [ 0.03, 0.13 ], [ 0.035, 0.112 ] ), [ 0.06, 0.11 ], [ 0.09, 0.098 ], [ 0.115, 0.07 ], ...sharp( [ 0.125, 0.045 ] ), [ 0.135, 0.075 ], [ 0.15, 0.1 ], ...sharp( [ 0.17, 0.118 ], [ 0.172, 0.05 ], [ 0.185, 0.02 ] ),
	...Array.from( { length: 7 }, ( _, k ) => { const x = 0.215 + 0.062 * k, r = 0.098 - 0.0075 * k; return sharp( [ x, 0.02 ], [ x + 0.002, r - 0.012 ], [ x + 0.004, r ], [ x + 0.022, r ], [ x + 0.024, r - 0.012 ], [ x + 0.026, 0.02 ] ); } ).flat(),
	...sharp( [ 0.665, 0.018 ], [ 0.668, 0.075 ], [ 0.68, 0.078 ] ), [ 0.7, 0.055 ], [ 0.72, 0.02 ], ...sharp( [ 0.735, 0.014 ] ), [ 0.76, 0.034 ], [ 0.79, 0.045 ], [ 0.82, 0.034 ], ...sharp( [ 0.845, 0.013 ] ), [ 0.86, 0.026 ], [ 0.885, 0.034 ], [ 0.91, 0.026 ], ...sharp( [ 0.93, 0.01 ] ), [ 0.955, 0.013 ], [ 0.98, 0.009 ], [ 1, 0 ],
] } };

/** A bell under the corner of an eave: the wind takes the plate that hangs from its tongue. */
const BELL = {
	cup: { ...CAST, ...GREEN_BRONZE, fine: 0.0009, edge: 0.0012, form: { kind: 'joined', soft: 0.003, of: [
		{ form: { kind: 'turned', hollow: true, line: [ ...sharp( [ 0, 0.066 ] ), [ 0.014, 0.0615 ], [ 0.045, 0.0535 ], [ 0.095, 0.0475 ], [ 0.121, 0.0395 ], [ 0.133, 0.022 ], ...sharp( [ 0.135, 0 ], [ 0.13, 0 ] ), [ 0.128, 0.019 ], [ 0.117, 0.035 ], [ 0.093, 0.043 ], [ 0.045, 0.0485 ], [ 0.014, 0.0555 ], ...sharp( [ 0, 0.0595 ] ) ] }, carved: [ { on: 'round', times: 12, of: [ { line: [ [ - 0.1, 0.03 ], [ 0.1, 0.03 ] ], wide: 0.0016, high: 0.0022 }, { line: [ [ - 0.1, 0.088 ], [ 0.1, 0.088 ] ], wide: 0.0016, high: 0.0022 }, { line: [ [ - 0.1, 0.094 ], [ 0.1, 0.094 ] ], wide: 0.0009, high: 0.0013 }, ...[ 0.043, 0.059, 0.075 ].map( ( y ) => disc( 0, y, 0.0052, { high: 0.0048 } ) ) ] } ] },
		// (its mouth is cut in six arches)
		...Array.from( { length: 6 }, ( _, k ): Placed => { const a = ( k + 0.5 ) * Math.PI / 3; return { less: true, soft: 0.001, form: { kind: 'limb', line: [ [ - 0.017, 0, 0, 0.026 ], [ - 0.017, 0.09 * Math.cos( a ), 0.09 * Math.sin( a ), 0.032 ] ] } }; } ),
		{ form: hoop( 0.012, 0.0042 ), at: [ 0.144, 0, 0 ] },
	] } } as Carved,
	tongue: { ...CAST, ...GREEN_BRONZE, fine: 0.0009, form: { kind: 'joined', soft: 0.003, of: [ { form: { kind: 'limb', line: [ [ 0.12, 0, 0, 0.0028 ], [ - 0.045, 0, 0, 0.0028 ] ] } }, { form: { kind: 'ball', size: [ 0.03, 0.026, 0.026 ] }, at: [ 0.02, 0, 0 ] }, { form: hoop( 0.0065, 0.0022 ), at: [ - 0.05, 0, 0 ] } ] } } as Carved,
	sail: { ...CAST, ...GREEN_BRONZE, fine: 0.0008, form: { kind: 'sawn', thick: 0.0032, line: [ [ - 0.004, 0.0065 ], [ - 0.012, 0.012 ], [ - 0.018, 0.034 ], [ - 0.03, 0.046 ], [ - 0.043, 0.036 ], [ - 0.045, 0.022 ], [ - 0.045, 0.022 ], [ - 0.06, 0.03 ], [ - 0.075, 0.022 ], [ - 0.08, 0.008 ], ...sharp( [ - 0.092, 0 ] ), [ - 0.08, - 0.008 ], [ - 0.075, - 0.022 ], [ - 0.06, - 0.03 ], [ - 0.045, - 0.022 ], [ - 0.045, - 0.022 ], [ - 0.043, - 0.036 ], [ - 0.03, - 0.046 ], [ - 0.018, - 0.034 ], [ - 0.012, - 0.012 ], [ - 0.004, - 0.0065 ], [ 0.004, 0 ] ], holes: [ arc( - 0.005, 0, 0.0024, 0, 6.28, 8 ) ] } } as Carved,
	rafter: { ...PAINTINGS.gilded, form: { kind: 'box', size: [ 0.5, 0.11, 0.1 ] }, carved: undefined, surface: 'lacquer', edge: 0.004, layers: lacquered( [ [ 0.03, 0.15, 0.085 ], [ 0.026, 0.13, 0.075 ], [ 0.036, 0.17, 0.1 ] ], { gesso: 0.05, lacquer: 0.12, dull: 0.8, rough: 0.5 } ), fine: 0.0014 } as Carved,
};

const IRONWORK = {
	hook: forged( { kind: 'limb', line: [ [ 0, 0.06, 0, 0.0042 ], [ 0, 0.015, 0, 0.0042 ], [ 0.012, - 0.006, 0, 0.0042 ], [ 0.004, - 0.021, 0, 0.004 ], [ - 0.012, - 0.017, 0, 0.0034 ], [ - 0.0165, - 0.003, 0, 0.0024 ] ] } ),
	link: forged( hoop( 0.0105, 0.0032, 0.016 ) ), ring: forged( hoop( 0.041, 0.0052 ) ), staple: forged( { kind: 'limb', line: [ [ 0, 0, - 0.03, 0.0034 ], [ 0, 0, 0.004, 0.0034 ], [ 0, - 0.006, 0.013, 0.0034 ], [ 0, - 0.015, 0.013, 0.0034 ], [ 0, - 0.021, 0.004, 0.0034 ], [ 0, - 0.021, - 0.03, 0.0034 ] ] } ),
	// a plate like a flower of the wild apple
	flower: forged( { kind: 'sawn', thick: 0.0028, line: Array.from( { length: 32 }, ( _, k ): Point => { const a = k / 32 * 2 * Math.PI, r = 0.036 + 0.014 * Math.abs( Math.sin( 2 * a + Math.PI / 2 ) ) ** 0.7; return [ r * Math.cos( a ), r * Math.sin( a ) ]; } ) } ),
	strap: forged( { kind: 'sawn', thick: 0.0032, line: [ ...sharp( [ - 0.27, - 0.021 ] ), ...lobes( 0.021 ).map( ( [ x, y ] ): Point => [ x + 0.21, y ] ), ...sharp( [ - 0.27, 0.021 ] ) ] } ),
	cap: forged( { kind: 'turned', line: [ [ 0, 0 ], ...sharp( [ 0, 0.0135 ] ), [ 0.004, 0.0125 ], [ 0.0085, 0.0085 ], [ 0.0105, 0.003 ], [ 0.0105, 0 ] ], ribs: { count: 7, deep: 0.0009 } } ),
	lock: { ...CAST, ...BRASS, fine: 0.0008, form: { kind: 'joined', soft: 0.0006, of: [ { form: { kind: 'box', size: [ 0.088, 0.027, 0.021 ] } }, { form: { kind: 'box', size: [ 0.0055, 0.034, 0.025 ] }, at: [ 0.046, 0.003, 0 ] }, { form: { kind: 'box', size: [ 0.0055, 0.034, 0.025 ] }, at: [ - 0.046, 0.003, 0 ] }, { form: { kind: 'limb', line: [ [ 0.047, 0.008, 0, 0.0038 ], [ 0.049, 0.026, 0, 0.0038 ], [ 0.03, 0.035, 0, 0.0036 ], [ - 0.03, 0.035, 0, 0.0036 ], [ - 0.049, 0.026, 0, 0.0036 ], [ - 0.047, 0.008, 0, 0.0036 ] ] } } ] }, carved: [ { on: 'front', of: [ - 0.03, 0.03 ].flatMap( ( x ): Stroke[] => [ { line: [ [ x, - 0.02 ], [ x, 0.02 ] ], wide: 0.0011, high: 0.0009, cut: true }, ...laid( ringed( [ { line: petal( 0.1, 1, 0.42 ), filled: true, high: 0.1 } ], 5 ), { at: [ 0, 0 ], size: 0.0085 } ) ] ) } ] } as Carved,
	board: { ...COMMON.plank, size: [ 0.86, 0.03, 0.2 ] } as typeof COMMON.plank,
};

export const METALS = { materials: MATERIALS, stud: STUD, door: DOOR, knocker: KNOCKER, plates: PLATES, stile: LEAF( [ 0.098, 0.72, 0.06 ] ), rail: LEAF( [ 0.72, 0.098, 0.058 ] ), field: LEAF( [ 0.7, 0.62, 0.02 ] ), bell: BELL, spire: SPIRE, ironwork: IRONWORK };

export const METAL_SAMPLES: Readonly<Record<string, Sample<typeof METALS>>> = {
	studs: ( build, { stud, door }, seed ) => {

		const s = build.structure( { age: 0.35, damp: 0.02 }, seed ), y = 0.51;
		s.place( carved( s, 'door', door, 1 ), [ 0, y, - 0.035 ], X, Y );
		for ( let j = 0; j < 5; j ++ ) for ( let i = 0; i < 6; i ++ ) s.place( carved( s, 'stud', stud, 7 ), [ ( i - 2.5 ) * 0.2 + jog( s, 0.001 ), y + ( j - 2 ) * 0.2 + jog( s, 0.001 ), 0 ], [ jog( s, 0.02 ), jog( s, 0.02 ), 1 ], Y, { older: jog( s, 0.12 ) } );

	},
	knocker: ( build, { knocker, door }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.02 }, seed ), y = 0.5, at: Vec = [ - 0.24, y + 0.06, 0 ];
		s.place( carved( s, 'door', door, 1 ), [ 0, y, - 0.035 ], X, Y );
		s.place( carved( s, 'face', knocker.face, 1 ), at, X, Y );
		// (it hangs from the lower jaw and leans on the boss)
		s.place( carved( s, 'ring', knocker.ring, 1 ), [ at[ 0 ], at[ 1 ] - 0.11, 0.05 ], X, [ 0, 1, 0.42 ] );
		s.place( carved( s, 'boss', knocker.boss, 1 ), [ at[ 0 ], at[ 1 ] - 0.168, 0.002 ], Z, Y );
		s.place( carved( s, 'cup', knocker.cup, 1 ), [ 0.27, y + 0.04, 0.0015 ], X, Y );
		s.place( carved( s, 'leaf', knocker.leaf, 1 ), [ 0.27, y + 0.034, 0.047 ], [ 1, 0.02, 0 ], [ 0, 1, 0.12 ] );

	},
	cornerplates: ( build, { plates, stile, rail, field }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.02 }, seed ), x = - 0.32, y = 0.09;
		s.place( carved( s, 'stile', stile, 1 ), [ x, y + 0.31, - 0.03 ], X, Y );
		s.place( carved( s, 'rail', rail, 1 ), [ x + 0.049 + 0.36, y, - 0.031 ], X, Y );
		s.place( carved( s, 'field', field, 1 ), [ x + 0.049 + 0.35, y + 0.049 + 0.31, - 0.05 ], X, Y );
		// (nailed on when the lacquer was dry, which lies 7 mm thick)
		s.place( carved( s, 'corner plate', plates.corner, 1 ), [ x, y, 0.0082 ], X, Y );
		s.place( carved( s, 'middle plate', plates.middle, 1 ), [ x + 0.65, y, 0.0072 ], X, Y );
		s.place( carved( s, 'middle plate', plates.middle, 1 ), [ x, y + 0.585, 0.0082 ], Y, [ - 1, 0, 0 ] );

	},
	bell: ( build, { bell, ironwork }, seed ) => {

		const s = build.structure( { age: 0.55, damp: 0.08 }, seed ), y = 0.62;
		s.place( carved( s, 'rafter', bell.rafter, 1 ), [ 0, y + 0.115, - 0.13 ], [ 0, 0.12, 1 ], Y );
		s.place( carved( s, 'hook', ironwork.hook, 1 ), [ 0, y + 0.028, 0.03 ], X, Y );
		s.place( carved( s, 'bell', bell.cup, 1 ), [ 0.002, y - 0.166, 0.03 ], [ 0.03, 1, 0 ], [ 0, 0, 1 ] );
		s.place( carved( s, 'tongue', bell.tongue, 1 ), [ 0.004, y - 0.166, 0.03 ], [ 0.1, 1, 0 ], [ 0, 0, 1 ] );
		s.place( carved( s, 'sail', bell.sail, 1 ), [ - 0.002, y - 0.219, 0.03 ], [ 0.12, 1, 0.05 ], [ 1, 0, 0.25 ] );

	},
	ironwork: ( build, { ironwork: n }, seed ) => {

		const s = build.structure( { age: 0.6, damp: 0.05 }, seed ), high = 0.86, put = ( name: string, x: number, y: number, z: number, along: Vec = X, up: Vec = Y ) => s.place( carved( s, name, n[ name as 'ring' ], 3 ), [ x, y, z ], along, up );
		boarded( s, standing( [ 0, 0, 0 ] ), 'board', n.board, { wide: 1.02, long: high, breadth: [ 0.17, 0.22 ], loose: 0.001 } );
		// two straps with their nails, a ring on its plate, a chain with a lock in it
		for ( const y of [ 0.7, 0.16 ] ) {

			put( 'strap', - 0.23, y, 0.0165 );
			for ( const x of [ - 0.46, - 0.35, - 0.24, - 0.13, - 0.035 ] ) put( 'cap', x, y + jog( s, 0.002 ), 0.018, Z, [ jog( s, 1 ), 1, 0 ] );

		}
		put( 'flower', - 0.16, 0.44, 0.0165 );
		put( 'staple', - 0.16, 0.45, 0.018 );
		put( 'ring', - 0.16, 0.403, 0.0285, [ 1, 0.05, 0 ], [ 0, 1, 0.1 ] );
		put( 'flower', 0.27, 0.66, 0.0165 );
		put( 'staple', 0.27, 0.67, 0.018 );
		for ( let k = 0; k < 9; k ++ ) put( 'link', 0.27 + 0.0016 * k, 0.646 - k * 0.0308, 0.029 - 0.0006 * k, k % 2 ? [ 0.12, 0, 1 ] : [ 1, 0, 0.12 ], [ - 0.05, 1, 0.02 ] );
		put( 'lock', 0.285, 0.352, 0.03, [ 1, 0.07, 0.1 ], [ - 0.07, 1, 0 ] );
		for ( let k = 0; k < 6; k ++ ) put( 'cap', 0.1 + 0.075 * k, 0.12 + jog( s, 0.003 ), 0.0155, Z, [ jog( s, 1 ), 1, 0 ] );

	},
};
