// A town of the American west about 1880 as skeletons: a street of shops that hold a false front of boards up before a
// low house, with a walk of planks along them; a barn under a broken roof; a tank for the engines and a wind pump; a
// mission of adobe with its wall of bells.
//
// All but the last is sawn wood nailed together in a week, and is planned that way: one board thick, straight, with
// everything that costs money on the side toward the street.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Corner, type Hole, type Post, type Skeleton, type Wall, bones, box, carried, heightOf, moved, roofOver, roofed, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { opens } from '../desert/Planning.ts';

type Opened = Skeleton[ 'openings' ][ number ];
const beam = ( of: string, from: Vec, to: Vec, high: number, wide: number ): Bar => ( { as: 'beam', of, from, to, high, wide } ), post = ( of: string, [ x, y, z ]: Vec, high: number, radius: number ): Post => ( { of, foot: [ x, y, z ], head: [ x, y + high, z ], radius, corner: false } );
/** An opening in the front of a house, as the front is told of it: from its left end, over the walk. */
interface In { as: string; at: number; wide: number; foot?: number; high: number }
/** The boards that stand up to the street: what they are called, from where to where at which place, how high they go so far along, what is open in them. */
function front( of: string, x0: number, x1: number, y: number, z: number, head: ReadonlyArray<readonly [ number, number ]>, all: readonly In[], thick = 0.13, capped = ( k: number ) => k >= 0 ): Skeleton {

	const holes = all.map( ( { at, wide, foot = 0, high } ): Hole => ( { at, wide, foot, head: foot + high, ring: 0.12, rests: 0.1 } ) ), openings = all.flatMap( ( { as, at }, k ): Opened[] => as === 'bare' ? [] : [ { as, at: [ x0 + at, y + holes[ k ].foot, z ], along: [ 1, 0, 0 ], out: [ 0, 0, 1 ], thick, hole: holes[ k ], of } ] );
	// (a moulding of boards along every level piece of its head, with a bracket under it here and there)
	const caps = head.slice( 1 ).flatMap( ( [ b, h ], k ): Array<[ number, number, number ]> => Math.abs( h - head[ k ][ 1 ] ) < 0.02 && b - head[ k ][ 0 ] > 0.2 && capped( k ) ? [ [ head[ k ][ 0 ], b, h ] ] : [] );
	return bones( {
		walls: [ { as: 'wall', of, from: [ x0, y, z - thick / 2 ], to: [ x1, y, z - thick / 2 ], thick, head: [ ...head ], out: [ 0, 0, 1 ], holes } ], openings,
		bars: caps.flatMap( ( [ a, b, h ] ) => [ beam( 'cornice', [ x0 + a - 0.14, y + h + 0.02, z + 0.05 ], [ x0 + b + 0.14, y + h + 0.02, z + 0.05 ], 0.06, 0.44 ), beam( 'cornice', [ x0 + a - 0.06, y + h - 0.09, z + 0.03 ], [ x0 + b + 0.06, y + h - 0.09, z + 0.03 ], 0.16, 0.24 ), beam( 'trim', [ x0 + a, y + h - 0.46, z + 0.015 ], [ x0 + b, y + h - 0.46, z + 0.015 ], 0.09, 0.05 ) ] ).concat( [ x0 + 0.06, x1 - 0.06 ].map( ( x, k ) => ( { ...beam( 'trim', [ x, y, z + 0.015 ], [ x, y + ( k ? head[ head.length - 1 ][ 1 ] : head[ 0 ][ 1 ] ) - 0.15, z + 0.015 ], 0.14, 0.05 ), as: 'strut' } ) ) ),
		posts: caps.flatMap( ( [ a, b, h ] ) => { const n = Math.max( 1, Math.round( ( b - a - 0.3 ) / 0.85 ) ); return Array.from( { length: n + 1 }, ( _, k ): Post => ( { ...post( 'cornice bracket', [ x0 + a + 0.15 + ( b - a - 0.3 ) * k / n, y + h - 0.43, z ], 0.42, 0.04 ), way: [ 0, 0, 1 ] } ) ); } ),
	} );

}
export interface Shop { wide: number; deep?: number; /** one storey or two */ storeys?: 1 | 2; /** its false front: straight across, in steps, with a round piece in its middle */ head?: 'square' | 'steps' | 'arch'; /** how its front is painted, what is written over it and how high that board is */ of?: string; sign?: string; tall?: number; /** what is over the walk: a roof, a gallery one steps out on */ porch?: 'roof' | 'gallery' | 'none'; door?: string; panes?: string }
/** How high the walk of planks lies, and how broad it is. */
const WALK = 0.34, BROAD = 2.3;
export function shop( { wide, deep = 11, storeys = 1, head = 'square', of = 'front', sign, tall = 0.62, porch = 'roof', door = 'glassdoor', panes = 'shopwindow' }: Shop ): Skeleton {

	const w = wide / 2, low = 3.55, wall = storeys === 2 ? low + 2.9 : low, top = wall + ( storeys === 2 ? 2.15 : 2.25 ), y = WALK, mid = 0.55 * wide;
	const line: Array<readonly [ number, number ]> = head === 'square' ? [ [ 0, top ], [ wide, top ] ] : head === 'steps' ? [ 0, 0.22, 0.78, 1 ].map( ( t ) => [ t * wide, top - 0.75 ] as const ) : [ [ 0, top - 0.6 ], [ wide / 2 - mid / 2, top - 0.6 ], ...Array.from( { length: 15 }, ( _, k ): readonly [ number, number ] => { const t = - 1 + k / 7; return [ wide / 2 + t * mid / 2, top - 0.55 + 0.85 * Math.sqrt( Math.max( 0, 1 - t * t ) ) ]; } ), [ wide / 2 + mid / 2, top - 0.6 ], [ wide, top - 0.6 ] ];
	const each = Math.min( 2.1, wide / 2 - 0.95 ), upper = Math.max( 2, Math.round( wide / 2 ) ), side = Array.from( { length: 3 }, ( _, k ) => ( k + 0.5 ) * deep / 3 );
	const all: In[] = [ { as: door, at: w, wide: door === 'batwings' ? 1.3 : 0.98, high: 2.3 }, ...[ - 1, 1 ].map( ( e ): In => ( { as: panes, at: w + e * ( 0.72 + each / 2 ), wide: each, foot: 0.62, high: 1.72 } ) ), ...storeys === 2 ? Array.from( { length: upper }, ( _, k ): In => { const mine = porch === 'gallery' && k === Math.floor( upper / 2 ); return { as: mine ? 'glassdoor' : 'sashwindow', at: ( k + 0.5 ) * wide / upper, wide: 0.9, foot: low + ( mine ? 0 : 0.65 ), high: mine ? 2.15 : 1.5 }; } ) : [] ];
	const house = carried( { on: box( wide - 0.24, deep, [ 0, - deep / 2 - 0.2 ] ), of: [ null, 'side', 'side', 'side' ], thick: 0.13, storeys: Array.from( { length: storeys }, ( _, k ) => ( { high: k ? wall - low : low, opens: [ undefined, side.map( ( a ) => opens( 'sashwindow', a, 0.85, 0.75, 1.5 ) ), [ opens( 'plankdoor', 0.3 * wide, 0.95, 0.02, 2.05 ) ].slice( k ), side.map( ( a ) => opens( 'sashwindow', a, 0.85, 0.75, 1.5 ) ) ] } ) ), roof: { closing: { as: 'gables', over: 0.06 }, toward: true, pitch: Math.min( 32, Math.atan( ( top - wall - 0.4 ) / w ) * 180 / Math.PI ), eave: 0.32, rafter: 0.09, cover: 0.04 } }, y );
	// ---- before it: planks, posts turned on a lathe, a roof or a gallery on them
	const n = Math.max( 2, Math.round( wide / 2.35 ) ), stands = Array.from( { length: n + 1 }, ( _, k ) => - w + 0.12 + ( wide - 0.24 ) * k / n ), up = 2.72, z = BROAD - 0.14, one = ( base: number, high: number ): Skeleton => bones( { posts: stands.flatMap( ( x ) => [ post( 'turned post', [ x, base, z ], high, 0.07 ), post( 'fretwork', [ x, base + high - 0.42, z ], 0.42, 0.03 ) ] ), bars: [ beam( 'trim', [ - w, base + high + 0.08, z ], [ w, base + high + 0.08, z ], 0.17, 0.09 ) ] } );
	const lean = ( base: number, pitch = 13 ) => roofed( box( wide, BROAD, [ 0, BROAD / 2 ] ), base, { closing: { as: 'lean', over: 0.02 }, pitch, eave: 0.26, rafter: 0.08, cover: 0.03, of: 'porch' } );
	const walk = bones( { floors: [ { as: 'floor', of: 'walk', corners: [ [ - w - 0.02, BROAD ], [ w + 0.02, BROAD ], [ w + 0.02, 0 ], [ - w - 0.02, 0 ] ], holes: [], top: WALK, thick: 0.18, way: [ 1, 0, 0 ] } ], posts: stands.map( ( x ) => post( 'stump', [ x, - 0.05, z ], WALK - 0.12, 0.09 ) ), flights: [ { of: 'walk', from: [ 0, 0, BROAD + 0.34 ], to: [ 0, WALK, BROAD - 0.02 ], wide: 1.5, count: 2, open: true } ] } );
	const over = porch === 'none' ? [] : porch === 'roof' ? [ one( WALK, up ), lean( WALK + up + 0.17 ) ] : [ one( WALK, up + 0.4 ), bones( { floors: [ { as: 'floor', of: 'walk', corners: [ [ - w, BROAD ], [ w, BROAD ], [ w, 0 ], [ - w, 0 ] ], holes: [], top: y + low - 0.02, thick: 0.2, way: [ 1, 0, 0 ] } ], rails: [ { as: 'rail', of: 'gallery', line: [ [ - w + 0.1, y + low, 0.05 ], [ - w + 0.1, y + low, z ], [ w - 0.1, y + low, z ], [ w - 0.1, y + low, 0.05 ] ], high: 0.95 } ] } ), one( y + low - 0.02, 2.24 ), lean( y + low + 2.38, 8 ) ];
	const board = sign ? [ { ...post( `sign ${ sign }`, [ 0, y + ( storeys === 2 ? wall + 0.5 : porch === 'roof' ? low + 0.64 : low + 0.2 ), 0.02 ], tall, 0.05 ) } ] : [];
	// (its middle stands up as a piece of its own)
	const middle = head === 'steps' ? front( of, - 0.28 * wide, 0.28 * wide, y + top - 0.75, 0, [ [ 0, 0.75 ], [ 0.56 * wide, 0.75 ] ], [] ) : bones();
	return together( house, front( of, - w, w, y, 0, line, all, 0.13, ( k ) => head !== 'steps' || k !== 1 ), middle, walk, ...over, bones( { posts: board } ) );

}
/** A rail one ties a horse to, and a trough beside it. */
export const hitch = ( x: number, z: number, long = 2.6 ): Skeleton => bones( { posts: [ - 1, 1 ].map( ( e ) => post( 'rough post', [ x + e * long / 2, - 0.3, z ], 1.42, 0.075 ) ), bars: [ beam( 'rough', [ x - long / 2 - 0.25, 1.02, z + 0.02 ], [ x + long / 2 + 0.25, 1.04, z + 0.02 ], 0.11, 0.11 ) ] } );
/** One side of the street: `shops` from the left, a narrow gap between some of them, their walks joined up. */
export function street( shops: ReadonlyArray<Shop & { gap?: number }> = [ { wide: 6.6, of: 'front bare', sign: 'ASSAY OFFICE', tall: 0.55, head: 'square' }, { wide: 8.6, storeys: 2, head: 'steps', of: 'front red', sign: 'LAZY ELK SALOON', tall: 0.6, porch: 'gallery', door: 'batwings' }, { wide: 5, head: 'arch', of: 'front white', sign: 'BARBER', tall: 0.5, gap: 0.9 }, { wide: 7.6, head: 'square', of: 'front ochre', sign: 'DRY GOODS & FEED', tall: 0.62 } ] ): Skeleton {

	const total = shops.reduce( ( t, s ) => t + s.wide + ( s.gap ?? 0.1 ), 0 );
	let x = - total / 2;
	return together( ...shops.map( ( s, k ) => { const at = x + s.wide / 2; x += s.wide + ( s.gap ?? 0.1 ); return moved( shop( { deep: 9 + 1.7 * ( k % 3 ), ...s } ), [ at, 0, k % 2 ? 0 : - 0.12 ] ); } ), hitch( - total / 2 + 3.6, 4.2 ), hitch( total / 2 - 8.4, 4.2 ), hitch( total / 2 - 3.6, 4.3, 2.2 ) );

}

