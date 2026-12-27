// The churches of medieval Europe as skeletons, from a parish's to a bay of a cathedral, and the cross of a
// market, which is built like one. ( what the numbers mean: Houses.ts )
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Opens, type Roofing, type Skeleton, arcade, bones, box, buttress, carried, evenly, flying, moved, moveOut, ringOf, roofed, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { across, arched, opens, pitched } from './Houses.ts';

const DEG = Math.PI / 180;
/** A buttress with a pinnacle on it. */
function buttressed( at: Vec, out: Vec, wide: number, stages: ReadonlyArray<{ out: number; high: number }>, { high, back = 0 }: { high: number; back?: number } ): Skeleton {

	const { walls, slopes } = buttress( at, out, wide, stages, { sinks: 0.05 } ), foot: Vec = [ at[ 0 ] + out[ 0 ] * back, at[ 1 ] + stages[ stages.length - 1 ].high, at[ 2 ] + out[ 2 ] * back ];
	return bones( { walls: walls.map( ( w ) => ( { ...w, as: 'free' as const, of: 'buttress', out: [ - out[ 2 ], 0, out[ 0 ] ] as Vec } ) ), slopes, posts: high ? [ { of: 'pinnacle', foot, head: [ foot[ 0 ], foot[ 1 ] + high, foot[ 2 ] ], radius: wide / 2, corner: false, way: [ - out[ 2 ], 0, out[ 0 ] ] } ] : [] } );

}

/** A cross for a market: eight piers and arches round a vault, over it ribs that lean together and carry a spire. */
export function marketCross( { side = 3.1, spring = 1.95, high = 3.7, spire = 10.6 }: { side?: number; spring?: number; high?: number; spire?: number } = {} ): Skeleton {

	const on = ringOf( 8, side ), R = side / 2 / Math.sin( Math.PI / 8 ), body = carried( { on, of: 'wall', thick: 0.55, storeys: [ { high, opens: Array.from( { length: 8 }, () => [ arched( 'arcade', side / 2, side - 0.8, 0, spring, 'tudor', 0.8, { ring: 0.3 } ) ] ), bands: [ { of: 'string', at: high - 0.35 } ] } ], head: { of: 'parapet', thick: 0.28, high: 1, sill: 0.55, merlon: 0.62, gap: 0.42 } } ), props: Skeleton[] = on.map( ( [ x, z ] ) => { const l = Math.hypot( x, z ), out: Vec = [ x / l, 0, z / l ], at: Vec = [ x - out[ 0 ] * 0.1, 0, z - out[ 2 ] * 0.1 ]; return buttressed( at, out, 0.5, [ { out: 0.72, high: 0.48 * high }, { out: 0.5, high: high - 0.45 }, { out: 0.34, high: high + 0.45 } ], { high: 2.3, back: 0.08 } ); } );
	// (from each pier half an arch over the vault to a ring in the middle)
	const inner = 0.62, ribs = on.map( ( [ x, z ] ) => { const l = Math.hypot( x, z ), u: Vec = [ x / l, 0, z / l ]; const { walls, slopes } = flying( [ u[ 0 ] * ( R - 0.55 ), high - 0.1, u[ 2 ] * ( R - 0.55 ) ], [ u[ 0 ] * inner, high - 0.1, u[ 2 ] * inner ], 0.26, { rise: 2.35, ring: 0.2, deep: 0.14, falls: 2.1 } ); return bones( { walls: walls.map( ( w ) => ( { ...w, as: 'free' as const, of: 'rib', out: [ - u[ 2 ], 0, u[ 0 ] ] as Vec } ) ), slopes } ); } );
	const small = ringOf( 8, 2 * ( inner + 0.05 ) * Math.sin( Math.PI / 8 ) ), y = high + 2.3, lantern = carried( { on: small, of: 'lantern', thick: 0.16, storeys: [ { high: 1.75, opens: small.map( () => [ arched( 'niche', 0.25, 0.26, 0.35, 0.8, 'pointed', 0.22, { ring: 0.1 } ) ] ), bands: [ { of: 'string', at: 0.02 } ] } ], roof: pitched( { as: 'hips' }, 79, 0.02, { of: 'spire', rafter: 0.04, cover: 0.12 } ) }, y );
	return together( body, ...props, ...ribs, lantern, bones( { vaults: [ { as: 'ribs', corners: moveOut( on, () => - 0.55 ), spring, rise: 1.6, crown: 2.3, thick: 0.14, arch: 'pointed' } ], posts: [ { of: 'pier', foot: [ 0, 0, 0 ], head: [ 0, spring + 2.2, 0 ], radius: 0.24, corner: false }, { of: 'cross', foot: [ 0, spire - 0.05, 0 ], head: [ 0, spire + 0.75, 0 ], radius: 0.05, corner: false } ] } ) );

}

