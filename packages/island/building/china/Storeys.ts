// Houses of more than one frame: storeys over one another, a hall inside its gallery, roofs that meet.
//
// Each is a few frames of Houses.ts and Frames.ts put together by one of three rules: one on what closes the
// other ( stacked ), one inside the other ( together ), side by side with their roofs run into each other
// ( married ). Nothing here is a kind of building of its own.
import { type Build, type Corner, type Fill, type FramePlan, type Skeleton, frameOf, inBays, married, ringOf, stacked, together } from '../../../render/building.ts';
import type { Sample } from '../Laying.ts';
import { type HouseKit, housed } from './Building.ts';
import { greatHall, smallHouse, stepped, sweptQing } from './Frames.ts';
import { all, palaceHall } from './Houses.ts';
import { HOUSES } from './Lists.ts';

const sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 ), BARE = { high: 0, out: 0 };
/** The same frame somewhere else: moved, and turned a quarter as often as said. */
export const moved = ( plan: FramePlan, x: number, z: number, quarters = 0 ): FramePlan => ( { ...plan, corners: plan.corners.map( ( [ a, b ] ): Corner => { let [ u, v ] = [ a, b ]; for ( let i = 0; i < quarters; i ++ ) [ u, v ] = [ v, - u ]; return [ u + x, v + z ]; } ) } );
/** How far in the ring of a skirt's posts the next ring stands. */
const wider = ( line: readonly number[], by: number ): number[] => [ by, ...line, by ];

/** The deck a storey of a tower or a pavilion stands on: short posts under a crown of brackets, boards on them, a rail round. */
export const deck = ( plan: FramePlan, { high = 0.7, out = 1.1, rail = 1 }: { high?: number; out?: number; rail?: number } = {} ): FramePlan => ( {
	...plan, posts: { ...plan.posts, high, lift: 0, lean: 0 }, band: undefined, inside: undefined, floor: BARE, steps: [], fills: plan.bays.map( ( line ) => all( line.length, 'open' ) ),
	brackets: plan.brackets && { ...plan.brackets, high: plan.brackets.high - plan.brackets.purlin + 0.1, purlin: 0.1 }, closing: { as: 'floor', out, thick: 0.14, rail },
} );

/** A tower: storeys over one another, each a little narrower and lower, each under a skirt of a roof, the last under a point. `decks`: round every storey but the first one can walk outside. */
export function tower( n: number, side: number, storeys: number, { narrower = 0.93, lower = 0.96, high = 3.4, decks = false }: { narrower?: number; lower?: number; high?: number; decks?: boolean } = {} ): Skeleton {

	const plans: FramePlan[] = [], round = Math.tan( Math.PI / n );
	let tall = high, wide = side;
	for ( let k = 0; k < storeys; k ++ ) {

		const h = greatHall( tall / 62, 3 ), next = wide * narrower, last = k === storeys - 1, deep = wide / 2 / round, inset = ( wide - next ) / 2 / round, step = last ? deep / 3 : inset + 0.2, first = h.brackets!.reach;
		const plan: FramePlan = {
			...h, corners: ringOf( n, wide ), bays: Array.from( { length: n }, () => [ wide ] ), posts: { high: tall, radius: h.posts.radius * 0.8, lean: 0 }, brackets: { ...h.brackets!, between: Array.from( { length: n }, () => [ 1 ] ) },
			steps: [ [ first, 0.5 * first ], ...stepped( step, last ? [ 0.6, 0.8, 1.1 ] : [ 0.55 ] ) ], eave: { out: 0.36 * tall, flatter: { share: 1 / 3, slope: 0.32 } }, closing: last ? { as: 'hips' } : { as: 'skirt', upto: inset }, sweep: { out: 0.08, up: 0.3, reach: last ? step : inset + 0.15 },
			floor: k ? BARE : { high: 1.2, out: 1.8, steps: { count: 8, tread: 0.3, bays: [ 0 ] } },
			fills: Array.from( { length: n }, ( _, i ): Fill[] => [ i % 2 ? 'window' : 'leaves' ] ), wall: { thick: 0.4, out: 0.2, sill: 0.9 },
		};
		if ( k && decks ) plans.push( deck( plan, { high: 0.45, out: 0.28 * tall, rail: 0.95 } ) );
		plans.push( plan );
		tall *= lower;
		wide = next;

	}
	return stacked( plans );

}