/** A roof over a rectangle that breaks once on its way up: steep over the loft so that hay has room in it, flat above. Its gables, of the same boards as the walls, look to the front. */
function broken( wide: number, deep: number, high: number, [ in_, up ]: readonly [ number, number ], top: number, { eave = 0.45, over = 0.35, rafter = 0.14, thick = 0.19 } = {} ): { roof: Skeleton; line: Array<readonly [ number, number ]> } {

	const on: Corner[] = [ [ wide / 2, 0 ], [ wide / 2, - deep ], [ - wide / 2, - deep ], [ - wide / 2, 0 ] ], rise = [ [ - eave, - 0.55 * eave ], [ 0, 0 ], [ in_, up ], [ wide / 2, top ] ] as const, sides = roofOver( on, high, rise, { as: 'gables', over }, { out: 0, up: 0, reach: 0 }, { corner: 0, over: 1 } ).map( ( side ) => ( { ...side, single: true } ) ), at = heightOf( rise );
	return { roof: bones( { roofs: [ { sides, closing: 'gables', purlins: [ 0, in_ ], rafter, thick } ], bars: [ 0, in_ ].flatMap( ( d ) => [ - 1, 1 ].map( ( e ) => beam( 'plate', [ e * ( wide / 2 - d ), high + at( d ) - 0.1, - 0.02 ], [ e * ( wide / 2 - d ), high + at( d ) - 0.1, - deep + 0.02 ], 0.2, 0.15 ) ) ).concat( [ beam( 'plate', [ 0, high + top - 0.1, 1.15 ], [ 0, high + top - 0.1, - deep + 0.02 ], 0.24, 0.15 ) ] ) } ), line: [ 0, in_, wide / 2, wide - in_, wide ].map( ( p ) => [ p, high + at( Math.min( p, wide - p ) ) + rafter - 0.01 ] as const ) };

}
/** A barn: red boards that stand upright, white at every edge; great doors that slide, a hatch for the hay under a beam with a pulley, a small lantern of slats on the ridge for the air. */
export function barn( { wide = 11, deep = 16, high = 3.7 }: { wide?: number; deep?: number; high?: number } = {} ): Skeleton {

	const w = wide / 2, { roof, line } = broken( wide, deep, high, [ 2.35, 3.15 ], 4.95 ), end = ( z: number, back: boolean, holes: In[] ): Skeleton => { const one = front( 'barn', - w, w, 0, z, line, holes, 0.06 ), out = bones( { walls: one.walls, openings: one.openings } ); return back ? moved( out, [ 0, 0, 0 ], Math.PI ) : out; };
	const long = ( e: number ): Wall => ( { as: 'wall', of: 'barn', from: [ e * ( w - 0.03 ), 0, e > 0 ? 0 : - deep ], to: [ e * ( w - 0.03 ), 0, e > 0 ? - deep : 0 ], thick: 0.06, head: [ [ 0, high ], [ deep, high ] ], out: [ e, 0, 0 ], holes: [ 1, 2, 3, 4 ].map( ( k ) => ( { at: k * deep / 5, wide: 0.8, foot: 1.5, head: 2.3, ring: 0.1, rests: 0.1 } ) ) } );
	const sides = [ - 1, 1 ].map( long ), edge = 0.16, trims = line.slice( 1 ).map( ( [ b, h ], k ): Bar => ( { ...beam( 'trim', [ line[ k ][ 0 ] - w, line[ k ][ 1 ] - 0.1, 0.3 ], [ b - w, h - 0.1, 0.3 ], 0.22, 0.04 ), as: 'strut' } ) );
	const lantern = carried( { on: box( 1.3, 1.3, [ 0, - deep / 2 ] ), of: 'lantern', thick: 0.06, storeys: [ { high: 1.15, opens: Array.from( { length: 4 }, () => [ opens( 'slats', 0.65, 0.8, 0.3, 0.7 ) ] ) } ], roof: { closing: { as: 'hips' }, pitch: 38, eave: 0.2, rafter: 0.05, cover: 0.04 } }, high + 4.75 );
	return together( roof, end( 0, false, [ { as: 'slidingdoors', at: w, wide: 3.7, high: 3.3 }, { as: 'haydoor', at: w, wide: 1.5, foot: high + 0.75, high: 1.7 }, ...[ - 1, 1 ].map( ( e ): In => ( { as: 'sashwindow', at: w + e * 3.7, wide: 0.8, foot: 1.5, high: 0.8 } ) ) ] ), moved( end( 0, true, [ { as: 'slidingdoors', at: w, wide: 3.2, high: 3.1 } ] ), [ 0, 0, - deep ] ), lantern, bones( {
		walls: sides, openings: sides.flatMap( ( q ) => q.holes!.map( ( hole ): Opened => ( { as: 'sashwindow', at: [ q.from[ 0 ] + 0.03 * q.out[ 0 ], 1.5, q.from[ 2 ] + ( q.to[ 2 ] - q.from[ 2 ] ) * hole.at / deep ], along: [ 0, 0, q.to[ 2 ] > q.from[ 2 ] ? 1 : - 1 ], out: q.out, thick: 0.06, hole, of: 'barn' } ) ) ),
		bars: [ ...trims, ...[ - 1, 1 ].flatMap( ( e ) => [ 0.02, - deep - 0.02 ].map( ( z ): Bar => ( { ...beam( 'trim', [ e * ( w - edge / 2 ), 0, z ], [ e * ( w - edge / 2 ), high, z ], edge, 0.05 ), as: 'strut' } ) ) ), beam( 'trim', [ - w, high - 0.05, 0.03 ], [ w, high - 0.05, 0.03 ], 0.16, 0.04 ), beam( 'trim', [ - 3.9, 3.5, 0.09 ], [ 3.9, 3.5, 0.09 ], 0.18, 0.1 ) ], posts: [ post( 'cock', [ 0, high + 4.75 + 1.15 + 0.55, - deep / 2 ], 0.8, 0.05 ) ],
	} ) );

}

