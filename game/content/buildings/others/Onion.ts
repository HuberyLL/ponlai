// Churches under many onions and the log houses round them, as skeletons: a pyramid of keel-shaped gables with an
// onion on each, all of logs and shingles; a small white church under one; nine towers on one foot, no two of their
// domes alike; a house whose windows are framed like icons.
//
// Two shapes do nearly all of it. An onion stands on a neck narrower than itself, so that rain drips clear of what is
// under it. A barrel whose sides swell and run up into a ridge ( `bochka` ) is an onion drawn out along a line: as a
// roof it carries an onion on its ridge, as a gable over a wall it is only as deep as a hand.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Corner, type Hole, type Opens, type Post, type Skeleton, type Wall, bones, box, carried, moved, roofed, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { arched, bayed, opens, ringed, tipped } from '../desert/Planning.ts';

type Opened = Skeleton[ 'openings' ][ number ];
const DEG = Math.PI / 180;
/** As shares of its largest radius and of its height, from the neck up. `slim`: higher than broad, as on brick towers. */
const ONIONS = {
	broad: [ [ 0.6, 0 ], [ 0.84, 0.04 ], [ 0.97, 0.12 ], [ 1, 0.22 ], [ 0.95, 0.33 ], [ 0.8, 0.44 ], [ 0.57, 0.54 ], [ 0.36, 0.63 ], [ 0.21, 0.73 ], [ 0.12, 0.83 ], [ 0.06, 0.93 ], [ 0.03, 1 ] ],
	slim: [ [ 0.76, 0 ], [ 0.92, 0.055 ], [ 1, 0.16 ], [ 0.99, 0.26 ], [ 0.9, 0.38 ], [ 0.73, 0.49 ], [ 0.51, 0.6 ], [ 0.31, 0.71 ], [ 0.16, 0.82 ], [ 0.07, 0.92 ], [ 0.02, 1 ] ],
	helmet: [ [ 0.85, 0 ], [ 0.96, 0.09 ], [ 1, 0.22 ], [ 0.96, 0.36 ], [ 0.84, 0.5 ], [ 0.63, 0.64 ], [ 0.38, 0.77 ], [ 0.18, 0.88 ], [ 0.07, 0.95 ], [ 0, 1 ] ],
	/** half of a keel-shaped barrel's section */
	keel: [ [ 0.74, 0 ], [ 0.9, 0.09 ], [ 0.99, 0.2 ], [ 1, 0.31 ], [ 0.92, 0.43 ], [ 0.75, 0.54 ], [ 0.52, 0.65 ], [ 0.31, 0.77 ], [ 0.13, 0.89 ], [ 0, 1 ] ],
} as const satisfies Record<string, readonly Point[]>;
export interface Onion { at: Corner; /** where its neck begins */ foot: number; /** the neck's */ neck: number; drum: number; radius: number; high: number; curve?: 'broad' | 'slim' | 'helmet'; of?: string; drumOf?: string; cross?: number; windows?: { n: number; wide: number; high: number }; bands?: boolean }
/** An onion on its neck, a cross on its point. */
export function onion( { at, foot, neck, drum, radius, high, curve = 'broad', of = 'dome', drumOf = 'drum', cross = 0.55 * high, windows, bands = false }: Onion ): Skeleton {

	const top = foot + drum;
	return together( drum > 0.05 ? carried( { on: { round: neck, at }, of: drumOf, thick: Math.min( 0.4, 0.4 * neck ), storeys: [ { high: drum, bands: bands ? [ { of: 'string', at: drum - 0.16 }, { of: 'string', at: 0.25 } ] : undefined, opens: windows ? [ [ arched( 'slit', bayed( windows.n, 360 ).map( ( a ) => a > 180 ? a - 360 : a ), windows.wide, 0.16 * drum + 0.2, windows.high, windows.wide / 2, 'arc', { ring: 0.12 } ) ] ] : undefined } ] }, foot ) : bones(), bones( {
		vaults: [ { of, as: 'dome', corners: box( 2 * radius, 2 * radius, at ), spring: top, rise: high, thick: 0.06, line: ONIONS[ curve ].map( ( [ x, y ] ): Point => [ x * ( radius - 0.06 ), y * ( high - 0.06 ) ] ), seen: 'outside' } ], posts: cross ? [ tipped( [ at[ 0 ], top + high - 0.12, at[ 1 ] ], cross, 'cross' ) ] : [],
	} ) );

}
/** A keel-shaped barrel `deep` long behind its gable. `at`: the middle of the gable's foot; `turn`: which way that looks, from the front to the right. */
export function bochka( at: Vec, wide: number, high: number, deep: number, turn = 0, { of = 'keel', gable = 'keel gable', over = 0.18, thick = 0.12, rim }: { of?: string; gable?: string | null; over?: number; thick?: number; /** boards along its front edge */ rim?: string } = {} ): Skeleton {

	const a = wide / 2 / 0.74, half = ONIONS.keel.map( ( [ x, y ] ): Point => [ x * a, y * high ] ), front: Corner[] = [ [ - wide / 2, over ], [ - wide / 2, - deep ], [ wide / 2, - deep ], [ wide / 2, over ] ], belly = half.slice( 2 ), ring = [ ...half.map( ( [ x, y ] ): Point => [ - x, y ] ), ...half.slice( 0, - 1 ).reverse() ];
	const head = [ [ 0, belly[ 0 ][ 1 ] ] as Point, ...belly.map( ( [ x, y ] ): Point => [ a - x, y ] ).slice( 1 ), ...belly.slice( 0, - 1 ).reverse().map( ( [ x, y ] ): Point => [ a + x, y ] ) ];
	return moved( bones( { vaults: [ { of, as: 'barrel', corners: front, spring: 0, rise: high, thick: 0.05, line: half, seen: 'outside' } ], bars: rim ? ring.slice( 1 ).map( ( [ x, y ], k ): Bar => { const [ u, v ] = ring[ k ], l = Math.hypot( x - u, y - v ), q = [ - ( y - v ) / l, ( x - u ) / l ], m = - 0.06; return { as: 'strut', of: rim, from: [ u + q[ 0 ] * m - ( x - u ) * 0.06, v + q[ 1 ] * m - ( y - v ) * 0.06, over + 0.02 ], to: [ x + q[ 0 ] * m + ( x - u ) * 0.06, y + q[ 1 ] * m + ( y - v ) * 0.06, over + 0.02 ], high: 0.2, wide: 0.05 }; } ) : [], walls: gable ? [ { as: 'free', of: gable, from: [ - a, 0, - thick / 2 ], to: [ a, 0, - thick / 2 ], thick, head, out: [ 0, 0, 1 ] } ] : [] } ), at, turn );

}

