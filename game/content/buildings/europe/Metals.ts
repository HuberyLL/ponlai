// The smith's and the founder's parts of medieval Europe: hinges that branch into scrolls, a lion with a
// ring in its jaws, a lock with its key, a church grille held by collars, a portcullis, a fire basket, a
// bell in its headstock and a gilt cock for a spire.
//
// The smith had no screws and welded only in the fire: what crosses is riveted, what touches is held by a
// band closed round it hot, and what lies on wood is nailed. A bell's lip is a thirteenth of its mouth
// thick, and its height without the crown is five sixths of that mouth.
import type { MasonryBlock as Block, Carved, Carving, Form, PartMaterial, Placed, Point, DrawnStroke as Stroke, Structure, Timber, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { arc, disc, growBlock, laid, pathOf, petal, scroll, touched } from '../../../../packages/render/building.ts';
import { noise3, smoothstep } from '../../../../packages/render/data.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y, Z, boarded, carved, jog, laidInCourses, standing, timber } from '../Laying.ts';
import { CAST, GREEN_BRONZE, JOINER, METAL, type Mineral, OAK, TARNISH, TONES, box, bright, forged, hoop, outward, sharp, wood } from '../Making.ts';
import { sized } from '../china/Beasts.ts';

const { dressed, mortar, nail } = COMMON, plainIron = COMMON.materials.iron as Mineral, [ CHAR, CHAR_END ] = wood( [ 0.03, 0.027, 0.025 ], [ 0.022, 0.02, 0.019 ], [ 0.05, 0.046, 0.043 ], [ 0.015, 0.014, 0.013 ], { streaks: 0.3, gloss: 0.8 } ), BURNT = { soft: [ 0.02, 0.018, 0.017 ], hard: [ 0.05, 0.047, 0.045 ] } as const;
const MATERIALS: Record<string, PartMaterial> = {
	oak: { ...OAK[ 0 ], weathering: { ...OAK[ 0 ].weathering, strips: 0.12 } }, oakEnd: OAK[ 1 ], stone: COMMON.materials.stone, lime: COMMON.materials.lime, bronze: METAL.bronze, gilt: METAL.gilt, steel: METAL.steel,
	// iron that is oiled or blackened every few years: hardly any of its rust is red
	iron: { ...plainIron, weathering: { ...plainIron.weathering, grime: { colour: [ 0.085, 0.048, 0.03 ], open: 0.3, low: 0.7 } } },
	char: { ...CHAR, weathering: { ...CHAR.weathering, browned: BURNT, greyed: { soft: [ 0.06, 0.057, 0.054 ], hard: [ 0.16, 0.155, 0.15 ] } } }, charEnd: { ...CHAR_END, weathering: { ...CHAR_END.weathering, browned: BURNT, greyed: BURNT } },
	leather: { ...COMMON.materials.lime as Mineral, shine: 0.3 },
};

/** Oak out of doors: its boards cut toward the heart. */
const oak = ( size: Vec, more: Partial<Timber> = {} ): Timber => ( { ...JOINER, wood: 'oak', end: 'oakEnd', size, stem: { ...JOINER.stem, year: 0.0017 }, wears: 0.14, edge: [ 0.0014, 0.0055 ], ...more } );
const BOARD = oak( [ 0.9, 0.034, 0.24 ], { heart: { up: [ - 0.16, - 0.06 ], across: [ - 0.07, 0.07 ] }, checks: { per: 3, long: [ 0.06, 0.5 ], wide: [ 0.0005, 0.0022 ], deep: [ 0.1, 0.5 ] } } );
/** how far behind a door's face the middle of its boards lies */
const BACK = - 0.0178;

/** Black iron with brown rust in its hollows. */
const smithed = ( form: Form, more: Partial<Carved> = {} ): Carved => forged( form, { skin: { ...nail.skin, beds: [ [ 0.04, 0.036, 0.034 ], [ 0.054, 0.046, 0.041 ], [ 0.032, 0.03, 0.03 ] ], coats: [ { colour: [ [ 0.105, 0.054, 0.032 ], [ 0.075, 0.042, 0.028 ] ], share: 0.42, cover: 0.65, length: 0.03, roughness: 0.9 }, { colour: [ [ 0.2, 0.098, 0.045 ], [ 0.15, 0.07, 0.034 ] ], share: 0.13, cover: 0.6, length: 0.008, sharp: 2, roughness: 0.95 } ], roughness: [ 0.56, 0.4 ] }, ...more } );
/** A nail's head beaten to four slopes, so broad. */
const rose = ( wide: number, high = 0.33 * wide ): Carved => { const r = wide / 2, line: Point[] = [ [ - r, - r ], [ r, - 0.94 * r ], [ 0.96 * r, r ], [ - 0.95 * r, 0.97 * r ] ]; return smithed( { kind: 'sawn', straight: true, line, thick: 0.35 * high }, { edge: 0.0015, fine: 0.0007, warped: { length: 0.012, high: 0.0005 }, carved: [ { on: 'front', of: [ { line, straight: true, filled: true, high: 0.8 * high, over: 0.86 * r, swell: 'crest' } ] } ] } ); };
/** A nail's round head, a little flat where the hammer has met it. */
const domed = ( wide: number ): Carved => { const r = wide / 2; return smithed( { kind: 'turned', line: [ [ 0, 0 ], ...sharp( [ 0, 0.94 * r ] ), [ 0.12 * r, r ], [ 0.34 * r, 0.9 * r ], [ 0.56 * r, 0.6 * r ], [ 0.66 * r, 0.25 * r ], [ 0.67 * r, 0 ] ], ribs: { count: 7, deep: 0.05 * r } }, { edge: 0.0008, fine: 0.0006, warped: { length: 0.01, high: 0.0007 } } ); };

// ---- the hinge

/** A leaf struck in a die, standing on ( 0, 0 ) along y, about 1 long: three or five lobes, a groove down each. */
const stamped = ( lobes: 3 | 5 ): Stroke[] => {

	const turns = lobes === 3 ? [ - 1.0, 1.0, 0 ] : [ - 1.75, 1.75, - 0.85, 0.85, 0 ];
	return turns.flatMap( ( a ): Stroke[] => { const l = a === 0 ? 1 : 0.86 - 0.12 * Math.abs( a ); return laid( [ { line: petal( 0.0, l, 0.235, 0.5, 0.42 ), filled: true, high: 0.13, over: 0.16, lift: 0.35 }, { line: [ [ 0, 0.16 ], [ 0, 0.8 * l ] ], wide: [ 0.028, 0.012 ], high: 0.06, cut: true, swell: 'crest' } ], { turn: - a, at: [ 0, 0.1 ] } ); } );

};
/** A flower of six round petals about a boss. */
const FLOWER: Stroke[] = [ ...Array.from( { length: 6 }, ( _, k ) => disc( 0.6 * Math.cos( k * Math.PI / 3 ), 0.6 * Math.sin( k * Math.PI / 3 ), 0.33, { high: 0.13, over: 0.2, lift: 0.3 } ) ), disc( 0, 0, 0.32, { high: 0.24, over: 0.3 } ) ];
const leafAt = ( [ x, y ]: Point, way: number, size: number, lobes: 3 | 5 = 3 ): Stroke[] => laid( stamped( lobes ), { at: [ x, y ], turn: way - Math.PI / 2, size } );

/** A strap that sends off scrolls to both sides, thinner toward its point: `long`, and for each pair of scrolls where it leaves, how large it winds. */
const HINGE = ( () => {

	const long = 1.02, pairs = [ [ 0.2, 0.112 ], [ 0.46, 0.098 ], [ 0.695, 0.08 ] ] as const, of: Stroke[] = [], nails: Point[] = [], bar = { swell: 'crest', high: 0.0032, over: 0.005 } as const;
	for ( const e of [ 1, - 1 ] ) {

		const put = ( s: Stroke[] ) => of.push( ...( e > 0 ? s : s.map( ( k ) => ( { ...k, line: k.line.map( ( [ x, y ] ): Point => [ x, - y ] ) } ) ) ) );
		pairs.forEach( ( [ x, r ], k ) => {

			const cx = x + 1.45 * r, cy = r + 0.047, wound = scroll( cx, cy, r, 0.3 * r, - Math.PI / 2, 1.42, 26 ), n = wound.length, line: Point[] = [ [ x, 0.008 ], [ x + 0.6 * r, 0.03 ], ...wound ], end = wound[ n - 1 ], before = wound[ n - 2 ], way = Math.atan2( end[ 1 ] - before[ 1 ], end[ 0 ] - before[ 0 ] );
			// (a side shoot leaves the scroll's back and turns the other way, a leaf at its end)
			const at = wound[ 8 ], q = Math.hypot( at[ 0 ] - cx, at[ 1 ] - cy ), from: Point = [ cx + q * Math.cos( 1.0 ), cy + q * Math.sin( 1.0 ) ], shoot = scroll( from[ 0 ] + 0.42 * r * Math.cos( 1.0 ), from[ 1 ] + 0.42 * r * Math.sin( 1.0 ), 0.42 * r, 0.26 * r, 1.0 + Math.PI, - 0.62, 12 ), tip = shoot[ shoot.length - 1 ], near = shoot[ shoot.length - 2 ];
			const back = wound[ 13 ];
			put( [
				...leafAt( back, 2.75, 0.5 * r ), { line: [ from, ...shoot.slice( 1 ) ], wide: [ 0.0058, 0.0052, 0.0044, 0.0036 ], ...bar }, ...leafAt( tip, Math.atan2( tip[ 1 ] - near[ 1 ], tip[ 0 ] - near[ 0 ] ), 0.44 * r ),
				...( k === 1 ? laid( FLOWER, { at: [ cx, cy ], size: 0.3 * r } ) : leafAt( end, way + 0.5, 0.52 * r, 5 ) ),
				{ line, wide: line.map( ( _, i ) => ( 0.0092 - 0.0008 * k ) * ( 1 - 0.52 * i / line.length ) ), ...bar },
			] );
			for ( const i of [ 3, 10, 17 ] ) nails.push( [ wound[ i ][ 0 ], e * wound[ i ][ 1 ] ] );

		} );
		// the two horns at its root
		const horn: Point[] = [ [ 0.075, 0.01 ], [ 0.092, 0.07 ], [ 0.078, 0.15 ], [ 0.092, 0.235 ], [ 0.145, 0.283 ], [ 0.19, 0.2945 ], [ 0.208, 0.2958 ] ], tip = scroll( 0.215, 0.257, 0.038, 0.017, Math.PI / 2, - 0.72, 10 );
		put( [ ...leafAt( tip[ tip.length - 1 ], - Math.PI * 0.55, 0.036 ), ...leafAt( [ 0.083, 0.2 ], 2.3, 0.05 ), { line: [ ...horn, ...tip.slice( 1 ) ], wide: [ 0.02, 0.016, 0.0125, 0.0105, 0.009, 0.008, 0.0072, 0.0062, 0.0055, 0.005 ], ...bar } ] );
		nails.push( [ 0.078, e * 0.15 ], [ 0.15, e * 0.291 ] );
		// its point parts in two
		const last = scroll( 0.955, 0.044, 0.036, 0.014, - Math.PI / 2, 0.95, 14 );
		put( [ { line: [ [ 0.9, 0.004 ], ...last ], wide: [ 0.008, 0.0062, 0.005, 0.0042 ], ...bar }, disc( ...last[ last.length - 1 ], 0.0085, { high: 0.005 } ) ] );

	}
	of.push( ...leafAt( [ 0.955, 0 ], 0, 0.085, 5 ) );
	of.push( { line: [ [ - 0.012, 0 ], [ 0.3, 0 ], [ 0.65, 0 ], [ 0.97, 0 ] ], straight: true, wide: [ 0.031, 0.027, 0.02, 0.0085 ], high: 0.0034, swell: 'flat' } );
	// (two grooves along it, and a row of blows of the punch between them)
	for ( const e of [ 1, - 1 ] ) of.push( { line: [ [ 0, e * 0.02 ], [ 0.62, e * 0.0125 ], [ 0.9, e * 0.007 ] ], straight: true, wide: 0.0017, high: 0.0017, cut: true, swell: 'crest' } );
	for ( let x = 0.05; x < 0.86; x += 0.0185 ) of.push( disc( x, 0, 0.0021, { high: 0.0012, cut: true } ) );
	for ( const x of [ 0.045, 0.15, 0.27, 0.395, 0.52, 0.64, 0.77, 0.885 ] ) nails.push( [ x, 0 ] );
	return { long, nails, strap: smithed( { kind: 'pierced', of, thick: 0.0036 }, { edge: 0.0012, fine: 0.0009 } ) };

} )();
const PINTLE = {
	eye: smithed( { kind: 'joined', soft: 0.002, of: [ { form: { kind: 'turned', line: sharp( [ - 0.034, 0.0175 ], [ 0.034, 0.0175 ] ) }, turn: [ 0, 0, Math.PI / 2 ] }, box( [ 0.05, 0.062, 0.008 ], [ 0.026, 0, 0 ] ) ] }, { edge: 0.002 } ),
	pin: smithed( { kind: 'joined', soft: 0.003, of: [ { form: { kind: 'turned', line: [ ...sharp( [ - 0.075, 0 ], [ - 0.075, 0.014 ], [ - 0.036, 0.0165 ], [ - 0.036, 0.0105 ], [ 0.046, 0.0105 ] ), [ 0.051, 0.007 ], [ 0.052, 0 ] ] }, turn: [ 0, 0, Math.PI / 2 ] }, box( [ 0.02, 0.026, 0.085 ], [ 0, - 0.055, - 0.04 ] ) ] }, { edge: 0.002 } ),
};

// ---- the ring in the lion's jaws

type Four = readonly [ number, number, number, number ];
const ball = ( at: Vec, size: Vec, more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'ball', size }, at, ...more } ), limb = ( line: readonly Four[], more: Partial<Placed> = {}, flat = 1 ): Placed => ( { form: { kind: 'limb', line, flat }, ...more } );
/** A limb's line with more places on the same curve, so that a thick one shows no joints. */
const flowing = ( line: readonly Four[], more = 4 ): Four[] => {

	const near = ( i: number ) => line[ Math.max( 0, Math.min( line.length - 1, i ) ) ], out: Four[] = [];
	for ( let i = 0; i + 1 < line.length; i ++ ) for ( let k = 0; k < more; k ++ ) { const t = k / more, [ a, b, c, d ] = [ near( i - 1 ), near( i ), near( i + 1 ), near( i + 2 ) ]; out.push( [ 0, 1, 2, 3 ].map( ( e ) => 0.5 * ( 2 * b[ e ] + ( c[ e ] - a[ e ] ) * t + ( 2 * a[ e ] - 5 * b[ e ] + 4 * c[ e ] - d[ e ] ) * t * t + ( 3 * b[ e ] - a[ e ] - 3 * c[ e ] + d[ e ] ) * t ** 3 ) ) as unknown as Four ); }
	return [ ...out, line[ line.length - 1 ] ];

};
/** A lion as the founders of the twelfth century saw it: a round face with drilled eyes in a sun of locks. 1 across, its face toward z. */
const LION: readonly Placed[] = ( () => {

	const locks = ( count: number, from: number, to: number, z0: number, z1: number, r: number, shift: number ): Placed[] => Array.from( { length: count }, ( _, k ) => {

		const a = ( k + shift ) / count * 2 * Math.PI, p = ( t: number, b: number, z: number, w: number ): Four => { const q = from + ( to - from ) * t; return [ q * Math.sin( a + b ), q * Math.cos( a + b ), z, w ]; };
		return limb( flowing( [ p( 0, 0, z0, 0.85 * r ), p( 0.35, 0.07, z0 + 0.4 * ( z1 - z0 ) + 0.03, r ), p( 0.7, 0.02, z0 + 0.8 * ( z1 - z0 ) + 0.012, 0.72 * r ), p( 1, - 0.1, z1, 0.26 * r ) ], 2 ), { soft: 0.007 } );

	} ), both = ( of: ( e: number ) => Placed[] ) => [ - 1, 1 ].flatMap( of );
	return [
		outward( [ [ - 0.02, 0 ], ...sharp( [ - 0.02, 0.485 ], [ 0.018, 0.49 ] ), [ 0.03, 0.47 ], [ 0.05, 0.4 ], [ 0.09, 0.2 ], [ 0.09, 0 ] ] ),
		...locks( 22, 0.27, 0.475, 0.1, 0.035, 0.047, 0.5 ), ...locks( 18, 0.215, 0.375, 0.21, 0.135, 0.044, 0 ),
		ball( [ 0, 0.01, 0.12 ], [ 0.56, 0.6, 0.5 ], { soft: 0.02 } ),
		...both( ( e ) => [
			ball( [ e * 0.24, 0.235, 0.18 ], [ 0.13, 0.15, 0.1 ], { turn: [ 0, 0, e * - 0.7 ], soft: 0.012 } ), ball( [ e * 0.243, 0.238, 0.23 ], [ 0.07, 0.09, 0.07 ], { turn: [ 0, 0, e * - 0.7 ], less: true, soft: 0.01 } ),
			ball( [ e * 0.165, - 0.055, 0.27 ], [ 0.2, 0.23, 0.2 ], { soft: 0.03 } ), ball( [ e * 0.075, - 0.105, 0.385 ], [ 0.185, 0.15, 0.17 ], { soft: 0.022 } ),
		] ),
		ball( [ 0, - 0.255, 0.27 ], [ 0.3, 0.12, 0.26 ], { soft: 0.03 } ),
		// (the jaws stand open round the ring)
		ball( [ 0, - 0.193, 0.37 ], [ 0.31, 0.062, 0.3 ], { less: true, soft: 0.01 } ),
		...[ - 0.1, - 0.06, - 0.02, 0.02, 0.06, 0.1 ].map( ( x ) => ball( [ x, - 0.176, 0.415 - 2.2 * x * x ], [ 0.034, 0.045, 0.03 ], { soft: 0.004 } ) ),
		limb( [ [ 0, 0.2, 0.33, 0.045 ], [ 0, 0.08, 0.385, 0.036 ], [ 0, - 0.02, 0.44, 0.042 ] ], { soft: 0.025 } ), ball( [ 0, - 0.045, 0.455 ], [ 0.145, 0.085, 0.1 ], { soft: 0.014 } ),
		...both( ( e ) => [
			ball( [ e * 0.035, - 0.066, 0.5 ], [ 0.03, 0.022, 0.05 ], { less: true, soft: 0.006 } ),
			// the brow, the eye and its lids, the hole of its pupil
			limb( [ [ e * 0.03, 0.135, 0.385, 0.026 ], [ e * 0.1, 0.178, 0.365, 0.03 ], [ e * 0.19, 0.155, 0.29, 0.026 ], [ e * 0.225, 0.09, 0.23, 0.018 ] ], { soft: 0.014 } ),
			ball( [ e * 0.115, 0.082, 0.325 ], [ 0.105, 0.085, 0.075 ], { soft: 0.004 } ),
			limb( [ [ e * 0.052, 0.07, 0.355, 0.009 ], [ e * 0.115, 0.13, 0.36, 0.0115 ], [ e * 0.18, 0.08, 0.305, 0.009 ], [ e * 0.115, 0.034, 0.35, 0.01 ], [ e * 0.052, 0.07, 0.355, 0.009 ] ], { soft: 0.006 } ),
			ball( [ e * 0.112, 0.082, 0.368 ], [ 0.03, 0.03, 0.045 ], { less: true, soft: 0.004 } ),
			// whiskers, cut in
			...[ 0, 1, 2 ].map( ( k ) => limb( [ [ e * 0.07, - 0.085 - 0.03 * k, 0.478 - 0.008 * k, 0.005 ], [ e * 0.125, - 0.075 - 0.034 * k, 0.45 - 0.01 * k, 0.008 ], [ e * 0.168, - 0.05 - 0.04 * k, 0.385 - 0.01 * k, 0.006 ] ], { less: true, soft: 0.005 } ) ),
		] ),
		...[ - 0.05, 0, 0.05 ].map( ( x ) => limb( [ [ 0.6 * x, 0.2, 0.39, 0.004 ], [ 1.1 * x, 0.245, 0.35, 0.009 ], [ 1.5 * x, 0.285, 0.28, 0.005 ] ], { less: true, soft: 0.006 } ) ),
	];

} )();
/** Bronze on a door: brown as old wood, black in its hollows, worn bright where hands come. */
const BROWN_BRONZE: Pick<Carved, 'surface' | 'skin' | 'layers'> = {
	surface: 'bronze', skin: { ...TARNISH, beds: [ [ 0.062, 0.05, 0.034 ], [ 0.05, 0.046, 0.034 ], [ 0.08, 0.06, 0.038 ] ], coats: [ { colour: [ [ 0.075, 0.105, 0.075 ], [ 0.1, 0.14, 0.1 ] ], share: 0.3, cover: 0.45, length: 0.03, hollow: 0.5, roughness: 0.9 } ], roughness: [ 0.42, 0.4 ] },
	layers: [ { ...GREEN_BRONZE.layers![ 0 ], off: { share: 0.74, flake: 0.012, length: 0.1, ragged: 0.4, rubbed: - 0.8 }, skin: { ...GREEN_BRONZE.layers![ 0 ].skin, beds: [ [ 0.3, 0.2, 0.1 ], [ 0.24, 0.155, 0.08 ], [ 0.36, 0.25, 0.13 ] ], roughness: [ 0.36, 0.3 ] } } ],
};
/** A plate cut like the window of a church: eight lights round a boss, red leather under it. */
const ROSE_PLATE = ( () => {

	const R = 0.098, petals = ( count: number, from: number, to: number, half: number, start: number ) => Array.from( { length: count }, ( _, k ) => laid( [ { line: petal( from, to, half, 0.8, 0.3 ), high: 0 } ], { turn: start + k / count * 2 * Math.PI } )[ 0 ].line ), rim = Array.from( { length: 48 }, ( _, k ): Point => { const a = k / 48 * 2 * Math.PI, r = R + 0.0045 * Math.abs( Math.sin( 8 * a ) ); return [ r * Math.cos( a ), r * Math.sin( a ) ]; } );
	const holes = [ ...petals( 8, 0.034, 0.07, 0.0088, 0 ), ...Array.from( { length: 8 }, ( _, k ) => { const a = ( k + 0.5 ) * Math.PI / 4 + Math.PI / 2; return arc( 0.0715 * Math.cos( a ), 0.0715 * Math.sin( a ), 0.0078, 0, 5.8, 10 ); } ) ];
	return smithed( { kind: 'sawn', line: rim, thick: 0.003, holes }, { edge: 0.0007, fine: 0.0007, carved: [ { on: 'front', of: [ { line: arc( 0, 0, 0.0885, 0, 2 * Math.PI, 40 ), wide: 0.0022, high: 0.0024 }, { line: arc( 0, 0, 0.0945, 0, 2 * Math.PI, 40 ), wide: 0.0008, high: 0.001, cut: true } ] } ] } );

} )();
const RING = {
	lion: { ...CAST, ...BROWN_BRONZE, fine: 0.0011, edge: 0.0015, form: { kind: 'joined', soft: 0.003, of: sized( LION, 0.33 ) } } as Carved,
	held: { ...CAST, ...BROWN_BRONZE, fine: 0.001, form: { kind: 'joined', soft: 0.002, of: [ { form: hoop( 0.098, 0.0105 ) }, ...[ - 0.62, 0.62 ].map( ( a ): Placed => ( { form: { kind: 'turned', line: [ [ - 0.012, 0 ], [ - 0.012, 0.011 ], [ - 0.007, 0.0145 ], [ - 0.003, 0.0125 ], [ 0, 0.0165 ], [ 0.003, 0.0125 ], [ 0.007, 0.0145 ], [ 0.012, 0.011 ], [ 0.012, 0 ] ] }, at: [ 0.098 * Math.sin( a ), - 0.098 * Math.cos( a ), 0 ], turn: [ 0, 0, a ] } ) ) ] } } as Carved,
	plate: ROSE_PLATE,
	leather: { ...smithed( { kind: 'sawn', line: arc( 0, 0, 0.094, 0, 6.02, 24 ), thick: 0.0022 } ), surface: 'leather', skin: { ...nail.skin, beds: [ [ 0.2, 0.028, 0.02 ], [ 0.16, 0.024, 0.018 ] ], coats: [], roughness: [ 0.75, 0.3 ] } } as Carved,
	boss: smithed( { kind: 'joined', soft: 0.002, of: [ outward( [ [ 0, 0 ], ...sharp( [ 0, 0.029 ] ), [ 0.005, 0.0285 ], [ 0.008, 0.022 ], [ 0.012, 0.0175 ], [ 0.022, 0.0155 ], ...sharp( [ 0.03, 0.0155 ] ), [ 0.034, 0.012 ], [ 0.036, 0 ] ] ), { form: { kind: 'limb', line: [ [ - 0.0, 0.012, 0.022, 0.0055 ], [ 0, 0.024, 0.0235, 0.0055 ], [ 0, 0.03, 0.028, 0.005 ] ] } } ] } ),
	// (thick at its foot, where the hand takes it, and twisted there)
	closing: smithed( { kind: 'joined', soft: 0.0015, of: [ { form: { kind: 'limb', line: Array.from( { length: 33 }, ( _, k ): Four => { const a = Math.PI / 2 + k / 32 * 2 * Math.PI, low = Math.max( 0, - Math.sin( a ) ); return [ 0.064 * Math.cos( a ), 0.064 * Math.sin( a ), 0, 0.0052 + 0.0026 * low ]; } ) } }, ...[ - 0.95, 0.95 ].map( ( a ) => ball( [ 0.064 * Math.sin( a ), - 0.064 * Math.cos( a ), 0 ], [ 0.02, 0.02, 0.02 ] ) ), ball( [ 0, - 0.064, 0 ], [ 0.03, 0.019, 0.02 ] ) ] }, { skin: { ...nail.skin, beds: [ [ 0.085, 0.078, 0.072 ], [ 0.11, 0.1, 0.09 ], [ 0.065, 0.06, 0.056 ] ], coats: [ { colour: [ [ 0.1, 0.055, 0.035 ], [ 0.07, 0.042, 0.03 ] ], share: 0.25, cover: 0.5, length: 0.02, roughness: 0.7 } ], roughness: [ 0.36, 0.4 ] } } ),
};

