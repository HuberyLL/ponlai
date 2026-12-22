import { hash3i, noise3 } from '../../../render/data.ts';
import { boundedSceneField, contactVisibilitySampler, type SolidBounds } from '../../world/SkyOcclusion.ts';
import { makeRockSDF } from '../../world/Stones.ts';
import { mergeMeshes, surfaceNets } from '../../world/SurfaceNets.ts';
import type { MeshData, Rock, SDF } from '../../world/types.ts';
import { landHeight, type Footprint } from '../../world/WorldShapes.ts';
import { WIDTH, type Outcrop } from './Place.ts';

// The outcrops' stones as meshes, made with the land in the world's worker and cached with it.
//
// What the rock's material reads is baked per vertex: the normals, the occlusion, the curvature and a
// tint. The occlusion is the stone's own and the ground's under it, never another stone's, and no
// stone's shade is baked into the ground: a stone gathered leaves none behind. An outcrop's stones
// share its tint, each a little apart, in the darker fifth of the cliff material's range: its middle
// read pale out on the meadow. Plain numbers and no three.js.

/** The outcrops' stones as one mesh, and each stone's first index and index count in it (two per
 * stone, in the order of the outcrops and their stones), so any of them can be left out (Draw.ts). */
export interface OutcropMeshes { mesh: MeshData; ranges: Uint32Array }

// how a stone is meshed at a voxel: every cell by dual contouring, as it reads by the edges its
// planes meet at
const cells = ( voxel: number ) => ( { voxel, normalStep: voxel * 0.15, sharpen: () => true } );
// how far a stone's solid reaches from its middle, across and up (m)
const reachOf = ( { s, sy }: Pick<Rock, 's' | 'sy'> ) => [ s * 1.25 * 1.6 + 0.08, sy * 1.6 + 0.08 ];

/** The meshes of `outcrops`' stones on the footprint `fp`. */
export function meshOutcrops( outcrops: readonly Outcrop[], fp: Footprint ): OutcropMeshes {

	const parts: MeshData[] = [];
	for ( const o of outcrops ) {

		const tint = 0.2 * hash3i( o.i, o.j, 9311 );
		for ( const st of o.stones ) {

			const r = st.rock, rock = makeRockSDF( r );
			rock.tint = ( x, y, z ) => Math.min( 1, Math.max( 0, tint + noise3( x * 0.5, y * 0.4, z * 0.5 ) * 0.06 + ( hash3i( r.seed, 3, 7 ) - 0.5 ) * 0.08 ) );
			const [ Rx, Ry ] = reachOf( r );
			const min = [ r.x - Rx, Math.min( r.floor - 0.3, r.y - Ry ), r.z - Rx ], max = [ r.x + Rx, r.y + Ry, r.z + Rx ];
			// the ground under the stone, as a solid: what shades the stone's foot (the land's height
			// on a fine grid round it, read bilinear: the shade's probes read it many times a vertex)
			const ground = groundNear( fp, min[ 0 ] - GROUND_PAD, min[ 2 ] - GROUND_PAD, max[ 0 ] + GROUND_PAD, max[ 2 ] + GROUND_PAD );
			const solids: SolidBounds[] = [ { field: rock, min, max }, { field: ground, min: [ min[ 0 ] - GROUND_PAD, min[ 1 ] - 1, min[ 2 ] - GROUND_PAD ], max: [ max[ 0 ] + GROUND_PAD, max[ 1 ], max[ 2 ] + GROUND_PAD ] } ];
			parts.push( surfaceNets( rock, {
				min, max, ...cells( Math.max( 0.03, Math.min( 0.11, r.s * 0.16 ) ) ),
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
	return { mesh: mergeMeshes( parts ), ranges };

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

// a height well above the waves (world/Stones.ts WAVES), where the breaks keep their dry bevel
const DRY_Y = 20;

/** A loose piece on its own, for what is made of such pieces elsewhere (the game's heaps of stone): of
 * seed `seed`, `size` m across with its height `thickness` of that, meshed with cells of `voxel` m and
 * centred on the origin, without occlusion. Takes a few milliseconds. */
export function looseStone( seed: number, size: number, thickness: number, voxel: number ): MeshData {

	const s = size / WIDTH, sy = s * thickness, [ R, Ry ] = reachOf( { s, sy } );
	const rock = makeRockSDF( { x: 0, z: 0, s, sy, y: DRY_Y, floor: DRY_Y - sy, rot: 0, seed } );
	const m = surfaceNets( rock, { min: [ - R, DRY_Y - Ry, - R ], max: [ R, DRY_Y + Ry, R ], ...cells( voxel ), ao: false } );
	let lo = Infinity, hi = - Infinity;
	for ( let i = 1; i < m.positions.length; i += 3 ) {

		lo = Math.min( lo, m.positions[ i ] );
		hi = Math.max( hi, m.positions[ i ] );

	}
	for ( let i = 1; i < m.positions.length; i += 3 ) m.positions[ i ] -= ( lo + hi ) / 2;
	return m;

}
