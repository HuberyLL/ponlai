// Effects as numbers. An effect is what an event lets go into the world, and how it stirs the air: `Kind` says
// that, and nothing of what becomes of it. How a thing falls, drifts, lands, cools and is lit follows from how
// large and heavy it is and what it is made of; how it is drawn, from its size alone (`populations`).
import { cross, unit, type Vec } from '../light/Directions.ts';
import { overOf, type Course } from './Course.ts';
import type { Energy } from './Energy.ts';
import type { Shape } from './Shape.ts';

/** What a thing is made of. */
export interface Stuff {
	/** kilograms to a cubic metre, the air in it counted: a tuft of down has little more than air has; 0: it is light alone, an afterglow, and stays where it was left */
	dense: number;
	/** what part of the light on it it turns back, red, green and blue; `ground`: as much as the ground does that it comes from */
	white: Vec | 'ground';
	/** how round one is, 1 a drop, 0 (as if not said) a splinter: round things fall faster */
	round?: number;
	/** how far ahead it turns light, 0 evenly, near 1 hardly aside */
	ahead?: number;
	/** how large its single grains are, metres: light goes through what is no larger, and is turned `ahead`; what is larger is a lump of them and turns it back, as a ball does. As fine as dust by default */
	grain?: number;
	/** how hot it is when it is let go, kelvin; how bright then, over a white card's in the open; how long a piece of a millimetre burns, seconds, and how long it then takes to cool to two thirds of that */
	hot?: { kelvin: number; light: Vec; cools: number; burns?: number };
	/** what it sends to the eye itself, and how long until a third of that is left, seconds, and what is `last` left of it; without: it does not fade; and what all of it together gives to the things round it at first: what a card a metre off gets, over a white card's brightness times pi */
	glows?: { light: Vec; fades?: number; last?: Vec; gives?: Vec };
	/** how far a line is torn to and fro that it draws in the air (`traces`), metres */
	frays?: number;
	/** how much of its speed is left after it has struck rock, 0: it stays where it falls; without: nothing holds it up */
	bounces?: number;
	/** over what part of its width its edge fades, 0 to 1 */
	soft?: number;
	/** how many hairs one is made of; without: it is a grain */
	burr?: number;
	/** how far a flat one swings to and fro as it falls, metres */
	sways?: number;
	/** by what name the scene knows its shapes, for pieces large enough to show them; without: it is never seen as pieces */
	shape?: string;
}

/** How an event moves the air (air.wgsl), metres a second. */
export interface Stir {
	/** how far it reaches, metres */
	wide: number;
	/** away from its middle; below 0: toward it */
	push?: number;
	rise?: number;
	whirl?: number;
	/** what part of that goes into eddies */
	rough?: number;
	/** how long until a third of it is left, seconds */
	lasts: number;
	/** kept up as long as the event goes on, as a fire's draught is; else one blow */
	held?: boolean;
	/** how long after the event begins, seconds; how high over it, metres */
	after?: number;
	over?: number;
}

/** Something that is let go. */
export interface Release {
	of: Stuff;
	/** across, from the finest to the coarsest, metres */
	sizes: readonly [ finest: number, coarsest: number ];
	/** how much of it: kilograms, all at once or, where it goes on, each second; */
	mass?: number;
	/** or how many there are at any time; */
	many?: number;
	/** or, of what comes from the flight of others, what part of their mass */
	share?: number;
	/** where from: how far round the event, how far along the way it is thrown, how far off along that way, and to its side, metres */
	from?: { wide?: number; high?: number; off?: number; aside?: readonly [ x: number, z: number ] };
	/** how fast it is thrown, metres a second */
	speed?: readonly [ slowest: number, fastest: number ];
	/** to how many of all ways: 0 straight on, 0.5 over half of them, 1 to all sides */
	opens?: number;
	/** in how many clots it is let go, each of which has one way, one speed and, where it goes on, one moment, as earth flies that lay side by side, or sparks when a log cracks; without: each grain its own way */
	clots?: number;
	/** how long after the event it begins, and how long it goes on, seconds; without: all at once; `Infinity`: as long as the event does */
	after?: number;
	lasts?: number;
	/** how fast it begins farther and farther out, metres a second: a wave; without: everywhere at once */
	spreads?: number;
	/** how long the fine part of it hangs in the air, and the rest is under way at the most, seconds, and how long that lies where it falls */
	lives?: number;
	lies?: number;
	/** how much more of it is coarse: the mass finer than a size grows as that size to this power */
	law?: number;
	/** they hang in a room without end round the one who looks: `from` says how large it is, and `off` how far ahead its middle */
	room?: boolean;
	/** they come from the places that the event names, by chance */
	places?: boolean;
	/** they come off the shape that an energy is held by (`Held`): as long as that stays there, or as it goes; what part of their speed is along the shape, not off it; and `wears`: each leaves as the place it lies on wears away (worn.wgsl) */
	leaves?: 'stays' | 'goes';
	along?: number;
	wears?: boolean;
	/** what each lets go in its turn: here and there as it flies; from the ground under it, as it passes over; where it lands; or all along its way, as one line that it draws in the air; `over`: only those larger than this do; `each`: how many each of them */
	then?: readonly ( Release & { when: keyof typeof WHEN; over?: number; each?: number } )[];
}

