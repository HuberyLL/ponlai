// How a Japanese carpenter finds the sizes of a frame.
//
// Everything is counted in bays, the ken, whose breadth is that of the land and the time. The posts are square and
// thin, a sixteenth of the bay or less. What makes a house Japanese before anything else is its lintel: every
// opening of every house is as high as a person needs, whatever the height of the room, and between it and the beam
// the wall is closed again. A roof is so many tenths high, one line from the eave to the ridge in a house, a hollow
// one over a temple; the eave hangs far out over the wall and is not swept but at the corners of temples.
//
// Halls with brackets go by the rules of the Tang and the Song they came with ( oldHall in ../china/Frames.ts ).
import { type Fill, type FramePlan, type Skeleton, heightOf, inBays, riseOf, stacked, widened } from '../../../../packages/render/building.ts';

/** How wide a bay is, metres: 6.5 feet in the old capital and its castles, 6.3 in the middle of the country, 6 in the east and in the villages. */
export const KEN = { capital: 1.97, middle: 1.91, country: 1.82 };
/** How high an opening is under its lintel: 5.8 feet. */
export const DOOR = 1.76;

const sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 );
export const bays = ( n: number, wide: number ): number[] => Array.from( { length: n }, () => wide );
export const filled = ( n: number, fill: Fill ): Fill[] => Array.from( { length: n }, () => fill );

/** The purlins of a roof so many tenths high, from the outermost in, about a metre apart. `hollow`: how much steeper it is at the ridge than on the whole and how much flatter at the eave, a share; less than 0: it is round. */
export function pitched( half: number, tenths: number, hollow = 0, apart = 1 ): Array<readonly [ number, number ]> {

	const n = Math.max( 2, Math.round( half / apart ) ), step = half / n;
	return Array.from( { length: n }, ( _, i ) => [ step, step * tenths / 10 * ( 1 + hollow * ( 2 * ( i + 0.5 ) / n - 1 ) ) ] as const );

}

export interface Home {
	/** half a post's breadth is said by the frame; here all of it. How high the posts are over the floor, how high that is over the ground */
	post?: number; high?: number; floor?: number;
	/** the roof: so many tenths high, how hollow, how far its eave hangs out, how thick what lies on the rafters is */
	pitch?: number; hollow?: number; eave?: number; laid?: number;
	closing?: FramePlan[ 'closing' ];
	fills?: FramePlan[ 'fills' ];
	/** how thick the walls are; they stand between the posts unless `out` says that they cover them */
	wall?: number; out?: number;
	/** no second beam at the height of a door: the walls go up in one, as in a storehouse, in an attic and in a castle */
	plain?: boolean;
}
/** The frame of a house: so many bays along the front and along the side, each so wide. */
export function home( front: readonly number[], side: readonly number[], { post = 0.12, high = 2.75, floor = 0.5, pitch = 4.5, hollow = 0, eave = 0.95, laid = 0.1, closing = { as: 'gables', over: 0.35 }, fills, wall = 0.07, out = wall / 2, plain = false }: Home = {} ): FramePlan {

	const tie = { high: 0.12, wide: 0.85 * post }, half = closing.as === 'skirt' ? Math.max( 0.3, closing.upto ) : Math.min( sum( side ), closing.as === 'gables' ? Infinity : sum( front ) ) / 2;
	return {
		...inBays( front, side ), posts: { high, radius: post / 2 }, tie, band: plain || high < DOOR + 0.4 ? undefined : DOOR + tie.high, seat: 0.2, purlin: 0.12, beam: { high: 0.2, wide: 0.12 }, rafter: 0.055, cover: laid,
		steps: closing.as === 'floor' ? [] : closing.as === 'lean' ? pitched( sum( side ), pitch, hollow ) : pitched( half, pitch, hollow ), eave: { out: eave, single: true }, closing, floor: { high: floor, out: 0.3 },
		fills: fills ?? [ filled( front.length, 'leaves' ), filled( side.length, 'wall' ), filled( front.length, 'wall' ), filled( side.length, 'wall' ) ], wall: { thick: wall, out, sill: 0.75 },
	};

}

/** The posts of a skeleton as square timbers, each as broad as it was thick. */
export const squared = ( house: Skeleton ): Skeleton => ( { ...house, posts: house.posts.map( ( p ) => p.wide ? p : { ...p, wide: [ p.radius, p.radius ] as const } ) } );
/** A house on its posts: no raised ground under it, each post on a stone of its own, the floor of boards that high over the ground. */
export function onPosts( house: Skeleton, foot = 0 ): Skeleton {

	const boards = house.grounds.map( ( g ) => ( { as: 'floor' as const, corners: widened( g.corners, - 0.3 ), holes: [], top: g.foot + g.high, thick: 0.1, way: [ 1, 0, 0 ] as [ number, number, number ] } ) ), low = Math.min( ...house.grounds.map( ( g ) => g.foot + g.high ) );
	return { ...house, grounds: [], floors: [ ...house.floors, ...boards ], posts: house.posts.map( ( p ) => p.foot[ 1 ] <= low + 0.02 ? { ...p, foot: [ p.foot[ 0 ], foot, p.foot[ 2 ] ] } : p ) };

}

/** Frames one on the other, and where each stands: how high its floor lies, and how high the line is that its roof is measured from. */
export function piled( plans: readonly FramePlan[], from = 0 ): { house: Skeleton; floors: number[]; eaves: number[] } {

	const floors: number[] = [], eaves: number[] = [];
	let foot = from;
	for ( const plan of plans ) {

		const { closing, floor, posts, seat, brackets, rafter, cover } = plan, line = foot + floor.high + posts.high + ( brackets?.high ?? seat );
		floors.push( foot + floor.high );
		eaves.push( line );
		foot = line + ( closing.as === 'floor' ? closing.thick : closing.as === 'skirt' ? heightOf( riseOf( plan ) )( closing.upto ) + rafter + cover : 0 );

	}
	return { house: stacked( plans, from, 0.1 ), floors, eaves };

}
/** How high a frame's roof lies over the line it is measured from, so far in; less than 0: out under the eave. */
export const roofAt = ( plan: FramePlan, d: number ): number => heightOf( riseOf( plan ) )( d );
