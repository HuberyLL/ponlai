// Africa's houses of earth, of grass and of dry stone as skeletons: a family's yard of round and square houses with
// painted walls, granaries on stones under hats of straw, houses that are one shell of mud, a dome of woven grass,
// a great ring of stones laid without mortar.
//
// Most of them are turned about a middle: a wall in a ring, a shell drawn as a line from its foot to its crown. A yard
// is such houses joined by low walls.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type Opens, type Panel, type Post, type Skeleton, type Vault, type Wall, bones, box, carried, moved, oblongArea, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { belt, field, opens, tipped } from '../desert/Planning.ts';

const on = ( [ x, z ]: Corner, y: number ): Vec => [ x, y, z ], roofFloor = ( corners: Corner[], top: number ) => ( { as: 'roof' as const, of: 'earth', corners, holes: [], top, thick: 0.28, way: [ 0, 0, 1 ] as Vec } ), circle = ( r: number, [ x, z ]: Corner = [ 0, 0 ], n = 28 ): Corner[] => Array.from( { length: n }, ( _, k ): Corner => { const a = Math.PI / 2 - 2 * Math.PI * k / n; return [ x + r * Math.cos( a ), z + r * Math.sin( a ) ]; } );
const post = ( of: string, at: Vec, high: number, thick: number, lean: readonly [ number, number ] = [ 0, 0 ] ): Post => ( { of, foot: at, head: [ at[ 0 ] + lean[ 0 ], at[ 1 ] + high, at[ 2 ] + lean[ 1 ] ], radius: thick / 2, corner: false } );

/** A low wall from place to place, as wide as a hand's length and a half, its head round. */
const fence = ( line: readonly Corner[], high: number, thick = 0.3, of = 'yard' ): Skeleton => bones( { walls: line.slice( 1 ).map( ( [ u, w ], k ): Wall => { const [ x, z ] = line[ k ], l = Math.hypot( u - x, w - z ), d = [ ( u - x ) / l, ( w - z ) / l ]; return { as: 'free', of, from: [ x, 0, z ], to: [ u, 0, w ], thick, head: [ [ 0, high ], [ l, high ] ], out: [ - d[ 1 ], 0, d[ 0 ] ] }; } ) } );