// ---- the lock

/** The hole a key goes in by: round above, a slot under it. */
const keyhole = ( r: number, slot: number, deep: number ): Point[] => { const a = Math.asin( 0.8 * slot / r ); return [ ...arc( 0, 0, r, - Math.PI / 2 + a, 1.5 * Math.PI - a, 14 ), ...sharp( [ - 0.8 * slot, - r * Math.cos( a ) ], [ - 1.15 * slot, - deep ], [ 1.15 * slot, - deep ], [ 0.8 * slot, - r * Math.cos( a ) ] ) ]; };
/** iron rubbed by hands and by the key: grey, not silver */
const WORN: readonly Vec[] = [ [ 0.24, 0.225, 0.205 ], [ 0.19, 0.178, 0.163 ], [ 0.29, 0.275, 0.255 ] ];
const LOCK = ( () => {

	// (four sharp corners, its sides drawn in between them)
	const w = 0.143, h = 0.098, waisted = ( k: number, l: number ): Point[] => [ [ 1, 1 ], [ - 1, 1 ], [ - 1, - 1 ], [ 1, - 1 ] ].flatMap( ( [ e, f ], i ): Point[] => { const c: Point = [ e * k * w, f * l * h ], flat = i % 2 === 0; return [ c, c, flat ? [ e * 0.62 * w * k, f * 0.885 * h * l ] : [ e * 0.925 * w * k, f * 0.6 * h * l ], flat ? [ 0, f * 0.84 * h * l ] : [ e * 0.9 * w * k, 0 ], flat ? [ - e * 0.62 * w * k, f * 0.885 * h * l ] : [ e * 0.925 * w * k, - f * 0.6 * h * l ] ]; } );
	const line = waisted( 1, 1 ), frame = ( k: number, l: number ): Point[] => { const q = waisted( k, l ); return [ ...q, q[ 0 ], q[ 0 ] ]; };
	const at: Point = [ 0.028, - 0.006 ], hole = keyhole( 0.0072, 0.0033, 0.028 ), shield: Point[] = [ ...sharp( [ - 0.026, 0.036 ] ), [ 0, 0.031 ], ...sharp( [ 0.026, 0.036 ] ), [ 0.0275, 0.0 ], [ 0.018, - 0.03 ], ...sharp( [ 0, - 0.047 ] ), [ - 0.018, - 0.03 ], [ - 0.0275, 0.0 ] ], moved = ( l: readonly Point[] ) => l.map( ( [ x, y ] ): Point => [ x + at[ 0 ], y + at[ 1 ] ] );
	const nails: Point[] = [ [ w - 0.021, h - 0.02 ], [ - w + 0.021, h - 0.02 ], [ w - 0.021, - h + 0.02 ], [ - w + 0.021, - h + 0.02 ], [ 0, 0.84 * h - 0.0135 ], [ 0, - 0.84 * h + 0.0135 ] ];
	// (scrolls of a vine, cut with the graver)
	const cut = { wide: 0.0009, high: 0.0009, cut: true, swell: 'crest' } as const, vines = [ 1, - 1 ].flatMap( ( e ): Stroke[] => [
		{ line: [ [ - 0.112, 0 ], [ - 0.095, e * 0.0045 ], ...scroll( - 0.075, e * 0.0335, 0.026, 0.007, - e * Math.PI / 2, e * 1.4 ) ], ...cut }, { line: [ [ - 0.083, e * 0.0068 ], [ - 0.055, e * 0.004 ], ...scroll( - 0.035, e * 0.02, 0.0155, 0.0045, - e * Math.PI / 2, e * 1.25 ) ], ...cut },
	] );
	return {
		at, nails,
		plate: smithed( { kind: 'sawn', line, thick: 0.0028, holes: [ moved( hole ) ] }, { fine: 0.0006, edge: 0.0006, carved: [ { on: 'front', of: [ { line: frame( 0.955, 0.94 ), ...cut }, { line: frame( 0.935, 0.912 ), ...cut }, ...vines ] } ] } ),
		shield: smithed( { kind: 'sawn', line: shield, thick: 0.0024, holes: [ hole ] }, { ...bright( WORN, { gone: 0.62, flake: 0.004, length: 0.03, rubbed: - 0.6, rough: 0.5, under: nail.skin } ), fine: 0.0005, edge: 0.0006, carved: [ { on: 'front', of: [ { line: [ ...shield, shield[ 0 ] ].map( ( [ x, y ] ): Point => [ 0.86 * x, 0.88 * y - 0.0006 ] ), ...cut } ] } ] } ),
		// what one sees through the hole: nothing
		dark: smithed( box( [ 0.024, 0.05, 0.002 ], [ 0, 0, 0 ] ).form, { skin: { ...nail.skin, beds: [ [ 0.004, 0.004, 0.004 ] ], coats: [] } } ),
		// the leaf that falls before the hole, turned aside
		cover: smithed( { kind: 'sawn', thick: 0.0024, line: [ [ 0.0065, 0.004 ], [ 0, 0.0085 ], [ - 0.0065, 0.004 ], [ - 0.007, - 0.012 ], [ - 0.012, - 0.03 ], [ - 0.0105, - 0.044 ], ...sharp( [ 0, - 0.055 ] ), [ 0.0105, - 0.044 ], [ 0.012, - 0.03 ], [ 0.007, - 0.012 ] ] }, { fine: 0.0006, edge: 0.0008, carved: [ { on: 'front', of: [ disc( 0, 0, 0.0052, { high: 0.003 } ), { line: [ [ 0, - 0.014 ], [ 0, - 0.048 ] ], ...cut } ] } ] } ),
		key: { ...smithed( { kind: 'joined', soft: 0.0012, of: [
			// the bow, a kidney; the collars, the stem and the bit with its wards
			{ form: { kind: 'limb', flat: 0.8, line: [ [ 0, - 0.042, 0, 0.0042 ], [ 0.016, - 0.034, 0, 0.004 ], [ 0.0265, - 0.018, 0, 0.0038 ], [ 0.02, - 0.002, 0, 0.0038 ], [ 0.006, 0.0015, 0, 0.0038 ], [ 0, - 0.003, 0, 0.004 ], [ - 0.006, 0.0015, 0, 0.0038 ], [ - 0.02, - 0.002, 0, 0.0038 ], [ - 0.0265, - 0.018, 0, 0.0038 ], [ - 0.016, - 0.034, 0, 0.004 ], [ 0, - 0.042, 0, 0.0042 ] ] } },
			{ form: { kind: 'turned', line: [ [ 0, 0 ], [ 0, 0.0068 ], [ 0.003, 0.0085 ], [ 0.006, 0.0062 ], [ 0.009, 0.0078 ], [ 0.012, 0.0062 ], [ 0.02, 0.0056 ], [ 0.125, 0.0056 ], [ 0.128, 0.0045 ], [ 0.129, 0 ] ] }, at: [ 0, - 0.041, 0 ], turn: [ 0, 0, - Math.PI / 2 ] },
			{ form: { kind: 'sawn', straight: true, thick: 0.0062, line: [ [ 0, - 0.125 ], [ 0.033, - 0.124 ], [ 0.034, - 0.139 ], [ 0.024, - 0.139 ], [ 0.024, - 0.1425 ], [ 0.034, - 0.1425 ], [ 0.033, - 0.16 ], [ 0, - 0.16 ] ], holes: [ [ [ 0.0145, - 0.131 ], [ 0.0185, - 0.131 ], [ 0.0185, - 0.1365 ], [ 0.0145, - 0.1365 ] ], [ [ 0.013, - 0.148 ], [ 0.026, - 0.148 ], [ 0.026, - 0.1515 ], [ 0.013, - 0.1515 ] ] ] } },
		] } ), ...bright( WORN, { gone: 0.62, flake: 0.004, length: 0.03, rubbed: - 0.6, rough: 0.48, under: { ...nail.skin, roughness: [ 0.6, 0.4 ] } } ), fine: 0.0005, edge: 0.0007 } as Carved,
		hook: smithed( { kind: 'limb', line: [ [ 0, - 0.004, - 0.02, 0.0034 ], [ 0, 0, 0.012, 0.0034 ], [ 0, 0.002, 0.02, 0.0034 ], [ 0, 0.011, 0.025, 0.003 ] ] } ),
	};

} )();

