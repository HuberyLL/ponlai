// What stands in a shrine or a temple: the gate of two posts, the sanctuary on its posts under a roof of straw with
// forked ends, the hall with wings, the bell's tower with its flaring skirt.
//
// Halls and towers with brackets are those of ../china ( twoEaves, tower ) with a part of their own; what is here
// has no brackets, or is put together in a way only Japan has.
import { type Bar, type Corner, type FramePlan, type Roof, type Skeleton, type Vec, bones, frameOf, inBays, married, moved, rectangle, roofOver, stacked, together, widened } from '../../../render/building.ts';
import { railAt } from '../china/Gates.ts';
import { palaceHall, sizesOf } from '../china/Houses.ts';
import { tower, twoEaves } from '../china/Storeys.ts';
import { gabledOn } from './Castles.ts';
import { bays, filled, pitched } from './Frames.ts';
import { gable } from './Gables.ts';

const sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 );

export interface Torii {
	/** how thick a post is at its foot, a share of the span; how far its foot stands out of its head, a share of its height; what the beams go by, a share of the span: as thick as the posts are where these are no thicker than they need be */
	post?: number; lean?: number; beams?: number;
	/** how far the tie lies under the top, a share of the height; how far it goes past the posts, and the lintel past them, shares of the span */
	tie?: number; past?: number; far?: number;
	/** how much higher the ends of the lintel are than its middle, a share of its length: 0 is the straight one of the oldest kind */
	lift?: number;
	/** the lintel is one log, or a beam on a beam */
	log?: boolean;
	/** each post is held by two smaller ones, before and behind it, so high, a share of its height */
	held?: number;
	/** a roof of bark lies on it */
	covered?: boolean;
}
/** The gate of a shrine: two posts, a lintel, a tie under it. `span`: from post to post, their axes; `high`: to the top of the lintel's middle. */
export function torii( span: number, high: number, { post = 0.12, beams = Math.min( post, 0.12 ), lean = 0.025, tie = 0.24, past = 0.16, far = 0.36, lift = 0.035, log = false, held = 0, covered = false }: Torii = {} ): Skeleton {

	const D = post * span, B = beams * span, out = bones(), beam = log ? 0.95 * B : 0.72 * B, cap = log ? 0 : 0.55 * B, roof = covered ? 0.6 * B : 0, head = high - roof - cap - beam, long = span * ( 1 + 2 * far ), rise = lift * long;
	for ( const e of [ - 1, 1 ] ) {

		const at = ( y: number ): number => e * ( span / 2 + lean * high * ( 1 - y / head ) );
		// (the lintel is higher there than in its middle)
		out.posts.push( { of: 'torii', foot: [ at( 0 ), 0, 0 ], head: [ at( head ), head + rise * ( span / long ) ** 2, 0 ], radius: D / 2, corner: true } );
		if ( held ) for ( const f of [ - 1, 1 ] ) {

			const h = held * high, z = f * ( D / 2 + 1.05 * B ), x = at( 0.3 * high );
			out.posts.push( { of: 'torii', foot: [ x, 0, z * 1.08 ], head: [ x, h, z ], radius: 0.26 * B, wide: [ 0.26 * B, 0.26 * B ], corner: false, free: true } );
			// (a tie low and one near its head hold the three together, and a small roof lies on the head)
			for ( const y of f > 0 ? [ 0.38 * h, 0.85 * h ] : [] ) out.bars.push( { as: 'tie', of: 'torii', from: [ x, y, - z - 0.6 * B ], to: [ x, y, z + 0.6 * B ], high: 0.3 * B, wide: 0.16 * B } );
			out.bars.push( { as: 'tie', of: 'cap', from: [ x, h + 0.07 * B, z - 0.45 * B ], to: [ x, h + 0.07 * B, z + 0.45 * B ], high: 0.14 * B, wide: 0.9 * B } );

		}

	}
	const y = high * ( 1 - tie ) - 0.2 * B, reach = span / 2 + past * span, lay = ( up: number, tall: number, broad: number, half: number, of = 'torii' ): Bar => ( { as: 'beam', of, from: [ - half, head + up + tall / 2 + rise * ( half / ( long / 2 ) ) ** 2, 0 ], to: [ half, head + up + tall / 2 + rise * ( half / ( long / 2 ) ) ** 2, 0 ], high: tall, wide: broad, bow: lift ? - rise * ( half / ( long / 2 ) ) ** 2 : undefined, round: log } );
	out.bars.push( { as: 'tie', of: 'torii', from: [ - reach, y, 0 ], to: [ reach, y, 0 ], high: 0.52 * B, wide: 0.24 * B }, lay( 0, beam, log ? beam : 0.62 * B, 0.46 * long ) );
	if ( ! log ) out.bars.push( lay( beam, cap, 0.84 * B, long / 2 ), { as: 'strut', of: 'torii', from: [ 0, y + 0.26 * B, 0 ], to: [ 0, head, 0 ], high: 0.3 * B, wide: 0.22 * B } );
	if ( covered ) for ( const [ k, w ] of [ [ 0, 1.3 ], [ 1, 0.7 ] ] as const ) out.bars.push( lay( beam + cap + k * roof / 2, roof / 2, w * B, long / 2 + 0.12 * B * ( 1 - k ), 'bark' ) );
	return out;

}