/** A pavilion of two storeys and more: under a skirt, a deck to walk on, over it the same frame again a little smaller, under the roof it is told. */
export function storeyed( sets: readonly number[], side: readonly number[], closing: FramePlan[ 'closing' ], { mouth = 0.06, tiers = 5, storeys = 2, inset = 0.35, decks = true, skirts = true }: { mouth?: number; tiers?: 3 | 5 | 7; storeys?: number; inset?: number; decks?: boolean; skirts?: boolean } = {} ): Skeleton {

	const plans: FramePlan[] = [], full = palaceHall( sets, side, closing, { mouth, tiers } );
	for ( let k = 0; k < storeys; k ++ ) {

		const by = 1 - 2 * k * inset / full.bays[ 0 ].reduce( ( a, b ) => a + b, 0 ), deep = 1 - 2 * k * inset / sum( full.bays[ 1 ] ), last = k === storeys - 1, front = full.bays[ 0 ].map( ( b ) => b * by ), beside = full.bays[ 1 ].map( ( b ) => b * deep );
		const plan: FramePlan = { ...full, ...inBays( front, beside ), posts: { ...full.posts, high: full.posts.high * ( k ? 0.82 : 1 ) }, floor: k ? BARE : full.floor };
		if ( k && decks ) plans.push( deck( plan ) );
		plans.push( last ? plan : skirts ? { ...plan, closing: { as: 'skirt', upto: inset }, sweep: { ...full.sweep!, reach: inset + 0.2 } } : { ...plan, closing: { as: 'floor', out: 0.1, thick: 0.14 }, brackets: undefined } );

	}
	return stacked( plans );

}

/** A hall with two eaves: a gallery `around` it under a skirt, and the hall's own posts going up through that to its roof. `walled`: the walls stand in the outer ring, not in the hall's own. */
export function twoEaves( sets: readonly number[], side: readonly number[], closing: FramePlan[ 'closing' ], { mouth = 0.08, tiers = 5, around = 2, walled = false }: { mouth?: number; tiers?: 3 | 5 | 7; around?: number; walled?: boolean } = {} ): Skeleton {

	const hall = palaceHall( sets, side, closing, { mouth, tiers } ), ring = around * 11 * mouth, high = hall.posts.high, out = inBays( wider( hall.bays[ 0 ], ring ), wider( hall.bays[ 1 ], ring ) ), first = hall.brackets!.reach, open = out.bays.map( ( line ) => all( line.length, 'open' ) );
	const between = hall.brackets!.between.map( ( line ) => [ around - 1, ...line, around - 1 ] ), fills = [ hall.fills[ 0 ], hall.fills[ 1 ], hall.fills[ 2 ], hall.fills[ 3 ] ].map( ( line, i ): Fill[] => [ i ? 'wall' : 'window', ...line, i ? 'wall' : 'window' ] );
	const skirt: FramePlan = { ...hall, ...out, brackets: { ...hall.brackets!, between }, steps: [ [ first, 0.5 * first ], [ ring, 0.55 * ring ] ], closing: { as: 'skirt', upto: ring }, sweep: sweptQing( greatHall( mouth, tiers ), ring ), fills: walled ? fills : open, floor: { ...hall.floor, steps: hall.floor.steps && { ...hall.floor.steps, bays: hall.floor.steps.bays.map( ( b ) => b + 1 ) } } };
	const rise = hall.brackets!.high + 0.6 * ring + 1.2, inner: FramePlan = { ...hall, posts: { ...hall.posts, high: high + rise, lean: 0 }, band: high, floor: { ...hall.floor, steps: undefined, bare: true }, fills: walled ? hall.fills.map( ( line ) => all( line.length, 'open' ) ) : hall.fills };
	return together( frameOf( skirt ), frameOf( inner ) );

}