/** The great church of logs: a tower with eight sides, an arm to each quarter that goes up in two steps, a keel on every step and an onion on every keel, two smaller towers on top of the first. */
export function logPyramid( { apothem: A = 5.7, arm = 5.2, reach = 1.9 }: { apothem?: number; arm?: number; reach?: number } = {} ): Skeleton {

	const eight = ( r: number ): Corner[] => ringed( 8, r ), out: Skeleton[] = [], small = { neck: 0.68, drum: 1.3, radius: 1.2, high: 2.75, cross: 1.35 }, sheds = { closing: { as: 'skirt' as const, upto: 0.75 }, pitch: 30, eave: 0.5, rafter: 0.1, cover: 0.06 };
	const spot = ( r: number, turn: number, y = 0 ): Vec => [ r * Math.sin( turn ), y, r * Math.cos( turn ) ], on = ( r: number, turn: number, foot: number, more = {} ) => onion( { at: [ r * Math.sin( turn ), r * Math.cos( turn ) ], foot, ...small, ...more } );
	const slits = ( wide: number, foot: number ): Opens[] => [ opens( 'churchwindow', wide / 2, 0.75, foot, 1.05 ) ];
	// ---- the arms: a low half further out, a higher one behind it
	for ( let k = 0; k < 4; k ++ ) {

		const turn = k * Math.PI / 2, step = ( r: number, high: number, deep: number, keel: number ) => { const wide = arm; out.push( moved( carried( { on: box( wide, deep, [ 0, r - deep / 2 ] ), of: [ 'wall', 'wall', null, 'wall' ], thick: 0.24, storeys: [ { high, opens: [ slits( wide, k === 3 ? 99 : high > 9 ? high - 2.6 : 3.4 ).filter( ( o ) => o.foot! < high ) ] } ], roof: sheds } ), [ 0, 0, 0 ], turn ), bochka( spot( r - 0.75, turn, high + 0.3 ), 3, keel, deep + 0.4, turn, { over: 0.75, rim: 'keel rim' } ), on( r - 0.95, turn, high + 0.3 + 0.86 * keel ) ); };
		step( A + 2 * reach, 6.9, reach, 3.4 );
		step( A + reach, 10.9, reach, 3.4 );

	}
	// ---- three towers, each with a skirt of boards where the next stands on it
	const tier = ( r: number, foot: number, high: number, upto: number, holes = 0 ) => out.push( carried( { on: eight( r ), of: 'wall', thick: 0.24, storeys: [ { high, opens: Array.from( { length: 8 }, ( _, i ) => i % 2 && holes ? slits( 2 * r * Math.tan( Math.PI / 8 ), holes ) : undefined ) } ], roof: { closing: { as: 'skirt', upto }, pitch: 40, eave: 0.55, rafter: 0.12, cover: 0.08 } }, foot ) );
	tier( A, 0, 15, 1.75, 12.6 );
	tier( A - 1.75, 16.2, 4, 1.4 );
	tier( A - 3.15, 21.2, 3.3, 1.2 );
	for ( let k = 0; k < 8; k ++ ) { const turn = k * Math.PI / 4; out.push( bochka( spot( A - 0.35, turn, 15.05 ), 2.9, 3, 2, turn, { over: 0.7, rim: 'keel rim' } ), on( A - 0.95, turn, 17.6, { radius: 1.3, high: 2.9 } ) ); }
	for ( let k = 0; k < 4; k ++ ) { const turn = k * Math.PI / 2; out.push( bochka( spot( A - 2.1, turn, 20.6 ), 2.3, 2.5, 1.8, turn, { over: 0.6, rim: 'keel rim' } ), on( A - 2.7, turn, 22.7, { radius: 1.1, high: 2.5, neck: 0.6, drum: 1.1 } ) ); }
	// (a keel nailed on for its looks where a side of the tower shows between two arms)
	for ( let k = 0; k < 4; k ++ ) out.push( bochka( spot( A + 0.02, ( k + 0.5 ) * Math.PI / 2, 10.6 ), 2.3, 2.7, 0.02, ( k + 0.5 ) * Math.PI / 2, { gable: null, over: 0.5, rim: 'keel rim' } ) );
	out.push( onion( { at: [ 0, 0 ], foot: 25.2, neck: 1.4, drum: 2.6, radius: 2.3, high: 5.3, cross: 2.6 } ) );
	// ---- the altar's room to the right with its own keel, the low hall to the left with a stair up to its porch
	const E = A + 2 * reach, W = 9, D = 9.5;
	out.push( carried( { on: [ [ E - 0.1, 2.3 ], [ E + 1.7, 2.3 ], [ E + 2.9, 1.1 ], [ E + 2.9, - 1.1 ], [ E + 1.7, - 2.3 ], [ E - 0.1, - 2.3 ] ], of: [ 'wall', 'wall', 'wall', 'wall', 'wall', null ], thick: 0.24, storeys: [ { high: 5.4, opens: [ undefined, undefined, [ opens( 'churchwindow', 1.1, 0.7, 3.1, 1 ) ] ] } ], roof: sheds } ), bochka( [ E + 2.2, 5.5, 0 ], 2.9, 3.2, 2.4, Math.PI / 2, { over: 0.7, rim: 'keel rim' } ), on( E + 1.6, Math.PI / 2, 8.2 ) );
	const hall = carried( { on: box( W, D, [ - E - W / 2 + 0.1, 0 ] ), of: [ 'wall', null, 'wall', 'wall' ], thick: 0.24, storeys: [ { high: 4.6, opens: [ [ opens( 'churchwindow', [ 2, 4.5, 7 ], 0.8, 2.5, 1.05 ) ], undefined, [ opens( 'churchwindow', [ 2, 4.5, 7 ], 0.8, 2.5, 1.05 ) ], [ opens( 'churchdoor', D / 2, 1.3, 1.7, 2 ) ] ] } ], roof: { closing: { as: 'gables', over: 0.5 }, pitch: 31, eave: 0.6, rafter: 0.14, cover: 0.08 }, gable: { of: 'keel gable' } } );
	const px = - E - W + 0.1, porch = together( carried( { on: box( 2.2, 3.2, [ px - 1.1, 0 ] ), of: 'wall', thick: 0.22, storeys: [ { high: 1.6 } ] } ), bones( {
		floors: [ { as: 'floor', corners: box( 2.3, 3.3, [ px - 1.1, 0 ] ).slice().reverse(), holes: [], top: 1.72, thick: 0.12, way: [ 0, 0, 1 ] } ], posts: [ - 1.5, 1.5 ].flatMap( ( z ) => [ px - 2.05, px - 0.2 ].map( ( x ): Post => ( { of: 'porch post', foot: [ x, 1.7, z ], head: [ x, 4.1, z ], radius: 0.13, corner: false } ) ) ),
		flights: [ - 1, 1 ].map( ( e ) => ( { from: [ px - 1.1, 0, e * 4.9 ] as Vec, to: [ px - 1.1, 1.72, e * 1.62 ] as Vec, wide: 1.8, count: 9, open: true } ) ), rails: [ { as: 'rail', line: [ [ px - 2.05, 1.72, - 1.5 ], [ px - 2.05, 1.72, 1.5 ] ], high: 0.95 } ],
	} ), moved( roofed( box( 3.4, 2.4 ), 4.1, { closing: { as: 'gables', over: 0.3 }, pitch: 36, eave: 0.35, rafter: 0.1, cover: 0.08 } ), [ px - 1.1, 0, 0 ], Math.PI / 2 ) );
	return together( ...out, hall, porch );

}

