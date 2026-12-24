// Places on a grown face for what grows on it or lies on it: a scattered point to each cell of a lattice of
// the world, moved to the face where the face runs through that cell. A place depends on the seed and the
// rock alone, so a window grown finer keeps the same ones, to within its cells.
import { noise3, smoothstep } from '../util/noise.ts';
import { chance } from './Mass.ts';
import type { RockMesh } from './Rock.ts';
import { DRY } from './Skin.ts';

export interface Place {
	x: number;
	y: number;
	z: number;
	nx: number;
	ny: number;
	nz: number;
	key: number;
}

/** What grows on the rock, all of one kind as one mesh. */
export interface Growth {
	position: number[];
	normal: number[];
	tint: number[];
	index: number[];
}

export interface PlaceNumbers {
	/** the lattice's cell, metres: about how far apart two places are */
	every: number;
	/** the heights over the water kept to, metres: from none to full, and from full to none */
	from?: readonly [ number, number ];
	to?: readonly [ number, number ];
	/** the least `ny` of the face, and the most */
	facing?: readonly [ number, number ];
	/** how much of that is covered, and the length of the patches it comes in, metres */
	share: number;
	patch: number;
}

/** `water` is the height of the water's surface, metres. */
export function placesOn( mesh: RockMesh, n: PlaceNumbers, seed: number, water = DRY ): Place[] {

	const { position: P, normal: N } = mesh, best = new Map<string, [ number, number, number ]>(), s = chance( seed, 171 ) * 100;
	for ( let v = 0; v < P.length; v += 3 ) {

		const x = P[ v ], y = P[ v + 1 ], z = P[ v + 2 ];
		if ( ( n.from && y - water < n.from[ 0 ] ) || ( n.to && y - water > n.to[ 1 ] ) ) continue;
		if ( n.facing && ( N[ v + 1 ] < n.facing[ 0 ] || N[ v + 1 ] > n.facing[ 1 ] ) ) continue;
		const i = Math.floor( x / n.every ), j = Math.floor( y / n.every ), k = Math.floor( z / n.every );
		const key = ( Math.imul( i, 73856093 ) ^ Math.imul( j, 19349663 ) ^ Math.imul( k, 83492791 ) ^ seed ) | 0;
		const dx = ( i + chance( key, 1 ) ) * n.every - x, dy = ( j + chance( key, 2 ) ) * n.every - y, dz = ( k + chance( key, 3 ) ) * n.every - z, d = dx * dx + dy * dy + dz * dz;
		const id = `${ i },${ j },${ k }`, had = best.get( id );
		if ( ! had || d < had[ 0 ] ) best.set( id, [ d, v, key ] );

	}
	const out: Place[] = [];
	for ( const [ d, v, key ] of best.values() ) {

		if ( d > ( 0.6 * n.every ) ** 2 ) continue;
		const x = P[ v ], y = P[ v + 1 ], z = P[ v + 2 ];
		let here = smoothstep( - 0.2, 0.2, noise3( x / n.patch + s, y / n.patch, z / n.patch - s ) + 0.35 * noise3( x / n.patch * 3 - s, y / n.patch * 3, z / n.patch * 3 ) + ( n.share * 2 - 1 ) * 0.7 );
		if ( n.from ) here *= smoothstep( n.from[ 0 ], n.from[ 1 ], y - water );
		if ( n.to ) here *= 1 - smoothstep( n.to[ 0 ], n.to[ 1 ], y - water );
		if ( chance( key, 4 ) < here ) out.push( { x, y, z, nx: N[ v ], ny: N[ v + 1 ], nz: N[ v + 2 ], key } );

	}
	return out;

}