/** A tower of a church in stages, each a little less wide than the one below, with a string between, and a spire of eight sides whose lower corners are filled out to the square. */
export function churchTower( { side = 5.6, stages = [ 5.6, 5, 5.6 ], spire = 11.5, thick = 1.1, bell = 1.7 }: { side?: number; stages?: readonly number[]; spire?: number; thick?: number; bell?: number } = {} ): Skeleton {

	const n = stages.length, high = stages.reduce( ( a, b ) => a + b, 0 ), top = side - 2 * 0.1 * ( n - 1 ), pitch = Math.atan( spire / ( top / 2 ) ) / DEG;
	const body = carried( { on: box( side, side ), of: 'tower', thick, storeys: stages.map( ( h, k ) => ( { high: h, out: k ? - 0.1 : 0, bands: k ? [ { of: 'string', at: - 0.1 } ] : [], opens: Array.from( { length: 4 }, ( _, i ): Opens[] => k === n - 1 ? [ arched( 'bellwindow', side / 2 - 0.1 * k, bell, 0.9, 1.5, 'pointed', 1.35, { lights: 2, ring: 0.3 } ) ] : k || i === 3 ? [ arched( 'lancet', side / 2 - 0.1 * k, k ? 0.5 : 0.7, k ? 0.8 : 1.6, k ? 1 : 1.5, 'pointed', k ? 0.45 : 0.65, { sunk: 0.25, ring: 0.28 } ) ] : [] ) } ) ) } );
	// (the corners between the square and the eight sides: the hips of a less steep roof that the spire goes through)
	const eight = ringOf( 8, top * ( Math.SQRT2 - 1 ) ), low = roofed( box( top, top ), high, pitched( { as: 'hips' }, pitch - 13, 0.12, { of: 'spire', rafter: 0.04, cover: 0.12 } ) ), up = roofed( eight, high, pitched( { as: 'hips' }, pitch, 0.12, { of: 'spire', rafter: 0.04, cover: 0.12 } ) );
	const lucarne = ( y: number, size: number ) => Array.from( { length: 4 }, ( _, k ): Skeleton => { const r = ( 1 - ( y - high ) / spire ) * top / 2 + 0.28, a = k * Math.PI / 2; return across( [ r * Math.sin( a ), r * Math.cos( a ) ], y, size, 0.9, 1.1 * size, { pitch: 62, eave: 0.06, rafter: 0.03, cover: 0.09, of: 'spire' }, { of: 'lantern', thick: 0.14, turn: a, storeys: [ { high: 1.1 * size, opens: [ [ arched( 'lancet', size / 2, 0.42 * size, 0.12, 0.8 * size, 'pointed', 0.3 * size, { ring: 0.12 } ) ] ] } ] } ); } );
	return together( body, low, up, ...lucarne( high + 0.17 * spire, 0.95 ), ...lucarne( high + 0.5 * spire, 0.6 ), bones( { posts: [ { of: 'cock', foot: [ 0, high + spire - 0.1, 0 ], head: [ 0, high + spire + 1.5, 0 ], radius: 0.05, corner: false } ] } ) );

}