/** A house of the south-west on stilts: nothing below but posts, a gallery with a rail in front, the roof with its gables cut by hips. */
export function stilts( bays: readonly number[], deep: readonly number[], { under = 2.4, out = 1.1, closing = { as: 'both', upto: 1, over: 0.3 } }: { under?: number; out?: number; closing?: FramePlan[ 'closing' ] } = {} ): Skeleton {

	const h = smallHouse( bays[ 0 ], 0.72 ), line = inBays( bays, deep ), half = sum( deep ) / 2, open = line.bays.map( ( l ) => all( l.length, 'open' ) ), boards: Fill = 'wall';
	const base = { ...h, ...line, posts: { ...h.posts, lean: 0 }, beam: { high: 0.24, wide: 0.16 }, wall: { thick: 0.06, out: 0.03, sill: 0.8 } };
	return stacked( [
		{ ...base, posts: { ...base.posts, high: under }, seat: 0.24, steps: [], eave: { out: 0 }, closing: { as: 'floor', out, thick: 0.05, rail: 0.95 }, fills: open, floor: BARE },
		{ ...base, through: true, steps: stepped( half / 3, [ 0.5, 0.56, 0.64 ] ), eave: { out: out + 0.35 }, closing, sweep: { out: 0, up: 0, reach: 0 }, rafter: 0.06, cover: 0.09, fills: [ bays.map( ( _, i ): Fill => i % 2 ? 'boards' : 'window' ), all( deep.length, boards ), all( bays.length, boards ), all( deep.length, boards ) ], floor: BARE },
	] );

}

/** Two ridges that cross: a hall with a gable to every side, as over the corner of a palace's wall. */
export function crossed( front: number, { mouth = 0.055 }: { mouth?: number } = {} ): Skeleton {

	const one = palaceHall( [ front - 2, front, front - 2 ], [ front ], { as: 'both', upto: 0.6, over: 0.15 }, { mouth, tiers: 5 } ), open = { ...one, fills: one.fills.map( ( line ) => all( line.length, 'open' ) ) }, two = moved( open, 0, 0, 1 );
	return married( frameOf( { ...one, floor: { ...one.floor, steps: undefined } } ), frameOf( { ...two, floor: { ...two.floor, bare: true, steps: undefined } } ) );

}

/** A hall with a porch before it, whose gable looks to the front: its roof runs into the hall's. */
export function porched( sets: readonly number[], side: readonly number[], { mouth = 0.07, wide = 0, out = 3.4 }: { mouth?: number; wide?: number; out?: number } = {} ): Skeleton {

	const hall = palaceHall( sets, side, { as: 'both', upto: 0.6, over: 0.15 }, { mouth } ), middle = hall.bays[ 0 ][ Math.floor( sets.length / 2 ) ], across = wide || middle, deep = sum( hall.bays[ 1 ] ), front = deep / 2, k = Math.round( across / ( 11 * mouth ) ), long = out + 0.45 * deep;
	// (its line begins at the front of the porch and goes on to under the hall's ridge)
	const porch = palaceHall( [ Math.round( long / ( 11 * mouth ) ) ], [ k ], { as: 'both', upto: 0.5, over: 0.12 }, { mouth } ), size = inBays( [ long ], [ across ] ), plan = moved( { ...porch, ...size, fills: [ [ 'open' ], [ 'open' ], [ 'open' ], [ 'open' ] ], floor: { ...hall.floor, steps: undefined } }, 0, front + out - long / 2, 3 );
	return married( frameOf( { ...hall, floor: { ...hall.floor, steps: undefined } } ), frameOf( plan ) );

}

/** A covered walk that turns: two of them with hips at the corner, met. */
export function cornerWalk( front: number, side: number, { bay = 3, deep = 2.6 }: { bay?: number; deep?: number } = {} ): Skeleton {

	const h = smallHouse( bay, 0.85 ), one = ( n: number, closing: FramePlan[ 'closing' ] ): FramePlan => ( { ...h, ...inBays( Array.from( { length: n }, () => bay ), [ deep ] ), steps: stepped( deep / 4, [ 0.5, 0.7 ] ), eave: { out: h.out, flatter: { share: 1 / 3, slope: 0.32 } }, closing, floor: { high: 0.3, out: h.apron }, fills: [ all( n, 'seat' ), [ 'open' ], all( n, 'seat' ), [ 'open' ] ], wall: { thick: 0.3, out: 0.1 } } );
	const long = front * bay, along = side * bay;
	return married( frameOf( moved( one( front, { as: 'hips' } ), 0, 0 ) ), frameOf( moved( one( side, { as: 'hips' } ), long / 2 - deep / 2, along / 2 - deep / 2, 1 ) ) );

}