/** A small church of white stone: a cube whose every side ends in three round gables, a frieze of small arches on thin columns halfway up, one onion high over it. */
export function whiteChurch( { wide = 8.6, long = 10, spring = 10.8, thick = 1 }: { wide?: number; long?: number; spring?: number; thick?: number } = {} ): Skeleton {

	const out: Skeleton[] = [], mid = 6.6, foot = 0.5, inset = 0.14, ring = box( long, wide ), shares = [ 0.31, 0.38, 0.31 ];
	const arc = ( x: number, r: number, y: number ): Point[] => Array.from( { length: 13 }, ( _, k ) => { const a = Math.PI * ( 1 - k / 12 ); return [ x + r * Math.cos( a ), y + r * Math.sin( a ) ]; } );
	ring.forEach( ( [ x0, z0 ], i ) => {

		const [ x1, z1 ] = ring[ ( i + 1 ) % 4 ], l = Math.hypot( x1 - x0, z1 - z0 ), d: Vec = [ ( x1 - x0 ) / l, 0, ( z1 - z0 ) / l ], o: Vec = [ - d[ 2 ], 0, d[ 0 ] ], at = ( u: number, y: number, by: number ): Vec => [ x0 + d[ 0 ] * u + o[ 0 ] * by, y, z0 + d[ 2 ] * u + o[ 2 ] * by ], east = i === 1, widths = shares.map( ( s ) => s * l ), from = widths.map( ( _, k ) => widths.slice( 0, k ).reduce( ( a, b ) => a + b, 0 ) );
		const wall = ( u0: number, u1: number, y: number, by: number, deep: number, head: Point[], holes: Hole[] = [], of = 'wall' ): Wall => ( { as: 'free', of, from: at( u0, y, by - deep / 2 ), to: at( u1, y, by - deep / 2 ), thick: deep, head, out: o, holes } );
		const door: Hole = { at: l / 2, wide: 1.25, foot, head: 2.9, arch: 'arc', rise: 0.62, ring: 0.3 }, slits = from.map( ( u, k ): Hole => ( { at: u + widths[ k ] / 2, wide: k === 1 ? 0.46 : 0.4, foot: 7.5, head: 9.7, arch: 'arc', rise: k === 1 ? 0.23 : 0.2, ring: 0.2 } ) );
		// (below: as thick as it is; above the frieze a hand's breadth further in, ending in the three gables)
		const gables = from.flatMap( ( u, k ) => { const w = widths[ k ] - 2 * inset / 3; return arc( u + widths[ k ] / 2 - inset * 0, w / 2 - 0.02, spring - mid ); } ).map( ( [ a, b ] ): Point => [ Math.max( 0, Math.min( l - 2 * inset, a - inset ) ), b ] );
		const low = wall( 0, l, 0, 0, thick, [ [ 0, mid ], [ l, mid ] ], east ? [] : [ door ] ), high = wall( inset, l - inset, mid, - inset, thick - inset, [ [ 0, spring - mid ], ...gables, [ l - 2 * inset, spring - mid ] ].filter( ( p, k, all ) => ! k || Math.hypot( p[ 0 ] - all[ k - 1 ][ 0 ], p[ 1 ] - all[ k - 1 ][ 1 ] ) > 1e-3 ) as Point[], slits.map( ( h ) => ( { ...h, at: h.at - inset, foot: h.foot - mid, head: h.head - mid } ) ) );
		// ---- what stands out of it: a pier between two bays with half a column before it, the little arches on theirs
		const piers = [ 0.36, from[ 1 ], from[ 2 ], l - 0.36 ], strips = piers.map( ( u ) => wall( u - 0.3, u + 0.3, 0, 0.16, 0.18, [ [ 0, spring ], [ 0.6, spring ] ], [], 'pier' ) ), shafts = piers.flatMap( ( u ): Post[] => [ { of: 'column', foot: at( u, 0.42, 0.2 ), head: at( u, spring - 0.05, 0.2 ), radius: 0.15, corner: false, way: d } ] );
		// (and over every bay a ring that joins the two piers beside it)
		for ( const [ k, u ] of from.entries() ) { const w = widths[ k ], r = w / 2 - 0.02, i = r - 0.3; strips.push( wall( u + 0.02, u + w - 0.02, spring - 0.02, 0.16, 0.18, [ [ 0, 0.02 ], ...arc( r, r, 0.02 ), [ 2 * r, 0.02 ] ].filter( ( p, n, all ) => ! n || Math.hypot( p[ 0 ] - all[ n - 1 ][ 0 ], p[ 1 ] - all[ n - 1 ][ 1 ] ) > 1e-3 ) as Point[], [ { at: r, wide: 2 * i, foot: 0, head: 0.03, arch: 'arc', rise: i, ring: 0 } ], 'pier' ) ); }
		const lace: Wall[] = [], thin: Post[] = [];
		if ( ! east ) from.forEach( ( u, k ) => { const a = u + 0.32, w = widths[ k ] - 0.64, n = Math.round( w / 0.44 ), each = w / n; lace.push( wall( a, a + w, mid - 0.5, 0.1, 0.12, [ [ 0, 0.62 ], [ w, 0.62 ] ], Array.from( { length: n }, ( _, j ): Hole => ( { at: ( j + 0.5 ) * each, wide: each - 0.13, foot: 0, head: 0.14, arch: 'arc', rise: ( each - 0.13 ) / 2, ring: 0 } ) ), 'lace' ) ); for ( let j = 0; j <= n; j ++ ) thin.push( { of: 'colonnette', foot: at( a + j * each, mid - 1.75, 0.09 ), head: at( a + j * each, mid - 0.48, 0.09 ), radius: 0.055, corner: false, way: d } ); } );
		out.push( bones( { walls: [ low, high, ...strips, ...lace ], posts: [ ...shafts, ...thin ], openings: [ ...east ? [] : [ { as: 'portal', at: at( l / 2, foot, 0 ), along: d, out: o, thick, hole: door, of: 'wall' } satisfies Opened ], ...slits.map( ( h ): Opened => ( { as: 'slit', at: at( h.at, h.foot, - inset ), along: d, out: o, thick: thick - inset, hole: h, of: 'wall' } ) ) ], bands: [ { of: 'plinth', on: [ { from: at( 0, 0, - thick / 2 ), to: at( l, 0, - thick / 2 ), thick, head: [ [ 0, mid ], [ l, mid ] ] } ], at: 0.4 } ] } ) );
		// ---- the roof follows the gables: a barrel behind each, right across
		if ( i < 2 ) from.forEach( ( u, k ) => { const half = widths[ k ] / 2 - 0.05, across = i ? long : wide, m = u + widths[ k ] / 2, c = ( v: number, by: number ): Corner => { const p = at( v, 0, by ); return [ p[ 0 ], p[ 2 ] ]; }; out.push( bones( { vaults: [ { of: 'leads', as: 'barrel', corners: [ c( m - half, 0.1 ), c( m - half, - across - 0.1 ), c( m + half, - across - 0.1 ), c( m + half, 0.1 ) ], spring, rise: half, thick: 0.05, seen: 'outside' } ] } ) ); } );

	} );
	// ---- three round rooms for the altar, the middle one larger
	for ( const [ z, r, high ] of [ [ 0, 1.75, 8 ], [ - 2.75, 1.2, 7.3 ], [ 2.75, 1.2, 7.3 ] ] ) out.push( carried( { on: { round: r, at: [ long / 2 + 0.25, z ] }, of: 'wall', thick: 0.7, storeys: [ { high, opens: [ [ arched( 'slit', [ 90 ], 0.36, 3.3, 1.7, 0.18, 'arc', { ring: 0.16 } ) ] ], bands: [ { of: 'string', at: high - 0.2 } ] } ] } ), bones( { vaults: [ { of: 'apse', as: 'dome', corners: box( 2 * r + 0.5, 2 * r + 0.5, [ long / 2 + 0.25, z ] ), spring: high - 0.02, rise: 0.62 * r, thick: 0.05, line: [ [ r + 0.2, 0 ], [ 0.6 * r, 0.3 * r ], [ 0.25 * r, 0.52 * r ], [ 0.02, 0.6 * r ] ], seen: 'outside' } ], posts: Array.from( { length: 7 }, ( _, k ): Post => { const a = ( 90 + ( k - 3 ) * 27 ) * DEG; return { of: 'colonnette', foot: [ long / 2 + 0.25 + ( r + 0.04 ) * Math.sin( a ), 0.45, z + ( r + 0.04 ) * Math.cos( a ) ], head: [ long / 2 + 0.25 + ( r + 0.04 ) * Math.sin( a ), high - 0.25, z + ( r + 0.04 ) * Math.cos( a ) ], radius: 0.07, corner: false, way: [ Math.cos( a ), 0, - Math.sin( a ) ] }; } ) } ) );
	const top = spring + 1.55;
	out.push( carried( { on: box( 4.9, 4.9 ), of: 'wall', thick: 0.7, storeys: [ { high: 1.2, bands: [ { of: 'string', at: 1.05 } ] } ] }, top - 0.2 ), onion( { at: [ 0, 0 ], foot: top + 0.9, neck: 2.1, drum: 4.5, radius: 2.62, high: 4.5, curve: 'helmet', windows: { n: 8, wide: 0.46, high: 2.7 }, cross: 2.7, bands: true } ) );
	return together( ...out );

}

