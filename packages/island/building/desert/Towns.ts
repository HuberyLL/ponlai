// Town houses and what stands at a town's edge, as skeletons: a merchant's house with oriels of lattice, houses
// like towers of burnt brick with white bands, a gate with a horseshoe arch between two towers.
import { type CarriedStorey, type Corner, type Opens, type Panel, type Skeleton, type Vec, bones, box, carried, framing, moved, oblongArea, spandrels, together } from '../../../render/building.ts';
import { arched, bayed, field, girdled, opens, paved } from './Planning.ts';

/** A merchant's house of coral stone washed white: oriels of lattice one over the other in rows up the front, a carved door, a row of leaves along the head. `rows`: how many rows of oriels, whose storeys they begin in. */
export function orielHouse( { wide = 13.5, deep = 11, storeys = [ 4.6, 4, 3.8, 3.6 ], rows = 3, corner = 2 }: { wide?: number; deep?: number; storeys?: readonly number[]; rows?: number; corner?: number } = {} ): Skeleton {

	const at = bayed( rows, wide - 1.6, 0.8 ), door = at[ Math.floor( rows / 2 ) ], side = bayed( corner, deep - 1.6, 0.8 );
	const floors = storeys.map( ( high, k ): CarriedStorey => { const oriel = ( places: readonly number[] ): Opens[] => k ? [ { ...opens( 'oriel', places, 2.5, 0.35, high - 0.95 ), rests: 0.2 } ] : []; return { high, floor: k ? 0.3 : undefined, bands: k ? [ { of: 'string', at: 0 } ] : [], opens: k ? [ oriel( k === storeys.length - 1 ? at.filter( ( v ) => v !== door ) : at ).concat( k === storeys.length - 1 ? [ opens( 'shuttered', [ door - 0.75, door + 0.75 ], 0.85, 0.5, 2 ) ] : [] ), oriel( side ), undefined, oriel( side ) ] : [ [ arched( 'gate', door, 1.9, 0.3, 2.4, 0.95, 'arc' ), opens( 'latticed', at.filter( ( v ) => v !== door ), 1.7, 1.1, 2.2 ) ], [ opens( 'latticed', side, 1.4, 1.3, 1.9 ) ], undefined, [ opens( 'latticed', side, 1.4, 1.3, 1.9 ) ] ] }; } ), top = storeys.reduce( ( a, b ) => a + b, 0 );
	return together( carried( { on: box( wide, deep ), of: 'wall', thick: 0.6, storeys: floors, head: { of: 'leaves', thick: 0.26, high: 1.35 } } ), bones( { floors: [ { as: 'roof', of: 'roof', corners: box( wide - 0.6, deep - 0.6 ), holes: [], top: top - 0.02, thick: 0.3, way: [ 0, 0, 1 ] } ], panels: [ field( 'doorframe', [ door - wide / 2, 0, deep / 2 + 0.001 ], { ...spandrels( { arch: 'arc', wide: 1.9, spring: 2.7, rise: 0.95 }, 0, 0.26, [ - 1.7, 1.7, 0.3, 4.1 ] ) } ) ] } ), carried( { on: box( 5.4, 3.6, [ - 0.24 * wide, - 1.5 ] ), of: 'wall', thick: 0.35, storeys: [ { high: 2.9, opens: [ [ opens( 'latticed', [ 1.5, 3.9 ], 1.3, 0.8, 1.5 ) ] ] } ], head: { of: 'leaves', thick: 0.22, high: 0.7 } }, top ), paved( wide + 26, deep + 26, [ 0, 7 ], 0, 'earth' ) );

}

