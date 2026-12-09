import * as THREE from 'three/webgpu';
import { hash3i, mulberry32, smoothstep } from '../../../render/data.ts';
import type { Shared, WaveMaps } from '../../../render/index.ts';
import type { TrampleWalker } from '../../world/Trample.ts';
import { CritterBatch, CritterTemplate, type CritterRecord } from './CritterBatch.ts';
import { CRITTER, UNIT, type CritterKind } from './CritterShapes.ts';
import { placeBurrows, placeDens, placeHermitHomes, placeReefDens, type Burrow, type Den, type HermitHome, type ReefFloor, type ShoreLand } from './ShoreHomes.ts';
import { DEN_DEPTH, DEN_OUT, PHASE_WRAP, SAMPLE, sampleCrab, startDenDweller, startGhost, startHermit, stepCoconut, stepGhost, stepHermit, stepLobster, type Crab, type Near, type Shore } from './ShoreCrabs.ts';

// The shore's crustaceans: ghost crabs and their burrows, hermit crabs, coconut crabs, lobsters.
//
// The horned ghost crabs dig their burrows in the dry sand; the land hermit crabs and the coconut
// crabs walk the beach and the coast's woods, the ornate spiny lobsters the reef's foot. They are
// built unless the URL option `crabs=off` (IslandSettings.ts); off, nothing of them is.
//
// Where they live comes from the land (ShoreHomes.ts): a burrow for each ghost crab on a beach's
// dry sand, three in four with a resident, a home for each hermit crab at the back of a beach, and
// a den for each coconut crab under a tree's roots or a bank's foot in the coast's band, and one
// for each lobster at the foot of a reef's wall, so their numbers follow the beaches, the coast
// and the reef. What they do (ShoreCrabs.ts) is tidewater's for the
// ghost crabs, which forage round their burrows and run into them from the islanders, and the
// hermit crabs, which trundle and pull into their shells; the coconut crabs keep to their dens by
// day, forage round them by night and raise their claws at the islanders, and the lobsters keep
// the same day under the water. They keep from the game's walkers, read once a frame where their feet
// are and how fast they go (PACE), held through the frame's steps; the walkers' places are not a
// function of the scene clock, so in the game the crabs follow the calls made, and the art review
// (`?review`) passes none. The day's share comes from the sun's elevation at each step's scene
// time (`update`'s `elevationAt`), and whether it is rising from the elevation a little before and
// after: the ghost crabs are out more at dusk and by night, the coconut crabs and the lobsters
// only then.
//
// They are a stepped simulation (ARCHITECTURE.md, rule 4), as the birds are (birds/Birds.ts):
// every crab steps on a grid of the scene clock, RATE steps a second, as often as the frames, so a
// start from rest is not drawn as a straight piece from a standstill (a frame takes the steps it
// crosses, none paused), each in full wherever it is, so a crab does not depend on where the camera
// has been, and is drawn between its last two steps; its previous pose, for the temporal modes'
// motion vectors, is the blend a frame's time earlier (the same pose when paused). A load, a scene
// jump (`reset`), a clock set back and one moved on more than CATCHUP steps start the crabs again
// WARMUP steps before the clock's step, each from its own home and a generator its place and that
// step seed, so a jump draws what a fresh load at its time draws. No tier changes their cost (they
// are not a registered plant kind, light or pass); the test mode is a paused page, and the crabs
// stand where its load's start and warm-up left them.
//
// Their draws on the land (CritterBatch.ts) are three meshes in one group: the small crabs, the
// burrows and the coconut crabs, each with the depth the whole scene's screen-space shadows take its surface
// to have (a ghost crab's some centimetres, a coconut crab's a decimetre and more, a burrow's
// mound none to speak of). The island adds the group to its opaque prepass's roots, so the crabs
// stand in the opaque copies the screen-space shadows and ambient occlusion read, and the crabs'
// casters to the shadow map of what moves. A ghost crab down its burrow is not drawn; a coconut crab
// or a lobster in its den is drawn backed into it (DEN_DEPTH of its length back) as far as the
// ground behind it stays under its body (`placeOf`): the land has no hollow for a den, so a trunk
// hides a coconut crab's back, and at a bank's or a reef's wall's foot it rests against the wall
// with nothing hidden, the lobster under the reef's weed if any grows there. The lobsters are a fourth
// draw in a group of their own (`sea`), lit under the water (CritterMaterial.ts): out of the opaque
// prepass's roots, their box under the sea's level so the sea's mirror leaves them out, casting
// into the swimmers' shadow map.
//
// The species' sizes: each species' unit (CritterShapes.ts `UNIT`) times its scale here (`SCALE`),
// enlarged as the island's figures and birds are (docs/design/life-and-islanders.md), each crab
// within a tenth of it.
//
// A debug handle lays every species out in a row at its size (`lineup`), posed still, for checking
// the draw; a scene jump takes it away (`reset`), since a fresh load has none.