export interface Raised {
	/** how high the floor lies, how high the wall over it is, how thick a post is */
	floor?: number; high?: number; post?: number;
	/** how many tenths the roof is high, how far its eave hangs out, how far the ridge goes past the gable's posts, how thick the straw is */
	pitch?: number; eave?: number; over?: number; laid?: number;
	/** how wide the walk round it is; how many logs lie across the ridge; how far the forked ends of the gable's boards go up past it */
	walk?: number; logs?: number; fork?: number;
}
/** The oldest kind of sanctuary: a storehouse on posts that stand in the ground, walls of planks, a straight roof of thick straw. A post by itself outside each gable carries the ridge, the boards of the gable go on past it and cross, and logs lie over it. */
export function raisedShrine( front: readonly number[], side: readonly number[], { floor = 2.4, high = 2.6, post = 0.5, pitch = 10, eave = 1.9, over = 1.7, laid = 0.55, walk = 1.25, logs = 10, fork = 2.1 }: Raised = {} ): Skeleton {

	const half = sum( side ) / 2, wide = sum( front ), mid = ( front.length - 1 ) / 2, D = post, plan: FramePlan = {
		...inBays( front, side ), posts: { high, radius: D / 2 }, tie: { high: 0.8 * D, wide: 0.5 * D }, seat: 0.5 * D, purlin: 0.6 * D, beam: { high: 0.8 * D, wide: 0.6 * D }, rafter: 0.14, cover: laid, steps: pitched( half, pitch, 0, 1.4 ),
		eave: { out: eave, single: true }, closing: { as: 'gables', over }, floor: { high: floor, out: 0, bare: true }, fills: [ front.map( ( _, i ) => i === mid ? 'boards' : 'wall' ), filled( side.length, 'wall' ), filled( front.length, 'wall' ), filled( side.length, 'wall' ) ], wall: { thick: 0.12, out: 0.06, clear: true },
	};
	const house = frameOf( plan ), ridge = floor + high + plan.seat + half * pitch / 10, top = ridge + laid + 0.14, out = wide / 2 + over;
	const own = bones( {
		floors: [ { as: 'floor', corners: widened( plan.corners, walk ), holes: [], top: floor, thick: 0.12, way: [ 1, 0, 0 ] } ],
		// (the walk stands on short posts of its own)
		posts: [ - 1, 1 ].flatMap( ( e ) => [ { of: 'ridge', foot: [ e * ( wide / 2 + 0.62 * over ), 0, 0 ] as Vec, head: [ e * ( wide / 2 + 0.55 * over ), ridge - 0.3 * D, 0 ] as Vec, radius: 0.58 * D, corner: false }, ...Array.from( { length: front.length + 1 }, ( _, i ) => sum( front.slice( 0, i ) ) - wide / 2 ).map( ( x ) => ( { foot: [ x, 0, e * ( half + walk - 0.15 ) ] as Vec, head: [ x, floor - 0.12, e * ( half + walk - 0.15 ) ] as Vec, radius: 0.12, corner: false } ) ) ] ),
	} );
	for ( const q of house.posts ) if ( Math.abs( q.foot[ 1 ] - floor ) < 0.01 ) q.foot = [ q.foot[ 0 ], 0, q.foot[ 2 ] ];
	const stair = 0.3 * front[ mid ], [ a, b, c, d ] = widened( plan.corners, walk - 0.12 ), count = Math.round( floor / 0.24 ), run = count * 0.3, z = half + walk;
	own.flights.push( { from: [ 0, 0, z + run ], to: [ 0, floor, z ], wide: 2 * stair, count, open: true } );
	own.rails.push( railAt( [ [ - stair - 0.1, z - 0.12 ], a, d, c, b, [ stair + 0.1, z - 0.12 ] ], floor, 0.95 ) );
	for ( const e of [ - 1, 1 ] ) own.rails.push( { as: 'rail', line: [ [ e * ( stair + 0.06 ), 0.1, z + run - 0.1 ], [ e * ( stair + 0.06 ), floor, z - 0.12 ] ], high: 0.95 } );
	// ---- the boards of either gable cross over the ridge and go on
	const l = Math.hypot( 1, pitch / 10 ), dy = pitch / 10 / l, dz = 1 / l;
	for ( const e of [ - 1, 1 ] ) for ( const f of [ - 1, 1 ] ) own.bars.push( { as: 'strut', of: 'fork', from: [ e * ( out - 0.02 + 0.05 * f ), top - 0.25 - ( half + eave ) * pitch / 10, f * ( half + eave ) ], to: [ e * ( out - 0.02 + 0.05 * f ), top - 0.25 + dy * fork, - f * dz * fork ], high: 0.42, wide: 0.11 } );
	// ---- a cover of planks on the ridge, and the logs across it
	own.bars.push( { as: 'beam', of: 'ridge', from: [ - out + 0.2, top + 0.02, 0 ], to: [ out - 0.2, top + 0.02, 0 ], high: 0.3, wide: 0.72 } );
	for ( let i = 0; i < logs; i ++ ) { const x = ( out - 0.75 ) * ( 2 * i / Math.max( 1, logs - 1 ) - 1 ); own.bars.push( { as: 'beam', of: 'ridge', from: [ x, top + 0.36, - 0.85 ], to: [ x, top + 0.36, 0.85 ], high: 0.36, wide: 0.36, round: true } ); }
	return together( house, own );

}

