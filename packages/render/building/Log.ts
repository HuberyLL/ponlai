// A log: a felled stem with its bark taken off, lying along x from its foot to its top.
//
// Everything on it follows the grain, which winds slowly round the stem and parts round each knot:
// the ridges the weather leaves standing between the softer wood, the cracks the drying opened, the
// strips of bark that would not come off. The columns of its mesh follow the grain too, and they are
// drawn together along each crack: one runs down its middle and one along either lip, so a crack a
// hair wide is as clean as one a finger goes into. Where the blade took the bark off it left flat
// places. It cut the ends from two sides, a notch to each, every blow a flat place with a step to the
// next, until the strip between them broke; over them run the year rings and the cracks of the side.
//
// Its shape can be had before it is written out (`shapeLog`): a rope is wound round the shape, and the
// log then grows with the marks the rope left in it.
//
// `u` runs round it and `v` along it, in the measure of the surface's tile; a cut end reads its paint
// by the place in the stem's section, so the rings stay round the pith however it leans.
import { fbm2, mulberry32, noise3, type Rng, smoothstep } from '../util/noise.ts';
import { type Axis, type Vec, along, axisAt, axisThrough, cross, gauss, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import { type GrownMesh, type SurfaceMesh, type Tone, gridNormals } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';

const ROUND = 2 * Math.PI;
/** how far along the log a knot is felt, in its own radii */
const NEAR = 9;

export interface Cut {
	/** how far it stands back at its sides, metres: half the radius for a log hewn off roughly, a few millimetres for one dressed flat */
	reach: number;
	/** how many blows went into it, and how broad the strip between its two notches is where it broke at last, a share of the radius */
	bites: number;
	broken: number;
	/** hollowed for a log that lies across it: that one's radius, and how deep it lies in, metres. It runs square to the log's upper side */
	saddle?: { radius: number; deep: number };
	/** hewn to a point: how long it is, metres, from how many sides, and how thick its tip was left, a share of the radius */
	point?: { long: number; sides: number; tip: number };
}

/** A place where something hard lay against the log and pressed it in: a rope, mostly. How broad the mark is, how deep, metres, and how dark the dirt in it, 0 to 1. */
export interface Mark { s: number; angle: number; wide: number; deep: number; dark: number }

export interface Log {
	/** the names of its surfaces: the wood, the cut end, and what is left of the bark */
	wood: string;
	end: string;
	bark: string;
	/** metres; its radius at the foot and at the top */
	length: number;
	radius: Span;
	/** how far it strays from straight, metres, and in how many bends */
	crooked: number;
	bends: number;
	/** the share of its bends that is left toward its upper and its lower side: a crooked pole is turned so that it lies flat, and a lath is drawn down on what it is tied to */
	lies?: number;
	/** how far its section is from round, a share of the radius */
	uneven: number;
	/** how far the grain winds round it, radians a metre */
	winds: number;
	/** the ridges of the grain: how far apart, and how high the weather has left them, metres */
	grain: { apart: number; high: number };
	/** knots on a metre, the radius of one, how far the wood swells over it, and how much of the branch was left standing, metres */
	knots: { per: number; radius: Span; swell: number; stub: number };
	/** the cracks of drying: how many great ones run side by side, how long, how wide and how deep, metres */
	cracks: { count: number; run: Span; wide: Span; deep: number };
	/** flat places the blade left: on a metre, their length, and how deep it went, metres */
	flats: { per: number; run: Span; deep: number };
	/** what is left of the bark: the share of it, how wide and how long a strip of it is, and how thick, metres */
	skin: { share: number; wide: number; long: number; thick: number };
	/** the cut at the foot and at the top */
	ends: readonly [ Cut, Cut ];
	/** how far along its colours it is where nothing else says so, when it was put up */
	age: number;
	/** the side of the wood's square tile, and of the cut end's, metres; how many ends its paint holds on a side */
	tile: number;
	section: number;
	painted: number;
	/** the mesh: metres between two vertices round it, and along it */
	fine: Span;
}

interface Knot { a: number; s: number; r: number; swell: number; stub: number; own: number }
/** `a` is the angle of its line in the grain's own measure, which is that of one of the mesh's columns */
interface Crack { a: number; column: number; s: number; half: number; wide: number; deep: number; own: number }
interface Flat { a: number; s: number; half: number; deep: number; lean: number }

/** How far the log's wood lies from its line at a place along it (metres from the foot) and an angle from its upper side. */
export type Skin = ( s: number, angle: number ) => number;
export interface Grown { axis: Axis; skin: Skin }
export interface Shaped extends Grown { grow: ( mesh: GrownMesh, marks?: readonly Mark[] ) => void }

export function growLog( mesh: GrownMesh, log: Log, seed: number ): Grown {

	const shaped = shapeLog( log, seed );
	shaped.grow( mesh );
	return shaped;

}

export function shapeLog( log: Log, seed: number ): Shaped {

	const rng = mulberry32( seed ), own = rng() * 200, { length, winds } = log, thick = Math.max( ...log.radius );
	const axis = lineOf( log, own ), sides = Math.max( 24, Math.round( ROUND * thick / log.fine[ 0 ] ) ), rows = Math.max( 24, Math.round( length / log.fine[ 1 ] ) );
	const knots = knotsOf( log, rng ), cracks = cracksOf( log, sides, rng ), flats = flatsOf( log, rng ), light = vary( rng, 0.1 ), number = rng();
	const radius = ( s: number ) => mix( log.radius[ 0 ], log.radius[ 1 ], s / length ) * ( 1 + 0.05 * fbm2( s * 2.2 + own, 3.3, 3 ) );

	/** The grain's own angle at an angle and a place: it parts round a knot as water round a stone. */
	const grainAt = ( a: number, s: number, near: readonly Knot[] ) => {

		let q = a - winds * s + 0.05 * fbm2( s * 2.6 + own, 71, 2 );
		for ( const k of near ) {

			const R = radius( k.s ), x = ( s - k.s ) / 1.5, y = turned( a - k.a ) * R, r2 = x * x + y * y, own2 = ( 1.15 * k.r ) ** 2;
			// (none of it is left where the knot is no longer asked, or at the log's other side)
			const fades = smoothstep( NEAR, 0.5 * NEAR, Math.abs( s - k.s ) / k.r ) * smoothstep( 1, 0.4, Math.abs( turned( a - k.a ) ) / Math.PI );
			q -= fades * y / R * Math.min( 0.92, own2 / ( r2 + 0.12 * own2 ) );

		}
		return q;

	};
	const round = ( q: number, s: number, per: number, long: number, o: number ) => noise3( Math.cos( q ) * per + own + o, Math.sin( q ) * per - o, s / long + own );

	/** How surely the bark is still on at a place, more than 0 where it is: strips along the grain, torn into fibres. */
	const { skin } = log, cover = ( q: number, s: number, wide: number, long: number, o: number ) => round( q, s, thick / wide, long, o );
	const barked = ( q: number, s: number ) => skin.share > 0 ? 1.7 * cover( q, s, skin.wide, skin.long, 110 ) + 0.34 * cover( q, s, 0.0045, 0.07, 130 ) + 0.1 * cover( q, s, 0.009, 0.02, 150 ) - 0.55 + 1.1 * skin.share : - 1;

	// (each side of a point is one plane the axe left, no two of them alike)
	const points = log.ends.map( ( { point }, e ) => point && { ...point, of: Array.from( { length: point.sides }, ( _, k ) => ( { a: ROUND * ( k + 0.35 * noise3( own + 7 * k, e, 1.3 ) ) / point.sides, long: point.long * ( 1 + 0.3 * noise3( own + 5 * k, e, 8.1 ) ) } ) ) } );

	/** What there is at an angle and a place, but for the cracks: how far the wood lies from the line, its age against the log's, its warmth, how dark a seam it lies in, and the grain's angle. */
	const at = ( a: number, s: number, knotsNear: readonly Knot[], flatsNear: readonly Flat[], out: number[] ) => {

		const R = radius( s ), q = grainAt( a, s, knotsNear );
		let r = R * ( 1 + log.uneven * ( 0.9 * round( a, s, 0.55, 0.9, 10 ) + 0.5 * round( a, s, 1.3, 0.5, 20 ) ) );
		// (slow swellings, where the stem was thicker between two old cords)
		r += 0.02 * R * round( q, s, R / 0.03, 0.5, 30 );
		let old = 0.16 * round( q, s, 1.1, 0.6, 40 ), warm = 0.5 * round( q, s, 0.9, 0.35, 50 ), deep = 0, knot = 0;
		for ( const k of knotsNear ) {

			const x = ( s - k.s ) / 1.25, y = turned( a - k.a ) * R, d = Math.hypot( x, y ) / k.r;
			r += k.swell * Math.exp( - ( ( d / 1.9 ) ** 2 ) );
			// (the branch was cut off, some close and some with a stub left, its own end rough, with a dark seam round it)
			if ( d < 1 ) {

				r += k.stub * ( 1 - smoothstep( 0.72, 0.98, d ) ) * ( 1 + 0.35 * ( x * Math.cos( k.own ) + y * Math.sin( k.own ) ) / k.r ) - 0.22 * k.swell * ( 1 - d ) + 0.0004 * Math.cos( d * k.r / 0.0011 ) + 0.0011 * noise3( x * 320, y * 320, k.own );
				knot = Math.max( knot, 1 - smoothstep( 0.86, 1, d ) );

			}
			const seam = Math.exp( - ( ( ( d - 1 ) / 0.13 ) ** 2 ) );
			r -= 0.0012 * seam;
			deep = Math.max( deep, 0.75 * seam );
			old += 0.1 * Math.exp( - ( ( d / 2.6 ) ** 2 ) );

		}
		let cut = 0;
		for ( const f of flatsNear ) {

			const t = ( s - f.s ) / f.half, d = R - f.deep * Math.max( 0, 1 - t * t ) + 0.35 * f.deep * f.lean * t, c = Math.cos( a - f.a );
			if ( c < 0.5 || Math.abs( t ) >= 1 ) continue;
			const level = d / c;
			if ( level < r ) {

				cut = Math.max( cut, Math.min( 1, ( r - level ) / 0.0012 ) );
				r = level;

			}

		}
		for ( const e of [ 0, 1 ] as const ) {

			const point = points[ e ], away = e ? length - s : s;
			if ( ! point || away > 1.4 * point.long ) continue;
			for ( const side of point.of ) { const c = Math.cos( a - side.a ), level = R * mix( point.tip, 1, away / side.long ) / c + 0.0012 * noise3( s * 26, 5 * a, own ); if ( c > 0.1 && level < r ) { cut = Math.max( cut, Math.min( 1, ( r - level ) / 0.0012 ) ); r = level; } }

		}
		// (the ridges of the grain: narrow crests and wide hollows, washed out in stretches; a blade's flat place cut them off)
		const { apart, high } = log.grain, per = R / apart / 1.7, w = round( q, s, 0.8, 0.4, 60 ), lines = round( q + 0.02 * w, s, per, 0.42, 70 ), finer = round( q, s, 2.6 * per, 0.17, 80 );
		const crest = 1 - Math.min( 1, Math.abs( lines ) * 2.6 ), washed = 0.45 + 0.55 * smoothstep( - 0.25, 0.3, round( a, s, 0.8, 0.5, 90 ) );
		r += high * washed * ( 1 - 0.7 * cut ) * ( 1.1 * crest ** 1.5 + 0.45 * finer - 0.4 );
		old += 0.1 * ( 0.5 - crest ) * washed - 0.1 * cut;
		// (beside what is left of the bark lies a film of its inner side, brown and thin)
		const film = smoothstep( - 0.42, 0.02, barked( q, s ) ) * ( 1 - 0.8 * cut );
		old += 0.24 * film * film;
		warm += 0.7 * film;
		out[ 0 ] = r;
		out[ 1 ] = old + 0.3 * knot;
		out[ 2 ] = warm + 0.55 * knot;
		out[ 3 ] = deep;
		out[ 4 ] = q;

	};

	// how far a row's columns stand from their even places, radians, and how deep each lies in a crack, 0 to 1 and metres
	const aside = new Float64Array( sides ), into = new Float64Array( sides ), sunk = new Float64Array( sides ), REACH = 12, step = ROUND / sides;
	const columnsAt = ( s: number, near: readonly Crack[] ) => {

		aside.fill( 0 );
		into.fill( 0 );
		sunk.fill( 0 );
		const R = radius( s );
		for ( const c of near ) {

			const t = Math.abs( s - c.s ) / c.half, on = 1 - smoothstep( 1, 1.3, t ), shift = on * ( 0.0055 * fbm2( s * 7 + c.own, c.own, 3 ) + 0.0009 * noise3( s * 85, c.own, 4.4 ) ) / R;
			// (it opens fast from its ends and is nowhere the same width for long)
			const open = t < 1 ? ( 1 - t * t ) ** 0.6 : 0, wide = c.wide * open * Math.max( 0.25, 0.85 + 0.75 * fbm2( s * 9 + c.own, 9.1, 3 ) ) / R, drawn = smoothstep( 0, 0.3, open );
			for ( let k = - REACH; k <= REACH; k ++ ) {

				const j = ( c.column + k + sides ) % sides, n = Math.abs( k ), even = k * step, along = k === 0 ? 0 : Math.sign( k ) * ( wide + ( n - 1 ) / ( REACH - 1 ) * ( REACH * step - wide ) );
				aside[ j ] += drawn * ( along - even ) + shift * ( 1 - smoothstep( 0.25, 1, n / REACH ) );
				if ( n === 0 ) {

					into[ j ] = Math.max( into[ j ], smoothstep( 0, 0.12, open ) );
					sunk[ j ] = Math.max( sunk[ j ], c.deep * open );

				} else if ( n < 4 ) {

					// (its lips are worn round and have taken the dirt)
					into[ j ] = Math.max( into[ j ], 0.34 * open / n );
					sunk[ j ] = Math.max( sunk[ j ], 0.0007 * open / ( n * n ) );

				}

			}

		}

	};

	// how far each end's cut stands back at a place in the section, metres
	const cuts = log.ends.map( ( cut, e ) => cutOf( cut, radius( e * length ), mulberry32( seed + 77 * ( e + 1 ) ) ) ), deepest = Math.max( ...log.ends.map( ( cut ) => cut.reach + ( cut.saddle?.deep ?? 0 ) ) );
	const m = sides + 1, it = [ 0, 0, 0, 0, 0 ], band = Math.min( 0.3 * length, Math.max( 0.05, 1.6 * deepest ) );
	/** a column's angle in the grain's own measure */
	const angleOf = ( j: number ) => j * step + aside[ j % sides ];
	// (what lies near a row, so that each vertex asks only a few)
	const around = ( s: number ) => ( {
		knots: knots.filter( ( k ) => Math.abs( k.s - s ) < NEAR * k.r ), cracks: cracks.filter( ( c ) => Math.abs( c.s - s ) < 1.3 * c.half ), flats: flats.filter( ( f ) => Math.abs( f.s - s ) < f.half + 0.01 ),
	} );
	const grow = ( mesh: GrownMesh, marks: readonly Mark[] = [] ) => {

		const points: Vec[] = new Array( ( rows + 1 ) * m ), data = new Float32Array( ( rows + 1 ) * m * 5 ), pressed = marksOf( marks );
		for ( let i = 0; i <= rows; i ++ ) {

			const s0 = i / rows * length, near = around( s0 );
			columnsAt( s0, near.cracks );
			for ( let j = 0; j <= sides; j ++ ) {

				// (the rows near an end are drawn together so that the last one runs along the cut)
				let s = s0;
				for ( const e of [ 0, 1 ] as const ) {

					const from = e ? length - s0 : s0;
					if ( from >= band ) continue;
					const a = angleOf( j ) + winds * e * length, R = radius( e * length ), back = Math.min( 0.9 * band, cuts[ e ]( R * Math.cos( a ), R * Math.sin( a ), SLOPE ) ), stands = back + ( band - back ) * from / band;
					s = e ? length - stands : stands;

				}
				const a = angleOf( j ) + winds * s, k = i * m + j;
				at( a, s, near.knots, near.flats, it );
				const o = axisAt( axis, s / length ), side = cross( o.t, o.n ), dent = pressed( s, a, it[ 0 ] ), r = Math.max( 0.55 * it[ 0 ], it[ 0 ] - sunk[ j % sides ] - dent[ 0 ] );
				points[ k ] = along( along( o.p, o.n, r * Math.cos( a ) ), side, r * Math.sin( a ) );
				for ( let c = 1; c < 5; c ++ ) data[ k * 5 + c ] = it[ c ];
				data[ k * 5 + 3 ] = Math.max( it[ 3 ], into[ j % sides ], 0.5 * dent[ 1 ] );

			}

		}
		const normals = gridNormals( points, rows, sides, true ), wood = mesh.surface( log.wood ), first = wood.count, turns = Math.max( 1, Math.round( ROUND * thick / log.tile ) );
		for ( let k = 0; k < points.length; k ++ ) {

			const old = data[ k * 5 + 1 ], deep = data[ k * 5 + 3 ];
			wood.vertex( points[ k ], normals[ k ], data[ k * 5 + 4 ] / ROUND * turns, points[ k ][ 0 ] / log.tile, [ clamp( mix( log.age + old, 1, deep ) ), light, data[ k * 5 + 2 ] * ( 1 - deep ), number ], points[ k ][ 0 ], 0, number );

		}
		wood.grid( first, rows, sides );
		addSkin( mesh.surface( log.bark ), log, { points, normals, rows, sides }, barked, number );
		for ( const e of [ 0, 1 ] as const ) addEnd( mesh.surface( log.end ), log, { points, rows, sides, axis, rng: mulberry32( seed + 991 * ( e + 1 ) ) }, e, cuts[ e ], cracks.filter( ( c ) => Math.abs( c.s - e * length ) < c.half ), number );

	};

	return { axis, grow, skin: ( s, angle ) => {

		const near = around( s );
		at( angle, s, near.knots, near.flats, it );
		return it[ 0 ];

	} };

}

const clamp = ( x: number ) => Math.max( 0, Math.min( 1, x ) );
/** An angle as the nearest way round, -pi to pi. */
const turned = ( a: number ) => a - ROUND * Math.round( a / ROUND );

/** Its line: it strays on its way, but both its ends lie where they are wanted. */
function lineOf( log: Log, own: number ): Axis {

	const n = Math.max( 12, Math.round( log.length * 24 ) ), stray = ( u: number, o: number ) => log.crooked * 2.4 * fbm2( u * log.bends + own, o, 2 );
	const ends = [ 11, 37 ].map( ( o ) => [ stray( 0, o ), stray( 1, o ) ] );
	return axisThrough( Array.from( { length: n + 1 }, ( _, i ): Vec => {

		const u = i / n, [ y, z ] = [ 11, 37 ].map( ( o, k ) => stray( u, o ) - mix( ends[ k ][ 0 ], ends[ k ][ 1 ], u ) );
		return [ u * log.length, y * ( log.lies ?? 1 ), z ];

	} ), [ 0, 1, 0 ] );

}

function knotsOf( log: Log, rng: Rng ): Knot[] {

	// (branches stand round a stem a golden cut apart, seldom two together)
	const count = Math.round( log.length * log.knots.per * vary( rng, 0.3 ) ), start = rng() * ROUND;
	return Array.from( { length: count }, ( _, i ) => {

		const r = mix( log.knots.radius[ 0 ], log.knots.radius[ 1 ], rng() ** 1.7 );
		return { a: start + i * 2.399963 + 0.5 * gauss( rng ), s: log.length * ( i + 0.15 + 0.7 * rng() ) / count, r, swell: log.knots.swell * vary( rng, 0.4 ) * r / log.knots.radius[ 1 ], stub: log.knots.stub * Math.max( 0, rng() * 2 - 0.9 ), own: rng() * 100 };

	} );

}

function cracksOf( log: Log, sides: number, rng: Rng ): Crack[] {

	const { count, run, wide, deep } = log.cracks, out: Crack[] = [], step = ROUND / sides;
	for ( let i = 0; i < count; i ++ ) {

		// (one after another along the same grain, each a little aside of the last; no two so near that they want the same columns)
		let a = ( i + 0.6 * rng() ) / count * ROUND, s = - 0.4 * run[ 1 ] * rng();
		while ( s < log.length ) {

			const half = 0.5 * mix( run[ 0 ], run[ 1 ], rng() ** 1.5 ), w = 0.5 * mix( wide[ 0 ], wide[ 1 ], rng() ** 2.2 ), column = ( Math.round( a / step ) % sides + sides ) % sides, at = s + half;
			const near = out.some( ( c ) => Math.abs( c.s - at ) < 1.3 * ( c.half + half ) && Math.abs( turned( ( c.column - column ) * step ) ) < 18 * step );
			if ( ! near ) out.push( { a: column * step, column, s: at, half, wide: w, deep: deep * Math.min( 1, w / ( 0.3 * wide[ 1 ] ) ) * vary( rng, 0.3 ), own: rng() * 100 } );
			s += 2 * half * ( 0.75 + 0.6 * rng() );
			a += gauss( rng ) * 0.14;

		}

	}
	return out;

}

function flatsOf( log: Log, rng: Rng ): Flat[] {

	return Array.from( { length: Math.round( log.length * log.flats.per ) }, () => ( { a: rng() * ROUND, s: rng() * log.length, half: 0.5 * mix( log.flats.run[ 0 ], log.flats.run[ 1 ], rng() ), deep: log.flats.deep * vary( rng, 0.5 ), lean: gauss( rng ) } ) );

}

/** How deep the marks go at a place, and how dark they are there; `r`: how far the wood lies from its line. */
function marksOf( marks: readonly Mark[] ): ( s: number, angle: number, r: number ) => readonly [ number, number ] {

	const NONE = [ 0, 0 ] as const, widest = marks.reduce( ( w, k ) => Math.max( w, k.wide ), 0 ), cells = new Map<number, Mark[]>();
	for ( const k of marks ) {

		const c = Math.floor( k.s / widest ), list = cells.get( c );
		if ( list ) list.push( k );
		else cells.set( c, [ k ] );

	}
	return ( s, angle, r ) => {

		const c = Math.floor( s / widest );
		let deep = 0, dark = 0;
		if ( marks.length ) for ( let n = c - 1; n <= c + 1; n ++ ) for ( const k of cells.get( n ) ?? [] ) {

			const d = ( ( s - k.s ) ** 2 + ( r * turned( angle - k.angle ) ) ** 2 ) / k.wide ** 2;
			if ( d >= 1 ) continue;
			deep = Math.max( deep, k.deep * ( 1 - d ) );
			dark = Math.max( dark, k.dark * ( 1 - d ) );

		}
		return dark > 0 ? [ deep, dark ] : NONE;

	};

}

interface CutAt {
	( y: number, z: number, slope: number[] ): number;
	/** the splinters that stand on the break: where, how long, how thick, metres, and how they lean */
	splinters: Array<{ y: number; z: number; long: number; thick: number; lean: readonly [ number, number ]; own: number }>;
}
const SLOPE = [ 0, 0 ];

/** How far a cut end stands back from the log's very end at a place in its section; how steeply it falls away there is written to `slope`, and as its third number 1 where the wood broke. */
function cutOf( cut: Cut, radius: number, rng: Rng ): CutAt {

	const { reach, broken, saddle } = cut, way = rng() * ROUND, c = Math.cos( way ), s = Math.sin( way ), ridge = radius * 0.5 * ( rng() - 0.5 ), o = rng() * 100, steep = 1.15 * reach / radius, stands = 0.3 * Math.min( reach, 0.02 );
	// every blow is a plane of its own round the place it struck; they went in from both sides toward the ridge
	const bites = Array.from( { length: cut.bites }, ( _, i ) => {

		const a = i * 2.399963 + 0.4 * gauss( rng ), d = radius * Math.sqrt( ( i + 0.5 ) / cut.bites ), p = d * Math.cos( a ), q = d * Math.sin( a ), side = p > ridge ? 1 : - 1;
		return { p, q, at: stands + steep * Math.abs( p - ridge ) + 0.09 * reach * gauss( rng ), dp: side * steep * mix( 0.35, 1.3, rng() ), dq: 0.35 * steep * gauss( rng ), own: rng() * 100 };

	} );
	const splinters = Array.from( { length: Math.round( broken * radius * radius * 34000 * ( saddle ? 0 : 1 ) ) }, () => {

		const q = ( 1.7 * rng() - 0.85 ) * radius, p = ridge + 0.12 * radius * noise3( q * 28, 3.3, o ) + 0.55 * broken * radius * gauss( rng ) * 0.6, long = Math.min( reach, 0.02 ) * ( 0.25 + 1.1 * rng() ** 2.5 );
		return { y: p * c - q * s, z: p * s + q * c, long, thick: 0.0007 + 0.0016 * rng() ** 2, lean: [ 0.35 * gauss( rng ), 0.35 * gauss( rng ) ] as const, own: rng() };

	} );
	const at = ( y: number, z: number, slope: number[] ) => {

		const p = y * c + z * s, q = z * c - y * s, wp = p + 0.0035 * noise3( y * 90, z * 90, o ), wq = q + 0.0035 * noise3( y * 90, z * 90, o + 9 );
		let near = Infinity, b = bites[ 0 ];
		for ( const k of bites ) {

			// (a blade is broader than its blow goes deep; no blow crosses the ridge)
			const d = ( 1.35 * ( wp - k.p ) ) ** 2 + ( wq - k.q ) ** 2 + ( ( p > ridge ) === ( k.p > ridge ) ? 0 : radius * radius );
			if ( d < near ) {

				near = d;
				b = k;

			}

		}
		// (the nicks in its edge drew fine lines the way it went)
		const nick = 0.00012 * noise3( q * 1100, p * 40, b.own );
		let back = b.at + b.dp * ( p - b.p ) + b.dq * ( q - b.q ) + nick, sp = b.dp, sq = b.dq;
		slope[ 2 ] = 0;
		// what broke stands up in splinters, each a few fibres broad and as long as it tore
		const torn = Math.abs( p - ridge - 0.12 * radius * noise3( q * 28, 3.3, o ) ) / ( broken * radius * ( 0.75 + 0.5 * noise3( q * 45, 8.1, o ) ) );
		if ( torn < 1 ) {

			const at = 0.0024, i = Math.floor( p / at + 0.6 * noise3( q * 200, p * 90, o ) ), k = Math.floor( q / ( 1.7 * at ) + 0.6 * noise3( p * 200, q * 90, o + 4 ) ), h = Math.abs( noise3( i * 7.31, k * 5.17, o ) ) * 1.6;
			back = mix( back, stands * ( 1.5 - 0.9 * Math.min( 1, h ) ) + 0.0006 * noise3( p * 700, q * 700, o ), smoothstep( 1, 0.72, torn ) );
			slope[ 2 ] = 1;

		}
		if ( saddle && Math.abs( y ) < saddle.radius ) {

			const hollow = saddle.deep - saddle.radius + Math.sqrt( saddle.radius ** 2 - y * y ) + 0.0012 * noise3( y * 120, z * 60, o );
			if ( hollow > back ) {

				slope[ 0 ] = - y / Math.sqrt( saddle.radius ** 2 - y * y + 1e-9 );
				slope[ 1 ] = slope[ 2 ] = 0;
				return Math.max( 0, hollow );

			}

		}
		slope[ 0 ] = sp * c - sq * s;
		slope[ 1 ] = sp * s + sq * c;
		return Math.max( 0, back );

	};
	return Object.assign( at, { splinters } );

}

interface Laid { points: Vec[]; normals: Vec[]; rows: number; sides: number }

/** What is left of the bark: strips of it along the grain, torn into fibres at their ends and lifting at their edges. */
function addSkin( out: SurfaceMesh, log: Log, { points, normals, rows, sides }: Laid, barked: ( q: number, s: number ) => number, number: number ): void {

	const { share, thick } = log.skin;
	if ( share <= 0 ) return;
	const m = sides + 1, first = out.count, shown = new Uint8Array( points.length ), skin: Vec[] = new Array( points.length ), ons = new Float32Array( points.length );
	for ( let i = 0; i <= rows; i ++ ) for ( let j = 0; j <= sides; j ++ ) {

		// (its edge is where its height passes through nothing: so it runs between the vertices and has no steps)
		const k = i * m + j, q = ( j % sides ) / sides * ROUND, [ s ] = points[ k ], on = barked( q, s );
		ons[ k ] = on;
		shown[ k ] = on > - 0.12 ? 1 : 0;
		const lifts = Math.max( 0, noise3( q * 5, s * 14, 7.7 ) ) * Math.exp( - Math.max( 0, on ) * 9 ), full = 0.55 + 0.45 * smoothstep( 0, 0.5, on ) + 0.25 * noise3( q * 40, s * 25, 3.1 ) + 1.3 * lifts;
		skin[ k ] = along( points[ k ], normals[ k ], thick * ( on > 0 ? Math.min( full, 9 * on ) : Math.max( - 0.9, 9 * on ) ) );

	}
	const up = gridNormals( skin, rows, sides, true ), turns = Math.max( 1, Math.round( ROUND * Math.max( ...log.radius ) / log.tile ) );
	for ( let k = 0; k < skin.length; k ++ ) out.vertex( skin[ k ], up[ k ], ( k % m ) / sides * turns, skin[ k ][ 0 ] / log.tile, [ clamp( 0.36 + 0.3 * fbm2( skin[ k ][ 0 ] * 6, ( k % m ) / sides * 9, 2 ) - 0.14 * Math.exp( - Math.max( 0, ons[ k ] ) * 8 ) ), 1, 0.5 * Math.exp( - Math.max( 0, ons[ k ] ) * 8 ), number ], skin[ k ][ 0 ], 0, number );
	out.grid( first, rows, sides, shown );

}

/** A cut end: rings from the log's last row to the pith, standing back as the blows went, with the cracks that run in from the side. */
function addEnd( out: SurfaceMesh, log: Log, { points, rows, sides, axis, rng }: { points: Vec[]; rows: number; sides: number; axis: Axis; rng: Rng }, e: 0 | 1, cut: CutAt, cracks: readonly Crack[], number: number ): void {

	const m = sides + 1, o = axisAt( axis, e ), side = cross( o.t, o.n ), way = e ? - 1 : 1, R = log.radius[ e ], rings = Math.max( 12, Math.round( R / ( 0.65 * log.fine[ 0 ] ) ) ), row = e ? rows * m : 0, own = rng() * 100, slope = [ 0, 0, 0 ], broke: boolean[] = [], REACH = 9;
	// the side's cracks go on toward the pith along their own columns, and a few more begin here
	const splits = [ ...cracks.map( ( c ) => ( { column: c.column, deep: 0.8 * c.deep, to: 0.1 + 0.5 * rng(), own: c.own } ) ), ...Array.from( { length: 4 }, () => ( { column: Math.floor( rng() * sides ), deep: 0.004, to: 0.35 + 0.4 * rng(), own: rng() * 100 } ) ) ];
	const laid: Vec[] = [], ways: Vec[] = [], tones: Tone[] = [], uv: number[] = [], one = Math.floor( rng() * log.painted ), other = Math.floor( rng() * log.painted ), round = rng() * ROUND, turn = [ Math.cos( round ), Math.sin( round ) ];
	const rim = Array.from( { length: m }, ( _, j ) => {

		const p = points[ row + j ], d: Vec = [ p[ 0 ] - o.p[ 0 ], p[ 1 ] - o.p[ 1 ], p[ 2 ] - o.p[ 2 ] ], y = d[ 0 ] * o.n[ 0 ] + d[ 1 ] * o.n[ 1 ] + d[ 2 ] * o.n[ 2 ], z = d[ 0 ] * side[ 0 ] + d[ 1 ] * side[ 1 ] + d[ 2 ] * side[ 2 ];
		return { r: Math.hypot( y, z ), a: Math.atan2( z, y ), back: d[ 0 ] * o.t[ 0 ] + d[ 1 ] * o.t[ 1 ] + d[ 2 ] * o.t[ 2 ] };

	} );
	for ( let i = 0; i <= rings; i ++ ) for ( let j = 0; j <= sides; j ++ ) {

		const f = 1 - i / rings, { r, a: a0, back: edge } = rim[ j ];
		let a = a0, sunk = 0, deep = 0;
		for ( const c of splits ) {

			let k = j % sides - c.column;
			k -= sides * Math.round( k / sides );
			if ( Math.abs( k ) > REACH ) continue;
			// (it wavers on its way in, and the columns beside it with it)
			a += 0.09 * ( noise3( f * 6, c.own, 2.2 ) - noise3( 6, c.own, 2.2 ) ) * ( 1 - Math.abs( k ) / REACH );
			if ( k === 0 && f > c.to ) {

				const open = smoothstep( c.to, c.to + 0.35, f );
				sunk = Math.max( sunk, c.deep * open );
				deep = Math.max( deep, smoothstep( 0, 0.25, open ) );

			}

		}
		// (the rim itself stays where the side ends)
		const y = r * f * Math.cos( a ), z = r * f * Math.sin( a ), stands = cut( y, z, slope ) + sunk, back = i === 0 ? edge : mix( way * stands, edge, 0.6 * smoothstep( 0.985, 1, f ) );
		laid.push( along( along( along( o.p, o.n, y ), side, z ), o.t, back ) );
		broke.push( slope[ 2 ] === 1 );
		const n = Math.hypot( 1, slope[ 0 ], slope[ 1 ] );
		ways.push( along( along( [ - way * o.t[ 0 ] / n, - way * o.t[ 1 ] / n, - way * o.t[ 2 ] / n ], o.n, slope[ 0 ] / n ), side, slope[ 1 ] / n ) );
		uv.push( ( one + 0.5 + ( y * turn[ 0 ] - z * turn[ 1 ] ) / log.section ) / log.painted, ( other + 0.5 + ( y * turn[ 1 ] + z * turn[ 0 ] ) / log.section ) / log.painted );
		tones.push( [ clamp( mix( log.age + 0.02 + 0.2 * fbm2( y * 26 + own, z * 26, 3 ), 1, deep ) ), 1, 0.2, number ] );

	}
	// (a blow leaves a plane, whose way is known; broken wood has steps and holes, and is lit as they stand)
	const first = out.count, steps = gridNormals( laid, rings, sides, true );
	for ( let k = 0; k < laid.length; k ++ ) if ( broke[ k ] ) ways[ k ] = along( [ 0, 0, 0 ], steps[ k ], - way );
	for ( let k = 0; k < laid.length; k ++ ) out.vertex( laid[ k ], ways[ k ], uv[ 2 * k ], uv[ 2 * k + 1 ], tones[ k ], laid[ k ][ 0 ], 0, number );
	if ( e ) out.grid( first, rings, sides );
	else for ( let i = 0; i < rings; i ++ ) for ( let j = 0; j < sides; j ++ ) {

		const p = first + i * m + j;
		out.index.push( p, p + m + 1, p + 1, p, p + m, p + m + 1 );

	}
	// the splinters: a few fibres each, torn to a point
	for ( const q of cut.splinters ) {

		if ( Math.hypot( q.y, q.z ) > 0.9 * R ) continue;
		const foot = along( along( along( o.p, o.n, q.y ), side, q.z ), o.t, way * ( cut( q.y, q.z, slope ) + 0.0015 ) ), up = unit( along( along( [ - way * o.t[ 0 ], - way * o.t[ 1 ], - way * o.t[ 2 ] ], o.n, q.lean[ 0 ] ), side, q.lean[ 1 ] ) );
		const flat = squareTo( along( o.n, side, Math.tan( 1.4 * ( q.own - 0.5 ) ) ), up ), broad = cross( up, flat ), base = out.count, tone: Tone = [ clamp( log.age - 0.16 + 0.3 * ( q.own - 0.5 ) ), 1.05, 0.35, number ];
		for ( let k = 0; k <= 3; k ++ ) for ( let j = 0; j < 4; j ++ ) {

			const u = k / 3, w = q.thick * ( 1 - u ) ** 0.7 + 0.00012, a = ( j + 0.5 ) * Math.PI / 2, ca = Math.cos( a ), sa = Math.sin( a );
			out.vertex( along( along( along( foot, up, q.long * u ), broad, 1.5 * w * ca ), flat, 0.7 * w * sa ), unit( along( [ broad[ 0 ] * ca, broad[ 1 ] * ca, broad[ 2 ] * ca ], flat, sa ) ), ( one + 0.3 + 0.4 * q.own + 0.01 * j ) / log.painted, ( other + 0.3 + 0.1 * u ) / log.painted, tone, foot[ 0 ], 0, number );

		}
		for ( let k = 0; k < 3; k ++ ) for ( let j = 0; j < 4; j ++ ) {

			const a = base + k * 4 + j, b = base + k * 4 + ( j + 1 ) % 4;
			out.index.push( a, b + 4, b, a, a + 4, b + 4 );

		}

	}

}
