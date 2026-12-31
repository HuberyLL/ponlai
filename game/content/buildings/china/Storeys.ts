// Houses of more than one frame: storeys over one another, a hall inside its gallery, roofs that meet.
//
// Each is a few frames of Houses.ts and Frames.ts put together by one of three rules: one on what closes the
// other ( stacked ), one inside the other ( together ), side by side with their roofs run into each other
// ( married ). Nothing here is a kind of building of its own.
import type { StructureBuild as Build } from '../../../../packages/render/making.ts';
import { type Corner, type Fill, type FramePlan, type Skeleton, frameOf, inBays, married, ringOf, stacked, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { type HouseKit, housed } from './Building.ts';
import { type Swept, greatHall, oldHall, smallHouse, stepped, sweptBy } from './Frames.ts';
import { type Hall, all, palaceHall, setsIn, sizesOf } from './Houses.ts';
import { HOUSES } from './Lists.ts';

const sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 ), BARE = { high: 0, out: 0 };
/** The same frame somewhere else: moved, and turned a quarter as often as said. */
export const moved = ( plan: FramePlan, x: number, z: number, quarters = 0 ): FramePlan => ( { ...plan, corners: plan.corners.map( ( [ a, b ] ): Corner => { let [ u, v ] = [ a, b ]; for ( let i = 0; i < quarters; i ++ ) [ u, v ] = [ v, - u ]; return [ u + x, v + z ]; } ) } );
/** How far in the ring of a skirt's posts the next ring stands. */
const wider = ( line: readonly number[], by: number ): number[] => [ by, ...line, by ];

/** The deck a storey of a tower or a pavilion stands on: short posts under a crown of brackets, boards on them, a rail round. */
export const deck = ( plan: FramePlan, { high = 0.7, out = 1.1, rail = 1 }: { high?: number; out?: number; rail?: number } = {} ): FramePlan => ( {
	...plan, posts: { ...plan.posts, high, lift: 0, lean: 0 }, band: undefined, inside: undefined, floor: BARE, steps: [], fills: plan.bays.map( ( line ) => all( line.length, 'open' ) ),
	brackets: plan.brackets && { ...plan.brackets, high: plan.brackets.high - plan.brackets.purlin + 0.1, purlin: 0.1 }, closing: { as: 'floor', out: Math.max( out, ( plan.brackets?.reach ?? 0 ) + 0.3 ), thick: 0.14, rail },
} );
/** The same frame with smaller brackets, for a deck: those of a hall of the Song that go out so many steps. */
const lighter = ( plan: FramePlan, part: number | undefined, steps: number ): FramePlan => part ? { ...plan, brackets: { ...oldHall( part, Math.max( 1, steps ) as 1 | 2 | 3 | 4 ).brackets!, between: plan.brackets!.between } } : plan;

