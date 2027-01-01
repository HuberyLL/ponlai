// How a beast is built: how large it is, and how its parts stand to one another.
//
// A model comes in the build it was made with, and that is an animal's: a horse's, a lion's. What makes a beast of legend of it is
// its size, and with that goes all else, as it does among animals, and by what bears its weight ( `GROWS` ): what goes on paws has the thicker
// legs, the broader chest and neck and the smaller head the larger it is, what goes on hoofs grows deep more than broad, a large bird has the longer
// wings, neck and tail and is no broader for it, and what lies on the air, in the water or on its belly keeps its girth. So a beast needs to
// be told no more than how large it is, and what is its own: how it carries its head, a longer neck. Each bone has a stretch of its own for what lies about it, and its joints are laid
// anew from the first one on, so the skin, the hair, the scales and the feathers go with it: all of them are carried by the bones
// ( render/coat/Carried.ts ). The motion knows nothing of it either: it is handed the new body, whose legs are as long as they
// are, and goes as one of that size does.
import { bearingOf, together, type BearingName } from './Bearing.ts';
import type { BodyHead, FourLegged, Leg } from './Body.ts';
import type { BirdHead } from './Bird.ts';
import type { LongHead } from './LongBody.ts';
import type { OneLegged } from './OneLeg.ts';
import type { WingBones } from './Wings.ts';
import { add, cross, dot, ease, mix, RAD, size as lengthOf, sub, times, unit, type Vec } from './turns.ts';

/** How many times as long a part is, as wide from side to side, and as deep from its back to its belly. */
export interface Part { long?: number; wide?: number; deep?: number }
/** A leg: how many times as long it is, as thick at the shoulder or the hip, and as thick over the foot. Its joints grow less than what lies between them. */
export interface Limb { long?: number; thick?: number; shank?: number }

/** All but its size is over what goes with that. */
export interface BeastBuild {
	/** how many times as large all of it is */
	size: number;
	/** the trunk about the hips and about the chest; what lies between goes over from the one to the other */
	hips?: Part;
	chest?: Part;
	neck?: Part;
	head?: number;
	fore?: Limb;
	hind?: Limb;
	feet?: number;
	tail?: Part;
	wings?: number;
	/** how many times as long the short hair of its body is */
	coat?: number;
	/** by how much its neck stands up more than in the model, and by how much its head is bowed on it ( degrees ) */
	rears?: number;
	bows?: number;
	/** how it bears itself: its neck, its gait and its looks, as far as nothing is said of them here */
	bears?: BearingName;
	/** it carries its tail up, not down behind it */
	flies?: boolean;
	/** how it goes, over how its model does: a heavy one takes its time, a swift one long steps */
	goes?: FourLegged[ 'goes' ];
}

interface Flesh { at: Vec; way: Vec; from: number; to: number }
/** What a build makes of the space about each bone of a model. */
export interface Shape {
	/** where the joints are in the model */
	at: readonly Vec[];
	/** three rows of three: what each bone's stretch makes of a way in the model */
	ways: readonly ( readonly number[] )[];
	/** over that, how much thicker what lies about a bone is at its two joints: `way` goes from the one to the other, over the square of how far that is */
	flesh: readonly ( Flesh | null )[];
	/** how many times as large it is on the whole */
	large: number;
	/** how many times as long as that its short hair is */
	coat: number;
}

interface Grows { hips: Powers; chest: Powers; neck: Powers; tail: Powers; head: number; thick: number; shank: number; feet: number; wings: number }
interface Powers { long?: number; wide: number; deep: number }
/** By which power of its size a part grows over all of it, by what bears it. ( Legs bear a weight that grows by the cube, so they are thicker, and so is the chest between them, or the deeper on hoofs, whose legs stay under it.
 * Wings bear it by how large they are: the span of birds grows by a sixth more than their length, and a broad one would not fly. What lies on the air or on its belly bears nothing on any one place. ) */
