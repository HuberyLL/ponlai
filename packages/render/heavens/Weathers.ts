// The weathers as one table of numbers, and all that is up in the sky at a moment.
//
// A weather is these numbers and nothing else, and between two weathers the numbers lie between theirs.
// They decide what is born, how damp the layers are and where rain falls. A cloud that is up already
// lives its own life out (clouds/Roster.ts), and what is to come is over the sea first, for it comes
// with the wind: so no change is ever seen to jump. All of it is worked out from the seed and the time
// alone, and any moment can be asked for by itself.
//
// Metres and the clouds' own seconds, of which several go by in one of the scene's; x east, y north, z up.
import type { Air } from '../clouds/Air.ts';
import type { Cloud, Sheet, Shower } from '../clouds/Clouds.ts';
import { Roster, hash, mixed, type Library, type Up, type Weather } from '../clouds/Roster.ts';
import { PLAIN, SOON, TIMES, layersAloft, towersAt, windsOf, type AloftOptions, type Laid } from './Aloft.ts';
import { MOON } from './Day.ts';
import { airAt, step } from './Hours.ts';
import type { Field } from './Lightning.ts';

type V2 = readonly [ number, number ];
export type SkyName = 'clear' | 'fair' | 'cloudy' | 'mist' | 'overcast' | 'rain' | 'storm';
export interface SkyKind {
	/** the heaped clouds low down, and what has spread above them */
	low: Weather;
	over: Weather;
	/** g/m3 that the dark ragged layer holds more than it was grown with, and the light even one above it; at NONE there is none */
	dark: number;
	veil: number;
	/** how thick the wisps of ice are; how likely there are rows of small clouds under them; how likely a place far out has a tower (Aloft.ts) */
	ice: number;
	rows: number;
	towers: number;
	/** how many rags fly low over the sea, 0 to 1 */
	rags: number;
	/** 1/km that the haze turns away over the sea, and km in which it falls to a third */
	haze: number;
	thin: number;
	/** 0: dry, 1: rain, 2: a storm's */
	drops: number;
	/** how much of the land's hollows a sea of clouds fills when it is at its fullest, and how much of it hangs at the sides of mountains, 0 to 1 ( Pooled.ts ) */
	pools: number;
	bands: number;
}
/** A place that has a weather of its own, whatever it is elsewhere: round `at` ( m, east and north ) all is so within `wide` metres, and `edge` metres farther on nothing is. */
export interface Clime { at: V2; wide: number; edge: number; weather: SkyName }
/** How much of its own weather a place has, 0 to 1. */
export const climeAt = ( { at, wide, edge }: Clime, [ x, y ]: readonly number[] ): number => 1 - step( wide, wide + edge, Math.hypot( x - at[ 0 ], y - at[ 1 ] ) );
/** What a weather is at a place, where that has one of its own. */
export const locally = ( kind: SkyKind, climes: readonly Clime[] | undefined, at: readonly number[], of: Readonly<Record<SkyName, SkyKind>> = SKIES ): SkyKind => climes?.reduce( ( now, one ) => skyBetween( now, of[ one.weather ], climeAt( one, at ) ), kind ) ?? kind;
/** The weather over the middle of the world at a time: on its way from one to another, or at rest at `to` with `progress` 1. */
export interface Turn { from: SkyName; to: SkyName; progress: number }