/** A hall with wings, of a garden's temple: the hall in the middle with an eave all round, its middle bay higher, from either side of it a walk of two storeys that turns to the front and has a small tower on its corner, a walk behind. Counted in sets of brackets. `walk`: how wide a walk's bays are, how many of them to the corner and from it to the front. */
export function wingedHall( { part = 0.0148, sets = [ 1, 1.35, 1 ], side = [ 1.25, 1.25 ], around = 0.95, bay = 2.62, to = 4, on = 2, deep = 3.94, under = 3.1, over = 1.55 }: { part?: number; sets?: readonly number[]; side?: readonly number[]; around?: number; bay?: number; to?: number; on?: number; deep?: number; under?: number; over?: number } = {} ): Skeleton {

	const hall = twoEaves( sets, side, { as: 'both', upto: 1.4, over: 0.4 }, { part, steps: 3, rise: 0.27, around, walled: false } ), high = 0.95, small = sizesOf( { part: 0.78 * part, steps: 1 } ), centre = sum( sets ) * sizesOf( { part } ).apart / 2 + around * sizesOf( { part } ).apart;
	// ---- a walk: open posts below, a low storey with a rail over them, a roof with gables
	const walk = ( n: number, closing: FramePlan[ 'closing' ] ): Skeleton => {

		const line = inBays( bays( n, bay ), [ deep ] ), open = line.bays.map( ( b ) => filled( b.length, 'open' ) ), base: FramePlan = { ...small, ...line, posts: { high: under, radius: 0.16 }, brackets: undefined, seat: 0.2, steps: [], closing: { as: 'floor', out: 0.55, thick: 0.12, rail: 0.6 }, eave: { out: 0 }, floor: { high: 0, out: 0 }, fills: open, wall: { thick: 0.08, out: 0.04 }, cover: 0.13 };
		return stacked( [ base, { ...base, posts: { high: over, radius: 0.15 }, brackets: { ...small.brackets!, between: line.bays.map( ( b ) => b.map( () => 0 ) ) }, steps: [ [ small.brackets!.reach, 0.45 * small.brackets!.reach ], ...pitched( deep / 2, 5.4, 0.2, 0.7 ) ], eave: { out: small.out * 0.9 }, closing, floor: { high: 0, out: 0 } } ] );

	};
	const x = centre + 0.5 + ( to * bay + deep ) / 2, corner = centre + 0.5 + to * bay + deep / 2, z = - 0.6;
	const wing = ( e: number ): Skeleton => {

		const along_ = moved( walk( to + 1, { as: 'gables', over: 0.5 } ), [ e * ( x - deep / 2 + bay / 2 + 0.1 ), 0, z ] ), ahead = moved( walk( on + 1, { as: 'gables', over: 0.5 } ), [ e * corner, 0, z + ( on + 1 ) * bay / 2 - deep / 2 + 0.2 ], Math.PI / 2 );
		// (a square of posts goes up through the roofs of both, under a point of its own)
		const top = under + over + 2.2, tower: FramePlan = { ...small, ...inBays( [ deep * 0.78 ], [ deep * 0.78 ] ), posts: { high: 1.35, radius: 0.13 }, brackets: { ...small.brackets!, between: [ [ 0 ], [ 0 ], [ 0 ], [ 0 ] ] }, steps: [ [ small.brackets!.reach, 0.45 * small.brackets!.reach ], ...pitched( deep * 0.39, 8, 0.25, 0.5 ) ], eave: { out: small.out * 0.95 }, closing: { as: 'hips' }, sweep: { out: 0.06, up: 0.22, reach: 0.8 }, crest: { as: 'knob', high: 0.9 }, floor: { high: 0, out: 0 }, fills: filled( 4, 'wall' ).map( ( f ) => [ f ] ), wall: { thick: 0.08, out: 0.04 }, cover: 0.13 };
		return together( married( along_, ahead ), moved( frameOf( tower ), [ e * corner, top, z ] ) );

	};
	const tail = moved( walk( 6, { as: 'gables', over: 0.5 } ), [ 0, 0, - centre - 3 * bay ], Math.PI / 2 );
	return together( hall, ...[ wing( - 1 ), wing( 1 ), tail ].map( ( one ) => moved( one, [ 0, high, 0 ] ) ), bones( { grounds: [ ...[ - 1, 1 ].map( ( e ) => ( { corners: rectangle( to * bay + deep + 2.6, deep + 2.4 ).map( ( [ a, b ] ): Corner => [ a + e * ( x + 0.3 ), b + z ] ), foot: 0, high } ) ) ] } ) );

}

