// Houses to live in, to drink tea in and to stay the night in: a merchant's house on its street, the great steep roof
// of a mountain village, a hut for four guests, a house of many blocks along a garden, an inn of three storeys.
//
// All of them are the one frame of thin square posts ( Frames.ts ), with paper, boards or clay between them.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type Fill, type FramePlan, type Skeleton, bones, frameOf, married, moved, rectangle, roofOver, skeletonsTogether as together, widened } from '../../../../packages/render/building.ts';
import { railAt } from '../china/Gates.ts';
import { type Opened, opened, pierced } from '../china/Works.ts';
import { gabledOn } from './Castles.ts';
import { DOOR, KEN, bays, filled, home, onPosts, piled, roofAt } from './Frames.ts';
import { gable } from './Gables.ts';

const sum = ( of: readonly number[] ) => of.reduce( ( a, b ) => a + b, 0 ), FLAT = { out: 0, up: 0, reach: 0 }, STILL = { corner: 0, over: 1 };

/** A small roof of one side against a wall: from the one place on it to the other, seen from outside left to right, `out` metres deep. */
export function pent( [ x, z ]: Corner, [ u, v ]: Corner, high: number, { out = 1.1, pitch = 3.5, over = 0.12, laid = 0.09, of }: { out?: number; pitch?: number; over?: number; laid?: number; of?: string } = {} ): Skeleton {

	const l = Math.hypot( u - x, v - z ), d = [ ( u - x ) / l, ( v - z ) / l ], back = 0.12, ring: Corner[] = [ [ x, z ], [ u, v ], [ u + d[ 1 ] * back, v - d[ 0 ] * back ], [ x + d[ 1 ] * back, z - d[ 0 ] * back ] ], k = pitch / 10;
	return bones( { roofs: [ { of, sides: roofOver( ring, high, [ [ - out, - out * k ], [ - 0.5 * out, - 0.5 * out * k ], [ back, back * k ] ], { as: 'lean', over }, FLAT, STILL ).map( ( s ) => ( { ...s, single: true } ) ), closing: 'lean', purlins: [ - out + 0.15, 0 ], rafter: 0.045, thick: 0.045 + laid } ] } );

}

export interface Town {
	/** how high the ground floor is, and the walls over it: under 2 m it is only a loft, with a window of plaster bars; how deep the house is, bays */
	low?: number; up?: number; deep?: number; pitch?: number;
	/** what each bay of the front is, half a ken wide each */
	front?: readonly Fill[];
	/** a rail before the upper windows, as where guests sit */
	rail?: boolean;
}
/** A merchant's house on its street: lattices below and a door beside them, a small roof over them all along, a low loft with a window behind bars of plaster, or a room for guests, the roof falling to the street. */
export function townhouse( { low = 2.95, up = 1.75, deep = 5, pitch = 4.5, front = [ 'window', 'window', 'window', 'window', 'leaves', 'window' ], rail = false }: Town = {} ): Skeleton {

	const half = KEN.capital / 2, line = bays( front.length, half ), side = bays( deep, KEN.capital ), wide = sum( line ), z = sum( side ) / 2, loft = up < 2.2, shut = [ filled( side.length, 'wall' ), filled( front.length, 'wall' ), filled( side.length, 'wall' ) ];
	const below = { ...home( line, side, { high: low, floor: 0.12, closing: { as: 'floor', out: 0, thick: 0.1 }, fills: [ front, ...shut ], post: 0.12 } ) }, above = home( line, side, { high: up, floor: 0, pitch, eave: 0.95, plain: loft, closing: { as: 'gables', over: 0.12 }, fills: [ filled( front.length, loft ? 'wall' : 'window' ), ...shut ] } );
	const { house, floors } = piled( [ { ...below, wall: { ...below.wall, sill: 0.45 } }, { ...above, wall: { ...above.wall, sill: 0.4, ...loft && { thick: 0.14, out: 0.1 } } } ] ), y = floors[ 1 ];
	const seen = loft ? pierced( house, ( wall, long ): Opened[] => wall.out[ 2 ] > 0.5 && wall.as === 'wall' && wall.from[ 1 ] > 1 ? [ { at: long * 0.5, wide: 0.62 * long, foot: 0.5, head: 1.15, fill: 'window' } ] : [] ) : house;
	return together( { ...seen, bays: seen.bays.map( ( b ) => loft && b.from[ 1 ] > 1 ? { ...b, of: 'bars' } : b.fill === 'window' && b.from[ 1 ] < 1 ? { ...b, of: 'street' } : b ) }, pent( [ - wide / 2, z ], [ wide / 2, z ], y - 0.18 ), bones( rail ? { rails: [ railAt( [ [ - wide / 2, z + 0.22 ], [ wide / 2, z + 0.22 ] ], y + 0.05, 0.75 ) ] } : {} ) );

}
/** Houses side by side along a street, wall to wall. */
export function row( houses: readonly Town[] ): Skeleton {

	const wide = houses.map( ( h ) => ( h.front?.length ?? 6 ) * KEN.capital / 2 + 0.16 ), whole = sum( wide ), deep = Math.max( ...houses.map( ( h ) => h.deep ?? 5 ) );
	let x = - whole / 2;
	// (their fronts stand in one line)
	return together( ...houses.map( ( h, i ) => { const at = x + wide[ i ] / 2; x += wide[ i ]; return moved( townhouse( h ), [ at, 0, ( deep - ( h.deep ?? 5 ) ) * KEN.capital / 2 ] ); } ) );

}

