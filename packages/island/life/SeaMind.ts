import { hash3i } from '../../render/data.ts';
import type { SeaHabitat } from './SeaHabitat.ts';
import { Room, type Fits } from './SwimPath.ts';
import { SeaNav } from './SeaNav.ts';

// What each group of the sea's life wants, and what it does about it.
//
// Its needs, the activity it chooses and where it finds what it needs. A group of the sea's life (SeaMotion.ts: a school, a pack of large swimmers) has one mind. Its needs
// (`Needs`) are its hunger, its fear, its breath (a turtle's) and the day's own pull to rest (the
// clock's, `restDrive`), each a number from 0 to 1. Its activity is the one of ACTIVITIES whose
// utility is the highest (`choose`, utility scoring as in game AI: Dill, "Introducing GOAP and
// utility" and Mark, "Behavioral Mathematics for Game AI", 2009), the one it is at given STICK more
// so a group does not flap between two at a tie, and none left before it has run HOLD seconds (but
// for a fright or a breath, which cut in at once):
//   - cruise: roaming round its home: to a place within its roam's reach (`Ways.roam`,
//     `GroupNav.roamAt`, the water left longest first) by a way, about it a while (`Ways.linger`),
//     then on to the next; idling, and a predator's search for prey. A run starts on its route
//     (SeaMotion.ts: a place that is a function of the clock) and roams from its first thought
//   - feed: at a place its food lies (`FoodMap`), found in its range; a kind whose food comes to it
//     (the plankton of the reef's water: the chromis, the fusiliers) feeds as it roams
//   - hunt: a predator's, after prey it has perceived (SeaMotion.ts, the hunt)
//   - flee and hide: a school frightened by a predator swims off out of its way (flee); a reef fish
//     goes into its reef (hide)
//   - rest: by night for the kinds about by day, by day for those about by night (`Ways.about`): into
//     the reef, or a slow, loose swim (a fish that cannot hover never stops: Schools.ts
//     SWIM_LEAST), its share eased in over REST_EASE seconds
//   - breathe: a turtle's rise to the surface when its breath runs out
// Hunger rises by itself (`Ways.hungry`: the seconds from sated to starving) and falls while the
// group feeds (`Ways.sate`), or to nothing on a catch; fear rises with a threat near and fades over
// the kind's calm; the breath runs out over its period, slower at rest. The scores (`choose`):
//   breathe 3 when the breath is out; flee or hide 1.5 x fear; rest 1.2 x the day's pull; hunt hunger
//   x the clock's hunting (`huntClock`); feed hunger x (1 - the day's pull); cruise BASE.
//
// Thinking is a step of the group's run (SeaMotion.ts `advance`): a mind thinks every THINK steps, on
// its own step of THINK (its run's index), so the minds' thinking and the ways they search for
// (SeaNav.ts) spread over the steps by a rule of their own, the same whatever the frames. Between
// thoughts the body steers toward what the mind last gave it.
//
// The ways: each group has its own lattice (`GroupNav`: SeaNav.ts over its kind's water, out to its
// range or its roam's reach round its home, the wider, on NAV_CELL metres), made the first time the
// group needs it. So no trip leaves that reach, and the ranges stay what the census measures
// (tools/island/verify-sea-life.mjs `--ecology`). The food in it (`FoodMap`) is read from the land's
// fields on FOOD_CELL metres, within the range, when the lattice is made.
//
// Everything here is a function of the habitat, the group, the needs and the scene clock's step.

/** A group's activity. */
export type Activity = 'cruise' | 'feed' | 'hunt' | 'flee' | 'hide' | 'rest' | 'breathe';
export const ACTIVITIES: readonly Activity[] = [ 'cruise', 'feed', 'hunt', 'flee', 'hide', 'rest', 'breathe' ];

/** What a kind eats: seagrass (the turtles), the algae on the reef's tops and stones (the
 * parrotfish), the plankton of the water (the chromis, the fusiliers, the silversides; the reef's
 * passes richest), the detritus of the bare sand (the mullet), the shellfish and crabs buried in the
 * sand (the eagle rays), fish (the predators: their prey, SeaKinds.ts `prey`) or nothing the sea's
 * life here shows (the whale shark and the jellies, which drift as the clock says). */
export type Food = 'seagrass' | 'algae' | 'plankton' | 'detritus' | 'shellfish' | 'fish';

/** A kind's ways. */
export interface Ways {
	food: Food;
	/** Seconds from sated to starving, and of feeding from starving to sated. */
	hungry: number; sate: number;
	/** When it is about: by day (it rests by night), by night (it rests by day) or at all hours. */
	about: 'day' | 'night' | 'always';
	/** Whether it feeds where its food finds it (on its route) rather than going to it. */
	inPlace?: boolean;
	/** Whether it hides in its reef when frightened rather than swimming off. */
	hides?: boolean;
	/** How far from its home its trips reach (m). */
	range: number;
	/** How far from its home it cruises (m; its range when none): the places it roams between. */
	roam?: number;
	/** How long it stays about each place it roams to before it goes on (s, drawn per place). */
	linger: readonly [ number, number ];
}