/** A tank for the engines: staves held by hoops of iron, more of them toward the foot where the water presses, on eight posts with braces, under a flat cone; a spout that is let down. */
export function waterTower( { high = 5.2, radius: R = 2.35, tall = 3.6 }: { high?: number; radius?: number; tall?: number } = {} ): Skeleton {

	const ring = ( r: number, y: number, n = 40 ): Vec[] => Array.from( { length: n + 1 }, ( _, k ) => [ r * Math.sin( 2 * Math.PI * k / n ), y, r * Math.cos( 2 * Math.PI * k / n ) ] ), hoops = [ 0.12, 0.42, 0.75, 1.12, 1.55, 2.05, 2.62, 3.3 ].map( ( y ) => { const at = ring( R + 0.012, high + 0.36 + y ); return { of: 'hoop', from: at[ 0 ], by: at.slice( 1, - 1 ), to: at[ at.length - 1 ], thick: 0.045 }; } );
	const feet = [ - 1.5, 1.5 ], legs: Corner[] = [ - 1, 0, 1 ].flatMap( ( a ) => feet.map( ( b ): Corner => [ 1.55 * a, b ] ) ), brace = ( a: Corner, b: Corner ): Bar[] => [ [ a, b ], [ b, a ] ].map( ( [ p, q ] ): Bar => ( { ...beam( 'brace', [ p[ 0 ], 0.5, p[ 1 ] + ( p[ 0 ] === q[ 0 ] ? 0 : 0.17 * Math.sign( p[ 1 ] ) ) ], [ q[ 0 ], high - 0.5, q[ 1 ] + ( p[ 0 ] === q[ 0 ] ? 0 : 0.17 * Math.sign( q[ 1 ] ) ) ], 0.2, 0.06 ), as: 'strut' } ) );
	// (its staves are flat: a ring of so many sides that nobody counts them)
	return together( carried( { on: ring( R, 0, 32 ).slice( 0, 32 ).map( ( [ x, , z ] ): Corner => [ x, z ] ), of: 'tank', thick: 0.06, storeys: [ { high: tall } ] }, high + 0.36 ), carried( { on: { round: R }, of: null, thick: 0.06, storeys: [], roof: { closing: { as: 'cone' }, pitch: 23, eave: 0.3, rafter: 0.07, cover: 0.04 } }, high + 0.36 + tall ), bones( {
		posts: [ ...legs.map( ( [ x, z ] ) => post( 'leg', [ x, 0.12, z ], high - 0.42, 0.16 ) ), post( 'knob', [ 0, high + 0.36 + tall + ( R + 0.05 ) * Math.tan( 23 * Math.PI / 180 ), 0 ], 0.5, 0.05 ) ],
		bars: [ ...feet.map( ( z ) => beam( 'leg', [ - 2.2, high - 0.16, z ], [ 2.2, high - 0.16, z ], 0.32, 0.28 ) ), ...Array.from( { length: 9 }, ( _, k ) => { const x = - 2.12 + 0.53 * k, l = Math.sqrt( Math.max( 0.3, ( R + 0.1 ) ** 2 - x * x ) ); return beam( 'joist', [ x, high + 0.13, - l ], [ x, high + 0.13, l ], 0.26, 0.09 ); } ), ...brace( legs[ 1 ], legs[ 3 ] ), ...brace( legs[ 3 ], legs[ 5 ] ), ...brace( legs[ 0 ], legs[ 2 ] ), ...brace( legs[ 2 ], legs[ 4 ] ), ...brace( legs[ 0 ], legs[ 1 ] ), ...brace( legs[ 4 ], legs[ 5 ] ), { ...beam( 'pipe', [ 0, high + 0.9, R + 0.02 ], [ 0, high + 0.1, R + 2.5 ], 0.2, 0.2 ), as: 'strut' }, { ...beam( 'pipe', [ 0, 0, 0 ], [ 0, high, 0 ], 0.22, 0.22 ), as: 'strut' } ],
		floors: [ { as: 'floor', of: 'deck', corners: ring( R + 0.12, 0, 24 ).slice( 0, 24 ).map( ( [ x, , z ] ): Corner => [ x, z ] ), holes: [], top: high + 0.36, thick: 0.05, way: [ 0, 0, 1 ] } ],
		walls: legs.map( ( [ x, z ] ): Wall => ( { as: 'wall', of: 'pad', from: [ x - 0.3, - 0.1, z ], to: [ x + 0.3, - 0.1, z ], thick: 0.6, head: [ [ 0, 0.24 ], [ 0.6, 0.24 ] ], out: [ 0, 0, 1 ] } ) ),
		cloths: [ { of: 'none', size: [ 1, 1 ], held: [], ropes: hoops } ],
	} ) );

}
/** A pump that turns with the wind: four thin legs of iron that lean together, a wheel of curved blades, a vane behind it with the maker's name. */
export function windPump( { high = 10.5, foot = 1.35 }: { high?: number; foot?: number } = {} ): Skeleton {

	const at = ( a: number, b: number, t: number ): Vec => { const r = foot + ( 0.14 - foot ) * t; return [ a * r, high * t, b * r ]; }, corners = [ [ - 1, 1 ], [ 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ] ] as const, levels = [ 0.02, 0.24, 0.43, 0.6, 0.75, 0.88 ], thin = ( a: Vec, b: Vec, thick = 0.035 ): Bar => ( { ...beam( 'iron', a, b, thick, thick ), as: 'strut' } );
	return bones( {
		bars: [ ...corners.map( ( [ a, b ] ) => thin( at( a, b, 0 ), at( a, b, 1 ), 0.07 ) ), ...corners.flatMap( ( [ a, b ], i ) => { const [ c, d ] = corners[ ( i + 1 ) % 4 ]; return levels.flatMap( ( t, k ) => [ thin( at( a, b, t ), at( c, d, t ), 0.045 ), ...k < levels.length - 1 ? [ thin( at( a, b, t ), at( c, d, levels[ k + 1 ] ), 0.018 ), thin( at( c, d, t ), at( a, b, levels[ k + 1 ] ), 0.018 ) ] : [] ] ); } ), thin( [ 0, 0, 0 ], [ 0, high, 0 ], 0.03 ), beam( 'iron', [ 0, high + 0.25, 0.55 ], [ 0, high + 0.25, - 0.5 ], 0.16, 0.16 ), thin( [ 0, high + 0.28, - 0.4 ], [ 0, high + 0.34, - 1.7 ], 0.05 ) ],
		posts: [ { ...post( 'windwheel', [ 0, high + 0.25 - 1.25, 0.62 ], 2.5, 0.05 ) }, { ...post( 'vane', [ 0, high - 0.12, - 1.55 ], 0.85, 0.03 ), way: [ 0, 0, - 1 ] } ],
		floors: [ { as: 'floor', of: 'deck', corners: box( 1.15, 1.15 ), holes: [], top: high * 0.88 + 0.05, thick: 0.05, way: [ 1, 0, 0 ] } ],
	} );

}
/** Both beside a track: the tank, the pump that fills it, a shed. */
export const waterStop = (): Skeleton => together( waterTower(), moved( windPump(), [ 6.4, 0, - 2.2 ], - 0.45 ) );

