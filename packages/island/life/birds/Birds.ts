import * as THREE from 'three/webgpu';
import type { TrampleWalker } from '../../world/Trample.ts';
import { BIRD, SPECIES, type BirdKind } from './BirdShapes.ts';
import { createPose, groundPose, setHead, setWings, flapWings, tuckLegs, standHeight, storePrevious, qYawPitchRoll, type Pose } from './BirdPose.ts';
import { BirdBatch } from './BirdBatch.ts';
import type { BirdWaves } from './BirdMaterial.ts';
import { BirdsMotion, KEPT, RATE, SCALE, SPLASHES } from './BirdsMotion.ts';
import { FLIGHT, MODE, SAMPLE, birdPose, type Breeze } from './Flight.ts';
import { BirdSplash } from './Splash.ts';
import type { SprayLight } from '../../../render/index.ts';
import type { SeaHabitat } from '../SeaHabitat.ts';
import { SEA_LEVEL } from '../../world/ChunkDerived.ts';

// The seabirds of the island's coast, tidewater's (4811ba4) in their real colours, drawn.
//
// They are laughing gulls, royal terns, brown pelicans, magnificent frigatebirds and sanderlings.
// Where they live and how they fly is BirdsMotion.ts, a stepped simulation that this class
// extends; what draws them is here and in BirdBatch.ts, BirdMaterial.ts and Splash.ts.
//
// They are drawn at the island's scale, larger than life as the sea's creatures are, so that the
// island view, which looks down from tens of metres, does not lose them: BirdsMotion.ts `SCALE` over
// tidewater's model (BirdShapes.ts), by the rule in docs/design/life-and-islanders.md (The coast's
// birds). A plunge splashes (Splash.ts), and a bird on or just over the sea rides its long waves
// (BirdMaterial.ts).
//
// The URL option `birds=off` (IslandSettings.ts) leaves them out: nothing of them is built.
//
// Once a frame `update` hands the simulation what it holds through the frame's steps: the wind, the
// day's share from the sun's elevation, and the game's walkers, where their feet are and how fast
// they go. The walkers' places are not a function of the scene clock (the game's clock runs apart
// from it), so in the game the birds follow the calls made, not the scene time alone; the art review
// (`?review`) passes none, and its birds are the scene time's alone.
//
// Each bird is drawn between its last two steps; its previous pose, for the temporal modes' motion
// vectors, is the blend a frame's time earlier (the same pose when paused). No tier changes their
// cost (they are not a registered plant kind, light or pass); the test mode is a paused page, and
// the birds stand where its load's start and warm-up left them.
//
// A debug handle lays every species out in a row, standing and gliding (`lineup`), for comparing
// sizes and checking the draw; a scene jump takes it away (`reset`), since a fresh load has none.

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
const _v = new THREE.Vector2(), _w = new THREE.Vector2();
// how long ago a walker's second place is read, for its speed (s of its trail's clock)
const PACE = 0.5;
// the day's share by the sun's elevation (degrees): night under the first, day over the second
const DAWN = [ - 4, 2 ] as const;

/** The birds drawn (the header). */
export class Birds extends BirdsMotion {

	readonly batch: BirdBatch;
	/** The splashes' spray, once made (`attachSplash`). */
	private splash: BirdSplash | null = null;
	private poses: Pose[] = [];

	/** `waves`: the sea's long waves, which the birds on the water ride (BirdMaterial.ts); `sandAt`,
	 * the sand's share of the shore (BirdsMotion's). */
	constructor( heightAt: ( x: number, z: number ) => number, habitat: SeaHabitat, waves: BirdWaves | null = null, sandAt: ( ( x: number, z: number ) => number ) | null = null ) {

		super( heightAt, habitat, sandAt );
		this.batch = new BirdBatch( CAPACITY, waves );

	}

	get mesh(): THREE.Mesh {

		return this.batch.mesh;

	}

	/** Makes the splashes' spray, drawn in `light` (the render pipeline's spray light). */
	attachSplash( light: SprayLight ): BirdSplash {

		return this.splash = new BirdSplash( SPLASHES, light );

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

	/** A scene jump: no lineup, and the next update starts the birds again at its time. */
	override reset(): void {

		this.clearLineup();
		super.reset();

	}

	/** Takes the birds to scene time `time` and writes the frame's: `dt`, the frame's scene time
	 * (0 paused); `wind`, the weather's mean wind; `elevation`, the sun's (degrees); `walkers`, the
	 * islanders the birds keep from (their feet's trails: world/Trample.ts). */
	update( time: number, dt: number, wind: Breeze, elevation: number, walkers: readonly TrampleWalker[] ): void {

		this.air.wind.x = wind.x; this.air.wind.z = wind.z;
		const d = Math.min( 1, Math.max( 0, ( elevation - DAWN[ 0 ] ) / ( DAWN[ 1 ] - DAWN[ 0 ] ) ) );
		this.day = d * d * ( 3 - 2 * d );
		this.near.length = 0;
		for ( const w of walkers ) {

			w.track( 0, _v );
			w.track( PACE, _w );
			this.near.push( { x: _v.x, y: this.heightAt( _v.x, _v.y ) + 1, z: _v.y, speed: _v.distanceTo( _w ) / PACE } );

		}
		this.advance( time );
		const batch = this.batch, back = Math.max( this.between - dt * RATE, 2 - KEPT );
		batch.begin();
		for ( const a of this.birds ) {

			// (under the water it is not drawn; across a change of mode it has no motion)
			const now = this.sampleAt( a, this.between ), mode = now[ SAMPLE.MODE ];
			if ( mode === MODE.UNDER ) continue;
			const before = this.sampleAt( a, back );
			if ( before[ SAMPLE.MODE ] === mode ) {

				birdPose( a.P, before );
				storePrevious( a.P );
				birdPose( a.P, this.sampleAt( a, this.between ) );

			} else {

				birdPose( a.P, this.sampleAt( a, this.between ) );
				storePrevious( a.P );

			}
			batch.write( a.P );

		}
		for ( const P of this.poses ) batch.write( P );
		batch.end();
		this.splash?.update( this.splashes, time );

	}

}
