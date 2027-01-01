// How the places of those who cultivate are set out where old China has no plan for it: things in a ring, a round
// terrace, a stair up a mountain, a bridge of chains from peak to peak. The world's land decides where the rock is:
// these take a line or a height.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Corner, type Skeleton, bones, moved, rectangle, ringOf, terraced, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { put } from '../Put.ts';
import type { Swept } from '../china/Frames.ts';
import { lifted } from '../china/Houses.ts';

type Tiers = Parameters<typeof terraced>[ 1 ];
type Stairs = NonNullable<NonNullable<Parameters<typeof terraced>[ 2 ]>[ 'stairs' ]>;
export const highOf = ( tiers: Tiers ): number => tiers.reduce( ( t, q ) => t + q.high, 0 );
/** So many steps of a terrace, each so high, each so far within the one below. */
export const tiered = ( count: number, high: number, within: number ): Tiers => Array.from( { length: count }, ( _, k ) => ( { high, out: ( count - 1 - k ) * within } ) );
/** How the corners of an eave sweep where people fly: three times as far up as a carpenter would dare. */
export const SOARING: Swept = { out: 6, up: 13 };
/** Things set down and nothing else. */
export const things = ( ...of: ReadonlyArray<ReturnType<typeof put>> ): Skeleton => bones( { posts: [ ...of ] } );
/** A terrace of some tiers round an outline, with rails and stairs, and what stands on it. */
export const onTerrace = ( corners: readonly Corner[], tiers: Tiers, stairs: Stairs, on: Skeleton, more: Parameters<typeof terraced>[ 2 ] = {} ): Skeleton => together( bones( terraced( corners, tiers, { moulded: true, rail: 1.05, stairs, ...more } ) ), lifted( on, highOf( tiers ) ) );
/** A round one: `count` stairs, one of them in front, each so wide. */
export const SIDES = 48;
export const roundTerrace = ( radius: number, tiers: Tiers, { count = 4, wide = 3.2, ...more }: { count?: number; wide?: number } & NonNullable<Parameters<typeof terraced>[ 2 ]> = {}, on: Skeleton = bones() ): Skeleton => { const side = 2 * radius * Math.sin( Math.PI / SIDES ); return onTerrace( ringOf( SIDES, side ), tiers, Array.from( { length: count }, ( _, k ) => ( { side: k * SIDES / count, at: side / 2, wide, tread: 0.34, rise: 0.16 } ) ), on, more ); };
/** The same thing so many times on a ring, each looking away from its middle, or at it; `shift`: a share of the way to the next. */
export const ringed = ( of: string, count: number, radius: number, high: number, { y = 0, shift = 0, inward = false }: { y?: number; shift?: number; inward?: boolean } = {} ): Skeleton => things( ...Array.from( { length: count }, ( _, k ) => { const a = ( k + shift ) / count * 2 * Math.PI; return put( of, [ radius * Math.sin( a ), y, radius * Math.cos( a ) ], high, a + ( inward ? Math.PI : 0 ) ); } ) );

/** A stair up a mountain: from its foot through flights of so many steps, a landing after each, toward - z; at every landing's edge a pair of `beside`, if there is one. The last flight ends at `y` = the whole height, z = the end; gives both. */
export function mountainStair( flights: number, { steps = 14, rise = 0.16, tread = 0.34, wide = 6, landing = 3, beside }: { steps?: number; rise?: number; tread?: number; wide?: number; landing?: number; beside?: string } = {} ): { stair: Skeleton; high: number; deep: number } {

	const parts: Skeleton[] = [], up = steps * rise, run = steps * tread, each = run + landing;
	for ( let k = 0; k < flights; k ++ ) {

		// ( each landing is a block that goes down to the foot of the one before )
		const z = - k * each - run - landing / 2;
		parts.push( bones( terraced( rectangle( wide + 2.2, landing ).map( ( [ x, w ] ): Corner => [ x, w + z ] ), [ { high: up, out: 0 } ], { from: k * up, stairs: [ { side: 0, at: ( wide + 2.2 ) / 2, wide, rise, tread } ] } ) ) );
		if ( k ) parts.push( bones( { grounds: [ { corners: rectangle( wide + 2.2, landing ).map( ( [ x, w ] ): Corner => [ x, w + z ] ), foot: 0, high: k * up } ] } ) );
		if ( beside ) parts.push( things( ...[ - 1, 1 ].map( ( e ) => put( beside, [ e * ( wide / 2 + 0.62 ), ( k + 1 ) * up, z + 0.6 ], 2.1 ) ) ) );

	}
	return { stair: together( ...parts ), high: flights * up, deep: flights * each };

}