/** A tower: storeys over one another, each a little narrower and lower, each under a skirt of a roof, the last under a point. `decks`: round every storey but the first one can walk outside; `around`: a gallery so wide goes round the first, under a skirt of its own; `spire`: how high what it ends in is; `eave`: how far the eaves hang out, `fill`: what is between the posts, where neither goes by the rule; `swept`: how its corners sweep. `shares`: how each side is divided into bays, `above`: how high the posts are over the first storey. `part`: it is built as a hall of the Song or the Liao, with brackets of so many `steps` on each storey from the lowest up. */
export function tower( n: number, side: number, storeys: number, { narrower = 0.93, lower = 0.96, high = 3.4, above = high * lower, decks = false, around = 0, spire = 0.5 * side, eave, swept, fill, part, steps = [ 1 ], shares = [ 1 ] }: { part?: number; steps?: ReadonlyArray<1 | 2 | 3 | 4>; shares?: readonly number[]; above?: number; eave?: number; swept?: Swept; fill?: Fill; narrower?: number; lower?: number; high?: number; decks?: boolean; around?: number; spire?: number } = {} ): Skeleton {

	const plans: FramePlan[] = [], round = Math.tan( Math.PI / n ), middle = ( shares.length - 1 ) / 2, sized = ( k: number, tall: number ) => part ? oldHall( part, steps[ Math.min( k, steps.length - 1 ) ] ) : greatHall( tall / 62, 3 );
	const baysOf = ( wide: number ) => Array.from( { length: n }, () => shares.map( ( s ) => s * wide ) ), one = Array.from( { length: n }, () => shares.map( () => 1 ) ), corner = swept ? sweptBy( sized( 0, high ), 0, swept ) : part ? { out: 6 * part, up: 24 * part } : { out: 0.08, up: 0.3 };
	let tall = high, wide = side;
	for ( let k = 0; k < storeys; k ++ ) {

		const h = sized( k, tall ), next = wide * narrower, last = k === storeys - 1, deep = wide / 2 / round, inset = ( wide - next ) / 2 / round, step = last ? deep / 3 : inset + 0.2, first = h.brackets!.reach;
		const plan: FramePlan = {
			...h, corners: ringOf( n, wide ), bays: baysOf( wide ), posts: { high: tall, radius: h.posts.radius * 0.8, lean: 0 }, brackets: { ...h.brackets!, between: one },
			steps: [ [ first, 0.5 * first ], ...stepped( step, last ? [ 0.6, 0.8, 1.1 ] : [ 0.55 ] ) ], eave: { out: eave ?? ( part ? h.out : 0.36 * tall ), flatter: { share: 1 / 3, slope: 0.32 } }, closing: last ? { as: 'hips' } : { as: 'skirt', upto: inset }, crest: last && spire ? { as: 'spire', high: spire } : undefined, sweep: { ...corner, reach: last ? step : inset + 0.15 },
			floor: k ? BARE : { high: 1.2, out: 1.8, steps: { count: 8, tread: 0.3, bays: [ middle ] } },
			// (behind a gallery the lowest is walled, with a door before and behind)
			fills: Array.from( { length: n }, ( _, i ) => shares.map( ( _s, j ): Fill => fill ?? ( around && ! k ? i % ( n / 2 ) || j !== middle ? 'wall' : 'leaves' : j !== middle || i % 2 && ! middle ? 'window' : 'leaves' ) ) ), wall: { thick: 0.4, out: 0.2, sill: 0.9 },
		};
		if ( k && decks ) plans.push( deck( lighter( plan, part, 2 ), { high: 0.45, out: part ? 1.5 : 0.28 * tall, rail: 0.95 } ) );
		plans.push( plan );
		tall = k ? tall * lower : above;
		wide = next;

	}
	if ( ! around ) return stacked( plans );
	// (the posts of the first storey go up through the gallery's roof)
	const [ first, ...rest ] = plans, h = sized( 0, high ), reach = h.brackets!.reach, edge = side + 2 * around * round, rise = h.brackets!.high + 0.6 * around + 0.9;
	const skirt: FramePlan = { ...first, corners: ringOf( n, edge ), bays: baysOf( side ).map( ( line ) => wider( line, around * round ) ), brackets: { ...first.brackets!, between: one.map( ( line ) => wider( line, 0 ) ) }, steps: [ [ reach, 0.5 * reach ], [ around, 0.55 * around ] ], closing: { as: 'skirt', upto: around }, sweep: { ...corner, reach: around }, fills: Array.from( { length: n }, () => all( shares.length + 2, 'open' ) ), floor: { ...first.floor, steps: first.floor.steps && { ...first.floor.steps, bays: [ middle + 1 ] } } };
	return together( frameOf( skirt ), stacked( [ { ...first, posts: { ...first.posts, high: high + rise }, band: high, floor: { ...first.floor, steps: undefined, bare: true } }, ...rest ] ) );

}