/** A square house of mud with a flat roof one works and sleeps on, painted from its foot to its head in bands; and the drum of a round one. `bands`: what each is painted with and how high it is, from below. */
type Bands = ReadonlyArray<readonly [ of: string, high: number ]>;
export interface Painted { wide: number; deep: number; high: number; at?: Corner; turn?: number; door?: number; bands?: Bands }
const BANDS: Bands = [ [ 'dark', 0.42 ], [ 'nets', 0.56 ], [ 'line', 0.1 ], [ 'arrows', 0.62 ], [ 'line', 0.1 ], [ 'calabash', 0.52 ] ];
export function paintedHouse( { wide, deep, high, at = [ 0, 0 ], turn = 0, door, bands = BANDS }: Painted ): Skeleton {

	const holes: Opens[] = door === undefined ? [] : [ opens( 'bare', door * wide, 0.62, 0, 0.98 ) ], panels: Panel[] = [], w = wide / 2, d = deep / 2;
	let y = 0.02;
	for ( const [ of, tall ] of bands ) {

		const to = Math.min( high - 0.06, y + tall ), holed = ( a0: number, a1: number ) => door === undefined || y > 1 ? [ [ a0, a1 ] ] : [ [ a0, door * wide - 0.4 ], [ door * wide + 0.4, a1 ] ].filter( ( [ a, b ] ) => b - a > 0.12 );
		for ( const [ a, b ] of holed( 0.1, wide - 0.1 ) ) panels.push( { of, at: [ - w, 0, d ], along: [ 1, 0, 0 ], out: [ 0, 0, 1 ], area: oblongArea( a, b, y, to ) } );
		panels.push( { of, at: [ w, 0, d ], along: [ 0, 0, - 1 ], out: [ 1, 0, 0 ], area: oblongArea( 0.1, deep - 0.1, y, to ) }, { of, at: [ - w, 0, - d ], along: [ 0, 0, 1 ], out: [ - 1, 0, 0 ], area: oblongArea( 0.1, deep - 0.1, y, to ) } );
		y = to;

	}
	return moved( together( carried( { on: box( wide, deep ), of: 'house', thick: 0.36, storeys: [ { high, opens: [ holes ] } ], head: { of: 'parapet', thick: 0.26, high: 0.24 } } ), bones( { floors: [ roofFloor( box( wide - 0.5, deep - 0.5 ), high - 0.02 ) ], panels, bars: Array.from( { length: Math.max( 2, Math.round( wide / 0.75 ) ) }, ( _, k, n = Math.max( 2, Math.round( wide / 0.75 ) ) ) => ( { as: 'beam' as const, of: 'toron', from: [ - w + ( k + 0.5 ) * wide / n, high - 0.07, d - 0.3 ] as Vec, to: [ - w + ( k + 0.5 ) * wide / n, high - 0.08, d + 0.17 ] as Vec, high: 0.1, wide: 0.1 } ) ) } ) ), [ at[ 0 ], 0, at[ 1 ] ], turn );

}
/** A round one under straw, or flat. */
export function roundHouse( { radius = 1.9, high = 2.1, at = [ 0, 0 ], hat = true, door = 0, bands = [ [ 'dark', 0.42 ], [ 'arrows', 0.62 ], [ 'line', 0.1 ], [ 'nets', 0.56 ] ] }: { radius?: number; high?: number; at?: Corner; hat?: boolean; door?: number; bands?: Bands } = {} ): Skeleton {

	const panels: Panel[] = [], half = Math.asin( 0.42 / radius );
	let y = 0.02;
	for ( const [ of, tall ] of bands ) { const to = Math.min( high - 0.05, y + tall ), whole = belt( of, at, radius, y, to ); panels.push( y > 1.02 ? whole : { ...whole, area: { corners: whole.area.corners, holes: [ oblongArea( radius * ( door - half ), radius * ( door + half ), y - 0.01, to + 0.01 ).corners ] } } ); y = to; }
	return together( carried( { on: { round: radius, at }, of: 'round', thick: 0.32, storeys: [ { high, opens: [ [ opens( 'bare', door * 180 / Math.PI, 0.6, 0, 0.95 ) ] ] } ], roof: hat ? { closing: { as: 'cone' }, pitch: 37, eave: 0.42, rafter: 0.06, cover: 0.14 } : undefined } ), bones( { panels, floors: hat ? [] : [ roofFloor( circle( radius - 0.25, at ), high - 0.02 ) ], posts: hat ? [ tipped( [ at[ 0 ], high + ( radius + 0.05 ) * Math.tan( 37 * Math.PI / 180 ), at[ 1 ] ], 0.62, 'knot' ) ] : [] } ) );

}
/** A yard of a family: the houses stand in a ring, their backs outward, low walls from one to the next; a granary in the middle, a stair of mud to a roof. */
export function paintedYard(): Skeleton {

	return together(
		paintedHouse( { wide: 5.2, deep: 3.4, high: 2.75, at: [ - 3.6, 0 ], turn: 0.1, door: 0.68 } ), roundHouse( { radius: 1.75, high: 2.15, at: [ 1.15, 0.7 ] } ), paintedHouse( { wide: 3.9, deep: 3.6, high: 2.45, at: [ 5.1, 0.2 ], turn: - 0.16, door: 0.32, bands: [ [ 'dark', 0.42 ], [ 'arrows', 0.62 ], [ 'line', 0.1 ], [ 'nets', 0.56 ], [ 'line', 0.1 ], [ 'calabash', 0.52 ] ] } ), paintedHouse( { wide: 4.4, deep: 3.2, high: 2.9, at: [ 0.6, - 5.4 ], turn: 0.04 } ), roundHouse( { radius: 1.5, high: 1.95, at: [ 8.6, - 2.9 ], door: - 0.6 } ),
		moved( granary( { radius: 0.85, high: 1.9 } ), [ - 7.7, 0, - 2.3 ] ), fence( [ [ - 6.4, 1.5 ], [ - 8.2, 2.6 ], [ - 8.9, 4.3 ] ], 1.1 ), fence( [ [ 7.2, 1.2 ], [ 8.4, 2.4 ], [ 8.7, 4.2 ] ], 0.95 ), fence( [ [ 3, 0.4 ], [ 3.4, 0.2 ] ], 1.4 ), fence( [ [ - 0.7, 0.6 ], [ - 1.1, 0.9 ] ], 1.4 ),
		bones( { flights: [ { from: [ - 6.9, 0, 2.6 ], to: [ - 6.4, 2.6, 0.55 ], wide: 0.6, count: 9, open: false } ] } ),
	);

}

