import * as THREE from 'three/webgpu';
import { hash3i, mulberry32 } from '../../../render/data.ts';
import type { TrampleWalker } from '../../world/Trample.ts';
import { BIRD, SPECIES, type BirdKind } from './BirdShapes.ts';
import { createPose, groundPose, setHead, setWings, flapWings, tuckLegs, standHeight, storePrevious, qYawPitchRoll, type Pose } from './BirdPose.ts';
import { BirdBatch } from './BirdBatch.ts';
import type { BirdWaves } from './BirdMaterial.ts';
import { BirdAir, type Stand } from './BirdAir.ts';
import { findPerches, type Perch } from './BirdPerches.ts';
import { FLIGHT, Flyer, MODE, SAMPLE, birdPose, type Breeze } from './Flight.ts';
import { waveShare, type Bird, type Coast, type Near } from './Aloft.ts';
import { GULL_TOP, startGull, startPerchedGull, stepGull } from './Gulls.ts';
import { Lanes, startTern, stepTern } from './Terns.ts';
import { Line, startForage, startLine, startRestingPelican, stepLine, stepPelican } from './Pelicans.ts';
import { FRIGATE_TOP, startFrigate, stepFrigate } from './Frigates.ts';
import { findBeaches, layFlocks, startFlock, startSanderling, stepFlock, stepSanderling, type Flock } from './Sanderlings.ts';
import { BirdSplash } from './Splash.ts';
import type { SprayLight } from '../../../render/index.ts';
import type { SeaHabitat } from '../SeaHabitat.ts';
import { SEA_LEVEL } from '../../world/ChunkDerived.ts';
import { pineCrown } from '../../world/Pine.ts';
import { palmCrown } from '../../world/Palm.ts';
import type { BroadleafSite, PalmSite } from '../../world/PlantSites.ts';

// The seabirds of the island's coast, tidewater's (4811ba4) in their real colours.
//
// They are laughing gulls, royal terns, brown pelicans, magnificent frigatebirds and sanderlings.
//
// They are drawn at the island's scale, larger than life as the sea's creatures are, so that the
// island view, which looks down from tens of metres, does not lose them: `SCALE` over tidewater's
// model (BirdShapes.ts), by the rule in docs/design/life-and-islanders.md (The coast's birds).
//
// The URL option `birds=off` (IslandSettings.ts) leaves them out: nothing of them is built. The
// gulls roam, circle on updrafts and come down onto perches (Gulls.ts, Perching.ts), the terns
// patrol lanes off the coast, hover and plunge (Terns.ts), the pelicans fly a line round the
// island, forage, plunge, float and rest on low perches (Pelicans.ts), the frigatebirds soar
// (Frigates.ts), and the sanderlings work the water's edge on the beaches in flocks
// (Sanderlings.ts), where the sand's share of the shore (`sandAt`) says the coast is a beach.
// Their routes, goals, perches and beaches come from the land (BirdAir.ts, BirdPerches.ts), and
// their numbers follow the coast's length (`ROSTER`) or the beaches' (Sanderlings.ts). A plunge
// splashes (Splash.ts), and a bird on or just over the sea rides its long waves (BirdMaterial.ts).
//
// They keep from the islanders (Perching.ts, Pelicans.ts): the game's walkers, read once a frame
// where their feet are and how fast they go, held through the frame's steps (`update`); the gulls
// roam near them too. The walkers' places are not a function of the scene clock (the game's clock
// runs apart from it), so in the game the birds follow the calls made, not the scene time alone;
// the art review (`?review`) passes none, and its birds are the scene time's alone. The day's
// share (the sun's elevation, read once a frame) sends the gulls to their perches at dusk.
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

/** The highest a bird's body flies (m over the sea): the top of the frigatebirds' circles
 * (Frigates.ts) or of the gulls' updrafts (Gulls.ts). */
export const FLIGHT_TOP = Math.max( FRIGATE_TOP, GULL_TOP );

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

