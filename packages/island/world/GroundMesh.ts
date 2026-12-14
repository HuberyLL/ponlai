// The land's part of the ground's heightfield, and the cliff's rock set into the ground.
//
// The island's surface splits by what it is, not by height. The ground is one heightfield from the
// land to the sea floor (the floor's near tiles, SeabedTile.ts, on the world's FLOOR_STEP lattice);
// `groundMesh` gives its triangles that take the land's material (SeabedTile.ts `landGround`), with
// the island mesh's attributes from the island's SDF and the same probes (SurfaceNets.ts), so the
// island's material draws them as it draws the rock. The tile's `sea` index draws the rest in the
// sea floor's material; both cut the lattice along the land's edge alike (SeabedTile.ts
// `cutGround`), on the same points, so the two meet without a seam.
// The cliff's wall is the surface-nets mesh of the island's solid, kept only where its surface is
// the wall's rock (`SDF.rock`) rising over the ground (`wallOverGround`). The ground runs on under the
// wall's rock, lowered there (WorldShapes.ts `groundUnderWall`), so the two meet where the rock
// enters the ground, as rock meshes set into terrain do; the ground's triangles wholly inside the
// rock are left out.
// The ground's normals are its heights' central differences, as the tiles take them, but at a
// vertex out of the rock beside a height inside it, which takes the one-sided difference toward its
// open side: the ground lowered under the wall is hidden, and its rise back to the meadow (3.4 to
// 4.4 m in from the coast) would tip the normal of the meadow's vertex at its crest to about 0.55
// up, which the material reads as a slope too steep for turf, drawing bare stone in a row along
// every cliff. The cut points keep the tiles' normals, so the ground and the tiles still meet
// without a seam.

import { meanCurvature } from './SurfaceNets.ts';
import { compactMesh } from './IslandSimplify.ts';
import { FLOOR_STEP } from './Bathymetry.ts';
import { cutGround, cutNormal, cutPoint, normalOf } from './SeabedTile.ts';
import type { HeightFn } from './WorldShapes.ts';
import type { MeshData, SDF } from './types.ts';

// how far (m) the wall's surface must rise over the ground to be drawn, and how far inside the
// rock a ground point must lie to count as buried
const STAND = 0.01;
// lattice cells round the owned ones whose triangles feed the curvature (SurfaceNets.ts `apron`)
const APRON = 3;

export interface GroundOptions {
	// the owned box's lattice cells [ i0, k0, i1, k1 ) on the FLOOR_STEP lattice
	own: readonly [ number, number, number, number ];
	// the ground's height (Bathymetry.ts `seabedFloor`, as the tiles sample it)
	height: HeightFn;
	// how far a point of the ground lies over the land's edge (SeabedTile.ts `landGround`)
	land: ( x: number, y: number, z: number ) => number;
	aoSdf: SDF;
	contactVisibility?: ( x: number, y: number, z: number, nx: number, ny: number, nz: number ) => number;
}

/** The owned triangles of the ground that take the land's material, with the island mesh's
 * attributes: the lattice cut along the land's edge as the tiles cut it (SeabedTile.ts
 * `cutGround`), less the triangles wholly inside the cliff's rock. */
