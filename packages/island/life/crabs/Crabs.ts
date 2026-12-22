import * as THREE from 'three/webgpu';
import type { Shared, WaveMaps } from '../../../render/index.ts';
import type { TrampleWalker } from '../../world/Trample.ts';
import { CritterBatch, CritterTemplate, type CritterRecord } from './CritterBatch.ts';
import { CRITTER, UNIT, type CritterKind } from './CritterShapes.ts';
import { CrabsMotion, RATE, SCALE } from './CrabsMotion.ts';
import type { ReefFloor, ShoreLand } from './ShoreHomes.ts';
import { SAMPLE, type Crab } from './ShoreCrabs.ts';

// The shore's crustaceans drawn: ghost crabs and their burrows, hermit crabs, coconut crabs, lobsters.
//
// The horned ghost crabs dig their burrows in the dry sand; the land hermit crabs and the coconut
// crabs walk the beach and the coast's woods, the ornate spiny lobsters the reef's foot. They are
// built unless the URL option `crabs=off` (IslandSettings.ts); off, nothing of them is. Where they
// live and what they do is CrabsMotion.ts, a stepped simulation that this class extends.
//
// Once a frame `update` hands the simulation what it holds through the frame's steps: the sun's
// elevation by the scene time, and the game's walkers, where their feet are and how fast they go
// (PACE). The walkers' places are not a function of the scene clock, so in the game the crabs follow
// the calls made, and the art review (`?review`) passes none.
//
// Each crab is drawn between its last two steps; its previous pose, for the temporal modes'
// motion vectors, is the blend a frame's time earlier (the same pose when paused). No tier changes
// their cost (they are not a registered plant kind, light or pass); the test mode is a paused page,
// and the crabs stand where its load's start and warm-up left them.
//
// Their draws on the land (CritterBatch.ts) are three meshes in one group: the small crabs, the
// burrows and the coconut crabs, each with the depth the whole scene's screen-space shadows take its surface
// to have (a ghost crab's some centimetres, a coconut crab's a decimetre and more, a burrow's
// mound none to speak of). The island adds the group to its opaque prepass's roots, so the crabs
// stand in the opaque copies the screen-space shadows and ambient occlusion read, and the crabs'
// casters to the shadow map of what moves. A ghost crab down its burrow is not drawn; a coconut crab
// or a lobster in its den is drawn backed into it (CrabsMotion.ts `placeOf`). The lobsters are a fourth
// draw in a group of their own (`sea`), lit under the water (CritterMaterial.ts): out of the opaque
// prepass's roots, their box under the sea's level so the sea's mirror leaves them out, casting
// into the swimmers' shadow map.
//
// A debug handle lays every species out in a row at its size (`lineup`), posed still, for checking
// the draw; a scene jump takes it away (`reset`), since a fresh load has none.

// how long ago a walker's second place is read, for its speed (s of its trail's clock)
const PACE = 0.5;

// the lineup: each species, its pose ( lift, eyes, claws ) and seeds
const LINEUP: readonly { kind: CritterKind; lift: number; eyes: number; claws: number; seeds: readonly number[] }[] = [
	{ kind: CRITTER.BURROW, lift: 0, eyes: 0, claws: 0, seeds: [ 0.3 ] },
	{ kind: CRITTER.GHOST, lift: 0.32, eyes: 1, claws: 0.2, seeds: [ 0.3 ] },
	{ kind: CRITTER.HERMIT, lift: 0.14, eyes: 1, claws: 0, seeds: [ 0.1, 0.45, 0.8 ] },
	{ kind: CRITTER.COCONUT, lift: 0.1, eyes: 1, claws: 0.1, seeds: [ 0.2, 0.6, 0.9 ] },
	{ kind: CRITTER.LOBSTER, lift: 0.03, eyes: 0, claws: 0, seeds: [ 0.3 ] },
];

// the island's shore and its heights (m): the box the sea's mirror judges the draws by
const SHORE = new THREE.Box3( new THREE.Vector3( - 2000, - 40, - 2000 ), new THREE.Vector3( 2000, 200, 2000 ) );
// the draws' capacities
const SMALL = 1024, BURROWS = 512, COCONUTS = 128, LOBSTERS = 256;
// the reef's foot and its waters: the lobsters' box, under the sea's level (so the sea's mirror,
// which keeps a plain mesh by its box, leaves them out)
const REEF = new THREE.Box3( new THREE.Vector3( - 2000, - 40, - 2000 ), new THREE.Vector3( 2000, 0, 2000 ) );

