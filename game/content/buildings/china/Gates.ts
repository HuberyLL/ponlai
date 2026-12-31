// What stands in the way into a place, or before it: walls round a yard, the gate in them, a gate whose front
// posts hang, a screen wall, a memorial arch.
//
// None is a kind of its own. A gate is a small house with its doors on the line of its ridge; an arch is one line
// of posts with ties, brackets and a roof as shallow as a wall over each of its bays; a screen is a wall on a
// moulded foot.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type FramePlan, type Rail, type Skeleton, type Wall, bones, frameOf, inBays, rectangle, terraced, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { greatHall, smallHouse, stepped } from './Frames.ts';
import { all } from './Houses.ts';

const level = ( long: number, high: number ): Wall[ 'head' ] => [ [ 0, high ], [ long, high ] ];
/** A wall that stands by itself from one place to another, its front on the hand of its way × up. */
export const freeWall = ( [ x, z ]: Corner, [ u, v ]: Corner, high: number, { thick = 0.38, foot = 0, of, head, holes }: { thick?: number; foot?: number; of?: string; head?: Wall[ 'head' ]; holes?: Wall[ 'holes' ] } = {} ): Wall => {

	const l = Math.hypot( u - x, v - z );
	return { as: 'free', of, from: [ x, foot, z ], to: [ u, foot, v ], thick, head: head ?? level( l, high ), out: [ - ( v - z ) / l, 0, ( u - x ) / l ], holes };

};
/** Walls along the sides of an outline, each open where a gate stands: `gaps` by side, from where to where along it. */
export function yardWall( corners: readonly Corner[], high: number, { gaps = [], ...more }: { gaps?: ReadonlyArray<{ side: number; from: number; to: number }>; thick?: number; of?: string } = {} ): Skeleton {

	return bones( { walls: corners.flatMap( ( [ x, z ], i ) => {

		const [ u, v ] = corners[ ( i + 1 ) % corners.length ], l = Math.hypot( u - x, v - z ), at = ( a: number ): Corner => [ x + ( u - x ) * a / l, z + ( v - z ) * a / l ];
		let from = 0;
		const parts: Wall[] = [];
		for ( const gap of [ ...gaps.filter( ( { side } ) => side === i ).sort( ( p, q ) => p.from - q.from ), { from: l, to: l } ] ) { if ( gap.from - from > 0.1 ) parts.push( freeWall( at( from ), at( gap.from ), high, more ) ); from = gap.to; }
		return parts;

	} ) } );

}

/** A round way through a garden's wall. `at`: how far along the wall. */
export const moonGate = ( at: number, wide = 2, foot = 0.06 ): NonNullable<Wall[ 'holes' ]>[ number ] => ( { at, wide, foot, head: foot + wide / 2, rise: wide / 2, ring: 0.12, arch: 'arc', round: true } );

/** The gate of a great house: one bay or more between two gables of brick, open to the street, the doors on the line of the ridge. `behind`: what fills the back. */
export function broadGate( bays: readonly number[], deep: number, { high = 0.95, doors = 0.5, ground = 0.6 }: { high?: number; doors?: number; ground?: number } = {} ): FramePlan {

	const n = bays.length, wide = bays.reduce( ( a, b ) => a + b, 0 ), h = smallHouse( bays[ Math.floor( n / 2 ) ], high ), inner = deep * ( 0.5 - doors );
	return {
		...h, ...inBays( bays, [ deep * doors, deep * ( 1 - doors ) ] ), steps: stepped( deep / 4, [ 0.5, 0.7 ] ), eave: { out: h.out, flatter: { share: 1 / 3, slope: 0.32 } }, closing: { as: 'gables', over: h.masonry.out + 0.05 },
		floor: { high: ground, out: h.apron, steps: { count: Math.round( ground / 0.14 ), tread: 0.32, bays: [ Math.floor( n / 2 ) ], also: true } }, fills: [ all( n, 'open' ), all( 2, 'wall' ), all( n, 'open' ), all( 2, 'wall' ) ],
		inside: [ { from: [ - wide / 2, inner ], to: [ wide / 2, inner ], bays, fills: bays.map( ( _, i ) => i === Math.floor( n / 2 ) ? 'boards' : 'wall' ) } ], wall: { ...h.masonry, gable: [ 0.8 * h.apron, 0.8 * h.apron ] },
	};

}