const NONE = - 2.8;
const LOW: Weather = { banks: [ 0.14, 0.62, 0.97 ], heaps: [ 0.42, 0.5, 0.92 ], puffs: [ 0.45, 0.34, 0.9 ], tall: 0.12, base: 780, wet: 0, rough: 0.13, crisp: 0.16, ebb: 0, flat: 1, faint: 1, spread: 1, torn: 0.16, loose: 0 };
/** The clouds above, where there are none. */
const OFF: Weather = { ...LOW, banks: [ 0, 0.35, 0.85 ], heaps: [ 0, 0.4, 0.9 ], puffs: [ 0, 0.3, 0.9 ], base: 3400, faint: 0.16, flat: 0.45, spread: 2.2, torn: 0.25, tall: 0, rough: 0.2, crisp: 0 };
/** Under a closed sky no sun warms the sea: what is heaped lies lower, thin and with a soft edge, and the dark ragged layer is what one sees. */
const CLOSED: Weather = { ...LOW, tall: 0.04, banks: [ 0.5, 0.3, 0.85 ], heaps: [ 0.42, 0.35, 0.85 ], puffs: [ 0.06, 0.3, 0.85 ], wet: 0.05, torn: 0.14, flat: 0.7, spread: 1.35, ebb: 0.2, rough: 0.12, crisp: 0.03, faint: 0.3, base: 720 };
export const SKIES: Readonly<Record<SkyName, SkyKind>> = {
	clear: { low: { ...LOW, tall: 0.03, puffs: [ 0.16, 0.45, 0.92 ], heaps: [ 0.12, 0.55, 0.95 ], banks: [ 0.03, 0.66, 0.98 ] }, over: OFF, dark: NONE, veil: NONE, ice: 0.5, rows: 0.3, towers: 0.03, rags: 0, haze: 0.03, thin: 1.6, drops: 0, pools: 0.62, bands: 0.35 },
	fair: { low: { ...LOW, tall: 0.05, puffs: [ 0.2, 0.34, 0.9 ], heaps: [ 0.36, 0.5, 0.92 ], banks: [ 0.14, 0.62, 0.97 ] }, over: { ...OFF, banks: [ 0.3, 0.35, 0.85 ], heaps: [ 0.15, 0.4, 0.9 ] }, dark: NONE, veil: NONE, ice: 0.25, rows: 0.45, towers: 0.08, rags: 0, haze: 0.038, thin: 1.8, drops: 0, pools: 0.78, bands: 0.6 },
	cloudy: { low: { ...LOW, tall: 0.08, banks: [ 0.7, 0.25, 0.75 ], heaps: [ 0.6, 0.3, 0.85 ], puffs: [ 0.25, 0.3, 0.85 ], wet: 0.08, spread: 1.35 }, over: { ...OFF, base: 3100, faint: 0.35, flat: 0.5, torn: 0.08, banks: [ 0.3, 0.35, 0.85 ], heaps: [ 0.12, 0.4, 0.9 ] }, dark: NONE, veil: NONE, ice: 0.1, rows: 0.4, towers: 0.16, rags: 0, haze: 0.044, thin: 2, drops: 0, pools: 0.84, bands: 0.75 },
	mist: { low: { ...LOW, tall: 0.02, banks: [ 0.5, 0.4, 0.85 ], heaps: [ 0.3, 0.4, 0.88 ], puffs: [ 0.1, 0.34, 0.9 ], faint: 0.5, spread: 1.6, torn: 0.3, rough: 0.16, crisp: 0.02, wet: 0.04 }, over: { ...OFF, faint: 0.3, banks: [ 0.5, 0.3, 0.8 ], heaps: [ 0.2, 0.4, 0.9 ] }, dark: NONE, veil: NONE, ice: 0.35, rows: 0.5, towers: 0, rags: 0.3, haze: 0.055, thin: 1.6, drops: 0, pools: 1, bands: 1 },
	overcast: { low: CLOSED, over: OFF, dark: - 0.75, veil: 0, ice: 0, rows: 0, towers: 0, rags: 0.2, haze: 0.045, thin: 2.2, drops: 0, pools: 0.86, bands: 0.85 },
	rain: { low: { ...CLOSED, base: 700 }, over: OFF, dark: - 0.62, veil: 0.05, ice: 0, rows: 0, towers: 0, rags: 0.7, haze: 0.055, thin: 2.2, drops: 1, pools: 0.95, bands: 1 },
	storm: { low: { ...LOW, tall: 0, banks: [ 0.9, 0.2, 0.7 ], heaps: [ 0.7, 0.3, 0.8 ], puffs: [ 0.2, 0.3, 0.85 ], torn: 0.3, ebb: 0.6, base: 620, rough: 0.18, flat: 1, spread: 1.3 }, over: OFF, dark: - 0.1, veil: 0.3, ice: 0, rows: 0, towers: 0.2, rags: 1, haze: 0.06, thin: 2.2, drops: 2, pools: 0.7, bands: 0.9 },
};