// The steps a second: a frame's at 60 frames a second. A frame draws its pose blended in a
// straight line between two steps, so at fewer steps a quick move (a sanderling's pivot or peck, a
// head flick, a pull-up) was drawn as straight pieces with a corner every few frames; all the
// birds' steps together cost a few microseconds. Then the steps run before a start's first frame
// (WARMUP) and the most a frame takes before the birds start again where the clock is instead
// (CATCHUP), as the schools', and the samples kept (KEPT): the last two, and the steps back to a
// frame's time before them for its previous pose (a frame's scene time is at most 1/20 s: render's
// SceneFrame.ts).
const RATE = 60, STEP = 1 / RATE, WARMUP = 4 * RATE, CATCHUP = 3 * RATE, KEPT = 2 + Math.ceil( RATE / 20 );
// The flights and their birds at the reference coast's length (COAST, m: a medium world's, about),
// each scaled by the coast's length and kept to its least: the gulls aloft, the terns, the
// pelicans' line and its foragers, the frigatebirds. Tidewater's bay has 15 gulls (four aloft), 4
// terns, a line of 5 pelicans and 2 foragers, and 5 frigatebirds over a wider sea.
const COAST = 320;
// The roster's places: the gulls aloft, perched on rock (on any perch where the coast has none) and
// loafing on the sand, the terns, the
// pelicans' line, its foragers and those resting on low perches, the frigatebirds. Tidewater's bay
// has 15 gulls (seven perched, four on the beach, four aloft), 4 terns, 9 pelicans (a line of 5, 2
// foragers, 2 resting) and 5 frigatebirds over a wider sea.
const ROSTER = [
	{ flight: 'gull', kind: BIRD.GULL, n: 4, least: 1 },
	{ flight: 'perch', kind: BIRD.GULL, n: 6, least: 2 },
	{ flight: 'sand', kind: BIRD.GULL, n: 4, least: 1 },
	{ flight: 'tern', kind: BIRD.TERN, n: 3, least: 1 },
	{ flight: 'line', kind: BIRD.PELICAN, n: 5, least: 3 },
	{ flight: 'forage', kind: BIRD.PELICAN, n: 2, least: 1 },
	{ flight: 'rest', kind: BIRD.PELICAN, n: 2, least: 1 },
	{ flight: 'frigate', kind: BIRD.FRIGATE, n: 2, least: 1 },
] as const;
/** A bird's place in the roster: how it starts (a sanderling's, in a flock on a beach). */
export type BirdFlight = typeof ROSTER[ number ][ 'flight' ] | 'sanderling';
// the hashes' salts: a start's generator, a bird's plumage and size
const SALT_START = 0xb1d5, SALT_LOOK = 0x9a1e;
// the splashes kept (the oldest gives way to a new one)
const SPLASHES = 16;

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

// a bird of the roster: its place, its species, its number among the place's `of`, and a
// sanderling's flock
interface Member { flight: BirdFlight; kind: BirdKind; slot: number; of: number; flock?: number }
const _v = new THREE.Vector2(), _w = new THREE.Vector2();
// how long ago a walker's second place is read, for its speed (s of its trail's clock)
const PACE = 0.5;
// the day's share by the sun's elevation (degrees): night under the first, day over the second
const DAWN = [ - 4, 2 ] as const;

/** What stands over the land for the birds (`standOver`): the bamboo's culms as they are, each pine
 * and each palm by its crown (world/Pine.ts `pineCrown`, world/Palm.ts `palmCrown`). */
export function plantStands( culms: readonly Stand[], pines: readonly BroadleafSite[], palms: readonly PalmSite[] ): Stand[] {

	return [
		...culms,
		...pines.map( ( p ) => ( { x: p.x, y: p.y, z: p.z, ...pineCrown( p ) } ) ),
		...palms.map( ( p ) => ( { y: p.y, ...palmCrown( p ) } ) ),
	];

}

/** How the birds fly, without anything drawn: their roster on the land and their stepped
 * simulation (tools/island/verify-sea-life.mjs `--birds` runs it headless). */
export class BirdsMotion {