// ---- the grille

/** Two bars bent on edge like a C, back to back in the bay between two uprights, a leaf struck out of the fire in the mouth of each. `cell`: how high one pair is. */
const GRILLE = ( () => {

	const bay = 0.27, wide = 0.03, cell = 0.292, r = 0.0545, up = cell / 2 - r - 0.0036, x = ( bay - wide ) / 4, mouth = ( n: number ) => {

		// (it keeps its full width as far as it touches its neighbours, half round, and winds in from there)
		const wind = ( e: number ): Point[] => [ ...arc( x, e * up, r, Math.PI, e > 0 ? 0 : 2 * Math.PI, 12 ), ...scroll( x, e * up, r, 0.013 + 0.0015 * n, 0, - e * ( 1.12 + 0.06 * n ), 20 ).slice( 1 ) ], top = wind( 1 ), low = wind( - 1 ), end = [ top[ top.length - 1 ], low[ low.length - 1 ] ];
		const of: Stroke[] = [ { line: [ ...[ ...top ].reverse(), [ x - r, 0.55 * up ], [ x - r + 0.0008, 0 ], [ x - r, - 0.55 * up ], ...low ], wide: 0.0036, high: 0.0006, swell: 'flat' }, ...end.map( ( p ) => disc( p[ 0 ], p[ 1 ], 0.0078, { high: 0.0028 } ) ), { line: [ [ x - r, 0 ], [ x - 0.02, 0.0015 * n ], [ x + 0.002, 0 ] ], wide: [ 0.004, 0.0032, 0.0032 ], high: 0.0005, swell: 'flat' }, ...leafAt( [ x - 0.004, 0 ], 0, 0.052 ) ];
		return smithed( { kind: 'pierced', thick: 0.0145, of }, { edge: 0.0014, fine: 0.001 } );

	};
	return { bay, wide, cell, up, x, bend: Array.from( { length: 3 }, ( _, n ) => mouth( n ) ), upright: smithed( { kind: 'box', size: [ 1.3, wide, 0.014 ] }, { edge: 0.0018, fine: 0.0014, warped: { length: 0.2, high: 0.001 } } ), rail: smithed( { kind: 'box', size: [ 0.92, 0.036, 0.022 ] }, { edge: 0.0022, fine: 0.0014, warped: { length: 0.2, high: 0.001 } } ), band: ( [ [ 0.0225, 0.018 ], [ 0.018, 0.0165 ], [ 0.0455, 0.0175 ] ] as const ).map( ( [ across, high ] ) => smithed( { kind: 'joined', soft: 0.001, of: [ box( [ across, high, 0.0225 ], [ 0, 0, 0 ] ), box( [ across + 0.0014, 0.0045, 0.024 ], [ 0, 0, 0 ] ) ] }, { edge: 0.0017, fine: 0.0008, warped: { length: 0.03, high: 0.0006 } } ) ) };

} )();

