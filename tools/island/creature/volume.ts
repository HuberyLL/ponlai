// Volumes laid over a creature's body, to say where on its skin something is: a marking, a bare place.
//
// Each says how far a point lies outside it ( negative inside ), nearly as a true distance. The body is
// the same on both sides, so every volume is given for the left side or the middle, and a point is asked
// for at | x |. Sizes are in the kind's own unit.
import { add, clamp, cross, dot, euler, mix, size, squareTo, sub, throughout, turned, type Turn, type Vec, unit } from '../../../packages/render/creature/Vec.ts';

/** One section across a loft: where its middle is and how far it reaches round it. */
export interface Section {
	at: Vec;
	/** to each side, up and down from the middle */
	wide: number;
	up: number;
	down: number;
	/** the outline's fullness above and below: 2 an ellipse, more a box with round corners, less a roof */
	full?: number;
	fullBelow?: number;
}

/** `in`: the frame its numbers are given in, the body's own if left out. */
interface Piece { name: string; in?: string }
/** Drawn through sections. `ends`: how far it rounds out beyond its first and its last one. */
export interface Loft extends Piece { kind: 'loft'; sections: Section[]; ends?: [ number, number ] }
/** An ellipsoid. `turn`: pitch, yaw, roll in degrees. */
export interface Ball extends Piece { kind: 'ball'; at: Vec; r: Vec; turn?: Vec }
/** A line of round sections. */
export interface Cord extends Piece { kind: 'cord'; points: Vec[]; r: number[] }
/** What is seen from a place inside the body within a line round it: an outline on the skin that no solid gives. A line that begins and ends in the body's middle goes on over the right side. */
export interface Patch extends Piece { kind: 'patch'; from: Vec; line: Vec[] }
/** A solid that something else has made: an unrolled body, laid out ( sleeve.ts ). */
export interface Made { kind: 'made'; name: string; solid: Solid }
export type Volume = Loft | Ball | Cord | Patch | Made;

/** A frame other than the body's that numbers are given in, as a head's. */
export interface Frame { at: Vec; turn: Turn }

/** Of frames given with their pitch in degrees, nose down positive. */
export const framesOf = ( given: Record<string, { at: Vec; pitch: number }> ): Record<string, Frame> => Object.fromEntries( Object.entries( given ).map( ( [ k, f ] ) => [ k, { at: f.at, turn: euler( f.pitch * Math.PI / 180 ) } ] ) );
export const inBody = ( frames: Readonly<Record<string, Frame>>, name: string | undefined, v: Vec ): Vec => name ? add( frames[ name ].at, turned( frames[ name ].turn, v ) ) : v;

/** A volume ready to be asked. All of it lies within `reach` of its `middle`. */
export interface Solid { middle: Vec; reach: number; at: ( x: number, y: number, z: number ) => number }

/** How far along the line through them each point lies. */
function runOf( points: readonly Vec[] ) {

	const run = [ 0 ];
	for ( let i = 1; i < points.length; i ++ ) run.push( run[ i - 1 ] + Math.max( 1e-6, size( sub( points[ i ], points[ i - 1 ] ) ) ) );
	return run;

}

function ball( p: Ball ): Solid {

	const [ rx, ry, rz ] = p.r, [ pitch, yaw, roll ] = ( p.turn ?? [ 0, 0, 0 ] ).map( ( a ) => a * Math.PI / 180 );
	const cx = Math.cos( pitch ), sx = Math.sin( pitch ), cy = Math.cos( yaw ), sy = Math.sin( yaw ), cz = Math.cos( roll ), sz = Math.sin( roll );
	// (its own axes: yaw after pitch after roll, as `euler`)
	const X: Vec = [ cy * cz + sy * sx * sz, cx * sz, - sy * cz + cy * sx * sz ], Y: Vec = [ - cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz ], Z: Vec = [ sy * cx, - sx, cy * cx ];
	const [ ax, ay, az ] = p.at;
	return { middle: p.at, reach: Math.max( rx, ry, rz ), at: ( x, y, z ) => {

		const dx = x - ax, dy = y - ay, dz = z - az;
		const a = ( dx * X[ 0 ] + dy * X[ 1 ] + dz * X[ 2 ] ) / rx, b = ( dx * Y[ 0 ] + dy * Y[ 1 ] + dz * Y[ 2 ] ) / ry, c = ( dx * Z[ 0 ] + dy * Z[ 1 ] + dz * Z[ 2 ] ) / rz;
		const k = Math.sqrt( a * a + b * b + c * c );
		if ( k < 1e-4 ) return - Math.min( rx, ry, rz );
		const g = Math.sqrt( ( a / rx ) ** 2 + ( b / ry ) ** 2 + ( c / rz ) ** 2 ) / k;
		return ( k - 1 ) / g;

	} };

}

