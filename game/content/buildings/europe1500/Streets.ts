// Town houses that stand wall to wall: merchants' houses on a canal, each with a gable of its own; a great street
// of flats, one cornice and one roof for all of it; a terrace of brick with a bay to every house and a public house
// at its corner.
//
// Each is a narrow front in bays and storeys ( render/building/plan/Ranged.ts ) with one thing that makes it known:
// what stands on its head, or what stands out of its face. Fronts look to z.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, ORDERS, type Skeleton, type Wall, awning, bayPlaces, bones, box, carried, dormers, moved, pieces, pilastered, ranged, ringWall, roofed, sideOf, stack, stepsUp, skeletonsTogether as together, walkRound, walledAs } from '../../../../packages/render/building.ts';
import { crowned, level, runsOn, tabled } from './Palaces.ts';

const { corinthian, ionic } = ORDERS;
/** What stands on the head of a canal house: steps of brick; a narrow neck with a scroll to each side and a small gable on it; the same drawn in one curve, as a bell; a cornice that hides the roof. */
export type HouseGable = 'steps' | 'neck' | 'bell' | 'cornice';
export interface CanalHouse { wide: number; storeys: readonly number[]; gable: HouseGable; /** what its brick is called */ of: string; bays?: number; /** how far its foot stands over the street */ stoop?: number; shutters?: boolean }
const PITCH = 52;
/** One house, its front's left foot at 0. */
export function canalHouse( { wide, storeys, gable, of, bays = 3, stoop = 1.1, shutters }: CanalHouse, deep = 12 ): Skeleton {

	const on = box( wide, deep, [ wide / 2, - deep / 2 ] ), high = storeys.reduce( ( a, b ) => a + b, 0 ) + stoop, rise = Math.tan( PITCH * Math.PI / 180 ) * wide / 2, all: Skeleton[] = [], pane = 0.72 * wide / bays, m = wide / 2;
	all.push( ranged( { on, of: [ of, `${ of } side`, `${ of } side`, `${ of } side` ], thick: 0.4, bays: [ bays, 0, 0, 0 ], ends: 0.25, tiers: [ { high: stoop, of: 'plinth', rows: [ { as: 'cellar light', wide: 0.8 * pane, high: 0.45, foot: 0.35, ring: 0, bays: ( k ) => k > 0 } ] }, ...storeys.map( ( h, k ) => ( { high: h, of: [ of, `${ of } side`, `${ of } side`, `${ of } side` ], rows: k ? [ { as: shutters ? 'shuttered window' : 'canal window', wide: pane, high: h - 1.15, foot: 0.65, ring: 0, rests: 0.12 } ] : [ { as: 'stoop door', wide: 0.8 * pane + 0.15, high: h - 0.55, foot: 0, ring: 0, rests: 0.12, bays: ( q: number ) => ! q }, { as: 'tall canal window', wide: pane, high: h - 1, foot: 0.5, ring: 0, rests: 0.12, bays: ( q: number ) => q > 0 } ], ...k === 1 ? { bands: [ { of: 'plain string', at: - 0.2 } ] } : {} } ) ) ] } ),
		roofed( on, high, { closing: gable === 'cornice' ? { as: 'hips' } : { as: 'gables', over: - 0.3 }, pitch: gable === 'cornice' ? 40 : PITCH, eave: 0.02, rafter: 0.15, cover: 0.06, toward: true } ) );
	// ---- the gable: one wall that goes up past the roof
	const wall = ( head: Wall[ 'head' ], holes: NonNullable<Wall[ 'holes' ]> = [] ): Skeleton => bones( { walls: [ { as: 'parapet', of, from: [ 0, high, - 0.2 ], to: [ wide, high, - 0.2 ], thick: 0.4, out: [ 0, 0, 1 ], head, holes } ], openings: holes.map( ( h ) => ( { as: h.foot > 2.2 ? 'loft window' : 'attic sash', at: [ h.at, high + h.foot, 0 ] as Vec, along: [ 1, 0, 0 ] as Vec, out: [ 0, 0, 1 ] as Vec, thick: 0.4, hole: h, of } ) ) } );
	const light = ( at: number, foot: number, w: number, h: number ) => ( { at, foot, wide: w, head: foot + h, ring: 0, rests: 0.12 } );
	if ( gable === 'steps' ) {

		const n = Math.round( rise / 0.82 ), each = ( rise + 0.5 ) / n, half = ( k: number ) => m * ( 1 - k / ( n + 0.35 ) ), left = Array.from( { length: n }, ( _, k ) => [ [ m - half( k ), each * ( k + 1 ) ], [ m - half( k + 1 ), each * ( k + 1 ) ] ] as const ).flat(), head = [ ...left.map( ( [ s, h ], i ) => [ s + ( i % 2 ? - 0.0005 : 0.0005 ), h ] as const ), ...[ ...left ].reverse().map( ( [ s, h ], i ) => [ wide - s + ( i % 2 ? - 0.0005 : 0.0005 ), h ] as const ) ];
		all.push( wall( head, [ light( m - 0.85, 0.7, 1.05, 1.5 ), light( m + 0.85, 0.7, 1.05, 1.5 ), light( m, 3, 0.9, 1.2 ) ] ), bones( { floors: Array.from( { length: n }, ( _, k ) => [ - 1, 1 ].map( ( e ) => { const a = half( k ), b = k === n - 1 ? - 0.05 : half( k + 1 ) - 0.02, w = a - b + 0.1; return { as: 'floor' as const, of: 'step stone', corners: box( w, 0.52, [ m + e * ( a + b ) / 2 + e * 0.02, - 0.2 ] ), holes: [], top: high + each * ( k + 1 ) + 0.09, thick: 0.1, way: [ 1, 0, 0 ] as Vec }; } ) ).flat() } ) );

	} else if ( gable === 'neck' || gable === 'bell' ) {

		const neck = gable === 'neck' ? 1.25 : 1, up = rise + 0.75, shoulder = 0.55;
		if ( gable === 'neck' ) all.push( wall( [ [ 0, shoulder ], [ m - neck, shoulder ], [ m - neck + 0.001, up ], [ m + neck, up ], [ m + neck + 0.001, shoulder ], [ wide, shoulder ] ], [ light( m, 0.95, 1.05, 1.55 ), light( m, 3.1, 0.62, 0.7 ) ] ), pieces( 'left claw', [ [ [ m - neck - 0.72, high + shoulder, - 0.14 ], [ 0, 0, 1 ] ] ] ), pieces( 'right claw', [ [ [ m + neck + 0.72, high + shoulder, - 0.14 ], [ 0, 0, 1 ] ] ] ), bones( { floors: [ - 1, 1 ].map( ( e ) => ( { as: 'floor' as const, of: 'step stone', corners: box( m - neck + 0.1, 0.52, [ m + e * ( m + neck ) / 2, - 0.2 ] ), holes: [], top: high + shoulder + 0.05, thick: 0.1, way: [ 1, 0, 0 ] as Vec } ) ) } ) );
		else {

			const k = 9, side = Array.from( { length: k + 1 }, ( _, i ) => { const t = i / k; return [ 0.02 + ( m - neck - 0.02 ) * ( 1 - Math.sqrt( 1 - t * t ) ) * 0.35 + ( m - neck ) * 0.65 * Math.pow( t, 0.62 ), 0.35 + ( up - 0.35 ) * Math.pow( t, 1.5 ) ] as const; } );
			all.push( wall( [ ...side, ...[ ...side ].reverse().map( ( [ s, h ] ) => [ wide - s, h ] as const ) ], [ light( m, 0.9, 1.05, 1.5 ), light( m, 3.1, 0.62, 0.7 ) ] ) );
			for ( const e of [ - 1, 1 ] ) for ( let i = 1; i < side.length; i ++ ) { const p = ( [ s, h ]: readonly [ number, number ] ): Vec => [ e < 0 ? s : wide - s, high + h + 0.02, - 0.2 ]; all.push( bones( { bars: [ { as: 'strut', of: 'gable edge', from: p( side[ i - 1 ] ), to: p( side[ i ] ), high: 0.16, wide: 0.54, off: [ 0, 1, 0 ] } ] } ) ); }

		}
		// ( on the neck a small gable or a bow, out of which the beam for hoisting comes )
		all.push( pieces( gable === 'neck' ? 'neck gable' : 'neck bow', [ [ [ m, high + up, - 0.12 ], [ 0, 0, 1 ] ] ] ) );

	} else all.push( ringWall( on, { foot: high, high: 0.9, thick: 0.4, of } ).slice( 0, 1 ).map( ( w ) => bones( { walls: [ w ] } ) )[ 0 ], bones( { bands: [ { of: 'corinthian cornice', on: runsOn( on, high + 0.35 ).slice( 0, 1 ), at: 0, size: 1 } ] } ), pieces( 'cornice scroll', bayPlaces( bays + 1, wide, - wide / bays / 2 + 0.25 ).map( ( x ) => [ [ x, high + 0.42, 0 ], [ 0, 0, 1 ] ] as const ) ) );
	const top = gable === 'cornice' ? high + 0.1 : high + rise - 0.55;
	if ( gable !== 'cornice' ) all.push( bones( { bars: [ { as: 'beam', of: 'hoist', from: [ m, top, - 0.6 ], to: [ m, top, 1.05 ], high: 0.2, wide: 0.16 } ] } ), pieces( 'hook', [ [ [ m, top - 0.1, 0.92 ], [ 0, 0, 1 ] ] ] ) );
	// ---- the stoop: a landing before the door, steps along the front, a rail of iron
	const x = 0.25 + ( wide - 0.5 ) / bays / 2, w = 1.5;
	all.push( bones( { floors: [ { as: 'floor', of: 'pavement', corners: box( w, 1.15, [ x, 0.575 ] ), holes: [], top: stoop, thick: stoop, way: [ 0, 0, 1 ] } ], rails: [ { as: 'rail', of: 'stoop rail', line: [ [ x - w / 2 + 0.05, stoop, 0.05 ], [ x - w / 2 + 0.05, stoop, 1.1 ], [ x + w / 2, stoop, 1.1 ], [ x + w / 2 + 1.4, 0.12, 1.1 ] ], high: 0.95 } ] } ), stepsUp( [ x + w / 2, stoop, 0.575 ], [ 1, 0, 0 ], { wide: 1.1, high: stoop, count: 6, tread: 0.28 } ) );
	return together( ...all );

}
/** A row of them side by side, the street before them and the edge of the water. */
export function canalRow( houses: readonly CanalHouse[] ): Skeleton {

	const W = houses.reduce( ( a, h ) => a + h.wide, 0 );
	let x = - W / 2;
	const all = houses.map( ( h ) => { const s = moved( canalHouse( h ), [ x, 0, 0 ] ); x += h.wide; return s; } );
	return together( ...all, bones( { walls: [ walledAs( { from: [ - W / 2 - 2, - 1.6, 8.8 ], to: [ W / 2 + 2, - 1.6, 8.8 ], thick: 0.5, head: level( 1, 1.7 ) }, 'quay', 'free' ) ] } ), pieces( 'bollard', Array.from( { length: Math.floor( W / 2.4 ) }, ( _, k ) => [ [ - W / 2 + 1 + 2.4 * k, 0, 7.6 ], [ 0, 0, 1 ] ] as const ) ) );

}

