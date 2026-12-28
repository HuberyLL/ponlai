// A building of those who cultivate: old China's house on its own list, and what only such a place has: floors in rings,
// hoops, light in the air, walls of cells, living rock, things that stand about, chains. A skeleton names them ( the `of`
// of a post, a wall or a bar ) and the list says what they are; everything it does not name goes the way of old
// China's houses.
import { type Bearing, type Crag, type StructureBuild as Build, type Structure, type MadeVec as Vec, growCrag } from '../../../../packages/render/making.ts';
import { type Bar, type Post, type Skeleton, bones } from '../../../../packages/render/building.ts';
import { type Cells, celled } from '../Cells.ts';
import { X, Y, carved, from, jog } from '../Laying.ts';
import { type By, named } from '../Named.ts';
import { type Thing, setUp } from '../Put.ts';
import { type RoundWork, ringed } from '../RoundWork.ts';
import { type Shine, lit } from '../Shine.ts';
import { type HouseKit, housed } from '../china/Building.ts';
import { LINK } from './Stuffs.ts';

/** Living rock, as large as its outline says. */
export interface Rock { as: 'rock'; of: Crag }
export type Made = Thing | RoundWork | Shine | Rock;
/** What a list says besides what a house is of. `cells`: the walls of those names are nothing but cells. */
export interface Extras { things: By<Made>; cells?: By<Cells> }
export type CultivationKit = HouseKit & Extras;
/** Bars of this name are chains: they hang as far through as their `bow` says. */
export const CHAIN = 'chain';

/** Links along a line that hangs, each turned a quarter from the last. */
function chained( s: Structure, { from: a, to: b, bow = 0, high }: Bar ): void {

	const flat = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ), at = ( t: number ): Vec => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t + 4 * bow * t * ( 1 - t ), a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ], size = high / 0.184, each = 0.246 * size, count = Math.max( 1, Math.round( Math.hypot( flat, 1.63 * bow ) / each ) ), kind = carved( s, 'chain link', LINK, 3, 0.044 );
	for ( let k = 0; k < count; k ++ ) {

		const p = at( k / count ), q = at( ( k + 1 ) / count ), l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ), x: Vec = [ ( q[ 0 ] - p[ 0 ] ) / l, ( q[ 1 ] - p[ 1 ] ) / l, ( q[ 2 ] - p[ 2 ] ) / l ], up: Vec = Math.abs( x[ 1 ] ) > 0.9 ? [ 1, 0, 0 ] : Y, d = up[ 0 ] * x[ 0 ] + up[ 1 ] * x[ 1 ] + up[ 2 ] * x[ 2 ], y = from( up, x, - d ), h = Math.hypot( ...y ), n = y.map( ( v ) => v / h ) as Vec, side: Vec = [ x[ 1 ] * n[ 2 ] - x[ 2 ] * n[ 1 ], x[ 2 ] * n[ 0 ] - x[ 0 ] * n[ 2 ], x[ 0 ] * n[ 1 ] - x[ 1 ] * n[ 0 ] ];
		s.place( kind, [ ( p[ 0 ] + q[ 0 ] ) / 2, ( p[ 1 ] + q[ 1 ] ) / 2, ( p[ 2 ] + q[ 2 ] ) / 2 ], x, k % 2 ? n : side, { size, older: jog( s, 0.15 ) } );

	}

}

function made( s: Structure, name: string, post: Post, what: Made ): void {

	switch ( what.as ) {

		case 'thing': return setUp( s, name, post, what );
		case 'round': return ringed( s, name, post, what );
		case 'light': return lit( s, name, post, what );
		// ( a rock is as large as it is drawn, and its mesh as fine as that asks for: its post says where, and which way it is turned )
		case 'rock': s.place( s.kind( name, [], 1, ( mesh, own ) => growCrag( mesh, what.of, own ), what.of ), post.foot, post.way ?? X, Y );

	}

}

/** What only such a place has, out of a skeleton; gives back the rest of it, which is a house's. */
export function setAbout( s: Structure, whole: Skeleton, { things, cells = {} }: Extras ): Skeleton {

	const isThing = ( of?: string ) => of !== undefined && of in things, isCells = ( of?: string ) => of !== undefined && of in cells;
	for ( const p of whole.posts ) { const what = isThing( p.of ) && named( things, p.of ); if ( what ) made( s, p.of!, p, what ); }
	for ( const b of whole.bars ) if ( b.of === CHAIN ) chained( s, b );
	for ( const w of whole.walls ) { const what = isCells( w.of ) && named( cells, w.of ); if ( what ) celled( s, w.of!, w.from, w.to, w.head[ 0 ][ 1 ], what ); }
	return { ...bones(), ...whole, posts: whole.posts.filter( ( p ) => ! isThing( p.of ) ), bars: whole.bars.filter( ( b ) => b.of !== CHAIN ), walls: whole.walls.filter( ( w ) => ! isCells( w.of ) ) };

}

export function founded( build: Build, bearing: Bearing, seed: number, whole: Skeleton, kit: CultivationKit ): void {

	// ( the ornament of these works is what one comes to see: they keep a mesh some times finer than the house's )
	housed( build, bearing, seed, setAbout( build.structure( { ...bearing, coarse: Math.max( 1, ( bearing.coarse ?? 1 ) / 3 ) }, seed * 64 + 40 ), whole, kit ), kit );

}
