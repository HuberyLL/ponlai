// What is built with bamboo: the whole cane, the cane split, the strips woven, and how they are joined.
//
// The great canes of a building are moso and its kin: 60 to 120 mm across, a node every 150 to 400 mm, the wall
// about a tenth of that thick. They are cut green, go straw-yellow within months, brown over a hearth and grey in
// the rain. A half of one is a gutter and a tile, a slat of it a lath, and its skin, shaved to a millimetre, what
// mats and ties are made of.
import type { PlasterCoat as Coat, Culm, CulmCoat, CulmPiece, LaidRope, PartMaterial, Solid, Structure, ThinSheet, Timber, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { growCoat, growCulm, growPipe, layLine, layRope, limp, wayOf } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type Plane, type Sample, X, Y, Z, jog, sloping, spot, standing, timber, way } from '../Laying.ts';
import { type Mineral, THIN, kept, plainSkin } from '../Making.ts';
import { TRIBE } from '../Tribe.ts';
import { WALLS } from './Walls.ts';
import { WOODS } from './Woods.ts';

type Rind = Extract<PartMaterial, { kind: 'rind' }>;
type Timbered = Extract<PartMaterial, { kind: 'wood' }>;
const lime = COMMON.materials.lime as Mineral, yarn = TRIBE.materials.yarn as Rind, fibre = TRIBE.materials.fibre as Rind;

/** Its skin mirrors like varnish where it is whole; split, sawn or weathered it is as dull as any wood. */
const BAMBOO: Mineral = {
	...lime, shine: 0.28, finish: { shine: 0.5, grain: 0.12 },
	grain: { side: 0.05, texels: 1024, rough: { length: 0.003, high: 0.00004, fall: 0.8 }, grains: [ { size: 0.0006, high: 0.00003, differ: 0.12, share: 0.5 } ], pits: [], shade: 0.12, stain: 0.05 },
	weathering: { grime: { colour: [ 0.07, 0.052, 0.034 ], open: 0.12, low: 0.6 }, lichen: { colours: [ [ 0.3, 0.32, 0.25 ], [ 0.42, 0.4, 0.3 ] ], share: 0 }, soaked: [ 0.52, 0.46, 0.4 ], slick: 0.3, moss: 0.6 },
};
/** The fibre of a palm's trunk: nearly black, and it does not rot. */
const PALM: Rind = { ...yarn, ages: [ [ 0.075, 0.05, 0.036 ], [ 0.05, 0.034, 0.026 ], [ 0.034, 0.024, 0.02 ], [ 0.024, 0.018, 0.015 ], [ 0.015, 0.012, 0.01 ], [ 0.008, 0.007, 0.006 ] ], weathering: { ...yarn.weathering, bleached: [ 0.12, 0.1, 0.085 ], bleach: 0.4 } };

const MATERIALS: Record<string, PartMaterial> = {
	bamboo: BAMBOO, yarn, fibre, palm: PALM, palmFibre: { ...fibre, ages: PALM.ages, weathering: { ...fibre.weathering, bleached: [ 0.14, 0.12, 0.1 ], bleach: 0.4 } },
	earth: WALLS.materials.earth, lime, pine: kept( WOODS.materials.pine as Timbered ), pineEnd: WOODS.materials.pineEnd,
	thread: { ...lime, shine: 0.3, grain: { ...BAMBOO.grain }, weathering: BAMBOO.weathering },
};

// ---- the cane, as it is cut and as the years leave it

/** where mould has sat in it: small black flecks, longer than broad */
const FLECKS: CulmCoat = { colour: [ [ 0.05, 0.038, 0.026 ], [ 0.11, 0.08, 0.05 ] ], share: 0.02, cover: 0.6, size: [ 0.014, 0.004 ], sharp: 2, gather: 0.55, worn: 0.4, rough: 0.55 };