// ---- the portcullis

const PORT = ( () => {

	const bar = 0.115, apart = 0.275, plate = ( long: number ): Form => ( { kind: 'box', size: [ long, 0.058, 0.0055 ] } ), t = 0.128, tip = 0.2;
	return {
		bar, apart, tip, post: oak( [ 1.12, bar, bar ], { edge: [ 0.003, 0.012 ], broad: { kind: 'hewn', long: 0.07, wide: 0.06, deep: 0.0012, torn: 0.14 }, narrow: { kind: 'hewn', long: 0.07, wide: 0.06, deep: 0.0012, torn: 0.14 }, fine: [ 0.003, 0.0015 ] } ),
		strap: smithed( plate( 0.92 ), { edge: 0.0016, fine: 0.0014, warped: { length: 0.12, high: 0.0012 } } ), across: smithed( plate( 1.2 ), { edge: 0.0016, fine: 0.0014, warped: { length: 0.12, high: 0.0012 } } ),
		// a sheath of plate on the foot, drawn out to a point: its two slopes toward the eye and away are cut off it
		shoe: smithed( { kind: 'joined', of: [ { form: { kind: 'sawn', thick: t, straight: true, line: [ [ - t / 2, 0.13 ], [ - t / 2, 0 ], [ - 0.012, - tip ], [ 0.012, - tip ], [ t / 2, 0 ], [ t / 2, 0.13 ] ] } }, ...[ 1, - 1 ].map( ( e ) => { const a = Math.atan2( t / 2 - 0.011, tip ), far = 0.1; return box( [ 0.3, 0.5, 2 * far ], [ 0, - tip / 2 - far * Math.sin( a ), e * ( ( t / 2 + 0.011 ) / 2 + far * Math.cos( a ) ) ], true, [ e * a, 0, 0 ] ); } ) ] }, { edge: 0.0022, fine: 0.0014, warped: { length: 0.09, high: 0.0016 }, carved: [ { on: 'front', of: [ { line: [ [ - 0.09, 0.105 ], [ 0.09, 0.105 ] ], wide: 0.018, high: 0.0035, swell: 'flat' } ] } ] } ),
	};

} )();

// ---- the fire basket

const CRESSET = ( () => {

	const line: Point[] = [ [ 0.05, - 0.012 ], [ 0.092, 0.012 ], [ 0.128, 0.075 ], [ 0.143, 0.16 ], [ 0.15, 0.25 ], [ 0.158, 0.31 ], [ 0.178, 0.345 ], [ 0.2, 0.348 ] ], path = pathOf( line ), at = ( y: number ) => { for ( let t = 0; t <= 1; t += 0.004 ) { const { p } = path.at( t ); if ( p[ 1 ] >= y ) return p[ 0 ]; } return 0.15; }, half = 0.0032, off = ( e: number ): Point[] => Array.from( { length: 25 }, ( _, k ) => { const { p, way } = path.at( k / 24 ), h = e * half * ( k > 21 ? 0.75 : 1 ); return [ p[ 0 ] - Math.sin( way ) * h, p[ 1 ] + Math.cos( way ) * h ]; } );
	const band = ( y: number, high: number ): Carved => { const r = at( y ) + half; return smithed( { kind: 'turned', hollow: true, line: sharp( [ - high / 2, r - 0.0005 ], [ high / 2, r ], [ high / 2, r + 0.0046 ], [ - high / 2, r + 0.0042 ] ) }, { edge: 0.0011, fine: 0.0011, warped: { length: 0.08, high: 0.0014 } } ); };
	const burnt: Partial<Carved> = { skin: { ...nail.skin, beds: [ [ 0.075, 0.062, 0.055 ], [ 0.1, 0.075, 0.06 ], [ 0.055, 0.05, 0.048 ] ], coats: [ { colour: [ [ 0.15, 0.12, 0.1 ], [ 0.19, 0.155, 0.13 ] ], share: 0.35, cover: 0.55, length: 0.025, roughness: 0.92 }, { colour: [ [ 0.16, 0.07, 0.04 ], [ 0.11, 0.05, 0.032 ] ], share: 0.3, cover: 0.6, length: 0.02, roughness: 0.94 } ], roughness: [ 0.85, 0.3 ] } };
	return {
		ribs: 9, bands: [ 0.035, 0.155, 0.285 ].map( ( y ) => ( { y, r: at( y ) + 2 * half, form: { ...band( y, y === 0.155 ? 0.019 : 0.023 ), ...burnt } as Carved } ) ),
		rib: { ...smithed( { kind: 'joined', soft: 0.001, of: [ { form: { kind: 'sawn', thick: 0.017, line: [ ...sharp( off( 1 )[ 0 ] ), ...off( 1 ).slice( 1, - 1 ), ...sharp( off( 1 )[ 24 ], off( - 1 )[ 24 ] ), ...off( - 1 ).slice( 1, - 1 ).reverse(), ...sharp( off( - 1 )[ 0 ] ) ] } }, ball( [ 0.202, 0.347, 0 ], [ 0.02, 0.016, 0.02 ] ) ] }, { edge: 0.0013, fine: 0.001 } ), ...burnt } as Carved,
		// the foot: a dish that the ribs are riveted to, a grate over it, the stem it stands on
		foot: smithed( { kind: 'turned', line: [ [ - 0.075, 0 ], ...sharp( [ - 0.075, 0.011 ] ), [ - 0.045, 0.0115 ], [ - 0.04, 0.019 ], [ - 0.034, 0.0195 ], [ - 0.028, 0.0125 ], [ - 0.02, 0.022 ], [ - 0.012, 0.06 ], ...sharp( [ - 0.004, 0.066 ], [ 0.002, 0.066 ] ), [ 0.002, 0 ] ] }, { fine: 0.001 } ),
		grate: smithed( { kind: 'limb', line: [ [ - 0.098, 0, 0, 0.0055 ], [ 0.098, 0, 0, 0.0055 ] ] }, burnt ),
		// the arm out of the wall, its brace wound at both ends, and the plate they are riveted to
		arm: smithed( { kind: 'joined', soft: 0.0015, of: [ box( [ 0.42, 0.026, 0.026 ], [ 0.2, 0, 0 ] ), { form: { kind: 'turned', line: [ [ - 0.018, 0 ], [ - 0.018, 0.02 ], [ 0.018, 0.02 ], [ 0.018, 0 ] ] }, at: [ 0.36, 0, 0 ], turn: [ 0, 0, Math.PI / 2 ] }, ball( [ 0.418, 0, 0 ], [ 0.032, 0.036, 0.036 ] ) ] }, { edge: 0.0025, fine: 0.0012 } ),
		brace: ( () => { const low = scroll( 0.047, - 0.232, 0.034, 0.011, Math.PI, 1.35 ), high = scroll( 0.262, - 0.052, 0.034, 0.011, Math.PI / 2, - 1.35 ); return smithed( { kind: 'pierced', thick: 0.017, of: [ { line: [ ...[ ...low ].reverse(), [ 0.022, - 0.168 ], [ 0.072, - 0.085 ], [ 0.155, - 0.031 ], ...high ], wide: 0.0048, high: 0.0005, swell: 'flat' }, ...[ low, high ].map( ( l ) => disc( ...l[ l.length - 1 ], 0.0095, { high: 0.003 } ) ) ] }, { edge: 0.0016, fine: 0.001 } ); } )(),
		plate: smithed( { kind: 'sawn', thick: 0.007, line: [ ...sharp( [ - 0.024, - 0.27 ] ), [ - 0.034, - 0.3 ], ...sharp( [ 0, - 0.34 ] ), [ 0.034, - 0.3 ], ...sharp( [ 0.024, - 0.27 ], [ 0.024, 0.06 ] ), [ 0.034, 0.09 ], ...sharp( [ 0, 0.13 ] ), [ - 0.034, 0.09 ], ...sharp( [ - 0.024, 0.06 ] ) ] }, { edge: 0.0016, fine: 0.0011 } ),
		wood: oak( [ 0.3, 0.05, 0.055 ], { wood: 'char', end: 'charEnd', broad: { kind: 'split', long: 0.05, wide: 0.014, high: 0.0035 }, narrow: { kind: 'split', long: 0.05, wide: 0.012, high: 0.003 }, ends: { kind: 'hewn', long: 0.02, wide: 0.02, deep: 0.004, torn: 0.8 }, edge: [ 0.005, 0.016 ], bowed: 0.006, wound: 0.12, checks: { per: 16, long: [ 0.02, 0.12 ], wide: [ 0.001, 0.005 ], deep: [ 0.1, 0.4 ] }, fine: [ 0.0016, 0.0014 ] } ),
		// the wall behind it, tooled lightly; the nearer a stone lies to the smoke the blacker it is
		stone: { ...dressed, size: [ 0.4, 0.2, 0.22 ], marks: dressed.marks.map( ( m ) => m.kind === 'strokes' ? { ...m, deep: 0.0012, share: 0.5, sure: 0.45 } : m ), chips: { ...dressed.chips, per: 7, corners: 0.25 }, skin: { ...dressed.skin, differ: 0.09, beds: dressed.skin.beds.map( ( b ) => b.map( ( v, k ) => 0.6 * v + 0.4 * [ 0.45, 0.35, 0.22 ][ k ] ) as unknown as Vec ), grime: { ...dressed.skin.grime, most: 0.5 }, coats: [ { colour: [ [ 0.06, 0.053, 0.048 ], [ 0.03, 0.028, 0.027 ] ], share: 0.12, cover: 0.4, length: 0.15, roughness: 0.94 }, { colour: [ [ 0.33, 0.25, 0.15 ], [ 0.27, 0.2, 0.115 ] ], share: 0.3, cover: 0.4, length: 0.08, roughness: 0.92 } ] } } as Block,
	};

} )();

