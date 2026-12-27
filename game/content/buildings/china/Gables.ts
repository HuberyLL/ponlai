// The gable of a house of brick: a wall that goes up to the roof and closes it, with nothing of the roof's
// timber to be seen from the side.
//
// Under the tiles of the roof's edge slabs stand on edge, along the slope; under them two courses step out of
// the wall. All three are lines beside the roof's own edge, so they follow whatever slope the roof has, and the
// wall is laid up to the lowest of them. In front and behind the wall goes out under the eave as a pier: there
// carved courses step forward, and a slab that leans on them reaches the eave.
import type { StructureBuild as Build, Structure, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Side, type Skeleton, type Stretch, frameOf, outOf, rowOn, strung, tipOf, trackOf } from '../../../../packages/render/building.ts';
import { type Sample, Y, block, carved, cutTo, from, jog } from '../Laying.ts';
import { type Masonry, masoned } from '../Masonry.ts';
import { BRICKS } from './Bricks.ts';
import { courtHouse } from './Houses.ts';
import { MASONRIES } from './Masonries.ts';
import { ROOFS, framedIn, layersOf, roofed, wallUnder } from './Roofs.ts';

/** `slab`: how high and thick the slabs under the tiles are, and how far their faces stand out of the wall's; `steps`: how far the courses under them stand out, the upper one first. */
export interface Coping { slab: { high: number; thick: number; out: number }; steps: readonly number[]; brick: typeof BRICKS.fitted; courses: typeof BRICKS.cornice; panel: typeof BRICKS.panel }
export const GREY_COPING: Coping = { slab: { high: 0.3, thick: 0.06, out: 0.05 }, steps: [ 0.062, 0.032 ], brick: BRICKS.fitted, courses: BRICKS.cornice, panel: BRICKS.panel };

const UNDER = 0.02, tidy = ( v: number ) => Math.round( v * 1000 ) / 1000, dot = ( a: Vec, b: Vec ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ], minus = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];

/** Lays all the gables of a house that stand right under the edges of its roof, and what closes the roof over them. */
export function gabled( s: Structure, skeleton: Skeleton, masonry: Masonry, coping: Coping ): void {

	const { slab, steps, brick } = coping, [ , high ] = brick.size, joint = 0.0015, drop = UNDER + slab.high + steps.length * ( high + joint ), heads = new Map<Skeleton[ 'walls' ][ 0 ], Array<readonly [ number, number ]>>();
	for ( const { side, D } of skeleton.roofs.flatMap( ( r ) => r.sides.map( ( side ) => ( { side, D: r.rafter } ) ) ) ) for ( const k of [ 0, 1 ] as const ) {

		const wall = wallUnder( skeleton, side, k ), end = side.ends[ k ];
		if ( ! wall || ! ( 'over' in end ) ) continue;
		const sign = k ? 1 : - 1, edge = side.half + end.over, face = edge - slab.out, open: Side = { ...side, ends: [ { over: 9 }, { over: 9 } ] }, { bed } = layersOf( side, D ), lineAt = ( a: number, off: number ) => rowOn( open, sign * a, ( d ) => bed( d ) + off, tipOf( side ) );

		// ---- the pier: where the wall ends under the eave, and what steps out of it there
		const long = Math.hypot( wall.to[ 0 ] - wall.from[ 0 ], wall.to[ 2 ] - wall.from[ 2 ] ), way: Vec = [ ( wall.to[ 0 ] - wall.from[ 0 ] ) / long, 0, ( wall.to[ 2 ] - wall.from[ 2 ] ) / long ], out = outOf( side ), ahead = dot( way, out ) < 0, foot = ahead ? wall.from : wall.to, middle = lineAt( face - wall.thick / 2, 0 ), reach = dot( minus( middle[ 0 ], foot ), out ), lean = pier( s, { at: foot, out, along: side.along, wide: wall.thick, reach: reach - 0.015, top: middle[ 0 ][ 1 ] - 0.05 }, coping );

		// ---- the slabs and the courses, from the pier's own slab up to the ridge
		const unit = ( name: string, h: number, thick: number ) => ( l: number ) => block( s, name, { ...brick, size: [ tidy( l - joint ), h, thick ] }, 4 ), close = [ 0, 0.0004, 0.0003, 0.0006, 0.001, 0.15 ] as const, start = ( below: number ) => 0.03 + lean * below;
		strung( s, lineAt( edge - slab.thick / 2 - ( ahead ? 0.001 : 0 ), 0 ), Y, [ { unit: unit( 'verge slab', slab.high, slab.thick ), long: 0.37, over: - UNDER - slab.high / 2, from: 0.02, loose: close } ] );
		steps.forEach( ( o, i ) => { const below = UNDER + slab.high + ( i + 0.5 ) * ( high + joint ); strung( s, lineAt( face + o - brick.size[ 2 ] / 2 - ( ahead ? 0.001 : 0 ), 0 ), Y, [ { unit: unit( 'verge course', high, brick.size[ 2 ] ), long: brick.size[ 0 ], over: - below, from: start( below ) + 0.14 * i, loose: close } ] ); } );

		// ---- so high the wall goes under them
		const line = trackOf( middle ), head = heads.get( wall ) ?? [], up = Math.ceil( line.long / 0.12 ), cap = pierHead( coping, middle[ 0 ][ 1 ] - 0.05, reach - 0.015, wall.thick ) - foot[ 1 ];
		const put = ( p: number, h: number ) => head.push( [ ahead ? p : long - p, h ] );
		put( 0, cap );
		put( 0.125, cap );
		for ( let q = 0; q <= up; q ++ ) {

			const at = line.at( line.long * q / up ), w = line.way( Math.min( line.long * q / up, line.long - 0.05 ), 0.05 ), flat = Math.hypot( w[ 0 ], w[ 2 ] ), p = dot( minus( foot, at ), out ) + w[ 1 ] * ( drop - high / 2 ), h = at[ 1 ] - flat * ( drop - high / 2 ) - foot[ 1 ];
			if ( p > 0.13 && p < long / 2 - 0.02 ) put( p, h );

		}
		heads.set( wall, head );

	}
	masoned( s, [ ...heads ].map( ( [ { from: a, to: b, thick }, head ] ): Stretch => ( { from: a, to: b, thick, head: head.sort( ( p, q ) => p[ 0 ] - q[ 0 ] ) } ) ), masonry );

}