/** Dried in the shade for a year: straw-yellow, brown on its scars. */
const CURED: Culm = {
	surface: 'bamboo', tapers: 0.05, oval: 0.012, internode: [ 0.2, 0.34 ], zigzag: 0.015, bowed: 0.005, wall: 0.1,
	node: { scar: 0.013, ridge: 0.03, apart: 0.16 }, furrow: { deep: 0.07, share: 0.35 }, branched: 0.12, checks: { share: 0.12, wide: [ 0.0005, 0.0018 ] },
	skin: {
		beds: [ [ 0.49, 0.335, 0.135 ], [ 0.43, 0.275, 0.105 ], [ 0.54, 0.4, 0.19 ], [ 0.38, 0.225, 0.085 ] ], differ: 0.06, streaks: 0.2, ring: [ 0.13, 0.066, 0.028 ], bloom: { colour: [ 0.62, 0.53, 0.36 ], share: 0.4, reach: 0.012 }, rough: 0.3,
		coats: [
			{ colour: [ [ 0.6, 0.47, 0.24 ], [ 0.54, 0.4, 0.17 ] ], share: 0.4, cover: 0.6, size: [ 0.22, 0.03 ], worn: 0, rough: 0.33 },
			{ colour: [ [ 0.33, 0.175, 0.055 ], [ 0.26, 0.13, 0.045 ] ], share: 0.24, cover: 0.5, size: [ 0.16, 0.014 ], worn: 0.05, rough: 0.36 },
			FLECKS,
		],
	},
	wood: { outer: [ 0.5, 0.35, 0.155 ], inner: [ 0.65, 0.51, 0.29 ], lining: [ 0.5, 0.365, 0.19 ], dots: [ 0.15, 0.08, 0.035 ], fibres: 0.3 },
	fine: [ 0.005, 0.0009 ],
};
/** Cut this month: green, with white wax under every node. */
const GREEN: Culm = {
	...CURED, branched: 0.3, checks: { share: 0, wide: [ 0, 0 ] },
	skin: {
		beds: [ [ 0.07, 0.115, 0.032 ], [ 0.1, 0.145, 0.038 ], [ 0.055, 0.095, 0.03 ], [ 0.135, 0.165, 0.046 ] ], differ: 0.07, streaks: 0.14, ring: [ 0.2, 0.15, 0.07 ], bloom: { colour: [ 0.46, 0.5, 0.43 ], share: 0.8, reach: 0.017 }, shaded: { colour: [ 0.42, 0.4, 0.185 ], long: [ 0.02, 0.1 ], cover: 0.62 }, rough: 0.27,
		coats: [
			{ colour: [ [ 0.19, 0.2, 0.06 ], [ 0.26, 0.24, 0.085 ] ], share: 0.26, cover: 0.5, size: [ 0.25, 0.02 ], worn: 0, rough: 0.3 },
			{ colour: [ [ 0.21, 0.25, 0.17 ], [ 0.15, 0.2, 0.115 ] ], share: 0.3, cover: 0.45, size: [ 0.1, 0.012 ], worn: 0.5, rough: 0.6 },
			{ ...FLECKS, colour: [ [ 0.045, 0.05, 0.025 ], [ 0.09, 0.075, 0.035 ] ] },
		],
	},
	wood: { outer: [ 0.47, 0.44, 0.19 ], inner: [ 0.7, 0.63, 0.41 ], lining: [ 0.56, 0.47, 0.27 ], dots: [ 0.24, 0.17, 0.08 ], fibres: 0.2 },
};
/** A hundred years in the smoke of a hearth: red-brown to black, and polished by it. */
const SMOKED: Culm = {
	...CURED, checks: { share: 0.3, wide: [ 0.0006, 0.0022 ] },
	skin: {
		beds: [ [ 0.105, 0.05, 0.022 ], [ 0.155, 0.078, 0.032 ], [ 0.068, 0.034, 0.018 ], [ 0.195, 0.105, 0.044 ] ], differ: 0.14, streaks: 0.22, ring: [ 0.04, 0.02, 0.012 ], bloom: { colour: [ 0.24, 0.13, 0.058 ], share: 0.55, reach: 0.02 }, rough: 0.24,
		coats: [
			{ colour: [ [ 0.28, 0.145, 0.055 ], [ 0.22, 0.1, 0.036 ] ], share: 0.3, cover: 0.6, size: [ 0.3, 0.02 ], worn: 0, rough: 0.28 },
			{ colour: [ [ 0.03, 0.017, 0.012 ], [ 0.05, 0.025, 0.015 ] ], share: 0.36, cover: 0.65, size: [ 0.14, 0.022 ], worn: 0.12, rough: 0.36 },
		],
	},
	wood: { outer: [ 0.2, 0.105, 0.045 ], inner: [ 0.3, 0.18, 0.085 ], lining: [ 0.2, 0.115, 0.055 ], dots: [ 0.05, 0.026, 0.015 ], fibres: 0.35 },
};
/** Some years in the rain: its skin has gone from the side that looks up, and the fibres under it are silver with black mould. */
const GREYED: Culm = {
	...CURED, checks: { share: 0.5, wide: [ 0.0008, 0.003 ] },
	skin: {
		beds: [ [ 0.34, 0.25, 0.135 ], [ 0.29, 0.215, 0.12 ], [ 0.38, 0.3, 0.18 ] ], differ: 0.08, streaks: 0.26, ring: [ 0.075, 0.056, 0.04 ], bloom: { colour: [ 0.3, 0.27, 0.215 ], share: 0.3, reach: 0.014 }, rough: 0.5,
		coats: [
			{ colour: [ [ 0.33, 0.3, 0.245 ], [ 0.24, 0.215, 0.175 ] ], share: 0.6, cover: 0.86, size: [ 0.26, 0.016 ], up: 0.55, gather: 0.3, worn: 1, rough: 0.86 },
			{ colour: [ [ 0.42, 0.39, 0.33 ], [ 0.36, 0.33, 0.28 ] ], share: 0.3, cover: 0.6, size: [ 0.12, 0.006 ], sharp: 1.6, up: 0.3, worn: 1, rough: 0.88 },
			{ colour: [ [ 0.07, 0.062, 0.052 ], [ 0.13, 0.115, 0.095 ] ], share: 0.1, cover: 0.7, size: [ 0.055, 0.0045 ], sharp: 1.5, gather: 0.7, worn: 1, rough: 0.9 },
		],
	},
	wood: { outer: [ 0.24, 0.205, 0.155 ], inner: [ 0.33, 0.285, 0.22 ], lining: [ 0.3, 0.255, 0.19 ], dots: [ 0.075, 0.06, 0.045 ], fibres: 0.4 },
};
/** Under an eave or on a wall that the rain reaches now and then: yellow still, dull, grey in streaks. */
const WORN: Culm = {
	...CURED, checks: { share: 0.3, wide: [ 0.0006, 0.0022 ] },
	skin: { ...CURED.skin, beds: [ [ 0.45, 0.31, 0.135 ], [ 0.39, 0.265, 0.115 ], [ 0.49, 0.365, 0.18 ], [ 0.36, 0.225, 0.09 ] ], differ: 0.08, streaks: 0.22, bloom: { colour: [ 0.5, 0.43, 0.3 ], share: 0.35, reach: 0.013 }, rough: 0.4, coats: [ ...CURED.skin.coats, { colour: [ [ 0.35, 0.31, 0.24 ], [ 0.27, 0.235, 0.18 ] ], share: 0.33, cover: 0.75, size: [ 0.2, 0.013 ], up: 0.35, worn: 0.9, rough: 0.8 }, { colour: [ [ 0.075, 0.06, 0.045 ], [ 0.14, 0.11, 0.08 ] ], share: 0.03, cover: 0.6, size: [ 0.05, 0.0045 ], sharp: 1.5, gather: 0.7, worn: 0.8, rough: 0.8 } ] },
	wood: { outer: [ 0.36, 0.27, 0.15 ], inner: [ 0.47, 0.37, 0.225 ], lining: [ 0.43, 0.34, 0.21 ], dots: [ 0.11, 0.07, 0.04 ], fibres: 0.35 },
};
/** A cane picked for its straightness, as a builder does where it is to be tied: what goes round it lies on it everywhere. */
export const straight = ( n: Culm ): Culm => ( { ...n, bowed: 0.0008, zigzag: 0.005, tapers: 0.02, oval: 0.006 } );
/** A strip shaved from the skin of a cane, a millimetre thick: for mats, ties and splints. */
const stripOf = ( n: Culm, fine: Culm[ 'fine' ] = [ 0.004, 0.0008 ] ): Culm => ( { ...n, tapers: 0, oval: 0, bowed: 0, branched: 0, node: { scar: 0.004, ridge: 0.009, apart: 0.12 }, furrow: { deep: 0, share: 0 }, checks: { share: 0, wide: [ 0, 0 ] }, fine } );
const MATTED = stripOf( { ...CURED, skin: { ...CURED.skin, beds: [ [ 0.5, 0.33, 0.115 ], [ 0.44, 0.27, 0.09 ], [ 0.55, 0.39, 0.155 ] ], differ: 0.05 }, wood: { ...CURED.wood, outer: [ 0.53, 0.4, 0.2 ], inner: [ 0.62, 0.49, 0.275 ] } } );

// ---- what ties it