/** The tower of a temple's bell: a frame of posts that nobody sees behind a skirt of boards, which flares to the ground, a walk with a rail, and on it a small hall under a roof with gables. `front`, `side`: the bays above; `high`: how high the walk lies; `flare`: how much further out the skirt stands at the ground. */
export function bellTower( front: readonly number[], side: readonly number[], { high = 4.1, over = 2.3, flare = 1.15, part = 0.0105, rise = 0.28, sill = 0.5 }: { high?: number; over?: number; flare?: number; part?: number; rise?: number; sill?: number } = {} ): Skeleton {

	const h = sizesOf( { part, steps: 1 } ), hall = palaceHall( front.map( ( b ) => b / h.apart ), side.map( ( b ) => b / h.apart ), { as: 'both', upto: 0.75, over: 0.25 }, { part, steps: 1, rise } ), { corners } = hall;
	const top: FramePlan = { ...hall, posts: { ...hall.posts, high: over, lift: 0.03 }, floor: { high: 0, out: 0 }, fills: [ filled( front.length, 'window' ), filled( side.length, 'window' ), filled( front.length, 'window' ), filled( side.length, 'window' ) ], wall: { thick: 0.1, out: 0.05, sill: 0.35 } };
	const base: FramePlan = { ...hall, posts: { high: high - 0.8, radius: 0.16 }, brackets: undefined, seat: 0.2, steps: [], eave: { out: 0 }, closing: { as: 'floor', out: 0.85, thick: 0.12, rail: 0.75 }, floor: { high: 0, out: 0 }, fills: hall.fills.map( ( l ) => filled( l.length, 'open' ) ) };
	const tall = high - 0.9 - sill, skirt = roofOver( widened( corners, 0.16 ), sill + tall, [ [ - flare, - tall ], [ - 0.62 * flare, - 0.72 * tall ], [ - 0.3 * flare, - 0.42 * tall ], [ - 0.1 * flare, - 0.16 * tall ], [ 0.03, 0 ] ], { as: 'skirt', upto: 0.03 }, { out: 0, up: 0, reach: 0 }, { corner: 0, over: 1 } );
	return together( stacked( [ base, top ] ), bones( { grounds: [ { corners: widened( corners, flare + 0.5 ), foot: 0, high: sill } ], roofs: [ { of: 'skirt', sides: skirt, closing: 'skirt', purlins: [], rafter: 0.04, thick: 0.06 } ] } ) );

}

/** A roof of four slopes whose short ones are steeper than the long: for each metre in from the front they go only `k` in from the end, and the ridge is so much longer. */
const steeperEnds = ( roof: Roof, k: number ): Roof => ( { ...roof, sides: roof.sides.map( ( s, i ) => {

	const hip = i % 2 ? 1 / k : k, ends = s.ends.map( ( e ) => 'hip' in e ? { ...e, hip } : e ) as unknown as typeof s.ends;
	return i % 2 ? { ...s, ends, rise: s.rise.map( ( [ d, h ] ) => [ d * k, h ] as const ), top: s.top * k, sweep: { ...s.sweep, out: s.sweep.out * k, reach: s.sweep.reach * k } } : { ...s, ends };

} ) } );