// ---- the bell

/** Letters as founders cut them in wax, broad stems and thin hairlines: each so wide, in heights, its lines with half their widths. */
type Glyph = readonly [ wide: number, ...of: ( readonly [ line: readonly Point[], wide: number | readonly number[] ] )[] ];
const B = 0.11, H = 0.045, bow = ( x: number, y: number, r: number, h: number, from: number, to: number ): Point[] => arc( 0, 0, 1, from, to, 10 ).map( ( [ a, b ] ): Point => [ x + r * a, y + h * b ] ), belly = Array.from( { length: 11 }, ( _, k ) => H + ( B * 1.1 - H ) * Math.sin( k / 10 * Math.PI ) );
const LETTERS: Readonly<Record<string, Glyph>> = {
	A: [ 0.8, [ [ [ 0.68, 0.02 ], [ 0.6, 0.6 ], [ 0.46, 0.96 ] ], B ], [ [ [ 0.1, 0.03 ], [ 0.2, 0.55 ], [ 0.46, 0.96 ] ], [ 0.07, H, H ] ], [ [ [ 0.14, 0.42 ], [ 0.62, 0.42 ] ], H ], [ [ [ 0.12, 0.96 ], [ 0.66, 0.96 ] ], H ] ],
	C: [ 0.78, [ bow( 0.42, 0.5, 0.32, 0.46, 0.9, 5.4 ), belly ], [ [ [ 0.64, 0.06 ], [ 0.68, 0.94 ] ], 0.035 ] ],
	D: [ 0.82, [ [ [ 0.18, 0.02 ], [ 0.18, 0.98 ] ], B ], [ bow( 0.24, 0.5, 0.46, 0.46, - 1.57, 1.57 ), belly ] ],
	E: [ 0.78, [ bow( 0.42, 0.5, 0.32, 0.46, 0.9, 5.4 ), belly ], [ [ [ 0.14, 0.5 ], [ 0.6, 0.5 ] ], H ], [ [ [ 0.64, 0.06 ], [ 0.66, 0.94 ] ], 0.035 ] ],
	G: [ 0.82, [ bow( 0.42, 0.5, 0.32, 0.46, 0.9, 5.6 ), belly ], [ [ [ 0.68, 0.08 ], [ 0.7, 0.44 ], [ 0.52, 0.5 ] ], [ 0.08, 0.09, H ] ] ],
	I: [ 0.42, [ [ [ 0.21, 0.02 ], [ 0.21, 0.98 ] ], B ], [ [ [ 0.06, 0.03 ], [ 0.36, 0.03 ] ], H ], [ [ [ 0.06, 0.97 ], [ 0.36, 0.97 ] ], H ] ],
	L: [ 0.72, [ [ [ 0.2, 0.02 ], [ 0.2, 0.98 ] ], B ], [ [ [ 0.2, 0.05 ], [ 0.56, 0.05 ], [ 0.64, 0.3 ] ], [ H, 0.06, H ] ] ],
	M: [ 1.08, [ [ [ 0.54, 0.04 ], [ 0.54, 0.94 ] ], 0.085 ], [ [ [ 0.54, 0.95 ], [ 0.2, 0.84 ], [ 0.14, 0.4 ], [ 0.28, 0.05 ] ], [ H, 0.08, B, H ] ], [ [ [ 0.54, 0.95 ], [ 0.88, 0.84 ], [ 0.94, 0.4 ], [ 0.8, 0.05 ] ], [ H, 0.08, B, H ] ] ],
	N: [ 0.84, [ [ [ 0.18, 0.02 ], [ 0.18, 0.98 ] ], B ], [ [ [ 0.2, 0.9 ], [ 0.52, 0.94 ], [ 0.68, 0.6 ], [ 0.62, 0.05 ] ], [ H, 0.08, B, 0.06 ] ] ],
	O: [ 0.84, [ bow( 0.42, 0.5, 0.32, 0.46, 0, 2 * Math.PI ), [ B, 0.09, H, 0.07, 0.1, B, 0.09, H, 0.07, 0.1, B ] ] ],
	P: [ 0.76, [ [ [ 0.18, 0.02 ], [ 0.18, 0.98 ] ], B ], [ bow( 0.22, 0.7, 0.4, 0.27, - 1.57, 1.57 ), belly ] ],
	R: [ 0.84, [ [ [ 0.18, 0.02 ], [ 0.18, 0.98 ] ], B ], [ bow( 0.22, 0.72, 0.4, 0.25, - 1.57, 1.57 ), belly ], [ [ [ 0.32, 0.46 ], [ 0.56, 0.2 ], [ 0.76, 0.03 ] ], [ H, B, H ] ] ],
	S: [ 0.72, [ [ [ 0.6, 0.82 ], [ 0.36, 0.95 ], [ 0.17, 0.74 ], [ 0.36, 0.52 ], [ 0.56, 0.28 ], [ 0.36, 0.05 ], [ 0.12, 0.17 ] ], [ H, 0.06, 0.09, B, 0.09, 0.06, H ] ] ],
	T: [ 0.78, [ [ [ 0.38, 0.94 ], [ 0.2, 0.6 ], [ 0.22, 0.2 ], [ 0.44, 0.04 ], [ 0.62, 0.16 ] ], [ H, 0.09, B, 0.06, H ] ], [ [ [ 0.08, 0.93 ], [ 0.7, 0.95 ] ], 0.065 ] ],
	V: [ 0.8, [ [ [ 0.14, 0.96 ], [ 0.22, 0.4 ], [ 0.4, 0.04 ] ], [ 0.09, B, 0.07 ] ], [ [ [ 0.66, 0.96 ], [ 0.6, 0.4 ], [ 0.4, 0.04 ] ], [ 0.05, H, 0.06 ] ] ],
	'+': [ 0.84, [ [ [ 0.42, 0.1 ], [ 0.42, 0.9 ] ], [ 0.13, 0.05, 0.05, 0.13 ] ], [ [ [ 0.06, 0.5 ], [ 0.78, 0.5 ] ], [ 0.13, 0.05, 0.05, 0.13 ] ] ], '.': [ 0.34, [ [ [ 0.17, 0.42 ], [ 0.17, 0.6 ] ], 0.075 ] ],
};
/** A line of writing from x = 0, `high` tall; `spread`: how much wider it is drawn than it will look, for what is wrapped round a narrower place than it is measured on. */
function written( text: string, high: number, spread: number, proud: number ): { of: Stroke[]; long: number } {

	const of: Stroke[] = [];
	let x = 0;
	for ( const c of text ) {

		const glyph = LETTERS[ c ];
		if ( glyph ) {

			const [ , ...lines ] = glyph;
			for ( const [ line, wide ] of lines ) {

				// (an upright line is to come out as thick as it was meant, one that lies hardly spreads)
				const up = Math.abs( line[ line.length - 1 ][ 1 ] - line[ 0 ][ 1 ] ) > 0.4 || line.length > 4, k = high * ( up ? 1 + 0.55 * ( spread - 1 ) : 1 );
				of.push( { line: line.map( ( [ a, b ] ): Point => [ x + a * high * spread, b * high ] ), wide: typeof wide === 'number' ? wide * k : wide.map( ( w ) => w * k ), high: proud, swell: 'flat' } );

			}

		}
		x += ( glyph ? glyph[ 0 ] + 0.14 : 0.4 ) * high * spread;

	}
	return { of, long: x };

}
const BELL = ( () => {

	const R = 0.38, round = 2 * Math.PI * R, raised = ( x: number, wide: number, high: number ): Stroke => ( { line: [ [ - 0.16, x ], [ 0.16, x ] ], straight: true, wide, high } ), text = written( '+AVE.MARIA.GRATIA.PLENA.DOMINVS.TECVM.', 0.034, 1.94, 0.0034 ), k = round / text.long;
	const bands: Carving[] = [ { on: 'round', times: 8, of: [ raised( 0.582, 0.0026, 0.0042 ), raised( 0.59, 0.0014, 0.0022 ), raised( 0.528, 0.0026, 0.0042 ), raised( 0.52, 0.0014, 0.0022 ), raised( 0.112, 0.003, 0.0045 ), raised( 0.122, 0.0018, 0.003 ), raised( 0.1, 0.0018, 0.003 ), raised( 0.24, 0.0018, 0.0026 ), raised( 0.247, 0.0011, 0.0016 ) ] } ];
	// (the letters go all round and meet at the back)
	bands.push( { on: 'round', times: 1, of: text.of.map( ( s ) => ( { ...s, line: s.line.map( ( [ x, y ] ): Point => { const q = ( x - 0.5 * text.long ) * k; return [ q, y + 0.538 ]; } ) } ) ) } );
	const loops = Array.from( { length: 6 }, ( _, i ): Placed => { const a = i * Math.PI / 3 + Math.PI / 2, p = ( x: number, r: number, w: number ): Four => [ x, r * Math.cos( a ), r * Math.sin( a ), w ]; return limb( [ p( 0.63, 0.1, 0.017 ), p( 0.69, 0.108, 0.0155 ), p( 0.735, 0.093, 0.0155 ), p( 0.757, 0.055, 0.0165 ), p( 0.76, 0.01, 0.017 ) ] ); } );
	return {
		body: { ...CAST, fine: 0.0014, edge: 0.0016, warped: { length: 0.3, high: 0.0012 }, surface: 'bronze', form: { kind: 'joined', soft: 0.006, of: [
			{ form: { kind: 'turned', hollow: true, line: [ ...sharp( [ 0, R ] ), [ 0.02, R - 0.0005 ], [ 0.05, 0.362 ], [ 0.09, 0.328 ], [ 0.15, 0.288 ], [ 0.23, 0.252 ], [ 0.33, 0.225 ], [ 0.45, 0.207 ], [ 0.55, 0.196 ], [ 0.6, 0.188 ], [ 0.622, 0.172 ], [ 0.634, 0.14 ], [ 0.64, 0.08 ], ...sharp( [ 0.641, 0 ], [ 0.62, 0 ] ), [ 0.612, 0.12 ], [ 0.59, 0.16 ], [ 0.54, 0.174 ], [ 0.33, 0.203 ], [ 0.2, 0.236 ], [ 0.13, 0.264 ], [ 0.08, 0.292 ], [ 0.035, 0.322 ], [ 0.012, 0.346 ] ] }, carved: bands },
			...loops, { form: { kind: 'limb', line: [ [ 0.62, 0, 0, 0.03 ], [ 0.7, 0, 0, 0.024 ], [ 0.765, 0, 0, 0.026 ] ] } },
		] }, skin: { ...TARNISH, beds: [ [ 0.074, 0.08, 0.068 ], [ 0.055, 0.052, 0.043 ], [ 0.1, 0.112, 0.097 ] ], drift: [ 0.16, 0.24 ], mottle: [ [ 0.02, 0.16 ], [ 0.004, 0.24 ] ], coats: [ { colour: [ [ 0.15, 0.2, 0.175 ], [ 0.115, 0.155, 0.138 ] ], share: 0.3, cover: 0.45, length: 0.05, streak: 6, gather: [ 0.3, 0.6 ], roughness: 0.92 }, { colour: [ [ 0.085, 0.058, 0.034 ], [ 0.06, 0.042, 0.028 ] ], share: 0.45, cover: 0.55, length: 0.07, streak: 3, roughness: 0.7 }, { colour: [ [ 0.05, 0.036, 0.025 ], [ 0.04, 0.034, 0.026 ] ], share: 0.3, cover: 0.55, length: 0.012, streak: 0.3, roughness: 0.75 } ], roughness: [ 0.62, 0.4 ] },
		layers: [ { ...GREEN_BRONZE.layers![ 0 ], off: { share: 0.84, flake: 0.012, length: 0.12, ragged: 0.6, rubbed: - 0.7 }, skin: { ...GREEN_BRONZE.layers![ 0 ].skin, beds: [ [ 0.1, 0.07, 0.041 ], [ 0.08, 0.058, 0.036 ], [ 0.125, 0.088, 0.05 ] ], roughness: [ 0.58, 0.3 ] } } ] } as Carved,
		clapper: smithed( { kind: 'joined', soft: 0.004, of: [ { form: { kind: 'limb', line: [ [ 0.52, 0, 0, 0.012 ], [ 0.3, 0, 0, 0.014 ], [ 0.1, 0, 0, 0.019 ] ] } }, ball( [ 0.055, 0, 0 ], [ 0.12, 0.105, 0.105 ] ), limb( [ [ 0.02, 0, 0, 0.022 ], [ - 0.06, 0, 0, 0.016 ], [ - 0.075, 0, 0, 0.02 ] ] ) ] }, { fine: 0.0014 } ),
		stock: oak( [ 1.02, 0.22, 0.2 ], { edge: [ 0.004, 0.014 ], checks: { per: 5, long: [ 0.1, 0.7 ], wide: [ 0.0008, 0.004 ], deep: [ 0.2, 0.7 ] }, fine: [ 0.003, 0.0014 ] } ), post: oak( [ 1.12, 0.17, 0.17 ], { edge: [ 0.003, 0.012 ], fine: [ 0.003, 0.0015 ] } ),
		// a rod bent through a loop of the crown and riveted over a plate on the wood
		stay: smithed( { kind: 'joined', soft: 0.001, of: [ { form: { kind: 'limb', line: [ [ 0, 0.236, 0.108, 0.0085 ], [ 0, 0.2, 0.1085, 0.0085 ], [ 0, 0.05, 0.1085, 0.0085 ], [ 0, - 0.004, 0.107, 0.0085 ], [ 0, - 0.03, 0.085, 0.0085 ], [ 0, - 0.036, 0.04, 0.0085 ], [ 0, - 0.036, - 0.04, 0.0085 ], [ 0, - 0.03, - 0.085, 0.0085 ], [ 0, - 0.004, - 0.107, 0.0085 ], [ 0, 0.05, - 0.1085, 0.0085 ], [ 0, 0.236, - 0.108, 0.0085 ] ] } }, box( [ 0.05, 0.009, 0.25 ], [ 0, 0.2255, 0 ] ), box( [ 0.024, 0.014, 0.024 ], [ 0, 0.236, 0.108 ] ), box( [ 0.024, 0.014, 0.024 ], [ 0, 0.236, - 0.108 ] ) ] }, { edge: 0.0018, fine: 0.0012 } ),
		band: smithed( { kind: 'joined', of: [ box( [ 0.045, 0.232, 0.212 ], [ 0, 0, 0 ] ), box( [ 0.1, 0.219, 0.199 ], [ 0, 0, 0 ], true ) ] }, { edge: 0.0016, fine: 0.0014 } ),
		pin: smithed( { kind: 'turned', line: sharp( [ - 0.1, 0 ], [ - 0.1, 0.021 ], [ 0.05, 0.021 ], [ 0.05, 0 ] ) }, { edge: 0.002, fine: 0.0012 } ), bearing: smithed( { kind: 'joined', soft: 0.002, of: [ box( [ 0.13, 0.05, 0.06 ], [ 0, 0, 0 ] ), box( [ 0.17, 0.012, 0.06 ], [ 0, - 0.024, 0 ] ) ] }, { edge: 0.003, fine: 0.0014 } ),
	};

} )();