const ROPE: LaidRope = { ...TRIBE.rope, thick: 0.0062, yarns: 13, fine: 0.0012, frayed: 0.014, age: 0.42, fuzz: { per: 1500, length: [ 0.002, 0.009 ], thick: 0.00011 } };
/** two strands of palm fibre, as thick as a pencil's lead */
const BLACK_ROPE: LaidRope = { ...ROPE, yarn: 'palm', fibre: 'palmFibre', thick: 0.0042, strands: 2, pitch: 3.2, yarns: 9, age: 0.3, fuzz: { per: 2200, length: [ 0.002, 0.007 ], thick: 0.00012 } };
/** cotton or hemp, twice as thick as sewing thread */
const THREAD: ThinSheet = { ...THIN, surface: 'thread', waves: [], skin: plainSkin( [ [ 0.13, 0.035, 0.03 ], [ 0.1, 0.028, 0.025 ] ] ), fine: 0.0005, along: 0.0008 };

/** Mud and straw on the weave, limed: thinner than on a wall of rods, since the splits lie closer. */
const MUD: Coat = { ...WALLS.daub, thick: 0.02, waves: { length: 0.24, high: 0.005 }, marks: [ { kind: 'swept', on: [ 'top' ], wide: 0.09, long: 0.3, high: 0.0007, lines: { apart: 0.006, deep: 0.0004 } } ], off: { piece: 0.06, share: 0.16, length: 0.3, ragged: 0.005 }, layers: [ { ...WALLS.daub.layers![ 0 ], thick: 0.003, levels: 0.85, off: { share: 0.33, flake: 0.035, length: 0.34, ragged: 0.7, rubbed: 0.04 } } ] };

export const BAMBOOS = {
	materials: MATERIALS, green: GREEN, cured: CURED, smoked: SMOKED, greyed: GREYED, worn: WORN, matted: MATTED,
	splint: stripOf( { ...CURED, skin: { ...CURED.skin, beds: [ ...CURED.skin.beds, [ 0.3, 0.165, 0.06 ], [ 0.24, 0.125, 0.048 ] ], streaks: 0.1 } }, [ 0.006, 0.0007 ] ), lath: stripOf( { ...WORN, bowed: 0.002 }, [ 0.005, 0.001 ] ), tie: stripOf( WORN, [ 0.003, 0.0009 ] ),
	rope: ROPE, black: BLACK_ROPE, thread: THREAD, mud: MUD,
	post: { ...COMMON.beam, wood: 'pine', end: 'pineEnd', size: [ 1.2, 0.09, 0.09 ] } as Timber, stile: { ...WOODS.stile, wood: 'pine', end: 'pineEnd', size: [ 1, 0.06, 0.07 ] } as Timber,
};
type Numbers = typeof BAMBOOS;

// ---- how it is laid

const round5 = ( v: Vec ): Vec => [ Math.round( v[ 0 ] * 1e5 ) / 1e5, Math.round( v[ 1 ] * 1e5 ) / 1e5, Math.round( v[ 2 ] * 1e5 ) / 1e5 ];
/** One of `variants` of a piece of cane. */
export const cane = ( s: Structure, name: string, n: Culm, piece: CulmPiece, variants = 6 ) => s.kind( name, [ JSON.stringify( piece ) ], variants, ( mesh, own ) => growCulm( mesh, n, piece, own ), n );
/** A cane as a rope feels it, its middle at a place, running along `x`. */
const rounded = ( at: Vec, x: Vec, r: number, long = 9 ): Solid => ( a, b, c, out ) => {

	const p = [ a - at[ 0 ], b - at[ 1 ], c - at[ 2 ] ], s = p[ 0 ] * x[ 0 ] + p[ 1 ] * x[ 1 ] + p[ 2 ] * x[ 2 ], q = p.map( ( v, e ) => v - s * x[ e ] ), d = Math.hypot( ...q ) || 1e-9;
	for ( let e = 0; e < 3; e ++ ) out[ e ] = q[ e ] / d;
	return Math.abs( s ) > long / 2 ? Math.max( d - r, Math.abs( s ) - long / 2 ) : d - r;

};
/** Draws a line tight round what it ties: a thick cane under a thin rope takes many rounds, since each moves a point by a share of its own bend. */
const drawn = ( line: readonly Vec[], solids: readonly Solid[], thick: number ) => layLine( line, { solids, thick, pressed: 0.1, taut: 0.4, stiff: 0, grip: 0.1, rounds: 1100 } );
/** Turns round a cane that runs along x, side by side, from an angle and back to it. */
const coiled = ( r: number, step: number, turns: number, from = 0 ): Vec[] => Array.from( { length: Math.round( turns * 40 ) + 1 }, ( _, k ): Vec => { const a = from + k / 40 * 2 * Math.PI; return [ ( k / 40 - turns / 2 ) * step, r * Math.cos( a ), r * Math.sin( a ) ]; } );
/** A knot drawn tight, and its two ends: `up` is the way it stands out. It grows from where a rope comes out toward x. */
const knot = ( thick: number, ends: number ): Vec[] => {

	const t = 0.62 * thick, loop = Array.from( { length: 41 }, ( _, k ): Vec => { const a = 0.36 + k / 40 * ( 2 * Math.PI - 0.72 ); return [ t * ( 2 + Math.cos( 3 * a ) ) * Math.cos( 2 * a ), t * ( 1.6 + 1.15 * Math.sin( 3 * a ) ), t * ( 2 + Math.cos( 3 * a ) ) * Math.sin( 2 * a ) ]; } );
	const a = loop[ 0 ], b = loop[ 40 ], out = ( p: Vec, e: number ): Vec[] => [ 1, 2, 3, 4 ].map( ( k ): Vec => [ p[ 0 ] + ( 0.2 + 0.24 * e ) * ends * k / 4, p[ 1 ] + 0.1 * ends * k / 4, p[ 2 ] + e * ends * k / 4 + 0.05 * ends * ( k / 4 ) ** 2 ] );
	return limp( [ ...out( a, 1 ).reverse(), ...loop.filter( ( _, k ) => k % 2 === 0 ), ...out( b, - 1 ) ], 4 );

};

