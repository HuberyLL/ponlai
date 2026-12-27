// How a rope lies: pulled tight round what it ties, or let fall where it is dropped.
//
// The rope is a chain of points a third of its thickness apart. Time and again it is drawn a little
// straighter, or let down by its weight with every link kept to its length, and every point is
// pushed out of what is solid and away from the other turns. What comes of it lies as a rope would: a turn
// finds its place beside the one before it, climbs over what is in its way and bears on the wood.
//
// The way it goes round is the caller's: the points it starts from decide on which side of
// everything it passes, and nothing here can pull it through.
import { type Vec, mix, unit } from '../vegetation/grown/Axis.ts';
import { evenly } from './Rope.ts';

/** How far a point lies from something solid (less than nothing: inside it), with the shortest way out written to `out`. */
export type Solid = ( x: number, y: number, z: number, out: Vec ) => number;

export interface Lay {
	solids: readonly Solid[];
	/** the rope's diameter, metres */
	thick: number;
	/** the share of its thickness by which two turns press into one another, and it into what it lies on */
	pressed?: number;
	/** drawn tight: how far each round pulls every point toward the straight line between its neighbours, 0 to 1. What is drawn tight has no length of its own */
	taut?: number;
	/** how fast it sinks, a share of its thickness each round: 0 for what is pulled so tight that its weight is nothing */
	falls?: number;
	/** which of its ends are held where they are */
	held?: readonly [ boolean, boolean ];
	/** how hard it is to bend, 0 to 1 */
	stiff?: number;
	/** how much of its sliding is held back where it bears on something, 0 to 1: a rope that falls stays in a heap by this, one that is pulled tight slips into its place */
	grip?: number;
	rounds?: number;
}