/** Keels round a tower: `n` of them on a ring so far out, each looking away from it, touching the next; a white board along each. */
const keels = ( at: Corner, r: number, y: number, n: number, high: number, { turn = 0, deep = 0.7, share = 1 }: { turn?: number; deep?: number; share?: number } = {} ): Skeleton[] => Array.from( { length: n }, ( _, k ) => { const a = turn + 2 * Math.PI * k / n; return bochka( [ at[ 0 ] + r * Math.sin( a ), y, at[ 1 ] + r * Math.cos( a ) ], share * 2 * r * Math.tan( Math.PI / n ) * 0.74, high, deep, a, { over: 0.12, thick: 0.2, rim: 'keel rim' } ); } );
/** On every side of a tower two white rods that lean together like the point of an arrow. */
const arrows = ( at: Corner, r: number, n: number, y0: number, y1: number, half: number, turn = 0 ): Skeleton => bones( { bars: Array.from( { length: n } ).flatMap( ( _, k ) => { const a = turn + 2 * Math.PI * k / n, on = ( x: number, y: number ): Vec => [ at[ 0 ] + ( r + 0.03 ) * Math.sin( a ) + x * Math.cos( a ), y, at[ 1 ] + ( r + 0.03 ) * Math.cos( a ) - x * Math.sin( a ) ]; return [ - 1, 1 ].map( ( e ): Bar => ( { as: 'strut', of: 'white', from: on( e * half, y0 ), to: on( 0, y1 ), high: 0.16, wide: 0.1 } ) ); } ) } );
/** Nine churches on one foot: the middle one under a tent of brick, four large ones with eight sides, four small ones between them; each under an onion of its own. */
export function manyDomed(): Skeleton {

	const out: Skeleton[] = [], P = 3.7, Q = P + 2.9, far = 10.6, near = 10.2, eight = ( r: number, at: Corner ): Corner[] => ringed( 8, r, at ), band = ( ...at: number[] ) => at.map( ( y ) => ( { of: 'white', at: y } ) );
	const slit = ( at: number, wide: number, foot: number, high: number, as = 'slit' ): Opens => arched( as, [ at ], wide, foot, high, wide / 2, 'arc', { ring: 0.22 } );
	// ---- the foot: a gallery behind arches between the towers, a green roof on it
	const G = 11.9, ring = eight( G, [ 0, 0 ] ), l = 2 * G * Math.tan( Math.PI / 8 );
	out.push( carried( { on: ring, of: 'wall', thick: 0.8, storeys: [ { high: P, opens: ring.map( () => [ arched( 'niche', bayed( 3, l ), 2.4, 0.3, 1.5, 1.2, 'arc', { ring: 0.3 } ) ] ), bands: band( P - 0.25 ) }, { high: Q - P, of: 'gallery', opens: ring.map( () => [ arched( 'slit', bayed( 6, l ), 1.05, 0.95, 0.75, 0.52, 'arc', { ring: 0.2 } ) ] ), bands: band( 0.7, 2.7 ) } ] } ), bones( { vaults: [ { of: 'leads', as: 'cloister', corners: eight( G + 0.6, [ 0, 0 ] ), spring: Q - 0.02, rise: 5.5, thick: 0.06, arch: 'straight', open: 0.4, seen: 'outside' } ] } ) );
	// ---- four large towers, from the ground up
	for ( let k = 0; k < 4; k ++ ) {

		const a = k * Math.PI / 2, at: Corner = [ far * Math.sin( a ), far * Math.cos( a ) ], r = 3.3, h = 7.2, half = r * Math.tan( Math.PI / 8 ), top = Q + h, drum = 2.45;
		out.push( carried( { on: eight( r, at ), of: 'wall', thick: 0.6, storeys: [ { high: Q, bands: band( P - 0.25, Q - 0.2 ), opens: Array.from( { length: 8 }, () => [ slit( half, 1.7, 0.4, 1.4, 'niche' ), slit( half, 1, P + 0.9, 0.8 ) ] ) }, { high: h, opens: Array.from( { length: 8 }, () => [ slit( half, 0.62, 1.4, 1.5 ) ] ), bands: band( 0.5, h - 1.2, h - 0.2 ) } ] } ), arrows( at, r, 8, Q + 0.9, Q + h - 1.5, 0.95 ) );
		out.push( ...keels( at, r + 0.08, top, 8, 2 ), carried( { on: eight( drum, at ), of: 'wall', thick: 0.5, storeys: [ { high: 6.6, opens: Array.from( { length: 8 }, () => [ slit( drum * Math.tan( Math.PI / 8 ), 0.5, 3, 1.7 ) ] ), bands: band( 2.2, 5.6, 6.2 ) } ] }, top ), arrows( at, drum, 8, top + 2.7, top + 5.4, 0.72 ) );
		out.push( onion( { at, foot: top + 6.6, neck: drum, drum: 0.05, radius: 3.15, high: 7.2, curve: 'slim', of: `dome ${ 'abcd'[ k ] }`, cross: 2.2 } ) );

	}
	// ---- four small ones, on squares, keels in three rows that climb to a neck
	for ( let k = 0; k < 4; k ++ ) {

		const a = ( k + 0.5 ) * Math.PI / 2, at: Corner = [ near * Math.sin( a ), near * Math.cos( a ) ], r = 2.15, h = 3.4, top = Q + h;
		out.push( moved( carried( { on: box( 2 * r, 2 * r ), of: 'wall', thick: 0.6, storeys: [ { high: Q + h, opens: Array.from( { length: 4 }, () => [ slit( r, 0.6, Q + 0.8, 1.3 ), slit( r, 1.8, 0.4, 1.4, 'niche' ) ] ), bands: band( P - 0.25, Q - 0.2, Q + h - 0.3 ) } ] } ), [ at[ 0 ], 0, at[ 1 ] ], a ) );
		out.push( ...keels( at, r + 0.05, top, 4, 1.9, { turn: a, share: 0.62, deep: 1 } ), ...keels( at, r - 0.05, top + 0.9, 8, 1.6, { turn: a + Math.PI / 8, share: 1.05 } ), ...keels( at, r - 0.6, top + 1.9, 8, 1.4, { turn: a, share: 1.12 } ) );
		out.push( carried( { on: { round: 1.2, at }, of: 'wall', thick: 0.4, storeys: [ { high: 5.4, opens: [ [ arched( 'slit', bayed( 6, 360 ).map( ( q ) => q > 180 ? q - 360 : q ), 0.34, 3.4, 1, 0.17, 'arc', { ring: 0.14 } ) ] ], bands: band( 3.1, 5 ) } ] }, top ), onion( { at, foot: top + 5.4, neck: 1.2, drum: 0.05, radius: 1.95, high: 4.5, curve: 'slim', of: `dome ${ 'efgh'[ k ] }`, cross: 1.6 } ) );

	}
	// ---- the middle: eight sides, keels in rows, a tent of brick with a small gilded onion on it
	const R = 4.2, mid = 22.4, tent = mid + 4.6;
	out.push( carried( { on: eight( R, [ 0, 0 ] ), of: 'wall', thick: 0.8, storeys: [ { high: mid - 6, opens: Array.from( { length: 8 }, () => [ slit( R * Math.tan( Math.PI / 8 ), 0.9, 12, 2 ) ] ), bands: band( 7.5, 11, 16 ) } ] }, 6 ), ...keels( [ 0, 0 ], R + 0.08, mid, 8, 2.4 ), ...keels( [ 0, 0 ], R - 0.4, mid + 1.5, 8, 2.2, { turn: Math.PI / 8, share: 1.05 } ), ...keels( [ 0, 0 ], R - 0.9, mid + 3, 8, 2, { share: 1.08 } ) );
	out.push( carried( { on: eight( R - 1.4, [ 0, 0 ] ), of: 'wall', thick: 0.6, storeys: [ { high: 4.6 } ] }, mid ), bones( { vaults: [ { of: 'tent', as: 'cloister', corners: eight( R - 1, [ 0, 0 ] ), spring: tent, rise: 14.6, thick: 0.3, arch: 'straight', open: 0.78, seen: 'outside' } ] } ), onion( { at: [ 0, 0 ], foot: tent + 11, neck: 0.78, drum: 2.2, radius: 1.3, high: 3, curve: 'slim', of: 'gold', cross: 2.6, bands: true } ) );
	// ---- two porches before it, each under a steep tent of green tiles
	for ( const e of [ - 1, 1 ] ) out.push( carried( { on: box( 4.6, 4.6, [ e * 8.2, G + 1.8 ] ), of: 'gallery', thick: 0.55, storeys: [ { high: 4.3, opens: Array.from( { length: 4 }, () => [ slit( 2.3, 2.3, 0, 1.9, 'bare' ) ] ), bands: band( 0.9, 4 ) } ] } ), bones( { vaults: [ { of: 'porch', as: 'cloister', corners: box( 5.4, 5.4, [ e * 8.2, G + 1.8 ] ), spring: 4.28, rise: 5.2, thick: 0.06, arch: 'straight', seen: 'outside' } ], posts: [ tipped( [ e * 8.2, 9.3, G + 1.8 ], 1, 'cross' ) ] } ) );
	return together( ...out );

}

