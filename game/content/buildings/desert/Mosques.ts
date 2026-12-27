// Mosques and tombs as skeletons: one court front with a portal, a dome behind it and two towers; a hall that is
// all columns; a dome on four half domes; a tomb of eight sides under a ribbed dome.
//
// They are planned by the measures by which their like differ, and drawn after real ones, whose published
// measures are the numbers they have if nothing else is said.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Hole, type Skeleton, type Wall, archArea, bones, box, carried, moved, oblongArea, outlineOf, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { arched, basin, bayed, domed, fronted, girdled, opens, paved, portal, ringed, slender } from './Planning.ts';

/** The front of a court: a portal as high as a tower with a honeycomb in its niche, a dome that swells out behind it, a tower on either hand, walls of arches in two storeys beside them that turn forward round the court. */
export function tiledMosque( { half = 9.2, spring = 16.2, rise = 9.6, wide = 25, high = 31, dome = 13, drum = 6, crown = 21.5, tower = 48, bays = 2, bay = 5.6, wings = 2 }: { half?: number; spring?: number; rise?: number; wide?: number; high?: number; dome?: number; drum?: number; crown?: number; tower?: number; bays?: number; bay?: number; wings?: number } = {} ): Skeleton {

	const long = bays * bay, storeys = [ { high: 6.6, wide: 4, spring: 3.4, rise: 2.2, as: 'cell' }, { high: 6.4, wide: 4, spring: 3.2, rise: 2.2, as: 'cell', foot: 0.05 } ], side = fronted( { n: bays, bay, storeys } ), wing = fronted( { n: wings, bay, storeys } ), great = fronted( { n: 1, bay: 9, storeys: [ { high: 13, wide: 6.2, spring: 6.2, rise: 3.7, as: 'bare' } ] } ), beside = wide / 2 + 9, z = - 13.5 - dome, hall = high - 5, tall = high + 3;
	const minaret = ( e: number ) => slender( { at: [ e * ( wide / 2 - 1.6 ), - 3.4 ], foot: 0, tip: 1.6, stages: [
		{ radius: 1.75, high: tall, belts: [ [ 'girth', 0.55, 1 ] ] }, { radius: 1.6, high: tower - tall - 9, belts: [ [ 'girth', 0, 0.82 ] ], balcony: { out: 1, high: 1.7, rail: 1.05, cells: 16, tiers: 4 } }, { radius: 1.05, high: 5.2, belts: [ [ 'girth', 0.05, 0.9 ] ] },
	], cap: { as: 'dome', high: 2.2, out: 0.12 } } );
	return together(
		portal( { wide, high, thick: 1.6, half, spring, rise, deep: 7.5, square: 0.55, comb: { cells: 12, tiers: 8 }, bands: [ [ 'edging', 0.45 ], [ 'border', 1.5 ], [ 'edging', 0.35 ] ], dado: 2.4, opens: [ arched( 'bare', half, 7.4, 0, 9.4, 4.4 ), arched( 'niche', [ half - 6.6, half + 6.6 ], 2.4, 0.05, 4.2, 1.5 ), arched( 'screen', [ half - 6.6, half + 6.6 ], 2.2, 8.4, 2.8, 1.4 ) ], sides: [ arched( 'niche', 3, 2.8, 0.05, 4.2, 1.8 ), arched( 'screen', 3, 2.4, 8.4, 2.8, 1.4 ) ] } ),
		minaret( - 1 ), minaret( 1 ),
		carried( { on: box( 2 * dome + 5, 2 * dome + 7.9, [ 0, z + 1.45 ] ), of: 'wall', thick: 1.2, storeys: [ { high: hall - 3, opens: [ [ arched( 'bare', dome + 2.5, 7.4, 0, 9.4, 4.4 ) ] ] } ] } ), carried( { on: ringed( 8, dome + 0.8, [ 0, z ] ), of: 'wall', thick: 0.8, storeys: [ { high: 3.4 } ] }, hall - 3 ),
		paved( 2 * dome + 5, 2 * dome + 5, [ 0, z ], hall - 3.02, 'roof' ), paved( 2 * half + 2, 2 * dome + 12, [ 0, z + 3.4 ], 0.02 ),
		domed( { at: [ 0, z ], foot: hall, radius: dome, drum, high: crown, windows: { n: 16, wide: 1.1, high: 1.8, as: 'screen' }, belts: [ [ 'girdle', 0.02, 0.22 ], [ 'belt', 0.22, 0.8 ], [ 'girdle', 0.8, 0.98 ] ], tip: 2.6 } ),
		moved( great, [ wide / 2, 0, - 1.2 ] ), moved( great, [ - beside, 0, - 1.2 ] ), moved( side, [ beside, 0, - 1.2 ] ), moved( side, [ - beside - long, 0, - 1.2 ] ),
		moved( wing, [ beside + long, 0, - 1.2 ], - Math.PI / 2 ), moved( wing, [ - beside - long, 0, - 1.2 + wings * bay ], Math.PI / 2 ),
		paved( 2 * beside + 2 * long, wings * bay + 7, [ 0, wings * bay / 2 + 2.3 ], 0.02 ), basin( 9, 5, [ 0, wings * bay - 1.2 ] ),
	);

}

