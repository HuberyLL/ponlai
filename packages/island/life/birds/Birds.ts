import * as THREE from 'three/webgpu';
import { BIRD, SPECIES, type BirdKind } from './BirdShapes.ts';
import { createPose, groundPose, setHead, setWings, flapWings, tuckLegs, standHeight, storePrevious, qYawPitchRoll, type Pose } from './BirdPose.ts';
import { BirdBatch } from './BirdBatch.ts';
import { FLIGHT } from './Flight.ts';
import { SEA_LEVEL } from '../../world/ChunkDerived.ts';

// The seabirds of the island's coast, tidewater's (4811ba4) in their real colours.
//
// They are laughing gulls, royal terns, brown pelicans, magnificent frigatebirds and sanderlings.
//
// They are drawn at the island's scale, larger than life as the sea's creatures are, so that the
// island view, which looks down from tens of metres, does not lose them: `SCALE` over tidewater's
// model (BirdShapes.ts), by the rule in docs/design/life-and-islanders.md (The coast's birds).
//
// The birds are on only with the URL option `birds=on` (IslandSettings.ts): off, nothing of them is
// built. So far they stand and glide in a fixed lineup placed by a debug handle (`lineup`), for
// comparing sizes and checking the draw; their flight and behaviour come next. A lineup is a still
// pose: its previous pose is its pose, it is the same on every frame and every load, and no tier
// changes its cost (it is not a registered plant kind, light or pass). A scene jump takes it away
// (`reset`), since a fresh load has none.

/** The drawn scale over tidewater's model, per species, from the species' largest length (the
 * laughing gull 0.46 m, the royal tern 0.50 m, the brown pelican 1.37 m, the magnificent
 * frigatebird 1.14 m, the sanderling 0.20 m): the pelican and the frigatebird at it, the gull and
 * the tern a third longer, the sanderling twice it. */
export const SCALE: Readonly<Record<BirdKind, number>> = {
	[ BIRD.GULL ]: 0.46 / 0.42 * 4 / 3,
	[ BIRD.TERN ]: 0.50 / 0.47 * 4 / 3,
	[ BIRD.PELICAN ]: 1.37 / 1.25,
	[ BIRD.FRIGATE ]: 1.14 / 1.0,
	[ BIRD.SANDERLING ]: 0.20 / 0.2 * 2,
};

// the lineup: each species with its seeds (the plumage's variants: BirdMaterial.ts)
const LINEUP: readonly { kind: BirdKind; seeds: readonly number[] }[] = [
	{ kind: BIRD.GULL, seeds: [ 0.2, 0.7 ] },
	{ kind: BIRD.TERN, seeds: [ 0.3 ] },
	{ kind: BIRD.PELICAN, seeds: [ 0.2, 0.7 ] },
	{ kind: BIRD.FRIGATE, seeds: [ 0.2, 0.6, 0.9 ] },
	{ kind: BIRD.SANDERLING, seeds: [ 0.3, 0.6 ] },
];
// the most birds drawn
const CAPACITY = 256;

const _q: [ number, number, number, number ] = [ 0, 0, 0, 1 ];

export class Birds {

	readonly batch: BirdBatch;
	private readonly heightAt: ( x: number, z: number ) => number;
	private poses: Pose[] = [];

	/** `heightAt`: the land's top (m). */
	constructor( heightAt: ( x: number, z: number ) => number ) {

		this.heightAt = heightAt;
		this.batch = new BirdBatch( CAPACITY );

	}

	get mesh(): THREE.Mesh {

		return this.batch.mesh;

	}

	/** Places every species in a row from ( x, z ) along `heading` (rad, from +z toward +x),
	 * standing on the land, and the same row gliding `above` metres over the land or the sea,
	 * `side` metres to the row's left. A debug handle: replaces any lineup before it. */
	lineup( x: number, z: number, heading = Math.PI / 2, above = 3, side = 2.5 ): void {

		this.poses = [];
		const ax = Math.sin( heading ), az = Math.cos( heading );
		// to the row's left (seen along it)
		const lx = az, lz = - ax;
		let along = 0;
		for ( const { kind, seeds } of LINEUP ) {

			const sp = SPECIES[ kind ], scale = SCALE[ kind ];
			const gap = Math.max( sp.span, sp.length ) * scale * 0.35;
			for ( const seed of seeds ) {

				along += gap;
				// standing, facing along the row
				const sx = x + ax * along, sz = z + az * along;
				const P = createPose( kind, seed );
				P.scale = scale;
				const pelican = kind === BIRD.PELICAN;
				groundPose( P, sx, this.heightAt( sx, sz ), sz, heading, pelican ? 0.12 : kind === BIRD.SANDERLING ? 0.04 : 0.24, standHeight( sp ) * ( pelican ? 0.92 : 1 ) * scale, 0, 0, 0 );
				const L = sp.length;
				setHead( P, 0.35, pelican ? 0.75 : - 0.12, 0, ( pelican ? - 0.02 : 0.03 ) * L, ( pelican ? - 0.04 : 0.01 ) * L );
				P.fold = 1;
				setWings( P, 0.2, 0, 0.1, 0.5, 0.6, 0.1 );
				P.tailPitch = 0.12; P.tailSpread = 0.9;
				storePrevious( P );
				this.poses.push( P );

				// gliding over it, level, its legs tucked
				const fx = sx + lx * side, fz = sz + lz * side;
				const F = createPose( kind, seed );
				F.scale = scale;
				F.pos[ 0 ] = fx; F.pos[ 1 ] = Math.max( this.heightAt( fx, fz ), SEA_LEVEL ) + above; F.pos[ 2 ] = fz;
				qYawPitchRoll( _q, heading, 0, 0 );
				F.q[ 0 ] = _q[ 0 ]; F.q[ 1 ] = _q[ 1 ]; F.q[ 2 ] = _q[ 2 ]; F.q[ 3 ] = _q[ 3 ];
				flapWings( F, FLIGHT[ kind ].glide, Math.PI / 2, 0 );
				F.tailSpread = kind === BIRD.FRIGATE ? 1.8 : 1;
				setHead( F, 0, 0 );
				tuckLegs( F );
				storePrevious( F );
				this.poses.push( F );
				along += gap;

			}

		}

	}

	/** Takes the lineup away. */
	clearLineup(): void {

		this.poses = [];

	}

	/** Returns to a fresh load's birds (the scene jump): none yet. */
	reset(): void {

		this.clearLineup();

	}

	/** Writes the frame's birds. */
	update(): void {

		const batch = this.batch;
		batch.begin();
		for ( const P of this.poses ) batch.write( P );
		batch.end();

	}

}