const bar = ( of: string, from: Vec, to: Vec, high = 0.12, wide = 0.05, as: Bar[ 'as' ] = 'strut' ): Bar => ( { as, of, from, to, high, wide } );
/** A farmer's house of logs on a high foot, its gable to the road: three windows in carved frames, sawn lace along the eaves, a porch at its side; beside it the gate to the yard. */
export function logHouse( { wide = 5.8, deep = 8.6, foot = 0.9, high = 2.75, pitch = 36, porch = true, gate = true, light = true }: { wide?: number; deep?: number; foot?: number; high?: number; pitch?: number; porch?: boolean; gate?: boolean; light?: boolean } = {} ): Skeleton {

	const w = wide / 2, eave = 0.65, over = 0.7, t = 0.24, y = foot + high, tan = Math.tan( pitch * DEG ), rise = w * tan, sides = [ 0.22, 0.5, 0.78 ].map( ( s ) => s * wide ), house = carried( { on: box( wide, deep, [ 0, - deep / 2 ] ), of: 'wall', thick: t, storeys: [ { high: y, opens: [ [ opens( 'carved window', sides, 0.72, foot + 0.72, 1.18 ) ], [ opens( 'carved window', [ 1.5, 3.6 ], 0.72, foot + 0.72, 1.18 ) ], [ opens( 'carved window', wide / 2, 0.72, foot + 0.72, 1.18 ) ], [ opens( 'carved window', [ deep - 3.6, deep - 1.5 ], 0.72, foot + 0.72, 1.18 ), ...porch ? [ opens( 'housedoor', 2.2, 0.95, foot, 1.9 ) ] : [] ] ] } ], roof: { closing: { as: 'gables', over }, toward: true, pitch, eave, rafter: 0.12, cover: 0.05, purlins: [ 0.5 * w ], purlin: 0.18 }, gable: { of: 'gable', opens: light ? [ opens( 'small window', w, 0.5, 0.62, 0.62 ) ] : [] } } );
	const z = over + 0.03, tip = y + rise + 0.24, low = y - eave * tan + 0.2, lace = [ bar( 'verge lace', [ - w - eave, low - 0.02, z ], [ 0, tip, z ] ), bar( 'verge lace', [ 0, tip, z ], [ w + eave, low - 0.02, z ] ), bar( 'eave lace', [ - w, y + 0.06, 0.17 ], [ w, y + 0.06, 0.17 ] ), bar( 'trim', [ - w - 0.1, y + 0.16, 0.12 ], [ w + 0.1, y + 0.16, 0.12 ], 0.16, 0.22 ) ];
	const out: Skeleton[] = [ house, bones( { bars: lace, posts: [ { of: 'towel', foot: [ 0, tip - 1.02, z + 0.04 ], head: [ 0, tip + 0.02, z + 0.04 ], radius: 0.05, corner: false }, ...[ - 1, 1 ].map( ( e ): Post => ( { of: 'towel', foot: [ e * ( w + eave - 0.05 ), low - 0.6, z + 0.03 ], head: [ e * ( w + eave - 0.05 ), low + 0.02, z + 0.03 ], radius: 0.05, corner: false } ) ) ] } ) ];
	if ( porch ) {

		// (on the left side near its back: steps along the wall, turned posts, a roof of its own)
		const x = - w - 1.7, zs = [ - deep + 1.2, - deep + 3.4 ];
		out.push( bones( { floors: [ { as: 'floor', corners: [ [ x, zs[ 1 ] ], [ - w - 0.1, zs[ 1 ] ], [ - w - 0.1, zs[ 0 ] ], [ x, zs[ 0 ] ] ], holes: [], top: foot, thick: 0.14, way: [ 1, 0, 0 ] } ], posts: [ [ x + 0.1, zs[ 0 ] + 0.1 ], [ x + 0.1, zs[ 1 ] - 0.1 ] ].flatMap( ( [ a, b ] ): Post[] => [ { of: 'porch post', foot: [ a, foot, b ], head: [ a, foot + 2.2, b ], radius: 0.08, corner: false }, { of: 'stump', foot: [ a, - 0.1, b ], head: [ a, foot - 0.12, b ], radius: 0.1, corner: false } ] ), flights: [ { from: [ x + 0.85, 0, zs[ 1 ] + 1.15 ], to: [ x + 0.85, foot, zs[ 1 ] + 0.02 ], wide: 1.3, count: 5, open: true } ], rails: [ { as: 'rail', line: [ [ x + 0.1, foot, zs[ 1 ] - 0.1 ], [ x + 0.1, foot, zs[ 0 ] + 0.1 ] ], high: 0.9 } ], bars: [ bar( 'eave lace', [ x - 0.02, foot + 2.16, zs[ 0 ] ], [ x - 0.02, foot + 2.16, zs[ 1 ] ] ), bar( 'trim', [ x + 0.1, foot + 2.26, zs[ 0 ] ], [ x + 0.1, foot + 2.26, zs[ 1 ] ], 0.14, 0.12, 'beam' ) ] } ), moved( roofed( box( zs[ 1 ] - zs[ 0 ], 1.7 ), 0, { closing: { as: 'lean', over: 0.25 }, pitch: 20, eave: 0.35, rafter: 0.1, cover: 0.05 } ), [ - w - 0.85, foot + 2.33, ( zs[ 0 ] + zs[ 1 ] ) / 2 ], - Math.PI / 2 ) );

	}
	if ( gate ) {

		// (beside it: two leaves for the cart under a small roof, a door for people)
		const x = w + 0.4, posts = [ x + 0.15, x + 3.2, x + 4.4 ], h = 2.7, all: Array<[ string, number, number ]> = [ [ 'yardgate', ( posts[ 0 ] + posts[ 1 ] ) / 2, posts[ 1 ] - posts[ 0 ] - 0.3 ], [ 'yarddoor', ( posts[ 1 ] + posts[ 2 ] ) / 2, posts[ 2 ] - posts[ 1 ] - 0.3 ] ];
		out.push( bones( { posts: posts.map( ( p ): Post => ( { of: 'gate post', foot: [ p, - 0.3, - 0.4 ], head: [ p, h, - 0.4 ], radius: 0.15, corner: false } ) ), openings: all.map( ( [ as, at, span ] ): Opened => ( { as, at: [ at, 0.08, - 0.38 ], along: [ 1, 0, 0 ], out: [ 0, 0, 1 ], thick: 0.1, hole: { at: 0, wide: span, foot: 0.08, head: 2.45, ring: 0 }, of: 'gate' } ) ), bars: [ bar( 'trim', [ posts[ 0 ] - 0.3, h + 0.08, - 0.4 ], [ posts[ 2 ] + 0.3, h + 0.08, - 0.4 ], 0.2, 0.2, 'beam' ), bar( 'eave lace', [ posts[ 0 ] - 0.2, h - 0.02, - 0.26 ], [ posts[ 2 ] + 0.2, h - 0.02, - 0.26 ] ) ] } ), moved( roofed( box( posts[ 2 ] - posts[ 0 ] + 0.7, 0.9 ), h + 0.18, { closing: { as: 'gables', over: 0.12 }, pitch: 34, eave: 0.18, rafter: 0.07, cover: 0.05, purlins: [] } ), [ ( posts[ 0 ] + posts[ 2 ] ) / 2, 0, - 0.4 ] ) );

	}
	return together( ...out );

}
/** Two of them on a road with a picket fence between. */
export const logStreet = (): Skeleton => together( moved( logHouse(), [ - 5.6, 0, 0 ] ), moved( logHouse( { wide: 5.2, deep: 7.4, foot: 0.6, pitch: 40, porch: false, gate: false, light: true } ), [ 5.2, 0, - 0.8 ] ) );
