// Towers of brick: storey over storey round a hollow, each closed by an eave of bricks that step out over one
// another and back again, every second course of them laid aslant as a row of teeth.
//
// How high and how wide each storey is makes the kind: a few of them, each smaller than the last, or one tall
// one and a dozen so low that their eaves lie one on the other.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type FramePlan, type Hole, type Skeleton, type Wall, bones, frameOf, rectangle, ringOf, terraced, skeletonsTogether as together, widened } from '../../../../packages/render/building.ts';
import { greatHall, stepped, sweptQing } from './Frames.ts';
import { opened } from './Works.ts';

export interface Level { side: number; high: number }
/** Storeys that grow smaller by the same share each. */
export const evenLevels = ( side: number, high: number, count: number, { narrower = 0.88, lower = 0.88 }: { narrower?: number; lower?: number } = {} ): Level[] => Array.from( { length: count }, ( _, k ) => ( { side: side * narrower ** k, high: high * lower ** k } ) );
/** One tall storey and so many low ones, drawn in slowly at first and then sooner, as a spindle is. */
export const closeLevels = ( side: number, high: number, count: number, { low = 0.5, lower = 0, narrower = 0.5 }: { low?: number; lower?: number; narrower?: number } = {} ): Level[] => [ { side, high }, ...Array.from( { length: count }, ( _, k ) => ( { side: side * ( 1 - narrower * ( ( k + 1 ) / count ) ** 2.2 ), high: low * ( 1 - lower * k / count ) } ) ) ];

const level = ( long: number, high: number ): Wall[ 'head' ] => [ [ 0, high ], [ long, high ] ];
/** A ring of walls, their outer faces in it. */
function ringed( corners: readonly Corner[], foot: number, high: number, thick: number, of: string ): Wall[] {

	const at = widened( corners, - thick / 2 );
	return at.map( ( [ x, z ], i ): Wall => { const [ u, v ] = at[ ( i + 1 ) % at.length ], l = Math.hypot( u - x, v - z ); return { as: 'wall', of, from: [ x, foot, z ], to: [ u, foot, v ], thick, head: level( l, high ), out: [ - ( v - z ) / l, 0, ( u - x ) / l ] }; } );

}
/** A roof that goes up to a point, and no more of a house than that. */
export function capRoof( corners: readonly Corner[], side: number, foot: number, { slopes = [ 0.7, 0.9, 1.2 ], out = 0.35, mouth = 0.035, spire = 0.6 * side }: { slopes?: readonly number[]; out?: number; mouth?: number; spire?: number } = {} ): Skeleton {

	const n = corners.length, h = greatHall( mouth, 3 ), deep = side / 2 / Math.tan( Math.PI / n ), step = deep / slopes.length;
	const plan: FramePlan = { ...h, corners, bays: Array.from( { length: n }, () => [ side ] ), brackets: undefined, posts: { high: 0, radius: 0.05 }, seat: 0.12, steps: stepped( step, slopes ), eave: { out }, closing: { as: 'hips' }, crest: spire ? { as: 'spire', high: spire } : undefined, sweep: sweptQing( h, step ), floor: { high: 0, out: 0 }, fills: Array.from( { length: n }, () => [ 'open' ] ), wall: { thick: 0.1, out: 0.05 } }, { roofs, bars } = frameOf( plan, foot );
	return bones( { roofs, bars: bars.filter( ( { as } ) => as === 'purlin' || as === 'hip' ) } );

}

