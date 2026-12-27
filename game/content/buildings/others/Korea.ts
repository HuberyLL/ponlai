// Korea's houses as skeletons: a gentleman's under tiles, a farmer's under straw, a palace hall of two storeys on two
// terraces, a lane between walls of stone and mud.
//
// They are frames like China's ( ../china/Frames.ts ) with numbers of their own: the floor lies knee-high over a foot
// of stone, for a fire burns under it; the eave hangs out by half a post's height and rises along all of its length,
// not only at the corners; between the posts the wall is a field of white clay in a net of ties; a room's doors stand
// on a low wall. Next to a house stands its chimney, apart from it, no higher than its eave.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Corner, type Fill, type FramePlan, type Rail, type Skeleton, type Wall, bones, frameOf, inBays, moved, stacked, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { greatHall, stepped } from '../china/Frames.ts';
import { freeWall, yardWall } from '../china/Gates.ts';
import { all, setsIn } from '../china/Houses.ts';

const sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 );
/** How high a room's floor lies over the stone it stands on. */
const FLOOR = 0.46;

/** A frame of posts a hand and a half thick; `slopes`: how steep its roof is from purlin to purlin; `up` and `reach`: how high its corners rise and from how far in, in half depths of the house, so that the whole eave is one long curve and not a straight one with its ends bent up. `straw`: it lies under a round heap of straw. */
function hanok( front: readonly number[], side: readonly number[], fills: FramePlan[ 'fills' ], { high = 2.65, post = 0.23, ground = 0.55, slopes = [ 0.46, 0.8 ], out = 1.35, closing = { as: 'both', upto: 0.55, over: 0.35 }, up = 0.42, reach = 2, cover = 0.2, steps }: { high?: number; post?: number; ground?: number; slopes?: readonly number[]; out?: number; closing?: FramePlan[ 'closing' ]; up?: number; reach?: number; cover?: number; steps?: readonly number[] } = {} ): FramePlan {

	const half = sum( side ) / 2, run = half / slopes.length;
	return {
		...inBays( front, side ), posts: { high, radius: post / 2, lean: 0 }, tie: { high: 0.2, wide: 0.14 }, seat: 0.32, purlin: 0.2, beam: { high: 0.36, wide: 0.26 }, rafter: 0.11, cover,
		steps: stepped( run, slopes ), eave: { out, flatter: { share: 1 / 3, slope: 0.3 }, single: true }, closing, sweep: { out: 0.4 * up, up, reach: reach * half },
		floor: { high: ground, out: 0.62 * out, steps: steps && { count: Math.max( 2, Math.round( ground / 0.18 ) ), tread: 0.32, bays: steps } }, fills, wall: { thick: 0.08, out: 0.03, sill: FLOOR + 0.36 },
	};

}
/** Thin ties across every field of wall between two posts, a short post under them where a field is broad: the net that carries the clay. */
function netOf( { corners, bays, fills, posts: { high, radius }, tie, floor }: FramePlan ): Bar[] {

	return corners.flatMap( ( [ x, z ], i ) => {

		const [ u, v ] = corners[ ( i + 1 ) % corners.length ], l = Math.hypot( u - x, v - z ), at = ( a: number, y: number ): Vec => [ x + ( u - x ) * a / l, floor.high + y, z + ( v - z ) * a / l ], bar = ( a: Vec, b: Vec, thick = 0.12 ): Bar => ( { as: 'tie', from: a, to: b, high: thick, wide: 0.1 } );
		let from = 0;
		return bays[ i ].flatMap( ( b, k ) => {

			const [ p, q ] = [ from + 0.8 * radius, from + b - 0.8 * radius ], top = high - tie.high;
			from += b;
			if ( fills[ i ][ k ] === 'window' || fills[ i ][ k ] === 'open' && b > 1.4 ) return fills[ i ][ k ] === 'open' ? [] : [ bar( at( p, FLOOR ), at( q, FLOOR ), 0.14 ) ];
			if ( fills[ i ][ k ] !== 'wall' ) return [];
			return [ bar( at( p, FLOOR ), at( q, FLOOR ), 0.14 ), bar( at( p, FLOOR + 0.5 * ( top - FLOOR ) ), at( q, FLOOR + 0.5 * ( top - FLOOR ) ) ), ...b > 1.9 ? [ bar( at( ( p + q ) / 2, FLOOR ), at( ( p + q ) / 2, FLOOR + 0.5 * ( top - FLOOR ) ) ) ] : [] ];

		} );

	} );

}
/** Boards at the height of a room's floor: the open hall between two rooms, the narrow seat along their front. */
const boards = ( x0: number, x1: number, z0: number, z1: number, ground: number ): Skeleton => bones( { floors: [ { as: 'floor', of: 'maru', corners: [ [ x0, z1 ], [ x1, z1 ], [ x1, z0 ], [ x0, z0 ] ], holes: [], top: ground + FLOOR, thick: 0.16, way: [ 1, 0, 0 ] } ], posts: [ x0 + 0.1, x1 - 0.1 ].map( ( x ) => ( { foot: [ x, ground, z1 - 0.1 ] as Vec, head: [ x, ground + FLOOR - 0.14, z1 - 0.1 ] as Vec, radius: 0.07, corner: false } ) ) } );
/** A chimney: a stump of stones and mud under a small roof of its own; and the wall round the mouth of the fire, low on the foot of a house. */
const chimney = ( [ x, z ]: Corner, high = 1.9, wide = 0.62 ): Skeleton => bones( { walls: [ freeWall( [ x - wide / 2, z ], [ x + wide / 2, z ], high, { thick: wide, of: 'chimney' } ) ] } );
const hearth = ( [ x, z ]: Corner, ground: number, wide = 1.5 ): Wall => ( { as: 'wall', of: 'hearth', from: [ x - wide / 2, ground, z ], to: [ x + wide / 2, ground, z ], thick: 0.2, head: [ [ 0, FLOOR + 0.02 ], [ wide, FLOOR + 0.02 ] ], out: [ 0, 0, 1 ], holes: [ { at: wide / 2, wide: 0.42, foot: 0.02, head: 0.34 } ] } );