/** A cord is a loft of round sections. */
const cord = ( p: Cord ) => loft( { ...p, kind: 'loft', ends: [ p.r[ 0 ], p.r[ p.r.length - 1 ] ], sections: p.points.map( ( at, i ) => ( { at, wide: p.r[ i ], up: p.r[ i ], down: p.r[ i ] } ) ) } );

const FINE = 8;

/** The loft's axis and sections, finely enough that straight pieces between them do not show. */
function loft( p: Loft ): Solid {

	const s = p.sections, n = s.length, m = ( n - 1 ) * FINE + 1;
	const run = runOf( s.map( ( q ) => q.at ) );
	const line = ( f: ( q: Section ) => number ) => throughout( run, s.map( f ) );
	const X = line( ( q ) => q.at[ 0 ] ), Y = line( ( q ) => q.at[ 1 ] ), Z = line( ( q ) => q.at[ 2 ] );
	const wide = line( ( q ) => q.wide ), up = line( ( q ) => q.up ), down = line( ( q ) => q.down ), full = line( ( q ) => q.full ?? 2 ), below = line( ( q ) => q.fullBelow ?? q.full ?? 2 );
	const P = new Float64Array( m * 3 ), T = new Float64Array( m * 3 ), U = new Float64Array( m * 3 ), W = new Float64Array( m * 5 );
	for ( let i = 0; i < m; i ++ ) {

		const k = Math.floor( i / FINE ), f = i / FINE - k, d = k < n - 1 ? mix( run[ k ], run[ k + 1 ], f ) : run[ n - 1 ];
		P.set( [ X( d ), Y( d ), Z( d ) ], i * 3 );
		W.set( [ wide( d ), up( d ), down( d ), full( d ), below( d ) ], i * 5 );

	}
	// (a section's up is the body's, square to the axis; a limb that stands takes the front for up)
	const upright = Math.abs( s[ n - 1 ].at[ 1 ] - s[ 0 ].at[ 1 ] ) > 0.72 * size( sub( s[ n - 1 ].at, s[ 0 ].at ) );
	for ( let i = 0; i < m; i ++ ) {

		const a = Math.max( 0, i - 1 ) * 3, b = Math.min( m - 1, i + 1 ) * 3;
		const t = unit( [ P[ b ] - P[ a ], P[ b + 1 ] - P[ a + 1 ], P[ b + 2 ] - P[ a + 2 ] ] );
		T.set( t, i * 3 );
		U.set( squareTo( upright ? [ 0, 0, 1 ] : [ 0, 1, 0 ], t ), i * 3 );

	}
	const ends = p.ends ?? [ Math.min( s[ 0 ].wide, s[ 0 ].up ), Math.min( s[ n - 1 ].wide, s[ n - 1 ].up ) ];
	const middle = p.sections.reduce( ( a, b ) => add( a, b.at, 1 / n ), [ 0, 0, 0 ] as Vec );
	const reach = Math.max( ...s.map( ( q ) => size( sub( q.at, middle ) ) + Math.max( q.wide, q.up, q.down, ...ends ) ) );
	const ahead = ( j: number, x: number, y: number, z: number ) => ( x - P[ j ] ) * T[ j ] + ( y - P[ j + 1 ] ) * T[ j + 1 ] + ( z - P[ j + 2 ] ) * T[ j + 2 ];
	const nearest = ( x: number, y: number, z: number ) => {

		let least = Infinity, best = 0;
		for ( let i = 0, j = 0; i < m; i ++, j += 3 ) {

			const d = ( x - P[ j ] ) ** 2 + ( y - P[ j + 1 ] ) ** 2 + ( z - P[ j + 2 ] ) ** 2;
			if ( d < least ) { least = d; best = i; }

		}
		// (the section whose plane the point lies in: found between two of them, so that it runs on evenly from one piece to the next)
		let a = ahead( best * 3, x, y, z );
		const way = a < 0 ? - 1 : 1;
		for ( let k = 0; k < 4; k ++ ) {

			const next = best + way;
			if ( next < 0 || next >= m ) return best + way * 1e-9;
			const b = ahead( next * 3, x, y, z );
			if ( b < 0 !== a < 0 ) return best + way * a / ( a - b );
			best = next;
			a = b;

		}
		return best;

	};
	return { middle, reach, at: ( x, y, z ) => {

		const t = clamp( nearest( x, y, z ), 0, m - 1 ), i = Math.min( m - 2, Math.floor( t ) ), f = t - i, j = i * 3, k = i * 5;
		const at = ( a: Float64Array, o: number ) => a[ j + o ] + ( a[ j + 3 + o ] - a[ j + o ] ) * f, w = ( o: number ) => W[ k + o ] + ( W[ k + 5 + o ] - W[ k + o ] ) * f;
		const dx = x - at( P, 0 ), dy = y - at( P, 1 ), dz = z - at( P, 2 );
		const tx = at( T, 0 ), ty = at( T, 1 ), tz = at( T, 2 ), ux = at( U, 0 ), uy = at( U, 1 ), uz = at( U, 2 );
		const v = dx * ux + dy * uy + dz * uz, s = dx * ( uy * tz - uz * ty ) + dy * ( uz * tx - ux * tz ) + dz * ( ux * ty - uy * tx );
		let e = 0, cap = 1;
		if ( t <= 0 ) { e = Math.max( 0, - ( dx * tx + dy * ty + dz * tz ) ); cap = ends[ 0 ]; } else if ( t >= m - 1 ) { e = Math.max( 0, dx * tx + dy * ty + dz * tz ); cap = ends[ 1 ]; }
		const wide = w( 0 ), high = v > 0 ? w( 1 ) : w( 2 ), n = v > 0 ? w( 3 ) : w( 4 );
		const A = Math.abs( s ) / wide, B = Math.abs( v ) / high, E = e / cap;
		let q: number, ga: number, gb: number;
		if ( Math.abs( n - 2 ) < 1e-3 ) {

			q = Math.sqrt( A * A + B * B );
			ga = q > 1e-6 ? A / q : 0; gb = q > 1e-6 ? B / q : 0;

		} else {

			q = ( A ** n + B ** n ) ** ( 1 / n );
			ga = q > 1e-6 ? ( A / q ) ** ( n - 1 ) : 0; gb = q > 1e-6 ? ( B / q ) ** ( n - 1 ) : 0;

		}
		const o = Math.sqrt( q * q + E * E );
		if ( o < 0.02 ) return - Math.min( wide, high );
		const g = Math.sqrt( ( q * ga / wide ) ** 2 + ( q * gb / high ) ** 2 + ( E / cap ) ** 2 ) / o;
		return ( o - 1 ) / g;

	} };

}

