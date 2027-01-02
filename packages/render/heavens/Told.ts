// A sky told by numbers alone, so that a worker can make the very same one.
import type { LandHeights } from '../clouds/Land.ts';
import type { Library } from '../clouds/Roster.ts';
import { sunAt } from './Day.ts';
import { climeAt, frontOf, locally, SKIES, Skies, skyBetween, type Clime, type SkyKind, type SkyName, type Turn } from './Weathers.ts';

export interface Told {
	seed: number;
	/** the clouds' own seconds: which one the scene's first second is, and how many go by in one of the scene's */
	own: number;
	pace: number;
	/** the hour at the scene's first second, and how many go by in one */
	hour: number;
	hours: number;
	/** the weathers, each from which of the scene's seconds on, the first since ever; a change takes so many */
	weathers: readonly ( readonly [ number, SkyName ] )[];
	takes: number;
	/** m/s of the clouds' own time: the wind, and how fast a new weather comes over the sea with it */
	wind: readonly [ number, number ];
	comes: number;
	/** m by which the low clouds hang higher than over the sea */
	lift?: number;
	/** the places that have a weather of their own */
	climes?: readonly Clime[];
	/** the land under it, where there is some */
	land?: LandHeights;
}

/** The weather over the middle of the world in one of the clouds' own seconds, past or to come. */
export function turnBy( { own, pace, weathers, takes }: Told, t: number ): Turn {

	const s = ( t - own ) / pace, k = Math.max( weathers.filter( ( [ from ] ) => from <= s ).length - 1, 0 ), [ from, to ] = weathers[ k ], f = Math.min( Math.max( ( s - from ) / takes, 0 ), 1 );
	return k === 0 ? { from: to, to, progress: 1 } : { from: weathers[ k - 1 ][ 1 ], to, progress: f * f * ( 3 - 2 * f ) };

}

/** What the weather is at a place, metres east and north, at one of the scene's seconds. */
export function kindAt( told: Told, s: number, at: readonly number[] ): SkyKind {

	const { from, to, progress } = turnBy( told, told.own + ( s + soonerAt( told, at ) ) * told.pace );
	return locally( skyBetween( SKIES[ from ], SKIES[ to ], progress ), told.climes, at );

}

/** The name of the weather that it is there, or is on its way to. */
export function nameAt( told: Told, s: number, at: readonly number[] ): SkyName {

	return told.climes?.find( ( one ) => climeAt( one, at ) > 0.5 )?.weather ?? turnBy( told, told.own + ( s + soonerAt( told, at ) ) * told.pace ).to;

}

/** By how many of the scene's seconds sooner than in the middle of the world a new weather is over a place, metres east and north: over one that lies downwind it is late, and the sum less than nothing. */
function soonerAt( told: Told, [ x, y ]: readonly number[] ): number {

	const front = frontOf( told );
	return ( x * front[ 0 ] + y * front[ 1 ] ) / told.pace;

}

/** How hard it rains over the eye at one of the scene's seconds, 0 to 1, a downpour. */
function rainAt( told: Told, s: number ): number {

	const { from, to, progress } = turnBy( told, told.own + s * told.pace );
	return hardOf( SKIES[ from ].drops * ( 1 - progress ) + SKIES[ to ].drops * progress );

}
function hardOf( drops: number ): number {

	const k = Math.min( Math.max( ( drops - 0.3 ) / 0.7, 0 ), 1 );
	return 0.5 * k * k * ( 3 - 2 * k ) + 0.5 * Math.min( Math.max( drops - 1, 0 ), 1 );

}

/** How hard it rains, how wet that has left what lies open ( 0.6: soaked, 1: under a film of water ), and how much drips from the leaves: 0 to 1. */
export interface Rains { hard: number; wet: number; drips: number }

/** s that it takes, about: to get wet in a downpour; for a film to run off; for what has soaked in to dry; for the leaves to gather drops, and to lose them. It is added up in steps so long. */
const WETS = 9, SHEDS = 100, DRIES = 900, GATHERS = 6, DRIPS = 16, STEP = 0.5;

/** What `long` seconds of the rain that falls at `t` make of what was there. */
function rainedOn( { wet, drips }: Rains, hard: number, long: number ): Rains {

	return {
		hard,
		wet: hard > 0 ? wet + ( 1 - wet ) * ( 1 - Math.exp( - long * hard / WETS ) ) : wet > 0.6 ? 0.5 + ( wet - 0.5 ) * Math.exp( - long / SHEDS ) : wet * Math.exp( - long / DRIES ),
		drips: drips + ( hard - drips ) * ( 1 - Math.exp( - long / ( hard > drips ? GATHERS : DRIPS ) ) ),
	};

}

/** what each sky has come to after so many times MARK whole steps from its first change on: so it never matters who asked before, and who goes to where a weather comes later need not begin again */
const added = new WeakMap<Told, Rains[]>(), MARK = 60;

/** where it has always rained at least so hard all is under water; towards the edge of such a place it is less and less, or who flies over that would find all wet at once */
const SOAKS = 0.15;

/** The rain at a place, metres east and north, at one of the scene's seconds, and what it has left behind. Where a place has a weather of its own it has always been so. */
export function rainsAt( told: Told, s: number, at: readonly number[] ): Rains {

	const all = rainsBy( told, s + soonerAt( told, at ) ), much = Math.max( 0, ...told.climes?.map( ( one ) => climeAt( one, at ) ) ?? [] );
	if ( much === 0 ) return all;
	const hard = hardOf( kindAt( told, s, at ).drops ), mixes = ( a: number, b: number ): number => a * ( 1 - much ) + b * much;
	return { hard, wet: mixes( all.wet, Math.min( hard / SOAKS, 1 ) ), drips: mixes( all.drips, hard ) };

}

/** The rain in the middle of the world at one of the scene's seconds and what it has left behind: the same however the scene got there. */
function rainsBy( told: Told, s: number ): Rains {

	// ( until the first change the weather has been the same for ever )
	const first = told.weathers[ 1 ]?.[ 0 ] ?? Infinity, before = rainAt( told, Math.min( first, s ) ), begins: Rains = { hard: before, wet: before > 0 ? 1 : 0, drips: before };
	if ( s <= first ) return begins;
	const steps = Math.floor( ( s - first ) / STEP );
	const marks = added.get( told ) ?? [ begins ], from = Math.min( marks.length - 1, Math.floor( steps / MARK ) );
	let is = marks[ from ];
	for ( let k = from * MARK; k < steps; k ++ ) {

		is = rainedOn( is, rainAt( told, first + k * STEP ), STEP );
		if ( ( k + 1 ) % MARK === 0 ) marks[ ( k + 1 ) / MARK ] = is;

	}
	added.set( told, marks );
	const { wet, drips } = rainedOn( is, rainAt( told, first + steps * STEP ), s - first - steps * STEP );
	return { hard: rainAt( told, s ), wet, drips: drips > 0.004 ? drips : 0 };

}

export function skiesBy( told: Told, library: Library ): Skies {

	const { seed, own, pace, hour, hours, wind, comes, lift, climes } = told;
	return new Skies( { library, seed, turn: ( t ) => turnBy( told, t ), sun: ( t ) => sunAt( hour + ( t - own ) / pace * hours ).up, wind, comes, lift, climes, ahead: 0.5 } );

}