/** A pavilion of two storeys and more: under a skirt, a deck to walk on, over it the same frame again a little smaller, under the roof it is told. `twice`: the top storey has a second eave under that roof, so far within the first. */
export function storeyed( sets: readonly number[], side: readonly number[], closing: FramePlan[ 'closing' ], { storeys = 2, inset = 0.35, decks = true, skirts = true, twice = 0, ...of }: Hall & { storeys?: number; inset?: number; decks?: boolean; skirts?: boolean; twice?: number } = {} ): Skeleton {

	const plans: FramePlan[] = [], full = palaceHall( sets, side, closing, { mouth: 0.06, ...of } ), within = ( by: number ) => inBays( ...[ full.bays[ 0 ], full.bays[ 1 ] ].map( ( line ) => line.map( ( b ) => b * ( 1 - 2 * by / sum( line ) ) ) ) as [ number[], number[] ] );
	const skirt = ( plan: FramePlan, upto: number ): FramePlan => ( { ...plan, closing: { as: 'skirt', upto }, sweep: { ...full.sweep!, reach: upto + 0.2 } } );
	for ( let k = 0; k < storeys; k ++ ) {

		const last = k === storeys - 1, plan: FramePlan = { ...full, ...within( k * inset ), posts: { ...full.posts, high: full.posts.high * ( k ? 0.82 : 1 ) }, floor: k ? BARE : full.floor };
		if ( k && decks ) plans.push( deck( lighter( plan, of.part, ( of.steps ?? 2 ) - 1 ) ) );
		plans.push( last ? twice ? skirt( plan, twice ) : plan : skirts ? skirt( plan, inset ) : { ...plan, closing: { as: 'floor', out: 0.1, thick: 0.14 }, brackets: undefined } );

	}
	// (what is seen of the posts between two eaves is a board's height)
	if ( twice ) plans.push( { ...full, ...within( ( storeys - 1 ) * inset + twice ), posts: { ...full.posts, high: 0.5, lean: 0 }, floor: BARE, fills: full.bays.map( ( line ) => all( line.length, 'wall' ) ) } );
	return stacked( plans );

}

/** Before which side of a hall, the front first and then to the right; how wide it is and how far it stands out, in sets of brackets; what its three open sides are filled with. */
export interface Porch { side: 0 | 1 | 2 | 3; wide: number; out: number; fill?: Fill }
/** A porch whose gable looks away from the hall: its line begins at its own front and goes on to under the hall's roof. */
function porchOf( hall: FramePlan, { side, wide, out, fill = 'open' }: Porch, of: Hall, inward = 0.45 ): FramePlan {

	const a = sizesOf( of ).apart, half = sum( hall.bays[ side ? side - 1 : 1 ] ) / 2, long = out * a + inward * 2 * half, porch = palaceHall( [ Math.round( long / a ) ], [ wide ], { as: 'both', upto: 0.5, over: 0.12 }, { ...of, tiers: 5, rise: undefined } ), far = half + out * a - long / 2;
	const plan: FramePlan = { ...porch, ...inBays( [ long ], [ wide * a ] ), posts: hall.posts, fills: [ [ 'open' ], [ fill ], [ 'open' ], [ 'open' ] ], floor: { ...hall.floor, steps: undefined } };
	return moved( plan, side === 1 ? far : side === 3 ? - far : 0, side === 0 ? far : side === 2 ? - far : 0, [ 3, 0, 1, 2 ][ side ] );

}

/** A hall with two eaves: a gallery `around` it under a skirt, and the hall's own posts going up through that to its roof. `walled`: the walls stand in the outer ring, not in the hall's own; `porches`: before which of its sides one stands, how wide and how far out, in sets. */
export function twoEaves( sets: readonly number[], side: readonly number[], closing: FramePlan[ 'closing' ], { around = 2, walled = false, porches = [], ...of }: Hall & { around?: number; walled?: boolean; porches?: readonly Porch[] } = {} ): Skeleton {

	const h = sizesOf( of ), hall = palaceHall( sets, side, closing, of ), ring = around * h.apart, high = hall.posts.high, out = inBays( wider( hall.bays[ 0 ], ring ), wider( hall.bays[ 1 ], ring ) ), first = hall.brackets!.reach, open = out.bays.map( ( line ) => all( line.length, 'open' ) );
	// (walls without a window all round, and a door in the middle of the front and wherever there is a porch)
	const between = setsIn( h, [ sets, side, sets, side ].map( ( line ) => wider( line, around ) ) ), fills = out.bays.map( ( line, i ) => line.map( ( _, k ): Fill => ( ! i || porches.some( ( p ) => p.side === i ) ) && k === ( line.length - 1 ) / 2 ? 'leaves' : 'wall' ) );
	const skirt: FramePlan = { ...hall, ...out, brackets: { ...hall.brackets!, between }, steps: [ [ first, 0.5 * first ], [ ring, 0.55 * ring ] ], closing: { as: 'skirt', upto: ring }, sweep: { ...h.swept, reach: ring }, fills: walled ? fills : open, floor: { ...hall.floor, steps: hall.floor.steps && { ...hall.floor.steps, bays: hall.floor.steps.bays.map( ( b ) => b + 1 ) } } };
	const rise = hall.brackets!.high + 0.6 * ring + 1.2, inner: FramePlan = { ...hall, posts: { ...hall.posts, high: high + rise, lean: 0 }, band: high, floor: { ...hall.floor, steps: undefined, bare: true }, fills: walled ? hall.fills.map( ( line ) => all( line.length, 'open' ) ) : hall.fills };
	if ( ! porches.length ) return together( frameOf( skirt ), frameOf( inner ) );
	return together( married( frameOf( { ...skirt, floor: { ...skirt.floor, steps: undefined } } ), ...porches.map( ( one ) => frameOf( porchOf( skirt, one, of ) ) ) ), frameOf( inner ) );

}

