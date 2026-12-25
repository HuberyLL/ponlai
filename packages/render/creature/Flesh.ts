// A creature's flesh: muscles, fat and gristle as volumes on its bones, blended into one body.
//
// Each piece says how far a point lies outside its surface ( negative inside ), nearly as a true
// distance, and the body is all of them joined softly ( `blend`: how wide the join is ), with the
// pieces marked `cut` taken out. The body is the same on both sides, so every piece is given for the
// left side or the middle and a point is asked for at | x |. Sizes are in the kind's own unit.
import { add, blend, clamp, cross, mix, size, squareTo, sub, throughout, turned, type Turn, type Vec, unit } from './Vec.ts';

/** One section across a loft: where its middle is and how far the body reaches round it. */
export interface Section {
	at: Vec;
	/** to each side, up and down from the middle */
	wide: number;
	up: number;
	down: number;
	/** the outline's fullness above and below: 2 an ellipse, more a box with round corners, less a roof */
	full?: number;
	fullBelow?: number;
	bone?: string;
}

interface Piece {
	name: string;
	/** the bone it moves with; a loft's sections may name their own */
	bone?: string;
	blend?: number;
	/** taken out of the body instead */
	cut?: boolean;
	/** the frame its numbers are given in ( Kind.frames ) */
	in?: string;
}

/** A body part drawn through sections, each measured from a photograph's outline: trunk, neck, head, limb. */
export interface Loft extends Piece { kind: 'loft'; sections: Section[]; ends?: [ number, number ] }
/** A muscle or a bone's knob: an ellipsoid. `turn`: pitch, yaw, roll in degrees. */
export interface Ball extends Piece { kind: 'ball'; at: Vec; r: Vec; turn?: Vec }
/** A line of round sections: a tendon, a toe, a ridge, the slit of a mouth. */
export interface Cord extends Piece { kind: 'cord'; points: Vec[]; r: number[] }
/** An ear: a sheet rolled into a cone, open on one side. */
export interface EarSheet extends Piece {
	kind: 'ear';
	/** the middle of its foot and its tip */
	at: Vec;
	tip: Vec;
	/** where its opening looks */
	face: Vec;
	/** at each share of its height: the roll's radius, how far the sheet goes round to the front and to the back edge ( degrees from the ridge ), how far the ridge stands behind the axis */
	rows: { at: number; round: number; front: number; back: number; ridge: number; thick: number }[];
}
/** The opening between two lids, seen along the eye's axis: across from the inner corner, the lids' edges above and below. */
export interface Lids extends Piece { kind: 'lids'; at: Vec; out: Vec; across: Vec; edge: { at: number; top: number; bottom: number }[]; deep: number }

export type Flesh = Loft | Ball | Cord | EarSheet | Lids;

export interface Frame { at: Vec; turn: Turn }

/** A piece ready to be asked. `bones`: which bones a point near it follows, and by how much. */
export interface Solid {
	name: string;
	cut: boolean;
	blend: number;
	middle: Vec;
	reach: number;
	at: ( x: number, y: number, z: number ) => number;
	bones: ( x: number, y: number, z: number ) => [ string, number ][];
}

/** How far along the line through them each point lies. */
function runOf( points: readonly Vec[] ) {

	const run = [ 0 ];
	for ( let i = 1; i < points.length; i ++ ) run.push( run[ i - 1 ] + Math.max( 1e-6, size( sub( points[ i ], points[ i - 1 ] ) ) ) );
	return run;

}