/** A parish's church: its tower to the west, a nave with a lower aisle under a roof that leans, a chancel lower than the nave, a porch. x goes from the west to the east. */
export function parishChurch( { nave = [ 12, 6.2, 6 ], bays = 3, chancel = [ 7.5, 5.2, 4.2 ], aisle = 3, pitch = 50 }: { nave?: readonly [ long: number, wide: number, high: number ]; bays?: number; chancel?: readonly [ number, number, number ]; aisle?: number; pitch?: number } = {} ): Skeleton {

	const [ long, wide, high ] = nave, [ cl, cw, ch ] = chancel, x = 2.8, at = evenly( bays, long, long / bays / 2 ), stage = [ { out: 0.75, high: 1.5 }, { out: 0.45, high: 2.6 } ], light = ( places: readonly number[], h: number ) => arched( 'traceried', places, 1.35, 1.3, h, 'pointed', 1.15, { lights: 2, ring: 0.28 } );
	const body = carried( { on: box( long, wide, [ x + long / 2, 0 ] ), of: 'wall', thick: 0.8, storeys: [ { high, opens: [ [ arched( 'lancet', at, 0.7, high - 1.25, 0.4, 'arc', 0.35, { ring: 0.25 } ) ], undefined, [ light( at, 1.6 ) ] ] } ], props: [ { side: 2, at: at.slice( 1 ).map( ( v ) => v - long / bays / 2 ), wide: 0.6, stages: stage } ], roof: pitched( { as: 'gables', over: 0 }, pitch, 0.25, { past: { as: 'line', high: 0.2 }, truss: { as: 'king', every: 3.4, ends: 1.7 } } ) } );
	// (the aisle's own are lower: they end below its eave)
	const small = ( places: readonly number[] ) => arched( 'traceried', places, 1.25, 0.65, 0.75, 'pointed', 0.8, { lights: 2, ring: 0.24 } );
	const south = carried( { on: box( long, aisle, [ x + long / 2, wide / 2 + aisle / 2 ] ), of: [ 'wall', 'wall', null, 'wall' ], thick: 0.7, storeys: [ { high: 2.9, opens: [ [ small( at.slice( 1 ) ) ], [ small( [ aisle / 2 ] ) ] ] } ], props: [ { side: 0, at: [ 0.35, ...at.slice( 1 ).map( ( v ) => v - long / bays / 2 ), long - 0.35 ], wide: 0.55, stages: [ { out: 0.7, high: 1.3 }, { out: 0.4, high: 2.2 } ] } ], roof: pitched( { as: 'lean', over: 0.05 }, 24, 0.2 ) } );
	const porch = across( [ x + at[ 0 ], wide / 2 + aisle + 2.5 ], 0, 3.2, 2.8, 2.3, { pitch: 48, eave: 0.15, rafter: 0.12, cover: 0.1 }, { of: 'wall', thick: 0.45, storeys: [ { high: 2.3, opens: [ [ arched( 'arcade', 1.6, 1.5, 0, 1.6, 'pointed', 1.1, { ring: 0.28 } ) ] ] } ] } );
	const east = carried( { on: box( cl, cw, [ x + long + cl / 2, 0 ] ), of: [ 'wall', 'wall', 'wall', null ], thick: 0.75, storeys: [ { high: ch, opens: [ [ light( [ 0.3 * cl, 0.72 * cl ], 0.9 ) ], undefined, [ light( [ 0.3 * cl, 0.72 * cl ], 0.9 ) ] ] } ], gable: { of: 'wall', opens: [ arched( 'traceried', cw / 2, 2.5, 1.6 - ch, 1.9, 'pointed', 2, { lights: 3, ring: 0.32 } ) ] }, props: [ { side: 1, at: 'corner', wide: 0.6, stages: stage }, { side: 2, at: 'corner', wide: 0.6, stages: stage } ], roof: pitched( { as: 'gables', over: 0 }, pitch, 0.25, { past: { as: 'line', high: 0.2 } } ) } );
	return together( churchTower(), body, south, porch, east );

}

