// Houses as skeletons: what a few numbers of each kind come to by the carpenters' rules ( Frames.ts ).
import { type Fill, type FramePlan, type Skeleton, closedAt, frameOf, inBays, ringOf, together } from '../../../render/building.ts';
import { greatHall, smallHouse, stepped, sweptQing } from './Frames.ts';

const all = ( n: number, fill: Fill ): Fill[] => Array.from( { length: n }, () => fill );
const none = ( n: number ) => Array.from( { length: n }, () => 0 );

/** A pavilion over a ring of `n` posts, its roof going up to a point: a seat with a rail on every side but the front. */
export function pavilion( n: number, side: number, { high = 0.8, slopes = [ 0.5, 0.75 ] }: { high?: number; slopes?: readonly number[] } = {} ): FramePlan {

	const h = smallHouse( n === 4 ? side : 1.35 * side, high ), deep = side / 2 / Math.tan( Math.PI / n ), step = deep / slopes.length;
	return {
		...h, corners: ringOf( n, side ), bays: Array.from( { length: n }, () => [ side ] ), steps: stepped( step, slopes ), eave: { out: h.out, flatter: { share: 1 / 3, slope: 0.32 } },
		closing: { as: 'hips' }, sweep: sweptQing( h, step ), floor: { high: 2 * h.post, out: h.apron, steps: { count: 3, tread: 0.3, bays: [ 0 ] } },
		fills: Array.from( { length: n }, ( _, i ): Fill[] => [ i ? 'seat' : 'open' ] ), wall: { thick: 0.3, out: 0.1 },
	};

}

/** The same house looking another way, turned about its middle, radians. */
export const turned = ( plan: FramePlan, angle: number ): FramePlan => ( { ...plan, corners: plan.corners.map( ( [ x, z ] ) => [ x * Math.cos( angle ) + z * Math.sin( angle ), z * Math.cos( angle ) - x * Math.sin( angle ) ] as const ) } );

/** A house of a northern courtyard: its gables and its back of brick, the front all doors and windows. `steps`: the purlins of one slope. */
export function courtHouse( bays: readonly number[], { high = 0.7, slopes = [ 0.5, 0.7 ], step = 4.5 }: { high?: number; slopes?: readonly number[]; step?: number } = {} ): FramePlan {

	const n = bays.length, mid = ( n - 1 ) / 2, h = smallHouse( bays[ Math.floor( mid ) ], high ), deep = 2 * step * h.post * slopes.length, half = h.masonry;
	return {
		...h, ...inBays( bays, [ deep ] ), steps: stepped( step * h.post, slopes ), eave: { out: h.out, flatter: { share: 1 / 3, slope: 0.32 } }, closing: { as: 'gables', over: half.out + 0.05 },
		floor: { high: h.ground, out: h.apron, steps: { count: Math.round( h.ground / 0.125 ), tread: 0.32, bays: [ Math.floor( mid ) ] } },
		fills: [ bays.map( ( _, i ): Fill => i === Math.floor( mid ) ? 'leaves' : 'window' ), [ 'wall' ], all( n, 'wall' ), [ 'wall' ] ],
		wall: { ...half, sill: 0.3 * h.posts.high, gable: [ 0.8 * h.apron, 0.8 * h.apron ] },
	};

}

/** The Great Hall of Nanchan Temple, of the year 782, by its survey: 16.5 mm to the part. What the survey leaves out ( the ground, the leaning of the posts, how far in the gables stand ) goes by the Yingzao Fashi. */
const PART = 0.0165, parts = ( ...p: number[] ) => p.map( ( k ) => k * PART );
export const NANCHAN: FramePlan = {
	...inBays( parts( 200, 300, 200 ), parts( 200, 200, 200 ) ),
	posts: { high: 3.9, radius: 0.192, lift: 0.033, lean: 0.01 }, tie: { high: 0.33, wide: 0.17 },
	brackets: { high: 95 * PART, reach: 47 * PART, purlin: 12 * PART, between: [ none( 3 ), none( 3 ), none( 3 ), none( 3 ) ] }, seat: 0,
	// (a purlin over the wall between the first two of the survey: the line from the outermost to the second is straight)
	steps: [ [ 47 * PART, 15.2 * PART ], [ 150 * PART, 48.6 * PART ], [ 150 * PART, 66.2 * PART ] ], purlin: 0.33, beam: { high: 0.44, wide: 0.3 },
	eave: { out: 2.34, single: true }, closing: { as: 'both', upto: 2.27, over: 0.12 }, sweep: { out: 0.12, up: 0.22, reach: 150 * PART }, cover: 0.26,
	floor: { high: 1.1, out: 1.75, steps: { count: 7, tread: 0.32, bays: [ 1 ] } },
	fills: [ [ 'window', 'boards', 'window' ], all( 3, 'wall' ), all( 3, 'wall' ), all( 3, 'wall' ) ], wall: { thick: 0.9, out: 0.45, sill: 1.35, clear: true },
};