/** A block of flats at the corner of a great street: shops under a storey of low rooms, four storeys of tall windows, a balcony all along the second and the fifth, the corner cut and rounded with a small dome, one steep roof of lead and slate with a row of dormers. */
export function boulevardBlock( { front, side, cut, bays: [ nf, ns ], storeys }: { front: number; side: number; cut: number; bays: readonly [ number, number ]; storeys: readonly number[] } ): Skeleton {

	const x = front / 2, z = side / 2, on: Corner[] = [ [ - x, z ], [ x - cut, z ], [ x, z - cut ], [ x, - z ], [ - x, - z ] ], seen = [ 0, 1, 2 ], bays = [ nf, 1, ns, 0, 0 ], [ shop, low, ...rest ] = storeys, high = storeys.reduce( ( a, b ) => a + b, 0 ), long = { wide: 1.2, ring: 0, rests: 0.15, foot: 0.12 }, cornice = 0.95, all: Skeleton[] = [], foots: number[] = [];
	let y = shop + low;
	for ( const h of rest ) { foots.push( y ); y += h; }
	all.push( ranged( { on, of: [ 'grooved', 'grooved', 'grooved', 'party', 'party' ], thick: 0.55, bays, ends: 0.55, tiers: [
		{ high: shop, rows: [ { as: 'bare', wide: 2.05, high: shop - 0.75, foot: 0, ring: 0.4, sides: seen, bays: ( k, n ) => n < 2 || k !== Math.floor( n / 2 ) }, { as: 'carriage door', wide: 1.95, high: shop - 1.6, foot: 0, arch: 'arc', rise: 0.97, ring: 0, sides: [ 0, 2 ], bays: ( k, n ) => k === Math.floor( n / 2 ) } ] },
		{ high: low, bands: [ { of: 'string', at: - 0.12, size: 1.6 } ], rows: [ { as: 'mezzanine window', wide: 1.2, high: low - 1.05, foot: 0.45, ring: 0, rests: 0.15 } ] },
		...rest.map( ( h, k ) => ( { high: h, of: [ 'fine', 'fine', 'fine', 'party', 'party' ], bands: [ { of: 'string', at: - 0.05, size: k === 1 || k === 2 ? 1.1 : 1.7 } ], rows: [ { ...long, as: [ 'noble window', 'level window', 'keyed window', 'band window' ][ Math.min( k, 3 ) ], high: h - 0.85 } ] } ) ),
	] } ), crowned( on, ionic, high, cornice ) );
	// ---- between the shops' openings slabs of glass with a sign over them
	for ( const i of seen ) { const s = sideOf( on, i ); bayPlaces( bays[ i ], s.long, 0.55 ).forEach( ( a, k ) => { if ( bays[ i ] > 1 && k === Math.floor( bays[ i ] / 2 ) ) return; const p = s.put( a - 1.02, - 0.18, 0.02 ), q = s.put( a + 1.02, - 0.18, 0.02 ); all.push( bones( { fronts: [ tabled( { from: p, to: q, out: s.out, across: k % 3 === 1 ? [ 0, 1.02, 2.04 ] : [ 0, 2.04 ], up: [ 0, 0.62, shop - 0.78 - 0.62, shop - 0.78 ], cells: ( k % 3 === 1 ? [ [ 'stall', 'door' ], [ 'glass', '^' ], [ 'light', 'light' ] ] : [ [ 'stall' ], [ 'glass' ], [ 'light' ] ] ), of: 'shop' } ) ] } ) ); } ); }
	// ( a blind of striped cloth over some of them, carried by two arms )
	for ( const i of [ 0, 2 ] ) { const s = sideOf( on, i ); bayPlaces( bays[ i ], s.long, 0.55 ).forEach( ( a, k ) => { if ( k === Math.floor( bays[ i ] / 2 ) || k % 5 === 4 ) return; const { cloths, heads } = awning( s.put( a - 1.25, 0.1, shop - 0.55 ), s.put( a + 1.25, 0.1, shop - 0.55 ), [ 1.7 * s.out[ 0 ], - 0.95, 1.7 * s.out[ 2 ] ], { skirt: 0.26 } ); all.push( bones( { cloths, bars: heads.map( ( h, e ) => ( { as: 'strut' as const, of: 'blind arm', from: s.put( a + ( e ? 1.25 : - 1.25 ), 0.05, shop - 1.75 ), to: h, high: 0.03, wide: 0.03, off: [ 0, 1, 0 ] as Vec } ) ) } ) ); } ); }
	// ---- the balconies: along the whole of two storeys, a small one before each window of the others
	const walks = [ 0, rest.length - 1 ];
	rest.forEach( ( _, k ) => {

		if ( walks.includes( k ) ) all.push( walkRound( on, seen, { top: foots[ k ] + 0.06, deep: k ? 0.62 : 0.85, thick: 0.22, rail: 1, every: 1.95, of: 'long balcony', from: 0.1, to: 0.1 } ) );
		else for ( const i of seen ) { const s = sideOf( on, i ); all.push( bones( { rails: bayPlaces( bays[ i ], s.long, 0.55 ).map( ( a ) => ( { as: 'rail' as const, of: 'window rail', line: [ s.put( a - 0.68, 0.02, foots[ k ] + 0.1 ), s.put( a - 0.68, 0.2, foots[ k ] + 0.1 ), s.put( a + 0.68, 0.2, foots[ k ] + 0.1 ), s.put( a + 0.68, 0.02, foots[ k ] + 0.1 ) ], high: 0.95 } ) ) } ) ); }

	} );
	// ( flat columns through three storeys on the corner )
	all.push( pilastered( on, [ null, [ 0.42, Math.SQRT2 * cut - 0.42 ], null, null, null ], corinthian, { foot: foots[ 0 ] + 0.1, high: foots[ foots.length - 1 ] - foots[ 0 ] - 0.45, d: 0.62, flat: 0.18, parts: [], round: false } ), pieces( 'shield', [ [ sideOf( on, 1 ).put( Math.SQRT2 * cut / 2, 0.06, high - 0.35 ), sideOf( on, 1 ).out ] ], 0.62 ) );
	// ---- the roof: steep, with dormers, then nearly flat; stacks on the walls between the houses; a small dome over the corner
	const top = high + cornice, steep = 74, deep = 0.95, up = deep * Math.tan( steep * Math.PI / 180 );
	// ( two roofs that meet behind the corner, and a round one on it where they leave a gap )
	const mansard = { closing: { as: 'hips' as const }, pitch: steep, broken: [ deep, 14 ] as const, eave: 0.02, rafter: 0.12, cover: 0.03, of: 'mansard' }, ahead = box( front - cut - 0.25, side - 0.5, [ - cut / 2 + 0.125, 0 ] ), along = box( 9, side - cut - 0.25, [ x - 4.75, - cut / 2 + 0.125 ] );
	all.push( roofed( ahead, top - 0.02, mansard ), roofed( along, top - 0.02, mansard ) );
	const dormer = { wide: 1.5, high: 2.35, window: 'dormer window', opening: [ 0.92, 1.45, 0.25 ] as const, arch: 'arc' as const, rise: 0.22, roof: null, of: 'lead dormer' };
	all.push( dormers( ahead, 0, bayPlaces( nf, front - cut, 0.55 ).map( ( a ) => a - 0.25 ), dormer, { back: 0.12, foot: top - 0.05, deep: 1.3 } ), dormers( along, 1, bayPlaces( ns, side - cut, 0.55 ), dormer, { back: 0.12, foot: top - 0.05, deep: 1.3 } ) );
	for ( const [ px, pz, t ] of [ [ - x + 0.5, z - 3, 1 ], [ - x + 0.5, - z + 4, 1 ], [ - 0.17 * front, z - 3, 1 ], [ 0.16 * front, z - 3, 1 ], [ x - 3, 0.1 * side, 0 ], [ x - 3, - 0.22 * side, 0 ], [ x - 3, - z + 0.5, 0 ] ] as const ) all.push( stack( [ px, pz ], { wide: 0.62, deep: 0.62, foot: top - 0.5, high: up + 3, pots: 1, of: 'party' } ), stack( [ px, pz ], { wide: 3.2, deep: 0.62, foot: top - 0.5, high: up + 2.9, pots: 8, of: 'party', turned: t === 1 } ) );
	const r = 0.68 * cut, at: Corner = [ x - cut, z - cut ], line = Array.from( { length: 10 }, ( _, k ): readonly [ number, number ] => { const t = k / 9; return [ 3.9 * t, Math.max( 0.32, r * Math.sqrt( 1 - Math.pow( t, 2.2 ) ) ) ]; } );
	all.push( ...[ carried( { on: { round: r + 0.12, at }, of: 'fine', thick: 0.35, storeys: [ { high: 0.7 } ] }, top - 0.1 ), bones( { vessels: [ { as: 'shell', of: 'slate dome', at: [ at[ 0 ], top + 0.55, at[ 1 ] ], axis: [ 0, 1, 0 ], line: line.map( ( [ a, b ] ) => [ a, b ] ), course: 0.32, plate: 0.42, soft: 9 } ] } ), pieces( 'roof urn', [ [ [ at[ 0 ], top + 4.4, at[ 1 ] ], [ 0, 0, 1 ] ] ], 0.7 ) ] );
	return together( ...all );

}