/** A round hall, its eaves one over the other, each ring of posts inside the last; the top one goes up to a point. */
export function roundHall( n: number, radius: number, eaves: number, { mouth = 0.08, step = 0.24 }: { mouth?: number; step?: number } = {} ): Skeleton {

	const h = greatHall( mouth, 5 ), first = h.brackets!.reach, parts: Skeleton[] = [];
	let high = h.posts.high;
	for ( let k = 0; k < eaves; k ++ ) {

		const R = radius * ( 1 - k * step ), side = 2 * R * Math.sin( Math.PI / n ), last = k === eaves - 1, deep = R * Math.cos( Math.PI / n ), inner = radius * step;
		const plan: FramePlan = {
			...h, corners: ringOf( n, side ), bays: Array.from( { length: n }, () => [ side ] ), posts: { high, radius: h.posts.radius, lean: 0 }, brackets: { ...h.brackets!, between: Array.from( { length: n }, () => [ Math.max( 1, Math.round( side / h.apart ) - 1 ) ] ) },
			steps: [ [ first, 0.5 * first ], ...last ? stepped( deep / 4, [ 0.5, 0.6, 0.75, 1 ] ) : [ [ inner, 0.55 * inner ] as const ] ], eave: { out: h.out, flatter: { share: 1 / 3, slope: 0.32 } }, closing: { as: 'cone' },
			floor: k ? { high: 1.2, out: 0, bare: true } : { high: 1.2, out: h.apron, steps: { count: 9, tread: 0.32, bays: [ 0 ] } }, band: k ? h.posts.high : undefined,
			fills: Array.from( { length: n }, (): Fill[] => [ k ? 'open' : 'leaves' ] ), wall: { thick: 0.4, out: 0.2, sill: 0.9 },
		}, one = frameOf( plan );
		// (a round skirt stops where the next ring of posts stands)
		if ( ! last ) one.roofs = one.roofs.map( ( r ) => ( { ...r, closing: 'skirt', sides: r.sides.map( ( s ) => ( { ...s, top: inner } ) ), purlins: r.purlins.filter( ( d ) => d <= inner + 0.01 ) } ) );
		parts.push( one );
		high += h.brackets!.high + 0.62 * inner + 1.1;

	}
	return together( ...parts );

}

/** What of a house lies where it is asked for, laid as part of the whole. */
const part = ( build: Build, seed: number, age: number, coarse: number, house: Skeleton, kit: HouseKit, near: ( x: number, y: number, z: number ) => boolean = () => true ): void => {

	housed( build, { age, damp: 0.08, coarse }, seed, house, kit );
	build.lines.splice( 0, build.lines.length, ...build.lines.filter( ( { at: [ x, y, z ] } ) => near( x, y, z ) ) );

};
export const STOREY_SAMPLES: Readonly<Record<string, Sample<typeof HOUSES>>> = {
	// two walks that meet: a hip outside, a valley inside
	walkturned: ( build, { north }, seed ) => part( build, seed, 0.5, 2.6, cornerWalk( 2, 2 ), north ),
	// one front corner under two eaves
	twoeaves: ( build, { palace }, seed ) => part( build, seed, 0.25, 2.8, twoEaves( [ 3, 4, 3 ], [ 3, 3 ], { as: 'both', upto: 0.6, over: 0.12 }, { mouth: 0.07 } ), palace, ( x, _y, z ) => x > 0.6 && z > - 1.2 ),
	// rows that come together at a point
	roundtop: ( build, { palace }, seed ) => part( build, seed, 0.25, 2.6, roundHall( 8, 2.2, 1, { mouth: 0.055 } ), palace ),
	stilthouse: ( build, { south }, seed ) => part( build, seed, 0.5, 2.8, stilts( [ 3, 3.2 ], [ 2.1, 2.1 ] ), south ),
};