/** Asked on a map of all the ways out from its place: as far from the map's middle as the way leans from the patch's own. */
function patch( { from, line }: Patch ): Solid {

	const shut = Math.abs( line[ 0 ][ 0 ] ) < 1e-6 && Math.abs( line[ line.length - 1 ][ 0 ] ) < 1e-6, given = shut ? line : [ ...line, line[ 0 ] ], run = runOf( given );
	const [ X, Y, Z ] = [ 0, 1, 2 ].map( ( c ) => throughout( run, given.map( ( p ) => p[ c ] ) ) ), many = ( given.length - 1 ) * FINE, fine = Array.from( { length: many + 1 }, ( _, i ): Vec => { const k = Math.min( given.length - 2, Math.floor( i / FINE ) ), d = mix( run[ k ], run[ k + 1 ], i / FINE - k ); return [ X( d ), Y( d ), Z( d ) ]; } );
	const all = shut ? [ ...fine, ...fine.slice( 1, - 1 ).reverse().map( ( p ): Vec => [ 2 * from[ 0 ] - p[ 0 ], p[ 1 ], p[ 2 ] ] ), fine[ 0 ] ] : fine, far = all.map( ( p ) => size( sub( p, from ) ) ), wide = far.reduce( ( a, b ) => a + b ) / far.length;
	const ahead = unit( all.reduce( ( a, p ) => add( a, unit( sub( p, from ) ) ), [ 0, 0, 0 ] as Vec ) ), up = squareTo( Math.abs( ahead[ 1 ] ) < 0.9 ? [ 0, 1, 0 ] : [ 0, 0, 1 ], ahead ), side = cross( up, ahead );
	const map = ( v: Vec ) => { const d = unit( v ), a = dot( d, side ), b = dot( d, up ), l = Math.hypot( a, b ), k = l > 1e-9 ? wide * Math.atan2( l, dot( d, ahead ) ) / l : 0; return [ a * k, b * k ]; };
	const L = Float64Array.from( all.flatMap( ( p ) => map( sub( p, from ) ) ) ), reach = 1.6 * Math.max( ...far );
	return { middle: from, reach, at: ( x, y, z ) => {

		const v: Vec = [ x - from[ 0 ], y - from[ 1 ], z - from[ 2 ] ], out = size( v ) - reach, [ a, b ] = map( v );
		let least = Infinity, within = false;
		for ( let i = 2; i < L.length; i += 2 ) {

			const px = L[ i - 2 ], py = L[ i - 1 ], qx = L[ i ] - px, qy = L[ i + 1 ] - py, f = clamp( ( ( a - px ) * qx + ( b - py ) * qy ) / ( qx * qx + qy * qy || 1 ), 0, 1 );
			least = Math.min( least, ( a - px - qx * f ) ** 2 + ( b - py - qy * f ) ** 2 );
			if ( py > b !== py + qy > b && a < px + qx * ( b - py ) / qy ) within = ! within;

		}
		return Math.max( out, ( within ? - 1 : 1 ) * Math.sqrt( least ) );

	} };

}