export function groundMesh( sdf: SDF, { own, height, land, aoSdf, contactVisibility }: GroundOptions ): MeshData {

	const step = FLOOR_STEP;
	const i0 = own[ 0 ] - APRON, k0 = own[ 1 ] - APRON;
	const nx = own[ 2 ] - own[ 0 ] + 2 * APRON + 1, nz = own[ 3 ] - own[ 1 ] + 2 * APRON + 1;
	const n = nx * nz;
	// the heights with a point of apron, for central differences everywhere, as the tiles take them
	const mx = nx + 2, h = new Float64Array( mx * ( nz + 2 ) );
	for ( let k = 0; k < nz + 2; k ++ ) for ( let i = 0; i < mx; i ++ ) h[ k * mx + i ] = height( ( i0 + i - 1 ) * step, ( k0 + k - 1 ) * step );
	const lattice = new Float32Array( n * 3 ), over = new Float64Array( n );
	for ( let k = 0; k < nz; k ++ ) for ( let i = 0; i < nx; i ++ ) {

		const v = k * nx + i, x = ( i0 + i ) * step, z = ( k0 + k ) * step;
		lattice[ v * 3 ] = x; lattice[ v * 3 + 1 ] = h[ ( k + 1 ) * mx + i + 1 ]; lattice[ v * 3 + 2 ] = z;
		over[ v ] = land( x, lattice[ v * 3 + 1 ], z );

	}
	const { land: all, landCells, cuts } = cutGround( over, nx, nz, () => true );
	const total = n + cuts.length;
	const positions = new Float32Array( total * 3 ), normals = new Float32Array( total * 3 );
	positions.set( lattice );
	for ( let k = 0; k < nz; k ++ ) for ( let i = 0; i < nx; i ++ ) {

		const c = ( k + 1 ) * mx + i + 1;
		normalOf( normals, ( k * nx + i ) * 3, h[ c - 1 ], h[ c + 1 ], h[ c - mx ], h[ c + mx ] );

	}
	cuts.forEach( ( c, j ) => { cutPoint( lattice, c, positions, ( n + j ) * 3 ); cutNormal( normals, c, n + j ); } );
	// which heights lie inside the cliff's rock (the ground lowered under its wall), apron included,
	// at the lattice's own float32 positions
	const hidden = new Uint8Array( mx * ( nz + 2 ) );
	for ( let k = 0; k < nz + 2; k ++ ) for ( let i = 0; i < mx; i ++ ) {

		const c = k * mx + i;
		hidden[ c ] = sdf.rock!( Math.fround( ( i0 + i - 1 ) * step ), Math.fround( h[ c ] ), Math.fround( ( k0 + k - 1 ) * step ) ) < - STAND ? 1 : 0;

	}
	// A vertex out of the rock beside a height inside it takes its slope from its open side alone
	// (the header). The cut points keep the plain differences above, as the tiles give them.
	for ( let k = 0; k < nz; k ++ ) for ( let i = 0; i < nx; i ++ ) {

		const c = ( k + 1 ) * mx + i + 1;
		if ( hidden[ c ] || ! ( hidden[ c - 1 ] || hidden[ c + 1 ] || hidden[ c - mx ] || hidden[ c + mx ] ) ) continue;
		const open = ( a: number, b: number ) => hidden[ a ] && ! hidden[ b ] ? 2 * h[ c ] - h[ b ] : h[ a ];
		normalOf( normals, ( k * nx + i ) * 3, open( c - 1, c + 1 ), open( c + 1, c - 1 ), open( c - mx, c + mx ), open( c + mx, c - mx ) );

	}
	// the owned cells' triangles but those wholly inside the cliff's rock
	const buried = new Uint8Array( total );
	for ( let k = 0; k < nz; k ++ ) for ( let i = 0; i < nx; i ++ ) buried[ k * nx + i ] = hidden[ ( k + 1 ) * mx + i + 1 ];
	for ( let v = n; v < total; v ++ ) {

		const x = positions[ v * 3 ], y = positions[ v * 3 + 1 ], z = positions[ v * 3 + 2 ];
		buried[ v ] = sdf.rock!( x, y, z ) < - STAND ? 1 : 0;

	}
	const owned: number[] = [];
	for ( let t = 0; t < landCells.length; t ++ ) {

		const i = i0 + landCells[ t ] % ( nx - 1 ), k = k0 + Math.floor( landCells[ t ] / ( nx - 1 ) );
		const p = all[ t * 3 ], q = all[ t * 3 + 1 ], r = all[ t * 3 + 2 ];
		if ( i >= own[ 0 ] && i < own[ 2 ] && k >= own[ 1 ] && k < own[ 3 ] && ! ( buried[ p ] && buried[ q ] && buried[ r ] ) ) owned.push( p, q, r );

	}
	const curv = meanCurvature( positions, normals, new Uint32Array( all ) );
	const ao = new Float32Array( total ).fill( 1 ), tint = new Float32Array( total ).fill( 0.5 );
	const detail = new Float32Array( total * 4 ), detail2 = new Float32Array( total * 4 );
	const used = new Uint8Array( total );
	for ( const v of owned ) used[ v ] = 1;
	for ( let v = 0; v < total; v ++ ) {

		if ( ! used[ v ] ) continue;
		const x = positions[ v * 3 ], y = positions[ v * 3 + 1 ], z = positions[ v * 3 + 2 ];
		const gx = normals[ v * 3 ], gy = normals[ v * 3 + 1 ], gz = normals[ v * 3 + 2 ];
		// as SurfaceNets.ts bakes a vertex's occlusion
		const visible = contactVisibility?.( x, y, z, gx, gy, gz ) ?? 1;
		let occ = 0, w = 1;
		if ( visible > 0 ) for ( const h of [ 0.12, 0.3, 0.6, 1.1, 1.8 ] ) {

			occ += w * Math.max( h - aoSdf( x + gx * h, y + gy * h, z + gz * h ), 0 ) / h;
			w *= 0.62;

		}
		ao[ v ] = Math.min( Math.min( Math.max( 1 - occ * 0.42, 0 ), 1 ), visible );
		if ( sdf.tint ) tint[ v ] = sdf.tint( x - gx * 0.0625, y - gy * 0.0625, z - gz * 0.0625 );
		sdf.detail?.( x, y, z, detail, v * 4 );
		sdf.detail2?.( x, y, z, detail2, v * 4 );

	}
	return compactMesh( { positions, normals, ao, tint, curv, detail, detail2, indices: new Uint32Array( owned ) }, new Uint32Array( owned ) );

}

/** Which vertices of the solid's surface-nets mesh are the wall's rock the ground does not draw (a
 * triangle with one is the rock's: SurfaceNets.ts `keep`): those that rise STAND over the ground as
 * drawn (`ground`, Bathymetry.ts `floorAt`: on the steep ramp where the ground enters the rock the
 * lattice's triangles lie well under the height function) and lie on the wall (its rock's field is
 * the solid's there, or within `voxel` of it: the mesh rounds the corner where the wall meets the
 * ground over a cell). */
export function wallOverGround( sdf: SDF, ground: HeightFn, voxel: number ): ( x: number, y: number, z: number ) => boolean {

	const rock = sdf.rock!;
	return ( x, y, z ) => {

		const up = y - ground( x, z );
		return up > STAND && rock( x, y, z ) <= Math.max( up, voxel );

	};

}