// ---- the cock

const COCK = ( () => {

	const plume = ( line: Point[], wide: number ): Stroke[] => [ { line, wide: line.map( ( _, k ) => wide * [ 0.7, 1, 1.05, 0.95, 0.6, 0.12 ][ Math.min( 5, Math.round( k / ( line.length - 1 ) * 5 ) ) ] ), high: 0.0045, over: 0.012, lift: 0.2 }, { line: line.slice( 0, - 1 ), wide: 0.0016, high: 0.0016, on: true } ];
	const tail = [ ...plume( [ [ - 0.09, 0.05 ], [ - 0.17, 0.085 ], [ - 0.25, 0.08 ], [ - 0.315, 0.04 ], [ - 0.35, - 0.02 ], [ - 0.355, - 0.075 ] ], 0.02 ), ...plume( [ [ - 0.09, 0.065 ], [ - 0.18, 0.13 ], [ - 0.275, 0.145 ], [ - 0.35, 0.105 ], [ - 0.395, 0.035 ], [ - 0.405, - 0.03 ] ], 0.022 ), ...plume( [ [ - 0.085, 0.08 ], [ - 0.17, 0.175 ], [ - 0.265, 0.22 ], [ - 0.355, 0.2 ], [ - 0.415, 0.135 ], [ - 0.435, 0.065 ] ], 0.023 ), ...plume( [ [ - 0.08, 0.09 ], [ - 0.14, 0.2 ], [ - 0.225, 0.28 ], [ - 0.32, 0.29 ], [ - 0.395, 0.24 ], [ - 0.43, 0.175 ] ], 0.024 ), ...plume( [ [ - 0.07, 0.09 ], [ - 0.1, 0.21 ], [ - 0.165, 0.315 ], [ - 0.255, 0.355 ], [ - 0.335, 0.33 ], [ - 0.38, 0.28 ] ], 0.023 ) ];
	const rivets = [ [ - 0.115, 0.075 ], [ - 0.13, 0.11 ], [ - 0.125, 0.15 ], [ - 0.105, 0.17 ], [ - 0.12, 0.05 ] ].map( ( [ x, y ] ) => disc( x, y, 0.0042, { high: 0.0036, on: true } ) );
	const comb: Point[] = [ ...sharp( [ 0.262, 0.3 ] ), [ 0.272, 0.328 ], ...sharp( [ 0.262, 0.352 ] ), [ 0.247, 0.336 ], ...sharp( [ 0.237, 0.372 ] ), [ 0.219, 0.345 ], ...sharp( [ 0.202, 0.378 ] ), [ 0.193, 0.345 ], ...sharp( [ 0.167, 0.362 ] ), [ 0.17, 0.325 ], ...sharp( [ 0.143, 0.323 ] ), [ 0.165, 0.29 ], ...sharp( [ 0.18, 0.27 ] ) ];
	// feathers like the tiles of a roof on the neck and the breast, three rows and then long ones on the wing
	const scales: Stroke[] = [];
	for ( let row = 0; row < 12; row ++ ) for ( let k = - 4; k <= 4; k ++ ) {

		const t = row / 11, m: Point = [ 0.2 - 0.05 * t - 0.03 * t * t, 0.245 - 0.27 * t ], a = - 0.25 - 0.75 * t, half = 0.046 + 0.07 * Math.sin( Math.min( 1, 1.3 * t ) * 1.57 ), u = ( k + ( row % 2 ? 0.5 : 0 ) ) * 0.026;
		if ( Math.abs( u ) < half ) scales.unshift( ...laid( [ { line: petal( 0.012, - 0.022, 0.0125, 0.35, 0.8 ), filled: true, high: 0.0034, over: 0.011, lift: 0.75 }, { line: [ [ 0, 0.004 ], [ 0, - 0.016 ] ], wide: 0.0007, high: 0.0012, cut: true } ], { at: [ m[ 0 ] + u * Math.cos( a ), m[ 1 ] + u * Math.sin( a ) ], turn: a } ) );

	}
	const quill = ( [ x, y ]: Point, a: number, long: number, half: number, high: number ): Stroke[] => laid( [ { line: petal( 0, long, half, 0.35, 0.8 ), filled: true, high, over: 0.6 * half, lift: 0.6 }, { line: [ [ 0, 0.004 ], [ 0, 0.86 * long ] ], wide: 0.0012, high: 0.0016, on: true } ], { at: [ x, y ], turn: a } );
	const wing: Stroke[] = [ ...[ 0, 1, 2, 3, 4, 5, 6 ].flatMap( ( k ) => quill( [ 0.075 - 0.012 * k, 0.012 + 0.0125 * k ], 1.72 - 0.07 * k, 0.17 - 0.007 * k, 0.0115, 0.0085 ) ), ...[ 0, 1, 2, 3, 4, 5 ].flatMap( ( k ) => quill( [ 0.1 - 0.006 * k, 0.016 + 0.0135 * k ], 1.75 - 0.05 * k, 0.082, 0.0105, 0.0115 ) ), ...[ 0, 1, 2, 3, 4 ].flatMap( ( k ) => quill( [ 0.122 - 0.004 * k, 0.022 + 0.014 * k ], 1.8 - 0.04 * k, 0.045, 0.01, 0.014 ) ), { line: [ [ 0.133, 0.045 ], [ 0.122, 0.018 ], [ 0.098, 0.012 ], [ 0.078, 0.03 ], [ 0.07, 0.06 ], [ 0.08, 0.09 ], [ 0.105, 0.1 ], [ 0.127, 0.08 ] ], filled: true, high: 0.017, over: 0.022, lift: 0.7 } ];
	for ( let row = 0; row < 4; row ++ ) for ( let k = 0; k < 4; k ++ ) wing.push( ...laid( [ { line: petal( 0.009, - 0.013, 0.0088, 0.35, 0.8 ), high: 0.0016, wide: 0.0007, cut: true } ], { at: [ 0.085 + 0.0125 * row - 0.004 * k + 0.004, 0.028 + 0.0165 * k + ( row % 2 ? 0.008 : 0 ) ], turn: - 1.5 } ) );
	const face: Stroke[] = [ { line: arc( 0.222, 0.296, 0.0115, 0, 2 * Math.PI, 16 ), wide: 0.0022, high: 0.0026 }, disc( 0.222, 0.296, 0.0055, { high: 0.0045 } ) ];
	const weathered: Pick<Carved, 'surface' | 'skin' | 'layers' | 'face'> = {
		surface: 'gilt', face: { dishes: [ { size: 0.05, deep: 0.0016, worn: 1 }, { size: 0.018, deep: 0.0004, worn: 1 } ], grain: { length: 0.03, high: 0.0003, fall: 0.8, least: 0.002 } }, skin: { ...TARNISH, beds: [ [ 0.1, 0.15, 0.115 ], [ 0.085, 0.085, 0.06 ], [ 0.13, 0.21, 0.16 ] ], coats: [ { colour: [ [ 0.2, 0.31, 0.245 ], [ 0.16, 0.26, 0.2 ] ], share: 0.35, cover: 0.7, length: 0.02, roughness: 0.94 } ], roughness: [ 0.82, 0.3 ] },
		layers: [ { ...CAST.layers![ 0 ], off: { share: 0.2, flake: 0.007, length: 0.1, ragged: 0.8, rubbed: 0.5 } } ],
	};
	return {
		body: { ...CAST, ...weathered, fine: 0.0012, edge: 0.001, form: { kind: 'joined', soft: 0.008, of: [
			limb( flowing( [ [ - 0.105, 0.09, 0, 0.055 ], [ - 0.02, 0.05, 0, 0.09 ], [ 0.075, 0.03, 0, 0.112 ], [ 0.142, 0.085, 0, 0.096 ], [ 0.175, 0.17, 0, 0.07 ], [ 0.198, 0.24, 0, 0.05 ], [ 0.212, 0.288, 0, 0.042 ] ], 5 ), {}, 0.52 ),
			{ form: { kind: 'pierced', of: [ ...tail, ...rivets ], thick: 0.0022 }, soft: 0.003 }, { form: { kind: 'sawn', line: comb, thick: 0.005 }, soft: 0.002 },
			// beak and wattles, the thighs, the shanks and the socket they are riveted to
			limb( [ [ 0.24, 0.3, 0, 0.019 ], [ 0.268, 0.296, 0, 0.012 ], [ 0.297, 0.281, 0, 0.0025 ] ], { soft: 0.004 }, 0.7 ), limb( [ [ 0.24, 0.284, 0, 0.012 ], [ 0.262, 0.278, 0, 0.007 ], [ 0.278, 0.27, 0, 0.002 ] ], { soft: 0.002 }, 0.7 ), limb( [ [ 0.24, 0.268, 0.004, 0.01 ], [ 0.248, 0.24, 0.005, 0.0155 ], [ 0.245, 0.222, 0.004, 0.009 ] ], { soft: 0.003 }, 0.4 ),
			...[ - 1, 1 ].flatMap( ( e ) => [ limb( flowing( [ [ 0.03, - 0.035, e * 0.03, 0.036 ], [ 0.028, - 0.085, e * 0.027, 0.021 ], [ 0.02, - 0.115, e * 0.022, 0.011 ] ] ), { soft: 0.01 } ), limb( [ [ 0.02, - 0.11, e * 0.022, 0.0085 ], [ 0.035, - 0.165, e * 0.02, 0.0078 ], [ 0.04, - 0.185, e * 0.02, 0.01 ] ], { soft: 0.003 } ), ...[ - 0.35, 0.05, 0.45 ].map( ( a ) => limb( [ [ 0.04, - 0.186, e * 0.02, 0.009 ], [ 0.04 + 0.05 * Math.cos( a ), - 0.186, e * 0.02 + 0.05 * Math.sin( a ), 0.0068 ], [ 0.04 + 0.066 * Math.cos( a ), - 0.198, e * 0.02 + 0.066 * Math.sin( a ), 0.002 ] ], { soft: 0.003 } ) ) ] ),
			{ form: { kind: 'turned', line: [ ...sharp( [ - 0.29, 0 ], [ - 0.29, 0.023 ] ), [ - 0.284, 0.026 ], [ - 0.276, 0.0225 ], [ - 0.215, 0.021 ], [ - 0.2, 0.034 ], ...sharp( [ - 0.194, 0.047 ], [ - 0.188, 0.047 ], [ - 0.188, 0 ] ) ] }, at: [ 0.04, 0, 0 ], turn: [ 0, 0, Math.PI / 2 ], soft: 0.002 },
		] }, carved: [ { on: 'front', of: [ ...scales, ...wing, ...face ] }, { on: 'back', of: laid( [ ...scales, ...wing, ...face ], { flip: true } ) } ] } as Carved,
		// the spindle, a gilt ball on it, the lead it stands in
		rod: smithed( { kind: 'turned', line: [ ...sharp( [ 0, 0 ], [ 0, 0.0155 ], [ 0.6, 0.0135 ] ), [ 0.62, 0.006 ], [ 0.625, 0 ] ] }, { fine: 0.0013 } ),
		orb: { ...CAST, ...weathered, fine: 0.0012, form: { kind: 'turned', line: [ [ - 0.085, 0 ], ...sharp( [ - 0.085, 0.024 ] ), [ - 0.07, 0.0255 ], [ - 0.064, 0.034 ], [ - 0.052, 0.052 ], [ - 0.028, 0.069 ], [ - 0.003, 0.0745 ], ...sharp( [ - 0.003, 0.078 ], [ 0.003, 0.078 ] ), [ 0.003, 0.0745 ], [ 0.028, 0.069 ], [ 0.052, 0.052 ], [ 0.064, 0.034 ], [ 0.07, 0.0255 ], ...sharp( [ 0.085, 0.022 ], [ 0.085, 0 ] ) ] } } as Carved,
		cap: { ...CAST, ...bright( TONES.lead, { gone: 0.45, flake: 0.02, rough: 0.78, under: { ...TARNISH, beds: [ [ 0.25, 0.257, 0.26 ], [ 0.21, 0.217, 0.224 ] ], coats: [] } } ), fine: 0.0015, warped: { length: 0.06, high: 0.0015 }, form: { kind: 'turned', line: [ ...sharp( [ 0, 0 ], [ 0, 0.15 ] ), [ 0.006, 0.152 ], [ 0.03, 0.105 ], [ 0.07, 0.062 ], [ 0.12, 0.035 ], ...sharp( [ 0.16, 0.026 ], [ 0.162, 0 ] ) ] } } as Carved,
	};

} )();