export function layLine( points: readonly Vec[], { solids, thick, pressed = 0.08, taut = 0, falls = 0, held = [ true, true ], stiff = 0.3, grip = 0, rounds = 300 }: Lay ): Vec[] {

	const start = evenly( points, 0.34 * thick ), n = start.length, P = new Float64Array( n * 3 ), before = new Float64Array( n * 3 ), bears = new Uint8Array( n ), way: Vec = [ 0, 0, 0 ], cell = thick, cells = new Map<number, number[]>();
	start.forEach( ( p, i ) => P.set( p, i * 3 ) );
	const rest = start.slice( 1 ).reduce( ( sum, p, i ) => sum + Math.hypot( p[ 0 ] - start[ i ][ 0 ], p[ 1 ] - start[ i ][ 1 ], p[ 2 ] - start[ i ][ 2 ] ), 0 ) / ( n - 1 );
	const free = ( i: number ) => ! ( i === 0 && held[ 0 ] || i === n - 1 && held[ 1 ] ), key = ( x: number, y: number, z: number ) => ( ( x + 512 ) * 1024 + y + 512 ) * 1024 + z + 512;
	// (two points of one turn may be nearer than its thickness: they lie along it)
	const apart = 6, least = thick * ( 1 - pressed );
	const mine: Vec = [ 0, 0, 0 ], theirs: Vec = [ 0, 0, 0 ], tangent = ( i: number, out: Vec ) => {

		const a = Math.max( 0, i - 1 ) * 3, b = Math.min( n - 1, i + 1 ) * 3, x = P[ b ] - P[ a ], y = P[ b + 1 ] - P[ a + 1 ], z = P[ b + 2 ] - P[ a + 2 ], l = Math.hypot( x, y, z ) || 1e-9;
		out[ 0 ] = x / l;
		out[ 1 ] = y / l;
		out[ 2 ] = z / l;

	};
	const push = ( i: number, x: number, y: number, z: number ) => {

		P[ i * 3 ] += x;
		P[ i * 3 + 1 ] += y;
		P[ i * 3 + 2 ] += z;

	};
	for ( let round = 0; round < rounds; round ++ ) {

		const last = round > rounds * 0.85;
		before.set( P );
		bears.fill( 0 );
		if ( falls > 0 && ! last ) for ( let i = 0; i < n; i ++ ) if ( free( i ) ) P[ i * 3 + 1 ] -= falls * thick;
		// (it does not like to bend: each point leans toward the middle of those beside it. The nearest two count most, to the very end: without them the slack in a rope that falls folds up from one point to the next)
		for ( const d of stiff > 0 ? last ? [ 1 ] : [ 1, 2, 4 ] : [] ) for ( let i = d; i < n - d; i ++ ) if ( free( i ) ) for ( let c = 0; c < 3; c ++ ) P[ i * 3 + c ] += ( d === 1 ? 0.5 : 0.25 * stiff ) * ( 0.5 * ( P[ ( i - d ) * 3 + c ] + P[ ( i + d ) * 3 + c ] ) - P[ i * 3 + c ] );
		if ( taut > 0 ) for ( let pass = 0; pass < 6; pass ++ ) for ( let i = 1; i < n - 1; i ++ ) for ( let c = 0; c < 3; c ++ ) P[ i * 3 + c ] += taut * ( 0.5 * ( P[ ( i - 1 ) * 3 + c ] + P[ ( i + 1 ) * 3 + c ] ) - P[ i * 3 + c ] );
		else for ( let pass = 0; pass < 4; pass ++ ) for ( let q = 0; q < n - 1; q ++ ) {

			// (from one end, then from the other, so that the pull goes through; it cannot be stretched, but a turn that is pressed narrower gives its slack away along the rope and does not fold up)
			const i = pass % 2 ? n - 2 - q : q, a = i * 3, x = P[ a + 3 ] - P[ a ], y = P[ a + 4 ] - P[ a + 1 ], z = P[ a + 5 ] - P[ a + 2 ], l = Math.hypot( x, y, z ) || 1e-9, k = ( l - rest ) / l * ( l < rest ? 0.1 : 1 ), one = free( i ), two = free( i + 1 ), share = one && two ? 0.5 : 1;
			if ( one ) push( i, x * k * share, y * k * share, z * k * share );
			if ( two ) push( i + 1, - x * k * share, - y * k * share, - z * k * share );

		}
		cells.clear();
		for ( let i = 0; i < n; i ++ ) {

			const k = key( Math.floor( P[ i * 3 ] / cell ), Math.floor( P[ i * 3 + 1 ] / cell ), Math.floor( P[ i * 3 + 2 ] / cell ) ), c = cells.get( k );
			if ( c ) c.push( i );
			else cells.set( k, [ i ] );

		}
		for ( let i = 0; i < n; i ++ ) {

			const cx = Math.floor( P[ i * 3 ] / cell ), cy = Math.floor( P[ i * 3 + 1 ] / cell ), cz = Math.floor( P[ i * 3 + 2 ] / cell );
			tangent( i, mine );
			for ( let ax = - 1; ax <= 1; ax ++ ) for ( let ay = - 1; ay <= 1; ay ++ ) for ( let az = - 1; az <= 1; az ++ ) for ( const j of cells.get( key( cx + ax, cy + ay, cz + az ) ) ?? [] ) {

				if ( j < i + apart ) continue;
				let x = P[ j * 3 ] - P[ i * 3 ], y = P[ j * 3 + 1 ] - P[ i * 3 + 1 ], z = P[ j * 3 + 2 ] - P[ i * 3 + 2 ];
				if ( x * x + y * y + z * z >= least * least ) continue;
				// (two turns bear on one another across both of them, never along: a push along the rope would crowd its points together and fold it up)
				const on = x * mine[ 0 ] + y * mine[ 1 ] + z * mine[ 2 ];
				x -= on * mine[ 0 ];
				y -= on * mine[ 1 ];
				z -= on * mine[ 2 ];
				tangent( j, theirs );
				const same = mine[ 0 ] * theirs[ 0 ] + mine[ 1 ] * theirs[ 1 ] + mine[ 2 ] * theirs[ 2 ], crossing = 1 - same * same;
				if ( crossing > 0.1 ) {

					for ( let c = 0; c < 3; c ++ ) theirs[ c ] = ( theirs[ c ] - same * mine[ c ] ) / Math.sqrt( crossing );
					const by = x * theirs[ 0 ] + y * theirs[ 1 ] + z * theirs[ 2 ];
					x -= by * theirs[ 0 ];
					y -= by * theirs[ 1 ];
					z -= by * theirs[ 2 ];

				}
				const l = Math.hypot( x, y, z );
				if ( Math.abs( on ) > 0.6 * thick || l >= least || l < 0.02 * thick ) continue;
				const k = ( least - l ) / l, one = free( i ), two = free( j ), share = one && two ? 0.5 : 1;
				if ( one ) push( i, - x * k * share, - y * k * share, - z * k * share );
				if ( two ) push( j, x * k * share, y * k * share, z * k * share );
				bears[ i ] = bears[ j ] = 1;

			}

		}
		for ( const solid of solids ) for ( let i = 0; i < n; i ++ ) if ( free( i ) ) {

			const out = thick * ( 0.5 - pressed ) - solid( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ], way );
			if ( out <= 0 ) continue;
			push( i, way[ 0 ] * out, way[ 1 ] * out, way[ 2 ] * out );
			bears[ i ] = 1;

		}
		if ( grip > 0 && ! last ) for ( let i = 0; i < n; i ++ ) if ( bears[ i ] ) for ( let c = 0; c < 3; c ++ ) P[ i * 3 + c ] = mix( P[ i * 3 + c ], before[ i * 3 + c ], grip );

	}
	return Array.from( { length: n }, ( _, i ): Vec => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ] );

}