/** `n`: how many sides; `eave`: how many courses step out, how far each; `doors`: every how many sides one opens, none if 0; `posts`: at each corner the wall stands out as a pilaster, with a band under the eave. */
export function brickPagoda( n: number, levels: readonly Level[], { thick = 0.8, eave = { courses: 7, out: 0.07 }, doors = 2, door = { wide: 1.1, high: 1.9 }, posts = true, base = { high: 1.2, out: 1.4 }, top = {} }: { thick?: number; eave?: { courses: number; out: number }; doors?: number; door?: { wide: number; high: number }; posts?: boolean; base?: { high: number; out: number }; top?: Parameters<typeof capRoof>[ 3 ] } = {} ): Skeleton {

	const COURSE = 0.075, ring = ( side: number ) => n === 4 ? rectangle( side, side ) : ringOf( n, side ), deepOf = ( side: number ) => side / 2 / Math.tan( Math.PI / n ), parts: Skeleton[] = [ bones( terraced( ring( levels[ 0 ].side ), [ { high: base.high, out: base.out } ], { moulded: true, stairs: [ { side: 0, at: levels[ 0 ].side / 2, wide: Math.min( 2.4, 0.5 * levels[ 0 ].side ) } ] } ) ) ];
	let y = base.high;
	levels.forEach( ( { side, high }, k ) => {

		const at = ring( side ), out = bones(), scale = high / levels[ 0 ].high, low = high < 1.2, last = k === levels.length - 1;
		for ( const [ i, wall ] of ringed( at, y, high, thick, 'pagoda' ).entries() ) {

			const l = Math.hypot( wall.to[ 0 ] - wall.from[ 0 ], wall.to[ 2 ] - wall.from[ 2 ] ), w = Math.min( door.wide * Math.max( 0.6, scale ), 0.4 * side ), tall = Math.min( door.high * Math.max( 0.55, scale ), 0.7 * high ), opens = ! low && doors > 0 && ( i + ( n > 4 ? k : 0 ) ) % doors === 0;
			// (the lowest is a door; those above are dark, with a wall of clay behind them)
			const hole: Hole = { at: l / 2, wide: w, foot: k ? 0.1 * high : 0, head: tall - w / 2, rise: w / 2, ring: 0.3, arch: 'arc' }, one = opened( wall, opens ? [ { ...hole, fill: k ? undefined : 'boards' } ] : [] );
			out.walls.push( ...one.walls );
			out.bays.push( ...one.bays );
			if ( ! opens || ! k ) continue;
			const o = - thick / 2 - 0.12, d: Vec = [ ( wall.to[ 0 ] - wall.from[ 0 ] ) / l, 0, ( wall.to[ 2 ] - wall.from[ 2 ] ) / l ], put = ( a: number ): Vec => [ wall.from[ 0 ] + d[ 0 ] * a + wall.out[ 0 ] * o, y, wall.from[ 2 ] + d[ 2 ] * a + wall.out[ 2 ] * o ];
			out.walls.push( { as: 'wall', of: 'cave', from: put( l / 2 - w / 2 - 0.2 ), to: put( l / 2 + w / 2 + 0.2 ), thick: 0.2, head: level( w + 0.4, tall + 0.4 ), out: wall.out } );

		}
		if ( posts && ! low ) {

			const wide = 0.055 * side + 0.12, edge = widened( at, 0.06 ), T = 0.3, line = widened( edge, - T / 2 );
			line.forEach( ( [ x, z ], i ) => { for ( const j of [ i + 1, i + n - 1 ] ) { const [ u, v ] = line[ j % n ], l = Math.hypot( u - x, v - z ), to: Vec = [ x + ( u - x ) * wide / l, y, z + ( v - z ) * wide / l ], side_ = j === i + 1 ? 1 : - 1; out.walls.push( { as: 'wall', of: 'pagoda', from: side_ > 0 ? [ x, y, z ] : to, to: side_ > 0 ? to : [ x, y, z ], thick: T, head: level( wide, high - 0.3 ), out: [ - side_ * ( v - z ) / l, 0, side_ * ( u - x ) / l ] } ); } } );
			out.walls.push( ...ringed( edge, y + high - 0.3, 0.3, T, 'pagoda' ) );

		}
		y += high;
		// ---- the eave: out, a course of teeth between every two level ones, then back to where the next storey stands
		const courses = Math.max( 3, Math.round( eave.courses * ( low ? 0.75 : Math.max( 0.6, side / levels[ 0 ].side ) ) ) ), far = courses * eave.out, inner = last ? deepOf( side ) - 0.25 * deepOf( side ) : ( deepOf( side ) - deepOf( levels[ k + 1 ].side ) ), back = Math.max( 2, Math.round( ( far + inner ) / 0.16 ) );
		for ( let j = 0; j < courses; j ++, y += COURSE ) out.walls.push( ...ringed( widened( at, ( j + 1 ) * eave.out ), y, COURSE, 0.4, j % 2 && j < courses - 1 ? 'teeth' : 'eave' ) );
		if ( last ) {

			parts.push( out, capRoof( widened( at, far - 0.3 ), side + 2 * ( far - 0.3 ) * Math.tan( Math.PI / n ), y, top ) );
			return;

		}
		for ( let j = 1; j < back; j ++, y += COURSE ) out.walls.push( ...ringed( widened( at, far - ( far + inner ) * j / back ), y, COURSE, 0.4, 'eave' ) );
		parts.push( out );

	} );
	return together( ...parts );

}