/** The church of an abbey of white monks: a nave without windows over its aisles, arms across it, a round apse, a tower of eight sides on the crossing. x goes from the west to the east. */
export function abbeyChurch( { long = 16.5, wide = 9.4, high = 9.6, aisle = 5, arms = 20.4, apse = 4.6 }: { long?: number; wide?: number; high?: number; aisle?: number; arms?: number; apse?: number } = {} ): Skeleton {

	const t = 1.2, low = 4.4, ax = 7, slit = ( at: readonly number[], foot: number ) => arched( 'lancet', at, 0.55, foot, 1.1, 'arc', 0.27, { sunk: 0.4, ring: 0.3 } );
	const nave = carried( { on: box( long + 1, wide, [ - long / 2 - 0.5, 0 ] ), of: 'wall', thick: t, storeys: [ { high, opens: [ undefined, undefined, undefined, [ arched( 'portal', wide / 2, 1.9, 0, 2.3, 'arc', 0.95, { ring: 0.4 } ), arched( 'lancet', [ wide / 2 - 1.8, wide / 2 + 1.8 ], 0.8, 5.6, 1.7, 'arc', 0.4, { sunk: 0.3, ring: 0.32 } ) ] ] } ], roof: pitched( { as: 'gables', over: 0.1 }, 26, 0.35 ) } );
	const aisles = [ 1, - 1 ].map( ( e ) => moved( carried( { on: box( long, aisle, [ - e * long / 2, wide / 2 + aisle / 2 ] ), of: [ 'wall', e > 0 ? null : 'wall', null, e > 0 ? 'wall' : null ], thick: 1, storeys: [ { high: low, opens: [ [ slit( evenly( 3, long, 3 ), 1.5 ) ], undefined, undefined, undefined ] } ], roof: pitched( { as: 'lean', over: 0.05 }, 27, 0.3 ) } ), [ 0, 0, 0 ], e > 0 ? 0 : Math.PI ) );
	const transept = carried( { on: box( ax, arms, [ ax / 2, 0 ] ), of: 'wall', thick: t, storeys: [ { high: high - 1.4, opens: [ [ arched( 'lancet', ax / 2, 0.8, 4.6, 1.5, 'arc', 0.4, { sunk: 0.3, ring: 0.32 } ) ], [ slit( [ 3.4, arms - 3.4 ], 1.8 ) ], [ slit( [ ax / 2 ], 4.6 ) ] ] } ], roof: pitched( { as: 'gables', over: 0.1 }, 24, 0.3, { toward: true } ) } );
	const choir = carried( { on: box( 1.6, 2 * apse, [ ax + 0.8, 0 ] ), of: [ 'wall', null, 'wall', null ], thick: t, storeys: [ { high: high - 1.4 } ], roof: pitched( { as: 'gables', over: 0.1 }, 26, 0.3 ) } );
	const round = carried( { on: { round: apse, at: [ ax + 1.4, 0 ] }, of: 'wall', thick: t, storeys: [ { high: high - 2.4, opens: [ [ arched( 'lancet', [ 50, 90, 130 ], 0.75, 2.4, 1.5, 'arc', 0.38, { sunk: 0.35, ring: 0.32 } ) ] ], bands: [ { of: 'string', at: high - 2.6 } ] } ], roof: pitched( { as: 'cone' }, 24, 0.3 ) } );
	const peak = high + 1, square = carried( { on: box( 4.4, 4.4, [ ax / 2, 0 ] ), of: 'tower', thick: 0.6, storeys: [ { high: 2.6, opens: Array.from( { length: 4 }, () => [ { as: 'bare', at: 2.2, wide: 0.9, foot: 1.5, high: 0, round: true, ring: 0.2 } ] ) } ] }, peak - 0.4 ), bell = carried( { on: box( 3.8, 3.8, [ ax / 2, 0 ] ), of: 'tower', thick: 0.5, storeys: [ { high: 2.9, bands: [ { of: 'string', at: - 0.1 } ], opens: Array.from( { length: 4 }, () => [ arched( 'bare', [ 1.15, 2.65 ], 0.9, 0.6, 1.5, 'arc', 0.45, { ring: 0.25 } ) ] ) } ], roof: pitched( { as: 'hips' }, 77, 0.12, { of: 'spire', rafter: 0.04, cover: 0.12 } ) }, peak + 2.2 );
	return together( nave, ...aisles, transept, choir, round, square, bell, bones( { vaults: [ { as: 'barrel', corners: box( long + ax, wide - 2 * t, [ ( ax - long ) / 2, 0 ] ), spring: high - 3.4, rise: 3, thick: 0.16, arch: 'pointed' } ] } ) );

}

