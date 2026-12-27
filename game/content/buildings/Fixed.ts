// What is fixed to a finished building by a rule: machines under the windows, cages before them, awnings over the
// shops, pipes down the walls, machines and pipes on the roof. The rule stands in the list of materials. No skeleton
// has to say where a pipe goes, and the same building has none in one country and a hundred in another.
import type { Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import { type Facade, type Floor, type Skeleton, type Wall, boundsOf, heaped, within } from '../../../packages/render/building.ts';
import { type Fitting, type Member, drawn, fitted } from './Drawn.ts';
import { planeOfFront } from './Fronts.ts';
import { X, Y } from './Laying.ts';
import { type RailKit, railed } from './Rails.ts';
import { readied } from './Ready.ts';
import { type Ready } from './Ready.ts';

export type Thing =
	/** something that was made by itself, `foot` and `head` where it begins and ends over its 0 */
	{ as: 'ready'; of: Ready; foot: number; head: number; wide: number; seeds?: number } |
	/** bars that stand out before a window, a sheet over them */
	{ as: 'cage'; bars: RailKit; out: number; past: number; floor?: Member; every?: number; roof?: Member } |
	/** a member as broad as the opening: a small roof over a window, a board under it */
	{ as: 'strip'; member: Member; past: number };
export type Fixture =
	/** one at a share of the openings: `at` windows, doors ( and shops ), or both. `put`: under it, over it, beside it or before it; `on`: the names of the fronts, all if not said */
	{ as: 'openings'; at: 'windows' | 'doors' | 'both'; on?: readonly string[]; most?: number; share: number; put: 'under' | 'over' | 'beside' | 'before'; off: number; thing: Thing } |
	/** down the walls from head to foot: so far from the corner, and again so far on, wherever no opening is in the way */
	{ as: 'down'; on?: readonly string[]; pipe: Member; clip?: Member; off: number; every: number; radius: number } |
	/** scattered over flat roofs, so far apart, so far from the edge */
	{ as: 'roof'; on?: readonly string[]; apart: number; within: number; share: number; ready?: Ready; stands?: number; post?: Member; high?: number; cap?: Fitting };

type Plane = ReturnType<typeof planeOfFront>;
const on = ( p: Plane, a: number, b: number, c: number ): Vec => [ 0, 1, 2 ].map( ( e ) => p.at[ e ] + p.along[ e ] * a + p.up[ e ] * b + p.out[ e ] * c ) as Vec;

/** An opening as it lies in the outer face of its wall: how wide and high it is, how high it lies over the floor within. */
interface Opened { front: Facade; plane: Plane; wide: number; high: number; sill: number }
function openedIn( front: Facade, { walls, floors }: Skeleton ): Opened | null {

	const p = planeOfFront( front ), wide = front.across[ front.across.length - 1 ], high = front.up[ front.up.length - 1 ], [ x, y, z ] = on( p, wide / 2, high / 2, 0 );
	if ( Math.abs( p.out[ 1 ] ) > 0.3 ) return null;
	let proud: number | null = null;
	for ( const { from, to, out, thick, head } of walls ) {

		const l = Math.hypot( to[ 0 ] - from[ 0 ], to[ 2 ] - from[ 2 ] ), s = ( ( x - from[ 0 ] ) * ( to[ 0 ] - from[ 0 ] ) + ( z - from[ 2 ] ) * ( to[ 2 ] - from[ 2 ] ) ) / l, d = ( from[ 0 ] - x ) * p.out[ 0 ] + ( from[ 2 ] - z ) * p.out[ 2 ] + thick / 2;
		if ( out[ 0 ] * p.out[ 0 ] + out[ 2 ] * p.out[ 2 ] > 0.99 && s > 0 && s < l && y > from[ 1 ] && y < from[ 1 ] + head[ 0 ][ 1 ] && d > - 0.06 && d < thick + 0.06 ) proud = d;

	}
	if ( proud === null ) return null;
	const inside = on( p, wide / 2, 0, - 0.5 ), foot = floors.reduce( ( t, f ) => f.top < y && f.top > t && within( f, inside[ 0 ], inside[ 2 ] ) > 0 ? f.top : t, 0 );
	return { front, plane: { ...p, at: on( p, 0, 0, proud ) }, wide, high, sill: p.at[ 1 ] - foot };

}
/** Whether an oblong before a wall is free of every other opening in it, of floors that stand out and of walls that come out of it. */
function freeAt( { front, plane }: Opened, [ a0, a1, b0, b1 ]: readonly [ number, number, number, number ], deep: number, { floors, walls }: Skeleton, all: readonly Opened[] ): boolean {

	for ( const o of all ) if ( o.front !== front && o.plane.out[ 0 ] * plane.out[ 0 ] + o.plane.out[ 2 ] * plane.out[ 2 ] > 0.99 ) {

		const [ a, b, c ] = [ plane.along, plane.up, plane.out ].map( ( u ) => [ 0, 1, 2 ].reduce( ( t, e ) => t + ( o.plane.at[ e ] - plane.at[ e ] ) * u[ e ], 0 ) );
		if ( Math.abs( c ) < 0.3 && a < a1 && a + o.wide > a0 && b < b1 && b + o.high > b0 ) return false;

	}
	const at = ( a: number, c: number ) => on( plane, a, 0, c ), y = plane.at[ 1 ];
	for ( const a of [ a0, ( a0 + a1 ) / 2, a1 ] ) {

		const [ x, , z ] = at( a, 0.6 * deep );
		if ( floors.some( ( f ) => f.top > y + b0 && f.top - f.thick < y + b1 && within( f, x, z ) > 0 ) ) return false;
		if ( walls.some( ( w ) => { const l = Math.hypot( w.to[ 0 ] - w.from[ 0 ], w.to[ 2 ] - w.from[ 2 ] ), u = [ ( w.to[ 0 ] - w.from[ 0 ] ) / l, ( w.to[ 2 ] - w.from[ 2 ] ) / l ], s = ( x - w.from[ 0 ] ) * u[ 0 ] + ( z - w.from[ 2 ] ) * u[ 1 ], d = Math.abs( ( x - w.from[ 0 ] ) * u[ 1 ] - ( z - w.from[ 2 ] ) * u[ 0 ] ); return s > - 0.05 && s < l + 0.05 && d < w.thick / 2 + 0.05 && w.from[ 1 ] < y + b1 && w.from[ 1 ] + w.head[ 0 ][ 1 ] > y + b0; } ) ) return false;

	}
	return true;

}

function hungOn( s: Structure, o: Opened, thing: Thing, put: 'under' | 'over' | 'beside' | 'before', off: number, house: Skeleton, all: readonly Opened[] ): void {

	const { plane: p, wide, high } = o;
	if ( thing.as === 'ready' ) {

		const { of, foot, head, wide: broad, seeds } = thing, w = of.spans ? wide + 0.3 : broad, shift = put === 'under' && wide > broad + 0.2 ? ( s.rng() - 0.5 ) * ( wide - broad ) : 0;
		// ( beside an opening it hangs with its middle at the opening's )
		const a = put === 'beside' ? wide + off + broad / 2 : wide / 2 + shift, b = put === 'under' ? - off - head : put === 'over' ? high + off - foot : put === 'beside' ? high / 2 - ( foot + head ) / 2 : 0;
		const room = ( a: number ) => freeAt( o, [ a - w / 2, a + w / 2, b + foot, b + head ], 0.4, house, all ), place = room( a ) ? a : put === 'beside' && room( - off - broad / 2 ) ? - off - broad / 2 : null;
		if ( place !== null ) readied( s, of, on( p, place, b, 0.001 ), p.along, p.up, { seeds, wide: w } );

	} else if ( thing.as === 'cage' ) {

		const { bars, out, past, floor, every = 0.12, roof } = thing;
		if ( ! freeAt( o, [ - past, wide + past, - past, high + past ], out, house, all ) ) return;
		const line = [ [ - past, 0 ], [ - past, out ], [ wide + past, out ], [ wide + past, 0 ] ].map( ( [ a, c ] ) => on( p, a, - past, c ) );
		railed( s, { line, high: high + 2 * past }, bars );
		if ( floor ) for ( let k = 1, n = Math.ceil( ( wide + 2 * past ) / every ); k < n; k ++ ) { const a = - past + k * ( wide + 2 * past ) / n; drawn( s, 'cage floor', floor, on( p, a, - past, 0 ), on( p, a, - past, out ), p.along ); }
		if ( roof ) drawn( s, 'cage roof', roof, on( p, - past - 0.04, high + past, 0 ), on( p, wide + past + 0.04, high + past, 0 ), p.out, { most: 2.5 } );

	} else {

		const b = put === 'under' ? - off : high + off;
		drawn( s, 'strip', thing.member, on( p, - thing.past, b, 0 ), on( p, wide + thing.past, b, 0 ), p.out, { most: 3 } );

	}

}

function downAlong( s: Structure, wall: Wall, { pipe, clip, off, every, radius }: Extract<Fixture, { as: 'down' }>, { floors }: Skeleton ): void {

	const { from, to, out, thick, head, holes = [] } = wall, l = Math.hypot( to[ 0 ] - from[ 0 ], to[ 2 ] - from[ 2 ] ), d: Vec = [ ( to[ 0 ] - from[ 0 ] ) / l, 0, ( to[ 2 ] - from[ 2 ] ) / l ], high = head[ 0 ][ 1 ], place = ( a: number, y: number, c: number ): Vec => [ from[ 0 ] + d[ 0 ] * a + out[ 0 ] * ( thick / 2 + c ), from[ 1 ] + y, from[ 2 ] + d[ 2 ] * a + out[ 2 ] * ( thick / 2 + c ) ];
	if ( high < 2.2 || l < 2 * off ) return;
	const free = ( a: number ) => ! holes.some( ( h ) => Math.abs( h.at - a ) < h.wide / 2 + radius + 0.06 ) && ( ( [ x, , z ] ) => ! floors.some( ( f ) => f.top > from[ 1 ] + 0.3 && f.top - f.thick < from[ 1 ] + high && within( f, x, z ) > 0 ) )( place( a, 0, 2 * radius ) );
	for ( let a = off; a < l - off + 0.01; a += 0.1 ) if ( free( a ) ) {

		drawn( s, 'down pipe', pipe, place( a, high - 0.05, radius + 0.03 ), place( a, 0.06, radius + 0.03 ), out, { most: 4, joint: 0.002 } );
		if ( clip ) for ( let y = 0.5; y < high - 0.3; y += 1.8 ) drawn( s, 'clip', clip, place( a - radius - 0.02, y, 0 ), place( a + radius + 0.02, y, 0 ), out );
		a += every;

	}

}

function scattered( s: Structure, f: Floor, { apart, within: far, share, ready, stands = 0, post, high = 0.5, cap }: Extract<Fixture, { as: 'roof' }>, { floors, walls, roofs }: Skeleton ): void {

	const [ x0, x1, z0, z1 ] = boundsOf( f ), nx = Math.floor( ( x1 - x0 - 2 * far ) / apart ), nz = Math.floor( ( z1 - z0 - 2 * far ) / apart );
	if ( roofs.length || nx < 0 || nz < 0 ) return;
	for ( let i = 0; i <= nx; i ++ ) for ( let k = 0; k <= nz; k ++ ) {

		const x = ( x0 + x1 ) / 2 + ( i - nx / 2 ) * apart + 0.3 * ( s.rng() - 0.5 ) * apart, z = ( z0 + z1 ) / 2 + ( k - nz / 2 ) * apart + 0.3 * ( s.rng() - 0.5 ) * apart, chosen = s.rng() < share;
		// ( open sky over it, and no wall in its way )
		if ( ! chosen || within( f, x, z ) < far * 0.9 || floors.some( ( g ) => g.top > f.top + 0.2 && within( g, x, z ) > - 0.5 ) || walls.some( ( w ) => w.from[ 1 ] + w.head[ 0 ][ 1 ] > f.top + 0.1 && distance( w, x, z ) < 0.8 ) ) continue;
		if ( ready ) readied( s, ready, [ x, f.top - stands, z ], X, Y );
		if ( post ) { drawn( s, 'vent', post, [ x, f.top, z ], [ x, f.top + high, z ], [ 0, 0, 1 ] ); if ( cap ) fitted( s, 'vent cap', cap, [ x, f.top + high, z ] ); }

	}

}
const distance = ( { from, to }: Wall, x: number, z: number ) => { const u = to[ 0 ] - from[ 0 ], v = to[ 2 ] - from[ 2 ], t = Math.max( 0, Math.min( 1, ( ( x - from[ 0 ] ) * u + ( z - from[ 2 ] ) * v ) / ( u * u + v * v ) ) ); return Math.hypot( from[ 0 ] + u * t - x, from[ 2 ] + v * t - z ); };

/** Fixes it all. `front`: the name a front goes by in the list. */
export function fixedTo( s: Structure, house: Skeleton, rules: readonly Fixture[] ): void {

	const opened = house.fronts.flatMap( ( f ) => openedIn( f, house ) ?? [] ), walls = heaped( house.walls.filter( ( w ) => w.as === 'wall' ) );
	for ( const rule of rules ) {

		const named = ( of: string | undefined, as: string ) => ! rule.on || rule.on.includes( of ?? as );
		if ( rule.as === 'openings' ) {

			for ( const o of opened ) { const window = o.sill > 0.5; if ( named( o.front.of, 'front' ) && ( rule.at === 'both' || window === ( rule.at === 'windows' ) ) && o.wide < ( rule.most ?? 3.2 ) && s.rng() < rule.share ) hungOn( s, o, rule.thing, rule.put, rule.off, house, opened ); }

		} else if ( rule.as === 'down' ) { for ( const w of walls ) if ( named( w.of, w.as ) ) downAlong( s, w, rule, house ); }
		else for ( const f of house.floors ) if ( named( f.of, f.as ) && f.as === 'roof' ) scattered( s, f, rule, house );

	}

}