const between = ( p: number, q: number, f: number ) => p * ( 1 - f ) + q * f;
export function skyBetween( a: SkyKind, b: SkyKind, f: number ): SkyKind {

	if ( f <= 0 || a === b ) return a;
	if ( f >= 1 ) return b;
	return {
		low: mixed( a.low, b.low, f ), over: mixed( a.over, b.over, f ), dark: between( a.dark, b.dark, f ), veil: between( a.veil, b.veil, f ), ice: between( a.ice, b.ice, f ), rows: between( a.rows, b.rows, f ),
		haze: between( a.haze, b.haze, f ), thin: between( a.thin, b.thin, f ), drops: between( a.drops, b.drops, f ), towers: between( a.towers, b.towers, f ), rags: between( a.rags, b.rags, f ), pools: between( a.pools, b.pools, f ), bands: between( a.bands, b.bands, f ),
	};

}

/** Rags of cloud low over the sea, torn and quick to go, under the rain and before it. */
const RAGS: Weather = { ...LOW, tall: 0, banks: [ 0, 0.3, 0.8 ], heaps: [ 0, 0.3, 0.8 ], puffs: [ 0.6, 0.3, 0.8 ], base: 330, wet: - 0.06, rough: 0.4, crisp: 0, flat: 0.3, faint: 0.25, spread: 0.65, torn: 0.45, loose: 1 };

/** How far a dark layer counts as closed. */
const shut = ( dark: number ) => step( NONE + 1.2, - 1, dark );
/** How far it is a storm's: higher, thicker, darker, with hard edges. */
const stormy = ( { drops }: SkyKind ) => step( 1, 2, drops );

/** How little warm air the ground still sends up, by the sun's height: 1 from sunset to sunrise. */
const calm = ( high: number ) => 1 - step( - 2, 13, high );

/** How far the night is on: the great moon lights the world. */
const moonlit = ( high: number ) => step( - 5, - 11, high );

/**
 * What the hour does to heaped clouds: as the sun goes the ground sends nothing up any more, and what is left sinks, spreads and
 * thins. Later the sea, warmer than the air by then, sends up new ones, softer at the edges than the day's. Under a closed sky the
 * hour makes no difference.
 */
function lowAt( { low, dark }: SkyKind, high: number ): Weather {

	const f = calm( high ) * ( 1 - shut( dark ) );
	if ( f <= 0 ) return low;
	const some = ( [ many, from, to ]: Weather[ 'banks' ], share: number ) => [ many * share, from, to ] as const;
	const dusk = {
		...low, banks: some( low.banks, 0.75 ), heaps: some( low.heaps, 0.6 ), puffs: some( low.puffs, 0.5 ),
		tall: 0, crisp: 0, rough: 0.2, flat: low.flat * 0.55, spread: low.spread * 1.45, faint: low.faint * 0.08, torn: Math.max( low.torn, 0.3 ), loose: 1,
	};
	const night = {
		...low, banks: some( low.banks, 0.9 ), heaps: some( low.heaps, 0.8 ), puffs: some( low.puffs, 0.7 ),
		crisp: low.crisp * 0.6, rough: 0.15, flat: low.flat * 0.9, spread: low.spread * 1.1, faint: low.faint * 0.9, torn: Math.max( low.torn, 0.2 ), loose: 0.35,
	};
	return mixed( low, mixed( dusk, night, moonlit( high ) ), f );

}

/**
 * What is left of a cloud's water where it stands before the great moon at night, 0 to 1. The moon lights a cloud all round it from the
 * front, and a full one is bright; before its face a full one would be dark with a bright rim, and hide it: there it is a thin
 * one, and the light comes through.
 */
function beforeMoon( { at: [ x, y, z ], tall, half }: Up ): number {

	const h = z + 1200 * tall, far = Math.hypot( x, y, h ), a = MOON.way * Math.PI / 180, e = MOON.up * Math.PI / 180;
	const off = Math.acos( Math.min( ( ( x * Math.cos( a ) + y * Math.sin( a ) ) * Math.cos( e ) + h * Math.sin( e ) ) / far, 1 ) ) - Math.atan( half / far );
	return 0.1 + 0.9 * step( 22, 55, off * 180 / Math.PI );

}