/** The walk round a cloister: arches on pairs of columns, a roof that leans on the houses about it. */
export function cloister( { side = 16, deep = 3.4, n = 6, high = 3.5 }: { side?: number; deep?: number; n?: number; high?: number } = {} ): Skeleton {

	// (the roofs of two walks meet at an inner corner: each gets longer as it goes up from the garden)
	const roof = roofed( box( side - 1.2, deep + 0.6, [ 0, - side / 2 - deep / 2 + 0.3 ] ), high, pitched( { as: 'lean', over: 0 }, 24, 0.3 ) );
	roof.roofs = roof.roofs.map( ( r ) => ( { ...r, sides: r.sides.map( ( s ) => ( { ...s, ends: [ { hip: - 1 }, { hip: - 1 } ] as const } ) ) } ) );
	return together( ...Array.from( { length: 4 }, ( _, k ) => { const h = side / 2, one = together( carried( { on: box( side, 0.6, [ 0, h - 0.3 ] ), of: [ 'low', null, null, null ], thick: 0.6, storeys: [ { high: 0.6 } ] } ), arcade( [ - h, 0.6, h - 0.3 ], [ h, 0.6, h - 0.3 ], { n, spring: 1.5, head: high - 0.6, thick: 0.5, between: 0.42, post: 0.085, deep: 2, rise: 0.5, ring: 0.24, opens: 'arcade', posts: 'colonnette', ends: [ false, false ] } ) ); return moved( one, [ 0, 0, 0 ], k * Math.PI / 2 ); } ),
		...Array.from( { length: 4 }, ( _, k ) => { const h = side / 2; return moved( carried( { on: box( 0.9, 0.9, [ - h + 0.45, h - 0.45 ] ), of: 'wall', thick: 0.3, storeys: [ { high: high - 0.6 } ] }, 0.6 ), [ 0, 0, 0 ], k * Math.PI / 2 ); } ),
		...Array.from( { length: 4 }, ( _, k ) => { const h = side / 2, one = carried( { on: box( side + 2 * deep, 0.7, [ 0, - h - deep - 0.35 ] ), of: [ 'wall', null, null, null ], thick: 0.7, storeys: [ { high: high + 2.4 } ] } ); return moved( together( one, roof ), [ 0, 0, 0 ], k * Math.PI / 2 ); } ) );

}