/** Canes side by side on the ground, and others in the hollows between them: where the middle of each lies, across and up. */
function stacked( radii: readonly number[], over: ReadonlyArray<readonly [ first: number, radius: number, ...rest: unknown[] ]> ): Array<readonly [ number, number, number ]> {

	const out: Array<readonly [ number, number, number ]> = [];
	radii.forEach( ( r, k ) => out.push( [ k ? out[ k - 1 ][ 0 ] + 2 * Math.sqrt( r * radii[ k - 1 ] ) + 0.001 : 0, r, r ] ) );
	for ( const [ k, r ] of over ) {

		const [ x0, y0, r0 ] = out[ k ], [ x1, y1, r1 ] = out[ k + 1 ], d = Math.hypot( x1 - x0, y1 - y0 ), a = r0 + r, b = r1 + r, u = ( d * d + a * a - b * b ) / ( 2 * d ), h = Math.sqrt( Math.max( 0, a * a - u * u ) ), ex = ( x1 - x0 ) / d, ey = ( y1 - y0 ) / d;
		out.push( [ x0 + u * ex - h * ey, y0 + u * ey + h * ex, r ] );

	}
	return out;

}

/** A strip woven over and under others: at each crossing it lies above ( 1 ) or below; `apart` how far these are from one another, `high` how far it lies off the middle. */
function wovenLine( signs: readonly number[], apart: number, high: number, reach: number ): Vec[] {

	const n = signs.length, long = ( n - 1 ) * apart + 2 * reach, count = Math.round( long / 0.0025 );
	return Array.from( { length: count + 1 }, ( _, i ): Vec => {

		const x = i / count * long - long / 2, u = Math.max( 0, Math.min( n - 1.0001, ( x + long / 2 - reach ) / apart ) ), k = Math.floor( u ), f = Math.max( 0, Math.min( 1, ( u - k - 0.26 ) / 0.48 ) ), t = f * f * ( 3 - 2 * f );
		return round5( [ x, high * ( signs[ k ] * ( 1 - t ) + signs[ k + 1 ] * t ), 0 ] );

	} );

}

/** A binding of split cane round a cane that runs along `x` through `at`: so many turns side by side, `r` toward `up` and `deep` across. */
function banded( s: Structure, n: Culm, at: Vec, x: Vec, r: number, turns: number, wide = 0.0055, up: Vec = Y, deep = r ): void {

	const m = Math.round( turns * 40 ), line = coiled( 1, wide * 1.06, turns, 2.6 ).map( ( [ a, b, c ], k ): Vec => { const q = 0.0007 - 0.0035 * Math.max( 0, 1 - Math.min( k, m - k ) / 5 ); return round5( [ a, ( r + q ) * b, ( deep + q ) * c ] ); } ), faces = line.map( ( p ): Vec => round5( [ 0, p[ 1 ], p[ 2 ] ] ) );
	s.place( cane( s, 'band', n, { long: 0, radius: 0.04, arc: wide / 0.04, thin: 0.0009, flat: 1, line, faces }, 3 ), at, x, up );

}