const GROWS: Readonly<Record<'paws' | 'hoofs' | 'wings' | 'length', Grows>> = {
	paws: { hips: { wide: 0.22, deep: 0.08 }, chest: { wide: 0.32, deep: 0.14 }, neck: { wide: 0.3, deep: 0.26 }, tail: { wide: 0.2, deep: 0.2 }, head: - 0.06, thick: 0.3, shank: 0.26, feet: 0.18, wings: 0 },
	hoofs: { hips: { wide: 0.12, deep: 0.08 }, chest: { wide: 0.14, deep: 0.16 }, neck: { wide: 0.12, deep: 0.2 }, tail: { wide: 0.1, deep: 0.1 }, head: - 0.06, thick: 0.24, shank: 0.2, feet: 0.16, wings: 0 },
	wings: { hips: { wide: - 0.06, deep: - 0.04 }, chest: { wide: - 0.06, deep: - 0.04 }, neck: { long: 0.08, wide: - 0.1, deep: - 0.1 }, tail: { long: 0.16, wide: 0, deep: 0 }, head: - 0.1, thick: 0.1, shank: 0.06, feet: 0.06, wings: 0.17 },
	length: { hips: { wide: 0, deep: 0 }, chest: { wide: 0, deep: 0 }, neck: { wide: 0, deep: 0 }, tail: { wide: 0, deep: 0 }, head: 0, thick: 0.1, shank: 0.08, feet: 0.06, wings: 0 },
};
/** and the short hair: it needs no longer hair to keep warm, and one that is only enlarged, hair and all, looks like a young one, or a toy */
const COAT = - 0.5;
/** and the most that a part of a model is made broader by over another: past that its joints and its scales show that it was pulled */
const MOST = 1.3;
/** how much of what a leg grows by its joints do: they are bone, and stand out as knobs if they swell as the flesh does */
const JOINTS = 0.55;
const AS_IS = [ 1, 0, 0, 0, 1, 0, 0, 0, 1 ] as const, AHEAD: Vec = [ 0, 0, 1 ];
type Beast = FourLegged | OneLegged | LongHead | BirdHead;
type Say = ( k: number ) => { part: Part; up?: number };

const by = ( m: readonly number[], v: Readonly<Vec> ): Vec => [ m[ 0 ] * v[ 0 ] + m[ 1 ] * v[ 1 ] + m[ 2 ] * v[ 2 ], m[ 3 ] * v[ 0 ] + m[ 4 ] * v[ 1 ] + m[ 5 ] * v[ 2 ], m[ 6 ] * v[ 0 ] + m[ 7 ] * v[ 1 ] + m[ 8 ] * v[ 2 ] ];
const all = ( k: number ): Part => ( { long: k, wide: k, deep: k } );
const between = ( a: Part, b: Part, k: number ): Part => ( { long: mix( a.long ?? 1, b.long ?? 1, k ), wide: mix( a.wide ?? 1, b.wide ?? 1, k ), deep: mix( a.deep ?? 1, b.deep ?? 1, k ) } );
const last = <T>( of: readonly T[] ): T => of[ of.length - 1 ];

type Whole = Required<Omit<BeastBuild, 'flies' | 'goes' | 'bears'>>;
/** The build, with all that goes with its size. */
function whole( plan: Beast, { size, hips, chest, neck, head = 1, fore, hind, feet = 1, tail, wings = 1, coat = 1, bears, rears = bearingOf( { bears } ).rears, bows = bearingOf( { bears } ).bows }: BeastBuild ): Whole {

	const grows = GROWS[ plan.plan === 'bird' ? 'wings' : plan.plan === 'long' ? 'length' : plan.plan === 'four' && plan.hoof ? 'hoofs' : 'paws' ];
	const by = ( power: number, own = 1 ): number => Math.min( size ** power * own, MOST ), part = ( { long = 0, wide, deep }: Powers, own: Part = {} ): Part => ( { long: size ** long * ( own.long ?? 1 ), wide: by( wide, own.wide ), deep: by( deep, own.deep ) } );
	const limb = ( own: Limb = {} ): Limb => ( { long: own.long, thick: by( grows.thick, own.thick ), shank: by( grows.shank, own.shank ) } );
	return { size, hips: part( grows.hips, hips ), chest: part( grows.chest, chest ), neck: part( grows.neck, neck ), tail: part( grows.tail, tail ), fore: limb( fore ), hind: limb( hind ), head: size ** grows.head * head, feet: by( grows.feet, feet ), wings: size ** grows.wings * wings, coat: by( COAT, coat ), rears, bows };

}

