// Houses as skeletons: what a few numbers of each kind come to by the carpenters' rules ( Frames.ts ).
import { type Fill, type FramePlan, type Skeleton, bones, coffered, frameOf, heightOf, inBays, moved as movedBy, onSide, ringOf, riseOf, skeletonsTogether as together, widened } from '../../../../packages/render/building.ts';
import { type Swept, type Hall as Sizes, LAID, bent, greatHall, oldHall, smallHouse, stepped, sweptBy } from './Frames.ts';

export const all = ( n: number, fill: Fill ): Fill[] => Array.from( { length: n }, () => fill );
const none = ( n: number ) => Array.from( { length: n }, () => 0 );

/** A pavilion over a ring of `n` posts, its roof going up to a point: a seat with a rail on every side but the front. */
export function pavilion( n: number, side: number, { high = 0.8, slopes = [ 0.5, 0.75 ], swept }: { high?: number; slopes?: readonly number[]; swept?: Swept } = {} ): FramePlan {

	const h = smallHouse( n === 4 ? side : 1.35 * side, high ), deep = side / 2 / Math.tan( Math.PI / n ), step = deep / slopes.length;
	return {
		...h, corners: ringOf( n, side ), bays: Array.from( { length: n }, () => [ side ] ), steps: stepped( step, slopes ), eave: { out: h.out, flatter: { share: 1 / 3, slope: 0.32 } },
		closing: { as: 'hips' }, sweep: sweptBy( h, step, swept ), floor: { high: 2 * h.post, out: h.apron, steps: { count: 3, tread: 0.3, bays: [ 0 ] } },
		fills: Array.from( { length: n }, ( _, i ): Fill[] => [ i ? 'seat' : 'open' ] ), wall: { thick: 0.3, out: 0.1 },
	};

}

/** The same house looking another way, turned about its middle, radians. */
export const turned = ( plan: FramePlan, angle: number ): FramePlan => ( { ...plan, corners: plan.corners.map( ( [ x, z ] ) => [ x * Math.cos( angle ) + z * Math.sin( angle ), z * Math.cos( angle ) - x * Math.sin( angle ) ] as const ) } );