	/** The air they fly in (BirdAir.ts). */
	readonly air: BirdAir;
	/** The pelicans' line, or null where no loop fits off the coast. */
	readonly line: Line | null;
	/** The terns' lanes, or null where no loop fits off the coast. */
	readonly lanes: Lanes | null;
	/** The perches round the coast (BirdPerches.ts), found at the first advance. */
	perches: Perch[] = [];
	/** The people the birds keep from, and the day's share (1 by day, 0 by night): what a frame
	 * sets, held through its steps (the header). */
	readonly near: Near[] = [];
	day = 1;
	/** The splashes made, each ( scene time, x, z, size ), the newest at `splashCount - 1` modulo
	 * SPLASHES (none made: the time is -Infinity). */
	readonly splashes = new Float64Array( SPLASHES * 4 );
	splashCount = 0;
	protected readonly heightAt: ( x: number, z: number ) => number;
	private members: Member[] = [];
	// the order the members start in (`restart`)
	private startOrder: number[] = [];
	protected birds: Bird[] = [];
	// whether the perches and the roster are laid out, and the perches the perched gulls start on
	private laidOut = false;
	private onRock: ( p: Perch ) => boolean = () => true;
	// the clock's step at the last advance, whether the next starts the birds again, and where the
	// last advance's time lies past its step (0 .. 1)
	private stepNumber = 0;
	private restartDue = true;
	protected between = 0;
	private readonly blend = new Float64Array( SAMPLE.N );
	// what each step reads (Aloft.ts `Coast`)
	private readonly coast: { air: BirdAir; perches: Perch[]; near: Near[]; day: number; time: number; splash( x: number, z: number, k: number ): void };
	// the sand's share of the shore, and the sanderlings' flocks
	private readonly sandAt: ( ( x: number, z: number ) => number ) | null;
	private flocks: Flock[] = [];
	/** The beaches' lengths (m) the sanderlings found, longest first (Sanderlings.ts), at the first
	 * advance. */
	beaches: number[] = [];

	/** `heightAt`: the land's top (m); `habitat`, the sea's habitat over the same land; `sandAt`, the
	 * sand's share of the shore nearest a point (0 .. 1; none: no sanderlings). */
	constructor( heightAt: ( x: number, z: number ) => number, habitat: SeaHabitat, sandAt: ( ( x: number, z: number ) => number ) | null = null ) {

		this.heightAt = heightAt;
		this.air = new BirdAir( heightAt, habitat );
		this.line = Line.round( this.air );
		this.lanes = Lanes.round( this.air );
		this.sandAt = sandAt;
		const splashes = this.splashes;
		this.coast = {
			air: this.air, perches: this.perches, near: this.near, day: 1, time: 0,
			splash: ( x, z, k ) => {

				const o = ( this.splashCount ++ % SPLASHES ) * 4;
				splashes[ o ] = this.coast.time; splashes[ o + 1 ] = x; splashes[ o + 2 ] = z; splashes[ o + 3 ] = k;

			},
		};

	}