/** The stretch of what lies along `way`, each way by its own; and then all of it turned nose up by `up` ( rad ). */
function stretched( way: Readonly<Vec>, { long = 1, wide = 1, deep = 1 }: Part, up: number ): number[] {

	const w = unit( way ), side: Vec = Math.abs( w[ 0 ] ) > 0.9 ? [ 0, 0, 1 ] : [ 1, 0, 0 ], x = unit( add( side, w, - dot( side, w ) ) ), y = cross( w, x ), s = Math.sin( up ), k = Math.cos( up );
	const m = [ 0, 1, 2 ].map( ( r ) => [ 0, 1, 2 ].map( ( c ) => long * w[ r ] * w[ c ] + wide * x[ r ] * x[ c ] + deep * y[ r ] * y[ c ] ) );
	return [ ...m[ 0 ], ...m[ 1 ].map( ( v, c ) => k * v + s * m[ 2 ][ c ] ), ...m[ 2 ].map( ( v, c ) => k * v - s * m[ 1 ][ c ] ) ];

}

/** The stretch of each bone that something is told of; one that nothing is said of goes with the bone it hangs from. `trunk`: how far that is turned nose up ( rad ). */
function stretches( head: Beast, build: Whole, trunk: number ): { told: Map<number, number[]>; flesh: Map<number, Flesh> } {

	const told = new Map<number, number[]>(), flesh = new Map<number, Flesh>(), { at } = head, { hips, chest, neck, tail, fore, hind, feet, wings, rears, bows } = build;
	/** Bones one after the other, `end`: where the last of them ends; `say`: what holds so far along them, 0 to 1. ( Two may have their joints in one place: such a one lies along the way of the next that has not. ) */
	const row = ( bones: readonly number[], end: Readonly<Vec> | null, say: Say ): void => {

		const joints = [ ...bones.map( ( b ) => at[ b ] ), ...end ? [ end ] : [] ], ways = joints.slice( 1 ).map( ( p, i ) => sub( p, joints[ i ] ) ).filter( ( w ) => lengthOf( w ) > 1e-4 );
		let k = 0;
		bones.forEach( ( b, i ) => {

			const { part, up = 0 } = say( bones.length > 1 ? i / ( bones.length - 1 ) : 1 );
			told.set( b, stretched( ways[ Math.min( k, ways.length - 1 ) ] ?? AHEAD, part, up ) );
			if ( i + 1 < joints.length && lengthOf( sub( joints[ i + 1 ], joints[ i ] ) ) > 1e-4 ) k ++;

		} );

	};
	const leg = ( bones: readonly number[], foot: readonly number[], { long = 1, thick = 1, shank = 1 }: Limb ): void => {

		// ( from joint to joint: at the first of them all of it, over the foot as the foot does )
		const joint = ( k: number ): number => 1 + JOINTS * ( mix( thick, shank, k ) - 1 ), thicks = [ thick, ...bones.slice( 1 ).map( ( _, i ) => joint( ( i + 1 ) / bones.length ) ), mix( joint( 1 ), feet, 0.5 ) ];
		row( bones, at[ foot[ 0 ] ], () => ( { part: { long } } ) );
		bones.forEach( ( b, i ) => { const way = sub( at[ bones[ i + 1 ] ?? foot[ 0 ] ], at[ b ] ); flesh.set( b, { at: at[ b ], way: times( way, 1 / dot( way, way ) ), from: thicks[ i ], to: thicks[ i + 1 ] } ); } );
		for ( const b of foot ) told.set( b, stretched( AHEAD, all( feet ), 0 ) );

	};
	const spine = head.plan === 'four' ? [ head.pelvis, ...head.spine ] : head.spine, necks = head.plan === 'long' ? [] : head.neck, nose = typeof head.nose === 'number' ? at[ head.nose ] : head.nose;
	// ( a long body has its spine from the head back )
	row( spine, necks.length ? at[ necks[ 0 ] ] : null, ( k ) => ( { part: between( hips, chest, head.plan === 'long' ? 1 - k : k ), up: trunk } ) );
	// ( a neck is as broad as the build says where it leaves the chest, and as the head is where that sits on it: else the head would look out of it as out of a hood )
	row( necks, at[ head.head ], ( k ) => ( { part: { ...between( neck, all( build.head ), ease( 0.4, 1, k ) ), long: neck.long }, up: rears * RAD * mix( 0.4, 1, k ) } ) );
	row( [ head.head ], nose, () => ( { part: all( build.head ), up: ( 0.4 * rears - bows ) * RAD } ) );
	if ( head.plan === 'four' ) for ( const { kind, bones, toes } of head.legs ) leg( bones, toes, kind === 'fore' ? fore : hind );
	else if ( head.plan === 'one' ) leg( head.leg.slice( 0, 3 ), head.leg.slice( 3 ), hind );
	else for ( const { bones } of head.legs ) leg( bones.slice( 0, - 1 ), bones.slice( - 1 ), hind );
	if ( head.plan !== 'one' ) for ( const { bones } of head.wings ?? [] ) told.set( bones[ 0 ], stretched( AHEAD, all( wings ), 0 ) );
	const more = head.grown ?? [];
	for ( const { bones } of more.filter( ( g ) => g.kind === 'neck' ) ) { row( bones.slice( 0, - 1 ), at[ last( bones ) ], ( k ) => ( { part: { ...between( neck, all( build.head ), ease( 0.4, 1, k ) ), long: neck.long } } ) ); told.set( last( bones ), stretched( AHEAD, all( build.head ), 0 ) ); }
	const tails = head.plan === 'bird' ? [ [ head.tail.root ] ] : head.plan === 'long' ? [] : head.plan === 'one' ? [ head.tail ] : [ head.tail, ...more.filter( ( g ) => g.kind !== 'neck' ).map( ( { bones } ) => bones ) ];
	for ( const bones of tails ) row( bones, null, () => ( { part: tail } ) );
	return { told, flesh };

}

