import { makeRockSDF } from './Stones.ts';
import { surfaceNets } from './SurfaceNets.ts';
import type { MeshData } from './types.ts';

// A loose piece of an outcrop on its own, for what is made of such pieces elsewhere.
//
// The game's heaps of gathered stone are made of it. The solid an outcrop's loose piece takes (Outcrops.ts, a piece: Stones.ts `makeRockSDF`), meshed
// as the outcrops' stones are (OutcropMesh.ts: dual contouring in every cell, so its joints and beds
// stay sharp, the normals from the solid). It is made well above the waves, where a stone's breaks
// are only blunted, and handed back centred on the origin. Its occlusion is left to whoever places
// it (`ao` is 1). Runs on the main thread, at its caller's load: a piece is meshed in a few
// milliseconds. Plain numbers and no three.js.

// a height well above the waves (Stones.ts WAVES), where the breaks keep their dry bevel
const DRY_Y = 20;

/** A loose piece of seed `seed`, `size` m across with its height `thickness` of that (an outcrop
 * piece's: Outcrops.ts OUTCROPS `pieceSize`, `thickness.piece`), meshed with cells of `voxel` m and
 * centred on the origin. */
export function looseStone( seed: number, size: number, thickness: number, voxel: number ): MeshData {

	// (an outcrop's stone is twice its `s` across: Outcrops.ts WIDTH)
	const s = size / 2, sy = s * thickness;
	const rock = makeRockSDF( { x: 0, z: 0, s, sy, y: DRY_Y, floor: DRY_Y - sy, rot: 0, seed } );
	const R = s * 1.25 * 1.6 + 0.08, Ry = sy * 1.6 + 0.08;
	const m = surfaceNets( rock, { min: [ - R, DRY_Y - Ry, - R ], max: [ R, DRY_Y + Ry, R ], voxel, normalStep: voxel * 0.15, sharpen: () => true, ao: false } );
	let lo = Infinity, hi = - Infinity;
	for ( let i = 1; i < m.positions.length; i += 3 ) {

		lo = Math.min( lo, m.positions[ i ] );
		hi = Math.max( hi, m.positions[ i ] );

	}
	for ( let i = 1; i < m.positions.length; i += 3 ) m.positions[ i ] -= ( lo + hi ) / 2;
	return m;

}