interface Pier { /** the wall's end at its foot, the way out of it, the way along the eave, how wide it is; how far out what steps out of it gets, and at what height */ at: Vec; out: Vec; along: Vec; wide: number; reach: number; top: number }
/** How far the courses of a pier step out, as a share of what they are carved for, and how its slab stands on them. */
function leaning( { courses, panel }: Coping, wide: number, reach: number ) {

	const size = panel.form.kind === 'box' ? panel.form.size : [ 0.62, 0.46, 0.05 ], scale = wide / size[ 0 ], high = size[ 1 ] * scale, last = courses[ courses.length - 1 ].out, share = Math.max( 0.2, Math.min( 1, 0.62 * reach / last ) ), lean = Math.asin( Math.max( 0, Math.min( 0.6, ( reach - share * last ) / high ) ) );
	return { scale, high, thick: size[ 2 ] * scale, share, lean, tall: courses.reduce( ( sum, c ) => sum + c.high, 0 ) };

}
const pierHead = ( coping: Coping, top: number, reach: number, wide: number ): number => { const { high, lean, tall } = leaning( coping, wide, reach ); return top - high * Math.cos( lean ) - tall; };

/** What steps out of the end of a wall under an eave; gives how far its slab leans, metres for each it is high. */
function pier( s: Structure, { at, out, along, wide, reach, top }: Pier, coping: Coping ): number {

	const { courses, panel, brick } = coping, { scale, high, thick, share, lean, tall } = leaning( coping, wide, reach ), across: Vec = [ out[ 2 ], 0, - out[ 0 ] ], LONG = 0.286;
	let y = top - high * Math.cos( lean ) - tall;
	courses.forEach( ( { part, high: h, out: o }, k ) => {

		const n = Math.max( 1, Math.round( wide / LONG ) ), each = wide / n;
		for ( let i = 0; i < n; i ++ ) { const x = - wide / 2 + i * each, whole = Math.abs( each - LONG ) < 0.004; s.place( carved( s, `pier course ${ k }`, whole ? part : cutTo( part, each - LONG / 2 ), 2 ), from( from( [ at[ 0 ], y, at[ 2 ] ], across, x + LONG / 2 ), out, - ( 1 - share ) * o ), across, Y, { older: jog( s, 0.12 ) } ); }
		y += h;

	} );
	// (it stands on the last course and leans out to the eave; brick behind it)
	const face = share * courses[ courses.length - 1 ].out, up: Vec = [ out[ 0 ] * Math.sin( lean ), Math.cos( lean ), out[ 2 ] * Math.sin( lean ) ], away: Vec = [ out[ 0 ] * Math.cos( lean ), - Math.sin( lean ), out[ 2 ] * Math.cos( lean ) ], foot: Vec = from( [ at[ 0 ], y, at[ 2 ] ], out, face - 0.006 );
	s.place( carved( s, 'leaning slab', panel, 1 ), from( from( foot, up, high / 2 ), away, - thick / 2 ), across, up, { size: scale } );
	s.place( block( s, 'behind the slab', { ...brick, size: [ tidy( wide - 0.004 ), tidy( high * Math.cos( lean ) - 0.01 ), 0.2 ] }, 1 ), from( from( [ at[ 0 ], y, at[ 2 ] ], out, face - 0.12 - 0.05 ), Y, high * Math.cos( lean ) / 2 ), along, Y );
	return Math.tan( lean );

}

export const GABLES = { materials: { ...ROOFS.materials, ...MASONRIES.materials }, roof: ROOFS.grey, wall: MASONRIES.courtyard, coping: GREY_COPING };

export const GABLE_SAMPLES: Readonly<Record<string, Sample<typeof GABLES>>> = {
	// one bay of a courtyard's house: its roof between two gables of brick
	brickgable: ( build: Build, { roof, wall, coping }, seed ) => {

		const plan = courtHouse( [ 3 ] ), house = frameOf( plan, - 0.1 ), s = build.structure( { age: 0.5, damp: 0.08, coarse: 2.2 }, seed );
		roofed( s, house, roof );
		framedIn( s, house, roof.wood );
		gabled( s, house, wall, coping );
		masoned( s, house.walls.filter( ( { as } ) => as === 'wall' ), wall );

	},
};
