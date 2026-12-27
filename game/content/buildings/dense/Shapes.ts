// How the small things of the crowded city are grown: bars, bodies of a round or a square section, tubes and bent
// sheets, one after another into one part. A pot, a stool and a cooker are pressed, blown or folded in a works, so
// a few such bodies with the wear of the street on them are enough; none of them is carved.
import { type Laid, type Point, type BuildingVec as Vec, growDrawn, growPipe, growSheet, touched, wayOf } from '../../../../packages/render/building.ts';
import { mulberry32 } from '../../../../packages/render/data.ts';
import { type Look, oblong, strip } from '../Drawn.ts';
import { X, Y } from '../Laying.ts';
import type { Mesh } from '../city/Glass.ts';
import { type Wear, weathered } from '../Wear.ts';

/** What a thing is grown into. `cell`: how far its points lie apart, metres; `rng`: its own lots. */
export interface Grow { mesh: Mesh; own: number; cell: number; rng: () => number }
export const growing = ( mesh: Mesh, own: number, cell: number ): Grow => ( { mesh, own, cell, rng: mulberry32( own ) } );
export interface Made { wear?: Wear; round?: number }

const cross = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const looked = ( look: Look, fine: number, along: number ) => strip( look, [], undefined, 0, { fine, along } ).look;
const told = ( g: Grow, look: Look, wear: Wear | undefined, grow: ( seed: number ) => void ): void => { const first = g.mesh.surface( look.surface ).count, seed = 1 + Math.floor( g.rng() * 1e6 ); grow( seed ); if ( wear ) touched( g.mesh, look.surface, ( p ) => weathered( p, wear, seed % 97 ), first ); };