/** So many bays of a cathedral: a nave on piers, its vault held from outside by half arches in two flights over the aisles, all of its upper wall glass. x goes along it. */
export function cathedral( { bays = 3, bay = 6.8, nave = 12.4, aisle = 6.4, high = 32, low = 13.5 }: { bays?: number; bay?: number; nave?: number; aisle?: number; high?: number; low?: number } = {} ): Skeleton {

	const long = bays * bay, h = nave / 2, t = 1, places = Array.from( { length: bays + 1 }, ( _, k ) => - long / 2 + k * bay ), mid = Array.from( { length: bays }, ( _, k ) => ( k + 0.5 ) * bay ), up = low + 4.6, tall = high - up - 1;
	const half = ( e: 1 | - 1 ): Skeleton => {

		const outer = h + aisle + t, main = arcade( [ - long / 2, 0, h + t / 2 ], [ long / 2, 0, h + t / 2 ], { n: bays, spring: 7.6, head: low - 0.4, thick: t, between: 1.35, post: 0.62, arch: 'pointed', rise: 0.8, ring: 0.42, opens: 'arcade', posts: 'pier' } );
		const upper = carried( { on: box( long, t, [ 0, h + t / 2 ] ), of: [ 'wall', null, null, null ], thick: t, storeys: [ { high: up - low + 0.4, opens: [ [ arched( 'niche', mid.flatMap( ( m ) => [ - 1.65, - 0.55, 0.55, 1.65 ].map( ( v ) => m + v ) ), 0.8, 1.6, 1.5, 'pointed', 0.7, { ring: 0.2 } ) ] ], bands: [ { of: 'string', at: 0.9 } ] }, { high: high - up, opens: [ [ arched( 'cathedralwindow', mid, bay - 1.7, 0.8, tall - 5.4, 'pointed', 4.5, { lights: 4, ring: 0.4 } ) ] ], bands: [ { of: 'string', at: 0 }, { of: 'cornice', at: high - up - 0.4 } ] } ], head: { of: 'parapet', thick: 0.3, high: 1, sides: [ 0 ] } }, low - 0.4 );
		const side = carried( { on: box( long, t, [ 0, outer - t / 2 ] ), of: [ 'wall', null, null, null ], thick: t, storeys: [ { high: low - 1.2, opens: [ [ arched( 'cathedralwindow', mid, bay - 2.2, 3, 4.2, 'pointed', 3.6, { lights: 2, ring: 0.36 } ) ] ], bands: [ { of: 'string', at: 2.6 }, { of: 'cornice', at: low - 1.7 } ] } ] } ), lean = roofed( box( long, aisle + t, [ 0, h + t + aisle / 2 + t / 2 ] ), low - 1.2, pitched( { as: 'lean', over: 0 }, 22, 0.05, { of: 'aisle' } ) );
		// (before every pier a buttress that goes up past the aisle's roof, and from it two half arches to the wall)
		const props = places.map( ( x ): Skeleton => {

			const a = up + 3.6, stand = buttressed( [ x, 0, outer ], [ 0, 0, 1 ], 1.25, [ { out: 2.6, high: 5 }, { out: 2.2, high: low }, { out: 1.8, high: up + 7.4 } ], { high: 6, back: 0.9 } ), flight = ( y: number, rise: number ) => { const { walls, slopes } = flying( [ x, y, outer + 0.05 ], [ x, y, h + t ], 0.55, { rise, ring: 0.36, deep: 0.28, falls: rise + 0.3 } ); return bones( { walls: walls.map( ( w ) => ( { ...w, as: 'free' as const, of: 'flyer', out: [ 1, 0, 0 ] as Vec } ) ), slopes } ); };
			return together( stand, flight( a - 2.6, 4.4 ), flight( a + 2.6, 4.4 ), carried( { on: box( 0.7, 0.4, [ x, h + t + 0.2 ] ), of: [ 'wall', 'wall', null, 'wall' ], thick: 0.2, storeys: [ { high: high - low + 1 } ] }, low - 0.6 ) );

		} );
		return moved( together( main, upper, side, lean, ...props ), [ 0, 0, 0 ], e > 0 ? 0 : Math.PI );

	}, webs = Array.from( { length: bays }, ( _, k ) => ( { as: 'ribs' as const, corners: box( bay, nave, [ ( k + 0.5 ) * bay - long / 2, 0 ] ), spring: high - 8.6, rise: 6.6, crown: 7, thick: 0.18, arch: 'pointed' as const } ) );
	const aisled = [ 1, - 1 ].flatMap( ( e ) => Array.from( { length: bays }, ( _, k ) => ( { as: 'ribs' as const, corners: box( bay, aisle, [ ( k + 0.5 ) * bay - long / 2, e * ( h + t + aisle / 2 ) ] ), spring: 7.6, rise: 4.3, crown: 4.5, thick: 0.16, arch: 'pointed' as const } ) ) );
	return together( half( 1 ), half( - 1 ), roofed( box( long, nave + 0.9 ), high, pitched( { as: 'gables', over: 0 }, 56, 0, { of: 'high', rafter: 0.2, truss: { as: 'king', every: 3.4, ends: 0.6 } } ) ), bones( { vaults: [ ...webs, ...aisled ] } ) );

}