/** The house a gentleman receives his guests in: two rooms, an open hall with a floor of boards between them, a seat with a rail before one of the rooms. */
export function tiledHouse(): Skeleton {

	const front = [ 2.5, 2.6, 2.6, 2.5 ], side = [ 2.5, 1.35 ], ground = 0.85, plan = hanok( front, side, [ [ 'window', 'open', 'open', 'window' ], [ 'window', 'wall' ], [ 'wall', 'window', 'window', 'wall' ], [ 'wall', 'window' ] ], { high: 2.6, ground, slopes: [ 0.56, 1 ], out: 1.6, up: 0.85, reach: 2.2, cover: 0.24, steps: [ 1, 2 ] } );
	const x = - sum( front ) / 2, z = sum( side ) / 2;
	return together( frameOf( plan ), bones( { bars: netOf( plan ), walls: [ hearth( [ x + 1.25, z + 0.1 ], ground ), hearth( [ - x - 1.25, z + 0.1 ], ground ) ] } ), boards( x + 2.5, x + 7.7, - z + 0.1, z + 0.1, ground ), boards( - x - 2.5 + 0.1, - x + 0.2, z + 0.02, z + 0.95, ground ), chimney( [ - x + 3.4, - z + 0.2 ], 2.3 ), chimney( [ x - 1.6, - z - 1 ], 2.1 ), bones( { rails: [ { as: 'rail', line: [ [ - x - 2.4, ground + FLOOR, z + 0.9 ], [ - x + 0.15, ground + FLOOR, z + 0.9 ] ], high: 0.42 } ] } ) );

}

