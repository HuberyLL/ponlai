import { SEA_LEVEL } from '../../world/ChunkDerived.ts';
import type { SeaHabitat } from '../SeaHabitat.ts';
import type { Breeze } from './Flight.ts';

// The air the seabirds fly in, from the land.
//
// It knows how high the ground and what stands on it reach, where the coast lies round the island,
// and the wind.
//
// Everything a bird's route or goal is chosen from is a function of the land, read once at load:
// the island's centre and the coast's length (SeaHabitat.ts), the coast along rays from the centre
// (`edge`: on each ray the farthest land within three radii, as SwimPath.ts `ring` finds it), and
// the top of the bamboo's crowns over a lattice (`standOver`), so a bird keeps clear of the groves
// and flies low over the open meadow, the beach and the sea. Nothing is placed by hand: a goal is a
// ray's angle and an offset from the coast along it (`around`), so the routes follow the island's
// own shape and their number follows the coast's length (Birds.ts).
//
// The wind is the weather's mean wind (its level's speed, its heading), set each frame and held
// through the frame's steps; it changes only when the weather does, as a function of the scene's
// weather and not of the frames.

// the rays round the island the coast is found along
const RAYS = 720;
// the lattice of the crowns' tops (m), and how far round a cell (cells) a crown reaches over it
const CROWN_CELL = 4, CROWN_REACH = 1;

/** A culm as the bamboo places it (world/BambooGroves.ts `CulmSite`): its foot and height (m). */
export interface Culm { x: number; y: number; z: number; height: number }

export class BirdAir {

	/** The island's centre and its outline's mean radius (m). */
	readonly centre: { x: number; z: number; radius: number };
	/** The coast's length (m). */
	readonly coastLength: number;
	/** The wind, the weather's mean wind (`Birds.update`). */
	readonly wind: Breeze = { x: 0, z: 0 };
	private readonly heightAt: ( x: number, z: number ) => number;
	private readonly habitat: SeaHabitat;
	// the coast's distance from the centre along each ray (m)
	private readonly edges = new Float64Array( RAYS );
	// the crowns' tops (m; -Infinity where none) over a lattice from ( x0, z0 )
	private crowns = new Float32Array( 0 );
	private crownN = { x0: 0, z0: 0, nx: 0, nz: 0 };

	/** `heightAt`: the land's top (m). */
	constructor( heightAt: ( x: number, z: number ) => number, habitat: SeaHabitat ) {

		this.heightAt = heightAt;
		this.habitat = habitat;
		this.centre = habitat.centre;
		this.coastLength = habitat.coastLength;
		const c = this.centre, reach = c.radius * 3 + 40;
		for ( let k = 0; k < RAYS; k ++ ) {

			const a = k / RAYS * Math.PI * 2, dx = Math.cos( a ), dz = Math.sin( a );
			let edge = 0;
			for ( let r = 0; r < reach; r += 1 ) if ( habitat.coast( c.x + dx * r, c.z + dz * r ) < 0 ) edge = r;
			this.edges[ k ] = edge;

		}

	}

	/** The bamboo's culms, whose crowns the birds keep clear of. */
	standOver( culms: readonly Culm[] ): void {

		if ( culms.length === 0 ) return;
		let x0 = Infinity, z0 = Infinity, x1 = - Infinity, z1 = - Infinity;
		for ( const c of culms ) {

			x0 = Math.min( x0, c.x ); x1 = Math.max( x1, c.x ); z0 = Math.min( z0, c.z ); z1 = Math.max( z1, c.z );

		}
		x0 -= CROWN_CELL * ( CROWN_REACH + 1 ); z0 -= CROWN_CELL * ( CROWN_REACH + 1 );
		const nx = Math.ceil( ( x1 - x0 ) / CROWN_CELL ) + CROWN_REACH + 2, nz = Math.ceil( ( z1 - z0 ) / CROWN_CELL ) + CROWN_REACH + 2;
		const tops = new Float32Array( nx * nz ).fill( - Infinity );
		for ( const c of culms ) {

			const i = Math.floor( ( c.x - x0 ) / CROWN_CELL ), j = Math.floor( ( c.z - z0 ) / CROWN_CELL ), k = j * nx + i;
			tops[ k ] = Math.max( tops[ k ], c.y + c.height );

		}
		// each cell takes the tops of the cells round it: a crown spreads past its culm's cell
		const out = new Float32Array( nx * nz ).fill( - Infinity );
		for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

			let top = - Infinity;
			for ( let b = Math.max( 0, j - CROWN_REACH ); b <= Math.min( nz - 1, j + CROWN_REACH ); b ++ ) for ( let a = Math.max( 0, i - CROWN_REACH ); a <= Math.min( nx - 1, i + CROWN_REACH ); a ++ ) top = Math.max( top, tops[ b * nx + a ] );
			out[ j * nx + i ] = top;

		}
		this.crowns = out;
		this.crownN = { x0, z0, nx, nz };

	}

	/** The ground's height or the sea's (m). */
	ground( x: number, z: number ): number {

		return Math.max( this.heightAt( x, z ), SEA_LEVEL );

	}

	/** The top of what stands at ( x, z ) (m): the ground, the sea or the bamboo's crowns. */
	top( x: number, z: number ): number {

		const g = this.ground( x, z ), { x0, z0, nx, nz } = this.crownN;
		const i = Math.floor( ( x - x0 ) / CROWN_CELL ), j = Math.floor( ( z - z0 ) / CROWN_CELL );
		if ( i < 0 || j < 0 || i >= nx || j >= nz ) return g;
		return Math.max( g, this.crowns[ j * nx + i ] );

	}

	/** Whether ( x, z ) is land. */
	land( x: number, z: number ): boolean {

		return this.habitat.coast( x, z ) < 0;

	}

	/** The signed distance from the coast (m, > 0 at sea). */
	coast( x: number, z: number ): number {

		return this.habitat.coast( x, z );

	}

	/** The coast's distance from the centre along the ray at `angle` (rad, atan2( z, x )), m. */
	edge( angle: number ): number {

		const u = ( ( angle / ( Math.PI * 2 ) ) % 1 + 1 ) % 1 * RAYS, k = Math.floor( u ), f = u - k;
		return this.edges[ k % RAYS ] * ( 1 - f ) + this.edges[ ( k + 1 ) % RAYS ] * f;

	}

	/** The point `off` metres past the coast (inland where negative) on the ray at `angle`, into
	 * `out`. */
	around( angle: number, off: number, out: { x: number; z: number } ): { x: number; z: number } {

		const r = Math.max( 0, this.edge( angle ) + off ), c = this.centre;
		out.x = c.x + Math.cos( angle ) * r;
		out.z = c.z + Math.sin( angle ) * r;
		return out;

	}

	/** The angle of ( x, z ) round the island's centre (rad, atan2( z, x )). */
	angleOf( x: number, z: number ): number {

		return Math.atan2( z - this.centre.z, x - this.centre.x );

	}

}