/** A house like a tower: stone below, burnt brick over it, every storey told by a white band; windows with a half round of coloured glass over each; a room for guests on the top. */
export function towerHouse( { wide = 8.6, deep = 8, stone = [ 3.4, 3.1 ], brick = [ 3, 3, 2.9, 2.8 ], windows = 3, loft = true }: { wide?: number; deep?: number; stone?: readonly number[]; brick?: readonly number[]; windows?: number; loft?: boolean } = {} ): Skeleton {

	const low = stone.reduce( ( a, b ) => a + b, 0 ), high = low + brick.reduce( ( a, b ) => a + b, 0 ), on = box( wide, deep ), lights = ( w: number, n: number, k: number ): Opens[] => { const at = bayed( n, w - 1.2, 0.6 ); return [ opens( 'shuttered', at, 0.95, 0.5 + 0.1 * ( k % 2 ), 1.15 ), arched( 'fanlight', at, 1.05, 1.86 + 0.1 * ( k % 2 ), 0.02, 0.5, 'arc', { ring: 0.14 } ) ]; };
	const body = carried( { on, of: 'foot', thick: 0.6, storeys: [ ...stone.map( ( h, k ): CarriedStorey => ( { high: h, opens: k ? [ [ opens( 'slot', bayed( 2, wide ), 0.42, 1.4, 0.9 ), arched( 'fanlight', wide / 2, 0.8, 1, 0.6, 0.4, 'arc', { ring: 0.14 } ) ], [ opens( 'slot', bayed( 2, deep ), 0.4, 1.4, 0.9 ) ] ] : [ [ arched( 'gate', wide * 0.36, 1.5, 0, 2, 0.75, 'arc' ), opens( 'slot', wide * 0.76, 0.35, 1.7, 0.8 ) ], [ opens( 'slot', bayed( 2, deep ), 0.35, 1.7, 0.8 ) ] ] } ) ), ...brick.map( ( h, k ): CarriedStorey => ( { high: h, of: 'upper', thick: 0.45, opens: [ lights( wide, windows, k ), lights( deep, windows, k ), lights( wide, 2, k ), lights( deep, windows, k ) ] } ) ) ], head: { of: 'parapet', thick: 0.3, high: 0.95 } } );
	const panels: Panel[] = [];
	let y = low;
	brick.forEach( ( h, k ) => { panels.push( ...girdled( k % 2 ? 'white band' : 'white zigzag', on, y - 0.24, y + 0.24 ) ); if ( k ) panels.push( ...girdled( 'white line', on, y - 0.62, y - 0.52 ) ); y += h; } );
	panels.push( ...girdled( 'white zigzag', on, high + 0.35, high + 0.85 ) );
	const room = loft ? together( carried( { on: box( 0.58 * wide, 0.62 * deep, [ - 0.15 * wide, - 0.12 * deep ] ), of: 'upper', thick: 0.4, storeys: [ { high: 3, opens: [ lights( 0.58 * wide, 2, 0 ), lights( 0.62 * deep, 2, 0 ), undefined, lights( 0.62 * deep, 2, 0 ) ] } ], head: { of: 'parapet', thick: 0.28, high: 0.6 } }, high ), bones( { panels: girdled( 'white band', box( 0.58 * wide, 0.62 * deep, [ - 0.15 * wide, - 0.12 * deep ] ), high + 2.75, high + 3.2 ), floors: [ { as: 'roof', of: 'earth', corners: box( 0.58 * wide - 0.5, 0.62 * deep - 0.5, [ - 0.15 * wide, - 0.12 * deep ] ), holes: [], top: high + 2.98, thick: 0.3, way: [ 1, 0, 0 ] } ] } ) ) : bones();
	return together( body, room, bones( { panels, floors: [ { as: 'roof', of: 'earth', corners: box( wide - 0.6, deep - 0.6 ), holes: [], top: high - 0.02, thick: 0.3, way: [ 1, 0, 0 ] } ] } ) );

}
/** Such houses side by side on a street that bends. */
export const towerStreet = (): Skeleton => together(
	moved( towerHouse(), [ - 8.9, 0, - 0.8 ], - 0.1 ), moved( towerHouse( { wide: 7.4, deep: 8.4, stone: [ 3.3, 3, 3 ], brick: [ 3, 2.9, 2.9, 2.8, 2.7 ], windows: 2 } ), [ 0.2, 0, - 2.2 ] ), moved( towerHouse( { wide: 9.2, stone: [ 3.5, 3.2 ], brick: [ 3, 3, 2.8 ], loft: true } ), [ 9.6, 0, - 1.2 ], 0.12 ), moved( towerHouse( { wide: 8, stone: [ 3.4, 3 ], brick: [ 2.9, 2.9 ], windows: 2, loft: false } ), [ 19.4, 0, 1.6 ], 0.34 ), paved( 70, 34, [ 2, 11 ], 0, 'earth' ),
);

/** A gate in a town's wall: a horseshoe arch in a frame, its stones like rays, between two square towers with steps along their heads. */
export function townGate( { half = 2.6, spring = 3.6, wide = 13, high = 11.5, tower = 5.4, thick = 5, wall = 8 }: { half?: number; spring?: number; wide?: number; high?: number; tower?: number; thick?: number; wall?: number } = {} ): Skeleton {

	const chord = half * Math.sqrt( 1 - 0.3 ** 2 ), rise = 1.3 * half, x = wide / 2, steps = { of: 'steps', thick: 0.5, high: 1.15, sill: 0.35, merlon: 0.85, gap: 0.6 }, arch = { arch: 'arc' as const, wide: 2 * chord, spring, rise }, on: Corner[] = box( wide, thick ), frame = [ - x + 0.9, x - 0.9, 0, high - 0.8 ] as const, bands = [ [ 'edging', 0.3 ], [ 'border', 0.85 ], [ 'edging', 0.24 ] ] as const, total = 1.39;
	const side = ( e: number ) => together( carried( { on: box( tower, thick + 2.6, [ e * ( x + tower / 2 - 0.05 ), 0.6 ] ), of: 'tower', thick: 1.1, storeys: [ { high: high + 1.1, opens: [ [ arched( 'niche', tower / 2, 1.5, 5.6, 1.8, 0.95, 'arc' ), opens( 'loop', tower / 2, 0.2, 2.2, 1.3 ) ] ], bands: [ { of: 'string', at: high + 0.75 } ] } ], head: steps } ), carried( { on: box( 16, 1.6, [ e * ( x + tower + 7.95 ), - 0.6 ] ), of: 'wall', thick: 0.79, storeys: [ { high: wall } ], head: steps } ) );
	const inside = ( z: number, d: 1 | - 1 ): Vec => [ 0, 0, d * z ];
	return together( carried( { on, of: 'portal', thick: thick / 2 - 0.01, storeys: [ { high, opens: [ 0, 1, 2, 3 ].map( ( i ) => i % 2 ? undefined : [ { as: i ? 'bare' : 'horseshoe', at: x, wide: 2 * chord, foot: 0, high: spring, arch: 'arc', rise, ring: 0.95 } ] ) } ], head: steps } ), side( - 1 ), side( 1 ),
		bones( { panels: [ ...framing( frame, bands.map( ( [ n, w ] ) => [ n, w ] as const ) ).map( ( { of, area } ) => field( of, inside( thick / 2, 1 ), area ) ), field( 'spandrel', inside( thick / 2, 1 ), spandrels( arch, 0, 1, [ frame[ 0 ] + total, frame[ 1 ] - total, spring - 0.6, frame[ 3 ] - total - 1.05 ] ) ), field( 'net', inside( thick / 2, 1 ), oblongArea( frame[ 0 ] + total, frame[ 1 ] - total, frame[ 3 ] - total - 1.05, frame[ 3 ] - total ) ) ] } ), paved( wide + 40, 26, [ 0, 10 ], 0, 'earth' ) );

}