const _up = new THREE.Vector3( 0, 1, 0 ), _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _yaw = new THREE.Quaternion();
const _v = new THREE.Vector2(), _w = new THREE.Vector2();

/** The shore's crustaceans drawn (the header). */
export class Crabs extends CrabsMotion {

	/** The draws: the island adds it to the scene and its opaque prepass's roots. */
	readonly group = new THREE.Group();
	readonly small: CritterBatch;
	readonly burrowBatch: CritterBatch;
	readonly coconuts: CritterBatch;
	/** The lobsters' draw, lit under the water (null without the sea): the island adds its group to
	 * the scene alone, out of the opaque prepass's roots (CritterMaterial.ts). */
	readonly lobsters: CritterBatch | null;
	readonly sea = new THREE.Group();
	private lined: { batch: CritterBatch; record: CritterRecord }[] = [];
	// the burrows' records, which never change
	private readonly burrowRecords: CritterRecord[];

	/** `sea`: the sea floor, and what the lobsters are lit by under the water; they cast into the
	 * swimmers' shadow map (render/lighting/SwimmerShadows.ts `add`), whose pipelines the page
	 * compiles again once they are in (`prepare`: app/main.ts). */
	constructor( land: ShoreLand, sea: { reef: ReefFloor; shared: Shared; waveMaps: WaveMaps } | null ) {

		super( land, sea?.reef ?? null );
		const template = new CritterTemplate();
		this.small = new CritterBatch( template, { name: 'crabs', capacity: SMALL, box: SHORE, thickness: 0.06, casts: true } );
		this.burrowBatch = new CritterBatch( template, { name: 'crab burrows', capacity: BURROWS, box: SHORE, bodyOnly: true, thickness: 0.02, casts: false } );
		this.coconuts = new CritterBatch( template, { name: 'coconut crabs', capacity: COCONUTS, box: SHORE, thickness: 0.15, casts: true } );
		this.group.name = 'crabs';
		this.group.matrixAutoUpdate = false;
		this.group.add( this.burrowBatch.mesh, this.small.mesh, this.coconuts.mesh );
		this.lobsters = sea ? new CritterBatch( template, { name: 'lobsters', capacity: LOBSTERS, box: REEF, thickness: 0, casts: false, underwater: sea } ) : null;
		this.sea.name = 'lobsters';
		this.sea.matrixAutoUpdate = false;
		if ( sea && this.lobsters ) {

			this.sea.add( this.lobsters.mesh );
			sea.shared.swimmerShadows.add( this.lobsters.mesh.geometry, this.lobsters.casterPosition(), 'lobsters', sea.shared.waterLevel );

		}
		this.burrowRecords = this.burrows.slice( 0, BURROWS ).map( ( b ) => {

			const pos = [ b.x, b.y, b.z ], q = this.groundTurn( b.x, b.z, b.yaw );
			return {
				pos, scale: UNIT[ CRITTER.BURROW ] * SCALE[ CRITTER.BURROW ] * b.size, q, species: CRITTER.BURROW, phase: 0, stride: 0, lift: 0, out: 1, eyes: 0, claws: 0, seed: b.seed, sweep: 0,
				pPos: pos, pPhase: 0, pQ: q, pOut: 1, pEyes: 0, pClaws: 0, pLift: 0, pSweep: 0,
			};

		} );

	}

	/** The meshes that cast into the shadow map of what moves. */
	get casters(): THREE.Mesh[] {

		return [ this.small.shadowMesh, this.coconuts.shadowMesh ].filter( ( m ): m is THREE.Mesh => m !== null );

	}

	// the draw a species goes in (the lineup's lobster, on the land, the small crabs')
	private batchOf( kind: CritterKind, lined = false ): CritterBatch {

		if ( kind === CRITTER.LOBSTER && ! lined && this.lobsters ) return this.lobsters;
		return kind === CRITTER.BURROW ? this.burrowBatch : kind === CRITTER.COCONUT ? this.coconuts : this.small;

	}

	// the turn of an animal standing on the ground at ( x, z ), facing `heading` (rad, from +z toward
	// +x): its up the ground's normal
	private groundTurn( x: number, z: number, heading: number ): number[] {

		const e = 0.15, h = this.land.heightAt;
		_n.set( h( x - e, z ) - h( x + e, z ), 2 * e, h( x, z - e ) - h( x, z + e ) ).normalize();
		_q.setFromUnitVectors( _up, _n ).multiply( _yaw.setFromAxisAngle( _up, heading ) );
		return [ _q.x, _q.y, _q.z, _q.w ];

	}

