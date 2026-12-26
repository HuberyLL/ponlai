// How a Chinese carpenter finds every size of a frame from one or two: a small Qing house from the breadth of
// its middle bay, a hall with brackets from the width of a bracket's mouth, a hall of the Tang or the Song from a
// fifteenth of the height of a bracket's arm.
//
// The rules are those of the Qing Board of Works and of the Yingzao Fashi; what each hangs on stands beside it.
import type { FramePlan } from '../../../render/building.ts';

type Sizes = Pick<FramePlan, 'posts' | 'tie' | 'seat' | 'purlin' | 'beam' | 'rafter' | 'cover' | 'brackets'>;
/** What lies on the rafters of a roof of tiles: boards, lime and clay, and the hollow tiles in it, metres. */
export const LAID = 0.13;
/** The steps between purlins, all as wide, each as steep as said. */
export const stepped = ( wide: number, slopes: readonly number[] ): Array<readonly [ number, number ]> => slopes.map( ( k ) => [ wide, wide * k ] as const );

/** The curve of a roof as the Song drew it: as high as `rise` of its depth from eave to eave; from the ridge down each purlin lies under the straight line from the last one to the eave, the first by a tenth of the height and each further one by half of that again. `runs`: how far it is from purlin to purlin, from the eave in. */
export function bent( runs: readonly number[], rise: number ): Array<readonly [ number, number ]> {

	const total = runs.reduce( ( a, b ) => a + b, 0 ), out: Array<readonly [ number, number ]> = [];
	let far = total, y = 2 * total * rise, drop = y / 10;
	for ( let i = runs.length - 1; i >= 0; i -- ) { const near = far - runs[ i ], next = i ? y * near / far - drop : 0; out.unshift( [ runs[ i ], y - next ] ); [ far, y, drop ] = [ near, next, drop / 2 ]; }
	return out;

}

export interface SmallHouse extends Sizes { /** a post's thickness, which the rest goes by; how far the eave hangs out, how high the ground is and how far it goes out; a brick wall round the posts */ post: number; out: number; ground: number; apron: number; masonry: { thick: number; out: number } }
/** A Qing house without brackets: a post is `high` of the middle bay's breadth high and an eleventh of that thick. */
export function smallHouse( face: number, high: number ): SmallHouse {

	const tall = high * face, D = tall / 11, out = 0.3 * tall;
	return {
		post: D, rafter: D / 3, out, ground: 0.2 * tall, apron: 0.8 * out, masonry: { thick: 2.2 * D, out: 1.25 * D },
		posts: { high: tall, radius: D / 2, lean: 0.01 }, tie: { high: D, wide: 0.8 * D },
		// (the tie lies under the post's head, a board and the purlin over it)
		seat: 1.65 * D, purlin: D, beam: { high: 1.4 * D, wide: 1.1 * D },
		cover: LAID,
	};

}

export interface Hall extends SmallHouse { /** the width of a bracket's mouth, and how far apart two sets stand */ mouth: number; apart: number }
/** A Qing hall with brackets, all of it so many mouths: `tiers` 3, 5 or 7 as the brackets go out one, two or three steps. */
export function greatHall( mouth: number, tiers: 3 | 5 | 7 ): Hall {

	const m = mouth, reach = { 3: 3, 5: 6, 7: 9 }[ tiers ] * m, high = { 3: 60.8, 5: 58.8, 7: 56.8 }[ tiers ] * m, D = 6 * m;
	return {
		mouth, apart: 11 * m, post: D, rafter: 1.5 * m, out: 21 * m + reach, ground: 0.25 * high, apron: 0.75 * ( 21 * m + reach ), masonry: { thick: 2 * D, out: D },
		posts: { high, radius: D / 2, lean: 0.007 }, tie: { high: 6.6 * m, wide: 5.4 * m }, brackets: { high: 70 * m - high + 3 * m, reach, steps: ( tiers - 1 ) / 2, purlin: 3 * m, between: [] },
		seat: 0, purlin: 4.5 * m, beam: { high: 8 * m, wide: 6 * m }, cover: LAID,
	};

}

/** How a corner sweeps in the Qing: three rafters out, four up, from the first purlin inside the posts. */
export const sweptQing = ( { rafter }: SmallHouse, reach: number ) => ( { out: 3 * rafter, up: 4 * rafter, reach } );