/** The scores' constants (the header). */
const BASE = 0.3, STICK = 0.15;
/** The seconds an activity holds before another is chosen (a fright and a breath cut in). */
export const HOLD = 12;
/** The steps between a mind's thoughts. */
export const THINK = 20;
/** How long the rest's share takes to ease in or out (s). */
export const REST_EASE = 20;
/** The fear above which a group flees or hides, and under which it calms. */
export const AFRAID = 0.45, CALM = 0.15;

/** The day's pull to rest at the sun's elevation (degrees): for a kind about by day the night's
 * share (SeaMotion.ts DUSK), for one about by night the day's, its window moved by `offset` degrees
 * (each group's own, so the reef does not empty at one moment). */
export function restDrive( ways: Ways, elevation: number, offset: number ): number {

	if ( ways.about === 'always' ) return 0;
	const night = smooth( 1 + offset, - 4 + offset, elevation );
	return ways.about === 'day' ? night : 1 - night;

}

/** How much a predator hunts at the sun's elevation (degrees): most in the twilight, when the light
 * favours the hunter (Hobson 1972; Major 1978 on the giant trevally), less by day, hardly at all by
 * night: 1 from 4 degrees under the horizon to 10 over it, easing to DAY_HUNT by 30 degrees and to
 * NIGHT_HUNT by 10 under. */
export const DAY_HUNT = 0.25, NIGHT_HUNT = 0.04;
export function huntClock( elevation: number ): number {

	if ( elevation >= 10 ) return 1 + ( DAY_HUNT - 1 ) * smooth( 10, 30, elevation );
	if ( elevation >= - 4 ) return 1;
	return NIGHT_HUNT + ( 1 - NIGHT_HUNT ) * smooth( - 10, - 4, elevation );

}

/** A group's needs and its activity. */
export class Mind {

	hunger: number;
	fear = 0;
	breath = 0;
	/** The rest's share (0 .. 1), eased toward 1 while it rests. */
	rest = 0;
	activity: Activity = 'cruise';
	/** When the activity began (s). */
	since = 0;
	/** The day's pull's offset (degrees) and the group's own hash. */
	readonly offset: number;
	readonly seed: number;
	readonly ways: Ways;
	readonly hunts: boolean;
	/** What it did: seconds per activity, and its hunts (searches begun, strikes, catches). */
	readonly spent: Record<Activity, number> = { cruise: 0, feed: 0, hunt: 0, flee: 0, hide: 0, rest: 0, breathe: 0 };
	strikes = 0;
	catches = 0;
	/** The longest stretches it went starving (hunger 1, the time at rest not counted) and without
	 * rest (a kind that rests), s. */
	starving = 0;
	mostStarving = 0;
	awake = 0;
	mostAwake = 0;

	constructor( ways: Ways, hunts: boolean, seed: number ) {

		this.ways = ways;
		this.hunts = hunts;
		this.seed = seed;
		this.offset = ( hash3i( seed, 7, 0x0ff5 ) - 0.5 ) * 3;
		this.hunger = 0;

	}

	/** The mind at the start of a run at scene time `t` (a load, a scene jump): its needs where the
	 * clock puts them, a function of the time and the group alone. Its hunger runs a saw over its
	 * kind's day of hunger and feeding, its rest is the day's pull, its activity the one its needs
	 * choose. */
	start( t: number, elevation: number ): void {

		const w = this.ways, cycle = w.hungry + w.sate, f = ( ( ( t / cycle + hash3i( this.seed, 3, 0x5a7e ) ) % 1 ) + 1 ) % 1;
		this.hunger = f < w.hungry / cycle ? f * cycle / w.hungry : 1 - ( f * cycle - w.hungry ) / w.sate;
		this.fear = 0;
		const drive = restDrive( w, elevation, this.offset );
		this.rest = drive;
		this.activity = choose( this, drive, huntClock( elevation ), null );
		this.since = t;
		this.starving = 0; this.awake = 0;

	}