function ball( p: Ball ): Omit<Solid, 'bones'> {

	const [ rx, ry, rz ] = p.r, [ pitch, yaw, roll ] = ( p.turn ?? [ 0, 0, 0 ] ).map( ( a ) => a * Math.PI / 180 );
	const cx = Math.cos( pitch ), sx = Math.sin( pitch ), cy = Math.cos( yaw ), sy = Math.sin( yaw ), cz = Math.cos( roll ), sz = Math.sin( roll );
	// (its own axes: yaw after pitch after roll, as `euler`)
	const X: Vec = [ cy * cz + sy * sx * sz, cx * sz, - sy * cz + cy * sx * sz ], Y: Vec = [ - cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz ], Z: Vec = [ sy * cx, - sx, cy * cx ];
	const [ ax, ay, az ] = p.at;
	return { name: p.name, cut: !! p.cut, blend: p.blend ?? 0, middle: p.at, reach: Math.max( rx, ry, rz ), at: ( x, y, z ) => {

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
function loft( p: Loft ): Omit<Solid, 'bones'> & { along: ( x: number, y: number, z: number ) => number } {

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
	return { name: p.name, cut: !! p.cut, blend: p.blend ?? 0, middle, reach, along: ( x, y, z ) => clamp( nearest( x, y, z ), 0, m - 1 ) / FINE, at: ( x, y, z ) => {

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

function ear( p: EarSheet ): Omit<Solid, 'bones'> {

	const A = unit( sub( p.tip, p.at ) ), tall = size( sub( p.tip, p.at ) ), C = squareTo( [ - p.face[ 0 ], - p.face[ 1 ], - p.face[ 2 ] ], A );
	// (its front edge is the one nearer the head's middle)
	let B = cross( A, C );
	if ( B[ 0 ] > 0 ) B = [ - B[ 0 ], - B[ 1 ], - B[ 2 ] ];
	const at = p.rows.map( ( r ) => r.at * tall ), line = ( f: ( r: EarSheet['rows'][ number ] ) => number ) => throughout( at, p.rows.map( f ) );
	const round = line( ( r ) => r.round ), front = line( ( r ) => r.front * Math.PI / 180 ), rear = line( ( r ) => r.back * Math.PI / 180 ), ridge = line( ( r ) => r.ridge ), thick = line( ( r ) => r.thick );
	return { name: p.name, cut: !! p.cut, blend: p.blend ?? 0, middle: blend( p.at, p.tip, 0.5 ), reach: tall * 0.75 + Math.max( ...p.rows.map( ( r ) => r.round ) ), at: ( x, y, z ) => {

		const dx = x - p.at[ 0 ], dy = y - p.at[ 1 ], dz = z - p.at[ 2 ];
		const a = dx * A[ 0 ] + dy * A[ 1 ] + dz * A[ 2 ], b = dx * B[ 0 ] + dy * B[ 1 ] + dz * B[ 2 ], c = dx * C[ 0 ] + dy * C[ 1 ] + dz * C[ 2 ];
		const h = clamp( a, 0, tall ), r = round( h ), cc = c - ridge( h ) + r, angle = Math.atan2( b, cc ), limit = angle > 0 ? front( h ) : rear( h );
		let d: number;
		if ( Math.abs( angle ) <= limit ) d = Math.abs( Math.hypot( b, cc ) - r );
		else {

			const e = angle > 0 ? limit : - limit;
			d = Math.hypot( b - r * Math.sin( e ), cc - r * Math.cos( e ) );

		}
		return ( Math.hypot( d, a - h ) - thick( h ) / 2 ) * 0.92;

	} };

}

function lids( p: Lids ): Omit<Solid, 'bones'> {

	const O = unit( p.out ), A = squareTo( p.across, O ), U = cross( O, A )[ 1 ] > 0 ? cross( O, A ) : cross( A, O );
	const first = p.edge[ 0 ].at, last = p.edge[ p.edge.length - 1 ].at, top = throughout( p.edge.map( ( e ) => e.at ), p.edge.map( ( e ) => e.top ) ), bottom = throughout( p.edge.map( ( e ) => e.at ), p.edge.map( ( e ) => e.bottom ) );
	return { name: p.name, cut: true, blend: p.blend ?? 0, middle: p.at, reach: Math.max( last - first, p.deep ) * 1.3, at: ( x, y, z ) => {

		const dx = x - p.at[ 0 ], dy = y - p.at[ 1 ], dz = z - p.at[ 2 ];
		const o = dx * O[ 0 ] + dy * O[ 1 ] + dz * O[ 2 ], a = dx * A[ 0 ] + dy * A[ 1 ] + dz * A[ 2 ], u = dx * U[ 0 ] + dy * U[ 1 ] + dz * U[ 2 ];
		const t = top( a ), b = bottom( a ), e = 0.4, slopeT = ( top( a + e ) - top( a - e ) ) / ( 2 * e ), slopeB = ( bottom( a + e ) - bottom( a - e ) ) / ( 2 * e );
		const over = Math.max( ( u - t ) / Math.hypot( 1, slopeT ), ( b - u ) / Math.hypot( 1, slopeB ) ), beside = Math.max( first - a, a - last );
		return Math.max( over, beside, - o, o - p.deep );

	} };

}

/** Every piece ready to be asked, in the body's own frame. */
export function solidsOf( flesh: readonly Flesh[], frames: Readonly<Record<string, Frame>> ): Solid[] {

	return flesh.map( ( given ) => {

		const f = given.in ? frames[ given.in ] : null;
		const place = ( v: Vec ): Vec => f ? add( f.at, turned( f.turn, v ) ) : v, way = ( v: Vec ): Vec => f ? turned( f.turn, v ) : v;
		let solid: Omit<Solid, 'bones'>, bones: Solid['bones'];
		if ( given.kind === 'loft' ) {

			const p = { ...given, sections: given.sections.map( ( s ) => ( { ...s, at: place( s.at ) } ) ) }, made = loft( p ), names = p.sections.map( ( s ) => s.bone ?? given.bone! );
			solid = made;
			bones = ( x, y, z ) => {

				const t = made.along( x, y, z ), i = Math.min( names.length - 2, Math.floor( t ) ), k = t - i;
				return names[ i ] === names[ i + 1 ] ? [ [ names[ i ], 1 ] ] : [ [ names[ i ], 1 - k ], [ names[ i + 1 ], k ] ];

			};

		} else {

			if ( given.kind === 'ball' ) {

				// (a turned frame turns the ball's own axes with it)
				if ( f ) {

					const made = ball( { ...given, at: [ 0, 0, 0 ] } ), q: Turn = [ - f.turn[ 0 ], - f.turn[ 1 ], - f.turn[ 2 ], f.turn[ 3 ] ], c = place( given.at );
					solid = { ...made, middle: c, at: ( x, y, z ) => { const v = turned( q, [ x - c[ 0 ], y - c[ 1 ], z - c[ 2 ] ] ); return made.at( v[ 0 ], v[ 1 ], v[ 2 ] ); } };

				} else solid = ball( given );

			} else if ( given.kind === 'cord' ) solid = cord( { ...given, points: given.points.map( place ) } );
			else if ( given.kind === 'ear' ) solid = ear( { ...given, at: place( given.at ), tip: place( given.tip ), face: way( given.face ) } );
			else solid = lids( { ...given, at: place( given.at ), out: way( given.out ), across: way( given.across ) } );
			bones = () => [ [ given.bone!, 1 ] ];

		}
		return { ...solid, bones };

	} );

}

/** Two distances joined softly over `k`: at most a sixth of it is added where they meet. */
export function join( a: number, b: number, k: number ) {

	const least = a < b ? a : b;
	if ( k <= 0 ) return least;
	const h = 1 - Math.abs( a - b ) / k;
	return h <= 0 ? least : least - h * h * h * k / 6;

}

/** How far a point lies outside the whole body, asked of the pieces in `near` ( all of them if left out ). */
export function bodyAt( solids: readonly Solid[], x: number, y: number, z: number, near?: ArrayLike<number> ) {

	const ax = Math.abs( x ), n = near ? near.length : solids.length;
	let d = 1e9;
	for ( let i = 0; i < n; i ++ ) {

		const s = solids[ near ? near[ i ] : i ], f = s.at( ax, y, z );
		d = s.cut ? - join( - d, f, s.blend ) : join( d, f, s.blend );

	}
	return d;

}