/** A store for the grain: a tall pot of mud on stones or on legs, a small hatch high in it, a hat of straw that is lifted off. `square`: the other shape it has. */
export function granary( { radius: R = 1.05, high = 2.8, foot = 0.42, square = false, legs = 6 }: { radius?: number; high?: number; foot?: number; square?: boolean; legs?: number } = {} ): Skeleton {

	const pitch = 48, eave = 0.4, stones = square ? [ - 1, 0, 1 ].flatMap( ( a ) => [ - 1, 1 ].map( ( b ): Corner => [ a * ( R - 0.18 ), b * ( R - 0.18 ) ] ) ) : circle( R - 0.2, [ 0, 0 ], legs ), top = foot + 0.14 + high;
	const hatch = [ { ...opens( 'hatch', square ? R : 0, 0.42, 0.42 * high, 0.46 ), ring: 0.1 } ], roof = { pitch: square ? 52 : pitch, eave, rafter: 0.05, cover: 0.16 };
	const pot = square ? carried( { on: box( 2 * R, 2 * R ), of: 'granary', thick: 0.2, storeys: [ { high, opens: [ hatch ] } ], roof: { ...roof, closing: { as: 'hips' } } }, foot + 0.14 ) : carried( { on: { round: R }, of: 'granary', thick: 0.2, storeys: [ { high, opens: [ hatch ] } ], roof: { ...roof, closing: { as: 'cone' } } }, foot + 0.14 );
	return together( pot, bones( { posts: [ ...stones.map( ( p, k ) => post( 'footstone', on( p, 0 ), foot + 0.02 + 0.01 * Math.sin( 3 * k ), 0.36 ) ), tipped( [ 0, top + ( R + 0.02 ) * Math.tan( roof.pitch * Math.PI / 180 ) - 0.02, 0 ], 0.6, 'knot' ) ], floors: [ { as: 'landing', of: 'bed', corners: square ? box( 2 * R + 0.16, 2 * R + 0.16 ) : circle( R + 0.08 ), holes: [], top: foot + 0.15, thick: 0.14, way: [ 1, 0, 0 ] } ] } ) );

}
/** Granaries among the houses of a village on a rock: round ones and square ones, each its own height. */
export const granaries = (): Skeleton => together(
	...( [ [ - 5.4, 0.2, 1.05, 2.6, false ], [ - 2.3, - 0.9, 0.95, 3.3, true ], [ 0.6, 0.5, 1.15, 2.9, false ], [ 3.9, - 0.5, 1.0, 3.5, true ], [ 7, 0.6, 1.05, 2.5, false ], [ - 0.9, - 4.2, 1.1, 3, true ], [ 5.6, - 4.4, 1.1, 3.1, false ] ] as const ).map( ( [ x, z, radius, high, square ], k ) => moved( granary( { radius, high, square, foot: 0.4 + 0.06 * ( k % 3 ) } ), [ x, 0, z ], 0.23 * Math.sin( 4 * k ) ) ),
	fence( [ [ - 8.4, - 6.6 ], [ - 3.6, - 6.9 ], [ 2, - 7.1 ], [ 8.8, - 6.8 ] ], 1.6, 0.4, 'fieldstone' ), moved( paintedHouse( { wide: 5.4, deep: 3.6, high: 3, bands: [], door: 0.3 } ), [ - 6, 0, - 8.6 ] ),
);