/** Two arches one over the other between every two columns: the lower one free, like a horseshoe, the upper one round and with a wall on it; a flat ceiling over all. The rows run away from who looks at them. */
export function columnHall( { rows = 6, bays = 8, apart = 6.9, bay = 3, column = 2.95, second = 5.25, ceiling = 8.6, pier = 0.62 }: { rows?: number; bays?: number; apart?: number; bay?: number; column?: number; second?: number; ceiling?: number; pier?: number } = {} ): Skeleton {

	const R = ( bay - 0.5 ) / 2, half = R * Math.sqrt( 1 - 1 / 9 ), rise = R * 4 / 3, ring = 0.48, long = bays * bay;
	const row = ( x: number, open: boolean ): Skeleton => {

		const z = ( k: number ) => - k * bay, at = ( k: number, y: number ): Vec => [ x, y, z( k ) ], out: Vec = [ 1, 0, 0 ];
		// (over the lower arch there is nothing: the wall ends where its stones do. Its stones stand on the pier's foot)
		const line = outlineOf( { as: 'arc', wide: 2 * half, rise }, ring, 0.12 ), lower = Array.from( { length: bays }, ( _, k ): Wall => { const right = line.filter( ( p, i ) => p[ 1 ] > 0.02 && ( i === 0 || p[ 1 ] > line[ i - 1 ][ 1 ] - 1e-6 ) && p[ 0 ] < bay / 2 - pier / 2 + 0.05 ), pts = [ ...right.map( ( [ a, b ] ) => [ bay / 2 - a, b ] as const ), ...right.slice( 0, - 1 ).reverse().map( ( [ a, b ] ) => [ bay / 2 + a, b ] as const ) ], up = pts.sort( ( a, b ) => a[ 0 ] - b[ 0 ] ), first = up[ 0 ], last = up[ up.length - 1 ]; return { as: 'wall', of: 'lower', from: at( k + 1, column ), to: at( k, column ), thick: 0.46, out, head: [ [ 0, first[ 1 ] ], ...up.filter( ( p ) => p[ 0 ] > 0.01 && p[ 0 ] < bay - 0.01 ), [ bay, last[ 1 ] ] ], holes: [ { at: bay / 2, wide: 2 * half, foot: 0, head: 0, rise, ring, arch: 'arc' } ] }; } );
		const upper: Wall = { as: 'wall', of: 'upper', from: at( bays, column ), to: at( 0, column ), thick: pier, out, head: [ [ 0, ceiling - column - 0.35 ], [ long, ceiling - column - 0.35 ] ], holes: Array.from( { length: bays }, ( _, k ): Hole => ( { at: ( k + 0.5 ) * bay, wide: bay - pier, foot: 0, head: second - column, rise: ( bay - pier ) / 2, ring: 0.58, arch: 'arc' } ) ) };
		return open ? bones( { walls: [ ...lower, upper ], posts: Array.from( { length: bays + 1 }, ( _, k ) => ( { of: 'column', foot: at( k, 0.02 ), head: at( k, column ), radius: 0.2, corner: false } ) ) } ) : bones();

	}, wide = ( rows - 1 ) * apart;
	return together( ...Array.from( { length: rows }, ( _, i ) => row( i * apart - wide / 2, true ) ), paved( wide + 2 * apart, long + 6, [ 0, - long / 2 + 2 ] ), bones( { floors: [ { as: 'floor', of: 'ceiling', corners: box( wide + 2 * apart, long, [ 0, - long / 2 ] ), holes: [], top: ceiling, thick: 0.35, way: [ 1, 0, 0 ] } ] } ),
		carried( { on: box( wide + 2 * apart, 1, [ 0, - long - 0.5 ] ), of: 'court', thick: 0.9, storeys: [ { high: ceiling, opens: [ [ arched( 'mihrab', wide / 2 + apart, 2.4, 0, 2.6, 1.7, 'arc' ), arched( 'screen', bayed( rows + 1, wide + 2 * apart ).filter( ( v ) => Math.abs( v - wide / 2 - apart ) > 2 ), 1.4, 4.6, 1.2, 0.95, 'arc' ) ] ] } ] } ) );

}