/** Layers of the weather's own; `turn`: degrees. */
const LAYERS = {
	/** a storm's dark layer hangs higher, is thicker and closed; by day light comes in under the rim of either, at night nothing is brighter than the cloud but the sky beyond it, and that would be a line or a few lights on the horizon: then the layer goes on */
	dark: { page: { run: 'deck3', t: 5400 }, laid: ( w: SkyKind, high: number ): Laid | null => {

		if ( w.dark <= NONE + 0.05 ) return null;
		const g = stormy( w ), day = step( - 1, 2, high ), base = 170 + 210 * g;
		return { ...PLAIN, base, swing: 1.3 + 0.9 * g, patch: 8000 - 1000 * g, fine: g, faint: 0.5 * 4.2 ** g, long: 2, rough: 0.15, crisp: 0.03 + 0.03 * g, seed: 27, ebb: ( 0.3 + 0.9 * g ) * day, rim: 9000 - 1500 * g, torn: 0.25 + 0.05 * g, wide: 1.4, turn: - 8, steep: 8 - 2 * g, sharp: 3 + 2 * g, tall: 1.5 + 0.3 * g, foot: 600 - 300 * Math.min( w.drops, 1 ) };

	} },
	veil: { page: { run: 'deck2', t: 3600 }, laid: ( w: SkyKind, high: number ): Laid | null => {

		if ( w.veil <= NONE + 0.05 ) return null;
		const g = stormy( w ), rim = g * step( - 1, 2, high );
		return { ...PLAIN, base: 2900, swing: 0.4 + 0.2 * g, patch: 5000, faint: 1 + 2 * g, rough: 0.06, seed: 7, tall: 0.6 + 0.9 * g, wide: 1.5, ebb: 1.5 * rim, rim: 30000, torn: 0.1 };

	} },
} as const;
type LayerName = keyof typeof LAYERS;
/** Rain over high land, which is seen from miles away, hides so much of what it hides over the sea: a mountain ten miles off stands pale behind a shower, and is not gone. */
const THINNER = { drizzle: 0.12, curtains: 0.04 };
/**
 * Over high land all of the dark layer hangs over the eye, which stands among it by the sea. A closed one lets less light in under its rim there: that
 * lights a whole sea of clouds, not a narrow strip. One that rains goes on without end, or far mountains would stand in the sun behind the rain, whiter than
 * the sky. And a storm's is thinner, or it would be night under it.
 */
const overHigh = ( { ebb, faint }: Laid, of: SkyKind ): Pick<Laid, 'ebb' | 'faint'> => ( { ebb: ebb * ( 0.6 * ( 1 - Math.min( of.drops, 1 ) ) + stormy( of ) ), faint: faint * 0.45 ** stormy( of ) } );
/** How little the weather one step of time before or after counts beside the one here and now for a layer's numbers. */
const OTHERS = 0.01;
const layerBetween = ( a: Laid, b: Laid, f: number ): Laid => Object.fromEntries( ( Object.keys( a ) as ( keyof Laid )[] ).map( ( key ) => [ key, a[ key ] === b[ key ] ? a[ key ] : between( a[ key ], b[ key ], f ) ] ) ) as unknown as Laid;
/** m: from how far off the lightning of a place's own storm is seen: always, and hardly ever; and how large the squares are into which the weather's own storm is parted for it, over a land that is wider than one storm. */
const FLASHES = [ 15e3, 32e3 ] as const, FIELD = 9000;
/** m: from how far off its strokes are as bright as they look: under a place's own low and thick clouds, and in the weather's own storm, whose clouds let far more of it through. */
const GLARE = [ 3500, 1000 ] as const;
/** The share of what lifts the clouds over high land that a place's own weather is lifted by: it hangs low, and the mountains round it stand out of it. */
const LOWER = 0.45;
/** g/m3 less, and nothing is left of a layer that belongs to one place; it is closed over all of that but for a few thin places, and ends softly, for its rim is seen from near, and about where the place does. */
const ENDED = 3.5, SHUT = 0.7, STRAYS = 0.25;
/** m/s: a layer is no board that slides by. Where it is damp goes along it by itself, and its eddies rise. */
const SLIPS = [ 0.7, 0.4 ], RISES = 0.35;

/**
 * Rain falls in curtains, each under a place of its own that rides on the wind: how far apart they come up, m, and how often, s; how
 * long they last; how many of those places have one; nearer than `near` to that middle they thin out, or nothing would be seen there.
 */