export const EUROPE_METALS = { materials: MATERIALS, board: BOARD, jamb: oak( [ 0.92, 0.09, 0.16 ], { edge: [ 0.003, 0.01 ] } ), nails: { small: domed( 0.0135 ), middle: domed( 0.0195 ), round: domed( 0.025 ), great: { ...rose( 0.048, 0.016 ), edge: 0.002 }, stud: { ...rose( 0.029, 0.01 ), edge: 0.0014 } }, hinge: HINGE, pintle: PINTLE, ring: RING, lock: LOCK, grille: GRILLE, port: PORT, cresset: CRESSET, bell: BELL, cock: COCK, mortar: { ...mortar, size: [ 1, 1, 0.16 ] } as typeof mortar };

/** Nails driven in: heads at places of a plane that looks toward z, no two turned alike. */
function nailed( s: Structure, name: string, n: Carved, at: readonly Point[], [ x, y, z ]: Vec, turn = 0.5 ): void {

	for ( const [ u, v ] of at ) {

		const at: Vec = [ x + u + jog( s, 0.0008 ), y + v + jog( s, 0.0008 ), z ], older = jog( s, 0.15 );
		// (a round head was turned about x, a square one lies in x and y)
		if ( n.form.kind === 'turned' ) s.place( carved( s, name, n, 5 ), [ at[ 0 ], at[ 1 ], z - 0.002 ], [ jog( s, 0.08 ), jog( s, 0.08 ), 1 ], [ jog( s, 1 ), 1, 0 ], { older } );
		else s.place( carved( s, name, n, 5 ), at, [ 1, jog( s, turn ), jog( s, 0.05 ) ], [ - jog( s, 0.02 ), 1, jog( s, 0.05 ) ], { older } );

	}

}