/** A great dome on four half domes, small ones in the corners, each lower than the last, all under lead; a porch of columns under small domes; pencil towers. */
export function domedMosque( { dome = 9.7, crown = 37, square = 40, wall = 15.5, tower = 55, towers = 2, porch = 5 }: { dome?: number; crown?: number; square?: number; wall?: number; tower?: number; towers?: number; porch?: number } = {} ): Skeleton {

	const inner = 2 * dome + 2.6, block = 26.4, drum = 2.6, high = crown - block - drum, half = 9.2, spring = 17.2, far = inner / 2 - 0.7, turrets = [ [ - 1, 1 ], [ 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ] ], side = square / 2;
	const facade = [ opens( 'grated', bayed( 6, square ), 1.5, 1.4, 2.3 ), arched( 'glazed', bayed( 6, square ), 1.4, 5.8, 1.6, 0.85, 'pointed' ), arched( 'glazed', bayed( 6, square ), 1.3, 9.9, 1.5, 0.8, 'pointed' ) ], door = [ arched( 'gate', square / 2, 3, 0, 3.6, 1.2, 'tudor' ), ...facade.map( ( o ) => ( { ...o, at: ( o.at as number[] ).filter( ( v ) => Math.abs( v - square / 2 ) > 3.6 ) } ) ) ];
	const minaret = ( e: number ) => slender( { at: [ e * ( side + 1.4 ), side - 1.6 ], tip: 2.4, stages: [ { radius: 2, high: 13, sides: 12 }, { radius: 1.62, high: 13, sides: 12, balcony: { out: 1, high: 1.7, rail: 1.1, cells: 12, tiers: 3 } }, { radius: 1.5, high: 10.5, sides: 12, balcony: { out: 0.95, high: 1.6, rail: 1.1, cells: 12, tiers: 3 } }, { radius: 1.36, high: tower - 47.5, sides: 12 } ], cap: { as: 'cone', high: 8.6, out: 0.3 } } );
	const bay = square / ( porch + 1 ), z = side + bay / 2, arcs = ( n: number, turn: number, at: Vec ) => moved( carried( { on: box( n * bay, 0.6, [ n * bay / 2, 0 ] ), of: [ 'arcade', null, 'arcade', null ], thick: 0.3, storeys: [ { high: 4.3, opens: [ [ arched( 'bare', bayed( n, n * bay ), bay - 0.8, 0, 0.02, 0.53 * bay, 'pointed', { ring: 0.34 } ) ], undefined, [ arched( 'bare', bayed( n, n * bay ), bay - 0.8, 0, 0.02, 0.53 * bay, 'pointed', { ring: 0.34 } ) ] ] } ] }, 4.2 ), at, turn );
	const front = side + bay, wide = porch * bay;
	return together(
		carried( { on: box( square, square ), of: 'wall', thick: 1.6, storeys: [ { high: wall, opens: [ door, facade, facade, facade ], bands: [ { of: 'cornice', at: wall - 0.35 } ] } ] } ), paved( square, square, [ 0, 0 ], wall - 0.05, 'roof' ),
		// (the block in the middle that the great arches make, a tower on each of its corners)
		carried( { on: box( inner, inner ), of: 'wall', thick: 1.2, storeys: [ { high: block - wall, opens: Array.from( { length: 4 }, () => [ arched( 'glazed', [ 3.4, inner - 3.4 ], 1.2, 6.2, 1.4, 0.8, 'pointed' ) ] ), bands: [ { of: 'cornice', at: block - wall - 0.3 } ] } ] }, wall ), paved( inner, inner, [ 0, 0 ], block - 0.05, 'roof' ),
		domed( { at: [ 0, 0 ], foot: block, radius: dome + 0.7, drum, high, curve: 'bowl', windows: { n: 24, wide: 1.15, high: 1.1, as: 'glazed' }, tip: 2.6 } ),
		...[ 0, 1, 2, 3 ].map( ( k ) => { const a = k * Math.PI / 2, x = far * Math.sin( a ), y = far * Math.cos( a ); return domed( { at: [ x, y ], foot: spring - 2.6, radius: half, drum: 2.6, high: block - spring - 0.9, curve: 'bowl', of: 'halfdome', windows: { n: 24, wide: 1.1, high: 1, as: 'glazed' }, tip: 0 } ); } ),
		...turrets.map( ( [ x, y ] ) => together( carried( { on: ringed( 8, 2.3, [ x * ( inner / 2 - 0.6 ), y * ( inner / 2 - 0.6 ) ] ), of: 'turret', thick: 0.5, storeys: [ { high: block + 2.2 - wall, bands: [ { of: 'cornice', at: block + 2 - wall } ] } ] }, wall ), domed( { at: [ x * ( inner / 2 - 0.6 ), y * ( inner / 2 - 0.6 ) ], foot: block + 2.2, radius: 2.4, drum: 0, high: 2.2, curve: 'bowl', of: 'cupola', tip: 1.2 } ), domed( { at: [ x * ( side - 5.2 ), y * ( side - 5.2 ) ], foot: wall, radius: 4.1, drum: 1.9, high: 3.4, curve: 'bowl', of: 'cupola', windows: { n: 12, wide: 0.9, high: 0.7, as: 'glazed' }, tip: 1.4 } ) ) ),
		...( towers === 2 ? [ - 1, 1 ] : [ 1 ] ).map( minaret ),
		// (the porch: columns, arches between them and back to the wall, a small dome over every bay)
		arcs( porch, 0, [ - wide / 2, 0, front - 0.3 ] ), ...Array.from( { length: porch + 1 }, ( _, k ) => bones( { posts: [ { of: 'column', foot: [ - wide / 2 + k * bay, 0.3, front - 0.3 ], head: [ - wide / 2 + k * bay, 4.2, front - 0.3 ], radius: 0.36, corner: false } ] } ) ), ...[ 0, 1 ].map( ( e ) => arcs( 1, e ? Math.PI / 2 : - Math.PI / 2, e ? [ wide / 2 - 0.3, 0, front ] : [ - wide / 2 + 0.3, 0, side ] ) ),
		paved( wide, bay, [ 0, z ], 8.5, 'roof' ), ...bayed( porch, wide, - wide / 2 ).map( ( x ) => domed( { at: [ x, z ], foot: 8.5, radius: bay / 2 - 0.5, drum: 0.6, high: 2.1, curve: 'bowl', of: 'cupola', tip: 0.9 } ) ),
		paved( wide + 1, bay + 1, [ 0, z ], 0.3 ), paved( square + 24, 30, [ 0, side + 15 ], 0.01 ),
	);

}