/** A house of a mountain village under a roof as steep as praying hands: one floor to live on, and in the roof two to four lofts where the light comes in through the gables. */
export function steepHouse( front: readonly number[], side: readonly number[], { high = 2.75, pitch = 17, laid = 0.6, over = 1.15, loft = 2.35 }: { high?: number; pitch?: number; laid?: number; over?: number; loft?: number } = {} ): Skeleton {

	const n = front.length, plan = home( front, side, { high, floor: 0.45, pitch, eave: 0.75, laid, post: 0.2, wall: 0.06, plain: true, closing: { as: 'gables', over }, fills: [ front.map( ( _, i ): Fill => i === Math.floor( n * 0.6 ) ? 'boards' : i % 3 === 1 ? 'wall' : 'leaves' ), filled( side.length, 'wall' ), front.map( ( _, i ): Fill => i % 3 ? 'wall' : 'leaves' ), filled( side.length, 'wall' ) ] } ), house = frameOf( { ...plan, band: DOOR + 0.12 } ), deep = sum( side ), rise = deep / 2 * pitch / 10, foot = 0.45 + high + 0.2, lofts: number[] = [];
	for ( let y = foot; y < foot + rise - 1.7; y += loft ) lofts.push( y );
	// (each loft has a row of windows in either gable, as many as there is room for between the rafters)
	const lit = pierced( house, ( wall, long ): Opened[] => wall.as !== 'gable' ? [] : [ ...lofts.flatMap( ( y ): Opened[] => { const half = ( foot + rise - y - 1.45 ) / ( pitch / 10 ) - 0.35, count = Math.max( 0, Math.floor( ( 2 * half + 0.35 ) / 1.6 ) ); return Array.from( { length: count }, ( _, i ): Opened => ( { at: long / 2 + ( i - ( count - 1 ) / 2 ) * 1.6, wide: 1.2, foot: y - 0.1, head: y + 0.98, fill: 'window' } ) ); } ), ...[ 0.18, 0.4, 0.62, 0.84 ].map( ( t ): Opened => ( { at: long * t, wide: 1.5, foot: 0.3, head: 0.3 + 1.6, fill: 'window' } ) ) ] );
	// (logs through the straw just under the ridge hold down what lies on it)
	const x = sum( front ) / 2, z = deep / 2, crown = foot + rise + 0.35, logs = Math.round( 2 * x / 1.9 ), held = Array.from( { length: logs }, ( _, i ) => ( i + 0.5 ) * 2 * x / logs - x ).map( ( u ) => ( { as: 'beam' as const, of: 'ridge', from: [ u, crown, - 0.62 ] as Vec, to: [ u, crown, 0.62 ] as Vec, high: 0.13, wide: 0.13, round: true } ) ), eaves = [ 1, - 1 ].map( ( e ) => pent( [ e * x, e * z ], [ e * x, - e * z ], 3.05, { out: 1.25, pitch: 4, laid: 0.2, of: 'pent' } ) );
	return together( { ...lit, bays: lit.bays.map( ( b ) => Math.abs( b.out[ 0 ] ) > 0.5 ? { ...b, of: 'gable' } : b ), floors: [ ...lit.floors, ...lofts.map( ( y ) => { const w = deep - 2 * Math.max( 0, ( y - foot ) / ( pitch / 10 ) ) - 0.7; return { as: 'floor' as const, corners: rectangle( 2 * x - 0.3, w ), holes: [], top: y, thick: 0.08, way: [ 1, 0, 0 ] as Vec }; } ) ] }, bones( { bars: held } ), ...eaves );

}

