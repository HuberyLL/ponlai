// A coat on a wall: lime or daub laid on wet and smoothed by hand, less what the years have taken of it.
//
// It lies like a slab, along x and z, its back at 0 and its face toward y; whoever puts up the wall stands
// it against the wall's face. The face swells and sinks with the wall under it. As it dries and the wall
// settles it parts into pieces, and it comes off by whole pieces: so what is left ends in corners and
// straight runs, its rim as thick as it was laid on, and the wall shows where the pieces were. The last,
// thin, white coat lets go before the coarse one under it does: round every rim and in spots of their own
// that one lies bare.
import { mulberry32, noise3, smax, smoothstep } from '../util/noise.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import { type Body, netOf } from './Net.ts';
import { type Face, growSolid } from './Solid.ts';

export interface Coat extends Face {
	/** how thick it was laid on, metres */
	thick: number;
	/** how far its face swells and sinks, metres, and over what length */
	waves: { length: number; high: number };
	/** what has come off: how large a piece is, metres, the share of the wall that is bare, the length of the bare patches, and how ragged their rim is, metres */
	off: { piece: number; share: number; length: number; ragged: number };
	/** the last, thin coat: how thick, how far back from a rim it has gone too, metres, and how many spots of its own it has lost, 0 to 1. What lies under it is what a break looks like ( `torn`, `fresh` ) */
	skim: { thick: number; back: number; share: number };
	/** how far the rain has rounded the rim, metres */
	edge: number;
}

/** `wide` along x and `high` along z, metres. `bare`: how much sooner than elsewhere it has come off at a place, by itself 0: at the foot of a wall, round a door. `past`: how far a place lies past the end of the wall, metres, less than 0 on it: a coat ends clean at an opening and under a slope. */
export function growCoat( mesh: GrownMesh, n: Coat, wide: number, high: number, seed: number, bare: ( x: number, z: number ) => number = () => 0, past?: ( x: number, z: number ) => number ): void {

	const rng = mulberry32( seed ), own = rng() * 200, { thick, waves, off, skim, edge } = n, { piece } = off, across = Math.ceil( wide / piece ) + 4, down = Math.ceil( high / piece ) + 4, x0 = - wide / 2 - 2 * piece, z0 = - high / 2 - 2 * piece;
	// the pieces: each round its own middle, there or gone as a whole
	const pieces = Array.from( { length: across * down }, ( _, k ) => {

		const x = x0 + ( k % across + rng() ) * piece, z = z0 + ( Math.floor( k / across ) + rng() ) * piece;
		return { x, z, gone: 0.8 * noise3( x / off.length + own, 3.7, z / off.length ) + 0.12 * ( rng() - 0.5 ) + ( off.share - 0.5 ) + bare( x, z ) > 0 };

	} );
	// (what depends on the place on the wall alone is worked out once, on a lattice as fine as the mesh)
	const step = n.fine, nx = Math.ceil( wide / step ) + 9, nz = Math.ceil( high / step ) + 9, face = new Float32Array( nx * nz ), lost = new Float32Array( nx * nz ), worn = new Float32Array( nx * nz );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const x = ( i - 4 ) * step - wide / 2, z = ( j - 4 ) * step - high / 2, I = Math.floor( ( x - x0 ) / piece ), J = Math.floor( ( z - z0 ) / piece );
		let kept = 1.5 * piece, gone = 1.5 * piece;
		for ( let b = Math.max( 0, J - 1 ); b <= Math.min( down - 1, J + 1 ); b ++ ) for ( let a = Math.max( 0, I - 1 ); a <= Math.min( across - 1, I + 1 ); a ++ ) {

			const p = pieces[ a + b * across ], d = Math.hypot( p.x - x, p.z - z );
			if ( p.gone ) gone = Math.min( gone, d );
			else kept = Math.min( kept, d );

		}
		const w = Math.max( 0.004, 3 * off.ragged ), k = i + j * nx, rags = off.ragged * ( noise3( x / w / 3 + own, z / w / 3, 1.1 ) + 0.55 * noise3( x / w, z / w + own, 5.3 ) );
		lost[ k ] = ( kept - gone ) / 2 + rags;
		if ( past ) lost[ k ] = Math.max( lost[ k ], past( x, z ) );
		// (the thin coat goes in flakes a finger wide)
		const flakes = 0.5 * ( noise3( x / 0.034 + own, z / 0.034, 4.7 ) + 0.6 * noise3( x / 0.013, z / 0.013 + own, 8.9 ) + 0.35 * noise3( x / 0.005 + own, z / 0.005, 2.9 ) );
		worn[ k ] = smoothstep( - 0.03, 0.03, Math.max( lost[ k ] / skim.back + 0.35 + 1.3 * noise3( x / 0.13, z / 0.13 + own, 6.1 ), 1.4 * ( noise3( x / 0.21 + own, z / 0.21, 7.3 ) + skim.share - 0.75 ) ) + 0.6 * flakes );
		face[ k ] = thick - skim.thick * worn[ k ] + waves.high * ( noise3( x / waves.length + own, z / waves.length, 9.1 ) + 0.4 * noise3( x / waves.length * 2.7, z / waves.length * 2.7 + own, 2.3 ) );

	}
	const read = ( of: Float32Array, x: number, z: number ) => {

		const u = Math.max( 0, Math.min( nx - 1.001, ( x + wide / 2 ) / step + 4 ) ), v = Math.max( 0, Math.min( nz - 1.001, ( z + high / 2 ) / step + 4 ) ), i = Math.floor( u ), j = Math.floor( v ), a = u - i, b = v - j, k = i + j * nx;
		return ( of[ k ] * ( 1 - a ) + of[ k + 1 ] * a ) * ( 1 - b ) + ( of[ k + nx ] * ( 1 - a ) + of[ k + nx + 1 ] * a ) * b;

	};
	const slab: Body = ( x, y, z ) => Math.max( y - read( face, x, z ), - y, Math.abs( x ) - wide / 2, Math.abs( z ) - high / 2 );
	const most = thick + 1.4 * waves.high + 0.003;
	// (however coarse its face is laid, through its thickness the net has two steps, or it finds nothing there)
	growSolid( mesh, n, {
		half: [ wide / 2, thick, high / 2 ], stands: high / 2, net: netOf( ( x, y, z ) => smax( slab( x, y, z ), read( lost, x, z ), edge ), [ - wide / 2, - 0.002, - high / 2 ], [ wide / 2, most, high / 2 ], [ n.fine, Math.min( n.fine, 0.6 * thick ), n.fine ] ),
		at: ( x, y, z, look, to ) => {

			to[ 0 ] = x;
			to[ 1 ] = y;
			to[ 2 ] = z;
			to[ 3 ] = look[ 0 ];
			to[ 4 ] = look[ 1 ];
			to[ 5 ] = look[ 2 ];
			to[ 6 ] = Math.max( read( worn, x, z ), smoothstep( - 0.0004, 0.0008, read( lost, x, z ) - slab( x, y, z ) ) );
			to[ 7 ] = 0;

		},
	}, seed );

}