/** A palace's hall: five bays under a roof of four slopes, or whatever `closing` says. The bays are so many sets of brackets wide. */
export function palaceHall( sets: readonly number[], side: readonly number[], closing: FramePlan[ 'closing' ], { mouth = 0.08, tiers = 5 }: { mouth?: number; tiers?: 3 | 5 | 7 } = {} ): FramePlan {

	const h = greatHall( mouth, tiers ), front = sets.map( ( k ) => k * h.apart ), deep = side.map( ( k ) => k * h.apart ), half = deep.reduce( ( a, b ) => a + b, 0 ) / 2, count = Math.max( 2, Math.round( half / ( 20 * mouth ) ) ), slopes = [ 0.5, 0.65, 0.75, 0.9, 1 ].slice( 0, count ), n = front.length, step = half / slopes.length, first = h.brackets!.reach;
	const between = [ sets, side, sets, side ].map( ( line ) => line.map( ( k ) => k - 1 ) );
	return {
		...h, ...inBays( front, deep ), brackets: { ...h.brackets!, between }, steps: [ [ first, 0.5 * first ], ...stepped( step, slopes ) ], eave: { out: h.out, flatter: { share: 1 / 3, slope: 0.32 } },
		closing, sweep: sweptQing( h, step ), floor: { high: h.ground, out: h.apron, steps: { count: Math.round( h.ground / 0.14 ), tread: 0.32, bays: front.map( ( _, i ) => i ).slice( 1, - 1 ) } },
		fills: [ front.map( ( _, i ): Fill => i === 0 || i === n - 1 ? 'window' : 'leaves' ), all( deep.length, 'wall' ), all( n, 'wall' ), all( deep.length, 'wall' ) ], wall: { thick: 0.7, out: 0.38, sill: 1 },
	};

}

/** A tower: storeys over one another, each a little narrower and lower, each under a skirt of a roof, the last under a point. */
export function tower( n: number, side: number, storeys: number, { narrower = 0.93, lower = 0.96, high = 3.4 }: { narrower?: number; lower?: number; high?: number } = {} ): Skeleton {

	const all: Skeleton[] = [], round = Math.tan( Math.PI / n );
	let foot = 0, tall = high, wide = side;
	for ( let k = 0; k < storeys; k ++ ) {

		const mouth = tall / 62, h = greatHall( mouth, 3 ), next = wide * narrower, last = k === storeys - 1, deep = wide / 2 / round, inset = ( wide - next ) / 2 / round, step = last ? deep / 3 : inset + 0.2, first = h.brackets!.reach;
		const plan: FramePlan = {
			...h, corners: ringOf( n, wide ), bays: Array.from( { length: n }, () => [ wide ] ), posts: { high: tall, radius: h.posts.radius * 0.8, lean: 0 }, brackets: { ...h.brackets!, between: Array.from( { length: n }, () => [ 1 ] ) },
			steps: [ [ first, 0.5 * first ], ...stepped( step, last ? [ 0.6, 0.8, 1.1 ] : [ 0.55 ] ) ], eave: { out: 0.36 * tall, flatter: { share: 1 / 3, slope: 0.32 } }, closing: last ? { as: 'hips' } : { as: 'skirt', upto: inset }, sweep: { out: 0.08, up: 0.3, reach: last ? step : inset + 0.15 }, cover: 0.2,
			floor: k ? { high: 0.25, out: 0.55 } : { high: 1.2, out: 1.8, steps: { count: 8, tread: 0.3, bays: [ 0 ] } },
			fills: Array.from( { length: n }, ( _, i ): Fill[] => [ i % 2 ? 'window' : 'leaves' ] ), wall: { thick: 0.4, out: 0.2, sill: 0.9 },
		};
		all.push( frameOf( plan, foot ) );
		if ( ! last ) foot += closedAt( plan, plan.closing.as === 'skirt' ? plan.closing.upto : 0 ) + plan.cover;
		tall *= lower;
		wide = next;

	}
	return together( ...all );

}

/** A covered walk: posts on both sides and nothing between them. */
export function gallery( bays: number, { bay = 3, deep = 2.6 }: { bay?: number; deep?: number } = {} ): FramePlan {

	const h = smallHouse( bay, 0.85 ), front = Array.from( { length: bays }, () => bay );
	return {
		...h, ...inBays( front, [ deep ] ), steps: stepped( deep / 4, [ 0.5, 0.7 ] ), eave: { out: h.out, flatter: { share: 1 / 3, slope: 0.32 } }, closing: { as: 'gables', over: 0.5 },
		floor: { high: 0.3, out: h.apron, steps: { count: 2, tread: 0.32, bays: [ Math.floor( bays / 2 ) ] } }, fills: [ front.map( ( _, i ): Fill => i === Math.floor( bays / 2 ) ? 'open' : 'seat' ), [ 'open' ], all( bays, 'seat' ), [ 'open' ] ], wall: { thick: 0.3, out: 0.1 },
	};

}
