// The ground as a heightfield mesh, and the cliff's mesh cut to where its rock stands over it.
//
// Experiment: the island's surface as two meshes split by what they are, not by height. The ground
// (the height map's solid top, `SDF.top`) is a heightfield on the world's GROUND_STEP lattice over
// every column; the cliff's wall is the surface-nets mesh of the whole solid, kept only where the
// wall stands at all (`SDF.walled`) and its rock rises over the ground. The ground runs on under the
// wall's rock, lowered there (WorldShapes.ts `groundUnderWall`), so the two meet where the rock enters
// the ground, as a rock mesh set into terrain does.
//
// Both carry the island mesh's attributes, from the same SDF and with the same probes
// (SurfaceNets.ts), so the material draws them alike.

import { meanCurvature } from './SurfaceNets.ts';
import { compactMesh } from './IslandSimplify.ts';
import type { MeshData, SDF } from './types.ts';

/** The ground's lattice (m), exact in binary. */
export const GROUND_STEP = 0.25;
// how far (m) the wall's surface must rise over the ground to be drawn
const STAND = 0.01;
// lattice cells round the owned ones whose triangles feed the curvature (SurfaceNets.ts `apron`)
const APRON = 3;

export interface GroundOptions {
	// the owned 16 m box's lattice cells [ i0, k0, i1, k1 ) on the GROUND_STEP lattice
	own: readonly [ number, number, number, number ];
	aoSdf: SDF;
	contactVisibility?: ( x: number, y: number, z: number, nx: number, ny: number, nz: number ) => number;
	// columns whose ground lies under this (m) draw nothing
	bottom: number;
}

/** The ground's heightfield over the owned cells, with the island mesh's attributes. */
export function groundMesh( sdf: SDF, { own, aoSdf, contactVisibility, bottom }: GroundOptions ): MeshData {

	const top = sdf.top!;
	const step = GROUND_STEP;
	const i0 = own[ 0 ] - APRON, k0 = own[ 1 ] - APRON;
	const nx = own[ 2 ] - own[ 0 ] + 2 * APRON + 1, nz = own[ 3 ] - own[ 1 ] + 2 * APRON + 1;
	const n = nx * nz;
	const positions = new Float32Array( n * 3 ), normals = new Float32Array( n * 3 );
	for ( let k = 0; k < nz; k ++ ) for ( let i = 0; i < nx; i ++ ) {

		const v = k * nx + i, x = ( i0 + i ) * step, z = ( k0 + k ) * step;
		positions[ v * 3 ] = x; positions[ v * 3 + 1 ] = top( x, z ); positions[ v * 3 + 2 ] = z;

	}
	// the normals from the heights' central differences (the apron's edge, one-sided)
	for ( let k = 0; k < nz; k ++ ) for ( let i = 0; i < nx; i ++ ) {

		const h = ( a: number, b: number ) => positions[ ( Math.min( nz - 1, Math.max( 0, b ) ) * nx + Math.min( nx - 1, Math.max( 0, a ) ) ) * 3 + 1 ];
		const gx = ( h( i - 1, k ) - h( i + 1, k ) ) / ( 2 * step ), gz = ( h( i, k - 1 ) - h( i, k + 1 ) ) / ( 2 * step );
		const l = Math.hypot( gx, 1, gz ), v = k * nx + i;
		normals[ v * 3 ] = gx / l; normals[ v * 3 + 1 ] = 1 / l; normals[ v * 3 + 2 ] = gz / l;

	}
	// which points are hidden: under `bottom`, or inside the cliff's rock (the ground lowered under
	// its wall); a triangle with all three hidden draws nothing
	const buried = new Uint8Array( n );
	for ( let v = 0; v < n; v ++ ) {

		const x = positions[ v * 3 ], y = positions[ v * 3 + 1 ], z = positions[ v * 3 + 2 ];
		buried[ v ] = y < bottom || sdf.walled!( x, z ) && sdf( x, y, z ) < - STAND ? 1 : 0;

	}
	// two triangles a cell, split by the diagonal from ( i + 1, k ) to ( i, k + 1 ), as the floor's
	// tiles
	const all: number[] = [], owned: number[] = [];
	for ( let k = 0; k < nz - 1; k ++ ) for ( let i = 0; i < nx - 1; i ++ ) {

		const a = k * nx + i, b = a + 1, c = a + nx, d = c + 1;
		const ci = i0 + i, ck = k0 + k;
		const mine = ci >= own[ 0 ] && ci < own[ 2 ] && ck >= own[ 1 ] && ck < own[ 3 ];
		for ( const tri of [ [ a, c, b ], [ b, c, d ] ] ) {

			all.push( ...tri );
			if ( mine && ! ( buried[ tri[ 0 ] ] && buried[ tri[ 1 ] ] && buried[ tri[ 2 ] ] ) ) owned.push( ...tri );

		}

	}
	const curv = meanCurvature( positions, normals, new Uint32Array( all ) );
	const ao = new Float32Array( n ).fill( 1 ), tint = new Float32Array( n ).fill( 0.5 );
	const detail = new Float32Array( n * 4 ), detail2 = new Float32Array( n * 4 );
	const used = new Uint8Array( n );
	for ( const v of owned ) used[ v ] = 1;
	for ( let v = 0; v < n; v ++ ) {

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

/** The triangles of the solid's surface-nets mesh where the cliff's wall stands and a corner rises
 * STAND over the ground: the rock the ground does not draw. */
export function wallOverGround( sdf: SDF, mesh: MeshData ): MeshData {

	const top = sdf.top!, walled = sdf.walled!;
	const p = mesh.positions, idx = mesh.indices;
	const over = new Uint8Array( p.length / 3 );
	for ( let v = 0; v < over.length; v ++ ) {

		const x = p[ v * 3 ], z = p[ v * 3 + 2 ];
		over[ v ] = walled( x, z ) && p[ v * 3 + 1 ] > top( x, z ) + STAND ? 1 : 0;

	}
	const kept: number[] = [];
	for ( let t = 0; t < idx.length; t += 3 ) {

		const a = idx[ t ], b = idx[ t + 1 ], c = idx[ t + 2 ];
		if ( over[ a ] || over[ b ] || over[ c ] ) kept.push( a, b, c );

	}
	return compactMesh( mesh, new Uint32Array( kept ) );

}