/** The body that a build makes of another, and what it makes of the space about each of its bones. */
export function built( body: BodyHead, told: BeastBuild ): { head: BodyHead; shape: Shape } {

	const head = body as Beast, { up, at: rest } = head, build = whole( head, told ), { size, feet, coat } = build;
	const lay = ( trunk: number ): { ways: ( readonly number[] )[]; at: Vec[]; flesh: ( Flesh | null )[] } => {

		const { told, flesh } = stretches( head, build, trunk ), ways: ( readonly number[] )[] = [], at: Vec[] = [];
		up.forEach( ( p, i ) => {

			ways.push( told.get( i ) ?? ( p < 0 ? AS_IS : ways[ p ] ) );
			at.push( p < 0 ? rest[ i ] : add( at[ p ], by( ways[ p ], sub( rest[ i ], rest[ p ] ) ) ) );

		} );
		const own: ( Flesh | null )[] = [];
		up.forEach( ( p, i ) => own.push( flesh.get( i ) ?? ( p < 0 || told.has( i ) ? null : own[ p ] ) ) );
		return { ways, at, flesh: own };

	};
	/** how high the ground lies under its fore or its hind feet */
	const under = ( { legs, hoof }: FourLegged, at: readonly Vec[], kind: Leg[ 'kind' ] ): number => {

		const those = legs.filter( ( l ) => l.kind === kind );
		return those.reduce( ( s, { ball, tip, sole }, _i, _all, on = hoof ? tip : ball ) => s + at[ on ][ 1 ] - ( sole ?? rest[ on ][ 1 ] ) * feet, 0 ) / those.length;

	};
	// ( its trunk is turned until all four feet are on the same ground, for its fore legs may have grown more than its hind ones )
	let trunk = 0;
	if ( head.plan === 'four' ) for ( let step = 0.4; step > 1e-6; step /= 2 ) { const { at } = lay( trunk ); trunk += Math.sign( under( head, at, 'hind' ) - under( head, at, 'fore' ) ) * step; }
	const { ways, at, flesh } = lay( trunk ), low = head.plan === 'four' ? under( head, at, 'hind' ) : 0;
	const place = ( p: Readonly<Vec>, bone: number ): Vec => { const v = add( at[ bone ], by( ways[ bone ], sub( p, rest[ bone ] ) ) ); return [ v[ 0 ] * size, ( v[ 1 ] - low ) * size, v[ 2 ] * size ]; };
	const now = rest.map( place );
	return { head: { ...head, at: now, ...measured( head, now, build, place ), ...told.flies && { flies: true }, ...told.bears && { bears: told.bears }, ...head.plan === 'four' && { goes: { ...together( head.goes, bearingOf( told ).goes ), ...told.goes } } }, shape: { at: rest, ways: ways.map( ( w ) => w.map( ( v ) => v * size ) ), flesh, large: size, coat } };

}

