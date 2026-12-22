import { hash3i, mulberry32, smoothstep } from '../../../render/data.ts';
import { CRITTER, UNIT, type CritterKind } from './CritterShapes.ts';
import { placeBurrows, placeDens, placeHermitHomes, placeReefDens, type Burrow, type Den, type HermitHome, type ReefFloor, type ShoreLand } from './ShoreHomes.ts';
import { DEN_DEPTH, DEN_OUT, PHASE_WRAP, SAMPLE, sampleCrab, startDenDweller, startGhost, startHermit, stepCoconut, stepGhost, stepHermit, stepLobster, type Crab, type Near, type Shore } from './ShoreCrabs.ts';

// How the shore's crustaceans live: their homes on the land and their stepped simulation, undrawn.
//
// Crabs.ts draws them and tells them the frame's sun and walkers; the checks run them alone
// (tools/island/verify-sea-life.mjs `--crabs`). This module and all it loads import no drawing code:
// neither three/tsl nor the render pipeline's main entry point, only its headless one
// (render/data.ts). So that check runs again when the crabs or their land change, not when a shader
// does, and it fails when an import here breaks this.
//
// Where they live comes from the land (ShoreHomes.ts): a burrow for each ghost crab on a beach's
// dry sand, three in four with a resident, a home for each hermit crab at the back of a beach, and
// a den for each coconut crab under a tree's roots or a bank's foot in the coast's band, and one
// for each lobster at the foot of a reef's wall, so their numbers follow the beaches, the coast
// and the reef. What they do (ShoreCrabs.ts) is tidewater's for the ghost crabs, which forage round
// their burrows and run into them from the islanders, and the hermit crabs, which trundle and pull
// into their shells; the coconut crabs keep to their dens by day, forage round them by night and
// raise their claws at the islanders, and the lobsters keep the same day under the water. The
// islanders' places and speeds are held through a frame's steps (`near`). The day's share comes from
// the sun's elevation at each step's scene time (`elevationAt`), and whether it is rising from the
// elevation a little before and after: the ghost crabs are out more at dusk and by night, the
// coconut crabs and the lobsters only then.
//
// They are a stepped simulation (ARCHITECTURE.md, rule 4), as the birds are (birds/BirdsMotion.ts):
// every crab steps on a grid of the scene clock, RATE steps a second, as often as the frames, so a
// start from rest is not drawn as a straight piece from a standstill (a frame takes the steps it
// crosses, none paused), each in full wherever it is, so a crab does not depend on where the camera
// has been, and is drawn between its last two steps. A load, a scene jump (`reset`), a clock set
// back and one moved on more than CATCHUP steps start the crabs again WARMUP steps before the
// clock's step, each from its own home and a generator its place and that step seed, so a jump draws
// what a fresh load at its time draws.
//
// Where a crab is drawn is part of how it lives (`placeOf`): a coconut crab or a lobster in its den
// is backed into it (DEN_DEPTH of its length back) as far as the ground behind it stays under its
// body: the land has no hollow for a den, so a trunk hides a coconut crab's back, and at a bank's or
// a reef's wall's foot it rests against the wall with nothing hidden, the lobster under the reef's
// weed if any grows there.
//
// The species' sizes: each species' unit (CritterShapes.ts `UNIT`) times its scale here (`SCALE`),
// enlarged as the island's figures and birds are (docs/design/life-and-islanders.md), each crab
// within a tenth of it.

/** Each species' scale over its unit. */
export const SCALE: Readonly<Record<CritterKind, number>> = {
	[ CRITTER.GHOST ]: 2.5, [ CRITTER.HERMIT ]: 2.5, [ CRITTER.BURROW ]: 2.5, [ CRITTER.COCONUT ]: 1, [ CRITTER.LOBSTER ]: 1.2,
};

// the steps a second, and the steps run before a start's first frame (WARMUP) and the most a frame
// takes before the crabs start again where the clock is instead (CATCHUP), as the birds'
export const RATE = 60;
const STEP = 1 / RATE, WARMUP = 4 * RATE, CATCHUP = 3 * RATE;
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