export const EUROPE_METAL_SAMPLES: Readonly<Record<string, Sample<typeof EUROPE_METALS>>> = {
	scrollhinge: ( build, { board, jamb, nails, hinge, pintle }, seed ) => {

		const s = build.structure( { age: 0.64, damp: 0.04 }, seed ), high = 0.86, y = 0.44, x = - 0.52;
		boarded( s, standing( [ 0.055, 0, BACK ] ), 'board', board, { wide: 1.13, long: high, breadth: [ 0.25, 0.31 ], gap: 0.0025, loose: 0.0012, older: 0.08 } );
		s.place( timber( s, 'jamb', jamb, 1 ), [ x - 0.07, high / 2, 0.012 ], Y, Z );
		s.place( carved( s, 'hinge', hinge.strap, 1 ), [ x + 0.012, y, 0.0036 ], X, Y );
		s.place( carved( s, 'eye', pintle.eye, 1 ), [ x - 0.012, y, 0.0075 ], X, Y );
		s.place( carved( s, 'pin', pintle.pin, 1 ), [ x - 0.012, y, 0.0075 ], X, Y );
		// (rows of nails that hold the boards to the bars behind them)
		for ( const v of [ 0.07, 0.795 ] ) nailed( s, 'round nail', nails.round, Array.from( { length: 9 }, ( _, k ): Point => [ - 0.42 + 0.118 * k + jog( s, 0.006 ), v + jog( s, 0.003 ) ] ), [ 0, 0, 0.001 ] );
		nailed( s, 'nail', nails.middle, hinge.nails.filter( ( [ , v ] ) => v === 0 ), [ x + 0.012, y, 0.009 ] );
		nailed( s, 'small nail', nails.small, hinge.nails.filter( ( [ , v ] ) => v !== 0 ), [ x + 0.012, y, 0.0085 ] );

	},
	ringhandle: ( build, { board, nails, ring }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.03 }, seed ), at: Vec = [ - 0.19, 0.41, 0.002 ], p: Vec = [ 0.225, 0.36, 0.0036 ];
		boarded( s, standing( [ 0, 0, BACK ] ), 'board', { ...board, size: [ 0.72, 0.034, 0.24 ] }, { wide: 0.92, long: 0.72, breadth: [ 0.26, 0.32 ], gap: 0.0025, loose: 0.001, older: 0.08 } );
		s.place( carved( s, 'lion', ring.lion, 1 ), at, X, Y );
		// (it hangs in the open jaws and rests on the door)
		s.place( carved( s, 'held ring', ring.held, 1 ), [ at[ 0 ], at[ 1 ] - 0.0637 - 0.098 * 0.9, 0.118 - 0.098 * 0.43 ], X, [ 0, 0.9, 0.43 ] );
		s.place( carved( s, 'leather', ring.leather, 1 ), [ p[ 0 ], p[ 1 ], 0.0012 ], X, Y );
		s.place( carved( s, 'rose plate', ring.plate, 1 ), p, X, Y );
		s.place( carved( s, 'boss', ring.boss, 1 ), [ p[ 0 ], p[ 1 ], 0.004 ], X, Y );
		s.place( carved( s, 'closing ring', ring.closing, 1 ), [ p[ 0 ], p[ 1 ] - 0.038, 0.0245 ], [ 1, 0.03, 0 ], [ - 0.03, 1, 0.17 ] );
		nailed( s, 'small nail', nails.small, [ 0, 1, 2, 3 ].map( ( k ): Point => [ 0.0885 * Math.cos( ( k + 0.5 ) * Math.PI / 2 ), 0.0885 * Math.sin( ( k + 0.5 ) * Math.PI / 2 ) ] ), [ p[ 0 ], p[ 1 ], 0.0062 ] );

	},
	lockplate: ( build, { board, nails, lock }, seed ) => {

		const s = build.structure( { age: 0.42, damp: 0.03 }, seed ), at: Vec = [ - 0.075, 0.24, 0.002 ], [ u, v ] = lock.at, key: Vec = [ 0.165, 0.315, 0.0115 ];
		boarded( s, standing( [ 0.01, 0, BACK ] ), 'board', { ...board, size: [ 0.47, 0.034, 0.24 ], fine: [ 0.002, 0.0009 ] }, { wide: 0.62, long: 0.47, breadth: [ 0.27, 0.32 ], gap: 0.0022, loose: 0.0008, older: 0.08 } );
		s.place( carved( s, 'dark', lock.dark, 1 ), [ at[ 0 ] + u, at[ 1 ] + v - 0.01, - 0.0002 ], X, Y );
		s.place( carved( s, 'lock plate', lock.plate, 1 ), at, X, Y );
		s.place( carved( s, 'scutcheon', lock.shield, 1 ), [ at[ 0 ] + u, at[ 1 ] + v, 0.0044 ], X, Y );
		s.place( carved( s, 'cover', lock.cover, 1 ), [ at[ 0 ] + u, at[ 1 ] + v + 0.0245, 0.0068 ], [ 0.42, - 0.9, 0 ], [ 0.9, 0.42, 0 ] );
		nailed( s, 'nail', nails.small, lock.nails, [ at[ 0 ], at[ 1 ], 0.0048 ] );
		s.place( carved( s, 'hook', lock.hook, 1 ), [ key[ 0 ], key[ 1 ] + 0.0005, 0 ], X, Y );
		s.place( carved( s, 'key', lock.key, 1 ), [ key[ 0 ], key[ 1 ] + 0.0005, key[ 2 ] ], [ 1, 0.06, - 0.12 ], [ - 0.06, 1, 0.03 ] );

	},
	ironscreen: ( build, { grille: g, nails }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.05 }, seed ), foot = 0.07, mid = foot + 2 * g.cell;
		for ( let i = - 1.5; i <= 1.5; i ++ ) s.place( carved( s, 'upright', g.upright, 3 ), [ i * g.bay, mid, 0 ], [ jog( s, 0.0015 ), 1, 0 ], [ 1, 0, 0 ], { older: jog( s, 0.1 ) } );
		for ( const e of [ - 1, 1 ] ) {

			s.place( carved( s, 'rail', g.rail, 2 ), [ 0, mid + e * ( 2 * g.cell + 0.018 ), 0.001 ], X, Y );
			nailed( s, 'rivet', nails.middle, [ - 1.5, - 0.5, 0.5, 1.5 ].map( ( i ): Point => [ i * g.bay, mid + e * ( 2 * g.cell + 0.018 ) ] ), [ 0, 0, 0.0135 ] );

		}
		const band = ( k: number, x: number, y: number ) => s.place( carved( s, `collar ${ k }`, g.band[ k ], 4 ), [ x + jog( s, 0.0008 ), y + jog( s, 0.003 ), jog( s, 0.0006 ) ], k === 1 ? Y : X, k === 1 ? [ - 1, jog( s, 0.03 ), 0 ] : [ jog( s, 0.04 ), 1, 0 ], { older: jog( s, 0.15 ) } );
		for ( let i = - 1; i <= 1; i ++ ) for ( let j = 0; j < 4; j ++ ) {

			const x = i * g.bay, y = foot + ( j + 0.5 ) * g.cell;
			for ( const e of [ - 1, 1 ] ) {

				const n = Math.floor( s.rng() * g.bend.length );
				// (no two came off the anvil quite alike)
				s.place( carved( s, `bend ${ n }`, g.bend[ n ], 2 ), [ x + jog( s, 0.0006 ), y + jog( s, 0.0012 ), jog( s, 0.0012 ) ], [ e, jog( s, 0.006 ), jog( s, 0.012 ) ], [ 0, s.rng() < 0.5 ? 1 : - 1, 0 ], { older: jog( s, 0.12 ) } );
				if ( j < 3 ) band( 1, x + e * g.x, y + g.cell / 2 );
				for ( const f of [ - 1, 1 ] ) if ( e > 0 && i < 1 ) band( 2, x + g.bay / 2, y + f * g.up );
				else if ( i === e ) band( 2, x + e * g.bay / 2, y + f * g.up );

			}
			band( 0, x, y + 0.028 );
			band( 0, x, y - 0.028 );

		}

	},
	portcullis: ( build, { port: { post, bar, apart, tip, strap, across, shoe }, nails }, seed ) => {

		const s = build.structure( { age: 0.6, damp: 0.12 }, seed ), foot = tip + 0.03, rows = [ foot + 0.22, foot + 0.22 + apart, foot + 0.22 + 2 * apart ], columns = [ - 1.5, - 0.5, 0.5, 1.5 ].map( ( k ) => k * apart );
		for ( const y of rows ) {

			// (halved into the uprights, its face a little behind theirs)
			s.place( timber( s, 'bar', post, 4, 1.16 ), [ 0.03, y, - bar / 2 - 0.022 ], X, Y, { older: jog( s, 0.08 ) } );
			s.place( carved( s, 'band', across, 2 ), [ 0.03, y, - 0.0195 ], X, Y );
			for ( const x of [ - 1, 0, 1 ] ) nailed( s, 'stud', nails.stud, [ [ x * apart, y ] ], [ 0, 0, - 0.0155 ] );

		}
		for ( const x of columns ) {

			s.place( timber( s, 'post', post, 4, 0.98 ), [ x, foot + 0.49, - bar / 2 ], Y, X, { older: jog( s, 0.08 ) } );
			s.place( carved( s, 'strap', strap, 3 ), [ x + jog( s, 0.002 ), foot + 0.55, 0.0025 ], [ jog( s, 0.003 ), 1, 0 ], [ 1, 0, 0 ] );
			s.place( carved( s, 'shoe', shoe, 3 ), [ x, foot, - bar / 2 ], X, Y, { older: jog( s, 0.15 ) } );
			nailed( s, 'bolt', nails.great, rows.map( ( y ): Point => [ x, y ] ), [ 0, 0, 0.0085 ], 0.2 );
			nailed( s, 'stud', nails.stud, [ [ x, rows[ 0 ] + apart / 2 ], [ x, rows[ 1 ] + apart / 2 ], [ x, rows[ 2 ] + 0.14 ] ], [ 0, 0, 0.007 ] );
			nailed( s, 'nail', nails.middle, [ [ x - 0.04, foot + 0.105 ], [ x + 0.04, foot + 0.105 ], [ x - 0.036, foot + 0.02 ], [ x + 0.036, foot + 0.02 ] ], [ 0, 0, bar * 0.056 + 0.0045 ] );

		}

	},
	cresset: ( build, { cresset: c, nails, mortar: bed }, seed ) => {

		const s = build.structure( { age: 0.55, damp: 0.04 }, seed ), p = standing(), wide = 1.72, high = 1.25, y = 0.46, z = 0.36, black: Point[] = [];
		/** the soot of its fires: a plume over the basket, broader and thinner the higher it has gone, that runs on from stone to stone */
		const soot = ( x: number, h: number ) => {

			const up = h - 0.66, off = ( x + 0.05 * noise3( h / 0.3, 4.1, seed ) ) / ( 0.14 + 0.42 * Math.max( 0, up ) );
			return smoothstep( 0.16, 0.95, 1.25 * Math.exp( - off * off ) * smoothstep( - 0.34, 0.1, up ) + 0.24 * noise3( x / 0.11, h / 0.17, seed + 3 ) + 0.12 * noise3( x / 0.03, h / 0.04, seed + 5 ) );

		};
		const sooted = ( name: string, n: Block, [ a, h ]: Point, back: number ) => s.place( s.kind( name, [ a, h ], 1, ( mesh, own ) => {

			growBlock( mesh, n, own );
			touched( mesh, n.surface, ( q ) => {

				const k = 0.96 * soot( a + q.x, h + q.y ) * ( 1 - 0.2 * q.low );
				q.r += ( 0.021 - q.r ) * k;
				q.g += ( 0.0185 - q.g ) * k;
				q.b += ( 0.0165 - q.b ) * k;
				q.rough += ( 0.95 - q.rough ) * k;

			} );

		} ), [ a, h, - back - n.size[ 2 ] / 2 ], X, Y );
		sooted( 'bed', { ...bed, size: [ wide, high, bed.size[ 2 ] ] }, [ 0, high / 2 ], 0.007 );
		laidInCourses( s, p, 'stone', c.stone, { wide, high, joint: 0.009, loose: [ 0.002, 0.0015, 0.004 ], variants: 6 }, ( a, h ) => {

			const near = Math.abs( a ) < 0.62 && h > 0.4;
			if ( near ) black.push( [ a, h ] );
			return near;

		} );
		for ( const at of black ) sooted( 'smoked stone', c.stone, at, jog( s, 0.0015 ) );
		s.place( carved( s, 'wall plate', c.plate, 1 ), [ 0, y, 0.0045 ], X, Y );
		nailed( s, 'nail', nails.stud, [ [ 0, 0.075 ], [ 0, - 0.285 ], [ 0, - 0.13 ] ], [ 0, y, 0.01 ] );
		s.place( carved( s, 'arm', c.arm, 1 ), [ 0, y, 0 ], Z, Y );
		s.place( carved( s, 'brace', c.brace, 1 ), [ 0, y - 0.0005, 0.008 ], Z, Y );
		const at: Vec = [ 0, y + 0.075, z ], turn = 0.17;
		s.place( carved( s, 'foot', c.foot, 1 ), at, Y, Z );
		for ( let k = 0; k < c.ribs; k ++ ) { const a = turn + k / c.ribs * 2 * Math.PI; s.place( carved( s, 'rib', c.rib, 4 ), [ at[ 0 ], at[ 1 ] + 0.012, at[ 2 ] ], [ Math.cos( a ), jog( s, 0.01 ), Math.sin( a ) ], Y, { older: jog( s, 0.2 ) } ); }
		c.bands.forEach( ( b, i ) => {

			s.place( carved( s, `band ${ i }`, b.form, 1 ), [ at[ 0 ], at[ 1 ] + 0.012 + b.y, at[ 2 ] ], Y, Z );
			for ( let k = 0; k < c.ribs; k ++ ) { const a = turn + k / c.ribs * 2 * Math.PI, r = b.r - 0.0002; s.place( carved( s, 'small nail', nails.small, 5 ), [ at[ 0 ] + r * Math.cos( a ), at[ 1 ] + 0.012 + b.y, at[ 2 ] + r * Math.sin( a ) ], [ Math.cos( a ), 0, Math.sin( a ) ], [ jog( s, 1 ), 1, 0 ], { size: 0.85 } ); }

		} );
		for ( let k = - 2; k <= 2; k ++ ) s.place( carved( s, 'grate', c.grate, 3 ), [ at[ 0 ] + k * 0.034, at[ 1 ] + 0.04, at[ 2 ] ], Z, Y, { size: Math.sqrt( 1 - ( k * 0.034 / 0.105 ) ** 2 ) } );
		// billets burnt to coal: two crossed below, others leaning on them
		const log = ( long: number, q: Vec, along: Vec ) => s.place( timber( s, 'billet', c.wood, 5, long ), [ at[ 0 ] + q[ 0 ], at[ 1 ] + q[ 1 ], at[ 2 ] + q[ 2 ] ], along, [ jog( s, 0.6 ), 1, jog( s, 0.6 ) ], { older: jog( s, 0.3 ) } );
		log( 0.17, [ - 0.035, 0.075, 0 ], [ 0.15, 0.05, 1 ] );
		log( 0.17, [ 0.035, 0.077, 0 ], [ - 0.1, - 0.04, 1 ] );
		log( 0.2, [ 0, 0.128, - 0.03 ], [ 1, 0.1, 0.1 ] );
		log( 0.2, [ 0, 0.132, 0.04 ], [ 1, - 0.12, - 0.1 ] );
		log( 0.27, [ - 0.02, 0.215, 0.01 ], [ 0.42, 0.75, 0.35 ] );
		log( 0.24, [ 0.05, 0.205, - 0.02 ], [ - 0.5, 0.72, 0.3 ] );
		log( 0.2, [ 0.0, 0.2, 0.065 ], [ 0.8, 0.45, - 0.35 ] );

	},
	churchbell: ( build, { bell }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.05 }, seed ), lip = 0.12, top = lip + 0.777;
		s.place( carved( s, 'bell', bell.body, 1 ), [ 0, lip, 0 ], Y, [ 0.12, 0, 1 ] );
		s.place( carved( s, 'clapper', bell.clapper, 1 ), [ 0.004, lip - 0.005, 0 ], [ 0.012, 1, 0.02 ], Z );
		s.place( timber( s, 'headstock', bell.stock, 1 ), [ 0, top + 0.11, 0 ], X, Y );
		for ( const e of [ - 1, 1 ] ) {

			s.place( carved( s, 'stay', bell.stay, 2 ), [ e * 0.064, top, 0 ], X, Y );
			s.place( carved( s, 'band', bell.band, 2 ), [ e * 0.44, top + 0.11, 0 ], X, Y );
			s.place( carved( s, 'gudgeon', bell.pin, 1 ), [ e * 0.56, top + 0.07, 0 ], [ e, 0, 0 ], Y );
			s.place( carved( s, 'bearing', bell.bearing, 1 ), [ e * 0.62, top + 0.028, 0 ], X, Y );
			s.place( timber( s, 'post', bell.post, 2, top ), [ e * 0.635, top / 2 - 0.002, 0 ], Y, Z );

		}

	},
	weathervane: ( build, { cock }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.05 }, seed ), y = 0.67;
		s.place( carved( s, 'lead cap', cock.cap, 1 ), [ 0, 0, 0 ], Y, Z );
		s.place( carved( s, 'spindle', cock.rod, 1 ), [ 0, 0.02, 0 ], Y, Z );
		s.place( carved( s, 'ball', cock.orb, 1 ), [ 0, 0.26, 0 ], Y, Z );
		s.place( carved( s, 'cock', cock.body, 1 ), [ - 0.04, y, 0 ], X, Y );

	},
};