/** Every volume ready to be asked, in the body's own frame. */
export const solidsOf = ( volumes: readonly Volume[], frames: Readonly<Record<string, Frame>> ): Solid[] => volumes.map( ( given ) => {

	if ( given.kind === 'made' ) return given.solid;
	const f = given.in ? frames[ given.in ] : null, place = ( v: Vec ) => inBody( frames, given.in, v );
	if ( given.kind === 'loft' ) return loft( { ...given, sections: given.sections.map( ( s ) => ( { ...s, at: place( s.at ) } ) ) } );
	if ( given.kind === 'cord' ) return cord( { ...given, points: given.points.map( place ) } );
	if ( given.kind === 'patch' ) return patch( { ...given, from: place( given.from ), line: given.line.map( place ) } );
	if ( ! f ) return ball( given );
	// (a turned frame turns the ball's own axes with it)
	const made = ball( { ...given, at: [ 0, 0, 0 ] } ), q: Turn = [ - f.turn[ 0 ], - f.turn[ 1 ], - f.turn[ 2 ], f.turn[ 3 ] ], c = place( given.at );
	return { ...made, middle: c, at: ( x, y, z ) => { const v = turned( q, [ x - c[ 0 ], y - c[ 1 ], z - c[ 2 ] ] ); return made.at( v[ 0 ], v[ 1 ], v[ 2 ] ); } };

} );

/** How far a point lies outside the nearest of some volumes. */
export function nearest( solids: readonly Solid[], x: number, y: number, z: number ) {

	let d = 1e9;
	for ( const s of solids ) { const f = Math.hypot( x - s.middle[ 0 ], y - s.middle[ 1 ], z - s.middle[ 2 ] ) - s.reach; d = Math.min( d, f > d ? f : s.at( x, y, z ) ); }
	return d;

}