	// The perches and the roster, from the land and the crowns: each place of the roster scaled by
	// the coast's length, a place whose perches or loop the island lacks flying instead (the line's
	// pelicans and the resting ones forage, the terns and the perched gulls roam as gulls).
	private layout(): void {

		this.perches = this.coast.perches = findPerches( this.air );
		// (on a low coast with no rock, the perched gulls stand on the sand too)
		const rock = this.perches.some( ( p ) => p.kind === 'rock' );
		this.onRock = rock ? ( p ) => p.kind === 'rock' : () => true;
		const has = ( flight: BirdFlight ) => this.perches.some( flight === 'sand' ? ( p ) => p.kind === 'sand' : flight === 'perch' ? this.onRock : ( p ) => p.pelican );
		const share = this.air.coastLength / COAST;
		this.members = [];
		for ( const R of ROSTER ) {

			const flight: BirdFlight = R.flight === 'line' && ! this.line ? 'forage'
				: R.flight === 'tern' && ! this.lanes ? 'gull'
					: ( R.flight === 'perch' || R.flight === 'sand' ) && ! has( R.flight ) ? 'gull'
						: R.flight === 'rest' && ! has( 'rest' ) ? 'forage' : R.flight;
			const n = Math.max( R.least, Math.round( R.n * share ) );
			for ( let slot = 0; slot < n; slot ++ ) this.members.push( { flight, kind: R.kind, slot, of: n } );

		}
		// the sanderlings: their flocks on the beaches (Sanderlings.ts)
		const beaches = this.sandAt ? findBeaches( this.air, this.sandAt ) : [];
		this.beaches = beaches.map( ( b ) => b.length ).sort( ( a, b ) => b - a );
		const laid = layFlocks( beaches );
		this.flocks = laid.map( ( L, flock ) => {

			const birds: number[] = [];
			for ( let slot = 0; slot < L.n; slot ++ ) {

				birds.push( this.members.length );
				this.members.push( { flight: 'sanderling', kind: BIRD.SANDERLING, slot, of: L.n, flock } );

			}
			return {
				beach: L.beach, s0: L.s0, s1: L.s1, birds, rng: mulberry32( flock ), state: 'feed', s: 0, drift: 1, alarm: 0, wary: false, away: 1, cs: 0,
				path: null, len: 0, at: 0, px: 0, py: 0, pz: 0, hx: 0, hz: 0,
			};

		} );
		const first = ( m: Member ) => m.flight === 'rest' ? 0 : 1;
		this.startOrder = this.members.map( ( _, id ) => id ).sort( ( i, j ) => first( this.members[ i ] ) - first( this.members[ j ] ) || i - j );
		this.birds = this.members.map( ( m, id ) => {

			const look = hash3i( id, 0, SALT_LOOK ), scale = SCALE[ m.kind ] * ( 0.92 + 0.16 * hash3i( id, 1, SALT_LOOK ) );
			const P = createPose( m.kind, look );
			P.scale = scale;
			const samples = Array.from( { length: KEPT }, () => new Float64Array( SAMPLE.N ) );
			// (its flight and generator are made at each start: `restart`)
			const rng = mulberry32( id );
			return { id, kind: m.kind, P, samples, f: new Flyer( m.kind, rng, scale ), rng, state: '', t: 0 };

		} );
		this.laidOut = true;

	}

	/** What stands over the ground (the bamboo's culms, the trees: BirdAir.ts `Stand`), whose
	 * crowns the birds keep clear of and perch out from under (before the first frame). */
	standOver( stands: readonly Stand[] ): void {

		this.air.standOver( stands );
		this.laidOut = false;
		this.restartDue = true;

	}

	/** A scene jump: the next advance starts the birds again at its time. */
	reset(): void {

		this.restartDue = true;

	}