/** The line of a shell that stands by itself: steep and thick below, drawn in to a hole one can shut with a lid. */
const SHELL: readonly Point[] = [ [ 1, 0 ], [ 0.98, 0.1 ], [ 0.93, 0.25 ], [ 0.835, 0.42 ], [ 0.7, 0.59 ], [ 0.525, 0.75 ], [ 0.345, 0.88 ], [ 0.185, 0.965 ], [ 0.09, 1 ] ];
/** A house that is one shell of mud, built up by hand without a mould; long strokes of it all over, each like a V on its head, lead the rain down and are the ladder by which it is mended. Its door is shaped like a keyhole. */
export function shellHouse( { radius: R = 3.1, high = 8.8, at = [ 0, 0 ], door = 0 }: { radius?: number; high?: number; at?: Corner; door?: number } = {} ): Skeleton {

	const [ x, z ] = at, vault: Vault = { of: 'mud shell', as: 'dome', corners: box( 2 * R, 2 * R, at ), spring: 0, rise: high, thick: 0.02, line: SHELL.map( ( [ r, y ] ): Point => [ r * R, y * high ] ), seen: 'outside' }, a = door * Math.PI / 180, turned = ( s: Skeleton ) => moved( s, [ x, 0, z ], a );
	// (a porch of the same mud no deeper than the wall is thick: jambs, a round head, a lip all round; within it is dark)
	return together( bones( { vaults: [ vault ], posts: [ tipped( [ x, high - 0.03, z ], 0.26, 'rim' ) ] } ), turned( bones( { posts: [ 'keyhole', 'keyhole dark' ].map( ( of ) => ( { of, foot: [ 0, 0, R - 0.24 ], head: [ 0, 1.9, R - 0.24 ], radius: 0.06, corner: false, way: [ 1, 0, 0 ] } ) ) } ) ) );

}
/** A family's shells round a yard, a low wall between them. */
export const shellYard = (): Skeleton => together( shellHouse( { radius: 3, high: 8.7, at: [ 0, 0 ] } ), shellHouse( { radius: 2.7, high: 7.5, at: [ - 6.9, - 1.6 ], door: 35 } ), shellHouse( { radius: 2.9, high: 8.2, at: [ 7, - 1.9 ], door: - 35 } ), shellHouse( { radius: 1.9, high: 5, at: [ 3.7, - 6.6 ], door: - 20 } ), shellHouse( { radius: 2.4, high: 6.6, at: [ - 4, - 8 ], door: 20 } ), fence( [ [ - 4.4, - 0.6 ], [ - 3.6, - 0.2 ], [ - 2.9, 0.1 ] ], 1.5, 0.32, 'shellwall' ), fence( [ [ 2.9, 0.1 ], [ 3.6, - 0.3 ], [ 4.3, - 0.9 ] ], 1.5, 0.32, 'shellwall' ), fence( [ [ - 9.4, - 2.6 ], [ - 10.4, 0.4 ], [ - 9.8, 3 ] ], 1.2, 0.32, 'shellwall' ) );

/** The house of grass: rods bent into a dome, thatched from the ground up, a net of ropes over it, a door one crawls through under an arch of its own; a fence of poles behind. */
export function grassHouse( { radius: R = 3.2, high = 3.1 }: { radius?: number; high?: number } = {} ): Skeleton {

	const line: Point[] = [ [ 1, 0 ], [ 0.985, 0.2 ], [ 0.93, 0.42 ], [ 0.81, 0.64 ], [ 0.62, 0.82 ], [ 0.37, 0.945 ], [ 0.15, 0.992 ], [ 0, 1 ] ].map( ( [ r, y ] ): Point => [ r * R, y * high ] ), arc = ( r: number, h: number, z: number ): Vault => ( { of: 'porch', as: 'barrel', corners: [ [ r, z - 1.25 ], [ r, z ], [ - r, z ], [ - r, z - 1.25 ] ], spring: 0, rise: h, thick: 0.02, seen: 'outside' } );
	return bones( { vaults: [ { of: 'grass', as: 'dome', corners: box( 2 * R, 2 * R ), spring: 0, rise: high, thick: 0.02, line, seen: 'outside' }, arc( 0.72, 0.95, R + 0.55 ) ], posts: [ tipped( [ 0, high - 0.02, 0 ], 0.6, 'knot' ), { of: 'mat door', foot: [ 0, 0, R + 0.44 ], head: [ 0, 0.86, R + 0.44 ], radius: 0.06, corner: false, way: [ 1, 0, 0 ] } ] } );

}
/** Three of them inside a ring of poles set close together. */
export const grassYard = (): Skeleton => together( grassHouse(), moved( grassHouse( { radius: 2.7, high: 2.65 } ), [ - 7.6, 0, - 3.4 ], 0.5 ), moved( grassHouse( { radius: 2.8, high: 2.75 } ), [ 7.8, 0, - 3.6 ], - 0.5 ), bones( { posts: Array.from( { length: 200 }, ( _, k ) => { const a = ( - 104 + 208 * k / 199 ) * Math.PI / 180, x = 12.3 * Math.sin( a ), z = - 1.5 - 7.3 * Math.cos( a ), j = Math.sin( 12.9898 * k ) * 43758.5453 % 1; return post( 'palisade', [ x, - 0.1, z ], 1.75 + 0.3 * j, 0.1 + 0.02 * j, [ 0.12 * Math.sin( 9 * k ), 0.12 * Math.cos( 7 * k ) ] ); } ) } ) );