/** A house of a northern courtyard: its gables and its back of brick, the front all doors and windows. `slopes`: how steep it is from purlin to purlin, `step`: how far these are apart, thicknesses of a post; `through`: a post under each of them. */
export function courtHouse( bays: readonly number[], { high = 0.7, slopes = [ 0.5, 0.7 ], step = 4.5, through = false }: { high?: number; slopes?: readonly number[]; step?: number; through?: boolean } = {} ): FramePlan {

	const n = bays.length, mid = ( n - 1 ) / 2, h = smallHouse( bays[ Math.floor( mid ) ], high ), deep = 2 * step * h.post * slopes.length, half = h.masonry;
	return {
		...h, ...inBays( bays, [ deep ] ), through, steps: stepped( step * h.post, slopes ), eave: { out: h.out, flatter: { share: 1 / 3, slope: 0.32 } }, closing: { as: 'gables', over: half.out + 0.05 },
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
	brackets: { high: 95 * PART, reach: 47 * PART, steps: 2, purlin: 12 * PART, between: [ none( 3 ), none( 3 ), none( 3 ), none( 3 ) ] }, seat: 0,
	// (a purlin over the wall between the first two of the survey: the line from the outermost to the second is straight)
	steps: [ [ 47 * PART, 15.2 * PART ], [ 150 * PART, 48.6 * PART ], [ 150 * PART, 66.2 * PART ] ], purlin: 0.33, beam: { high: 0.44, wide: 0.3 },
	eave: { out: 2.34, single: true }, closing: { as: 'both', upto: 2.27, over: 0.12 }, sweep: { out: 0.12, up: 0.22, reach: 150 * PART }, rafter: 0.13, cover: LAID,
	floor: { high: 1.1, out: 1.75, steps: { count: 7, tread: 0.32, bays: [ 1 ] } },
	fills: [ [ 'window', 'boards', 'window' ], all( 3, 'wall' ), all( 3, 'wall' ), all( 3, 'wall' ) ], wall: { thick: 0.9, out: 0.45, sill: 1.35, clear: true },
};

/** What a hall's sizes hang on. In the Qing: the width of a bracket's `mouth`, and how many `tiers` of them there are. Before that: a `part` of a bracket's arm, and how many `steps` they go out. */
export interface Hall { mouth?: number; tiers?: 3 | 5 | 7; part?: number; steps?: 1 | 2 | 3 | 4; /** how high the roof is, a share of how deep it is from eave to eave: a fifth in the Tang, a quarter to a third in the Song; without it the slopes of the Qing, or a quarter */ rise?: number; /** how its corners sweep, if not by the rule of its age */ swept?: Swept }
export function sizesOf( { mouth = 0.08, tiers = 5, part, steps = 2, swept }: Hall ): Sizes {

	const h = part ? oldHall( part, steps ) : greatHall( mouth, tiers );
	return swept ? { ...h, swept: sweptBy( h, 0, swept ) } : h;

}
/** How many sets stand between the posts of each line, its bays so many sets wide. */
export const setsIn = ( { most }: Sizes, lines: ReadonlyArray<readonly number[]> ): number[][] => lines.map( ( line ) => line.map( ( k ) => Math.min( most, Math.max( 0, Math.round( k ) - 1 ) ) ) );
/** A palace's hall: five bays under a roof of four slopes, or whatever `closing` says. The bays are so many sets of brackets wide. */
export function palaceHall( sets: readonly number[], side: readonly number[], closing: FramePlan[ 'closing' ], of: Hall = {} ): FramePlan {

	const h = sizesOf( of ), rise = of.rise ?? ( of.part ? 0.25 : undefined ), front = sets.map( ( k ) => k * h.apart ), deep = side.map( ( k ) => k * h.apart ), half = deep.reduce( ( a, b ) => a + b, 0 ) / 2, count = Math.max( 2, Math.round( half / h.run ) ), slopes = [ 0.5, 0.65, 0.75, 0.9, 1 ].slice( 0, count ), n = front.length, step = half / slopes.length, first = h.brackets!.reach;
	return {
		...h, ...inBays( front, deep ), posts: { ...h.posts, lift: of.part && 2 * of.part * ( n - 1 ) }, brackets: { ...h.brackets!, between: setsIn( h, [ sets, side, sets, side ] ) }, steps: rise ? bent( [ first, ...slopes.map( () => step ) ], rise ) : [ [ first, 0.5 * first ], ...stepped( step, slopes ) ], eave: { out: h.out, flatter: { share: 1 / 3, slope: 0.32 } },
		closing, sweep: { ...h.swept, reach: step }, floor: { high: h.ground, out: h.apron, steps: { count: Math.round( h.ground / 0.14 ), tread: 0.32, bays: front.map( ( _, i ) => i ).slice( 1, - 1 ) } },
		fills: [ front.map( ( _, i ): Fill => i === 0 || i === n - 1 ? 'window' : 'leaves' ), all( deep.length, 'wall' ), all( n, 'wall' ), all( deep.length, 'wall' ) ], wall: { thick: 0.7, out: 0.38, sill: 1 },
	};

}

/** A hall whose roof stops halfway up on a level ridge all round, and is flat within that. `upto`: how far in from the posts. */
export function flatTopped( plan: FramePlan, upto: number, from = 0 ): Skeleton {

	const { steps } = plan, first = steps[ 0 ], house = frameOf( { ...plan, steps: [ first, [ upto, 0.6 * upto ] ], closing: { as: 'skirt', upto }, crest: undefined }, from ), [ side ] = house.roofs[ 0 ].sides, top = onSide( side, 0, side.top )[ 1 ];
	return together( house, bones( { floors: [ { as: 'roof', of: 'flat', corners: widened( plan.corners, - upto - 0.02 ), holes: [], top: top + 0.05, thick: 0.24, way: [ 0, 0, 1 ] } ] } ) );

}

/** A house without a ground of its own, its floor so high: for one that stands on a terrace, on a gate or on a city's wall. */
export function lifted( house: Skeleton, high = 0 ): Skeleton {

	const top = Math.max( 0, ...house.grounds.map( ( g ) => g.foot + g.high ) );
	return movedBy( { ...house, grounds: [], steps: [] }, [ 0, high - top, 0 ] );

}

/** A covered walk: posts on both sides and nothing between them. */
export function gallery( bays: number, { bay = 3, deep = 2.6 }: { bay?: number; deep?: number } = {} ): FramePlan {

	const h = smallHouse( bay, 0.85 ), front = Array.from( { length: bays }, () => bay );
	return {
		...h, ...inBays( front, [ deep ] ), steps: stepped( deep / 4, [ 0.5, 0.7 ] ), eave: { out: h.out, flatter: { share: 1 / 3, slope: 0.32 } }, closing: { as: 'gables', over: 0.5 },
		floor: { high: 0.3, out: h.apron, steps: { count: 2, tread: 0.32, bays: [ Math.floor( bays / 2 ) ] } }, fills: [ front.map( ( _, i ): Fill => i === Math.floor( bays / 2 ) ? 'open' : 'seat' ), [ 'open' ], all( bays, 'seat' ), [ 'open' ] ], wall: { thick: 0.3, out: 0.1 },
	};

}

/** A hall with a ceiling under its lowest beams, and a well in it if `well` says over which bay. */
export function ceiledHall( plan: FramePlan, more: Parameters<typeof coffered>[ 3 ] = {}, from = 0 ): Skeleton {

	const { corners, bays, floor, posts, brackets, seat, purlin, beam } = plan, low = heightOf( riseOf( plan ) )( 0 ) - purlin - beam.high;
	return together( frameOf( plan, from ), coffered( corners, [ bays[ 0 ], bays[ 1 ] ], from + floor.high + posts.high + ( brackets?.high ?? seat ) + low - 0.2, more ) );

}