/** A church of staves: a high nave on masts, an aisle round it, an open gallery round that, each under a roof of its own; gables over the doors, a turret of three stages. x goes from the west to the east. */
export function staveChurch( { nave = [ 6.2, 4.4 ], aisle = 1.45, gallery = 1.3, pitch = 62 }: { nave?: readonly [ number, number ]; aisle?: number; gallery?: number; pitch?: number } = {} ): Skeleton {

	const [ a, b ] = nave, t = 0.12, on = box( a, b ), mid = moveOut( on, () => aisle ), out = moveOut( mid, () => gallery ), skirt = ( upto: number, p: number ): Roofing => pitched( { as: 'skirt', upto }, p, 0.45, { rafter: 0.1, cover: 0.09 } );
	// (each roof ends against the wall within it)
	const g = 1.95, y1 = g + 0.1 + gallery * Math.tan( 44 * DEG ), m = y1 + 1.25, y2 = m + aisle * Math.tan( 48 * DEG ), top = y2 + 3, high = b / 2 * Math.tan( pitch * DEG );
	const walk = carried( { on: out, of: 'gallery', thick: t, storeys: [ { high: g, opens: [ 0, 1, 2, 3 ].map( ( i ) => { const l = i % 2 ? b + 2 * aisle + 2 * gallery : a + 2 * aisle + 2 * gallery, door = i % 2 ? i === 3 ? l / 2 : - 9 : i ? - 9 : 0.36 * l; return [ arched( 'bare', evenly( Math.round( l / 0.82 ), l, 0.62 ).filter( ( v ) => Math.abs( v - door ) > 0.85 ), 0.52, 1.05, 0.4, 'arc', 0.26, { ring: 0 } ), ...door > 0 ? [ opens( 'bare', door, 1.1, 0, 1.75, { ring: 0 } ) ] : [] ]; } ) } ], roof: skirt( gallery, 44 ) } );
	const middle = carried( { on: mid, of: 'wall', thick: t, storeys: [ { high: m } ], roof: skirt( aisle, 48 ) } ), body = carried( { on, of: 'body', thick: t, storeys: [ { high: top, opens: [ 0, 1, 2, 3 ].map( ( i ) => [ { as: 'bare', at: evenly( i % 2 ? 2 : 4, i % 2 ? b : a, 0.9 ), wide: 0.34, foot: top - 0.95, high: 0, round: true, ring: 0 } ] ) } ], roof: pitched( { as: 'gables', over: 0.42 }, pitch, 0.42, { rafter: 0.14, cover: 0.09, truss: { as: 'scissor', every: 1.8, ends: 0.9, post: [ 0.18, 0.14 ], beam: [ 0.18, 0.14 ] } } ), gable: { of: 'gable', out: 0.03 } } );
	const within = moveOut( on, () => - t - 0.2 ), masts = within.flatMap( ( [ x, z ], i ) => { const [ u, w ] = within[ ( i + 1 ) % 4 ], n = i % 2 ? 2 : 4; return Array.from( { length: n }, ( _, k ) => { const p = [ x + ( u - x ) * k / n, z + ( w - z ) * k / n ]; return { of: 'mast', foot: [ p[ 0 ], 0.3, p[ 1 ] ] as Vec, head: [ p[ 0 ], top, p[ 1 ] ] as Vec, radius: 0.16, corner: k === 0 }; } ); } );
	const [ ox, oz ] = [ a / 2 + aisle + gallery, b / 2 + aisle + gallery ], small = { pitch: 60, eave: 0.3, rafter: 0.1, cover: 0.09 }, west = - Math.PI / 2, door = [ [ arched( 'bare', 1.05, 1.05, 0, 1.6, 'arc', 0.5, { ring: 0 } ) ] ];
	// (a gable over each door and one over it in the roof above, a cross on every one)
	const gabled = ( at: readonly [ number, number ], foot: number, wide: number, to: number, high: number, turn: number, of: string, storeys?: Array<{ high: number; opens: Opens[][] }> ): Skeleton => { const y = foot + high + wide / 2 * Math.tan( 60 * DEG ) + 0.16, way: Vec = [ Math.cos( turn ), 0, - Math.sin( turn ) ], p: Vec = [ at[ 0 ] + 0.08 * Math.sin( turn ), y, at[ 1 ] + 0.08 * Math.cos( turn ) ]; return together( across( at, foot, wide, to, high, small, { of, thick: t, turn, storeys } ), bones( { posts: [ { of: 'cross', foot: p, head: [ p[ 0 ], y + 0.8, p[ 2 ] ], radius: 0.05, corner: false, way } ] } ) ); };
	const gables = [ ...[ [ [ - ox - 0.35, 0 ], west ], [ [ - 0.14 * 2 * ox, oz + 0.35 ], 0 ] ].map( ( [ at, turn ] ) => gabled( at as [ number, number ], 0, 2.1, 2.2, 2.3, turn as number, 'porch', [ { high: 2.3, opens: door } ] ) ), ...[ [ [ - a / 2 - aisle - 0.1, 0 ], west ], [ [ - 0.14 * 2 * ox, b / 2 + aisle + 0.1 ], 0 ] ].map( ( [ at, turn ] ) => gabled( at as [ number, number ], y1 - 0.4, 2, 1.7, m - y1 + 0.6, turn as number, 'gable' ) ) ];
	const stage = ( y: number, s: number, h: number, roof: Roofing ) => carried( { on: box( s, s ), of: 'turret', thick: 0.08, storeys: [ { high: h, opens: Array.from( { length: 4 }, () => [ opens( 'bare', s / 2, 0.36 * s, 0.35 * h, 0.42 * h, { ring: 0 } ) ] ) } ], roof }, y ), ridge = top + high;
	// (the choir and its round end)
	const choir = carried( { on: box( 3.6, 3.6, [ ox + 1.2, 0 ] ), of: [ 'wall', 'wall', 'wall', null ], thick: t, storeys: [ { high: m + 0.6 } ], roof: pitched( { as: 'gables', over: 0.35 }, pitch, 0.35, { rafter: 0.12, cover: 0.09 } ) } ), apse = carried( { on: { round: 1.6, at: [ ox + 3, 0 ] }, of: 'wall', thick: t, storeys: [ { high: g + 0.6 } ], roof: pitched( { as: 'cone' }, 55, 0.3, { rafter: 0.08, cover: 0.09 } ) } );
	return together( walk, middle, body, ...gables, choir, apse, stage( ridge - 0.75, 1.55, 2.5, pitched( { as: 'gables', over: 0.3 }, 58, 0.3, { rafter: 0.07, cover: 0.09 } ) ), stage( ridge + 2.4, 0.95, 1.3, pitched( { as: 'hips' }, 58, 0.3, { rafter: 0.06, cover: 0.08 } ) ), stage( ridge + 3.9, 0.5, 0.85, pitched( { as: 'hips' }, 76, 0.2, { rafter: 0.05, cover: 0.07 } ) ), bones( { posts: [ ...masts, ...[ - 1, 1 ].flatMap( ( e ) => ( [ [ a / 2 + 0.36, ridge + 0.06, 1.5 ], [ 0.98, ridge + 1.8 + 0.775 * Math.tan( 58 * DEG ), 1.15 ] ] as const ).map( ( [ x, y, h ] ) => ( { of: 'dragon', foot: [ e * x, y, 0 ] as Vec, head: [ e * x, y + h, 0 ] as Vec, radius: 0.05, corner: false, way: [ e, 0, 0 ] as Vec } ) ) ) ] } ), carried( { on: moveOut( out, () => 0.15 ), of: 'foot', thick: 0.5, storeys: [ { high: 0.3 } ] }, - 0.3 ) );

}