/** A great hall under two eaves: walls in the outer ring, the hall's own posts going up through the lower roof so far that a band of brackets is seen over it, a curved gable over the door where the lower eave gives way. Counted in sets of brackets. `lifts`: how high what is seen of the upper wall is; `ends`: how far in the short slopes of the roof go for each metre of the long ones: the less, the steeper they are and the longer the ridge; `door`: how wide the curved gable is, how high. */
export function greatHall( sets: readonly number[], side: readonly number[], { part = 0.034, steps = 4, rise = 0.38, around = 1.6, lifts = 6, ends = 0.76, door = [ 13, 3.4 ] }: { part?: number; steps?: 1 | 2 | 3 | 4; rise?: number; around?: number; lifts?: number; ends?: number; door?: readonly [ number, number ] } = {} ): Skeleton {

	const closing = { as: 'hips' } as const, of = { part, steps, rise }, h = sizesOf( of ), hall = palaceHall( sets, side, closing, of ), ring = around * h.apart, wider = ( line: readonly number[] ) => [ ring, ...line, ring ], out = inBays( wider( hall.bays[ 0 ] ), wider( hall.bays[ 1 ] ) ), first = h.brackets!.reach, { high } = hall.posts, mid = ( sets.length + 1 ) / 2;
	const skirt: FramePlan = { ...hall, ...out, brackets: { ...h.brackets!, between: out.bays.map( ( line ) => line.map( () => 1 ) ) }, steps: [ [ first, 0.5 * first ], [ ring, 0.55 * ring ] ], closing: { as: 'skirt', upto: ring }, sweep: { ...h.swept, reach: ring }, floor: { ...hall.floor, high: 1.5, steps: { count: 10, tread: 0.34, bays: [ mid - 1, mid, mid + 1 ] } }, fills: out.bays.map( ( line, i ) => line.map( ( _, k ) => ! i && Math.abs( k - mid ) < 1.1 ? 'boards' : ! i && k > 0 && k < line.length - 1 ? 'window' : 'wall' ) ), wall: { ...hall.wall, sill: 2.4 } };
	const up = h.brackets!.high + 0.6 * ring + lifts, inner: FramePlan = { ...hall, posts: { ...hall.posts, high: high + up, lean: 0 }, band: high, floor: { high: 1.5, out: 0, bare: true }, fills: hall.fills.map( ( line ) => filled( line.length, 'open' ) ) };
	const z = sum( out.bays[ 1 ] ) / 2, [ wide, tall ] = door, eave = 1.5 + high + h.brackets!.high, over = gable( [ 0, eave - 0.2 * h.out, z + 0.86 * h.out ], 0, { wide, long: ring + 0.86 * h.out, rise: tall, curved: true, over: 0.6, laid: 0.3 } );
	const top = frameOf( inner );
	return together( gabledOn( frameOf( skirt ), 0, door[ 0 ] ? [ over ] : [] ), { ...top, roofs: top.roofs.map( ( r ) => steeperEnds( r, ends ) ) } );

}

/** A pagoda: five square storeys of three bays, each narrower than the last, under eaves that hang out half as far as the body is wide, and a spire as high as two of them. The storeys over the first are only as high as a door one has to stoop through. `side`: how wide the lowest is; `narrower`: each next one beside it; `above`: how high the posts over the first are. */
export function pagoda( side: number, { storeys = 5, narrower = 0.886, high = 3.35, above = 1.4, part = 0.0145, steps = 3, spire = 1.9 * side, eave = 0.52 * side, ground = 0.85 }: { storeys?: number; narrower?: number; high?: number; above?: number; part?: number; steps?: 1 | 2 | 3 | 4; spire?: number; eave?: number; ground?: number } = {} ): Skeleton {

	const house = tower( 4, side, storeys, { eave, narrower, lower: 1, high, above, part, steps: [ steps ], shares: [ 0.32, 0.36, 0.32 ], spire } ), [ base ] = house.grounds, down = base.foot + base.high - ground;
	return moved( { ...house, grounds: [ { ...base, foot: down, high: ground } ], steps: house.steps.map( ( s ) => ( { ...s, high: ground, count: Math.round( ground / 0.17 ) } ) ), bays: house.bays.map( ( b ) => ( { ...b, sill: Math.min( b.sill, 0.3 * b.high ) } ) ) }, [ 0, - down, 0 ] );

}