interface Curtain { side: number; span: number; long: number; many: number; near: V2; reach: number; wide: V2; thick: V2; uneven: number }
const CURTAINS: Readonly<Record<'rain' | 'storm', Curtain>> = {
	/** broad and thin */
	rain: { side: 6500, span: 1500, long: 3600, many: 0.42, near: [ 7000, 11000 ], reach: 19e3, wide: [ 3800, 5200 ], thick: [ 0.008, 0.013 ], uneven: 1.4 },
	/** dense, with light between them */
	storm: { side: 4600, span: 1200, long: 2700, many: 0.45, near: [ 3500, 5500 ], reach: 15e3, wide: [ 1500, 2700 ], thick: [ 0.03, 0.05 ], uneven: 1.7 },
};
/** m that rain stays behind its cloud for each m that it falls: the wind is weaker lower down. */
const TRAILS = 0.3;
/** m over the clouds' feet that it comes from. */
const LEAVES = 60;
/** The rain that falls everywhere under a wet sky, g/m3 of cloud that would hide as much; in a storm less, for its curtains hold the most of it. */
const DRIZZLE = { wide: 14000, thick: 0.0006, less: 0.0002 };

export interface SkiesOptions {
	library: Library;
	seed: number;
	/** the weather over the middle of the world, for times past and to come */
	turn( t: number ): Turn;
	/** the sun's height, degrees */
	sun( t: number ): number;
	/** m/s that the sky rides on */
	wind?: V2;
	/** m/s at which a new weather comes over the sea with the wind; 0: everywhere at once */
	comes?: number;
	/** m by which the low clouds, the rags the dark layer and what is over them hang higher than the table says */
	lift?: number;
	/** how much of its life ahead the weather lies that a cloud is born for: at a half it is in its prime when that weather is there */
	ahead?: number;
	climes?: readonly Clime[];
}
export interface Above {
	clouds: Cloud[];
	sheets: Sheet[];
	showers: Shower[];
	air: Air;
	kind: SkyKind;
	/** how closed the sky is, and up to where its light then is that of the air under the clouds (Clouds.ts) */
	under: { high: number; share: number };
	/** how much of the clouds' light comes from the whole sky and not from a lamp (Clouds.ts): most of it while the sun is about to set, or gone, and the moon not yet there */
	even: number;
}

export class Skies {

	private readonly low: Roster;
	private readonly over: Roster;
	private readonly rags: Roster;
	private readonly aloft: AloftOptions;
	/** no cloud was grown for this sky: it is clear in every weather */
	private readonly bare: boolean;
	private readonly lifted: Readonly<Record<SkyName, SkyKind>>;
	/** the same for places with a weather of their own, which does not end round the middle of the world */
	private readonly held: Readonly<Record<SkyName, SkyKind>>;

	constructor( private readonly options: SkiesOptions ) {

		const { library, seed, wind = [ 0, 0 ], ahead = 0, lift = 0, climes } = options, front = this.front(), shared = { library, carried: wind, front, ahead, ...climes?.length ? { apart: ( at: V2 ) => climes.some( ( one ) => climeAt( one, at ) > 0 ) } : {} };
		this.bare = library.size === 0;
		this.lifted = Object.fromEntries( Object.entries( SKIES ).map( ( [ name, kind ] ) => [ name, { ...kind, low: { ...kind.low, base: kind.low.base + lift }, over: { ...kind.over, base: kind.over.base + lift } } ] ) ) as Record<SkyName, SkyKind>;
		this.held = Object.fromEntries( Object.entries( SKIES ).map( ( [ name, kind ] ) => [ name, { ...kind, low: { ...kind.low, base: kind.low.base + LOWER * lift, ebb: 0 }, over: { ...kind.over, base: kind.over.base + LOWER * lift } } ] ) ) as Record<SkyName, SkyKind>;
		this.low = new Roster( { ...shared, seed, weather: ( t, at ) => lowAt( this.kind( t, at ), options.sun( t ) ) } );
		this.over = new Roster( { ...shared, seed: seed + 501, reach: 90e3, weather: ( t, at ) => {

			const { over } = this.kind( t, at ), high = options.sun( t ), f = calm( high ), n = moonlit( high );
			return { ...over, faint: over.faint * ( 1 - ( 0.85 - 0.45 * n ) * f ), torn: Math.max( over.torn, 0.3 * f ), loose: f };

		} } );
		this.rags = new Roster( { ...shared, seed: seed + 907, reach: 15e3, weather: ( t, at ) => ( { ...RAGS, base: RAGS.base + lift, puffs: [ RAGS.puffs[ 0 ] * this.kind( t, at ).rags, RAGS.puffs[ 1 ], RAGS.puffs[ 2 ] ] } ) } );
		this.aloft = { library, seed, wind, front, high: ( t ) => this.kind( t ) };

	}