	/** Places every species in a row from ( x, z ) along `heading` (rad, from +z toward +x), each
	 * at its size, standing still on the land, facing `face` (rad, from the row's heading). A debug
	 * handle: replaces any lineup before it. */
	lineup( x: number, z: number, heading = Math.PI / 2, face = Math.PI / 2 ): void {

		this.lined = [];
		const ax = Math.sin( heading ), az = Math.cos( heading );
		let along = 0;
		for ( const { kind, lift, eyes, claws, seeds } of LINEUP ) {

			for ( const seed of seeds ) {

				const size = UNIT[ kind ] * SCALE[ kind ];
				// (a coconut crab's and a lobster's unit is its length, a crab's its width)
				const reach = kind === CRITTER.COCONUT ? size * 1.4 : kind === CRITTER.LOBSTER ? size * 1.6 : size * 3.5;
				along += reach * 0.5;
				const px = x + ax * along, pz = z + az * along;
				const pos = [ px, this.land.heightAt( px, pz ), pz ], q = this.groundTurn( px, pz, heading + face );
				this.lined.push( { batch: this.batchOf( kind, true ), record: {
					pos, scale: size, q, species: kind, phase: 0, stride: 0, lift, out: 1, eyes, claws, seed, sweep: 0,
					pPos: pos, pPhase: 0, pQ: q, pOut: 1, pEyes: eyes, pClaws: claws, pLift: lift, pSweep: 0,
				} } );
				along += reach * 0.5;

			}

		}

	}

	/** Takes the lineup away. */
	clearLineup(): void {

		this.lined = [];

	}

	/** A scene jump: no lineup, and the next update starts the crabs again at its time. */
	override reset(): void {

		this.clearLineup();
		super.reset();

	}

	/** Takes the crabs to scene time `time` and writes the frame's: `dt`, the frame's scene time (0
	 * paused); `elevationAt`, the sun's elevation (degrees) at a scene time; `walkers`, the
	 * islanders the crabs keep from (their feet's trails: world/Trample.ts). */
	update( time: number, dt: number, elevationAt: ( time: number ) => number, walkers: readonly TrampleWalker[] ): void {

		this.elevationAt = elevationAt;
		this.near.length = 0;
		for ( const w of walkers ) {

			w.track( 0, _v );
			w.track( PACE, _w );
			this.near.push( { x: _v.x, y: this.land.heightAt( _v.x, _v.y ), z: _v.y, speed: _v.distanceTo( _w ) / PACE } );

		}
		this.advance( time );
		const batches = [ this.small, this.burrowBatch, this.coconuts, ...this.lobsters ? [ this.lobsters ] : [] ];
		for ( const b of batches ) b.begin();
		for ( const r of this.burrowRecords ) this.burrowBatch.write( r );
		const back = Math.max( this.between - dt * RATE, - 1 );
		for ( const c of this.crabs ) {

			const now = this.sampleAt( c, this.between );
			if ( ! now[ SAMPLE.SHOWN ] ) continue;
			const record = this.record( c, now );
			const before = this.sampleAt( c, back );
			if ( before[ SAMPLE.SHOWN ] ) {

				record.pPos = this.placeOf( c, before );
				record.pQ = this.groundTurn( before[ SAMPLE.X ], before[ SAMPLE.Z ], before[ SAMPLE.YAW ] );
				record.pPhase = before[ SAMPLE.PHASE ]; record.pLift = before[ SAMPLE.LIFT ]; record.pOut = before[ SAMPLE.OUT ];
				record.pEyes = before[ SAMPLE.EYES ]; record.pClaws = before[ SAMPLE.CLAWS ];

			}
			this.batchOf( c.kind ).write( record );

		}
		for ( const { batch, record } of this.lined ) batch.write( record );
		for ( const b of batches ) b.end();

	}

	// a crab's record at sample `s`, its previous pose the same
	private record( c: Crab, s: Float64Array ): CritterRecord {

		const x = s[ SAMPLE.X ], z = s[ SAMPLE.Z ], pos = this.placeOf( c, s ), q = this.groundTurn( x, z, s[ SAMPLE.YAW ] );
		const phase = s[ SAMPLE.PHASE ], stride = s[ SAMPLE.STRIDE ], lift = s[ SAMPLE.LIFT ], out = s[ SAMPLE.OUT ], eyes = s[ SAMPLE.EYES ], claws = s[ SAMPLE.CLAWS ];
		return {
			pos, scale: c.size, q, species: c.kind, phase, stride, lift, out, eyes, claws, seed: c.seed, sweep: 0,
			pPos: pos, pPhase: phase, pQ: q, pOut: out, pEyes: eyes, pClaws: claws, pLift: lift, pSweep: 0,
		};

	}

}