	/** The needs carried on `dt` seconds: hunger up (slower at rest), down while it feeds (`feeding`),
	 * fear fading over `calm` seconds or up to `threat` (0 .. 1), the record kept. */
	live( dt: number, feeding: boolean, threat: number, calm: number ): void {

		const w = this.ways;
		this.hunger = Math.min( 1, this.hunger + dt / w.hungry * ( this.activity === 'rest' ? 0.3 : 1 ) );
		if ( feeding ) this.hunger = Math.max( 0, this.hunger - dt / w.sate );
		this.fear = Math.max( this.fear * Math.exp( - dt / calm ), threat );
		this.spent[ this.activity ] += dt;
		// (starving while about: a group asleep hungry looks for no food, and waking it feeds)
		this.starving = this.hunger >= 1 ? this.starving + ( this.activity === 'rest' ? 0 : dt ) : 0;
		this.mostStarving = Math.max( this.mostStarving, this.starving );
		this.awake = w.about !== 'always' && this.rest < 0.5 ? this.awake + dt : 0;
		this.mostAwake = Math.max( this.mostAwake, this.awake );

	}

	/** The rest's share eased `dt` seconds toward its activity's. */
	ease( dt: number ): void {

		const to = this.activity === 'rest' ? 1 : 0;
		this.rest += Math.max( - dt / REST_EASE, Math.min( dt / REST_EASE, to - this.rest ) );

	}

	/** Chooses its activity at scene time `t` (the header), the day's pull `drive`, the clock's hunting
	 * `hunting`; true if it changed. */
	think( t: number, drive: number, hunting: number ): boolean {

		const urgent = ( this.breath >= 1 && this.activity !== 'breathe' ) || ( this.fear >= AFRAID && this.activity !== 'flee' && this.activity !== 'hide' );
		if ( ! urgent && t - this.since < HOLD ) return false;
		const next = choose( this, drive, hunting, this.activity );
		if ( next === this.activity ) return false;
		this.activity = next;
		this.since = t;
		return true;

	}

	/** Its activity set at scene time `t` (a hunt's end, a breath taken). */
	set( activity: Activity, t: number ): void {

		this.activity = activity;
		this.since = t;

	}

}

/** The activity a mind's needs choose (the header's scores), `current` scored STICK more. */
export function choose( m: Mind, drive: number, hunting: number, current: Activity | null ): Activity {

	const w = m.ways, scores: [ Activity, number ][] = [
		[ 'cruise', BASE ],
		[ 'rest', w.about !== 'always' ? 1.2 * drive : 0 ],
		[ m.hunts ? 'hunt' : 'feed', m.hunts ? m.hunger * hunting : m.hunger * ( 1 - drive ) ],
		[ w.hides ? 'hide' : 'flee', m.fear >= AFRAID || ( ( current === 'flee' || current === 'hide' ) && m.fear > CALM ) ? 1.5 * m.fear + 0.5 : 0 ],
		[ 'breathe', m.breath >= 1 ? 3 : 0 ],
	];
	let best: Activity = 'cruise', top = - Infinity;
	for ( const [ a, s ] of scores ) {

		const v = s + ( a === current ? STICK : 0 );
		if ( v > top ) { top = v; best = a; }

	}
	return best;

}

// ------------------------------------------------------------------ the ways and the food

/** The metres round its home a group's lattice reaches past its range, and its largest cell (m). */
export const NAV_MARGIN = 6;
const NAV_CELL = 0.5;
/** The food's lattice (m), and the least food a place holds to be one. */
const FOOD_CELL = 3, FOOD_LEAST = 0.3;

/** A place food lies: its point and how much (0 .. 1). */
export interface FoodPlace { x: number; z: number; food: number }

/** How much of a kind's food lies at ( x, z ), from the land's fields (0 .. 1). */
export function foodAt( H: SeaHabitat, food: Food, x: number, z: number ): number {

	switch ( food ) {

		case 'seagrass': return H.grass( x, z );
		// (a reef body's top, or a stone's side)
		case 'algae': return Math.max( H.reefInside( x, z ) > 0.5 ? 1 : 0, H.offStones( x, z, 1.2 ) ? 0 : 0.8 );
		// (the passes richest, and the deeper water over the sand)
		case 'plankton': return Math.min( 1, H.reefPass( x, z ) + 0.25 * Math.min( 1, Math.max( 0, - H.floor( x, z ) - 2 ) / 4 ) );
		case 'detritus': return H.grass( x, z ) < 0.1 && H.hard( x, z ) < 0.15 ? 1 - Math.min( 1, Math.max( 0, - H.bed( x, z ) - 3 ) / 4 ) : 0;
		case 'shellfish': return H.grass( x, z ) < 0.2 && H.hard( x, z ) < 0.15 && H.bed( x, z ) < - 1.8 ? 1 : 0;
		default: return 0;

	}

}

/** A group's own lattice round its home (SeaNav.ts), the food in it and the places it roams to. */
export class GroupNav {

	readonly nav: SeaNav;
	readonly food: FoodPlace[];
	private readonly home: { x: number; z: number };
	private readonly reach: number;
	// the places it roams to (made the first time it roams)
	private spots: { x: number; z: number }[] | null = null;

