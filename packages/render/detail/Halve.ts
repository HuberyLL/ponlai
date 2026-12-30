// A joined surface with half its triangles, its locked corners where they were.
//
// The simplifier moves what is left to where it fits best, and its attributes with it: a corner that
// stands for a bumpy place gets the mean of the ways that place faces, which is shorter than 1.
import { CORNER, type Mesh } from './Mesh.ts';
import { simplifier } from './Meshopt.ts';

const S = CORNER.size;
/** the attributes that steer it and move with it: the way it faces, uv, tones */
const STEERS = CORNER.sway - CORNER.normal;
const TURN = 16, TONE = 24, MOST = 0.45;
/** The simplifier tells the root of the mean square of what it has moved; the farthest of an even spread is this much further, and a merge tells the farthest (Merge.ts). */
const FARTHEST = Math.sqrt( 3 );

export interface Halved extends Mesh {
	/** how far the surface has moved, metres */
	error: number;
	/** the corner each was before */
	was: Uint32Array;
}

/** Only the corners that are used, each once. */
export function compact( { corners, index, material }: Mesh ): Halved {

	const to = new Map<number, number>(), was: number[] = [], out = new Uint32Array( index.length );
	for ( let i = 0; i < index.length; i ++ ) {

		let k = to.get( index[ i ] );
		if ( k === undefined ) {

			to.set( index[ i ], k = was.length );
			was.push( index[ i ] );

		}
		out[ i ] = k;

	}
	const own = new Float32Array( was.length * S );
	was.forEach( ( c, k ) => own.set( corners.subarray( c * S, c * S + S ), k * S ) );
	return { corners: own, index: out, material, error: 0, was: Uint32Array.from( was ) };

}

/** `m` holds only corners it uses (`compact`). `bare`: what its corners carry hardly counts, so the error is its shape's, to be held against a merge's (Merge.ts). */
export function halve( m: Mesh, locked: Uint8Array, target: number, bare = false ): Halved {

	const n = m.corners.length / S, places = new Float32Array( n * 3 ), attributes = new Float32Array( n * STEERS );
	const lo = [ Infinity, Infinity, Infinity ], hi = [ - Infinity, - Infinity, - Infinity ];
	for ( let i = 0; i < n; i ++ ) for ( let k = 0; k < 3; k ++ ) {

		const v = places[ i * 3 + k ] = m.corners[ i * S + k ];
		lo[ k ] = Math.min( lo[ k ], v );
		hi[ k ] = Math.max( hi[ k ], v );

	}
	for ( let i = 0; i < n; i ++ ) for ( let k = 0; k < STEERS; k ++ ) attributes[ i * STEERS + k ] = m.corners[ i * S + CORNER.normal + k ];
	// A bump or a stain is seen when it is as wide as a pixel, however flat it is and however faint. So what a corner carries
	// counts by the length of an edge, a turn by 1 / TURN or a tone by 1 / TONE as much as a move by a whole one; and since
	// what is narrower than a pixel is seen by its mean, that error is no larger than a share of the edge (Kapoulkine's
	// meshoptimizer limits all errors so; here the shape's own, `bare`, is not, or loose leaves would leave too early).
	// The simplifier takes weights against the size of what it is given.
	const edge = Math.sqrt( areaOf( m ) / ( m.index.length / 3 ) * 2 ), size = Math.max( hi[ 0 ] - lo[ 0 ], hi[ 1 ] - lo[ 1 ], hi[ 2 ] - lo[ 2 ], 1e-9 ), w = edge / size;
	const turn = w * ( bare ? 1 : TURN ), tone = w * ( bare ? 1 : TONE ), weights = [ turn, turn, turn, w * 0.2, w * 0.2, tone, tone, tone, tone / 2 ];
	// (triangles of several materials: each is thinned by itself, the others' edges held)
	const kinds = new Set( m.material ), index: number[] = [], material: number[] = [];
	let error = 0;
	for ( const kind of kinds ) {

		const mine = kinds.size === 1 ? m.index.slice() : Uint32Array.from( [ ...m.index ].filter( ( _, i ) => m.material[ ( i / 3 ) | 0 ] === kind ) );
		const want = Math.max( 1, Math.round( target * mine.length / m.index.length ) ) * 3;
		// ( it writes all corners anew, and nought into those that none of these triangles has: so with several materials each is given its own copy, and only its own corners are taken from that )
		const alone = kinds.size === 1, at = alone ? places : places.slice(), carried = alone ? attributes : attributes.slice(), its = alone ? null : new Set( mine );
		const [ left, moved ] = simplifier.simplifyWithUpdate( mine, at, 3, carried, STEERS, weights, locked, Math.min( want, mine.length ), 1e9, [ 'ErrorAbsolute' ] );
		if ( its ) for ( const c of its ) { places.set( at.subarray( c * 3, c * 3 + 3 ), c * 3 ); attributes.set( carried.subarray( c * STEERS, c * STEERS + STEERS ), c * STEERS ); }
		error = Math.max( error, moved );
		for ( let i = 0; i < left; i ++ ) index.push( mine[ i ] );
		for ( let i = 0; i < left; i += 3 ) material.push( kind );

	}
	const corners = m.corners.slice();
	for ( let i = 0; i < n; i ++ ) {

		if ( locked[ i ] ) continue;
		const o = i * S;
		for ( let k = 0; k < 3; k ++ ) corners[ o + k ] = places[ i * 3 + k ];
		for ( let k = 0; k < STEERS; k ++ ) corners[ o + CORNER.normal + k ] = attributes[ i * STEERS + k ];
		const l = Math.hypot( corners[ o + 3 ], corners[ o + 4 ], corners[ o + 5 ] );
		if ( l > 1 ) for ( let k = 3; k < 6; k ++ ) corners[ o + k ] /= l;
		for ( let k = CORNER.tone; k < CORNER.tone + 4; k ++ ) corners[ o + k ] = Math.min( 1, Math.max( 0, corners[ o + k ] ) );

	}
	const out = compact( { corners, index: Uint32Array.from( index ), material: Uint8Array.from( material ) } );
	out.error = bare ? error * FARTHEST : Math.max( Math.min( error, edge * MOST ), halve( m, locked, target, true ).error );
	return out;

}

export function areaOf( { corners, index }: Mesh ): number {

	let sum = 0;
	for ( let t = 0; t < index.length; t += 3 ) {

		const a = index[ t ] * S, b = index[ t + 1 ] * S, c = index[ t + 2 ] * S;
		const ex = corners[ b ] - corners[ a ], ey = corners[ b + 1 ] - corners[ a + 1 ], ez = corners[ b + 2 ] - corners[ a + 2 ], fx = corners[ c ] - corners[ a ], fy = corners[ c + 1 ] - corners[ a + 1 ], fz = corners[ c + 2 ] - corners[ a + 2 ];
		sum += Math.hypot( ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx ) / 2;

	}
	return sum;

}