/** A house of the south-west on stilts: nothing below but posts, a gallery with a rail in front, the roof with its gables cut by hips. `slopes`: of the roof, from the eave up; `storeys`: how many there are over the posts. */
export function stilts( bays: readonly number[], deep: readonly number[], { under = 2.4, out = 1.1, storeys = 1, slopes = [ 0.5, 0.56, 0.64 ], closing = { as: 'both', upto: 1, over: 0.3 } }: { under?: number; out?: number; storeys?: number; slopes?: readonly number[]; closing?: FramePlan[ 'closing' ] } = {} ): Skeleton {

	const h = smallHouse( bays[ 0 ], 0.72 ), line = inBays( bays, deep ), half = sum( deep ) / 2, open = line.bays.map( ( l ) => all( l.length, 'open' ) ), boards: Fill = 'wall';
	const base = { ...h, ...line, posts: { ...h.posts, lean: 0 }, beam: { high: 0.24, wide: 0.16 }, wall: { thick: 0.06, out: 0.03, sill: 0.8 } };
	const fills = [ bays.map( ( _, i ): Fill => i % 2 ? 'boards' : 'window' ), all( deep.length, boards ), all( bays.length, boards ), all( deep.length, boards ) ], floored = { ...base, seat: 0.24, steps: [], eave: { out: 0 }, closing: { as: 'floor', out, thick: 0.05, rail: 0.95 }, floor: BARE } as const;
	const house = stacked( [
		{ ...floored, posts: { ...base.posts, high: under }, fills: open },
		...Array.from( { length: storeys - 1 }, (): FramePlan => ( { ...floored, posts: { ...base.posts, high: 0.92 * base.posts.high }, fills } ) ),
		{ ...base, through: true, steps: stepped( half / slopes.length, slopes ), eave: { out: out + 0.35 }, closing, sweep: { out: 0, up: 0, reach: 0 }, rafter: 0.06, cover: 0.09, fills, floor: BARE },
	] );
	// (nothing hangs between the posts it stands on)
	return { ...house, bays: house.bays.map( ( b ) => b.fill === 'open' && b.from[ 1 ] < 0.1 ? { ...b, of: 'under' } : b ) };

}

/** Two ridges that cross: a hall with a gable to every side, as over the corner of a palace's wall. `open`: it has a wall behind only, as a stage has. */
export function crossed( front: number, { mouth = 0.055, open: stage = false }: { mouth?: number; open?: boolean } = {} ): Skeleton {

	const one = palaceHall( [ front - 2, front, front - 2 ], [ front ], { as: 'both', upto: 0.6, over: 0.15 }, { mouth, tiers: 5 } ), open = { ...one, fills: one.fills.map( ( line ) => all( line.length, 'open' ) ) }, two = moved( open, 0, 0, 1 );
	const fills = stage ? one.fills.map( ( line, i ) => i === 2 ? line : all( line.length, 'open' ) ) : one.fills;
	return married( frameOf( { ...one, fills, floor: { ...one.floor, steps: undefined } } ), frameOf( { ...two, floor: { ...two.floor, steps: undefined } } ) );

}

