// What decides where on a body a thing may live: how open the place is to the water above ( near 0
// under a ledge and in a hole, near 1 on a crest ), and in which clumps its kind has settled.
import type { Hull } from './Hull.ts';

/** Rays go out from each point to the sky through a coarse grid of the skin itself; `voxel` its cells and `reach` how far a ray is followed, metres. */
export function openness( hull: Hull, voxel: number, reach: number ): Float32Array {

	const { position: p, normals: n, count } = hull, taken = new Set<number>(), key = ( i: number, j: number, k: number ) => ( ( i + 1024 ) * 2048 + j + 1024 ) * 2048 + k + 1024;
	for ( let i = 0; i < count; i ++ ) taken.add( key( Math.floor( p[ i * 3 ] / voxel ), Math.floor( p[ i * 3 + 1 ] / voxel ), Math.floor( p[ i * 3 + 2 ] / voxel ) ) );
	const ways: [ number, number, number, number ][] = [];
	let whole = 0;
	for ( let i = 0; i < 14; i ++ ) {

		// (evenly over the half of the sky that is above, the light being strongest from straight up)
		const y = 1 - ( i + 0.5 ) / 14 * 0.92, r = Math.sqrt( 1 - y * y ), a = i * 2.39996, w = 0.25 + y;
		ways.push( [ r * Math.cos( a ), y, r * Math.sin( a ), w ] );
		whole += w;

	}
	// (neighbouring points see much the same sky: one voxel's points share the answer of each way they face)
	const known = new Map<number, number>(), out = new Float32Array( count ), steps = Math.ceil( reach / voxel );
	for ( let i = 0; i < count; i ++ ) {

		const x = p[ i * 3 ], y = p[ i * 3 + 1 ], z = p[ i * 3 + 2 ], nx = n[ i * 3 ], ny = n[ i * 3 + 1 ], nz = n[ i * 3 + 2 ];
		const same = key( Math.floor( x / voxel ), Math.floor( y / voxel ), Math.floor( z / voxel ) ) * 27 + Math.round( nx * 1.2 ) + 1 + 3 * ( Math.round( ny * 1.2 ) + 1 ) + 9 * ( Math.round( nz * 1.2 ) + 1 );
		let sum = known.get( same );
		if ( sum === undefined ) {

			sum = 0;
			for ( const [ dx, dy, dz, w ] of ways ) {

				if ( dx * nx + dy * ny + dz * nz < 0.05 ) continue;
				let clear = true;
				for ( let s = 0; s < steps && clear; s ++ ) {

					const t = voxel * ( 1.2 + s ), o = voxel * 1.4;
					if ( taken.has( key( Math.floor( ( x + nx * o + dx * t ) / voxel ), Math.floor( ( y + ny * o + dy * t ) / voxel ), Math.floor( ( z + nz * o + dz * t ) / voxel ) ) ) ) clear = false;

				}
				if ( clear ) sum += w;

			}
			sum /= whole;
			known.set( same, sum );

		}
		out[ i ] = sum;

	}
	// (a few passes over the neighbours take the voxels' steps out)
	let a: Float32Array = out, b: Float32Array = new Float32Array( count );
	for ( let k = 0; k < 6; k ++ ) {

		hull.spread( a, b );
		[ a, b ] = [ b, a ];

	}
	return a;

}

/** The value that `noise3` lies over in so great a share of all places: near enough a bell curve, 0.27 wide. */
export function edgeOf( share: number ): number {

	// (the bell curve's own scale, by Hastings' formula: right to a few thousandths)
	const p = Math.max( 1e-4, Math.min( 1 - 1e-4, share ) ), t = Math.sqrt( - 2 * Math.log( Math.min( p, 1 - p ) ) ), z = t - ( 2.30753 + 0.27061 * t ) / ( 1 + 0.99229 * t + 0.04481 * t * t );
	return 0.27 * ( p < 0.5 ? z : - z );

}
