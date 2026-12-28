// A rock as high as a house or a hill, standing or adrift: living stone and not a boulder.
//
// Such a rock is not a lump with noise on it. It has cracked from its head to its foot into columns, and across into
// beds, and has lost some of the pieces between those cracks sooner than others: so its sides are upright, it has ledges,
// corners and dark joints, and the same again in small on every one of its pieces. Its outline ( `line` ) says how broad
// it is at each height, and it takes in all there is: a stack out of the clouds, a peak with a flat head to build on, a
// piece that was torn out of the ground and floats with its root down.
import { hash3i, mulberry32, noise3, smoothstep } from '../util/noise.ts';
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Point } from './Drawing.ts';
import { type Body, type Net, netOf, trusted } from './Net.ts';
import { type Face, growSolid } from './Solid.ts';

export interface Crag extends Face {
	/** from its foot to its head: how high, and how far from its middle its side is there, metres */
	line: readonly Point[];
	/** how far its outline goes from round, a share of its radius, and over how many metres of height it changes */
	uneven: { share: number; high: number };
	/** the cracks from the greatest to the smallest: how far apart the upright ones are and the level ones, how far one piece stands out over the next, how wide a crack is worn open, metres */
	cracked: ReadonlyArray<{ apart: number; beds: number; out: number; open: number }>;
	/** how far the beds dip, metres on a metre, along x */
	dips: number;
	/** its head is cut level, for what is to stand on it */
	level?: boolean;
}

const outline = ( line: readonly Point[], y: number ): number => {

	let i = 1;
	while ( i < line.length - 1 && line[ i ][ 0 ] < y ) i ++;
	const [ a, p ] = line[ i - 1 ], [ b, q ] = line[ i ], t = Math.min( 1, Math.max( 0, ( y - a ) / Math.max( 1e-6, b - a ) ) );
	return p + ( q - p ) * ( t * t * ( 3 - 2 * t ) * 0.5 + t * 0.5 );

};

/** The one great piece of a net: what was cut off all round and hangs in the air has fallen long ago. */
function whole( { points, normals, faces }: Net ): Net {

	const count = points.length / 3, of = new Int32Array( count ).map( ( _, i ) => i ), root = ( i: number ): number => { while ( of[ i ] !== i ) i = of[ i ] = of[ of[ i ] ]; return i; }, many = new Int32Array( count );
	for ( let f = 0; f < faces.length; f += 4 ) for ( let k = 1; k < 4; k ++ ) of[ root( faces[ f + k ] ) ] = root( faces[ f ] );
	let best = 0;
	for ( let i = 0; i < count; i ++ ) { const r = root( i ); if ( ++ many[ r ] > many[ best ] ) best = r; }
	return { points, normals, faces: faces.filter( ( _, i ) => root( faces[ i - i % 4 ] ) === best ) };

}

export function growCrag( mesh: GrownMesh, n: Crag, seed: number ): void {

	const rng = mulberry32( seed ), own = Math.floor( rng() * 9000 ), { line, uneven, cracked, dips } = n, foot = line[ 0 ][ 0 ], head = line[ line.length - 1 ][ 0 ], widest = Math.max( ...line.map( ( p ) => p[ 1 ] ) ), sure = 0.45 * trusted( n.fine ), out = cracked.reduce( ( t, c ) => t + c.out, 0 ), room = widest * ( 1 + uneven.share ) + out;
	/** The piece a place lies in, of one size of crack: how far it stands out, and how near the crack beside it is. */
	const pieces = ( { apart, beds, out: far, open }: Crag[ 'cracked' ][ number ], k: number, x: number, y: number, z: number ): number => {

		const u = x / apart, v = z / apart, i = Math.floor( u ), j = Math.floor( v );
		let one = 9, two = 9, which = 0;
		for ( let a = i - 1; a <= i + 1; a ++ ) for ( let b = j - 1; b <= j + 1; b ++ ) {

			const h = hash3i( a + own, b, k ), g = hash3i( a, b + own, k + 7 ), d = ( a + 0.15 + 0.7 * h - u ) ** 2 + ( b + 0.15 + 0.7 * g - v ) ** 2;
			if ( d < one ) { two = one; one = d; which = Math.floor( h * 9973 ); } else if ( d < two ) two = d;

		}
		const bed = ( y + dips * x ) / beds + 3 * hash3i( which, k, own ) + 0.35 * noise3( x / ( 3 * apart ), y / ( 6 * beds ), z / ( 3 * apart ) + own ), level = Math.floor( bed ), near = Math.min( ( Math.sqrt( two ) - Math.sqrt( one ) ) * apart * 0.6, Math.min( bed - level, 1 - bed + level ) * beds * 1.4 );
		return far * ( 1.5 * hash3i( which, level, k + 31 ) - 0.75 ) - Math.min( far, 2.2 * open ) * ( 1 - smoothstep( 0, open, near ) );

	};
	const body: Body = ( x, y, z ) => {

		const r = Math.hypot( x, z ), wide = outline( line, y ), a = noise3( x / ( r + 0.4 ) * 1.1 + own, y / uneven.high, z / ( r + 0.4 ) * 1.1 ), plain = r - wide * ( 1 + uneven.share * 1.6 * a ), top = y - head, low = foot - y;
		// ( its level head is cracked only at its edge )
		let d = Math.max( plain, low );
		if ( ! n.level ) d = Math.max( d, top );
		if ( Math.abs( d ) < out + sure ) {

			let more = 0;
			cracked.forEach( ( c, k ) => { more += pieces( c, k, x, y, z ); } );
			d -= more + 0.12 * cracked[ cracked.length - 1 ].out * noise3( x * 3.1, y * 3.1, z * 3.1 );
			// ( from one piece to the next it leaps: the net is told that it is near, or it would step over the edge )
			d = Math.max( - sure, Math.min( sure, d ) );

		}
		return n.level ? Math.max( d, Math.min( sure, Math.max( - sure, top + 0.02 * noise3( x / 1.7, own, z / 1.7 ) ) ) ) : d;

	};
	growSolid( mesh, n, {
		half: [ room, ( head - foot ) / 2, room ] as Vec, net: whole( netOf( body, [ - room, foot - 0.02, - room ], [ room, head + ( n.level ? 0.1 : out ), room ], n.fine ) ),
		at: ( x, y, z, look, to ) => { to[ 0 ] = x; to[ 1 ] = y - ( head + foot ) / 2; to[ 2 ] = z; to[ 3 ] = look[ 0 ]; to[ 4 ] = look[ 1 ]; to[ 5 ] = look[ 2 ]; to[ 6 ] = 0; to[ 7 ] = smoothstep( - 0.35, 0.5, noise3( x / 2.3 + own, y / 2.3, z / 2.3 ) ); },
	}, seed );

}