/** A bridge of chains from one rock to another: planks on four of them, two more at the hand's height, stays between. It begins at one place and ends at the other. */
export function chainBridge( a: Readonly<Vec>, b: Readonly<Vec>, { wide = 2.1, sag = 0.045, hand = 1.1 }: { wide?: number; sag?: number; hand?: number } = {} ): Skeleton {

	const span = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), climb = b[ 1 ] - a[ 1 ], out = bones(), low = sag * span, half = span / 2, up = ( x: number ) => climb * x / span, y = ( x: number ) => up( x ) - low * ( 1 - ( x / half ) ** 2 ), chain = ( from: Vec, to: Vec, high: number, bow = 0 ): Bar => ( { as: 'tie', of: 'chain', from, to, high, wide: high, bow } ), beyond = 2.4;
	for ( const z of [ - 0.42, - 0.15, 0.15, 0.42 ] ) out.bars.push( chain( [ - half, up( - half ) - 0.12, z * wide ], [ half, up( half ) - 0.12, z * wide ], 0.13, - low ) );
	const boards = Math.round( span / 0.27 );
	for ( let k = 0; k < boards; k ++ ) { const x = ( ( k + 0.5 ) / boards - 0.5 ) * span, more = 0.06 * Math.sin( 5.1 * k ); out.bars.push( { as: 'beam', from: [ x, y( x ) - 0.02, - wide / 2 + more ], to: [ x + 0.012 * Math.sin( 3.3 * k ), y( x ) - 0.02, wide / 2 + more ], high: 0.055, wide: 0.24 } ); }
	for ( const e of [ - 1, 1 ] ) {

		const z = e * ( wide / 2 + 0.08 );
		out.bars.push( chain( [ - half, up( - half ) + hand, z ], [ half, up( half ) + hand, z ], 0.15, - low * 0.96 ) );
		const n = Math.round( span / 1.8 );
		for ( let k = 1; k < n; k ++ ) { const x = ( k / n - 0.5 ) * span; out.bars.push( chain( [ x, y( x ) - 0.08, 0.96 * z ], [ x, hand + 0.04 * up( x ) + 0.96 * y( x ), z ], 0.07 ) ); }
		// ( the chains go over a post on each bank and down into the rock )
		for ( const f of [ - 1, 1 ] ) out.posts.push( put( 'chainPost', [ f * half, up( f * half ) - 0.4, z ], hand + 0.95 ) ), out.bars.push( chain( [ f * half, up( f * half ) + hand, z ], [ f * ( half + beyond ), up( f * half ) - 0.2, z ], 0.15 ) );

	}
	return moved( out, [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ], Math.atan2( a[ 2 ] - b[ 2 ], b[ 0 ] - a[ 0 ] ) );

}

/** A thing whose line leans: turned so far from upright toward the way `turn` says. */
export const leaning = ( of: string, y: number, tilt: number, turn: number ): ReturnType<typeof put> => ( { ...put( of, [ 0, y, 0 ], 1 ), head: [ Math.sin( tilt ) * Math.sin( turn ), y + Math.cos( tilt ), Math.sin( tilt ) * Math.cos( turn ) ], way: [ Math.cos( turn ), 0, - Math.sin( turn ) ] } );
