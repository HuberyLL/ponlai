import * as THREE from 'three/webgpu';
import { CritterBatch, CritterTemplate, type CritterRecord } from './CritterBatch.ts';
import { CRITTER, UNIT, type CritterKind } from './CritterShapes.ts';

// The shore's crustaceans: ghost crabs and their burrows, hermit crabs, coconut crabs, lobsters.
//
// The horned ghost crabs dig their burrows in the dry sand; the land hermit crabs and the coconut
// crabs walk the beach and the coast's woods, the ornate spiny lobsters the reef's crevices.
//
// Their draws (CritterBatch.ts) are three meshes in one group: the small crabs, the burrows and
// the coconut crabs, each with the depth the whole scene's screen-space shadows take its surface
// to have (a ghost crab's some centimetres, a coconut crab's a decimetre and more, a burrow's
// mound none to speak of). The island adds the group to its opaque prepass's roots, so the crabs
// stand in the opaque copies the screen-space shadows and ambient occlusion read, and the crabs'
// casters to the shadow map of what moves.
//
// The species' sizes: each species' unit (CritterShapes.ts `UNIT`) times its scale here (`SCALE`),
// enlarged as the island's figures and birds are (docs/design/life-and-islanders.md).
//
// A debug handle lays every species out in a row at the scales under comparison (`lineup`), posed
// still, for checking the draw and choosing the sizes.

/** Each species' scale over its unit. */
export const SCALE: Readonly<Record<CritterKind, number>> = {
	[ CRITTER.GHOST ]: 2, [ CRITTER.HERMIT ]: 2, [ CRITTER.BURROW ]: 2, [ CRITTER.COCONUT ]: 1, [ CRITTER.LOBSTER ]: 1,
};

// the lineup: each species at the scales under comparison, its pose ( lift, eyes, claws, stride,
// phase ) and seeds
const LINEUP: readonly { kind: CritterKind; scales: readonly number[]; lift: number; eyes: number; claws: number; seeds: readonly number[] }[] = [
	{ kind: CRITTER.BURROW, scales: [ 1.5, 2, 2.5 ], lift: 0, eyes: 0, claws: 0, seeds: [ 0.3 ] },
	{ kind: CRITTER.GHOST, scales: [ 1.5, 2, 2.5 ], lift: 0.32, eyes: 1, claws: 0.2, seeds: [ 0.3 ] },
	{ kind: CRITTER.HERMIT, scales: [ 1.5, 2, 2.5 ], lift: 0.14, eyes: 1, claws: 0, seeds: [ 0.1, 0.45, 0.8 ] },
	{ kind: CRITTER.COCONUT, scales: [ 1, 1.2 ], lift: 0.06, eyes: 1, claws: 0.1, seeds: [ 0.2, 0.6, 0.9 ] },
	{ kind: CRITTER.LOBSTER, scales: [ 1, 1.2, 1.4 ], lift: 0.03, eyes: 0, claws: 0, seeds: [ 0.3 ] },
];

// the island's shore and its heights (m): the box the sea's mirror judges the draws by
const SHORE = new THREE.Box3( new THREE.Vector3( - 2000, - 40, - 2000 ), new THREE.Vector3( 2000, 200, 2000 ) );
// the draws' capacities
const SMALL = 1024, BURROWS = 512, COCONUTS = 128;

const _up = new THREE.Vector3( 0, 1, 0 ), _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _yaw = new THREE.Quaternion();

export class Crabs {

	/** The draws: the island adds it to the scene and its opaque prepass's roots. */
	readonly group = new THREE.Group();
	readonly small: CritterBatch;
	readonly burrows: CritterBatch;
	readonly coconuts: CritterBatch;
	private readonly heightAt: ( x: number, z: number ) => number;
	private lined: { batch: CritterBatch; record: CritterRecord }[] = [];

	/** `heightAt`: the land's top (m). */
	constructor( heightAt: ( x: number, z: number ) => number ) {

		this.heightAt = heightAt;
		const template = new CritterTemplate();
		this.small = new CritterBatch( template, { name: 'crabs', capacity: SMALL, box: SHORE, thickness: 0.06, casts: true } );
		this.burrows = new CritterBatch( template, { name: 'crab burrows', capacity: BURROWS, box: SHORE, bodyOnly: true, thickness: 0.02, casts: false } );
		this.coconuts = new CritterBatch( template, { name: 'coconut crabs', capacity: COCONUTS, box: SHORE, thickness: 0.15, casts: true } );
		this.group.name = 'crabs';
		this.group.matrixAutoUpdate = false;
		this.group.add( this.burrows.mesh, this.small.mesh, this.coconuts.mesh );

	}

	/** The meshes that cast into the shadow map of what moves. */
	get casters(): THREE.Mesh[] {

		return [ this.small.shadowMesh, this.coconuts.shadowMesh ].filter( ( m ): m is THREE.Mesh => m !== null );

	}

	// the draw a species goes in
	private batchOf( kind: CritterKind ): CritterBatch {

		return kind === CRITTER.BURROW ? this.burrows : kind === CRITTER.COCONUT ? this.coconuts : this.small;

	}

	// the turn of an animal standing on the ground at ( x, z ), facing `heading` (rad, from +z toward
	// +x): its up the ground's normal
	private groundTurn( x: number, z: number, heading: number ): number[] {

		const e = 0.15, h = this.heightAt;
		_n.set( h( x - e, z ) - h( x + e, z ), 2 * e, h( x, z - e ) - h( x, z + e ) ).normalize();
		_q.setFromUnitVectors( _up, _n ).multiply( _yaw.setFromAxisAngle( _up, heading ) );
		return [ _q.x, _q.y, _q.z, _q.w ];

	}

	/** Places every species in a row from ( x, z ) along `heading` (rad, from +z toward +x), each
	 * at the scales under comparison, standing still on the land, facing `face` (rad, from the
	 * row's heading). A debug handle: replaces any lineup before it. */
	lineup( x: number, z: number, heading = Math.PI / 2, face = Math.PI / 2 ): void {

		this.lined = [];
		const ax = Math.sin( heading ), az = Math.cos( heading );
		let along = 0;
		for ( const { kind, scales, lift, eyes, claws, seeds } of LINEUP ) {

			for ( const k of scales ) for ( const seed of seeds ) {

				const size = UNIT[ kind ] * k;
				// (a coconut crab's and a lobster's unit is its length, a crab's its width)
				const reach = kind === CRITTER.COCONUT ? size * 1.4 : kind === CRITTER.LOBSTER ? size * 1.6 : size * 3.5;
				along += reach * 0.5;
				const px = x + ax * along, pz = z + az * along;
				const pos = [ px, this.heightAt( px, pz ), pz ], q = this.groundTurn( px, pz, heading + face );
				this.lined.push( { batch: this.batchOf( kind ), record: {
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

	/** Writes this frame's instances. */
	update(): void {

		for ( const b of [ this.small, this.burrows, this.coconuts ] ) b.begin();
		for ( const { batch, record } of this.lined ) batch.write( record );
		for ( const b of [ this.small, this.burrows, this.coconuts ] ) b.end();

	}

	/** A scene jump: no lineup. */
	reset(): void {

		this.clearLineup();

	}

}