/** A gate whose front posts end in the air as carved buds: the way into the inner yard. */
export function hangingGate( bay: number, { deep = 2.2, out = 0.9, high = 0.95 }: { deep?: number; out?: number; high?: number } = {} ): FramePlan {

	const h = smallHouse( bay, high ), whole = deep + out, line = whole / 2 - out;
	return {
		...h, ...inBays( [ bay ], [ out, deep ] ), posts: { ...h.posts, lean: 0, hang: 0.62 }, steps: stepped( whole / 4, [ 0.5, 0.72 ] ), eave: { out: 0.8 * h.out, flatter: { share: 1 / 3, slope: 0.32 } }, closing: { as: 'gables', over: 0.7 },
		floor: { high: 0.42, out: 0.45, steps: { count: 3, tread: 0.32, bays: [ 0 ], also: true } }, fills: [ [ 'open' ], [ 'open', 'open' ], [ 'open' ], [ 'open', 'open' ] ],
		inside: [ { from: [ - bay / 2, line ], to: [ bay / 2, line ], bays: [ bay ], fills: [ 'boards' ] } ], wall: { thick: 0.3, out: 0.1 },
	};

}

/** How a crest is drawn: how steep its roof is at the ridge, and how far out and up its corners sweep, in rafters. */
export interface Crest { steep: number; out: number; up: number }
/** as the Qing board has it */
const PLAIN: Crest = { steep: 0.6, out: 3, up: 4 };
/** A roof on a line, with the brackets that carry it: what stands over a bay of a memorial arch. */
function crest( wide: number, x: number, y: number, mouth: number, tiers: 3 | 5 | 7, sets: number, { steep, out, up }: Crest ): Skeleton {

	const h = greatHall( mouth, tiers ), first = h.brackets!.reach, THIN = 0.04;
	const plan: FramePlan = {
		...h, corners: rectangle( wide, THIN ).map( ( [ a, b ] ): Corner => [ a + x, b ] ), bays: [ [ wide ], [ THIN ], [ wide ], [ THIN ] ], posts: { high: 0, radius: h.posts.radius }, brackets: { ...h.brackets!, between: [ [ sets ], [ 0 ], [ sets ], [ 0 ] ] },
		steps: [ [ first, steep * first ], [ THIN / 2, 0.02 ] ], eave: { out: first + 11 * mouth, flatter: { share: 1 / 3, slope: 0.4 } }, closing: { as: 'hips' }, sweep: { out: out * h.rafter, up: up * h.rafter, reach: THIN / 2 }, floor: { high: 0, out: 0 }, fills: [ [ 'open' ], [ 'open' ], [ 'open' ], [ 'open' ] ], wall: { thick: 0.1, out: 0.05 },
	}, s = frameOf( plan, y ), flat = ( v: Vec ): Vec => [ v[ 0 ], v[ 1 ], 0 ];
	return bones( {
		roofs: s.roofs, bars: s.bars.filter( ( { as } ) => as === 'purlin' || as === 'hip' ),
		brackets: s.brackets.filter( ( { at, out } ) => at[ 2 ] > 0 && out[ 0 ][ 2 ] > 0.5 || at[ 2 ] > 0 && out.length > 1 ).map( ( b ) => ( { ...b, on: 'post', at: flat( b.at ), out: [ [ 0, 0, 1 ] ] } ) ),
		walls: s.walls.filter( ( { as, out } ) => as === 'frieze' && out[ 2 ] > 0.5 ).map( ( w ) => ( { ...w, from: flat( w.from ), to: flat( w.to ) } ) ),
	} );

}
/** A memorial arch: a line of posts held in stone at their feet, over each bay two ties with a board between them and a roof; the bays fall away to either side of the middle one. `through`: the posts go on past the ties and there is no roof. */
export function memorial( bays: readonly number[], { high = 5.6, falls = 1.15, mouth = 0.05, tiers = 5, through = false, roof = PLAIN }: { high?: number; falls?: number; mouth?: number; tiers?: 3 | 5 | 7; through?: boolean; roof?: Crest } = {} ): Skeleton {

	const n = bays.length, wide = bays.reduce( ( a, b ) => a + b, 0 ), radius = high / 24, tops = bays.map( ( _, i ) => high - falls * Math.abs( i - ( n - 1 ) / 2 ) ), out = bones(), parts: Skeleton[] = [];
	let x = - wide / 2;
	for ( let i = 0; i <= n; i ++ ) {

		const own = Math.max( tops[ i - 1 ] ?? 0, tops[ i ] ?? 0 ), side = 5.4 * radius, q = side / 2;
		out.posts.push( { foot: [ x, 0, 0 ], head: [ x, own + ( through ? 1.5 : 0 ), 0 ], radius, corner: false, free: through } );
		// (stones hold it on both sides)
		Object.entries( terraced( [ [ x - q, q ], [ x + q, q ], [ x + q, - q ], [ x - q, - q ] ], [ { high: 0.2 * high, out: 0 } ], { moulded: true } ) ).forEach( ( [ k, v ] ) => ( out[ k as 'grounds' ] ).push( ...v as Skeleton[ 'grounds' ] ) );
		if ( i === n ) break;
		const w = bays[ i ], top = tops[ i ], tie = 1.7 * radius, board = 0.62, ends = ( y: number ) => ( { from: [ x, y, 0 ] as Vec, to: [ x + w, y, 0 ] as Vec } );
		out.bars.push( { as: 'tie', ...ends( top - tie / 2 ), high: tie, wide: 1.4 * radius }, { as: 'tie', ...ends( top - 1.5 * tie - board ), high: tie, wide: 1.3 * radius } );
		out.walls.push( { as: 'frieze', of: 'board', ...ends( top - tie - board ), thick: 0.06, out: [ 0, 0, 1 ], head: level( w, board ) } );
		out.bays.push( { fill: 'open', of: 'way', from: [ x, 0, 0 ], to: [ x + w, 0, 0 ], high: top - 2 * tie - board, out: [ 0, 0, 1 ], post: radius, sill: 0 } );
		if ( ! through ) parts.push( crest( w + ( n > 1 ? 0 : 0.3 ), x + w / 2, top, mouth, tiers, Math.max( 2, Math.round( w / ( 11 * mouth ) ) - 1 ), roof ) );
		x += w;

	}
	return together( out, ...parts );

}

