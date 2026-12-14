import { hash3i, noise3 } from '../../render/data.ts';
import type { Outcrop } from './Outcrops.ts';
import { boundedSceneField, contactVisibilitySampler, type SolidBounds } from './SkyOcclusion.ts';
import { makeRockSDF } from './Stones.ts';
import { surfaceNets } from './SurfaceNets.ts';
import type { MeshData, SDF } from './types.ts';
import { landHeight, type Footprint } from './WorldShapes.ts';

// The outcrops' stones as meshes, each on its own, made with the land in the world's worker.
//
// Each stone of the outcrops (Outcrops.ts) is meshed on its own from its solid (Stones.ts
// `makeRockSDF`), as the sea's stones are (Chunks.ts): dual contouring in every cell, so its joints
// and beds stay sharp, with its voxel by its size. What the cliff's rock material reads
// (TerrainMaterial.ts, kind 'cliff' without the meadow's detail) is baked per vertex: the normals,
// the occlusion, the curvature and a tint. The occlusion is the stone's own and the ground's under
// it (the land's height, WorldShapes.ts `landHeight`), never another stone's: a stone gathered
// leaves no shade on the others, and no stone's shade is baked into the ground, which it would
// keep once the stone is gone. An outcrop's stones share its tint (one rock), each a little apart
// by a low noise: the darker fifth of the cliff material's range, as the cliff's stone is dark
// (docs/design/island.md, The cliffs), where the range's middle read pale out on the meadow.
// The meshes are merged in the roster's order (the outcrops in their order, each outcrop's stones in
// the order they go), with each stone's range of indices (`ranges`: its first index and its count),
// so the island's view hides any of them by leaving its range out (ResourceView.ts). The land's job
// makes them after its placement (chunkWorker.ts `buildLand`), so they are cached with the land's
// record. Plain numbers and no three.js.

/** The outcrops' stones merged, and each stone's first index and index count (two per stone, in
 * the order of `outcrops` and their stones). */
export interface OutcropMeshes { mesh: MeshData; ranges: Uint32Array }

// a stone's cells all take dual contouring (Stones.ts: its planes meet at edges, which it reads by)
const sharp = () => true;

/** The meshes of `outcrops`' stones on the footprint `fp` (see the header). */
export function meshOutcrops( outcrops: readonly Outcrop[], fp: Footprint ): OutcropMeshes {

	const parts: MeshData[] = [];
	for ( const o of outcrops ) {

		const tint = 0.2 * hash3i( o.i, o.j, 9311 );
		for ( const st of o.stones ) {

			const r = st.rock, rock = makeRockSDF( r );
			rock.tint = ( x, y, z ) => Math.min( 1, Math.max( 0, tint + noise3( x * 0.5, y * 0.4, z * 0.5 ) * 0.06 + ( hash3i( r.seed, 3, 7 ) - 0.5 ) * 0.08 ) );
			const Rx = r.s * 1.25 * 1.6 + 0.08, Ry = r.sy * 1.6 + 0.08;
			const min = [ r.x - Rx, Math.min( r.floor - 0.3, r.y - Ry ), r.z - Rx ], max = [ r.x + Rx, r.y + Ry, r.z + Rx ];
			// the ground under the stone, as a solid: what shades the stone's foot (the land's height
			// on a fine grid round it, read bilinear: the shade's probes read it many times a vertex)
			const ground = groundNear( fp, min[ 0 ] - GROUND_PAD, min[ 2 ] - GROUND_PAD, max[ 0 ] + GROUND_PAD, max[ 2 ] + GROUND_PAD );
			const solids: SolidBounds[] = [ { field: rock, min, max }, { field: ground, min: [ min[ 0 ] - GROUND_PAD, min[ 1 ] - 1, min[ 2 ] - GROUND_PAD ], max: [ max[ 0 ] + GROUND_PAD, max[ 1 ], max[ 2 ] + GROUND_PAD ] } ];
			const voxel = Math.max( 0.03, Math.min( 0.11, r.s * 0.16 ) );
			parts.push( surfaceNets( rock, {
				min, max, voxel, normalStep: voxel * 0.15, sharpen: sharp,
				aoSdf: boundedSceneField( solids ), contactVisibility: contactVisibilitySampler( solids, rock ),
			} ) );

		}

	}
	const ranges = new Uint32Array( parts.length * 2 );
	let first = 0;
	parts.forEach( ( p, k ) => {

		ranges[ k * 2 ] = first;
		ranges[ k * 2 + 1 ] = p.indices.length;
		first += p.indices.length;

	} );
	return { mesh: merge( parts ), ranges };

}

// How far round a stone's bounds the ground's solid reaches (m: past the shade's probes, 1.8 m),
// and its grid's cell (m).
const GROUND_PAD = 2, GROUND_CELL = 0.1;

// The ground over [ x0, x1 ] x [ z0, z1 ] as a solid (its distance along y), from the land's height
// on a grid of GROUND_CELL anchored to the world, read bilinear; beyond the grid it continues its
// edge.
function groundNear( fp: Footprint, x0: number, z0: number, x1: number, z1: number ): SDF {

	const i0 = Math.floor( x0 / GROUND_CELL ), j0 = Math.floor( z0 / GROUND_CELL );
	const nx = Math.ceil( x1 / GROUND_CELL ) - i0 + 1, nz = Math.ceil( z1 / GROUND_CELL ) - j0 + 1;
	const h = new Float64Array( nx * nz );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) h[ j * nx + i ] = landHeight( fp, ( i0 + i ) * GROUND_CELL, ( j0 + j ) * GROUND_CELL );
	return ( x, y, z ) => {

		const fx = Math.min( Math.max( x / GROUND_CELL - i0, 0 ), nx - 1.000001 ), fz = Math.min( Math.max( z / GROUND_CELL - j0, 0 ), nz - 1.000001 );
		const i = Math.floor( fx ), j = Math.floor( fz ), tx = fx - i, tz = fz - j, k = j * nx + i;
		const a = h[ k ] + ( h[ k + 1 ] - h[ k ] ) * tx, b = h[ k + nx ] + ( h[ k + nx + 1 ] - h[ k + nx ] ) * tx;
		return y - ( a + ( b - a ) * tz );

	};

}

// Meshes concatenated in order, one index space.
function merge( parts: MeshData[] ): MeshData {

	let nv = 0, ni = 0;
	for ( const p of parts ) { nv += p.positions.length / 3; ni += p.indices.length; }
	const out: MeshData = {
		positions: new Float32Array( nv * 3 ), normals: new Float32Array( nv * 3 ), ao: new Float32Array( nv ),
		tint: new Float32Array( nv ), curv: new Float32Array( nv ), indices: new Uint32Array( ni ),
	};
	let ov = 0, oi = 0;
	for ( const p of parts ) {

		out.positions.set( p.positions, ov * 3 );
		out.normals.set( p.normals, ov * 3 );
		out.ao.set( p.ao, ov );
		out.tint.set( p.tint, ov );
		out.curv.set( p.curv, ov );
		for ( let k = 0; k < p.indices.length; k ++ ) out.indices[ oi + k ] = p.indices[ k ] + ov;
		ov += p.positions.length / 3;
		oi += p.indices.length;

	}
	return out;

}