/** Each species' scale over its unit. */
export const SCALE: Readonly<Record<CritterKind, number>> = {
	[ CRITTER.GHOST ]: 2.5, [ CRITTER.HERMIT ]: 2.5, [ CRITTER.BURROW ]: 2.5, [ CRITTER.COCONUT ]: 1, [ CRITTER.LOBSTER ]: 1.2,
};

// the steps a second, and the steps run before a start's first frame (WARMUP) and the most a frame
// takes before the crabs start again where the clock is instead (CATCHUP), as the birds'
const RATE = 60, STEP = 1 / RATE, WARMUP = 4 * RATE, CATCHUP = 3 * RATE;
// how long ago a walker's second place is read, for its speed (s of its trail's clock)
const PACE = 0.5;
// the seconds of scene time either side of a step over which the sun's rise is read
const RISE = 30;
// the day's share by the sun's elevation (degrees): night under the first, day over the second (the
// birds'); and the elevations over which the ghost crabs come out more as the sun goes down
// (tidewater's sun height 0.35 .. 0.05)
const DAWN = [ - 4, 2 ] as const, DUSK = [ 20, 3 ] as const;
// the burrows' lookup cells (m)
const CELL = 12;
// the hashes' salts: a start's generator, a hermit crab's size
const SALT_START = 0xc4ab, SALT_SIZE = 0xc4b1, SALT_COCONUT = 0xc4b7, SALT_LOBSTER = 0xc4bd;

// a dweller backing into its den: the points behind its middle where the ground must stay under it
// (of its length: the middle, the abdomen, the tail), how far the ground may rise over its tilted
// footing there (of its length: about its underside's height), the steps it looks back by and how
// finely the last is halved (of its length)
const DEN_CLEAR = [ 0, 0.25, 0.48 ] as const, DEN_ROOM = 0.04, DEN_STEP = 0.05, DEN_FINE = 0.001;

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

/** How the shore's crabs live, without anything drawn: their homes on the land and their stepped
 * simulation (tools/island/verify-sea-life.mjs `--crabs` runs it headless). */
export class CrabsMotion {

	readonly land: ShoreLand;
	readonly burrows: readonly Burrow[];
	readonly homes: readonly HermitHome[];
	readonly dens: readonly Den[];
	/** The ghost crabs (one for each burrow with a resident, in the burrows' order), then the hermit
	 * crabs (one a home), then the coconut crabs and the lobsters (one a den: the coconut crabs'
	 * dens, then the lobsters' at the reef's foot). */
	readonly crabs: Crab[] = [];
	/** The people the crabs keep from: what a frame sets, held through its steps (the header). */
	readonly near: Near[] = [];
	/** The sun's elevation (degrees) at a scene time: what a frame sets (the header). */
	elevationAt: ( time: number ) => number = () => 45;
	protected readonly shore: Shore;
	// each ghost crab's own burrow, where it starts
	private readonly origins: number[] = [];
	private readonly cells = new Map<number, number[]>();
	// the clock's step at the last advance, whether the next starts the crabs again, and where the
	// last advance's time lies past its step (0 .. 1)
	private stepNumber = 0;
	private restartDue = true;
	protected between = 0;
	private readonly blend = new Float64Array( SAMPLE.N );