	/** The weather over the middle of the world at a time; at a place, m, the one that it has of its own, if it has any. */
	kind( t: number, at?: readonly number[] ): SkyKind {

		const { from, to, progress } = this.options.turn( t ), kind = skyBetween( this.lifted[ from ], this.lifted[ to ], progress );
		return at ? locally( kind, this.options.climes, at, this.held ) : kind;

	}

	/** All that is up at a time. `still`: every cloud at one of its grown moments, and none between two. */
	at( t: number, still = false ): Above {

		return { ...this.layers( t, still ), clouds: this.up( t, still ).map( placed ) };

	}

	/** The clouds that are up. */
	up( t: number, still = false ): Up[] {

		if ( this.bare ) return [];
		const night = moonlit( this.options.sun( t ) ) * ( 1 - shut( this.kind( t ).dark ) );
		const thinned = ( up: Up ): Up => night > 0 ? { ...up, faint: up.faint * ( 1 - night * ( 1 - beforeMoon( up ) ) ) } : up;
		return [ ...[ this.low, this.over, this.rags ].flatMap( ( all ) => all.at( t, still ) ).map( thinned ), ...towersAt( this.aloft, t, this.lean(), still ).towers ];

	}

	/** All but the clouds: the weather over the eye and its air, the layers over the whole sky, and the rain. */
	layers( t: number, still = false, [ x, y ]: readonly number[] = [ 0, 0 ] ): Omit<Above, 'clouds'> {

		const { bare } = this, front = this.front(), kind = this.kind( t + x * front[ 0 ] + y * front[ 1 ], [ x, y ] ), high = this.options.sun( t ), climes = bare ? [] : this.options.climes ?? [];
		return {
			kind, under: { high: kind.low.base + 200, share: bare ? 0 : shut( kind.dark ) }, even: step( 10, 0, high ) * ( 1 - moonlit( high ) ), air: { ...airAt( high, kind.haze, kind.thin ), slope: 0.6 },
			sheets: this.sheets( t, still ), showers: bare ? [] : [ ...this.showers( t, this.kind( t + x * front[ 0 ] + y * front[ 1 ] ), undefined, 0, [ x, y ] ), ...climes.flatMap( ( one, k ) => this.showers( t, this.held[ one.weather ], one, k + 1, [ x, y ] ) ), ...towersAt( this.aloft, t, this.lean(), still ).showers ],
		};

	}

	/** The layers over the whole sky, alone. */
	sheets( t: number, still = false ): Sheet[] {

		if ( this.bare ) return [];
		const high = this.options.sun( t ), climes = this.options.climes ?? [];
		return [ ...( Object.keys( LAYERS ) as LayerName[] ).flatMap( ( name ) => [ ...this.sheet( name, t, high, still ), ...climes.flatMap( ( one, k ) => this.own( name, one, k, t, high, still ) ) ] ), ...layersAloft( this.aloft, t, still ) ];

	}

	/** How much of a storm there is whose lightning is seen from a place, 0 to 1, and where it stands: where a place has one always, that is seen from far away; else it is the weather's own, round the eye. */
	strikes( t: number, [ x, y ]: readonly number[] ): { share: number; field?: Field; up: number } {

		const { climes, lift = 0 } = this.options, front = this.front(), all = Math.min( Math.max( this.kind( t + x * front[ 0 ] + y * front[ 1 ], [ x, y ] ).drops - 1, 0 ), 1 );
		if ( ! climes ) return { share: all, up: lift };
		const off = ( { at }: Clime ): number => Math.hypot( x - at[ 0 ], y - at[ 1 ] ), one = climes.filter( ( { weather } ) => SKIES[ weather ].drops > 1 ).sort( ( a, b ) => off( a ) - off( b ) )[ 0 ];
		if ( one && ( all === 0 || climeAt( one, [ x, y ] ) > 0 ) ) return { share: 1 - step( ...FLASHES, off( one ) ), field: { at: one.at, wide: one.wide, seed: climes.indexOf( one ) + 1, off: GLARE[ 0 ] }, up: LOWER * lift };
		const [ i, j ] = [ x, y ].map( ( v ) => Math.round( v / FIELD ) );
		return { share: all, field: { at: [ i * FIELD, j * FIELD ], wide: FIELD, seed: 100 + Math.floor( 900 * hash( i, j, 9301 )[ 0 ] ), off: GLARE[ 1 ] }, up: lift };

	}