/** What else is told of a body in metres. */
function measured( head: Beast, at: readonly Vec[], { size, feet, wings, hind, tail, head: skull }: Whole, place: ( p: Readonly<Vec>, bone: number ) => Vec ): object {

	const rest = head.at, far = ( of: readonly Vec[], a: number, b: number ): number => lengthOf( sub( of[ a ], of[ b ] ) );
	const winged = ( those: readonly WingBones[] = [] ): WingBones[] => those.map( ( wing ) => {

		const to = ( p: Readonly<Vec> ): Vec => place( p, wing.bones[ 0 ] ), { tip, rays, long, rides = 0, tucks = 0 } = wing;
		return { ...wing, tip: to( tip ), rays: rays.map( ( ray ) => ( { ...ray, end: to( ray.end ) } ) ), long: long * size * wings, rides: rides * size, tucks: tucks * size };

	} );
	switch ( head.plan ) {

		case 'four': {

			const { legs, high, hoof } = head, hips = legs.filter( ( { kind } ) => kind === 'hind' ).map( ( { bones } ) => bones[ 0 ] ), sum = ( of: readonly Vec[] ): number => hips.reduce( ( s, b ) => s + of[ b ][ 1 ], 0 );
			return { high: high * sum( at ) / sum( rest ), legs: legs.map( ( l ) => ( { ...l, sole: ( l.sole ?? rest[ hoof ? l.tip : l.ball ][ 1 ] ) * size * feet } ) ), ...head.wings && { wings: winged( head.wings ) } };

		}
		case 'one': return { high: head.high * size * ( hind.long ?? 1 ) };
		case 'long': return {
			long: head.long * far( at, last( head.spine ), head.spine[ 0 ] ) / far( rest, last( head.spine ), head.spine[ 0 ] ), nose: place( head.nose, head.head ),
			legs: head.legs.map( ( l ) => ( { ...l, tip: place( l.tip, last( l.bones ) ) } ) ), wings: winged( head.wings ),
			...head.girth && { girth: head.girth.map( ( r, i ) => { const b = head.spine[ i ], [ x, y, z ] = rest[ b ]; return at[ b ][ 1 ] - place( [ x, y - r, z ], b )[ 1 ]; } ) },
		};
		case 'bird': return {
			nose: place( head.nose, head.head ), legs: head.legs.map( ( l ) => ( { ...l, tip: place( l.tip, last( l.bones ) ), sole: l.sole * size * feet } ) ), wings: winged( head.wings ),
			hangs: head.hangs.map( ( h ) => ( { ...h, long: h.long * size * ( h.kind === 'crest' ? skull : tail.long ?? 1 ) } ) ),
		};

	}

}
