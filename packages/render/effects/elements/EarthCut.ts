// How a shape is broken into stones that fit together: once for each shape, on the processor. The lines of the shape are
// taken as they lie at one second, places are strewn over them, large ones first and ever smaller ones between, and what lies
// nearest each is its stone: the cells of a power diagram (Aurenhammer, Power Diagrams: Properties, Algorithms and
// Applications, 1987), each cut out of a rough lump by the planes between it and its neighbours. Two neighbours are cut by
// one plane, so that they close without a gap, and whatever is drawn on them by the place in the whole goes on from one to
// the next (earthhewn.wgsl).
import type { Vec } from '../../light/Directions.ts';
import { lots, type Shape } from '../Shape.ts';

/** How it is broken. */
export interface Broken {
	/** half how wide the widest and the narrowest stones are, metres, and how many times longer than wide they are along the lines */
	wide: number;
	least: number;
	drawn: number;
	/** how many of the large ones there are: 0 a few among many small ones, 1 as many as find room; and how many times as wide as the shape is thick there they may be */
	coarse: number;
	over: number;
	/** how much smaller and looser they are toward the foot of the lines, 0 to 1: a body whose head is largest, and that crumbles behind it; less than 0: away from the middle of the shape, as a wing crumbles at its tip */
	tapers: number;
	/** how far each is lifted at its end toward the foot of the lines, over how wide it is, as scales are; less than 0: at the other end, as feathers are */
	scaled: number;
	/** how far that end lies over the next one, as tiles do, over how long a stone is */
	laps: number;
	/** how much of what lies under the outer stones is filled with others, 0 to 1 */
	filled: number;
	/** how far they reach under the lines, and stand out over them, metres; and how far their breaks lean from upright, 0 to 1 */
	deep: number;
	proud: number;
	slants: number;
	/** how thick a layer of pressed earth lies on the shape that they are set in, metres; 0: none, and what is under it is seen between them */
	packed: number;
	/** how thick each is at its back, over how far it is from there to where the shape faces the other way: it runs out into an edge there. 0: it does not. Only what faces as the first line does is a back */
	edged: number;
	/** what part of each line, from its foot, and what part of the shape's height, from below, has stones on it: 1 all */
	covers: number;
	up: number;
	/** what part of its stones is missing, 0 to 1: here and there a few that lie together, about the middle of the shape more than at its ends */
	bare: number;
	/** how far the beds of one part lie another way than those of the next: 0 it is one rock, 1 it was gathered from many */
	mixed: number;
	/** what part of them is of another colour than the rest, 0 to 1 */
	motley: number;
	/** how many parts it has that come loose by themselves */
	nests: number;
}

/** What a side of a stone is: its old outside; where it broke from a neighbour; where it ends by itself. */
export const SKIN = 0, BREAK = 1, END = 2;
/** Numbers to a stone, to a side and to a corner of a triangle (earthset.wgsl). */
export const STONE = 28, SIDE = 8, CORNER = 4;
/** How far a break may stand out before its plane, over how wide the stone is, and at the most, metres: the hulls that are drawn are so much larger (earthhewn.wgsl `STEPS_`). */
const RELIEF = 0.1, RELIEVED = 0.012;
/** The way across the beds of a rock that lies as it was laid down. */
const ACROSS: Vec = [ 0.1961, 0.9535, 0.2288 ];
/** The most sides of one. */
const SIDES = 22;

export interface Cut {
	count: number;
	/** `STONE` numbers each */
	stones: Float32Array;
	/** `SIDE` numbers each */
	sides: Float32Array;
	/** the triangles of all hulls: where a corner is, from the middle of its stone, and which stone that is */
	corners: Float32Array;
}

interface Face { side: number; at: number[] }
interface Plane { n: Vec; d: number; kind: number; other: number; sign: number; far: number }

