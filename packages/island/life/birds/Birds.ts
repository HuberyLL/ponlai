import * as THREE from 'three/webgpu';
import { hash3i, mulberry32 } from '../../../render/data.ts';
import { BIRD, SPECIES, type BirdKind } from './BirdShapes.ts';
import { createPose, groundPose, setHead, setWings, flapWings, tuckLegs, standHeight, storePrevious, qYawPitchRoll, type Pose } from './BirdPose.ts';
import { BirdBatch } from './BirdBatch.ts';
import { BirdAir, type Culm } from './BirdAir.ts';
import { FLIGHT, Flyer, SAMPLE, flightPose, type Breeze } from './Flight.ts';
import type { Bird } from './Aloft.ts';
import { startGull, stepGull } from './Gulls.ts';
import { Lanes, startTern, stepTern } from './Terns.ts';
import { Line, startForage, startLine, stepForage, stepLine } from './Pelicans.ts';
import { startFrigate, stepFrigate } from './Frigates.ts';
import type { SeaHabitat } from '../SeaHabitat.ts';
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
// built. They fly so far (perching, landing and the sanderlings come next): the gulls roam and
// circle on updrafts (Gulls.ts), the terns patrol lanes off the coast (Terns.ts), the pelicans fly
// a line round the island and forage (Pelicans.ts), the frigatebirds soar (Frigates.ts). Their
// routes and goals come from the land (BirdAir.ts), and their numbers follow the coast's length
// (`ROSTER`).
//
// They are a stepped simulation (ARCHITECTURE.md, rule 4), as the sea's schools are
// (SeaLife.ts): every bird steps on a grid of the scene clock, RATE steps a second (a frame takes
// the steps it crosses, none paused), and is drawn between its last two steps, each of the
// samples it keeps blended (Flight.ts `SAMPLE`); its previous pose, for the temporal modes' motion
// vectors, is the blend a frame's time earlier (the same pose when paused). A load, a scene jump
// (`reset`), a clock set back and one moved on more than CATCHUP steps start the birds again
// WARMUP steps before the clock's step: each bird from a start of its own, which its place in the
// roster and that step seed (its generator, `Bird.rng`), so a jump draws what a fresh load at its
// time draws. A bird's plumage and size are its place's alone, the same at every start. The wind is
// the weather's mean wind, held through a frame's steps (BirdAir.ts). No tier changes their cost
// (they are not a registered plant kind, light or pass); the test mode is a paused page, and the
// birds stand where its load's start and warm-up left them.
//
// A debug handle lays every species out in a row, standing and gliding (`lineup`), for comparing
// sizes and checking the draw; a scene jump takes it away (`reset`), since a fresh load has none.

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

// the steps a second, and the steps run before a start's first frame (WARMUP) and the most a frame
// takes before the birds start again where the clock is instead (CATCHUP), as the schools'
const RATE = 20, STEP = 1 / RATE, WARMUP = 4 * RATE, CATCHUP = 3 * RATE;
// The flights and their birds at the reference coast's length (COAST, m: a medium world's, about),
// each scaled by the coast's length and kept to its least: the gulls aloft, the terns, the
// pelicans' line and its foragers, the frigatebirds. Tidewater's bay has 15 gulls (four aloft), 4
// terns, a line of 5 pelicans and 2 foragers, and 5 frigatebirds over a wider sea.
const COAST = 320;
const ROSTER = [
	{ flight: 'gull', kind: BIRD.GULL, n: 6, least: 2 },
	{ flight: 'tern', kind: BIRD.TERN, n: 3, least: 1 },
	{ flight: 'line', kind: BIRD.PELICAN, n: 5, least: 3 },
	{ flight: 'forage', kind: BIRD.PELICAN, n: 2, least: 1 },
	{ flight: 'frigate', kind: BIRD.FRIGATE, n: 2, least: 1 },
] as const;
/** A bird's flight in the roster. */
export type BirdFlight = typeof ROSTER[ number ][ 'flight' ];
// the hashes' salts: a start's generator, a bird's plumage and size
const SALT_START = 0xb1d5, SALT_LOOK = 0x9a1e;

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

// a bird of the roster: its flight and, in the pelicans' line, its place
interface Member { flight: BirdFlight; kind: BirdKind; slot: number }

/** How the birds fly, without anything drawn: their roster on the land and their stepped
 * simulation (tools/island/verify-sea-life.mjs `--birds` runs it headless). */
export class BirdsMotion {

	/** The air they fly in (BirdAir.ts). */
	readonly air: BirdAir;
	/** The pelicans' line, or null where no loop fits off the coast. */
	readonly line: Line | null;
	/** The terns' lanes, or null where no loop fits off the coast. */
	readonly lanes: Lanes | null;
	protected readonly heightAt: ( x: number, z: number ) => number;
	private readonly members: Member[] = [];
	protected readonly birds: Bird[] = [];
	// the clock's step at the last advance, whether the next starts the birds again, and where the
	// last advance's time lies past its step (0 .. 1)
	private stepNumber = 0;
	private restartDue = true;
	protected between = 0;
	private readonly blend = new Float64Array( SAMPLE.N );