	/** m/s of each air that something rides on ( a sheet's `air` ). */
	get winds(): ReturnType<typeof windsOf> {

		return windsOf( this.options.wind ?? [ 0, 0 ] );

	}

	/** s/m: a place so far along it has now the weather that comes here so much later. */
	private front(): V2 { return frontOf( this.options ); }

	/** How far rain stays behind its cloud for each metre that it falls. */
	private lean(): [ number, number ] {

		const { wind = [ 0, 0 ] } = this.options, fast = Math.hypot( ...wind ) || 1;
		return [ - TRAILS * wind[ 0 ] / fast, - TRAILS * wind[ 1 ] / fast ];

	}

	private sheet( name: LayerName, t: number, high: number, still: boolean ): Sheet[] {

		const { seed, wind = [ 0, 0 ] } = this.options, { page, laid } = LAYERS[ name ], front = this.front(), moves = front[ 0 ] !== 0 || front[ 1 ] !== 0;
		const times = Array.from( { length: TIMES }, ( _, k ) => moves ? t + SOON * ( k - 2 ) : t ), soon = times.map( ( at ) => this.kind( at )[ name ] );
		if ( Math.max( ...soon ) <= NONE + 0.05 ) return [];
		// its numbers are those of the weather here and now, and where that has none, of the nearest in time that has: a front stands far out before it comes and after it has gone
		let own: Laid | null = null, all = 0;
		for ( const [ k, at ] of times.entries() ) {

			const { from, to, progress } = this.options.turn( at ), a = laid( SKIES[ from ], high ), b = laid( SKIES[ to ], high ), counts = ( soon[ k ] - NONE ) * OTHERS ** Math.abs( k - 2 );
			if ( counts <= 0 || ! a && ! b ) continue;
			// ( they are the same all through, but for how damp it is, where only one of two weathers has it: so it grows in and thins out, and is never moved )
			const there = a && b ? layerBetween( a, b, progress ) : ( a ?? b )!;
			all += counts;
			own = own ? layerBetween( own, there, counts / all ) : there;

		}
		if ( ! own ) return [];
		return [ { ...own, base: own.base + ( name === 'dark' ? this.options.lift ?? 0 : 0 ), ...name === 'dark' && this.options.lift ? overHigh( own, this.kind( t ) ) : {}, seed: own.seed + 10 * seed, turn: own.turn * Math.PI / 180, page, shift: [ wind[ 0 ] * t, wind[ 1 ] * t ], slip: still ? [ 0, 0 ] : [ SLIPS[ 0 ] * t, SLIPS[ 1 ] * t ], rise: still ? 0 : RISES * t, front, soon } ];

	}

	/** The same of a place that has it whatever the weather is: it lies over that and ends all round. */
	private own( name: LayerName, { at, wide, edge, weather }: Clime, k: number, t: number, high: number, still: boolean ): Sheet[] {

		const { seed, wind = [ 0, 0 ], lift = 0 } = this.options, { page, laid } = LAYERS[ name ], kind = this.held[ weather ], own = laid( kind, high );
		if ( ! own ) return [];
		return [ { ...own, base: own.base + ( name === 'dark' ? LOWER * lift : 0 ), ...name === 'dark' && lift ? overHigh( own, kind ) : {}, swing: 0.35 * own.swing, sharp: 0.5 * own.sharp, seed: own.seed + 10 * seed + 1000 * ( k + 1 ), turn: own.turn * Math.PI / 180, page, mid: at, ebb: ENDED, rim: wide + edge, strays: STRAYS, heaps: 0.5 + 0.5 * stormy( kind ), shift: [ wind[ 0 ] * t, wind[ 1 ] * t ], slip: still ? [ 0, 0 ] : [ SLIPS[ 0 ] * t, SLIPS[ 1 ] * t ], rise: still ? 0 : RISES * t, front: [ 0, 0 ], soon: Array.from( { length: TIMES }, () => kind[ name ] + SHUT ) } ];

	}