/** Part of a great ring of dry stone: a wall as thick as a room that runs in a bow and ends round beside the way in, a second one within it so that one walks between the two, and in there a tower of stone that is solid through and through. Along the head of the outer one two rows of stones set aslant. */
export function stoneRing( { radius: R = 36, high = 9.6, thick = 4.4, arc = 78, tower = { radius: 2.6, high: 9.2 } }: { radius?: number; high?: number; thick?: number; arc?: number; tower?: { radius: number; high: number } } = {} ): Skeleton {

	const bow = ( r: number, from: number, to: number, y0: number, y1: number, t: number, of: string ): Wall => { const a = ( v: number ) => ( 90 - v ) * Math.PI / 180, p = ( v: number ): Vec => [ r * Math.cos( a( v ) ), y0, - R + r * Math.sin( a( v ) ) ], l = r * Math.abs( to - from ) * Math.PI / 180; return { as: 'free', of, from: p( from ), to: p( to ), thick: t, head: [ [ 0, y1 - y0 ], [ l, y1 - y0 ] ], out: [ 0, 0, 1 ], about: { at: [ 0, - R ], turn: - ( to - from ) * Math.PI / 180 } }; };
	const end = ( v: number, r: number, t: number, h: number, of: string ) => { const a = ( 90 - v ) * Math.PI / 180, at: Corner = [ r * Math.cos( a ), - R + r * Math.sin( a ) ]; return carried( { on: { round: t / 2, at }, of, thick: t / 2 - 0.05, storeys: [ { high: h } ] } ); }, half = arc / 2, gate = 1.9;
	const outer: Skeleton[] = ( [ [ - half, - gate ], [ gate, half ] ] as const ).map( ( [ a, b ] ) => { const low = high - 0.98, y = high - 0.38; return together( bones( { walls: [ bow( R, a, b, 0, low, thick, 'drystone' ), bow( R, a, b, low, y, thick - 0.06, 'chevron' ), bow( R, a, b, low, y, thick - 0.5, 'core' ), bow( R, a, b, y, high, thick, 'drystone head' ) ] } ), end( a === gate ? a : b, R, thick, high - 0.15, 'drystone' ) ); } );
	return together( ...outer, bones( { walls: [ bow( R - 8.6, - half + 4, 9, 0, 0.42 * high, 1.8, 'drystone' ) ] } ), end( 9, R - 8.6, 1.8, 0.42 * high, 'drystone' ), carried( { on: { round: tower.radius, at: [ 7.6, - 7.2 ] }, of: 'tower', thick: tower.radius - 0.15, storeys: [ { high: tower.high } ] } ), bones( { floors: [ { as: 'floor', of: 'earth', corners: circle( R + 6, [ 0, - R ], 60 ), holes: [], top: 0.004, thick: 0.1, way: [ 1, 0, 0 ] } ] } ) );

}
/** A field of a face for whoever wants one painted alone. */
export const paintedField = ( of: string, wide: number, high: number ): Panel => field( of, [ - wide / 2, 0, 0 ], oblongArea( 0, wide, 0, high ) );