/** A wall to turn one's eyes aside, before a gate or behind it: a moulded foot, a body, a roof of its own; `wings`: it bends forward at both ends. */
export function screenWall( wide: number, high: number, { thick = 0.5, foot = 0.55, wings = 0 }: { thick?: number; foot?: number; wings?: number } = {} ): Skeleton {

	const k = Math.SQRT1_2 * wings, line: Corner[] = [ ...wings ? [ [ - wide / 2 - k, k ] as Corner ] : [], [ - wide / 2, 0 ], [ wide / 2, 0 ], ...wings ? [ [ wide / 2 + k, k ] as Corner ] : [] ], h = thick / 2 + 0.1, t = h * Math.tan( Math.PI / 8 );
	const round: Corner[] = wings ? [ [ - wide / 2 - k + h * Math.SQRT1_2, k + h * Math.SQRT1_2 ], [ - wide / 2 + t, h ], [ wide / 2 - t, h ], [ wide / 2 + k - h * Math.SQRT1_2, k + h * Math.SQRT1_2 ], [ wide / 2 + k + h * Math.SQRT1_2, k - h * Math.SQRT1_2 ], [ wide / 2 + t, - h ], [ - wide / 2 - t, - h ], [ - wide / 2 - k - h * Math.SQRT1_2, k - h * Math.SQRT1_2 ] ] : rectangle( wide + 0.2, thick + 0.2 );
	// (a field on both its faces, a hand's breadth over the foot and under the eave)
	const edge = 0.32, field = freeWall( [ - wide / 2 + edge, 0 ], [ wide / 2 - edge, 0 ], high - foot - 0.42, { thick: thick + 0.05, foot: foot + 0.12, of: 'field' } );
	return together( bones( { walls: [ ...line.slice( 1 ).map( ( to, i ) => freeWall( line[ i ], to, high - foot, { thick, foot, of: 'screen' } ) ), { ...field, as: 'wall' } ] } ), bones( terraced( round, [ { high: foot, out: 0 } ], { moulded: true } ) ) );

}

/** A rail round a ring or along a line at one height. */
export const railAt = ( line: readonly Corner[], y: number, high: number, { as = 'rail', of, closed = false }: { as?: Rail[ 'as' ]; of?: string; closed?: boolean } = {} ): Rail => ( { as, of, high, line: ( closed ? [ ...line, line[ 0 ] ] : line ).map( ( [ x, z ] ): Vec => [ x, y, z ] ) } );