/** A hut to drink tea in: a few mats under a roof whose gable looks at the guest, one low eave across the whole front, and at its left a corner left open to take the shoes off in, behind a wall with a round window. The guest's door is in the side of that corner, and so low that one has to kneel. `front`: that wall, the way in, and the two bays of the room. */
export function teaHut( { front = [ 1, 1.2, 1.55, 1.5 ], deep = 4.5, high = 1.95, pitch = 5, back = 1.35 }: { front?: readonly [ number, number, number, number ]; deep?: number; high?: number; pitch?: number; back?: number } = {} ): Skeleton {

	const wide = sum( front ), floor = 0.12, z = deep / 2, x = - wide / 2, inner = x + front[ 0 ] + front[ 1 ], T = 0.07, shut = filled( 3, 'wall' );
	const plan = home( bays( 3, deep / 3 ), front, { high, floor, pitch, eave: 0.8, laid: 0.07, post: 0.1, plain: true, wall: T, closing: { as: 'both', upto: 0.5, over: 0.3 }, fills: [ shut, [ 'wall', 'open', 'wall', 'wall' ], shut, filled( 4, 'wall' ) ] } ), room = moved( frameOf( plan ), [ 0, 0, 0 ], - Math.PI / 2 );
	// ---- the front: a round window, slats before paper in the wide one, a small lattice in the last; one more round the corner to the right
	const seen: ReadonlyArray<Opened> = [ { at: x + 0.5 * front[ 0 ], wide: 0.62, foot: 1.01, head: 1.63, fill: 'window' }, { at: inner + 0.5 * front[ 2 ], wide: 0.92 * front[ 2 ], foot: 1.02, head: 1.78, fill: 'window' }, { at: - x - 0.55 * front[ 3 ], wide: 0.66, foot: 1.1, head: 1.74, fill: 'window' } ];
	const lit = pierced( room, ( wall, long ): Opened[] => {

		const { as, from: [ a ], to: [ b ], out } = wall;
		if ( as !== 'gable' && as !== 'wall' ) return [];
		if ( out[ 2 ] > 0.5 ) return seen.filter( ( { at } ) => at > a && at < b ).map( ( o ) => ( { ...o, at: o.at - a } ) );
		return out[ 0 ] > 0.5 ? [ { at: 0.32 * long, wide: 0.8, foot: 0.7, head: 1.6, fill: 'window' } ] : [];

	} );
	const top = ( long: number ) => [ [ 0, high - 0.05 ], [ long, high - 0.05 ] ] as const, ground = floor;
	const own = [
		opened( { as: 'wall', from: [ x, ground, z - back ], to: [ inner, ground, z - back ], thick: T, head: [ ...top( inner - x ) ], out: [ 0, 0, 1 ] }, [ { at: front[ 0 ] + front[ 1 ] / 2 - 0.02, wide: front[ 1 ] - 0.1, foot: 0.42, head: 1.74, fill: 'leaves' } ] ),
		opened( { as: 'wall', from: [ inner, ground, z - back ], to: [ inner, ground, z ], thick: T, head: [ ...top( back ) ], out: [ - 1, 0, 0 ] }, [ { at: back / 2, wide: 0.66, foot: 0.4, head: 1.07, fill: 'boards' } ] ),
	];
	// ---- a board along the foot of the front, a stone to step on before the way in
	const foot: Skeleton[ 'bars' ] = [ { as: 'beam', from: [ inner + 0.05, floor + 0.16, z + 0.045 ], to: [ - x - 0.05, floor + 0.16, z + 0.045 ], high: 0.3, wide: 0.025 } ], step = ( u: number, w: number, a: number, l: number, h: number ) => ( { of: 'stone', corners: [ [ u - w / 2, a + l ], [ u + w / 2, a + l ], [ u + w / 2, a ], [ u - w / 2, a ] ] as Corner[], foot: 0, high: h } );
	const named = [ 'round', 'street' ];
	return together( { ...lit, bays: lit.bays.map( ( b ) => { const at = ( b.from[ 0 ] + b.to[ 0 ] ) / 2, k = b.fill === 'window' && b.out[ 2 ] > 0.5 ? seen.findIndex( ( o ) => Math.abs( o.at - at ) < 0.1 ) : - 1; return named[ k ] ? { ...b, of: named[ k ] } : b; } ) }, ...own.map( ( o ) => bones( o ) ), bones( { bars: foot, grounds: [ step( inner - front[ 1 ] / 2, 0.8, z - back + 0.12, 0.45, 0.3 ), step( inner - 0.35, 1.1, z + 0.5, 0.7, 0.1 ), step( inner - 0.9, 0.8, z + 1.35, 0.6, 0.06 ), step( inner - 0.1, 0.75, z + 2.05, 0.6, 0.05 ) ] } ) );

}