/** Ground that lies at a height over every place. */
export function groundOf( height: ( x: number, z: number ) => number ): Solid {

	return ( x, y, z, out ) => {

		out[ 0 ] = 0;
		out[ 1 ] = 1;
		out[ 2 ] = 0;
		return y - height( x, z );

	};

}

/** A round thing along a line from `foot` toward `way`: `skin` tells how far it reaches at a place along it and an angle from `up`. Between two samples of that it is taken as even. `ends`: whether it ends at `from` and at `to`, or goes on beyond what was asked of it. */
export function roundOf( foot: Readonly<Vec>, way: Readonly<Vec>, up: Readonly<Vec>, from: number, to: number, middle: ( s: number ) => readonly [ number, number ], skin: ( s: number, angle: number ) => number, ends: readonly [ boolean, boolean ] = [ false, false ] ): Solid {

	const t = unit( way ), side: Vec = [ t[ 1 ] * up[ 2 ] - t[ 2 ] * up[ 1 ], t[ 2 ] * up[ 0 ] - t[ 0 ] * up[ 2 ], t[ 0 ] * up[ 1 ] - t[ 1 ] * up[ 0 ] ], ALONG = Math.max( 2, Math.round( ( to - from ) / 0.004 ) ), ROUND = 72, table = new Float32Array( ( ALONG + 1 ) * ROUND ), line: Array<readonly [ number, number ]> = [];
	for ( let i = 0; i <= ALONG; i ++ ) {

		const s = from + ( to - from ) * i / ALONG;
		line.push( middle( s ) );
		for ( let j = 0; j < ROUND; j ++ ) table[ i * ROUND + j ] = skin( s, j / ROUND * 2 * Math.PI );

	}
	return ( x, y, z, out ) => {

		const dx = x - foot[ 0 ], dy = y - foot[ 1 ], dz = z - foot[ 2 ], s = dx * t[ 0 ] + dy * t[ 1 ] + dz * t[ 2 ], u = Math.max( 0, Math.min( ALONG - 1e-6, ( s - from ) / ( to - from ) * ALONG ) ), i = Math.floor( u ), f = u - i, m = line[ i ];
		const a = dx * up[ 0 ] + dy * up[ 1 ] + dz * up[ 2 ] - m[ 0 ], b = dx * side[ 0 ] + dy * side[ 1 ] + dz * side[ 2 ] - m[ 1 ], r = Math.hypot( a, b ) || 1e-9, g = ( ( Math.atan2( b, a ) / ( 2 * Math.PI ) + 1 ) % 1 ) * ROUND, j = Math.floor( g ) % ROUND, h = g - Math.floor( g ), k = ( j + 1 ) % ROUND;
		const reach = ( table[ i * ROUND + j ] * ( 1 - h ) + table[ i * ROUND + k ] * h ) * ( 1 - f ) + ( table[ ( i + 1 ) * ROUND + j ] * ( 1 - h ) + table[ ( i + 1 ) * ROUND + k ] * h ) * f;
		const over = r - reach, past = Math.max( ends[ 0 ] ? from - s : - Infinity, ends[ 1 ] ? s - to : - Infinity );
		if ( past > over ) {

			// (it is the end that is nearest)
			const on = s < from ? - 1 : 1;
			for ( let c = 0; c < 3; c ++ ) out[ c ] = t[ c ] * on;
			return past;

		}
		for ( let c = 0; c < 3; c ++ ) out[ c ] = ( up[ c ] * a + side[ c ] * b ) / r;
		return over;

	};

}