/** A farmer's: a kitchen, the great room, a small one, a narrow seat of boards before them; all under one round heap of straw tied down with ropes. */
export function strawHouse( { bays = [ 2.5, 2.7, 2.3 ], deep = 2.7 }: { bays?: readonly number[]; deep?: number } = {} ): Skeleton {

	// (straw has no corners: its eaves go round them)
	const ground = 0.32, porch = 0.85, plan: FramePlan = { ...hanok( bays, [ porch, deep ], [ bays.map( ( _, i ): Fill => i ? 'open' : 'wall' ), [ 'open', 'wall' ], all( bays.length, 'wall' ), [ 'wall', 'wall' ] ], { high: 2.15, post: 0.17, ground, slopes: [ 0.84, 0.5 ], out: 0.75, closing: { as: 'hips' }, up: 0, cover: 0.3 } ), sweep: { out: - 0.34, up: 0.04, reach: 1.5 } }, x = - sum( bays ) / 2, z = ( porch + deep ) / 2;
	// (the front wall of the rooms stands behind the seat)
	const inner = { ...plan, inside: [ { from: [ x + bays[ 0 ], z - porch ] as Corner, to: [ - x, z - porch ] as Corner, bays: bays.slice( 1 ), fills: all( bays.length - 1, 'window' ) } ] };
	const house = frameOf( { ...inner, fills: [ [ 'wall', ...all( bays.length - 1, 'open' ) ], ...plan.fills.slice( 1 ) ] } );
	// (stones in mud before the clay wherever rain is blown at it)
	const e = 0.24, apron = ( from: Corner, to: Corner, high: number ): Wall => ( { ...freeWall( from, to, high, { of: 'lane', thick: 0.26, foot: ground } ), as: 'wall' } ), stones = [ apron( [ x - e, - z - e ], [ x - e, z + 0.1 ], 1.62 ), apron( [ - x + e, z - porch ], [ - x + e, - z - e ], 1.62 ), apron( [ - x + e, - z - e ], [ x - e, - z - e ], 1.62 ), apron( [ x - e, z + 0.22 ], [ x + bays[ 0 ] - 0.12, z + 0.22 ], 0.9 ) ];
	return together( { ...house, roofs: house.roofs.map( ( r ) => ( { ...r, of: 'straw' } ) ) }, bones( { walls: stones, bars: netOf( { ...plan, fills: [ all( bays.length, 'open' ), ...plan.fills.slice( 1 ) ] } ) } ), boards( x + bays[ 0 ] + 0.1, - x + 0.1, z - porch + 0.05, z + 0.12, ground ), chimney( [ - x + 1.1, - z + 0.4 ], 1.5, 0.5 ) );

}
/** Two such houses at right angles in a yard behind a low wall. */
export const farmYard = (): Skeleton => together( strawHouse(), moved( strawHouse( { bays: [ 2.3, 2.3 ], deep: 2.3 } ), [ 7.6, 0, 3.6 ], - Math.PI / 2 ), yardWall( [ [ - 7, 8.6 ], [ 11, 8.6 ], [ 11, - 4.4 ], [ - 7, - 4.4 ] ], 1.45, { of: 'lane', thick: 0.42, gaps: [ { side: 0, from: 7, to: 10.4 } ] } ) );