/** A bay that stands out of a house's front, its sides cut aslant, through one storey or two, with a roof of its own. `at`: the middle of its back on the wall. */
export function cantedBay( [ x, z ]: Corner, { wide, out, storeys, foot = 0, of = 'brick' }: { wide: number; out: number; storeys: readonly number[]; foot?: number; of?: string } ): Skeleton {

	const a = wide / 2, b = a - out * 0.62, on: Corner[] = [ [ x - a, z - 0.1 ], [ x - b, z + out ], [ x + b, z + out ], [ x + a, z - 0.1 ], [ x + a, z - 0.12 ], [ x - a, z - 0.12 ] ], slant = Math.hypot( a - b, out + 0.1 ), top = foot + storeys.reduce( ( p, q ) => p + q, 0 );
	// ( its roof goes up to one point: every side of what it covers lies as far from that, so it goes on behind the wall, under the great roof )
	const nx = ( out + 0.1 ) / slant, nz = ( a - b ) / slant, mid = ( nx * a - 0.1 * nz - out ) / ( 1 - nz ), far = out + mid, back = ( far - nx * far ) / nz, spire: Corner[] = [ [ - far, - back ], [ - far, back ], [ - b, far ], [ b, far ], [ far, back ], [ far, - back ], [ b, - far ], [ - b, - far ] ].map( ( [ p, q ] ): Corner => [ x + p, z - mid + q ] );
	return together( carried( { on, of: [ of, of, of, null, null, null ], thick: 0.24, storeys: storeys.map( ( high ) => ( { high, bands: [ { of: 'plain string', at: high - 0.32 } ], opens: [ [ { as: 'bay sash', at: slant / 2, wide: slant - 0.42, high: high - 1.25, foot: 0.72, ring: 0, rests: 0.1 } ], [ { as: 'bay sash wide', at: b, wide: 2 * b - 0.36, high: high - 1.25, foot: 0.72, ring: 0, rests: 0.1 } ], [ { as: 'bay sash', at: slant / 2, wide: slant - 0.42, high: high - 1.25, foot: 0.72, ring: 0, rests: 0.1 } ] ] } ) ) }, foot ),
		bones( { bands: [ { of: 'string', on: runsOn( on, top - 0.04 ).slice( 0, 3 ), at: 0, size: 1.6 } ] } ), roofed( spire, top + 0.05, { closing: { as: 'hips' }, pitch: 62, eave: 0.04, rafter: 0.1, cover: 0.04, of: 'slate' } ), pieces( 'finial', [ [ [ x, top + 0.05 + ( far + 0.1 ) * Math.tan( 62 * Math.PI / 180 ), z - mid ], [ 0, 0, 1 ] ] ], 0.55 ) );

}
/** A terrace: like houses in pairs, a bay to each, doors two by two under one hood, stacks with a pot for every hearth, a low wall before the front gardens; at its end a public house whose ground floor is all wood and glass. */
export function bayTerrace( { n, wide, deep, storeys: [ a, b ] }: { n: number; wide: number; deep: number; storeys: readonly [ number, number ] } ): Skeleton {

	const all: Skeleton[] = [], W = n * wide, x0 = - W / 2, on = box( W, deep ), z = deep / 2, high = a + b + 0.3, sash = { ring: 0, rests: 0.14 }, bay = 0.6 * wide, door = 0.94;
	const spots = Array.from( { length: n }, ( _, k ) => { const left = x0 + k * wide, flip = k % 2 === 1; return { left, bay: flip ? left + wide - 0.33 * wide - 0.12 : left + 0.33 * wide + 0.12, door: flip ? left + door : left + wide - door, flip }; } );
	all.push( carried( { on, of: [ 'brick', 'brick', 'stock', 'brick' ], thick: 0.34, storeys: [ { high: 0.3 }, { high: a, opens: [ spots.map( ( s ) => ( { as: 'porch door', at: s.door - x0, wide: 1, high: 2.75, foot: 0, ...sash } ) ), [], [], [] ] }, { high: b, bands: [ { of: 'plain string', at: - 0.1 } ], opens: [ spots.map( ( s ) => ( { as: 'stone sash', at: s.door - x0, wide: 0.92, high: b - 1.35, foot: 0.75, ...sash } ) ), [], bayPlaces( 2 * n, W ).map( ( at ) => ( { as: 'plain sash', at, wide: 0.95, high: b - 1.3, foot: 0.75, ...sash } ) ), [] ] } ], roof: { closing: { as: 'gables', over: 0 }, pitch: 36, eave: 0.32, rafter: 0.13, cover: 0.04, of: 'slate' } } ), pieces( 'eave bracket', bayPlaces( n * 6, W ).map( ( x ) => [ [ x0 + x, high - 0.02, z ], [ 0, 0, 1 ] ] as const ) ) );
	spots.forEach( ( s, k ) => {

		all.push( cantedBay( [ s.bay, z ], { wide: bay, out: 0.85, storeys: [ a, b - 0.55 ], foot: 0.3, of: 'brick' } ), stepsUp( [ s.door, 0.3, z + 0.35 ], [ 0, 0, 1 ], { wide: 1.35, high: 0.3, count: 2, tread: 0.3 } ), bones( { floors: [ { as: 'floor', of: 'pavement', corners: box( 1.35, 0.4, [ s.door, z + 0.18 ] ), holes: [], top: 0.3, thick: 0.3, way: [ 0, 0, 1 ] } ] } ) );
		// ( a low wall with a rail, two square posts at the gate )
		const zw = z + 2.6, l = s.left + 0.12, r = s.left + wide - 0.12, gate = s.door, run = s.flip ? [ gate + 0.7, r ] : [ l, gate - 0.7 ];
		all.push( bones( { walls: [ walledAs( { from: [ run[ 0 ], 0, zw ], to: [ run[ 1 ], 0, zw ], thick: 0.23, head: level( 1, 0.5 ) }, 'garden wall', 'free' ) ], rails: [ { as: 'rail', of: 'garden rail', line: [ [ run[ 0 ], 0.55, zw ], [ run[ 1 ], 0.55, zw ] ], high: 0.62 } ], posts: [ gate - 0.55, gate + 0.55 ].map( ( x ) => ( { of: 'gate post', foot: [ x, 0, zw ] as Vec, head: [ x, 1.35, zw ] as Vec, radius: 0.15, corner: false, wide: [ 0.15, 0.15 ] as const, way: [ 1, 0, 0 ] as Vec } ) ) } ) );
		// ( the wall between two houses goes up past the roof, a step at its foot )
		if ( k ) { const run = 0.5 * deep + 0.36, rise = Math.tan( 36 * Math.PI / 180 ); all.push( bones( { walls: [ { as: 'parapet', of: 'brick', from: [ s.left, high - 0.05, z + 0.3 ], to: [ s.left, high - 0.05, z + 0.3 - 2 * run ], thick: 0.34, out: [ 1, 0, 0 ], head: [ [ 0, 0.75 ], [ 0.42, 0.75 ], [ 0.421, 0.62 + 0.42 * rise ], [ run, 0.62 + run * rise ], [ 2 * run - 0.421, 0.62 + 0.42 * rise ], [ 2 * run - 0.42, 0.75 ], [ 2 * run, 0.75 ] ] } ] } ), pieces( 'eave bracket', [ [ [ s.left, high - 0.02, z ], [ 0, 0, 1 ] ] ], 1.35 ) ); }
		if ( k % 2 === 0 ) all.push( stack( [ s.left + wide, 0.7 ], { wide: 0.62, deep: 2.3, foot: high + 1.2, high: 4.3, pots: 1, rows: 6, of: 'brick' } ) );

	} );
	all.push( stack( [ x0 + 0.32, 0.7 ], { wide: 0.6, deep: 2.3, foot: high - 0.2, high: 5.6, pots: 1, rows: 5, of: 'brick' } ) );
	// ---- the public house: three storeys, a corner cut for its door
	const pw = 9, pd = deep + 2, c = 1.7, px = W / 2 + pw / 2, pz = z + 2.7 - pd / 2, zone: Corner[] = [ [ px - pw / 2, pz + pd / 2 ], [ px + pw / 2 - c, pz + pd / 2 ], [ px + pw / 2, pz + pd / 2 - c ], [ px + pw / 2, pz - pd / 2 ], [ px - pw / 2, pz - pd / 2 ] ], ground = 3.9, s1 = 3.5, s2 = 3.1, ph = ground + s1 + s2, pubs = [ 3, 1, 4, 0, 0 ];
	all.push( ranged( { on: zone, of: [ 'brick', 'brick', 'brick', 'stock', 'stock' ], thick: 0.4, bays: pubs, ends: 0.4, tiers: [ { high: ground, of: [ null, null, null, 'stock', 'stock' ] }, { high: s1, of: [ 'brick', 'brick', 'brick', 'stock', 'stock' ], rows: [ { as: 'hooded sash', wide: 1.12, high: s1 - 1.35, foot: 0.7, ring: 0, rests: 0.14, sides: [ 0, 1, 2 ] } ] }, { high: s2, bands: [ { of: 'string', at: - 0.1, size: 1.5 } ], rows: [ { as: 'stone sash', wide: 1.05, high: s2 - 1.3, foot: 0.7, ring: 0, rests: 0.14, sides: [ 0, 1, 2 ] } ] } ], head: { of: 'brick', thick: 0.35, high: 0.75 } } ), crowned( zone, ionic, ph - 0.1, 0.62 ), roofed( box( pw - 0.9, pd - 0.9, [ px, pz ] ), ph + 0.1, { closing: { as: 'hips' }, pitch: 24, eave: 0, rafter: 0.12, cover: 0.04, of: 'slate' } ) );
	for ( const i of [ 0, 1, 2 ] ) {

		const s = sideOf( zone, i ), m = pubs[ i ], places = Array.from( { length: m + 1 }, ( _, k ) => 0.28 + ( s.long - 0.56 ) * k / m ), glass = ground - 1.05;
		// ( flat columns of painted wood, windows between them, a board with the name over all of it )
		places.forEach( ( p, k ) => all.push( bones( { posts: [ { of: 'shop pilaster', foot: s.put( p, - 0.06, 0 ), head: s.put( p, - 0.06, glass + 0.12 ), radius: 0.2, corner: false, way: s.along, wide: [ 0.19, 0.12 ] } ] } ), k < m ? bones( { fronts: [ tabled( { from: s.put( p + 0.19, - 0.14, 0.02 ), to: s.put( places[ k + 1 ] - 0.19, - 0.14, 0.02 ), out: s.out, ...( ( w: number ) => { const isDoor = i === 1 || i === 2 && k === 2; return { across: isDoor ? [ 0, w ] : [ 0, w / 3, 2 * w / 3, w ], up: isDoor ? [ 0, 2.25, glass ] : [ 0, 0.85, 2.05, glass ], cells: isDoor ? [ [ 'door' ], [ 'light' ] ] : [ [ 'stall', 'stall', 'stall' ], [ 'glass', 'glass', 'glass' ], [ 'etched', 'etched', 'etched' ] ] }; } )( places[ k + 1 ] - p - 0.38 ), of: 'pub' } ) ] } ) : bones() ) );
		all.push( bones( { walls: [ walledAs( { from: s.put( 0, - 0.11, glass + 0.1 ), to: s.put( s.long, - 0.11, glass + 0.1 ), thick: 0.2, head: level( 1, 0.72 ) }, 'fascia' ) ], bands: [ { of: 'fascia cornice', on: [ walledAs( { from: s.put( 0, 0, glass + 0.8 ), to: s.put( s.long, 0, glass + 0.8 ), thick: 0.02, head: level( 1, 1 ) }, 'run' ) ], at: 0, size: 0.9 } ] } ), i === 1 ? bones() : pieces( i ? 'side sign' : 'sign', [ [ s.put( s.long / 2, 0.0, glass + 0.19 ), s.out ] ] ), pieces( 'wall lamp', i === 1 ? [ [ s.put( s.long / 2, 0.35, ground + 0.25 ), s.out ] ] : [ 0.5, s.long - 0.5 ].map( ( p ) => [ s.put( p, 0.1, glass + 0.95 ), s.out ] as const ) ) );

	}
	all.push( stack( [ px - pw / 2 + 0.5, pz ], { wide: 0.75, deep: 2.6, foot: ph, high: 2.9, pots: 1, rows: 6, of: 'brick' } ), pieces( 'gas lamp', [ [ [ W / 2 - 1.4, 0, z + 4.2 ], [ 0, 0, 1 ] ] ] ) );
	return together( ...all );

}