/** An energy that a shape holds, and how it rises and falls: all that shines in an effect is told in such sentences. */
export interface Held {
	what: Energy;
	/** the shape, or the name of a body that the scene lends */
	where: Shape | string;
	how: Course;
	/** how long after the event it begins, seconds; and how much of it there is, over what it usually is */
	after?: number;
	much?: number;
	/** what else comes off that shape, whatever it is made of */
	lets?: readonly Release[];
	/** the thing that the shape is comes into being as the energy comes, and wears away as it goes, place by place */
	wears?: boolean;
	/** what is seen through the ring, as through a window: another place, which the scene lends by this name */
	opens?: string;
}

export interface Kind {
	holds?: readonly Held[];
	stirs?: readonly Stir[];
	lets?: readonly Release[];
	/** a fire that burns there, worked out ahead (Played.ts): which, how many metres one of its own is along the ground and upward, and how bright a blackbody of 1800 K looks in it */
	plays?: { fire: string; wide: number; high: number; bright: number };
}

/** That something happens. It is told once and never changed: what is worked out for it is kept with it (Held.ts). One that is let go sooner, or goes elsewhere, is told as another. */
export interface Happening {
	readonly kind: Kind;
	readonly at: Vec;
	/** from which second on, and until which, for what goes on */
	readonly when: number;
	readonly until?: number;
	/** chance: another number, another one of its kind */
	readonly seed: number;
	/** how large it is, over the one that the kind describes: one twice as large lets go eight times as much, but no larger grains, and takes longer */
	readonly size?: number;
	/** and how much it lets go, at the same size */
	readonly much?: number;
	/** which way it goes: up, if not said */
	readonly toward?: Vec;
	/** the colour of the ground there, dry; and how hard it is: 0.25 earth, if not said, 1 rock: what falls on earth hardly bounces */
	readonly ground?: Vec;
	readonly hard?: number;
	/** where from, for what comes from many places: each with how wide it is, and what it shines with: so many times brighter does what comes from it shine */
	readonly places?: readonly { at: Vec; wide: number; light: Vec }[];
}

/** As what a part of a release is seen, by its size: finer than the eye can tell apart, a cloud; too small to show a shape, points; larger, pieces. */
export type As = 'cloud' | 'loose' | 'chips';
const CLOUDY = 1e-4, SHAPED = 6e-3;

/** How finely all of it is told: how many of each at the most, for one release, and cells along a cloud's side; `hides`: where so many points would hide more than this each, square metres, there are more of them, for each would be seen to stand for a throng. What is let go does not hang on it. */
export interface Fine { chips: number; loose: number; parcels: number; cells: number; hides: number }

/** One population: a release's numbers for the grains of one size class (flight.wgsl `Release`), and whose flight they come from. */
export interface Population { as: As; stuff: Stuff; many: number; each: number; words: number[]; parent: number; seed: number; clan: number }

export const WORDS = 64;
/** Where the shaders' whole numbers begin among them, and the one that says what comes when. */
export const WHOLE = 36, PARENT = 40, CLAN = 47, HALF = 52, FORMED = 60;
const WHEN = { flies: 1, lands: 2, traces: 4, passes: 5 }, LEAVES = { stays: 1, goes: 2 };
export const ROOM = 3;
const NEVER = 1e9;
/** How many times as many points a release may have, where they hide much, or where so many are asked for. */
const THRONG = 5;

/** What part of a mass is finer than one size and coarser than another. */
function between( a: number, b: number, [ finest, coarsest ]: readonly [ number, number ], law: number ): number {

	const lo = Math.max( a, finest ), hi = Math.min( b, coarsest ), of = ( d: number ) => d ** law;
	if ( coarsest <= finest * 1.001 ) return finest >= a && finest < b ? 1 : 0;
	return hi <= lo ? 0 : ( of( hi ) - of( lo ) ) / ( of( coarsest ) - of( finest ) );

}