/** A tomb of eight sides, a deep arch in each, a tall drum with a belt of tiles and a dome with ribs that swells out over it on a honeycomb. */
export function ribbedTomb( { near = 9.6, wall = 12.4, dome = 7.5, drum = 7.1, high = 12.5, ribs = 64, gate = true, towers = 19 }: { near?: number; /** how high the two towers beside it are, 0 for none */ towers?: number; wall?: number; dome?: number; drum?: number; high?: number; ribs?: number; gate?: boolean } = {} ): Skeleton {

	const on = ringed( 8, near ), side = 2 * near * Math.tan( Math.PI / 8 ), open = [ arched( 'niche', side / 2, 0.52 * side, 0.6, 5.4, 3, 'tudor' ) ], ring = 0.1;
	const faces = girdled( 'x', on, 0, 1 ), dressed = faces.flatMap( ( f, i ) => i ? [ { ...f, of: 'dado', area: { ...oblongArea( 0, side, 0, 1.5 ), holes: [ archArea( { arch: 'tudor', wide: 0.52 * side, foot: 0.6, spring: 6, rise: 3 }, side / 2, ring ) ] } }, { ...f, of: 'banna', area: { ...oblongArea( 0, side, 1.5, 9.6 ), holes: [ archArea( { arch: 'tudor', wide: 0.52 * side, foot: 0.6, spring: 6, rise: 3 }, side / 2, ring ) ] } }, { ...f, of: 'border level', area: oblongArea( 0, side, 9.8, wall - 0.5 ) } ] : [] );
	const front = gate ? portal( { wide: 9.6, high: wall + 2.4, thick: 1, half: 2.9, spring: 6.6, rise: 3.4, deep: 4.2, comb: { cells: 8, tiers: 5 }, bands: [ [ 'edging', 0.3 ], [ 'border', 0.9 ], [ 'edging', 0.25 ] ], dado: 1.5, opens: [ arched( 'door', 2.9, 1.9, 0, 2.5, 1.2 ) ] } ) : bones();
	return together(
		carried( { on, of: 'wall', thick: 1.6, storeys: [ { high: wall, opens: on.map( ( _, i ) => i || ! gate ? open : [] ) } ] } ), bones( { panels: dressed, floors: [ { as: 'roof', of: 'roof', corners: ringed( 8, near - 0.05 ), holes: [], top: wall - 0.02, thick: 0.25, way: [ 1, 0, 0 ] } ] } ),
		domed( { at: [ 0, 0 ], foot: wall, radius: dome, drum, high, curve: 'fluted', of: 'ribbed', ribs: { count: ribs, deep: 0.3 }, belts: [ [ 'girdle', 0.02, 0.12 ], [ 'belt', 0.12, 0.8 ] ], comb: { reach: 0.42, high: 1.1, cells: ribs / 2, tiers: 3 }, tip: 1.7 } ),
		moved( front, [ 0, 0, near + 3.3 ] ),
		// (a round tower on either hand, a honeycomb for its head)
		...towers ? [ - 1, 1 ].map( ( e ) => slender( { at: [ e * ( near + 4.4 ), near + 1 ], stages: [ { radius: 1.75, high: towers, belts: [ [ 'girth', 0.12, 0.97 ] ], balcony: { out: 0.85, high: 2.2, rail: 0.5, cells: 16, tiers: 4 } } ], cap: { as: 'none', high: 0 } } ) ) : [], paved( 60, 34, [ 0, near + 6 ], 0.02 ),
	);

}
