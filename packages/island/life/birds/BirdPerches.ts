import { hash3i } from '../../../render/data.ts';
import { SEA_LEVEL } from '../../world/ChunkDerived.ts';
import type { BirdAir } from './BirdAir.ts';

// Where the seabirds stand: perches along the coast, from the land.
//
// Tidewater's birds perch on its pier's rails, its huts' ridges and its boat, and loaf on its beach.
// This island has none of those built things, so its perches come from the land alone (rule 5): one
// in each GAP metres of the coast, at an angle hashed within its cell round the island's centre, the
// first spot inland from the coast along that ray (BirdAir.ts `edge`) that is mostly dry (DRY metres
// over the still sea, on the beach's face above the setup and most waves' run-up, render's Surf.ts
// `runup`: the bamboo grows to the berm's top, so a perch above the berm is rare, and gulls loaf on
// the face, where the biggest waves wet their feet), level (its ground within LEVEL metres over a
// stride round it), open to the sky (no crown within CANOPY metres of it, a bamboo culm's by its foot:
// BirdAir.ts `open`) and has a way off: out to sea (BirdAir.ts `seaward`), what stands over the
// ground (the crowns' lattice a flight keeps clear of, BirdAir.ts `top`) stays under a climb of
// CLIMB from FROM to OUT metres out, along it and FAN either side, so a bird leaving it within that
// fan never meets a crown. A perch no
// INLAND metres in from the coast finds is none. A perch under SAND metres over the sea is on the
// beach (`sand`), where a loafing gull keeps a wider berth from people; higher ones are rock
// (`rock`), the top of a cliff or a bank; the pelicans rest only on what lies under REST metres.
// Each perch keeps which bird holds it (none: -1), so two birds never share one; the birds' starts
// clear it.

// a perch in each GAP metres of the coast; the least height over the sea of a dry spot, the most
// its ground may vary over the stride round it, and the most it lies inland of the coast (m)
const GAP = 9, DRY = 0.5, LEVEL = 0.3, STRIDE = 0.6, INLAND = 14;
// the beach's spots lie under SAND, the pelicans' under REST (m over the sea)
const SAND = 3, REST = 6;
// a take-off's way off: from where and how far it is checked (m: the take-off's first metres are
// clear by the culms' distance, CANOPY, which the crowns' coarser lattice would close) and the climb
// (rise over run) it must clear, along its way off and FAN either side of it (rad)
const FROM = 4, OUT = 14, CLIMB = 0.45;
/** How far either side of a perch's way off a take-off may turn (rad), all of it clear. */
export const FAN = 0.6;
const SALT_PERCH = 0x9e7c;
/** How far a perch keeps from every crown (m): from a bamboo culm's foot, about its crown's reach. */
export const CANOPY = 3;

/** A perch: where a bird stands on it (its feet, m), its kind, which birds take it, a turn of its
 * own from facing into the wind (rad), its way off out to sea (unit x, z) and the bird that holds it
 * (-1: none). */
export interface Perch {
	readonly x: number; readonly y: number; readonly z: number;
	readonly kind: 'sand' | 'rock';
	readonly pelican: boolean;
	readonly jitter: number;
	readonly out: { readonly x: number; readonly z: number };
	bird: number;
}

/** The perches round the island `air` lies over (the header), after its crowns are known. */
export function findPerches( air: BirdAir ): Perch[] {

	const out: Perch[] = [], n = Math.max( 8, Math.round( air.coastLength / GAP ) ), c = air.centre;
	for ( let k = 0; k < n; k ++ ) {

		const angle = ( k + 0.15 + 0.7 * hash3i( k, 0, SALT_PERCH ) ) / n * Math.PI * 2;
		const dx = Math.cos( angle ), dz = Math.sin( angle ), edge = air.edge( angle );
		for ( let d = 0; d <= INLAND; d += 0.25 ) {

			const r = edge - d, x = c.x + dx * r, z = c.z + dz * r;
			const y = air.ground( x, z );
			if ( y < SEA_LEVEL + DRY || ! air.open( x, z, CANOPY ) ) continue;
			let level = true;
			for ( let j = 0; j < 8 && level; j ++ ) {

				const a = j / 8 * Math.PI * 2;
				level = Math.abs( air.ground( x + Math.cos( a ) * STRIDE, z + Math.sin( a ) * STRIDE ) - y ) < LEVEL;

			}
			if ( ! level ) continue;
			const way = air.seaward( x, z, { x: 0, z: 0 } ), heading = Math.atan2( way.x, way.z );
			let clear = true;
			for ( const turn of [ - FAN, 0, FAN ] ) {

				const ux = Math.sin( heading + turn ), uz = Math.cos( heading + turn );
				for ( let s = FROM; s <= OUT && clear; s += 1 ) clear = air.top( x + ux * s, z + uz * s ) <= y + s * CLIMB;

			}
			if ( ! clear ) continue;
			const kind = y < SEA_LEVEL + SAND ? 'sand' : 'rock';
			out.push( { x, y, z, kind, pelican: y < SEA_LEVEL + REST, jitter: ( hash3i( k, 1, SALT_PERCH ) - 0.5 ) * 0.8, out: way, bird: - 1 } );
			break;

		}

	}
	return out;

}