export interface Block { /** where its middle stands, how many bays it is wide and deep; which way its ridge goes */ at: Corner; front: number; side: number; across?: boolean }
/** A gentleman's house along his garden: blocks that stand one behind the other's shoulder, each open to the garden by doors of paper and a walk of boards, their roofs running into each other. The floor lies high, on thin posts. */
export function gardenHouse( blocks: readonly Block[], { ken = KEN.capital, floor = 1.15, high = 2.85, pitch = 5, eave = 1.35, walk = 1.1 }: { ken?: number; floor?: number; high?: number; pitch?: number; eave?: number; walk?: number } = {} ): Skeleton {

	const one = ( { at: [ x, z ], front, side, across = false }: Block ): Skeleton => {

		const [ n, m ] = across ? [ side, front ] : [ front, side ], paper = ( k: number ): Fill[] => filled( k, 'leaves' ), end = ( k: number ): Fill[] => Array.from( { length: k }, ( _, i ) => i === 0 ? 'leaves' : 'wall' );
		const plan = home( bays( n, ken ), bays( m, ken ), { floor, high, pitch, hollow: - 0.12, eave, laid: 0.09, post: 0.13, closing: { as: 'both', upto: 1.05, over: 0.3 }, fills: across ? [ paper( n ), paper( m ), [ ...end( n ) ].reverse(), paper( m ) ] : [ paper( n ), end( m ), filled( n, 'wall' ), [ ...end( m ) ].reverse() ] } );
		return moved( onPosts( frameOf( plan ) ), [ x, 0, z ], across ? - Math.PI / 2 : 0 );

	};
	const house = married( ...blocks.map( one ) );
	// ---- the walk before each, on short posts
	const walks = blocks.map( ( { at: [ x, z ], front, side } ) => { const w = front * ken / 2, d = side * ken / 2, y = floor - 0.06; return bones( { floors: [ { as: 'floor', of: 'walk', corners: [ [ x - w - 0.1, z + d + walk ], [ x + w + 0.1, z + d + walk ], [ x + w + 0.1, z + d + 0.1 ], [ x - w - 0.1, z + d + 0.1 ] ], holes: [], top: y, thick: 0.07, way: [ 1, 0, 0 ] } ], posts: Array.from( { length: front + 1 }, ( _, i ) => ( { foot: [ x - w + i * ken, 0, z + d + walk - 0.12 ] as Vec, head: [ x - w + i * ken, y - 0.07, z + d + walk - 0.12 ] as Vec, radius: 0.055, corner: false } ) ) } ); } );
	// ---- what is seen under the floor: a low white wall, a little behind the posts
	const low = blocks.map( ( { at: [ x, z ], front, side } ) => { const [ a, b, c, d ] = rectangle( front * ken - 0.36, side * ken - 0.36 ).map( ( [ u, v ] ): Vec => [ x + u, 0, z + v ] ), wall = ( from: Vec, to: Vec, out: Vec ) => ( { as: 'wall' as const, from, to, thick: 0.08, head: [ [ 0, floor - 0.16 ], [ Math.hypot( to[ 0 ] - from[ 0 ], to[ 2 ] - from[ 2 ] ), floor - 0.16 ] ] as const, out } ); return bones( { walls: [ wall( a, b, [ 0, 0, 1 ] ), wall( b, c, [ 1, 0, 0 ] ), wall( c, d, [ 0, 0, - 1 ] ), wall( d, a, [ - 1, 0, 0 ] ) ] } ); } );
	return together( house, ...walks, ...low );

}