export const BAMBOO_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	// a heap of canes for a house: green, dried, out of an old roof, out of the rain
	bamboo: ( build, { green, cured, smoked, greyed }, seed ) => {

		const s = build.structure( { age: 0.12, damp: 0 }, seed ), turn = 0.92, A: Vec = [ Math.cos( turn ), 0, Math.sin( turn ) ], C: Vec = [ Math.sin( turn ), 0, - Math.cos( turn ) ], long = 1.5;
		const row: ReadonlyArray<readonly [ Culm, number ]> = [ [ greyed, 0.047 ], [ greyed, 0.04 ], [ greyed, 0.052 ], [ smoked, 0.041 ], [ smoked, 0.034 ], [ smoked, 0.045 ], [ cured, 0.05 ], [ cured, 0.042 ], [ cured, 0.056 ], [ green, 0.047 ], [ green, 0.054 ], [ green, 0.043 ] ];
		const over: ReadonlyArray<readonly [ number, number, Culm ]> = [ [ 0, 0.015, greyed ], [ 1, 0.036, greyed ], [ 3, 0.04, smoked ], [ 4, 0.0125, smoked ], [ 6, 0.045, cured ], [ 7, 0.0165, cured ], [ 9, 0.041, green ], [ 10, 0.0145, green ] ];
		const places = stacked( row.map( ( [ , r ] ) => r ), over ), middle = places[ row.length - 1 ][ 0 ] / 2;
		places.forEach( ( [ x, y, r ], k ) => {

			const n = k < row.length ? row[ k ][ 0 ] : over[ k - row.length ][ 2 ], off = jog( s, 0.09 ), slim = r < 0.02, roll = 0.5 * jog( s, 1 );
			s.place( cane( s, 'cane', slim ? { ...n, internode: [ 0.16, 0.26 ], fine: [ 0.004, 0.0006 ] } : n, { long, radius: r }, 50 ), [ C[ 0 ] * ( x - middle ) + A[ 0 ] * off, y + 0.0008, C[ 2 ] * ( x - middle ) + A[ 2 ] * off ], A, [ roll * C[ 0 ], 1, roll * C[ 2 ] ], { older: jog( s, 0.1 ) } );

		} );

	},
	// halves, quarters and slats, and a cane beaten out into a board
	bamboosplit: ( build, { cured, green, worn }, seed ) => {

		const s = build.structure( { age: 0.15, damp: 0 }, seed ), down: Vec = [ 0, - 1, 0 ], long = 1.15;
		const lay = ( name: string, n: Culm, piece: Omit<CulmPiece, 'long'>, z: number, y: number, up: Vec, x = 0 ) => s.place( cane( s, name, n, { long, ...piece }, 40 ), [ x + jog( s, 0.03 ), y + 0.0008, z ], [ 1, 0, jog( s, 0.012 ) ], up, { older: jog( s, 0.1 ) } );
		lay( 'board', cured, { radius: 0.05, arc: 2 * Math.PI, flat: 1, inside: 'broken', beaten: { apart: 0.013, high: 0.0034 } }, - 0.36, 0.007, down );
		lay( 'half', green, { radius: 0.046, arc: 3.06, inside: 'whole' }, - 0.13, 0.046, down );
		lay( 'half', cured, { radius: 0.05, arc: 3.08, inside: 'whole' }, - 0.022, 0.05, down );
		lay( 'half', cured, { radius: 0.047, arc: 3.0, inside: 'broken' }, 0.085, 0.047, down );
		lay( 'half', cured, { radius: 0.045, arc: 3.12, inside: 'broken' }, 0.19, 0, Y );
		lay( 'quarter', cured, { radius: 0.05, arc: 1.55, inside: 'broken' }, 0.285, 0.05, down );
		lay( 'quarter', worn, { radius: 0.048, arc: 1.5, inside: 'trimmed' }, 0.368, 0.048 * - 0.72, Y );
		[ 0.034, 0.028, 0.031, 0.024, 0.029, 0.021 ].forEach( ( w, k ) => lay( 'slat', k === 1 ? green : cured, { radius: 0.05, arc: w / 0.05, flat: 0.2, inside: 'trimmed' }, 0.43 + 0.0375 * k, 0.0062, k % 2 ? down : Y ) );

	},
	// halves, one hollow up and the next over the joint, on rafters and purlins of whole cane
	bambooroof: ( build, { greyed, worn, smoked }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.08 }, seed ), pitch = 0.5, r = 0.05, long = 1.5, p: Plane = sloping( pitch, [ 0, 0.42, 0.5 ] ), step = 2.14 * r, wall = 0.2 * r, count = 7, bearer = 0.034, rafter = 0.042;
		for ( const e of [ - 0.52, 0.02, 0.55 ] ) s.place( cane( s, 'rafter', smoked, { long: 1.62, radius: rafter }, 5 ), spot( p, e, long / 2 + 0.17, - 2 * bearer - rafter ), way( p, 0, 1 ), p.out, { older: - 0.2 } );
		for ( const b of [ 0.2, 0.74, 1.3 ] ) s.place( cane( s, 'purlin', smoked, { long: 1.66, radius: bearer }, 5 ), spot( p, 0, b, - bearer ), X, p.out, { older: - 0.2 } );
		for ( let i = 0; i <= count; i ++ ) {

			const a = ( i - count / 2 ) * step;
			s.place( cane( s, 'trough', worn, { long, radius: r, arc: 2.98, inside: 'broken' }, 6 ), spot( p, a + jog( s, 0.002 ), long / 2 + jog( s, 0.012 ), r + 0.001 ), way( p, jog( s, 0.002 ), - 1 ), way( p, 0, 0, - 1 ), { older: jog( s, 0.15 ) } );
			if ( i < count ) s.place( cane( s, 'cover', greyed, { long, radius: r, arc: 3.02, inside: 'broken' }, 7 ), spot( p, a + step / 2 + jog( s, 0.002 ), long / 2 - 0.012 + jog( s, 0.016 ), 0.001 + wall + 0.0035 + jog( s, 0.001 ) ), way( p, jog( s, 0.003 ), - 1 ), p.out, { older: jog( s, 0.2 ) } );

		}

	},
	// splits woven between stakes, mud on them and lime on the mud, in the frame of a house of the south-west
	bamboowattle: ( build, { lath, worn, mud, post }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.05 }, seed ), wide = 1.2, high = 0.98, apart = 0.2, back = - 0.03, p = standing( [ 0, 0.03, back ] ), count = Math.round( wide / apart );
		for ( const e of [ - 1, 1 ] ) s.place( timber( s, 'post', post, 2, 1.16 ), [ e * ( wide / 2 + 0.043 ), 0.53, - 0.03 ], Y, Z, { older: - 0.2 } );
		for ( let i = 0; i < count; i ++ ) s.place( cane( s, 'stake', worn, { long: high + 0.06, radius: 0.045, arc: 0.7, flat: 0.1, inside: 'trimmed' }, 5 ), spot( p, ( i + 0.5 ) * apart - wide / 2, high / 2 ), way( p, jog( s, 0.006 ), 1 ), way( p, 0, 0, i % 2 ? 1 : - 1 ), { older: jog( s, 0.1 ) } );
		for ( let k = 0, b = 0.014; b < high - 0.012; k ++ ) {

			// (one goes before a stake and the next behind it; every other one shows its inner side)
			const w = 0.022 + 0.0035 * Math.floor( 3 * s.rng() ), turn = s.rng() < 0.62 ? 1 : - 1, line = wovenLine( Array.from( { length: count }, ( _, i ) => ( ( i + k ) % 2 ? 1 : - 1 ) * turn ), apart, 0.0062, apart / 2 - 0.002 ), own = Math.floor( 3 * s.rng() );
			s.place( cane( s, `lath ${ own }`, lath, { long: 0, radius: 0.045, arc: w / 0.045, thin: 0.0028, flat: 0.55, line }, 3 ), spot( p, 0, b + w / 2 ), way( p, 1, jog( s, 0.004 ) ), way( p, 0, jog( s, 0.03 ), turn ), { older: jog( s, 0.15 ) } );
			b += w + 0.0015 + 0.003 * s.rng();

		}
		s.place( s.kind( 'mud', [], 1000, ( mesh, own ) => growCoat( mesh, mud, wide - 0.002, high, own, ( x, z ) => 1.3 * Math.max( 0, 0.8 * x + 0.6 * z + 0.12 ) - 0.2 ) ), [ 0, 0.03 + high / 2, back + 0.0085 ], X, Z );

	},
	// strips two over and two under, their direction turned back every hand's breadth
	bamboomat: ( build, { matted, worn, tie }, seed ) => {

		const s = build.structure( { age: 0.18, damp: 0 }, seed ), pitch = 0.0208, nx = 54, ny = 46, turnsAt = 9, high = 0.00095, p = standing( [ 0, 0.52, 0 ] ), zig = ( i: number ) => turnsAt - Math.abs( ( i % ( 2 * turnsAt ) ) - turnsAt ), over = ( i: number, j: number ) => ( zig( i ) + j ) % 4 < 2 ? 1 : - 1;
		const strip = ( w: number, line: Vec[] ): CulmPiece => ( { long: 0, radius: 0.05, arc: w / 0.05, thin: 0.0011, flat: 0.8, line } );
		// (those that run up show their skin, those that run across their inner side)
		for ( let i = 0; i < nx; i ++ ) s.place( cane( s, 'up', matted, strip( 0.0198 + 0.0005 * Math.floor( 3 * s.rng() ), wovenLine( Array.from( { length: ny }, ( _, j ) => over( i, j ) ), pitch, high, pitch ) ), 4 ), spot( p, ( i - ( nx - 1 ) / 2 ) * pitch + jog( s, 0.0004 ), 0 ), way( p, jog( s, 0.0004 ), 1 ), way( p, 0, 0, 1 ), { older: jog( s, 0.14 ) } );
		for ( let j = 0; j < ny; j ++ ) s.place( cane( s, 'across', matted, strip( 0.0198 + 0.0005 * Math.floor( 3 * s.rng() ), wovenLine( Array.from( { length: nx }, ( _, i ) => over( i, j ) ), pitch, high, pitch ) ), 4 ), spot( p, 0, ( j - ( ny - 1 ) / 2 ) * pitch + jog( s, 0.0004 ) ), way( p, 1, jog( s, 0.0004 ) ), way( p, 0, 0, - 1 ), { older: jog( s, 0.14 ) } );
		// (held between halves of thin cane, bound through the mat)
		const w = nx * pitch, h = ny * pitch, r = 0.019, held = ( long: number, a: number, b: number, u: number, v: number, lift = 0 ) => {

			for ( const e of [ 1, - 1 ] ) s.place( cane( s, 'batten', straight( worn ), { long, radius: r, arc: 3.05, inside: 'broken' }, 4 ), spot( p, a, b, e * ( 0.0024 + lift ) ), way( p, u, v ), way( p, 0, 0, e ), { older: jog( s, 0.1 ) } );
			for ( let k = 0, m = Math.round( long / 0.24 ); k < m; k ++ ) { const t = ( ( k + 0.5 ) / m - 0.5 ) * long + jog( s, 0.01 ); banded( s, tie, spot( p, a + t * u, b + t * v, 0 ), way( p, u, v ), r + 0.0006, 3.3, undefined, way( p, - v, u ), r + 0.003 + lift ); }

		};
		for ( const e of [ - 1, 1 ] ) held( h + 0.05, e * ( w / 2 - 0.012 ), 0, 0, 1 );
		for ( const b of [ h / 2 - 0.012, - h / 2 + 0.012 ] ) held( w - 0.066, 0, b, 1, 0 );
		held( w - 0.066, 0, 0.07, 1, 0 );

	},
	// let half down before an opening, the rest of it still in the roll
	bambooblind: ( build, { splint, thread, cured, rope, stile }, seed ) => {

		const s = build.structure( { age: 0.2, damp: 0 }, seed ), wide = 0.92, step = 0.0033, down = 0.56, top = 0.98, front = 0.03, wound = 0.6;
		// (the opening)
		for ( const e of [ - 1, 1 ] ) s.place( timber( s, 'stile', stile, 2, 1.12 ), [ e * ( wide / 2 + 0.05 ), 0.54, - 0.02 ], Y, X );
		s.place( timber( s, 'head', stile, 1, wide + 0.16 ), [ 0, 1.13, - 0.018 ], X, Y );
		s.place( timber( s, 'sill', stile, 1, wide + 0.16 ), [ 0, 0.0, - 0.018 ], X, Y );
		// (one line that every splint and every thread follows: straight down, then round and round into the roll)
		const thick = 0.033, roll: Vec = [ 0, top - down, front + thick ], places: Array<{ at: Vec; out: Vec }> = [];
		for ( let k = 0; k * step < down; k ++ ) places.push( { at: [ 0, top - k * step, front ], out: [ 0, 0, 1 ] } );
		const turns = wound / ( 2 * Math.PI * 0.02 );
		for ( let a = 0, r = thick; r > 0.007 && a < turns * 2 * Math.PI; ) {

			places.push( { at: [ 0, roll[ 1 ] - r * Math.sin( a ), roll[ 2 ] - r * Math.cos( a ) ], out: [ 0, Math.sin( a ), Math.cos( a ) ] } );
			a += step / r;
			r = thick - 0.0031 * a / ( 2 * Math.PI );

		}
		for ( const { at, out } of places ) s.place( cane( s, 'splint', splint, { long: wide, radius: 0.02, arc: 0.0027 / 0.02, thin: 0.0016, flat: 0 }, 40 ), [ jog( s, 0.0012 ), at[ 1 ] + jog( s, 0.0002 ), at[ 2 ] ], [ s.rng() < 0.5 ? 1 : - 1, jog( s, 0.0004 ), 0 ], out, { older: jog( s, 0.2 ) } );
		// (each thread passes before one splint and behind the next, its fellow the other way)
		for ( const side of [ 1, - 1 ] ) {

			const line = places.flatMap( ( { at, out }, k ): Vec[] => { const e = side * ( k % 2 ? 1 : - 1 ) * 0.00125; return [ round5( [ side * 0.0004, at[ 1 ] + e * out[ 1 ], at[ 2 ] + e * out[ 2 ] ] ) ]; } ), warp = s.kind( 'warp', [ side ], 1, ( mesh, own ) => growPipe( mesh, thread, wayOf( limp( line, 3 ), [ 1, 0, 0 ] ), 0.0006, own ) );
			for ( let i = 0; i < 7; i ++ ) s.place( warp, [ ( i - 3 ) * 0.142, 0, 0 ], X, Y );

		}
		for ( const e of [ 1, - 1 ] ) s.place( cane( s, 'head rail', cured, { long: wide + 0.02, radius: 0.017, arc: 3.0, inside: 'broken' }, 3 ), [ 0, top + 0.004, front + e * 0.0018 ], X, [ 0, 0, e ] );
		// (two cords carry the roll, from hooks in the head)
		const round = thick + 0.0045, cord = limp( [ [ 0, 1.1, front + 0.006 ], [ 0, top + 0.03, front + 0.0205 ], [ 0, top - 0.02, front + 0.0215 ], [ 0, 0.7, front + 0.05 ], ...Array.from( { length: 10 }, ( _, k ): Vec => { const a = 0.05 + k / 9 * Math.PI; return [ 0, roll[ 1 ] - round * Math.sin( a ), roll[ 2 ] + round * Math.cos( a ) ]; } ), [ 0, 0.7, front - 0.006 ], [ 0, top - 0.02, front - 0.012 ], [ 0, top + 0.03, front - 0.0205 ], [ 0, 1.1, front - 0.006 ] ], 8 );
		for ( const x of [ - 0.29, 0.29 ] ) s.place( s.kind( 'cord', [], 2, ( mesh, own ) => layRope( mesh, { ...rope, thick: 0.0042, yarns: 8, frayed: 0 }, cord, own ) ), [ x, 0, 0 ], X, Y );

	},
	// splits side by side between rails of halves, tied through with black rope
	bamboofence: ( build, { worn, greyed, black, post }, seed ) => {

		const s = build.structure( { age: 0.35, damp: 0.08 }, seed ), wide = 1.36, high = 1.12, p = standing(), r = 0.031;
		for ( const e of [ - 1, 1 ] ) s.place( timber( s, 'post', { ...post, size: [ 1.24, 0.1, 0.1 ] }, 2, 1.24 ), [ e * ( wide / 2 + 0.052 ), 0.6, 0 ], Y, Z, { older: - 0.05 } );
		for ( let a = - wide / 2 + 0.002; a < wide / 2 - 0.018; ) {

			const w = 0.032 + 0.004 * Math.floor( 4 * s.rng() ), out = jog( s, 0.0012 );
			s.place( cane( s, 'slat', worn, { long: high, radius: 0.045, arc: w / 0.045, flat: 0.05, inside: 'trimmed' }, 8 ), spot( p, a + w / 2, high / 2 + 0.03 + jog( s, 0.003 ), out ), way( p, jog( s, 0.0025 ), s.rng() < 0.7 ? 1 : - 1 ), way( p, jog( s, 0.05 ), 0, 1 ), { older: jog( s, 0.22 ) } );
			a += 0.985 * w;

		}
		// (halves before and behind, and one on top against the rain)
		const rails = [ 0.2, 0.62, 1.03 ], gap = 0.0065;
		for ( const y of rails ) {

			for ( const e of [ 1, - 1 ] ) s.place( cane( s, 'rail', e > 0 ? worn : greyed, { long: wide, radius: r, arc: 3.04, inside: 'whole' }, 6 ), [ 0, y, e * gap ], [ s.rng() < 0.5 ? 1 : - 1, 0, 0 ], [ 0, 0, e ], { older: jog( s, 0.15 ) } );
			for ( let i = 0; i < 4; i ++ ) {

				const x = ( i - 1.5 ) * 0.36 + jog( s, 0.012 );
				s.place( s.kind( 'tie', [ y === rails[ 2 ] ? 1 : 0 ], 3, ( mesh, own ) => layRope( mesh, { ...black, frayed: 0 }, coiled( 1, black.thick * 1.02, 2.2, 2.2 ).map( ( [ a, b, c ] ): Vec => { const d = r + 0.0016, side = Math.max( - 1, Math.min( 1, c ) ); return [ a, b * d, side * d + Math.sign( side ) * gap * Math.min( 1, 3 * Math.abs( side ) ) ]; } ), own ) ), [ x, y, 0 ], X, Y );
				s.place( s.kind( 'knot', [], 5, ( mesh, own ) => layRope( mesh, black, knot( black.thick, 0.034 + 0.01 * ( own % 7 ) / 7 ), own ) ), [ x + 0.001, y, gap + r + 0.001 ], [ 0.12, - 1, 0.05 ], Z );

			}

		}
		s.place( cane( s, 'cap', greyed, { long: wide, radius: 0.05, arc: 3.06, inside: 'broken' }, 3 ), [ 0, high + 0.034 - 0.036, 0 ], X, Y, { older: 0.2 } );

	},
	// whole thin canes before and behind the rails, cut just above a node so that no rain stands in them
	bamboorails: ( build, { cured, worn, black }, seed ) => {

		const s = build.structure( { age: 0.28, damp: 0.06 }, seed ), r = 0.0165, rail = 0.021, rails = [ 0.24, 0.56, 0.88 ], long = 1.06, slim = { ...straight( cured ), internode: [ 0.16, 0.24 ] as const, fine: [ 0.004, 0.0007 ] as const }, posts = [ - 0.66, 0.66 ];
		for ( const x of posts ) s.place( cane( s, 'post', straight( worn ), { long: 1.2, radius: 0.043, nodes: [ 0.16, 0.42, 0.7, 0.96, 1.182 ] }, 4 ), [ x, 0.6, 0 ], Y, Z );
		for ( const y of rails ) s.place( cane( s, 'rail', straight( worn ), { long: 1.56, radius: rail }, 5 ), [ jog( s, 0.03 ), y, 0.043 + rail ], [ s.rng() < 0.5 ? 1 : - 1, 0, 0 ], Y );
		const tie = ( name: string, x: number, y: number, z: number, e: number, a: number ) => s.place( s.kind( name, [], 3, ( mesh, own ) => {

			// (over the crossing aslant, twice each way, and a knot before it)
			const d = black.thick, line: Vec[] = [];
			for ( const g of [ 1, - 1 ] ) for ( let k = 0; k <= 80; k ++ ) { const q = k / 40 * 2 * Math.PI - Math.PI / 2, c = Math.cos( q ), v = Math.sin( q ), f = 1 / Math.max( Math.abs( c ), Math.abs( v ) ) ** 0.6, b = ( k / 40 - 1 ) * d; line.push( [ c * f * ( a + 0.01 ) + b, g * c * f * ( a + 0.01 ) - g * b, v * f * ( v > 0 ? 2 * a + d : 2 * rail + d ) ] ); }
			layRope( mesh, { ...black, frayed: 0 }, drawn( line, [ rounded( [ 0, 0, - rail ], [ 1, 0, 0 ], rail ), rounded( [ 0, 0, a ], [ 0, 1, 0 ], a ) ], d ), own );
			layRope( mesh, black, knot( d, 0.03 + 0.012 * ( own % 5 ) / 5 ).map( ( [ u, v, w ] ): Vec => [ w, - u, 2 * a + 0.6 * d + v ] ), own + 1 );

		} ), [ x, y, z ], [ e, 0, 0 ], Y );
		for ( const x of posts ) for ( const y of rails ) tie( 'post tie', x, y, 0.043, - 1, 0.043 );
		for ( let i = 0; i < 8; i ++ ) {

			const x = ( i - 3.5 ) * 0.155 + jog( s, 0.006 ), before = i % 2 === 0, z = 0.043 + rail + ( before ? 1 : - 1 ) * ( rail + r ), top = 0.012, usual = 0.18 + 0.05 * s.rng(), nodes = Array.from( { length: 7 }, ( _, k ) => Math.round( ( long - top - k * usual ) * 200 ) / 200 ).filter( ( v ) => v > 0.02 ).reverse();
			s.place( cane( s, 'upright', slim, { long, radius: r, nodes }, 5 ), [ x, long / 2 - 0.004 + jog( s, 0.004 ), z ], [ jog( s, 0.006 ), 1, jog( s, 0.002 ) ], [ jog( s, 1 ), 0, 1 ], { older: jog( s, 0.16 ) } );
			for ( const y of rails ) tie( 'cross tie', x, y, 0.043 + ( before ? 2 * rail : 0 ), before ? 1 : - 1, r );

		}

	},
	// a beam on a post cut to its round, pegged and bound; canes that cross, bound as on a scaffold
	bamboojoint: ( build, { cured, worn, rope, tie }, seed ) => {

		const s = build.structure( { age: 0.2, damp: 0.02 }, seed ), beam = 0.045, post = 0.05, y = 0.92, left = - 0.36, right = 0.3, peg = 0.0085, foot = 0, low = 0.36, rail = 0.036, brace = 0.031, d = rope.thick;
		s.place( cane( s, 'beam', straight( cured ), { long: 1.5, radius: beam, nodes: [ 0.1, 0.37, 0.65, 0.93, 1.2, 1.44 ] }, 3 ), [ 0, y, 0 ], X, Y );
		// (a node close under the mouth, or the post would split under its load)
		const head = y - beam, tall = head - foot;
		s.place( cane( s, 'post', straight( cured ), { long: tall, radius: post, nodes: [ 0.12, 0.42, 0.66, tall - 0.14 ], mouths: [ 0, beam ] }, 3 ), [ left, foot + tall / 2, 0 ], Y, Z );
		const under = head - 0.075;
		s.place( cane( s, 'peg', tie, { long: 0.19, radius: 0.045, arc: 2 * peg / 0.045, flat: 0, inside: 'trimmed', nodes: [] }, 2 ), [ left, under, 0 ], Z, Y );
		s.place( s.kind( 'head tie', [], 1, ( mesh, own ) => {

			// (over the beam, down before the post and under the peg, up on the other side: and so round and round)
			const line: Vec[] = [], turns = 4, z = post + 0.02, up = beam + y - under;
			for ( let k = 0; k <= turns * 48; k ++ ) {

				const a = k / 48 * 2 * Math.PI, c = Math.cos( a ), off = ( k / 48 - turns / 2 ) * d * 1.02;
				line.push( [ ( 0.056 * Math.sign( Math.cos( a ) || 1 ) * Math.min( 1, 2.2 * Math.abs( c ) ) + Math.sign( c || 1 ) * Math.max( 0, off + 0.02 ) * Math.abs( c ) ), Math.abs( c ) > 0.02 ? - 0.02 - 0.3 * Math.abs( off ) + ( up + 0.03 ) * Math.abs( c ) ** 0.7 : - 0.02 - 0.3 * Math.abs( off ), z * 1.15 * Math.sin( a ) ] );

			}
			layRope( mesh, rope, drawn( line, [ rounded( [ 0, y - under, 0 ], X, beam ), rounded( [ 0, - 1, 0 ], Y, post, 2 + 2 * ( head - under ) ), rounded( [ 0, 0, 0 ], Z, peg, 0.19 ) ], d ), own );

		} ), [ left, under, 0 ], X, Y );
		// a cane that stands before the beam, tied to it and to a rail below; a brace behind that crosses both
		const z = beam + rail;
		s.place( cane( s, 'standard', straight( worn ), { long: 1.24, radius: rail, nodes: [ 0.09, 0.31, 0.55, 0.78, 1.02, 1.2 ] }, 3 ), [ right, 0.63, z ], Y, Z );
		s.place( cane( s, 'rail', straight( worn ), { long: 1.02, radius: rail, nodes: [ 0.14, 0.4, 0.62, 0.86 ], mouths: [ post, 0 ] }, 3 ), [ left + post + 0.51, low, beam - rail ], X, Z );
		const crossed = ( name: string, at: Vec, lower: number, upper: number, over: Vec, up: Vec, along: Vec ) => s.place( s.kind( name, [], 1, ( mesh, own ) => {

			const line: Vec[] = [], wide = Math.max( lower, upper ) + 0.012, ways = [ [ over[ 0 ] + 1, over[ 2 ] ], [ over[ 0 ] - 1, over[ 2 ] ] ].map( ( [ a, b ] ) => [ a / Math.hypot( a, b ), b / Math.hypot( a, b ) ] );
			for ( const [ g, [ a, b ] ] of ways.entries() ) for ( let k = 0; k <= 3 * 40; k ++ ) { const q = k / 40 * 2 * Math.PI - Math.PI / 2, c = Math.cos( q ), v = Math.sin( q ), f = 1 / Math.max( Math.abs( c ), Math.abs( v ) ) ** 0.6, off = ( k / 40 - 1.5 ) * d * 1.02, [ e, h ] = ways[ 1 - g ]; line.push( [ a * c * f * wide * 1.3 + e * off, v * f * ( v > 0 ? 2 * upper + d : 2 * lower + d ), b * c * f * wide * 1.3 + h * off ] ); }
			// (then twice round between the two, which draws the turns tight; its end is tucked into the corner)
			for ( let k = 0; k <= 80; k ++ ) { const q = k / 40 * 2 * Math.PI, near = 1.5 * wide + ( 0.75 * upper - 1.5 * wide ) * Math.max( 0, ( k - 60 ) / 20 ); line.push( [ Math.cos( q ) * near, ( k / 40 - 1 ) * d + 0.5 * d * Math.max( 0, ( k - 60 ) / 20 ), Math.sin( q ) * near ] ); }
			layRope( mesh, rope, drawn( line, [ rounded( [ 0, - lower, 0 ], X, lower ), rounded( [ 0, upper, 0 ], over, upper ) ], d ), own );

		} ), at, along, up );
		crossed( 'cross tie', [ right, y, beam ], beam, rail, [ 0, 0, 1 ], Z, X );
		crossed( 'low tie', [ right, low, beam ], rail, rail, [ 0, 0, 1 ], Z, X );
		const lean = 0.95, B: Vec = [ Math.cos( lean ), Math.sin( lean ), 0 ], mid = 0.62, bz = beam + 2 * rail + brace;
		s.place( cane( s, 'brace', straight( cured ), { long: 1.3, radius: brace, nodes: [ 0.12, 0.36, 0.56, 0.8, 1.04, 1.22 ] }, 3 ), [ right, mid, bz ], B, Z );
		crossed( 'brace tie', [ right, mid, beam + 2 * rail ], rail, brace, [ Math.sin( lean ), 0, Math.cos( lean ) ], Z, Y );
		// (the rail is drawn to the post by a peg through it and turns round both)
		const at = left + post + 0.07;
		s.place( cane( s, 'peg', tie, { long: 0.16, radius: 0.045, arc: 2 * peg / 0.045, flat: 0, inside: 'trimmed', nodes: [] }, 2 ), [ at, low, beam - rail ], Y, X );
		for ( const e of [ 1, - 1 ] ) s.place( s.kind( 'post tie', [ e ], 1, ( mesh, own ) => {

			const from = - post - 0.02, to = post + 0.07 + 0.026, line = Array.from( { length: 3 * 40 + 1 }, ( _, k ): Vec => { const a = k / 40 * 2 * Math.PI; return [ ( from + to ) / 2 + ( to - from ) / 2 * Math.cos( a ), e * ( rail + 0.002 + k / 40 * d ), ( post + 0.012 ) * Math.sin( a ) ]; } );
			layRope( mesh, rope, drawn( line, [ rounded( [ 0, 0, 0 ], Y, post ), rounded( [ post + 0.07, 0, beam - rail ], Y, peg ), rounded( [ 0.5, 0, beam - rail ], X, rail ) ], d ), own );

		} ), [ left, low, 0 ], X, Y );

	},
};