	/** The rain round the `eye`, or, whatever the weather is, that of a place which has it always. It thins out before the eye. */
	private showers( t: number, { drops, low }: SkyKind, clime: Clime | undefined, salt: number, eye: V2 ): Shower[] {

		const { seed: all, wind = [ 0, 0 ] } = this.options, seed = all + 131 * salt, [ mx, my ] = clime?.at ?? eye, front = this.front(), lean = this.lean(), base = low.base + LEAVES, less = this.options.lift ? THINNER : { drizzle: 1, curtains: 1 };
		const heavy = ( q: number ) => Math.min( Math.max( q - 1, 0 ), 1 ), out: Shower[] = [];
		if ( drops > 0.02 ) out.push( { at: [ mx, my ], lean, base, wide: clime ? 0.6 * clime.wide : DRIZZLE.wide, thick: less.drizzle * ( DRIZZLE.thick * Math.min( drops, 1 ) - DRIZZLE.less * heavy( drops ) ), seed: 2, uneven: 1, stays: ! clime } );
		for ( const [ n, name ] of ( [ 'rain', 'storm' ] as const ).entries() ) {

			const { side, span, long, many, near, reach: far_, wide, thick, uneven } = CURTAINS[ name ], reach = clime ? clime.wide + clime.edge : far_, key = ( n + 7 ) * 100003 + seed * 7, x0 = mx - wind[ 0 ] * t, y0 = my - wind[ 1 ] * t;
			for ( let slot = Math.floor( t / span - long * 1.25 / span ); slot <= Math.floor( t / span ); slot ++ ) for ( let j = Math.floor( ( y0 - reach ) / side ); j * side < y0 + reach; j ++ ) for ( let i = Math.floor( ( x0 - reach ) / side ); i * side < x0 + reach; i ++ ) {

				const u = hash( i, j, slot * 4 + key );
				if ( u[ 0 ] > many ) continue;
				const v = hash( i, j, slot * 4 + 1 + key ), age = ( t - ( slot + u[ 1 ] ) * span ) / ( long * ( 0.75 + 0.5 * u[ 2 ] ) ), x = ( i + v[ 0 ] ) * side + wind[ 0 ] * t, y = ( j + v[ 1 ] ) * side + wind[ 1 ] * t, far = Math.hypot( x - mx, y - my ), off = Math.hypot( x - eye[ 0 ], y - eye[ 1 ] );
				if ( age <= 0 || age >= 1 || far >= reach ) continue;
				const there = clime ? drops * climeAt( clime, [ x, y ] ) : this.kind( t + x * front[ 0 ] + y * front[ 1 ] ).drops, share = name === 'storm' ? heavy( there ) : Math.min( there, 1 ) * ( 1 - heavy( there ) ), w = hash( i, j, slot * 4 + 2 + key );
				const full = between( ...thick, v[ 2 ] ) * share * Math.sin( Math.PI * age ) ** 2 * ( clime ? 0.35 + 0.65 * step( ...near, off ) : step( ...near, off ) ) * ( 1 - step( 0.8 * reach, reach, far ) );
				if ( full > 1e-5 ) out.push( { at: [ x, y ], lean, base, wide: between( ...wide, w[ 0 ] ), thick: less.curtains * full, seed: Math.floor( w[ 1 ] * 9000 ) + 3, uneven } );

			}

		}
		return out;

	}

}

/** By how many seconds sooner a new weather is over a place for each metre that it lies east and north: it comes with the wind. */
export function frontOf( { wind = [ 0, 0 ], comes = 0 }: { wind?: readonly [ number, number ]; comes?: number } ): V2 {

	const fast = Math.hypot( ...wind );
	return comes > 0 && fast > 0 ? [ - wind[ 0 ] / fast / comes, - wind[ 1 ] / fast / comes ] : [ 0, 0 ];

}

/** A cloud of the roster with the pages of the book that show it. */
function placed( { life, page, who: _, ...rest }: Up ): Cloud {

	const k = Math.min( Math.floor( page ), life.t.length - 1 ), last = Math.min( k + 1, life.t.length - 1 ), moment = ( n: number ) => ( { run: life.run, life: life.k, t: life.t[ n ] } );
	return { ...rest, page: moment( k ), next: last > k ? moment( last ) : null, mix: last > k ? page - k : 0, firm: 0 };

}