const dot = ( a: readonly number[], b: readonly number[] ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const cross = ( a: readonly number[], b: readonly number[] ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const unit = ( a: readonly number[] ): Vec => { const far = Math.hypot( ...a ) || 1; return [ a[ 0 ] / far, a[ 1 ] / far, a[ 2 ] / far ]; };

/** The box that all of it is cut from. */
const box = ( half: number ): Face[] => [ 0, 1, 2 ].flatMap( ( axis ) => [ - 1, 1 ].map( ( side ) => {

	const u = ( axis + 1 ) % 3, v = ( axis + 2 ) % 3;
	return { side: - 1, at: [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ].flatMap( ( [ a, b ] ) => { const p = [ 0, 0, 0 ]; p[ axis ] = side * half; p[ u ] = a * half; p[ v ] = b * half; return p; } ) };

} ) );

/** What is left of a body on the near side of a plane; the same one where that does not meet it, null where nothing is. */
function clipped( faces: Face[], [ x, y, z ]: Vec, d: number, side: number ): Face[] | null {

	const left: Face[] = [], rim: number[] = [];
	let met = false;
	for ( const face of faces ) {

		const { at } = face, n = at.length / 3, off: number[] = [];
		let out = 0;
		for ( let k = 0; k < n; k ++ ) { const s = at[ k * 3 ] * x + at[ k * 3 + 1 ] * y + at[ k * 3 + 2 ] * z - d; off.push( s ); if ( s > 0 ) out ++; }
		if ( out === 0 ) { left.push( face ); continue; }
		met = true;
		if ( out === n ) continue;
		const kept: number[] = [];
		for ( let k = 0; k < n; k ++ ) {

			const m = ( k + 1 ) % n, a = off[ k ], b = off[ m ];
			if ( a <= 0 ) kept.push( at[ k * 3 ], at[ k * 3 + 1 ], at[ k * 3 + 2 ] );
			if ( ( a <= 0 ) !== ( b <= 0 ) ) {

				const t = a / ( a - b ), p = [ 0, 1, 2 ].map( ( i ) => at[ k * 3 + i ] + ( at[ m * 3 + i ] - at[ k * 3 + i ] ) * t );
				kept.push( ...p );
				rim.push( ...p );

			}

		}
		if ( kept.length >= 9 ) left.push( { side: face.side, at: kept } );

	}
	if ( ! met ) return faces;
	if ( left.length === 0 || rim.length < 9 ) return left.length === 0 ? null : left;
	// the new side: all places where the plane met an edge, in order round their middle, each of them once
	const n = rim.length / 3, middle = [ 0, 1, 2 ].map( ( i ) => { let sum = 0; for ( let k = 0; k < n; k ++ ) sum += rim[ k * 3 + i ]; return sum / n; } ), u = unit( cross( Math.abs( y ) > 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ], [ x, y, z ] ) ), v = cross( [ x, y, z ], u );
	const round = Array.from( { length: n }, ( _, k ) => { const p = [ 0, 1, 2 ].map( ( i ) => rim[ k * 3 + i ] ), q = p.map( ( c, i ) => c - middle[ i ] ); return { p, a: Math.atan2( dot( q, v ), dot( q, u ) ) }; } ).sort( ( a, b ) => a.a - b.a );
	const once = round.filter( ( { p }, k ) => { const q = round[ ( k + 1 ) % n ].p; return Math.abs( p[ 0 ] - q[ 0 ] ) + Math.abs( p[ 1 ] - q[ 1 ] ) + Math.abs( p[ 2 ] - q[ 2 ] ) > 1e-7; } );
	if ( once.length >= 3 ) left.push( { side, at: once.flatMap( ( { p } ) => p ) } );
	return left;

}

/** The triangles of a body, each seen from outside the other way round than a clock goes. */
function triangles( faces: readonly Face[], planes: readonly { n: Vec }[] ): number[] {

	const out: number[] = [];
	for ( const { side, at } of faces ) for ( let k = 1; k + 1 < at.length / 3; k ++ ) {

		const [ a, b, c ] = [ 0, k, k + 1 ].map( ( i ) => at.slice( i * 3, i * 3 + 3 ) ), way = cross( b.map( ( v, i ) => v - a[ i ] ), c.map( ( v, i ) => v - a[ i ] ) );
		out.push( ...a, ...( dot( way, planes[ side ].n ) >= 0 ? [ ...b, ...c ] : [ ...c, ...b ] ) );

	}
	return out;

}

/** Ways every way round, by chance. */
const anyWay = ( lot: () => number ): Vec => { const y = 2 * lot() - 1, a = 2 * Math.PI * lot(), out = Math.sqrt( 1 - y * y ); return [ out * Math.cos( a ), y, out * Math.sin( a ) ]; };

/** One stone cut out by its planes, drawn a little larger than it is; null where nothing is left of it. Of the planes only those that have a side of it are kept. */
function hewn( planes: readonly Plane[], wide: number, fixed = 14 ): { planes: Plane[]; corners: number[] } | null {

	const more = Math.min( RELIEF * wide, RELIEVED );
	let faces: Face[] | null = box( 60 * wide );
	planes.forEach( ( { n, d }, k ) => {

		if ( faces && ( k < fixed || faces.some( ( { at } ) => { for ( let i = 0; i < at.length; i += 3 ) if ( at[ i ] * n[ 0 ] + at[ i + 1 ] * n[ 1 ] + at[ i + 2 ] * n[ 2 ] > d + more ) return true; return false; } ) ) ) faces = clipped( faces, n, d + more, k );

	} );
	if ( ! faces ) return null;
	const own = [ ...new Set( ( faces as Face[] ).map( ( { side } ) => side ) ) ];
	if ( own.includes( - 1 ) || own.length < 4 ) return null;
	if ( own.length > SIDES ) {

		// (too many: the smallest of its sides are left out, and there it reaches a little into its neighbour)
		const large = ( side: number ) => { const { at } = ( faces as Face[] ).find( ( f ) => f.side === side )!, sum = [ 0, 0, 0 ]; for ( let k = 1; k + 1 < at.length / 3; k ++ ) cross( [ 0, 1, 2 ].map( ( i ) => at[ k * 3 + i ] - at[ i ] ), [ 0, 1, 2 ].map( ( i ) => at[ k * 3 + 3 + i ] - at[ i ] ) ).forEach( ( v, i ) => { sum[ i ] += v; } ); return Math.hypot( ...sum ); };
		return hewn( own.map( ( k ) => ( { k, area: large( k ) } ) ).sort( ( a, b ) => b.area - a.area ).slice( 0, SIDES ).map( ( { k } ) => planes[ k ] ), wide );

	}
	const all = own.map( ( k ) => planes[ k ] );
	return { planes: all, corners: triangles( ( faces as Face[] ).map( ( { side, at } ) => ( { side: own.indexOf( side ), at } ) ), all ) };

}

const told = ( { n, d, kind, other, sign }: Plane, first: number ): number[] => [ ...n, d, kind, other < 0 ? - 1 : first + other, sign, 0 ];

/** Loose lumps, each about 1 wide each way from its middle: broken all round, or with an old side. All have as many corners, the last of them nowhere. */
export function lumps( count: number, corners: number ): { sides: Float32Array; first: number[]; many: number[]; corners: Float32Array } {

	const lot = lots( 11 ), sides: number[] = [], first: number[] = [], many: number[] = [], all = new Float32Array( count * corners * CORNER );
	for ( let i = 0; i < count; i ++ ) {

		const flat = 0.45 + 0.55 * lot(), long = 0.75 + 0.35 * lot();
		const planes = Array.from( { length: 11 }, ( _, k ): Plane => { const n = anyWay( lot ), reach = 1 / Math.hypot( n[ 0 ] / long, n[ 1 ] / flat, n[ 2 ] / 0.8 ); return { n, d: reach * ( 0.72 + 0.28 * lot() ), kind: k < 2 ? SKIN : END, other: - 1, sign: k % 2 ? 1 : - 1, far: 0 }; } );
		const one = hewn( planes, 1 );
		if ( ! one || one.corners.length / 3 > corners || Math.max( ...one.corners.map( Math.abs ) ) > 2 ) { i --; continue; }
		first.push( sides.length / SIDE );
		many.push( one.planes.length );
		one.planes.forEach( ( p ) => sides.push( ...told( p, 0 ) ) );
		for ( let c = 0; c < corners; c ++ ) all.set( c < one.corners.length / 3 ? [ ...one.corners.slice( c * 3, c * 3 + 3 ), i ] : [ 0, 0, 0, - 1 ], ( i * corners + c ) * CORNER );

	}
	return { sides: Float32Array.from( sides ), first, many, corners: all };

}

interface Seat { at: Vec; off: Vec; along: Vec; way: Vec; line: number; far: number; wide: number; under: number; ends: number; edge: number; leans: number; told: number; ends_: readonly [ number, number ]; lower: boolean; fits: boolean }

/** Breaks a shape. `large`: how much larger than told it stands; `second`: as it lies so long after it begins. */
export function broken( shape: Shape, { wide, least, drawn, coarse, over, tapers, scaled, laps, filled, deep, proud, slants, packed, edged, covers, up: high_, bare, mixed, motley, nests: many }: Broken, large: number, second: number, seed: number ): Cut {

	const { at, off, long, moments = 1, each = 1 } = shape, lines = at.length / 3 / long / moments, lot = lots( seed * 7 + 3 ), moment = Math.min( Math.max( Math.round( second / each ), 0 ), moments - 1 ) * lines * long;
	// How thick the shape is under a point of it: how far the nearest other one lies that faces the other way. ( asked of a few points of many, and kept )
	const every = Math.max( 1, Math.round( lines * long * covers / 1600 ) ), some: number[] = [], thick = new Map<number, number>();
	for ( let n = 0, k = 0; n < lines; n ++ ) for ( let q = 0; q <= ( long - 1 ) * covers; q ++, k ++ ) if ( k % every === 0 ) some.push( ( moment + n * long + q ) * 3 );
	const thickAt = ( o: number ): number => {

		if ( ! thick.has( o ) ) thick.set( o, large * some.reduce( ( least, p ) => off[ p ] * off[ o ] + off[ p + 1 ] * off[ o + 1 ] + off[ p + 2 ] * off[ o + 2 ] < - 0.3 ? Math.min( least, Math.hypot( at[ p ] - at[ o ], at[ p + 1 ] - at[ o + 1 ], at[ p + 2 ] - at[ o + 2 ] ) ) : least, Infinity ) );
		return thick.get( o )!;

	};
	const heights = some.map( ( p ) => at[ p + 1 ] ), ground = Math.min( ...heights ), top = ground + ( Math.max( ...heights ) - ground ) * high_;
	// How near a place is to where the shape crumbles, 0 to 1; and how wide a stone may be there.
	const middle = [ 0, 1, 2 ].map( ( c ) => some.reduce( ( sum, p ) => sum + at[ p + c ], 0 ) / some.length ), reached = ( p: number ) => Math.hypot( ...middle.map( ( v, c ) => at[ p + c ] - v ) ), farthest = Math.max( ...some.map( reached ) );
	const endsAt = ( p: number, along: number ) => Math.abs( tapers ) * ( tapers > 0 ? 1 - along : reached( p ) / farthest );
	// Which way the shape runs at a place where its lines leave it: along a limb, the way in which it does not bend. That is the way across which the ways out of it round about lie (the least of the axes of their spread), pointing up, or away from the middle where it lies flat.
	const runs = new Map<number, Vec>(), runsAt = ( o: number ): Vec => {

		if ( ! runs.has( o ) ) {

			const m = [ 0.04, 0, 0, 0, 0, 0, 0, 0, 0.04 ];
			let sum = 0;
			for ( const p of some ) {

				const w = Math.max( 1 - ( ( at[ p ] - at[ o ] ) ** 2 + ( at[ p + 1 ] - at[ o + 1 ] ) ** 2 + ( at[ p + 2 ] - at[ o + 2 ] ) ** 2 ) * ( large / ( 1.6 * wide ) ) ** 2, 0 );
				if ( w > 0 ) sum += w;
				for ( let k = 0; k < 9 && w > 0; k ++ ) m[ k ] += w * off[ p + Math.floor( k / 3 ) ] * off[ p + k % 3 ];

			}
			let v: Vec = [ 0.3, 0.9, 0.3 ];
			for ( let k = 0; k < 40; k ++ ) v = unit( [ 0, 1, 2 ].map( ( r ) => 1.1 * v[ r ] - ( m[ r * 3 ] * v[ 0 ] + m[ r * 3 + 1 ] * v[ 1 ] + m[ r * 3 + 2 ] * v[ 2 ] ) / Math.max( sum, 1 ) ) );
			const out = Math.abs( v[ 1 ] ) > 0.7 ? v[ 1 ] : v[ 0 ] * ( at[ o ] - middle[ 0 ] ) + v[ 2 ] * ( at[ o + 2 ] - middle[ 2 ] );
			runs.set( o, out < 0 ? v.map( ( c ) => - c ) as unknown as Vec : v );

		}
		return runs.get( o )!;

	};
	const seatAt = ( line: number, along: number, own: number ): Seat => {

		const k = Math.min( along * ( long - 1 ), long - 1.001 ), i = Math.floor( k ), t = k - i, a = ( moment + line * long + i ) * 3, b = a + 3, mixed = ( from: Float32Array, by: number ) => [ 0, 1, 2 ].map( ( c ) => ( from[ a + c ] + ( from[ b + c ] - from[ a + c ] ) * t ) * by );
		const way = unit( [ 0, 1, 2 ].map( ( c ) => at[ b + c ] - at[ a + c ] ) ), up = unit( mixed( off, 1 ) ), goes = covers < 1 ? runsAt( a ) : way, lean = dot( up, goes ), ends = endsAt( a, along );
		// (how far under it the edge is, how much nearer that comes a metre on, and how wide it is told to be: what is uneven on it goes by that, and must not break the edge)
		const step = 3 * Math.min( 3, i, long - 1 - i ), grain = large * Math.hypot( ...[ 0, 1, 2 ].map( ( c ) => at[ b + c ] - at[ a + c ] ) ), edge = edged > 0 ? Math.min( deep, thickAt( a ) ) : 0, leans = edge > 0 && step > 0 ? ( Math.min( deep, thickAt( a + step ) ) - Math.min( deep, thickAt( a - step ) ) ) / ( large * Math.hypot( ...[ 0, 1, 2 ].map( ( c ) => at[ a + step + c ] - at[ a - step + c ] ) ) ) : 0;
		return { at: mixed( at, large ) as unknown as Vec, off: up, along: unit( goes.map( ( v, c ) => v - up[ c ] * lean ) ), way, line, far: along, wide: own, under: 0, ends, edge, leans, told: edge > 0 ? Math.max( Math.min( own, 0.9 * edged * edge ), 0.004 ) : own, ends_: [ k * grain, ( long - 1 - k ) * grain ], lower: false, fits: ( edged === 0 || dot( up, [ off[ 0 ], off[ 1 ], off[ 2 ] ] ) > 0 ) && over * thickAt( a ) >= 2 * own && Math.max( 1.13 * wide * ( 1 - ends ) ** 1.6, 1.2 * least ) >= own && ( high_ >= 1 || at[ a + 1 ] <= top ) };

	};
	// how far two places lie apart where all is as much shorter along the lines as the stones are longer there
	const short = 1 - 1 / ( drawn * drawn ), apart = ( a: Seat, b: Seat ): { way: Vec; far: number } => {

		const to = [ 0, 1, 2 ].map( ( c ) => b.at[ c ] - a.at[ c ] ), p = dot( to, a.along ) * short / 2, q = dot( to, b.along ) * short / 2, way = to.map( ( v, c ) => v - a.along[ c ] * p - b.along[ c ] * q ) as unknown as Vec;
		return { way, far: Math.sqrt( Math.max( dot( to, way ), 0 ) ) };

	};
	// The seats, size after size: each size stops when so many tries in a row find no room, the large ones soon, so that a few of them lie among many that are small.
	const seats: Seat[] = [], SIZES = 9, UNDER = 0.36, tries = Math.round( 40 * filled ), grid = new Map<string, Seat[]>(), cell = 2 * wide * Math.max( drawn, 1 ), cellOf = ( p: Vec ) => p.map( ( v ) => Math.floor( v / cell ) );
	for ( let s = 0; s <= SIZES; s ++ ) {

		const size = wide * ( least / wide ) ** ( s / ( SIZES - 1 ) ), patience = Math.round( 5 + 60 * Math.max( ( s / ( SIZES - 1 ) ) ** 2.5, coarse ) );
		for ( let missed = 0; missed < ( s < SIZES ? patience : tries ) && seats.length < 2600; ) {

			const one = seatAt( Math.floor( lot() * lines ), lot() * covers, size * ( 0.88 + 0.24 * lot() ) );
			if ( s === SIZES ) {

				// (under the outer ones, toward the middle: as wide as there is room)
				const thick = thickAt( ( moment + one.line * long + Math.round( one.far * ( long - 1 ) ) ) * 3 );
				one.under = thick < Infinity ? UNDER * thick : 0;
				one.wide = Math.min( 0.6 * wide, 0.5 * one.under ) * ( 0.8 + 0.5 * lot() );
				one.fits = one.wide > least;
				one.at = one.at.map( ( v, c ) => v - one.off[ c ] * one.under ) as unknown as Vec;

			}
			const [ x, y, z ] = cellOf( one.at );
			let room = one.fits;
			for ( let i = - 1; i <= 1 && room; i ++ ) for ( let j = - 1; j <= 1 && room; j ++ ) for ( let k = - 1; k <= 1 && room; k ++ ) room = ! grid.get( `${ x + i } ${ y + j } ${ z + k }` )?.some( ( other ) => apart( one, other ).far < 0.92 * ( one.wide + other.wide ) );
			if ( ! room ) { missed ++; continue; }
			missed = 0;
			seats.push( one );
			const key = `${ x } ${ y } ${ z }`, own = grid.get( key );
			if ( own ) own.push( one ); else grid.set( key, [ one ] );

		}

	}
	// (the earth they are set in: pieces of one size, that close among themselves and lie under all of them)
	const stoned = seats.length;
	for ( let missed = 0; packed > 0 && missed < 300 && seats.length < 3600; ) {

		const one = seatAt( Math.floor( lot() * lines ), lot() * covers, 0.45 * wide );
		one.lower = true;
		one.fits = high_ >= 1 || one.at[ 1 ] <= top * large;
		for ( let k = stoned; k < seats.length && one.fits; k ++ ) one.fits = Math.hypot( ...one.at.map( ( v, c ) => v - seats[ k ].at[ c ] ) ) > one.wide || dot( one.off, seats[ k ].off ) < 0;
		if ( one.fits ) { seats.push( one ); missed = 0; } else missed ++;

	}
	// The planes between neighbours: each is told to both, from either side.
	const planes: Plane[][] = seats.map( ( { off: up, along, wide: own, under, edge, leans, ends_: [ foot, tip ], lower } ) => {

		const all: Plane[] = [], reach = ( n: Vec ) => own * Math.sqrt( 1 + ( drawn * drawn - 1 ) * dot( n, along ) ** 2 ), add = ( n: Vec, d: number, kind: number ) => all.push( { n, d, kind, other: - 1, sign: lot() < 0.5 ? 1 : - 1, far: - 1 } );
		if ( lower ) {

			add( up, packed, END );
			add( up.map( ( v ) => - v ) as unknown as Vec, deep, END );
			for ( let k = 0; k < 12; k ++ ) { const a = 0.5236 * k, across = cross( along, up ), n = along.map( ( v, c ) => v * Math.cos( a ) + across[ c ] * Math.sin( a ) ) as unknown as Vec; add( n, 1.25 * own, END ); }
			return all;

		}
		// (its old outside: one broad face that leans a little, so that no two stones lie in one plane, and two that slope away from it, no steeper than it is thick. Some stand out far, most hardly)
		const turn = 2 * Math.PI * lot(), side = cross( along, up ), stands = proud * ( 0.35 + 2.4 * lot() ** 4 ) + 0.06 * own * ( 1 + lot() ), reaches = Math.min( deep, 3 * own ), slopes = Math.min( ( reaches + stands ) / own, 1 );
		for ( let k = 0; k < 3; k ++ ) { const a = turn + k * 2.09 + 0.7 * lot(), lean = slopes * ( k === 0 ? 0.25 * lot() : 0.35 + 0.6 * lot() ), n = unit( up.map( ( v, c ) => v + ( ( edge > 0 ? 0 : lean * Math.cos( a ) ) + scaled ) * along[ c ] + lean * Math.sin( a ) * side[ c ] ) ); add( n, under > 0 ? 1.3 * reach( n ) : ( stands + ( k === 0 ? 0 : lean * own * ( 0.3 + 0.6 * lot() ) ) ) * dot( n, up ), under > 0 ? END : SKIN ); }
		add( unit( up.map( ( v, c ) => - v + ( 0.2 * ( lot() - 0.5 ) - scaled ) * along[ c ] + 0.2 * ( lot() - 0.5 ) * side[ c ] ) ), reaches * ( 0.8 + 0.4 * lot() ), END );
		// (one with an edge was split off: one side of it is old, the other fresh, and both are struck to the edge, a few flakes each. It is as long as the line is, and cut off aslant at the point)
		for ( let k = 0; k < 8 && edge > 0; k ++ ) { const struck = k > 1, h = 0.5 * edged * ( struck ? 1.4 + 0.5 * lot() : 1 ), n = unit( up.map( ( v, c ) => ( k % 2 ? 1 : - 1 ) * side[ c ] - h * v - h * leans * along[ c ] ) ); add( n, - edge * ( struck ? 0.88 + 0.08 * lot() : 1.05 ) * dot( n, up ), struck || k > 0 ? END : SKIN ); }
		if ( edge > 0 ) {

			const aslant = unit( along.map( ( v, c ) => 0.45 * v + 0.9 * up[ c ] ) );
			add( unit( along.map( ( v, c ) => - v + 0.3 * up[ c ] ) ), foot * 0.95, END );
			add( aslant, tip * dot( aslant, along ) - edge * dot( aslant, up ), END );

		}
		// (and where it has no neighbour it ends as a lump does)
		for ( let k = 0; k < 10; k ++ ) { const n = unit( [ 0, 1, 2 ].map( ( c ) => { const a = turn + ( k + 0.7 * lot() ) * 0.6283; return Math.cos( a ) * along[ c ] + Math.sin( a ) * side[ c ] + ( 0.35 + 2 * slants ) * ( lot() - 0.5 ) * up[ c ]; } ) ); add( n, reach( n ) * ( 1.6 + 0.4 * lot() ), END ); }
		return all;

	} );
	for ( let i = 0; i < seats.length; i ++ ) for ( let j = i + 1; j < seats.length; j ++ ) {

		const a = seats[ i ], b = seats[ j ], near = 2.4 * ( a.wide + b.wide ), to = [ 0, 1, 2 ].map( ( c ) => b.at[ c ] - a.at[ c ] );
		if ( a.lower !== b.lower ) continue;
		if ( Math.abs( to[ 0 ] ) + Math.abs( to[ 1 ] ) + Math.abs( to[ 2 ] ) > 1.8 * near * drawn ) continue;
		const { way, far } = apart( a, b );
		if ( far > near || far < 1e-6 ) continue;
		// (it leans a little by chance, about where it lies between the two: no break is as true as a drawing)
		const steep = Math.hypot( ...way ), share = ( far * far + a.wide * a.wide - b.wide * b.wide ) / ( 2 * far * far ), leant = 2 * slants * ( lot() - 0.5 ), n = unit( way.map( ( v, c ) => v / steep + 0.26 * ( lot() - 0.5 ) + leant * a.off[ c ] ) ), at_ = dot( to, n ) * Math.min( Math.max( share, 0.12 ), 0.88 );
		// (the end that is lifted goes on over the other's foot)
		const over_ = ( one: Seat, by: number ) => laps * drawn * one.wide * Math.max( - by * Math.sign( scaled ) * dot( n, one.along ), 0 );
		planes[ i ].push( { n, d: at_ + over_( a, 1 ), kind: BREAK, other: j, sign: 1, far } );
		planes[ j ].push( { n: n.map( ( v ) => - v ) as unknown as Vec, d: dot( to, n ) - at_ + over_( b, - 1 ), kind: BREAK, other: i, sign: - 1, far } );

	}
	const fixed = edged > 0 ? 24 : 14, bodies = planes.map( ( all, i ) => hewn( [ ...all.slice( 0, fixed ), ...all.slice( fixed ).sort( ( a, b ) => a.far - b.far ).slice( 0, 40 ) ], seats[ i ].told, fixed ) );
	for ( let gone = 0, n = 0; gone < bare * stoned && n < 4000; n ++ ) {

		const about = seats[ Math.floor( lot() * stoned ) ].at, wide_ = wide * ( 0.7 + 1.3 * lot() );
		if ( Math.hypot( ...about.map( ( v, c ) => v / large - middle[ c ] ) ) / farthest > 0.55 * Math.sqrt( lot() ) ) continue;
		seats.forEach( ( s, i ) => { if ( bodies[ i ] && Math.hypot( ...s.at.map( ( v, c ) => v - about[ c ] ) ) < wide_ ) { bodies[ i ] = null; gone ++; } } );

	}
	const there = seats.map( ( _, i ) => i ).filter( ( i ) => bodies[ i ] ), place = new Map( there.map( ( i, k ) => [ i, k ] ) );

	// Which come loose together: those round one of a few. How far each is from that one, and on which side of it along the lines.
	const nests: number[] = [], far_ = ( a: number, b: number ) => Math.hypot( ...seats[ a ].at.map( ( v, c ) => v - seats[ b ].at[ c ] ) ), alone = there.map( () => Infinity );
	// (each new one lies where it is farthest to all the others)
	for ( let n = 0; n < Math.min( many, there.length ); n ++ ) {

		const next = n === 0 ? 0 : alone.reduce( ( best, v, k ) => v > alone[ best ] ? k : best, 0 );
		nests.push( there[ next ] );
		there.forEach( ( i, k ) => { alone[ k ] = Math.min( alone[ k ], far_( i, there[ next ] ) ); } );

	}
	const wideOf = Math.max( ...alone, 1e-6 );
	// (and the beds of each such part lie their own way)
	const beds = nests.map( ( _, n ) => { const its = lots( seed * 13 + n ); return unit( anyWay( its ).map( ( v, c ) => ACROSS[ c ] + 1.6 * mixed * v ) ); } );
	// In which order they come, and go: along the way of a body that moves, from the middle outward where all lies flat, else from the foot up; the large ones before the small.
	const flat = Math.max( ...heights ) - ground < 1e-3, height = there.map( ( i ) => flat ? Math.hypot( ...seats[ i ].at ) : seats[ i ].at[ 1 ] ), low = Math.min( ...height ), high = Math.max( ...height, low + 1e-6 );
	const ranked = ( of: ( k: number ) => number ): number[] => { const by = there.map( ( _, k ) => ( { k, v: of( k ) } ) ).sort( ( a, b ) => a.v - b.v ), out: number[] = []; by.forEach( ( { k }, r ) => { out[ k ] = ( r + 0.5 ) / by.length; } ); return out; };
	const comes = ranked( ( k ) => { const s = seats[ there[ k ] ]; return ( moments > 1 ? 1 - s.far : ( height[ k ] - low ) / ( high - low ) ) + 0.35 * ( 1 - s.wide / wide ) + 0.3 * lot() - ( s.lower ? 0.6 : 0 ); } ), goes = ranked( ( k ) => ( height[ k ] - low ) / ( high - low ) + 0.9 * lot() );

	// (of which colour it is: 0 that of most of them, or one of three others; and how light, as what is behind the point)
	const tones = there.map( () => { const its = lot(), which = its < motley ? 1 + Math.floor( 3 * its / motley ) : 0; return which + 0.98 * lot(); } );
	const stones: number[] = [], sides: number[] = [], corners: number[] = [];
	there.forEach( ( i, k ) => {

		const { at: p, off: up, way: along, line, far, told: own } = seats[ i ], { planes: all, corners: own_ } = bodies[ i ]!;
		let nest = 0, nearest = Infinity;
		nests.forEach( ( j, n ) => { const d = far_( j, i ); if ( d < nearest ) [ nest, nearest ] = [ n, d ]; } );
		// (a line that moves is walked along from its end, so that no stone is drawn out where the shape is: how far that is, in its own room)
		let walked = far;
		if ( moments > 1 ) { walked = 0; for ( let q = long - 2; q >= 0; q -- ) { const a = ( moment + line * long + q ) * 3, step = Math.hypot( at[ a + 3 ] - at[ a ], at[ a + 4 ] - at[ a + 1 ], at[ a + 5 ] - at[ a + 2 ] ), from = far * ( long - 1 ) - q; if ( from >= 1 ) break; walked += step * ( from > 0 ? 1 - from : 1 ); } }
		stones.push( ...p, own, ...along, walked, ...up, comes[ k ], line, sides.length / SIDE, all.length, nest, seats[ i ].under > 0 || seats[ i ].lower ? 0 : 1 - ( nearest / wideOf ) ** 4, dot( seats[ nests[ nest ] ].at.map( ( v, c ) => p[ c ] - v ), along ) / wideOf, goes[ k ], 0, ...beds[ nest ], seats[ i ].under, seats[ i ].ends, seats[ i ].under > 0 || seats[ i ].lower ? - 1 - tones[ k ] : tones[ k ], 0, 0 );
		all.forEach( ( one ) => { const other = one.kind === BREAK ? place.get( one.other ) ?? - 1 : - 1; sides.push( ...told( { ...one, other }, 0 ) ); } );
		for ( let c = 0; c < own_.length; c += 3 ) corners.push( own_[ c ], own_[ c + 1 ], own_[ c + 2 ], k );

	} );
	return { count: there.length, stones: Float32Array.from( stones ), sides: Float32Array.from( sides ), corners: Float32Array.from( corners ) };

}