/** The hall a king gives audience in: five bays by five, two storeys that are one room within, two terraces of granite with a rail round each. All its sizes go by the width of a bracket's `mouth`. */
export function throneHall( { mouth = 0.1, sets = [ 5, 5, 7, 5, 5 ], side = [ 3, 4, 5, 4, 3 ], inset = 2.6 }: { mouth?: number; sets?: readonly number[]; side?: readonly number[]; inset?: number } = {} ): Skeleton {

	const h = greatHall( mouth, 5 ), front = sets.map( ( k ) => k * h.apart ), deep = side.map( ( k ) => k * h.apart ), first = h.brackets!.reach, n = front.length, high = 4.9, narrower = ( line: readonly number[], by: number ) => line.map( ( b, i ) => i === 0 || i === line.length - 1 ? b - by : b ), half = sum( deep ) / 2 - inset, run = half / 3;
	const low: FramePlan = {
		...h, ...inBays( front, deep ), posts: { ...h.posts, high, lean: 0 }, brackets: { ...h.brackets!, between: setsIn( h, [ sets, side, sets, side ] ) }, steps: [ [ first, 0.45 * first ], [ inset, 0.62 * inset ] ], eave: { out: 3.1, flatter: { share: 1 / 3, slope: 0.3 } }, closing: { as: 'skirt', upto: inset }, sweep: { out: 0.6, up: 1.05, reach: inset },
		floor: { high: 0, out: 0, bare: true }, fills: [ all( n, 'leaves' ), all( deep.length, 'leaves' ), all( n, 'leaves' ), all( deep.length, 'leaves' ) ], wall: { thick: 0.3, out: 0.12, sill: 0.8 },
	};
	const top: FramePlan = {
		...low, ...inBays( narrower( front, inset ), narrower( deep, inset ) ), posts: { ...h.posts, high: 2.7, lean: 0 }, brackets: { ...h.brackets!, between: setsIn( h, [ sets.map( ( k, i ) => i % 4 ? k : k - 2 ), side.map( ( k, i ) => i % 4 ? k : k - 2 ), sets.map( ( k, i ) => i % 4 ? k : k - 2 ), side.map( ( k, i ) => i % 4 ? k : k - 2 ) ] ) },
		steps: [ [ first, 0.45 * first ], ...stepped( run, [ 0.5, 0.72, 1 ] ) ], closing: { as: 'both', upto: 0.9 * ( front[ 0 ] - inset ), over: 0.5 }, sweep: { out: 0.6, up: 1.1, reach: half }, wall: { ...low.wall, sill: 0.35 }, fills: low.fills.map( ( line ) => line.map( (): Fill => 'window' ) ),
	};
	const terrace = 1.36, x = sum( front ) / 2, z = sum( deep ) / 2, ring = ( by: number ): Corner[] => [ [ - x - by, z + by ], [ x + by, z + by ], [ x + by, - z - by ], [ - x - by, - z - by ] ], outs = [ 7.6, 3.7 ], wide = 5.4;
	const rail = ( by: number, y: number ): Rail[] => { const [ a, b, c, d ] = ring( by - 0.2 ), at = ( [ u, v ]: Corner ): Vec => [ u, y, v ]; return [ [ [ wide / 2 + 0.3, y, a[ 1 ] ] as Vec, at( b ), at( c ), at( d ), at( a ), [ - wide / 2 - 0.3, y, a[ 1 ] ] as Vec ] ].map( ( line ) => ( { as: 'rail', of: 'terrace', line, high: 0.95 } ) ); };
	return together( bones( { grounds: outs.map( ( by, k ) => ( { corners: ring( by ), foot: k * terrace, high: terrace } ) ), steps: outs.map( ( by, k ) => ( { at: [ 0, ( k + 1 ) * terrace, z + by ] as Vec, out: [ 0, 0, 1 ] as Vec, wide, high: terrace, count: 8, tread: 0.34 } ) ), rails: outs.flatMap( ( by, k ) => rail( by, ( k + 1 ) * terrace ) ) } ), stacked( [ low, top ], 2 * terrace ) );

}

/** A lane of a village: walls of stones in mud under small roofs of tile, breast-high to a man's height and over, that turn with the ground's owners; a gate with a roof of its own; a house behind. */
export function villageLane(): Skeleton {

	const gate = hanok( [ 2.6 ], [ 1.1 ], [ [ 'boards' ], [ 'open' ], [ 'open' ], [ 'open' ] ], { high: 2.5, post: 0.22, ground: 0.2, slopes: [ 0.5, 0.75 ], out: 0.95, up: 0.25, closing: { as: 'gables', over: 0.6 } } );
	const wall = ( line: readonly Corner[], high: number ): Skeleton => bones( { walls: line.slice( 1 ).map( ( to, k ) => freeWall( line[ k ], to, high, { of: 'lane', thick: 0.5 } ) ) } );
	return together( moved( frameOf( gate ), [ - 1.4, 0, - 0.5 ] ), wall( [ [ - 9, 0.6 ], [ - 6.4, - 0.1 ], [ - 2.95, - 0.5 ] ], 2.05 ), wall( [ [ 0.15, - 0.5 ], [ 4.4, - 0.3 ], [ 8.6, 1.2 ] ], 2.05 ), wall( [ [ - 2.4, 9 ], [ - 3, 5.6 ], [ - 9, 6.4 ] ], 1.75 ), moved( tiledHouse(), [ 1.6, 0, - 8.4 ] ) );

}