/** The mean of a size's power over grains of one class, picked as flight.wgsl `sized` does. */
function meanOf( power: number, lo: number, hi: number, law: number ): number {

	const picked = ( by: number ) => hi <= lo * 1.001 ? lo : Math.abs( law ) < 1e-3 ? lo * ( hi / lo ) ** by : ( lo ** - law + ( hi ** - law - lo ** - law ) * by ) ** ( - 1 / law );
	return Array.from( { length: 32 }, ( _, i ) => picked( ( i + 0.5 ) / 32 ) ** power ).reduce( ( a, b ) => a + b, 0 ) / 32;

}

/** What part of the light one grain turns back, for a colour that a heap of them has: light that a heap turns back has met many, and lost some to each (van de Hulst, Multiple Light Scattering, 1980, for one that is as deep as can be). */
function singly( colour: Vec, ahead: number ): Vec {

	// ( 1 - s )( 1 - 0.139 s ) / ( 1 + 1.17 s ) is what the heap turns back: solved for s
	return colour.map( ( seen ) => {

		const b = 1.139 + 1.17 * seen, s = ( b - Math.sqrt( b * b - 0.556 * ( 1 - seen ) ) ) / 0.278;
		return ( 1 - s * s ) / ( 1 - ahead * s * s );

	} ) as unknown as Vec;

}

interface Above { index: number; mass: number; many: number; when: number; over: number; each?: number }