/** A hall with a porch before it, whose gable looks to the front: its roof runs into the hall's. */
export function porched( sets: readonly number[], side: readonly number[], { mouth = 0.07, porches = [ { side: 0, wide: sets[ Math.floor( sets.length / 2 ) ], out: 4 } ] }: { mouth?: number; porches?: readonly Porch[] } = {} ): Skeleton {

	const hall = palaceHall( sets, side, { as: 'both', upto: 0.6, over: 0.15 }, { mouth } );
	return married( frameOf( { ...hall, floor: { ...hall.floor, steps: undefined } } ), ...porches.map( ( one ) => frameOf( porchOf( hall, one, { mouth } ) ) ) );

}

/** The outline of a square with an arm out of the middle of each side, so wide, each so far; its sides turn by turn: an arm's front, its side, what is seen of the square before the corner and after it, the next arm's side. */
const crossOf = ( core: number, wide: number, outs: readonly number[] ): Corner[] => outs.flatMap( ( out, i ): Corner[] => {

	const c = core / 2, a = wide / 2, turn = ( [ x, z ]: Corner ): Corner => { for ( let k = 0; k < i; k ++ ) [ x, z ] = [ z, - x ]; return [ x, z ]; };
	return ( [ [ - a, c + out ], [ a, c + out ], [ a, c ], [ c, c ], [ c, a ] ] as const ).map( turn );

} );
/** The tower on the corner of a palace's wall: a square with an arm to every side, three eaves over one another. The lowest runs round all of it, at the second each arm has a gable of its own, and at the top two ridges cross. All of it in sets of brackets. */
export function cornerTower( core = 13, wide = 9, outs: readonly [ number, number, number, number ] = [ 5, 2.5, 2.5, 5 ], { mouth = 0.055, inset = 1.2 }: { mouth?: number; inset?: number } = {} ): Skeleton {

	const h = greatHall( mouth, 5 ), a = h.apart, r = inset * a, { high } = h.posts, rise = h.brackets!.high + 0.6 * r + 0.9, first = h.brackets!.reach, setsIn = ( line: readonly number[] ) => line.map( ( b ) => Math.max( 0, Math.round( b / a ) - 1 ) );
	const corners = crossOf( core * a, wide * a, outs.map( ( o ) => o * a ) ), third = wide * a / 3, bays = corners.map( ( [ x, z ], i ) => { const [ u, v ] = corners[ ( i + 1 ) % corners.length ], l = Math.hypot( u - x, v - z ); return i % 5 ? [ l ] : [ third, third, third ]; } );
	const skirt: FramePlan = {
		...h, corners, bays, brackets: { ...h.brackets!, between: bays.map( setsIn ) }, steps: [ [ first, 0.5 * first ], [ r, 0.55 * r ] ], eave: { out: h.out, flatter: { share: 1 / 3, slope: 0.32 } }, closing: { as: 'skirt', upto: r }, sweep: sweptBy( h, r ),
		floor: { high: h.ground, out: h.apron }, fills: bays.map( ( _, i ): Fill[] => i % 5 ? [ i % 5 === 1 || i % 5 === 4 ? 'window' : 'wall' ] : [ 'window', 'leaves', 'window' ] ), wall: { thick: 0.5, out: 0.28, sill: 1 },
	};
	const upper = ( k: number, closing: FramePlan[ 'closing' ] ): FramePlan => { const plan = palaceHall( [ core - 2 * inset * k ], [ core - 2 * inset * k ], closing, { mouth } ); return { ...plan, posts: { ...h.posts, high: high + k * rise, lean: 0 }, band: high + ( k - 1 ) * rise, floor: { high: h.ground, out: 0, bare: true }, fills: [ [ 'open' ], [ 'open' ], [ 'open' ], [ 'open' ] ] }; };
	const middle = { ...upper( 1, { as: 'skirt', upto: r } ), steps: skirt.steps, sweep: skirt.sweep }, arms = outs.map( ( out, i ) => porchOf( middle, { side: ( i % 4 ) as Porch[ 'side' ], wide: wide - 2 * inset, out }, { mouth }, 0.2 ) ).map( ( plan ): FramePlan => ( { ...plan, band: middle.band, floor: middle.floor } ) );
	const top = upper( 2, { as: 'both', upto: 0.6, over: 0.15 } ), other = moved( top, 0, 0, 1 );
	return together( frameOf( skirt ), married( frameOf( middle ), ...arms.map( ( plan ) => frameOf( plan ) ) ), married( frameOf( { ...top, crest: { as: 'knob', high: 1.6 * a } } ), frameOf( other ) ) );

}