	/** `water`: its kind's; `reach`: how far round its home the lattice serves its trips and its
	 * roaming (m); `range`: how far its food is looked for; `need`: the clearance its body keeps
	 * (SeaLayout.ts `courseNeed`). */
	constructor( H: SeaHabitat, water: Fits, home: { x: number; z: number }, reach: number, range: number, need: number, food: Food ) {

		// (on the lattice a course is made on, SeaLayout.ts `courseRoute`, which sees the water's edge as
		// finely as the body's clearance asks)
		this.nav = new SeaNav( new Room( water, home, reach + NAV_MARGIN + need, Math.min( NAV_CELL, need / 2 ) ), need );
		this.home = home;
		this.reach = reach;
		this.food = [];
		if ( food === 'fish' ) return;
		for ( let z = home.z - range; z <= home.z + range; z += FOOD_CELL ) for ( let x = home.x - range; x <= home.x + range; x += FOOD_CELL ) {

			if ( Math.hypot( x - home.x, z - home.z ) > range || ! this.nav.open( x, z ) ) continue;
			const f = foodAt( H, food, x, z );
			if ( f >= FOOD_LEAST ) this.food.push( { x, z, food: f } );

		}

	}

	/** The place to feed at for a group at ( x, z ) with home `home`: the most food, the nearer and
	 * nearer home the better, a hash of `seed` and `draw` (its count of choices) choosing among
	 * equals; none where its range holds no food. */
	feedAt( x: number, z: number, home: { x: number; z: number }, range: number, seed: number, draw: number ): FoodPlace | null {

		let best: FoodPlace | null = null, top = - Infinity;
		this.food.forEach( ( p, k ) => {

			const v = p.food - 0.4 * Math.hypot( p.x - x, p.z - z ) / range - 0.3 * Math.hypot( p.x - home.x, p.z - home.z ) / range + 0.5 * hash3i( seed, k, draw );
			if ( v > top ) { top = v; best = p; }

		} );
		return best;

	}

	/** The next place a group at ( x, z ) roams to: one of the open points of its lattice within its
	 * reach of its home, on a grid of a quarter of the reach (ROAM_CELL's bounds), drawn by a hash of
	 * `seed` and `draw` (its count of choices): one ahead of its heading ( hx, hz ) first (a swimmer
	 * goes on about the way it faces; a place behind it would turn it on the spot), then the one
	 * longest without fish (`stale`, 0 just visited .. 1 not for a long while: the groups take turns
	 * over the water, so none of it lies empty all day) and away from where the other groups of its
	 * layer are now (`crowd`, 0 clear .. 1 on one: so they keep apart at each moment), then one at
	 * least ROAM_LEG of the reach away (AHEAD, STALE, CROWD); none where its reach holds no open
	 * point. */
	roamAt( x: number, z: number, hx: number, hz: number, seed: number, draw: number, stale: ( x: number, z: number ) => number, crowd: ( x: number, z: number ) => number ): { x: number; z: number } | null {

		const home = this.home, R = this.reach;
		if ( ! this.spots ) {

			const cell = Math.min( ROAM_CELL[ 1 ], Math.max( ROAM_CELL[ 0 ], R / 4 ) );
			this.spots = [];
			for ( let j = - Math.floor( R / cell ); j * cell <= R; j ++ ) for ( let i = - Math.floor( R / cell ); i * cell <= R; i ++ ) {

				const px = home.x + i * cell, pz = home.z + j * cell;
				if ( Math.hypot( i, j ) * cell <= R && this.nav.open( px, pz ) ) this.spots.push( { x: px, z: pz } );

			}

		}
		let best: { x: number; z: number } | null = null, top = - Infinity;
		this.spots.forEach( ( p, k ) => {

			const dx = p.x - x, dz = p.z - z;
			const v = hash3i( seed, k, draw ) + ( Math.hypot( dx, dz ) >= ROAM_LEG * R ? 1 : 0 ) + ( dx * hx + dz * hz >= 0 ? AHEAD : 0 ) + STALE * stale( p.x, p.z ) - CROWD * crowd( p.x, p.z );
			if ( v > top ) { top = v; best = p; }

		} );
		return best;

	}

}

// the grid the places a group roams to lie on (m: a quarter of its reach, within these), and the
// share of its reach the next place lies away at least, where one does
const ROAM_CELL = [ 0.75, 3 ] as const, ROAM_LEG = 0.4;
// how much a place ahead of a group and a place's time without fish weigh in choosing where to roam,
// against the hash's draw (0 .. 1) and the leg's (1): ahead before all the rest (a place behind
// turns a school round on itself, and a long one folds and splits), then the water away from the
// other groups now, then the water left longest
const AHEAD = 4, STALE = 2, CROWD = 5;

const smooth = ( a: number, b: number, x: number ) => {

	const t = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) );
	return t * t * ( 3 - 2 * t );

};