	/** Takes the birds to scene time `time`: the steps it crosses (none paused), or a fresh start
	 * WARMUP steps back and the steps from there (the header). */
	advance( time: number ): void {

		if ( ! this.laidOut ) this.layout();
		this.coast.day = this.day;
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

	/** Each bird's place in the roster (`state`'s order). */
	get flights(): readonly BirdFlight[] {

		return this.members.map( ( m ) => m.flight );

	}

	// starts every bird at step k: its generator from its place and k, its place's start, the
	// perches free and the splashes gone
	private restart( k: number ): void {

		this.stepNumber = k;
		const time = this.coast.time = k * STEP;
		for ( const p of this.perches ) p.bird = - 1;
		this.splashes.fill( - Infinity );
		this.splashCount = 0;
		const coast = this.coast as Coast;
		this.flocks.forEach( ( F, i ) => startFlock( F, i, k ) );
		// (the resting pelicans first: they take only the low perches, which the gulls would fill)
		for ( const id of this.startOrder ) {

			const m = this.members[ id ], a = this.birds[ id ];
			a.rng = mulberry32( Math.floor( hash3i( id, k, SALT_START ) * 4294967296 ) );
			a.f = new Flyer( m.kind, a.rng, a.P.scale );
			a.goal = a.circle = a.home = a.lane = a.slot = a.dir = a.perch = a.landing = a.head = undefined;
			a.shuffle = a.stretch = a.fold = a.alarm = a.twist = a.run = undefined;
			a.t = 0;
			switch ( m.flight ) {

				case 'gull': startGull( a, coast ); break;
				case 'perch': startPerchedGull( a, coast, this.perchFor( m, this.onRock ) ); break;
				case 'sand': startPerchedGull( a, coast, this.perchFor( m, ( p ) => p.kind === 'sand' ) ); break;
				case 'tern': startTern( a, this.lanes! ); break;
				case 'line': startLine( a, this.line!, m.slot, time ); break;
				case 'forage': startForage( a, this.air, true ); break;
				case 'rest': startRestingPelican( a, coast, this.perchFor( m, ( p ) => p.pelican ) ); break;
				case 'frigate': startFrigate( a, this.air ); break;
				case 'sanderling': startSanderling( a, this.air, this.flocks[ m.flock! ], m.flock! ); break;

			}
			if ( a.f.mode === MODE.AIR ) a.f.animate( 0 );
			a.f.wave = this.wave( a );
			for ( const s of a.samples ) a.f.sample( s );

		}

	}

	// the perch a member of the roster starts on: its share of the way round the perches of its
	// kind, or the next free one past it; null with none free
	private perchFor( m: Member, kind: ( p: Perch ) => boolean ): Perch | null {

		const list = this.perches.filter( kind );
		for ( let i = 0; i < list.length; i ++ ) {

			const p = list[ ( Math.floor( ( m.slot + 0.5 ) * list.length / m.of ) + i ) % list.length ];
			if ( p.bird < 0 ) return p;

		}
		return null;

	}

	// how much the sea's long waves lift `a` (Aloft.ts `waveShare`; none standing)
	private wave( a: Bird ): number {

		const f = a.f;
		return f.mode === MODE.STAND ? 0 : waveShare( this.air, f.x, f.y, f.z );

	}

	// one step of every bird, to the next step's time
	private step(): void {

		const time = this.coast.time = ( this.stepNumber + 1 ) * STEP, coast = this.coast as Coast, air = this.air;
		// (the flocks before their birds)
		for ( const F of this.flocks ) stepFlock( F, this.birds, coast, STEP );
		for ( const a of this.birds ) {

			switch ( a.kind ) {

				case BIRD.GULL: stepGull( a, coast, STEP ); break;
				case BIRD.TERN: if ( this.lanes && a.lane ) stepTern( a, this.lanes, coast, STEP ); else stepGull( a, coast, STEP ); break;
				case BIRD.PELICAN: if ( a.state === 'line' ) stepLine( a, this.line!, STEP, time ); else stepPelican( a, coast, STEP ); break;
				case BIRD.FRIGATE: stepFrigate( a, air, STEP ); break;
				case BIRD.SANDERLING: stepSanderling( a, this.flocks[ a.run!.flock ], this.birds, coast, STEP ); break;

			}
			a.f.wave = this.wave( a );
			// the oldest sample takes the new step's
			const s = a.samples, oldest = s[ 0 ];
			s.copyWithin( 0, 1 );
			s[ KEPT - 1 ] = oldest;
			a.f.sample( oldest );

		}
		this.stepNumber ++;

	}

	/** The sample bird `a` is drawn from at the time of the last `advance` (Flight.ts `SAMPLE`):
	 * shared, overwritten by the next call. */
	drawn( a: Bird ): Float64Array {

		return this.sampleAt( a, this.between );

	}

	/** The bird's sample `u` steps past its last but one (2 - KEPT .. 1): its samples blended; of
	 * two samples in different modes, the nearer. */
	protected sampleAt( a: Bird, u: number ): Float64Array {

		const s = a.samples, out = this.blend, at = KEPT - 2 + u;
		const i = Math.min( Math.max( Math.floor( at ), 0 ), KEPT - 2 ), p = s[ i ], q = s[ i + 1 ], f = at - i;
		if ( p[ SAMPLE.MODE ] !== q[ SAMPLE.MODE ] ) out.set( f < 0.5 ? p : q );
		else for ( let i = 0; i < SAMPLE.N; i ++ ) out[ i ] = p[ i ] + ( q[ i ] - p[ i ] ) * f;
		return out;

	}

}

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