/** A covered walk that turns: two of them with hips at the corner, met. */
export function cornerWalk( front: number, side: number, { bay = 3, deep = 2.6 }: { bay?: number; deep?: number } = {} ): Skeleton {

	const h = smallHouse( bay, 0.85 ), one = ( n: number, closing: FramePlan[ 'closing' ] ): FramePlan => ( { ...h, ...inBays( Array.from( { length: n }, () => bay ), [ deep ] ), steps: stepped( deep / 4, [ 0.5, 0.7 ] ), eave: { out: h.out, flatter: { share: 1 / 3, slope: 0.32 } }, closing, floor: { high: 0.3, out: h.apron }, fills: [ all( n, 'seat' ), [ 'open' ], all( n, 'seat' ), [ 'open' ] ], wall: { thick: 0.3, out: 0.1 } } );
	const long = front * bay, along = side * bay;
	return married( frameOf( moved( one( front, { as: 'hips' } ), 0, 0 ) ), frameOf( moved( one( side, { as: 'hips' } ), long / 2 - deep / 2, along / 2 - deep / 2, 1 ) ) );

}

/** A hall round a point, or with `n` sides up to nine, its eaves one over the other, each ring of posts inside the last; the top one goes up to a point. `drum`: how much of a ring's posts is seen over the roof below; `slopes`: of the top roof, from the eave up; `fill`: between the outer posts, but for the front of a hall whose sides are open; `ground`: how high it stands. */
export function roundHall( n: number, radius: number, eaves: number, { mouth = 0.08, step = 0.24, drum = 1.1, slopes = [ 0.5, 0.6, 0.75, 1 ], fill = 'leaves', ground = 1.2, swept }: { swept?: Swept; mouth?: number; step?: number; drum?: number; slopes?: readonly number[]; fill?: Fill; ground?: number } = {} ): Skeleton {

	const h = greatHall( mouth, 5 ), first = h.brackets!.reach, parts: Skeleton[] = [], round = n > 9, inner = radius * step * Math.cos( Math.PI / n ), count = Math.max( 1, Math.round( ground / 0.14 ) );
	let high = h.posts.high, below = 0;
	for ( let k = 0; k < eaves; k ++ ) {

		const R = radius * ( 1 - k * step ), side = 2 * R * Math.sin( Math.PI / n ), last = k === eaves - 1, deep = R * Math.cos( Math.PI / n );
		const plan: FramePlan = {
			...h, corners: ringOf( n, side ), bays: Array.from( { length: n }, () => [ side ] ), posts: { high, radius: h.posts.radius, lean: 0 }, brackets: { ...h.brackets!, between: Array.from( { length: n }, () => [ Math.max( 1, Math.round( side / h.apart ) - 1 ) ] ) },
			steps: [ [ first, 0.5 * first ], ...last ? stepped( deep / slopes.length, slopes ) : [ [ inner, 0.55 * inner ] as const ] ], eave: { out: h.out, flatter: { share: 1 / 3, slope: 0.32 } }, closing: round ? { as: 'cone' } : last ? { as: 'hips' } : { as: 'skirt', upto: inner }, sweep: round ? undefined : sweptBy( h, last ? deep / slopes.length : inner, swept ), crest: last ? { as: 'knob', high: Math.max( 0.69, 0.25 * radius ) } : undefined,
			floor: k ? { high: ground, out: 0, bare: true } : { high: ground, out: h.apron, steps: { count, tread: 0.32, bays: [ 0 ] } }, band: k ? below : undefined,
			fills: Array.from( { length: n }, ( _, i ): Fill[] => [ k || fill === 'seat' && ! i ? 'open' : fill ] ), wall: { thick: 0.4, out: 0.2, sill: 0.9 },
		}, one = frameOf( plan );
		// (a round skirt stops where the next ring of posts stands)
		if ( round && ! last ) one.roofs = one.roofs.map( ( r ) => ( { ...r, closing: 'skirt', sides: r.sides.map( ( s ) => ( { ...s, top: inner } ) ), purlins: r.purlins.filter( ( d ) => d <= inner + 0.01 ) } ) );
		parts.push( one );
		below = high;
		high += h.brackets!.high + 0.62 * inner + drum;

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