	/** `heightAt`: the land's top (m); `habitat`, the sea's habitat over the same land. */
	constructor( heightAt: ( x: number, z: number ) => number, habitat: SeaHabitat ) {

		this.heightAt = heightAt;
		this.air = new BirdAir( heightAt, habitat );
		this.line = Line.round( this.air );
		this.lanes = Lanes.round( this.air );
		const share = this.air.coastLength / COAST;
		for ( const R of ROSTER ) {

			// (without a loop round the island, the line's birds forage and the terns roam as gulls)
			const flight = R.flight === 'line' && ! this.line ? 'forage' : R.flight === 'tern' && ! this.lanes ? 'gull' : R.flight;
			const n = Math.max( R.least, Math.round( R.n * share ) );
			for ( let slot = 0; slot < n; slot ++ ) this.members.push( { flight, kind: R.kind, slot } );

		}
		this.members.forEach( ( m, id ) => {

			const look = hash3i( id, 0, SALT_LOOK ), scale = SCALE[ m.kind ] * ( 0.92 + 0.16 * hash3i( id, 1, SALT_LOOK ) );
			const P = createPose( m.kind, look );
			P.scale = scale;
			const samples: Bird[ 'samples' ] = [ new Float64Array( SAMPLE.N ), new Float64Array( SAMPLE.N ), new Float64Array( SAMPLE.N ) ];
			// (its flight and generator are made at each start: `restart`)
			const rng = mulberry32( id );
			this.birds.push( { id, kind: m.kind, P, samples, f: new Flyer( m.kind, rng, scale ), rng, state: '', t: 0 } );

		} );

	}

	/** The bamboo's culms, whose crowns the birds keep clear of (before the first frame). */
	standOver( culms: readonly Culm[] ): void {

		this.air.standOver( culms );
		this.restartDue = true;

	}

	/** A scene jump: the next advance starts the birds again at its time. */
	reset(): void {

		this.restartDue = true;

	}

	/** Takes the birds to scene time `time`: the steps it crosses (none paused), or a fresh start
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

	/** The birds as the steps left them. */
	get state(): readonly Bird[] {

		return this.birds;

	}

	/** Each bird's flight in the roster (`state`'s order). */
	get flights(): readonly BirdFlight[] {

		return this.members.map( ( m ) => m.flight );

	}

	// starts every bird at step k: its generator from its place and k, its flight's start
	private restart( k: number ): void {

		this.stepNumber = k;
		const time = k * STEP;
		this.members.forEach( ( m, id ) => {

			const a = this.birds[ id ];
			a.rng = mulberry32( Math.floor( hash3i( id, k, SALT_START ) * 4294967296 ) );
			a.f = new Flyer( m.kind, a.rng, a.P.scale );
			a.goal = a.circle = a.home = a.lane = a.slot = a.dir = undefined;
			a.t = 0;
			switch ( m.flight ) {

				case 'gull': startGull( a, this.air ); break;
				case 'tern': startTern( a, this.lanes! ); break;
				case 'line': startLine( a, this.line!, m.slot, time ); break;
				case 'forage': startForage( a, this.air, true ); break;
				case 'frigate': startFrigate( a, this.air ); break;

			}
			a.f.animate( 0 );
			for ( const s of a.samples ) a.f.sample( s );

		} );

	}

	// one step of every bird, to the next step's time
	private step(): void {

		const time = ( this.stepNumber + 1 ) * STEP, air = this.air;
		for ( const a of this.birds ) {

			switch ( a.state ) {

				case 'fly': case 'circle': stepGull( a, air, STEP ); break;
				case 'patrol': stepTern( a, this.lanes!, air, STEP, time ); break;
				case 'line': stepLine( a, this.line!, STEP, time ); break;
				case 'forage': stepForage( a, air, STEP ); break;
				case 'soar': stepFrigate( a, air, STEP ); break;

			}
			// the oldest sample takes the new step's
			const s = a.samples;
			const oldest = s[ 0 ];
			s[ 0 ] = s[ 1 ]; s[ 1 ] = s[ 2 ]; s[ 2 ] = oldest;
			a.f.sample( oldest );

		}
		this.stepNumber ++;

	}

	/** The bird's sample `u` steps past its last but one (-1 .. 1): its samples blended. */
	protected sampleAt( a: Bird, u: number ): Float64Array {

		const s = a.samples, out = this.blend;
		const [ p, q, f ] = u < 0 ? [ s[ 0 ], s[ 1 ], u + 1 ] : [ s[ 1 ], s[ 2 ], u ];
		for ( let i = 0; i < SAMPLE.N; i ++ ) out[ i ] = p[ i ] + ( q[ i ] - p[ i ] ) * f;
		return out;

	}

}

/** The birds drawn (the header). */
export class Birds extends BirdsMotion {

	readonly batch: BirdBatch;
	private poses: Pose[] = [];

	constructor( heightAt: ( x: number, z: number ) => number, habitat: SeaHabitat ) {

		super( heightAt, habitat );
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

	/** A scene jump: no lineup, and the next update starts the birds again at its time. */
	override reset(): void {

		this.clearLineup();
		super.reset();

	}

	/** Takes the birds to scene time `time` and writes the frame's: `dt`, the frame's scene time
	 * (0 paused); `wind`, the weather's mean wind. */
	update( time: number, dt: number, wind: Breeze ): void {

		this.air.wind.x = wind.x; this.air.wind.z = wind.z;
		this.advance( time );
		const batch = this.batch, back = Math.max( this.between - dt * RATE, - 1 );
		batch.begin();
		for ( const a of this.birds ) {

			flightPose( a.P, this.sampleAt( a, back ) );
			storePrevious( a.P );
			flightPose( a.P, this.sampleAt( a, this.between ) );
			batch.write( a.P );

		}
		for ( const P of this.poses ) batch.write( P );
		batch.end();

	}

}