	/** `reef`: the sea floor the lobsters' dens lie by (life/SeaHabitat.ts), none without it. */
	constructor( land: ShoreLand, reef: ReefFloor | null ) {

		this.land = land;
		this.burrows = placeBurrows( land );
		this.homes = placeHermitHomes( land, this.burrows );
		this.dens = [ ...placeDens( land, this.burrows, this.homes ), ...reef ? placeReefDens( land, reef ) : [] ];
		this.burrows.forEach( ( b, i ) => {

			const k = this.key( b.x, b.z );
			if ( ! this.cells.has( k ) ) this.cells.set( k, [] );
			this.cells.get( k )!.push( i );

		} );
		const sample = () => [ new Float64Array( SAMPLE.N ), new Float64Array( SAMPLE.N ), new Float64Array( SAMPLE.N ) ] as Crab[ 'samples' ];
		const crab = ( kind: Crab[ 'kind' ], home: number, hx: number, hz: number, seed: number, size: number ): Crab => ( {
			id: this.crabs.length, kind, home, hx, hz, seed, size, rng: mulberry32( this.crabs.length ),
			state: '', t: 0, x: hx, z: hz, yaw: 0, speed: 0, phase: 0, stride: 0, lift: 0, out: 1, eyes: 1, claws: 0, feed: 0,
			tx: hx, tz: hz, target: - 1, shown: true, samples: sample(),
		} );
		this.burrows.forEach( ( b, i ) => {

			if ( ! b.resident ) return;
			this.origins.push( i );
			this.crabs.push( crab( CRITTER.GHOST, i, b.x, b.z, b.seed, UNIT[ CRITTER.GHOST ] * SCALE[ CRITTER.GHOST ] * b.size ) );

		} );
		this.homes.forEach( ( h, i ) => {

			const size = UNIT[ CRITTER.HERMIT ] * SCALE[ CRITTER.HERMIT ] * ( 0.9 + 0.2 * hash3i( i, 0, SALT_SIZE ) );
			this.crabs.push( crab( CRITTER.HERMIT, i, h.x, h.z, h.seed, size ) );

		} );
		this.dens.forEach( ( d, i ) => {

			const kind = d.under === 'reef' ? CRITTER.LOBSTER : CRITTER.COCONUT;
			const size = UNIT[ kind ] * SCALE[ kind ] * ( 0.9 + 0.2 * hash3i( i, 0, kind === CRITTER.LOBSTER ? SALT_LOBSTER : SALT_COCONUT ) );
			this.crabs.push( crab( kind, i, d.x, d.z, d.seed, size ) );

		} );
		const burrowsNear = ( x: number, z: number, r: number ) => {

			const out: number[] = [], n = Math.ceil( r / CELL ), ci = Math.floor( x / CELL ), cj = Math.floor( z / CELL );
			for ( let j = cj - n; j <= cj + n; j ++ ) for ( let i = ci - n; i <= ci + n; i ++ ) {

				for ( const k of this.cells.get( this.cellKey( i, j ) ) ?? [] ) {

					const b = this.burrows[ k ];
					if ( Math.hypot( b.x - x, b.z - z ) <= r ) out.push( k );

				}

			}
			return out;

		};
		this.shore = { land, burrows: this.burrows, dens: this.dens, occupant: new Int32Array( this.burrows.length ), burrowsNear, near: this.near, activity: 0.45, night: 0, elevation: 45, rising: false };

	}

	private cellKey( i: number, j: number ): number { return ( i + 4096 ) * 8192 + j + 4096; }
	private key( x: number, z: number ): number { return this.cellKey( Math.floor( x / CELL ), Math.floor( z / CELL ) ); }

	/** A scene jump: the next advance starts the crabs again at its time. */
	reset(): void {

		this.restartDue = true;

	}

	/** Takes the crabs to scene time `time`: the steps it crosses (none paused), or a fresh start
	 * WARMUP steps back and the steps from there (the header). */
	advance( time: number ): void {

		const N = Math.floor( time * RATE );
		if ( this.restartDue || N < this.stepNumber || N - this.stepNumber > CATCHUP ) {

			this.restart( N - WARMUP );
			this.restartDue = false;

		}
		while ( this.stepNumber < N ) this.step();
		this.between = time * RATE - N;

	}

	// the day at scene time `time`: the night's share and how busy the ghost crabs are
	private day( time: number ): void {

		const e = this.elevationAt( time ), night = 1 - smoothstep( DAWN[ 0 ], DAWN[ 1 ], e );
		this.shore.night = night;
		this.shore.elevation = e;
		this.shore.rising = this.elevationAt( time + RISE ) > this.elevationAt( time - RISE );
		this.shore.activity = Math.min( 0.95, 0.45 + 0.5 * Math.max( night, smoothstep( DUSK[ 0 ], DUSK[ 1 ], e ) ) );

	}

	// starts every crab at step k: its generator from its place and k, its own home, every burrow
	// held by its own resident
	private restart( k: number ): void {

		this.stepNumber = k;
		this.day( k * STEP );
		const S = this.shore;
		S.occupant.fill( - 1 );
		this.origins.forEach( ( b, id ) => { S.occupant[ b ] = id; } );
		for ( const c of this.crabs ) {

			c.rng = mulberry32( Math.floor( hash3i( c.id, k, SALT_START ) * 4294967296 ) );
			if ( c.kind === CRITTER.GHOST ) {

				c.home = this.origins[ c.id ];
				startGhost( c, S );

			} else if ( c.kind === CRITTER.COCONUT || c.kind === CRITTER.LOBSTER ) startDenDweller( c, S );
			else {

				const h = this.homes[ c.home ];
				c.hx = h.x; c.hz = h.z;
				startHermit( c );

			}
			for ( const s of c.samples ) sampleCrab( c, s );

		}

	}