/** A mission: a church of adobe under lime, its gable drawn in a wave; beside it a wall as thick as a man is long with five bells in it; a walk behind arches along the fathers' rooms, under hollow tiles. */
export function mission(): Skeleton {

	const wide = 10.6, high = 7.6, deep = 27, t = 1.15, w = wide / 2, arc = ( x: number, y: number, r: number, a: number, b: number, n = 8 ): Point[] => Array.from( { length: n + 1 }, ( _, k ) => { const q = ( a + ( b - a ) * k / n ) * Math.PI / 180; return [ x + r * Math.cos( q ), y + r * Math.sin( q ) ]; } );
	const half: Point[] = [ [ 0, high + 0.9 ], [ 1.1, high + 0.9 ], ...arc( 1.1, high + 1.9, 1, - 90, - 8 ), [ 2.35, high + 1.95 ], ...arc( 5.3, high + 1.5, 2.55, 160, 90, 12 ) ], gable = [ ...half, ...half.slice( 0, - 1 ).reverse().map( ( [ x, y ] ): Point => [ wide - x, y ] ) ];
	const holed = ( of: string, from: Vec, long: number, thick: number, head: readonly Point[], all: ReadonlyArray<{ as: string; at: number; wide: number; foot: number; high: number; arch?: boolean }> ): Skeleton => { const holes = all.map( ( o ): Hole => ( { at: o.at, wide: o.wide, foot: o.foot, head: o.foot + o.high, ring: 0.25, ...o.arch === false ? { rests: 0.2 } : { arch: 'arc' as const, rise: o.wide / 2 } } ) ); return bones( { walls: [ { as: 'free', of, from: [ from[ 0 ], from[ 1 ], from[ 2 ] - thick / 2 ], to: [ from[ 0 ] + long, from[ 1 ], from[ 2 ] - thick / 2 ], thick, head: [ ...head ], out: [ 0, 0, 1 ], holes } ], openings: all.flatMap( ( o, k ): Opened[] => o.as === 'bare' ? [] : [ { as: o.as, at: [ from[ 0 ] + o.at, from[ 1 ] + o.foot, from[ 2 ] ], along: [ 1, 0, 0 ], out: [ 0, 0, 1 ], thick, hole: holes[ k ], of } ] ) } ); };
	const church = carried( { on: box( wide, deep, [ 0, - deep / 2 - t / 2 ] ), of: [ null, 'adobe', 'adobe', 'adobe' ], thick: t, storeys: [ { high, opens: [ undefined, [ 5, 11, 17, 23 ].map( ( a ) => opens( 'deepwindow', a, 0.9, 4.4, 1.3 ) ), undefined, [ 5, 11, 17, 23 ].map( ( a ) => opens( 'deepwindow', a, 0.9, 4.4, 1.3 ) ) ] } ], roof: { closing: { as: 'gables', over: 0 }, toward: true, pitch: 23, eave: 0.55, rafter: 0.16, cover: 0.12 } } );
	const face = holed( 'front', [ - w, 0, 0.1 ], wide, t, gable, [ { as: 'churchdoor', at: w, wide: 2.1, foot: 0, high: 2.5 }, { as: 'deepwindow', at: w, wide: 0.95, foot: 5.1, high: 1.35, arch: false } ] );
	// ---- the wall of bells: two and two under one
	const B = 7, x = - w - B, tiers = [ [ 0, 8.6 ], [ 0.95, 8.6 ], [ 1.15, 8.9 ], [ 1.15, 11 ], [ 1.95, 11.25 ], [ 2.35, 11.6 ], [ 2.35, 12.7 ] ] as Point[], top = arc( B / 2, 12.7, B / 2 - 2.35, 180, 0, 12 ), line = [ ...tiers, ...top, ...tiers.map( ( [ a, b ] ): Point => [ B - a, b ] ).reverse() ];
	const places = [ [ 2.25, 6.1, 1.15 ], [ 4.75, 6.1, 1.15 ], [ 2.45, 9.1, 0.95 ], [ 4.55, 9.1, 0.95 ], [ 3.5, 11.75, 0.8 ] ] as const, bells = holed( 'bells', [ x, 0, 0.2 ], B, 1.5, line, places.map( ( [ at, foot, span ] ) => ( { as: 'bare', at, wide: span, foot, high: 0.85 * span } ) ) );
	const hung = bones( { posts: [ ...places.map( ( [ at, foot, span ] ) => post( 'bell', [ x + at, foot + 0.2 * span, - 0.35 ], 0.86 * span, 0.05 ) ), post( 'iron cross', [ x + B / 2, 13.82, - 0.55 ], 1.1, 0.05 ), post( 'iron cross', [ 0, high + 4.02, - 0.45 ], 1.1, 0.05 ) ], bars: places.map( ( [ at, foot, span ] ) => beam( 'yoke', [ x + at - 0.55 * span, foot + 1.12 * span, - 0.35 ], [ x + at + 0.55 * span, foot + 1.12 * span, - 0.35 ], 0.16 * span, 0.15 * span ) ) } );
	// ---- the walk behind arches
	const L = 21, z = - 1.6, D = 7.6, W = 3.2, rooms = carried( { on: box( L, D, [ w + 0.3 + L / 2, z - W - D / 2 ] ), of: 'adobe', thick: 0.8, storeys: [ { high: 4.4, opens: [ [ 3, 9, 15 ].map( ( a ) => opens( 'plankdoor', a, 1.05, 0, 2.2 ) ).concat( [ 6, 12, 18 ].map( ( a ) => opens( 'deepwindow', a, 0.9, 1.1, 1.2 ) ) ) ] } ], roof: { closing: { as: 'gables', over: 0.4 }, pitch: 23, eave: 0.4, rafter: 0.14, cover: 0.12 } } );
	const walk = together( holed( 'adobe', [ w + 0.3, 0, z + 0.4 ], L, 0.8, [ [ 0, 3.42 ], [ L, 3.42 ] ], Array.from( { length: 7 }, ( _, k ) => ( { as: 'bare', at: ( k + 0.5 ) * L / 7, wide: 2.05, foot: 0, high: 1.75 } ) ) ), roofed( [ [ w + 0.3, z + 0.4 ], [ w + 0.3 + L, z + 0.4 ], [ w + 0.3 + L, z - W ], [ w + 0.3, z - W ] ], 3.42, { closing: { as: 'lean', over: 0.3 }, pitch: 15, eave: 0.45, rafter: 0.12, cover: 0.1, of: 'walk' } ) );
	return together( church, face, bells, hung, rooms, walk );

}