/** An inn or a bath-house of several storeys: every storey open all round by sliding doors behind a rail, with a small roof over it, the door under one great curved gable, a low block beside it, and a turret with a drum on the ridge. */
export function inn( front: number, side: number, { ken = KEN.middle, storeys = 3, high = 2.7, first = 3.1, pitch = 5, porch = 2.4, turret = 1.9, wing = 0 }: { ken?: number; storeys?: number; high?: number; first?: number; pitch?: number; porch?: number; turret?: number; /** a block of one storey that stands so far out before the right half of the front, its gable to the street; 0: none */ wing?: number } = {} ): Skeleton {

	const mid = Math.floor( ( front - 1 ) / 2 ), inset = 0.55, plans = Array.from( { length: storeys }, ( _, k ): FramePlan => {

		const last = k === storeys - 1, w = front * ken - 2 * inset * k, d = side * ken - 2 * inset * k, fills: Fill[][] = [ Array.from( { length: front }, ( _u, i ): Fill => k ? 'leaves' : i === mid || i === front - 1 - mid ? 'leaves' : 'window' ), Array.from( { length: side }, ( _u, i ): Fill => k && i < side - 1 ? 'leaves' : i % 2 ? 'wall' : 'window' ), filled( front, 'wall' ), Array.from( { length: side }, ( _u, i ): Fill => i % 2 ? 'wall' : 'window' ) ];
		return { ...home( bays( front, w / front ), bays( side, d / side ), { high: k ? high : first, floor: k ? 0 : 0.45, pitch, hollow: 0.08, eave: last ? 1.2 : 1, laid: 0.12, post: 0.15, closing: last ? { as: 'both', upto: 1.2, over: 0.35 } : { as: 'skirt', upto: inset }, fills } ), sweep: { out: 0.03, up: 0.1, reach: last ? 1 : inset + 0.1 } };

	} );
	const { house, floors, eaves } = piled( plans ), rails = floors.slice( 1 ).map( ( y, k ) => railAt( widened( rectangle( front * ken - 2 * inset * ( k + 1 ), side * ken - 2 * inset * ( k + 1 ) ), 0.3 ), y + 0.1, 0.72, { closed: true } ) );
	// ---- the porch: two posts far out before the door, the curved gable on them
	const z = side * ken / 2, half = ken * 1.05, y = eaves[ 0 ] - 0.25, door = gable( [ 0, y, z + porch ], 0, { wide: 2 * half + 1.5, long: porch + 0.6, rise: 1.15, curved: true, over: 0.4, laid: 0.12 } );
	const before = bones( { posts: [ - 1, 1 ].map( ( e ) => ( { of: 'porch', foot: [ e * half, 0.12, z + porch - 0.15 ] as Vec, head: [ e * half, y - 0.02, z + porch - 0.15 ] as Vec, radius: 0.12, corner: false } ) ), bars: [ { as: 'beam', of: 'porch', from: [ - half - 0.45, y - 0.3, z + porch - 0.15 ], to: [ half + 0.45, y - 0.3, z + porch - 0.15 ], high: 0.36, wide: 0.17 }, ...[ - 1, 1 ].map( ( e ) => ( { as: 'beam' as const, of: 'porch', from: [ e * half, y - 0.25, z + porch ] as Vec, to: [ e * half, y - 0.25, z ] as Vec, high: 0.26, wide: 0.14 } ) ) ], grounds: [ { corners: [ [ - half - 0.7, z + porch + 0.5 ], [ half + 0.7, z + porch + 0.5 ], [ half + 0.7, z + 0.28 ], [ - half - 0.7, z + 0.28 ] ], foot: 0, high: 0.14 } ] } );
	const beside: Skeleton[] = [];
	if ( wing ) {

		// (it goes on into the house so far that its ridge meets the wall over the first eave)
		const broad = 2 * ken, long = wing + 1.6, x = front * ken / 2 - broad / 2, block = home( bays( 2, long / 2 ), bays( 2, broad / 2 ), { high: first, floor: 0.45, pitch, hollow: 0.08, eave: 1, laid: 0.12, post: 0.15, closing: { as: 'both', upto: 0.75, over: 0.35 }, fills: [ [ 'open', 'wall' ], filled( 2, 'open' ), [ 'wall', 'open' ], filled( 2, 'window' ) ] } );
		beside.push( moved( frameOf( { ...block, sweep: { out: 0.03, up: 0.1, reach: 0.85 } } ), [ x, 0, z + wing - long / 2 ], - Math.PI / 2 ) );

	}
	let whole = together( gabledOn( house, 0, [ door, ...beside ] ), bones( { rails } ), before );
	if ( turret ) {

		// ---- the turret stands on the ridge: windows all round, a point with something on it
		const top = eaves[ storeys - 1 ] + roofAt( plans[ storeys - 1 ], ( side * ken - 2 * inset * ( storeys - 1 ) ) / 2 ) - 0.55, plan = home( [ turret ], [ turret ], { high: 1.75, floor: 0, plain: true, pitch: 6.5, eave: 0.75, laid: 0.1, post: 0.11, closing: { as: 'hips' }, fills: [ [ 'window' ], [ 'window' ], [ 'window' ], [ 'window' ] ] } );
		whole = together( whole, moved( frameOf( { ...plan, sweep: { out: 0.03, up: 0.1, reach: 0.5 }, crest: { as: 'knob', high: 0.9 }, wall: { ...plan.wall, sill: 0.45 } } ), [ 0, top, 0 ] ) );

	}
	return whole;

}