	// one step of every crab, in their fixed order, to the next step's time
	private step(): void {

		this.day( ( this.stepNumber + 1 ) * STEP );
		const S = this.shore;
		for ( const c of this.crabs ) {

			if ( c.kind === CRITTER.GHOST ) stepGhost( c, S, STEP );
			else if ( c.kind === CRITTER.COCONUT ) stepCoconut( c, S, STEP );
			else if ( c.kind === CRITTER.LOBSTER ) stepLobster( c, S, STEP );
			else stepHermit( c, S, STEP );
			const s = c.samples, oldest = s[ 0 ];
			s[ 0 ] = s[ 1 ]; s[ 1 ] = s[ 2 ]; s[ 2 ] = oldest;
			sampleCrab( c, oldest );

		}
		this.stepNumber ++;

	}

	/** Where a crab is drawn at sample `s`: on the ground, a coconut crab or a lobster backed into
	 * its den by its `out` (DEN_OUT in it, 1 out). A den is no hollow in the land: a dweller backs
	 * in only as far as the ground behind it stays under its body, tilted as the ground at its den
	 * is, so a bank or a reef's wall stops it at its foot and only a trunk hides it. How far is found
	 * along the way back to DEN_FINE of its length, so it moves on smoothly as its place does. */
	placeOf( c: Crab, s: Float64Array ): number[] {

		const x = s[ SAMPLE.X ], z = s[ SAMPLE.Z ], h = this.land.heightAt, y = h( x, z );
		const depth = DEN_DEPTH[ c.kind ];
		if ( depth === undefined ) return [ x, y, z ];
		const yaw = s[ SAMPLE.YAW ], bx = - Math.sin( yaw ), bz = - Math.cos( yaw ), e = 0.15;
		const gx = ( h( x + e, z ) - h( x - e, z ) ) / ( 2 * e ), gz = ( h( x, z + e ) - h( x, z - e ) ) / ( 2 * e );
		const clear = ( back: number ) => DEN_CLEAR.every( ( t ) => {

			const d = back + t * c.size;
			return h( x + bx * d, z + bz * d ) - ( y + ( gx * bx + gz * bz ) * d ) <= DEN_ROOM * c.size;

		} );
		// (the room: the farthest back the ground clears, the first step that fails halved down)
		const step = DEN_STEP * c.size, most = depth * c.size;
		let room = 0;
		while ( room < most && clear( Math.min( most, room + step ) ) ) room = Math.min( most, room + step );
		if ( room < most ) for ( let lo = room, hi = Math.min( most, room + step ); hi - lo > DEN_FINE * c.size; ) {

			const mid = ( lo + hi ) / 2;
			if ( clear( mid ) ) lo = room = mid; else hi = mid;

		}
		const back = Math.min( room, ( 1 - s[ SAMPLE.OUT ] ) / ( 1 - DEN_OUT ) * most );
		return [ x + bx * back, y, z + bz * back ];

	}

	/** A crab's sample as this frame draws it (after `advance`), null while it is hidden. */
	drawn( c: Crab ): Float64Array | null {

		const s = this.sampleAt( c, this.between );
		return s[ SAMPLE.SHOWN ] ? s : null;

	}

	/** The crab's sample `u` steps past its last but one (-1 .. 1): its samples blended (the turn
	 * the shorter way, the gait's phase across its wrap); of a shown and a hidden sample, the
	 * nearer. */
	protected sampleAt( c: Crab, u: number ): Float64Array {

		const s = c.samples, out = this.blend;
		const [ p, q, f ] = u < 0 ? [ s[ 0 ], s[ 1 ], u + 1 ] : [ s[ 1 ], s[ 2 ], u ];
		if ( p[ SAMPLE.SHOWN ] !== q[ SAMPLE.SHOWN ] ) {

			out.set( f < 0.5 ? p : q );
			return out;

		}
		for ( let i = 0; i < SAMPLE.N; i ++ ) out[ i ] = p[ i ] + ( q[ i ] - p[ i ] ) * f;
		let yaw = q[ SAMPLE.YAW ] - p[ SAMPLE.YAW ];
		yaw -= Math.round( yaw / ( Math.PI * 2 ) ) * Math.PI * 2;
		out[ SAMPLE.YAW ] = p[ SAMPLE.YAW ] + yaw * f;
		let phase = q[ SAMPLE.PHASE ] - p[ SAMPLE.PHASE ];
		if ( phase < - PHASE_WRAP / 2 ) phase += PHASE_WRAP;
		out[ SAMPLE.PHASE ] = p[ SAMPLE.PHASE ] + phase * f;
		return out;

	}

}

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