/** A length of a section from one place to another. `out`: which way the first number of its section goes, the second going to the left of it as one looks along the bar ( up, for one that lies ). */
export function bar( g: Grow, look: Look, from: Readonly<Vec>, to: Readonly<Vec>, line: readonly Point[], out: Readonly<Vec>, { wear, round = 0.0012 }: Made = {} ): void {

	const d: Vec = [ to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ], long = Math.hypot( ...d );
	if ( long < 0.002 ) return;
	const u = d.map( ( v ) => v / long ) as Vec, k = out[ 0 ] * u[ 0 ] + out[ 1 ] * u[ 1 ] + out[ 2 ] * u[ 2 ], side = out.map( ( v, e ) => v - k * u[ e ] ) as Vec, l = Math.hypot( ...side ) || 1, a = side.map( ( v ) => v / l ) as Vec;
	told( g, look, wear, ( seed ) => growDrawn( g.mesh, looked( look, g.cell / 2, Math.min( 4 * g.cell, long / 2 ) ), line, { from: [ ...from ], to: [ ...to ], a, b: cross( a, u ) }, seed, round ) );

}
/** A box, its middle at a place; `along` is the way of its breadth, `up` that of its height. */
export function box( g: Grow, look: Look, [ w, h, d ]: Readonly<Vec>, at: Readonly<Vec>, { along = X, up = Y, ...made }: Made & { along?: Readonly<Vec>; up?: Readonly<Vec> } = {} ): void {

	const out = cross( along, up );
	bar( g, look, at.map( ( v, e ) => v - along[ e ] * w / 2 ) as Vec, at.map( ( v, e ) => v + along[ e ] * w / 2 ) as Vec, oblong( - d / 2, d / 2, - h / 2, h / 2 ), out, { round: Math.min( 0.003, 0.2 * Math.min( h, d ) ), ...made } );

}
/** A round bar through some places. */
export function rod( g: Grow, look: Look, points: readonly Vec[], r: number, { wear }: Made = {} ): void {

	const long = points.slice( 1 ).reduce( ( t, p, k ) => t + Math.hypot( p[ 0 ] - points[ k ][ 0 ], p[ 1 ] - points[ k ][ 1 ], p[ 2 ] - points[ k ][ 2 ] ), 0 ), sides = r > 0.03 ? 14 : r > 0.008 ? 9 : 6;
	told( g, look, wear, ( seed ) => growPipe( g.mesh, looked( look, 2 * Math.PI * r / sides, Math.max( 0.004, Math.min( points.length > 2 ? 1.5 * g.cell : 6 * g.cell, long / 2 ) ) ), wayOf( points.length > 2 ? points : [ points[ 0 ], points[ 0 ].map( ( v, e ) => ( v + points[ 1 ][ e ] ) / 2 ) as Vec, points[ 1 ] ] ), r, seed ) );

}
/** Where the points of an outline lie so that its corners stay sharp: two close together at every turn, and none too far from the next. */
function crisp( line: readonly Point[], cell: number ): Point[] {

	const out: Point[] = [ line[ 0 ] ];
	line.slice( 1 ).forEach( ( q, k ) => {

		const p = line[ k ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ), e = Math.min( 0.0015, l / 4 ), n = Math.max( 1, Math.round( l / cell ) ), at = ( t: number ): Point => [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ];
		if ( l < 1e-6 ) return;
		out.push( at( e / l ), ...Array.from( { length: n - 1 }, ( _, i ) => at( ( i + 1 ) / n ) ), at( 1 - e / l ), q );

	} );
	return out;

}
/** The outline of what is round, and of a box with round corners, each one unit from its middle at the farthest. */
export const ROUND = ( sides = 20 ): Point[] => Array.from( { length: sides + 1 }, ( _, k ): Point => [ Math.cos( k / sides * 2 * Math.PI ), Math.sin( k / sides * 2 * Math.PI ) ] );
export const SQUARE = ( r = 0.12, n = 3 ): Point[] => { const out: Point[] = []; for ( let q = 0; q < 4; q ++ ) for ( let k = 0; k <= n; k ++ ) { const a = ( q + k / n ) * Math.PI / 2, sx = q === 0 || q === 3 ? 1 : - 1, sz = q < 2 ? 1 : - 1; out.push( [ sx * ( 1 - r ) + r * Math.cos( a ), sz * ( 1 - r ) + r * Math.sin( a ) ] ); } return [ ...out, out[ 0 ] ]; };
/** A body whose section is one outline all the way up, larger here and smaller there: `line` says from its foot up how far it reaches and at what height, over its rim and down inside again if it is hollow. `squash`: how deep against how broad. */
export function body( g: Grow, look: Look, line: readonly Point[], at: Readonly<Vec>, { ring = ROUND(), squash = 1, up = Y, along = X, wear }: Made & { ring?: readonly Point[]; squash?: number; up?: Readonly<Vec>; along?: Readonly<Vec> } = {} ): void {

	const all = crisp( line, 1.6 * g.cell ), last = all.length - 1, turns = ring.length - 1, out = cross( along, up );
	const laid: Laid = ( u, v ) => { const [ a, b ] = ring[ Math.max( 0, Math.min( turns, Math.round( ( u + 0.5 ) * turns ) ) ) ], [ r, y ] = all[ Math.max( 0, Math.min( last, Math.round( ( v + 0.5 ) * last ) ) ) ]; return [ 0, 1, 2 ].map( ( e ) => at[ e ] + along[ e ] * a * r + up[ e ] * y + out[ e ] * b * r * squash ) as Vec; };
	told( g, look, wear, ( seed ) => growSheet( g.mesh, { ...looked( look, 1 / last, 1 / turns ), waves: [] }, [ 1, 1 ], laid, seed ) );

}
/** A sheet laid somehow in space, seen from the side toward which along × up goes; `thick` if it is seen from both. */
export function pane( g: Grow, look: Look, size: readonly [ number, number ], laid: Laid, { thick = 0, fine = g.cell, along = fine, wear, hole }: Made & { thick?: number; fine?: number; along?: number; hole?: ( u: number, v: number ) => number } = {} ): void {

	// ( a sheet looks the way that its second direction crosses its first, so one of the two is turned round )
	told( g, look, wear, ( seed ) => growSheet( g.mesh, { ...looked( look, fine, along ), thick }, size, ( u, v ) => laid( - u, v ), seed, hole && ( ( u, v ) => hole( - u, v ) ) ) );

}