/** All that an event lets go, class by class, parents before what comes from them. `offset`: how many releases stand before these; `firstPlace`: where its places begin among all, and `firstForm` its shapes. */
export function populations( { kind, at, when, until = NEVER, seed, size = 1, much = 1, toward = [ 0, 1, 0 ], ground = [ 0.175, 0.12, 0.074 ], hard = 0.25, places = [] }: Happening, fine: Fine, offset: number, firstPlace: number, firstForm = 0 ): Population[] {

	// (gravity is the same for large and small: what is twice as large takes the root of two as long, as Froude found for ships)
	const root = Math.sqrt( size ), all: Population[] = [], u = unit( cross( Math.abs( toward[ 1 ] ) > 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ], toward ) ), v_ = cross( toward, u );
	const add = ( r: Release, n: number, above: Above | null, form = 0 ): void => {

		const { of, sizes, from: { wide = 0, high = 0, off = 0, aside = [ 0, 0 ] } = {}, speed = [ 0, 0 ], opens = 0, clots = 0, after = 0, lasts = 0, spreads = 0, law = 0.5, lives = 5, lies = 4 } = r;
		const mass = above && r.mass === undefined ? above.mass * ( r.share ?? 0.05 ) : ( r.mass ?? 0 ) * much * size ** 3, begins = when + after * root, ends = Math.min( begins + ( lasts === Infinity ? NEVER : lasts * root ), until );
		const ahead = of.ahead ?? 0.4, white = of.white === 'ground' ? ground : of.white, single = of.white === 'ground' ? singly( ground, ahead ) : of.white, light = of.hot?.light ?? of.glows?.light ?? [ 0, 0, 0 ], own: { index: number; many: number }[] = [];
		const classes: { as: As; lo: number; hi: number; most: number }[] = [ ...( of.shape ? [ { as: 'chips', lo: SHAPED, hi: Infinity, most: fine.chips } as const ] : [] ), { as: 'loose', lo: CLOUDY, hi: of.shape ? SHAPED : Infinity, most: fine.loose }, { as: 'cloud', lo: 0, hi: CLOUDY, most: fine.parcels } ];
		classes.forEach( ( { as, lo, hi, most }, c ) => {

			const share = between( lo, hi, sizes, law ), finest = Math.max( lo, sizes[ 0 ] ), coarsest = Math.min( hi, sizes[ 1 ] );
			const told = r.many !== undefined ? r.many * ( above ? 1 : much ) : ( above?.each && mass <= 0 ? above.each * above.many : undefined );
			if ( share <= 0 || ( told === undefined && mass <= 0 ) ) return;
			// pieces are picked as many as there are of each size; points so that each stands for as much of what they hide; parcels, for as much of the mass
			const picks = as === 'chips' ? 3 - law : as === 'loose' ? 1 - law : - law, burr = Math.max( of.burr ?? 1, 1 );
			const stays = as === 'cloud' || told !== undefined || of.bounces === undefined ? lives * root : Math.min( 0.4 * speed[ 1 ] * root + 1.5, lives * root ) + lies, held = mass * share * ( ends - begins > stays ? stays : 1 );
			const there = told ?? held / ( Math.PI / 6 * of.dense * meanOf( 3, finest, coarsest, picks ) );
			// what they stand for: points, for the shadow that all of them cast, a half more than their mass over their density and their size; parcels, for twice that, for a grain turns aside as much light again as it stops, and the size left to the shader
			const hiding = told !== undefined ? 0 : as === 'loose' ? 1.5 * held * meanOf( - 1, finest, coarsest, - law ) / of.dense : 3 * held / of.dense;
			const upTo = as === 'loose' ? Math.min( most * THRONG, Math.max( most, told ?? hiding / fine.hides ) ) : most;
			let many = Math.max( 1, Math.round( Math.min( there, upTo / burr ) ) ), each = 1;
			if ( above ) {

				each = Math.max( 1, Math.min( above.each ?? Infinity, Math.ceil( many / above.many ), Math.floor( upTo * 2 / above.many ) ) );
				many = each * above.many;

			}
			own.push( { index: offset + all.length, many } );
			all.push( { as, stuff: of, many: many * burr, each, parent: above?.index ?? - 1, seed: seed * 64 + n * 4 + c, clan: seed * 64 + n * 4 + 3, words: [
				...at.map( ( v, a ) => v + ( toward[ a ] * off + u[ a ] * aside[ 0 ] + v_[ a ] * aside[ 1 ] ) * size ), wide * size, ...toward, high * size,
				begins, ends, stays, spreads * root, finest, coarsest, picks, of.dense, speed[ 0 ] * root, speed[ 1 ] * root, opens, hiding / many,
				...( as === 'cloud' ? single : white ), ahead, ...light, of.glows?.fades ?? 0, of.hot?.kelvin ?? 0, of.hot?.cools ?? 0, of.bounces === undefined ? - 1 : of.bounces * hard, lies,
				of.soft ?? 0, of.sways ?? 0, above?.over ?? 0, of.burr ?? 0, 0, 0, 0, each, above?.index ?? - 1, r.room ? ROOM : above?.when ?? 0, firstPlace, r.places ? places.length : 0,
				of.round ?? 0, of.frays ?? 0, clots, 0, ...( of.glows?.last ?? [ 0, 0, 0 ] ), of.hot?.burns ?? 0,
				0, 0, 0, 0, ...single, of.grain ?? CLOUDY,
				form, r.leaves && ! above ? LEAVES[ r.leaves ] : 0, r.along ?? 0, r.wears ? 1 : 0,
			] } );

		} );
		// (what follows comes from the coarsest of them)
		if ( own.length > 0 ) r.then?.forEach( ( t, k ) => add( t, n * 5 + k + 1, { ...own[ 0 ], mass, when: WHEN[ t.when ], over: t.over ?? 0, each: t.each } ) );

	};
	kind.lets?.forEach( ( r, n ) => add( r, n * 11, null ) );
	// (what comes off a shape does so from when the shape's energy begins, and as long as there is any)
	kind.holds?.forEach( ( { what, how, after = 0, lets = [] }, k ) => [ ...( what.sparks ?? [] ), ...lets ].forEach( ( r, n ) => add( { ...r, after, lasts: r.leaves === 'stays' ? overOf( how, ( until - when ) / root - after ) : 0 }, ( k * 8 + n + 8 ) * 11, null, firstForm + k ) ) );
	return all;

}

/** Until when there is something of an event to be seen, or moved by it. */
export function overAt( { kind, when, until = NEVER, size = 1 }: Happening ): number {

	const root = Math.sqrt( size ), long = ( { after = 0, lasts = 0, lives = 5, lies = 4, speed = [ 0, 0 ], then = [] }: Release ): number => after + Math.min( lasts, NEVER ) + Math.max( lives, 0.4 * speed[ 1 ] + 1.5 + lies ) + Math.max( 0, ...then.map( long ) );
	const held = ( kind.holds ?? [] ).map( ( { what, how, after = 0, lets = [] } ) => after + overOf( how, ( until - when ) / root - after ) + Math.max( 2.6 * what.lives, ...[ ...( what.sparks ?? [] ), ...lets ].map( long ) ) );
	return Math.min( when + Math.max( 0, ...( kind.lets ?? [] ).map( long ), ...held ) * root, until + 30 );

}
