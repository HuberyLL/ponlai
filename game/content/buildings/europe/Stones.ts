// The mason's parts of the Middle Ages in Europe: walls of rubble, of squared stone and of split flint, a
// pointed arch in moulded orders, the head and the foot of a clustered pier, tracery, a pinnacle, the boss of
// a vault, stairs and floors worn by feet, a street of cobbles, an arrow slit, a beast that spouts the rain.
//
// Sizes are those measured on churches and castles of 1150 to 1450: courses of 200 to 350, joints of 5 to 10,
// voussoirs 300 high in two orders, mullions near 100 broad, risers of 180. Whatever is modelled stands
// upright as it stands in the wall, so that rain and soot find the sides they find there.
import type { MasonryBlock as Block, Carved, Colour, Form, PartMaterial, Placed, Point, DrawnStroke as Stroke, Structure, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { arc, disc, laid, ringed } from '../../../../packages/render/building.ts';
import { hash3i } from '../../../../packages/render/data.ts';
import { COMMON } from '../Common.ts';
import { type Plane, type Sample, X, Y, Z, bedded, block, carved, jog, lying, spot, standing, way } from '../Laying.ts';
import { type Mineral, box, sharp } from '../Making.ts';

const { dressed, mortar } = COMMON, stone = COMMON.materials.stone as Mineral;
type Skin = Carved[ 'skin' ];
type Coats = Skin[ 'coats' ];

const LICHEN = { colours: [ [ 0.42, 0.41, 0.34 ], [ 0.5, 0.42, 0.2 ] ], share: 0.12 } as const;
const MATERIALS: Record<string, PartMaterial> = {
	stone, lime: COMMON.materials.lime, earth: COMMON.materials.earth,
	// a limestone of fine round grains, with holes where a shell has fallen out
	limestone: { ...stone, shine: 0.3, grain: { ...stone.grain, side: 0.18, rough: { length: 0.008, high: 0.0003, fall: 0.75 }, grains: [ { size: 0.0009, high: 0.00016, differ: 0.13, share: 0.85 }, { size: 0.003, high: 0.0002, differ: 0.09, share: 0.25 } ], pits: [ { every: 0.009, radius: [ 0.0003, 0.0016 ], deep: 0.7, share: 0.25 } ], shade: 0.26, stain: 0.08 }, weathering: { grime: { colour: [ 0.1, 0.09, 0.072 ], open: 0.12, low: 0.7 }, lichen: LICHEN, soaked: [ 0.6, 0.57, 0.53 ], slick: 0.3, moss: 0.6 } },
	// the same trodden smooth
	trodden: { ...stone, shine: 0.45, grain: { ...stone.grain, side: 0.18, rough: { length: 0.008, high: 0.00016, fall: 0.7 }, grains: [ { size: 0.0009, high: 0.00007, differ: 0.11, share: 0.8 } ], pits: [ { every: 0.009, radius: [ 0.0003, 0.0014 ], deep: 0.7, share: 0.2 } ], shade: 0.24, stain: 0.1 }, finish: { shine: 0.35, grain: 0.5 }, weathering: { grime: { colour: [ 0.075, 0.065, 0.05 ], open: 0.12, low: 0.7 }, lichen: { ...LICHEN, share: 0 }, soaked: [ 0.6, 0.57, 0.53 ], slick: 0.35, moss: 0.3 } },
	// flint: glass where it was split, chalk where it was not
	flint: { ...stone, shine: 0.3, grain: { ...stone.grain, side: 0.12, rough: { length: 0.01, high: 0.00005, fall: 0.6 }, grains: [ { size: 0.0016, high: 0.00002, differ: 0.1, share: 0.4 } ], pits: [ { every: 0.012, radius: [ 0.0002, 0.0007 ], deep: 0.4, share: 0.1 } ], shade: 0.12, stain: 0.04 }, finish: { shine: 0.62, grain: 0.12 }, weathering: { grime: { colour: [ 0.14, 0.125, 0.1 ], open: 0.03, low: 0.4 }, lichen: { ...LICHEN, share: 0.03 }, soaked: [ 0.7, 0.7, 0.7 ], slick: 0.1, moss: 0.3 } },
};

// ---- how the stones look

/** what soot, rain and time have left: a black crust where no rain comes, a grey wash that runs down, lichens on what looks up */
const crust = ( share: number ): Coats[ number ] => ( { colour: [ [ 0.135, 0.125, 0.108 ], [ 0.06, 0.056, 0.05 ] ], share, cover: 0.6, length: 0.12, streak: 3.4, gather: [ 0.6, 0.6 ], up: - 0.5, hollow: 0.85, roughness: 0.94 } );
const greyed = ( share: number ): Coats[ number ] => ( { colour: [ [ 0.3, 0.28, 0.235 ], [ 0.2, 0.19, 0.165 ] ], share, cover: 0.42, length: 0.22, streak: 3, gather: [ 0.7, 0.5 ], roughness: 0.93 } );
/** black specks of algae where the grain holds the wet */
const speckled = ( share: number ): Coats[ number ] => ( { colour: [ [ 0.2, 0.185, 0.155 ], [ 0.12, 0.112, 0.095 ] ], share, cover: 0.4, length: 0.011, sharp: 1.8, gather: [ 0.16, 0.9 ], hollow: 0.3, roughness: 0.95 } );
const lichens = ( share: number ): Coats => [
	{ colour: [ [ 0.52, 0.5, 0.42 ], [ 0.6, 0.585, 0.5 ] ], share, cover: 0.62, length: 0.022, sharp: 2.4, gather: [ 0.2, 0.9 ], up: 0.55, hollow: - 0.3, roughness: 0.96 },
	{ colour: [ [ 0.44, 0.33, 0.12 ], [ 0.5, 0.36, 0.1 ] ], share: 0.55 * share, cover: 0.6, length: 0.016, sharp: 2.6, gather: [ 0.25, 0.9 ], up: 0.7, roughness: 0.96 },
];
const LIMESTONE: Skin = {
	beds: [ [ 0.5, 0.435, 0.325 ], [ 0.43, 0.385, 0.305 ], [ 0.55, 0.485, 0.375 ], [ 0.47, 0.375, 0.25 ], [ 0.4, 0.37, 0.31 ] ], band: 0.32, differ: 0.15, drift: [ 0.2, 0.09 ], mottle: [ [ 0.05, 0.05 ], [ 0.012, 0.05 ], [ 0.004, 0.05 ] ],
	iron: { colour: [ 0.42, 0.29, 0.15 ], share: 0.16, length: 0.16 }, grime: { colour: [ 0.1, 0.088, 0.068 ], most: 0.7, from: 0.12 }, edge: 0.13, top: 0.05, coats: [ greyed( 0.32 ), crust( 0.13 ), speckled( 0.3 ), ...lichens( 0.12 ) ], roughness: [ 0.88, 0.35 ],
};
/** the same under a roof: dust in the hollows and candle smoke, no rain and no lichen */
const INDOORS: Skin = { ...LIMESTONE, beds: [ [ 0.54, 0.475, 0.365 ], [ 0.5, 0.44, 0.34 ], [ 0.58, 0.515, 0.4 ], [ 0.52, 0.45, 0.33 ] ], grime: { colour: [ 0.17, 0.145, 0.11 ], most: 0.6, from: 0.12 }, coats: [ { colour: [ [ 0.36, 0.32, 0.25 ], [ 0.27, 0.24, 0.19 ] ], share: 0.3, cover: 0.4, length: 0.2, hollow: 0.4, roughness: 0.92 } ] };

const PLAIN_FACE: Carved[ 'face' ] = { grain: { length: 0.045, high: 0.00055, fall: 0.85, least: 0.0015 }, pits: [ { every: 0.022, radius: [ 0.0008, 0.0036 ], deep: 0.6, share: 0.22, crowd: 0.1 } ] };
/** the same high up in the rain, which has eaten into it */
const EXPOSED: Carved[ 'face' ] = { grain: { length: 0.04, high: 0.0016, fall: 0.8, least: 0.002 }, pits: [ { every: 0.016, radius: [ 0.0008, 0.004 ], deep: 0.65, share: 0.32, crowd: 0.08 } ] };
/** What was worked with the chisel and has stood for some hundred years: its edges gone round, small pieces lost. */
const CUT = {
	surface: 'limestone', edge: 0.0032, warped: { length: 0.16, high: 0.0009 }, wears: 0.09, chips: { per: 1.8, deep: [ 0.0008, 0.011 ], long: [ 3, 8 ] }, cracks: { size: 0.4, wide: 0.0008, deep: 0.003, share: 0.08 }, fine: 0.0016,
	face: PLAIN_FACE, torn: { grain: { length: 0.012, high: 0.0009, fall: 0.6, least: 0.002 } }, marks: [], skin: LIMESTONE, fresh: { colour: [ 0.6, 0.53, 0.41 ], share: 0.45 },
} as const satisfies Omit<Carved, 'form'>;
/** the rows of the axe: slanting strokes side by side, all one way over a stone */
const AXED = ( angle: number, deep = 0.0009 ): Block[ 'marks' ] => [ { kind: 'strokes', on: [ 'sides' ], way: angle, apart: 0.0046, long: 0.052, deep, sure: 0.62, share: 0.85 } ];
const ASHLAR: Block = {
	...dressed, surface: 'limestone', skin: LIMESTONE, fresh: CUT.fresh, size: [ 0.46, 0.26, 0.07 ], differ: 0, askew: 0.003, edge: [ 0.0016, 0.006 ], wears: 0.08, ragged: { size: 0.008, high: 0.0009 },
	chips: { per: 7, deep: [ 0.001, 0.011 ], long: [ 3, 8 ], corners: 0.35, corner: [ 0.004, 0.02 ] }, face: PLAIN_FACE, marks: AXED( 0.8 ), cracks: { size: 0.4, wide: 0.0008, deep: 0.003, share: 0.06 }, fine: 0.0014,
};
/** a squared stone with something cut out of it, or a mark on it */
const SQUARED: Omit<Carved, 'form'> = { ...CUT, chips: { per: 4, deep: [ 0.0008, 0.01 ], long: [ 3, 8 ] }, marks: AXED( 0.8 ), fine: 0.0015 };

const BED: Block = {
	...mortar, face: { grain: { length: 0.05, high: 0.0032, fall: 0.75, least: 0.002 }, pits: [ { every: 0.012, radius: [ 0.0008, 0.003 ], deep: 0.7, share: 0.35, crowd: 0.05 } ] }, grit: { every: 0.0042, size: 0.0028, colour: [ 0.36, 0.3, 0.22 ], share: 0.5 }, fine: 0.0021,
	skin: { ...mortar.skin, beds: [ [ 0.52, 0.46, 0.36 ], [ 0.47, 0.41, 0.315 ], [ 0.56, 0.5, 0.4 ] ], grime: { colour: [ 0.15, 0.13, 0.1 ], most: 0.6, from: 0.14 }, coats: [ { colour: [ [ 0.27, 0.245, 0.195 ], [ 0.19, 0.175, 0.145 ] ], share: 0.34, cover: 0.5, length: 0.1, streak: 1.6, roughness: 0.94 } ] },
};
/** the thin joint of squared stone, struck a little back from its face */
const JOINT: Block = { ...BED, grit: undefined, face: { grain: { length: 0.03, high: 0.0011, fall: 0.8, least: 0.0015 } }, fine: 0.0026 };

// ---- helpers for forms

const list = <T>( n: number, of: ( k: number ) => T ): T[] => Array.from( { length: n }, ( _, k ) => of( k ) );
/** On the left side and on the right. */
const both = <T>( of: ( e: 1 | - 1 ) => T[] ): T[] => [ ...of( 1 ), ...of( - 1 ) ];
type At = readonly [ x: number, y: number, z: number, radius: number ];
const ball = ( at: Vec, size: Vec, more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'ball', size }, at, ...more } );
const limb = ( line: readonly At[], more: Partial<Placed> = {}, flat = 1 ): Placed => ( { form: { kind: 'limb', line, flat }, ...more } );
/** Several pieces as one, turned and put somewhere. */
const group = ( of: readonly Placed[], at: Vec = [ 0, 0, 0 ], turn: Vec = [ 0, 0, 0 ], more: Partial<Placed> = {}, soft = 0 ): Placed => ( { form: { kind: 'joined', of, soft }, at, turn, ...more } );
/** Turned about an upright axis: its line gives heights with their radii. */
const upright = ( line: readonly Point[], at: Vec = [ 0, 0, 0 ], more: Partial<Placed> = {}, straight = false ): Placed => ( { form: { kind: 'turned', line, straight }, at, turn: [ 0, 0, Math.PI / 2 ], ...more } );
/** All on the side of a plane through `at` that looks along `n` is taken away. */
const sliced = ( at: Vec, n: Vec, size = 1, soft = 0.002 ): Placed => {

	const l = Math.hypot( ...n ), [ x, y, z ] = n.map( ( v ) => v / l );
	return { form: { kind: 'box', size: [ size, size, size ] }, at: [ at[ 0 ] + x * size / 2, at[ 1 ] + y * size / 2, at[ 2 ] + z * size / 2 ], turn: [ - Math.asin( y ), Math.atan2( x, z ), 0 ], less: true, soft };

};
/** Everything as large as `size`: balls, limbs, boxes, what is sawn, and groups of them. */
const sized = ( of: readonly Placed[], size: number ): Placed[] => of.map( ( p ): Placed => {

	const f = p.form, form: Form = f.kind === 'limb' ? { ...f, line: f.line.map( ( q ): At => [ q[ 0 ] * size, q[ 1 ] * size, q[ 2 ] * size, q[ 3 ] * size ] ) } : f.kind === 'ball' || f.kind === 'box' ? { ...f, size: f.size.map( ( v ) => v * size ) as Vec } : f.kind === 'sawn' ? { ...f, thick: f.thick * size, line: f.line.map( ( [ x, y ] ): Point => [ x * size, y * size ] ) } : f.kind === 'joined' ? { ...f, of: sized( f.of, size ), soft: ( f.soft ?? 0 ) * size } : f;
	return { ...p, form, at: p.at && p.at.map( ( v ) => v * size ) as Vec, soft: p.soft === undefined ? undefined : p.soft * size, carved: p.carved?.map( ( c ) => ( { ...c, of: laid( c.of, { size } ) } ) ) };

} );
/** A closed outline of straight sides with its corners rounded over `r` metres, less where a side is short. */
export function rounded( line: readonly Point[], r: number ): Point[] {

	return line.flatMap( ( p, i ): Point[] => {

		const a = line[ ( i + line.length - 1 ) % line.length ], b = line[ ( i + 1 ) % line.length ], la = Math.hypot( a[ 0 ] - p[ 0 ], a[ 1 ] - p[ 1 ] ) || 1e-9, lb = Math.hypot( b[ 0 ] - p[ 0 ], b[ 1 ] - p[ 1 ] ) || 1e-9, s = Math.min( r, 0.45 * la ) / la, t = Math.min( r, 0.45 * lb ) / lb;
		const from: Point = [ p[ 0 ] + ( a[ 0 ] - p[ 0 ] ) * s, p[ 1 ] + ( a[ 1 ] - p[ 1 ] ) * s ], to: Point = [ p[ 0 ] + ( b[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( b[ 1 ] - p[ 1 ] ) * t ];
		return [ 0, 0.25, 0.5, 0.75, 1 ].map( ( u ): Point => [ 0, 1 ].map( ( e ) => ( 1 - u ) ** 2 * from[ e ] + 2 * u * ( 1 - u ) * p[ e ] + u * u * to[ e ] ) as unknown as Point );

	} );

}
export const middle = ( line: readonly Point[] ): Point => {

	let area = 0, x = 0, y = 0;
	line.forEach( ( a, i ) => {

		const b = line[ ( i + 1 ) % line.length ], c = a[ 0 ] * b[ 1 ] - b[ 0 ] * a[ 1 ];
		area += c;
		x += ( a[ 0 ] + b[ 0 ] ) * c;
		y += ( a[ 1 ] + b[ 1 ] ) * c;

	} );
	return [ x / ( 3 * area ), y / ( 3 * area ) ];

};
const about = ( line: readonly Point[], [ x, y ]: Point ): Point[] => line.map( ( [ a, b ] ): Point => [ a - x, b - y ] );

/** Seeds strewn over a field, no two nearer than `apart` where that can be had, then drawn to the middle of what each has round it. */
function strewn( rng: () => number, wide: number, high: number, apart: number, evened = 2 ): Point[] {

	let at: Point[] = [];
	for ( let tries = 0; tries < 60 * wide * high / apart ** 2; tries ++ ) {

		const p: Point = [ ( rng() - 0.5 ) * ( wide + apart ), rng() * ( high + apart ) - apart / 2 ];
		if ( at.every( ( q ) => Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) > apart * ( 0.75 + 0.5 * rng() ) ) ) at.push( p );

	}
	for ( let k = 0; k < evened; k ++ ) at = at.map( ( p, i ) => { const c = cellOf( at, i, 4 * apart, 0 ), m = c.length > 2 ? middle( c ) : p; return [ ( p[ 0 ] + m[ 0 ] ) / 2, ( p[ 1 ] + m[ 1 ] ) / 2 ]; } );
	return at;

}
/** What lies nearer to a seed than to any other, a joint kept free all round. */
export function cellOf( at: readonly Point[], i: number, reach: number, joint: number ): Point[] {

	const [ x, y ] = at[ i ], h = reach / 2;
	let line: Point[] = [ [ x - h, y - h ], [ x + h, y - h ], [ x + h, y + h ], [ x - h, y + h ] ];
	at.forEach( ( q, j ) => {

		const dx = q[ 0 ] - x, dy = q[ 1 ] - y, l = Math.hypot( dx, dy );
		if ( j === i || l > 2 * reach ) return;
		line = clipped( line, [ dx / l, dy / l ], ( x * dx + y * dy ) / l + l / 2 - joint / 2 );

	} );
	return line;

}
/** The part of an outline that lies no further along `n` than `far`. */
export function clipped( line: readonly Point[], n: Point, far: number ): Point[] {

	const out: Point[] = [], d = line.map( ( p ) => p[ 0 ] * n[ 0 ] + p[ 1 ] * n[ 1 ] - far );
	line.forEach( ( a, k ) => {

		const m = ( k + 1 ) % line.length, b = line[ m ];
		if ( d[ k ] <= 0 ) out.push( a );
		if ( d[ k ] * d[ m ] < 0 ) out.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * d[ k ] / ( d[ k ] - d[ m ] ), a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * d[ k ] / ( d[ k ] - d[ m ] ) ] );

	} );
	return out;

}

/** Courses of squared stone, each of its own height, the joints of one never over those of the last. `cut` is taken out of whatever it meets. */
interface Walling { wide: number; courses: readonly number[]; long?: readonly [ number, number ]; joint?: number; deep?: number; cut?: ( x: number, y: number ) => boolean; less?: Placed; at?: ( row: number ) => readonly number[]; marked?: Readonly<Record<string, readonly Stroke[]>>; skin?: ( x: number, y: number ) => Skin | undefined }
function walled( s: Structure, p: Plane, name: string, { ashlar, squared }: { ashlar: Block; squared: Omit<Carved, 'form'> }, { wide, courses, long = [ 1.2, 2.4 ], joint = 0.005, deep = ashlar.size[ 2 ], cut, less, at, marked = {}, skin }: Walling ): void {

	let y = 0, last: number[] = [];
	courses.forEach( ( tall, row ) => {

		const ends = [ - wide / 2, ...at?.( row ) ?? [] ];
		if ( ! at ) for ( let x = - wide / 2; ; ) {

			let l = tall * ( long[ 0 ] + ( long[ 1 ] - long[ 0 ] ) * s.rng() );
			if ( ends.length === 1 && row % 2 ) l *= 0.6;
			for ( const q of last ) if ( Math.abs( x + l - q ) < 0.28 * tall ) l += 0.45 * tall;
			x += l;
			if ( x > wide / 2 - 0.6 * tall ) break;
			ends.push( x );

		}
		ends.push( wide / 2 );
		last = ends.slice( 1, - 1 );
		for ( let i = 0; i + 1 < ends.length; i ++ ) {

			const x0 = ends[ i ] + joint / 2, x1 = ends[ i + 1 ] - joint / 2, l = Math.round( ( x1 - x0 ) * 1e4 ) / 1e4, x = ( x0 + x1 ) / 2, h = tall - joint, up = y + tall / 2, angle = 0.62 + 0.36 * s.rng(), own = skin?.( x, up ), marks = AXED( angle, 0.00025 + 0.0006 * s.rng() );
			const grid = list( 9, ( a ) => list( 9, ( b ): boolean => cut?.( x0 + l * a / 8, y + tall * b / 8 ) ?? false ) ).flat(), mark = marked[ `${ row } ${ i }` ];
			if ( grid.every( ( g ) => g ) ) continue;
			const place = spot( p, x, up, - deep / 2 + jog( s, 0.0016 ) ), along = way( p, 1, jog( s, 0.002 ), jog( s, 0.003 ) ), high = way( p, jog( s, 0.002 ), 1, jog( s, 0.003 ) ), older = { older: jog( s, 0.18 ) };
			if ( mark || grid.some( ( g ) => g ) ) s.place( carved( s, `${ name } ${ row } ${ i }`, { ...squared, marks, ...own && { skin: own }, form: { kind: 'joined', of: [ { ...box( [ l, h, deep ], [ 0, 0, 0 ] ), carved: mark && [ { on: 'front', of: mark } ] }, ...less && grid.some( ( g ) => g ) ? [ group( [ less ], [ - x, - up, deep / 2 ], [ 0, 0, 0 ], { less: true, soft: 0.004 } ) ] : [] ] } }, 1 ), place, along, high, older );
			else s.place( block( s, `${ name } ${ row }`, { ...ashlar, marks, ...own && { skin: own }, size: [ l, h, deep ] }, 1000 ), place, along, high, older );

		}
		y += tall;

	} );

}

// ---- pointed arches

/** A pointed arch, each half struck from the foot of the other: `half` its clear breadth, its feet at y = 0. The line `out` metres outside it, from the left foot to the right. */
const pointed = ( half: number, out = 0, steps = 14 ): Point[] => {

	const r = 2 * half + out, top = Math.acos( half / r ), left = arc( half, 0, r, Math.PI, Math.PI - top, steps );
	return [ ...left.slice( 0, - 1 ), [ 0, Math.sqrt( r * r - half * half ) ], ...left.slice( 0, - 1 ).reverse().map( ( [ x, y ] ): Point => [ - x, y ] ) ];

};
const inArch = ( half: number, out: number, foot: number ) => ( x: number, y: number ): boolean => y < foot ? Math.abs( x ) < half + out : Math.hypot( Math.abs( x ) + half, y - foot ) < 2 * half + out;
/** The room under an arch as a body, to be taken out of what stands round it. */
const opening = ( half: number, out: number, foot: number, deep = 0.8 ): Placed => ( { form: { kind: 'sawn', straight: true, thick: deep, line: [ ...pointed( half, out, 40 ).map( ( [ x, y ] ): Point => [ x, y + foot ] ), [ half + out, foot - 0.6 ], [ - half - out, foot - 0.6 ] ] } } );

/** The section of one order of an arch: how far forward ( z ) and how far out from the opening ( r ). It is `high` along the radius and its face lies at `face`; its corner is a roll between two hollows. */
function order( high: number, deep: number, face: number, roll: number ): Point[] {

	const c = 1.12 * roll, hollow: Point[] = [ [ 2.75, 0 ], [ 2.62, 0.5 ], [ 2.2, 0.86 ], [ 1.86, 0.74 ] ], on = ( [ a, b ]: Point ): Point => [ face - a * roll, b * roll ], off = ( [ a, b ]: Point ): Point => [ face - b * roll, a * roll ];
	return [ ...sharp( [ face - deep, high ], [ face - deep, 0 ], on( hollow[ 0 ] ) ), ...hollow.slice( 1 ).map( on ), ...sharp( on( [ 1.827, 0.413 ] ) ), ...arc( face - c, c, roll, - 2.1, 0.53, 11 ), ...sharp( off( [ 1.827, 0.413 ] ) ), ...hollow.slice( 1 ).reverse().map( off ), ...sharp( off( hollow[ 0 ] ), [ face, high ] ) ];

}
/** the moulding that throws the rain off the arch: a slope above, a roll and a deep hollow below */
const HOOD = ( high: number, out: number ): Point[] => [ ...sharp( [ - 0.03, high ], [ - 0.03, 0 ], [ 0.012, 0 ] ), [ 0.018, 0.014 ], [ 0.034, 0.021 ], ...sharp( [ 0.045, 0.019 ] ), [ 0.052, 0.008 ], [ out - 0.014, 0.004 ], [ out, 0.016 ], [ out - 0.004, 0.032 ], ...sharp( [ out - 0.014, 0.04 ], [ 0.004, high ] ) ];

/** The stones of an arch, `count` to a side, drawn along one section, a plumb joint at the point. */
function arched( s: Structure, name: string, n: Omit<Carved, 'form'>, section: readonly Point[], { half, out, foot, count, joint = 0.004, z = 0, variants = 3 }: { half: number; out: number; foot: number; count: number; joint?: number; z?: number; variants?: number } ): void {

	const r = 2 * half + out, high = Math.max( ...section.map( ( q ) => q[ 1 ] ) ), all = Math.acos( half / ( r + high ) ), each = all / count, line = section.map( ( [ a, b ] ): Point => [ a, r + b ] ), arcOf = each - joint / r;
	for ( const e of [ - 1, 1 ] ) for ( let k = 0; k < count; k ++ ) {

		// (the angle from the level, counted from the foot; the last stone is longer and cut off upright at the middle)
		const top = k === count - 1, a = ( k + 0.5 ) * each + ( top ? 0.06 : 0 ), up: Vec = [ e * Math.cos( a ), Math.sin( a ), 0 ], c: Vec = [ - e * half, foot, z ], turned: Form = { kind: 'turned', line, arc: arcOf + ( top ? 0.12 : 0 ) };
		// (in its own frame x comes forward, y goes out from the centre and z round it)
		const px = e * joint / 2 - c[ 0 ], py = Math.sqrt( ( r + high / 2 ) ** 2 - half * half ), form: Form = top ? { kind: 'joined', of: [ { form: turned }, sliced( [ 0, px * up[ 0 ] + py * up[ 1 ], - px * up[ 1 ] + py * up[ 0 ] ], [ 0, - e * up[ 0 ], e * up[ 1 ] ] ) ] } : turned;
		s.place( carved( s, `${ name } ${ top ? `top ${ e }` : 'stone' }`, { ...n, form }, top ? 1 : variants ), c, Z, up, { older: jog( s, 0.16 ) } );

	}

}
/** The same section run straight down from the feet of the arch, a stone to a side. */
function jambs( s: Structure, name: string, n: Omit<Carved, 'form'>, section: readonly Point[], { half, out, foot, z = 0 }: { half: number; out: number; foot: number; z?: number } ): void {

	// ( laid along x with y outward: on the right side that way is down, on the left up )
	for ( const e of [ - 1, 1 ] ) s.place( carved( s, `${ name } jamb ${ e }`, { ...n, form: { kind: 'run', long: foot - 0.003, line: e > 0 ? section.map( ( [ a, b ] ): Point => [ - a, b ] ).reverse() : section } }, 1 ), [ e * ( half + out ), foot / 2, z ], [ 0, 1, 0 ], [ e, 0, 0 ], { older: jog( s, 0.1 ) } );

}

// ---- leaves

/** What the carvers of 1200 set on a bell: a broad stalk, hollow between two raised edges, rises from the foot, leaves the bell and ends in a bud. It stands on 0, rises along y and comes forward along z; about 1 high. */
const stalk = ( over: number, broad = 1 ): Placed[] => [
	...both( ( e ) => [ limb( [ [ e * 0.082 * broad, 0, 0, 0.03 ], [ e * 0.078 * broad, 0.32, 0.012, 0.032 ], [ e * 0.07 * broad, 0.58, 0.07, 0.036 ], [ e * 0.058 * broad, 0.78, 0.55 * over, 0.04 ], [ e * 0.04 * broad, 0.9, 0.95 * over, 0.04 ] ], { soft: 0.02 } ) ] ),
	limb( [ [ 0, 0, - 0.03, 0.05 ], [ 0, 0.32, - 0.018, 0.052 ], [ 0, 0.58, 0.04, 0.054 ], [ 0, 0.78, 0.52 * over, 0.055 ], [ 0, 0.88, 0.9 * over, 0.06 ] ], { soft: 0.03 } ),
];
/** A place on a ball: so far down from its top and round from its front, radians, and so far out from its middle; with the radius of what is put there. */
const upon = ( [ x, y, z ]: Vec, [ a, b, c ]: Vec, down: number, round: number, out: number, radius: number ): At => [ x + out * a * Math.sin( down ) * Math.sin( round ), y + out * b * Math.cos( down ), z + out * c * Math.sin( down ) * Math.cos( round ), radius ];
/** No two buds side by side are alike. A leaf that has closed over like a shell: folds run down it from its top and part its rim into lobes. */
function shell( over: number ): Placed[] {

	const at: Vec = [ 0, 0.82, over + 0.04 ], r: Vec = [ 0.17, 0.155, 0.155 ];
	return [
		...stalk( over ), ball( at, [ 0.34, 0.31, 0.31 ], { soft: 0.02 } ),
		...[ - 1.24, - 0.62, 0, 0.62, 1.24 ].map( ( q, k ) => limb( [ upon( at, r, 1.2, q, 0.88, 0.038 ), upon( at, r, 1.75, q, 0.96, 0.05 ), upon( at, r, 2.2, q, 1.04, 0.05 ), upon( at, r, k % 2 ? 2.7 : 2.55, q, 0.96, 0.034 ) ], { soft: 0.012 } ) ),
		...[ - 0.93, - 0.31, 0.31, 0.93 ].map( ( q ) => limb( [ upon( at, r, 0.2, q, 1.02, 0.008 ), upon( at, r, 0.7, q, 1.03, 0.018 ), upon( at, r, 1.3, q, 1.05, 0.026 ), upon( at, r, 1.9, q, 1.08, 0.032 ), upon( at, r, 2.5, q, 1.04, 0.034 ) ], { less: true, soft: 0.008 } ) ),
	];

}
/** Two leaves rolled inward like horns, a small one folded between them. */
function horns( over: number ): Placed[] {

	const at: Vec = [ 0, 0.82, over + 0.04 ], r: Vec = [ 0.165, 0.15, 0.15 ], R = 0.17, [ , y, z ] = at;
	const rolled = ( e: number ) => limb( list( 14, ( k ): At => {

		const t = k / 13, a = 1.75 + 8.4 * t, q = R * ( 0.64 - 0.54 * t ), u = 0.47 * R - q * Math.cos( a ), v = q * Math.sin( a ) - 0.02 * R;
		return [ e * u, y + v, z + r[ 2 ] * Math.sqrt( Math.max( 0.05, 1 - ( u / r[ 0 ] ) ** 2 - ( v / r[ 1 ] ) ** 2 ) ) + R * ( 0.05 + 0.12 * t ), R * ( 0.19 - 0.07 * t ) ];

	} ), { soft: 0.006 } );
	return [
		...stalk( over ), ball( at, [ 0.33, 0.3, 0.3 ], { soft: 0.02 } ), rolled( 1 ), rolled( - 1 ),
		limb( [ [ 0, y + r[ 1 ], z + 0.2 * R, 0.2 * R ], [ 0, y + 0.7 * r[ 1 ], z + 0.72 * R, 0.26 * R ], [ 0, y + 0.2 * R, z + 0.93 * R, 0.13 * R ] ], { soft: 0.01 } ), limb( [ [ 0, y + 1.2 * r[ 1 ], z + 0.3 * R, 0.04 * R ], [ 0, y + 0.86 * r[ 1 ], z + 0.98 * R, 0.07 * R ], [ 0, y + 0.15 * R, z + 1.08 * R, 0.05 * R ] ], { less: true, soft: 0.01 } ),
		...[ - 0.75, 0, 0.75 ].map( ( q ) => limb( [ upon( at, r, 1.75, q, 0.8, 0.2 * R ), upon( at, r, 2.25, q, 1, 0.27 * R ), upon( at, r, 2.7, q, 0.9, 0.2 * R ) ], { soft: 0.01 } ) ),
	];

}
/** Four round lobes that look out, a hole drilled into each and one between them. */
function trefoil( over: number ): Placed[] {

	const y = 0.84, z = over + 0.02, R = 0.17, lobes: Point[] = [ [ 0, 0.6 ], [ - 0.6, - 0.2 ], [ 0.6, - 0.2 ], [ 0, - 0.72 ] ];
	return [
		...stalk( over, 0.9 ), ball( [ 0, y, z ], [ 1.7 * R, 1.6 * R, 1.3 * R ], { soft: 0.02 } ), ...lobes.map( ( [ a, b ] ) => ball( [ a * R, y + b * R, z + 0.36 * R ], [ 1.05 * R, R, 0.95 * R ], { soft: 0.012 } ) ),
		...lobes.map( ( [ a, b ] ) => ball( [ 1.08 * a * R, y + 1.08 * b * R, z + 0.86 * R ], [ 0.42 * R, 0.4 * R, 0.6 * R ], { less: true, soft: 0.01 } ) ), ball( [ 0, y - 0.05 * R, z + 0.86 * R ], [ 0.3 * R, 0.3 * R, 0.8 * R ], { less: true, soft: 0.008 } ),
	];

}
/** A crocket: the leaf that climbs the edge of a gable or a spire. A thick stalk grows out of the edge and a leaf of three lobes rolls over at its top, with two more to its sides and two that lie out on the slopes; a drill has parted them, a gouge hollowed them. It leaves the edge at y - 1, stands off along z and reaches about 1 out; `own` says how it differs from the next. */
function crocket( own: number ): Placed[] {

	const by = ( k: number, most: number ) => most * ( 2 * hash3i( own, k, 5 ) - 1 ), tip = by( 1, 0.06 ), out = 0.88 + by( 2, 0.08 ), x = by( 3, 0.06 );
	const sides = ( [ 1, - 1 ] as const ).map( ( e ) => ( { e, a: 1 + by( 5 + e, 0.18 ), h: by( 8 + e, 0.08 ), l: 1 + by( 11 + e, 0.2 ) } ) );
	return [
		// (the stalk, and what holds it to the stone behind)
		limb( [ [ 0, - 0.95, - 0.12, 0.14 ], [ 0, - 0.55, 0, 0.17 ], [ 0, - 0.2, 0.16, 0.19 ], [ x, 0.06, 0.36 * out, 0.21 ], [ x, 0.16 + tip, 0.54 * out, 0.22 ] ], { soft: 0.05 } ), limb( [ [ 0, - 0.7, - 0.02, 0.09 ], [ 0, - 0.34, 0.1, 0.1 ], [ 0, - 0.02, 0.26, 0.1 ] ], { soft: 0.07 }, 2.4 ),
		...sides.flatMap( ( { e, a, h, l } ) => [
			limb( [ [ x + e * 0.05, 0.2 + tip, 0.42 * out, 0.16 ], [ x + e * 0.14, 0.2 + tip + 0.3 * h, 0.66 * out, 0.18 ], [ x + e * 0.16, 0.06 + tip + 0.3 * h, 0.84 * out, 0.16 ], [ x + e * 0.13, tip - 0.11, 0.82 * out, 0.11 ], [ x + e * 0.1, tip - 0.14, 0.7 * out, 0.07 ] ], { soft: 0.03 } ),
			limb( [ [ e * 0.1, 0, 0.38 * out, 0.17 ], [ e * 0.3 * a, 0.1 + h, 0.5 * out, 0.16 ], [ e * 0.45 * a, 0.08 + h, 0.56 * out, 0.13 ], [ e * 0.52 * a, h - 0.03, 0.56 * out, 0.085 ] ], { soft: 0.03 }, 0.85 ),
			limb( [ [ e * 0.04, - 0.62, 0.02, 0.15 ], [ e * 0.22 * a, - 0.46 - 0.5 * h, 0.07, 0.16 ], [ e * 0.38 * l, - 0.36 - 0.5 * h, 0.09, 0.13 ], [ e * 0.48 * l, - 0.38 - 0.5 * h, 0.07, 0.08 ] ], { soft: 0.03 }, 0.8 ),
		] ),
		// (the middle lobe is narrow, a groove to each side of it)
		limb( [ [ x, 0.3 + tip, 0.4 * out, 0.06 ], [ x, 0.31 + tip, 0.66 * out, 0.085 ], [ x, 0.12 + tip, 0.94 * out, 0.095 ], [ x, tip - 0.12, 0.93 * out, 0.075 ], [ x, tip - 0.24, 0.8 * out, 0.045 ] ], { soft: 0.02 } ),
		...sides.flatMap( ( { e, a, h, l } ) => [
			limb( [ [ x + e * 0.055, 0.42 + tip, 0.36 * out, 0.012 ], [ x + e * 0.075, 0.4 + tip, 0.62 * out, 0.028 ], [ x + e * 0.09, 0.22 + tip, 0.93 * out, 0.034 ], [ x + e * 0.085, tip - 0.04, 1.02 * out, 0.032 ], [ x + e * 0.07, tip - 0.24, 0.92 * out, 0.03 ] ], { less: true, soft: 0.02 } ),
			ball( [ x + e * 0.3, - 0.08 + 0.5 * h, 0.7 * out ], [ 0.12, 0.17, 0.2 ], { less: true, soft: 0.02 } ), ball( [ e * 0.27 * a, - 0.18, 0.34 ], [ 0.2, 0.17, 0.32 ], { less: true, soft: 0.03 } ),
			limb( [ [ e * 0.1, - 0.86, 0.04, 0.03 ], [ e * 0.1, - 0.5, 0.19, 0.045 ], [ e * 0.1, - 0.2, 0.37, 0.045 ], [ e * 0.1, - 0.04, 0.56 * out, 0.03 ] ], { less: true, soft: 0.025 } ),
			limb( [ [ e * 0.36 * a, 0.3 + h, 0.56 * out, 0.012 ], [ e * 0.46 * a, 0.21 + h, 0.67 * out, 0.042 ], [ e * 0.58 * a, 0.02 + h, 0.66 * out, 0.035 ] ], { less: true, soft: 0.025 } ), limb( [ [ e * 0.16, - 0.52, 0.19, 0.03 ], [ e * 0.32 * l, - 0.38 - 0.5 * h, 0.24, 0.045 ], [ e * 0.5 * l, - 0.4 - 0.5 * h, 0.17, 0.035 ] ], { less: true, soft: 0.025 } ),
		] ),
	];

}

/** A leaf of the wood by the church, maple or oak, seen from its face: lobed, its veins cut in. It leaves ( 0, 0 ) along y and is about 1 long. */
const WOOD_LEAF = ( high: number, oak = false ): Stroke[] => {

	const half: Point[] = oak ? [ [ 0.05, 0.02 ], [ 0.13, 0.12 ], [ 0.27, 0.16 ], [ 0.3, 0.27 ], [ 0.18, 0.34 ], [ 0.2, 0.4 ], [ 0.37, 0.45 ], [ 0.39, 0.58 ], [ 0.24, 0.63 ], [ 0.21, 0.69 ], [ 0.31, 0.75 ], [ 0.29, 0.86 ], [ 0.15, 0.88 ], [ 0.09, 0.97 ] ] : [ [ 0.05, 0.03 ], [ 0.2, 0.04 ], [ 0.4, 0.02 ], [ 0.44, 0.12 ], [ 0.33, 0.22 ], [ 0.25, 0.27 ], [ 0.4, 0.4 ], [ 0.52, 0.48 ], [ 0.47, 0.6 ], [ 0.33, 0.62 ], [ 0.18, 0.54 ], [ 0.17, 0.64 ], [ 0.23, 0.78 ], [ 0.14, 0.9 ] ];
	const vein = ( line: Point[], w: number ): Stroke => ( { line, wide: line.map( ( _, k ) => w * ( 1 - 0.7 * k / ( line.length - 1 ) ) ), high: 0.42 * high, cut: true, swell: 'crest' } ), side = oak ? [ [ [ 0, 0.1 ], [ 0.13, 0.2 ], [ 0.23, 0.23 ] ], [ [ 0, 0.34 ], [ 0.17, 0.47 ], [ 0.31, 0.52 ] ], [ [ 0, 0.6 ], [ 0.13, 0.72 ], [ 0.23, 0.79 ] ] ] : [ [ [ 0, 0.07 ], [ 0.16, 0.1 ], [ 0.36, 0.09 ] ], [ [ 0, 0.12 ], [ 0.22, 0.34 ], [ 0.43, 0.52 ] ], [ [ 0, 0.5 ], [ 0.08, 0.6 ], [ 0.15, 0.7 ] ] ];
	return [
		{ line: [ ...half, [ 0, 1.03 ], ...[ ...half ].reverse().map( ( [ x, y ] ): Point => [ - x, y ] ) ], filled: true, high, over: 0.2, lift: 0.42, round: { deep: 0.2 * high, wide: 0.05 } },
		vein( [ [ 0, - 0.04 ], [ 0, 0.4 ], [ 0, 0.92 ] ], 0.04 ), ...both( ( e ) => side.map( ( l ) => vein( l.map( ( [ x, y ] ): Point => [ e * x, y ] ), 0.028 ) ) ),
	];

};

// ---- the clustered pier

/** where its shafts stand and how thick they are: four great ones, four lesser between them */
const SHAFTS = list( 8, ( k ) => ( { a: k * Math.PI / 4, far: k % 2 ? 0.176 : 0.17, r: k % 2 ? 0.044 : 0.064 } ) );
const shaftAt = ( { a, far }: { a: number; far: number } ): Vec => [ far * Math.sin( a ), 0, far * Math.cos( a ) ];
const PIER = ( () => {

	const bell = 0.27, high = 0.375, buds = [ shell( 0.25 ), horns( 0.25 ) ], low = trefoil( 0.29 );
	const head: Placed[] = [
		upright( [ ...sharp( [ 0, 0 ], [ 0, 0.15 ], [ 0.2, 0.155 ], [ bell, 0.2 ], [ high, 0.2 ], [ high, 0 ] ) ] ),
		...SHAFTS.flatMap( ( q, i ): Placed[] => {

			const { r, a } = q, at = shaftAt( q ), k = r / 0.064, big = r > 0.05, R = big ? 0.142 : 0.105;
			const put = ( bud: readonly Placed[], turn: number, size: number ): Placed => {

				const b = a + turn;
				return group( sized( bud, size ), [ at[ 0 ] + ( r + 0.004 ) * Math.sin( b ), 0.03, at[ 2 ] + ( r + 0.004 ) * Math.cos( b ) ], [ 0, b, 0 ], { soft: 0.004 } );

			};
			return [
				// the ring at its foot, the bell, the round abacus: a roll, a hollow under it, a lesser roll
				upright( [ ...sharp( [ 0, 0 ], [ 0, r + 0.001 ] ), [ 0.003, r + 0.013 * k ], [ 0.014, r + 0.019 * k ], [ 0.025, r + 0.013 * k ], ...sharp( [ 0.029, r + 0.002 ] ), [ 0.08, r + 0.003 ], [ 0.15, r + 0.01 ], [ 0.21, r + 0.026 * k ], [ 0.25, r + 0.045 * k ], ...sharp( [ bell, r + 0.06 * k ], [ bell, 0 ] ) ], at ),
				upright( [ ...sharp( [ bell - 0.004, 0 ], [ bell - 0.004, R - 0.024 ] ), [ bell + 0.004, R - 0.012 ], [ bell + 0.013, R - 0.012 ], ...sharp( [ bell + 0.022, R - 0.024 ] ), [ bell + 0.032, R - 0.028 ], [ bell + 0.045, R - 0.02 ], ...sharp( [ bell + 0.053, R - 0.006 ] ), [ bell + 0.06, R + 0.003 ], [ bell + 0.075, R + 0.008 ], [ bell + 0.09, R + 0.003 ], ...sharp( [ bell + 0.098, R - 0.008 ], [ high, R - 0.008 ], [ high, 0 ] ) ], at, { soft: 0.001 } ),
				// before every shaft a bud, before the great ones one more to each side and small ones between, so that much of the bell stays bare
				...( big ? [ put( buds[ i / 2 % 2 ], 0, 0.238 ), put( buds[ ( i / 2 + 1 ) % 2 ], 1.08, 0.23 ), put( buds[ ( i / 2 + 1 ) % 2 ], - 1.08, 0.232 ), put( low, 0.55, 0.168 ), put( low, - 0.55, 0.163 ) ] : [ put( buds[ ( i - 1 ) / 2 % 2 ], 0, 0.22 ) ] ),
			];

		} ),
	];
	const round = ( long: number ): Placed[] => [ upright( sharp( [ 0, 0 ], [ 0, 0.15 ], [ long, 0.15 ], [ long, 0 ] ), [ 0, 0, 0 ], {}, true ), ...SHAFTS.map( ( q ) => upright( sharp( [ 0, 0 ], [ 0, q.r ], [ long, q.r ], [ long, 0 ] ), shaftAt( q ), {}, true ) ) ];
	const foot: Placed[] = [
		// a square plinth, its corners cut, a second one on it; the attic base of every shaft; a claw of leaf in each corner
		{ form: { kind: 'sawn', straight: true, thick: 0.11, line: [ [ - 0.31, - 0.33 ], [ 0.31, - 0.33 ], [ 0.33, - 0.31 ], [ 0.33, 0.31 ], [ 0.31, 0.33 ], [ - 0.31, 0.33 ], [ - 0.33, 0.31 ], [ - 0.33, - 0.31 ] ] }, at: [ 0, 0.055, 0 ], turn: [ - Math.PI / 2, 0, 0 ] },
		upright( sharp( [ 0.1, 0 ], [ 0.1, 0.24 ], [ 0.13, 0.24 ], [ 0.15, 0.2 ], [ 0.235, 0.165 ], [ 0.235, 0 ] ) ),
		...SHAFTS.map( ( q ) => { const { r } = q, w = r > 0.05 ? 1 : 0.78; return upright( [ ...sharp( [ 0.1, 0 ], [ 0.108, r + 0.05 * w ] ), [ 0.112, r + 0.07 * w ], [ 0.127, r + 0.08 * w ], [ 0.143, r + 0.07 * w ], [ 0.152, r + 0.052 * w ], ...sharp( [ 0.155, r + 0.042 * w ], [ 0.159, r + 0.04 * w ] ), [ 0.163, r + 0.026 * w ], [ 0.174, r + 0.018 * w ], [ 0.186, r + 0.02 * w ], ...sharp( [ 0.191, r + 0.028 * w ], [ 0.195, r + 0.028 * w ] ), [ 0.199, r + 0.033 * w ], [ 0.21, r + 0.036 * w ], [ 0.221, r + 0.028 * w ], ...sharp( [ 0.226, r + 0.014 * w ], [ 0.232, r + 0.012 * w ], [ 0.236, r ], [ 0.24, r ], [ 0.24, 0 ] ) ], shaftAt( q ), { soft: 0.0015 } ); } ),
		...[ 1, 3, 5, 7 ].map( ( k ) => group( [ limb( [ [ 0, 0.05, - 0.1, 0.045 ], [ 0, 0.03, - 0.04, 0.05 ], [ 0, 0.012, 0.02, 0.042 ], [ 0, 0.004, 0.065, 0.026 ], [ 0, 0.004, 0.09, 0.01 ] ], { soft: 0.012 } ), ...both( ( e ) => [ limb( [ [ e * 0.014, 0.1, - 0.06, 0.012 ], [ e * 0.02, 0.072, 0.0, 0.014 ], [ e * 0.012, 0.04, 0.055, 0.008 ] ], { less: true, soft: 0.006 } ) ] ) ], [ 0.29 * Math.sin( k * Math.PI / 4 ), 0.106, 0.29 * Math.cos( k * Math.PI / 4 ) ], [ 0, k * Math.PI / 4, 0 ], { soft: 0.006 } ) ),
	];
	const n = { ...CUT, skin: INDOORS, warped: { length: 0.12, high: 0.0009 }, edge: 0.0018, chips: { per: 1.1, deep: [ 0.0006, 0.007 ], long: [ 3, 8 ] } } as const;
	return {
		high, foot: { ...n, chips: { per: 3, deep: [ 0.0008, 0.012 ], long: [ 3, 8 ] }, form: { kind: 'joined', of: foot } }, drums: [ 0.29, 0.21 ].map( ( long ) => ( { ...n, form: { kind: 'joined', soft: 0.0006, of: round( long ) } } ) ), head: { ...n, edge: 0.0018, fine: 0.0014, form: { kind: 'joined', soft: 0.0008, of: head } },
	} as { high: number; foot: Carved; drums: Carved[]; head: Carved };

} )();

// ---- tracery

/** The head of a window: two lights under a circle with four foils, in a pointed arch `half` broad to each side; its feet at y = 0, the lights' feet at `low`, all of it down to `sill`. */
const TRACERY = ( () => {

	const half = 0.53, bar = 0.036, own = 0.42, low = 0, sill = - 0.32, x = half / 2, main = { wide: bar, high: 0.05, over: 0.029, lift: 0.36, swell: 'crest' } as const, inner = { high: 0.02, over: 0.017, lift: 0.1, swell: 'crest', filled: true } as const;
	/** a light's arch by its middle line, blunter than the great one, or the circle would cut off its point */
	const lean = own - x, rise = Math.acos( lean / own ), flank = arc( lean, low, own, Math.PI, Math.PI - rise, 30 ), light: Point[] = [ ...flank, ...flank.slice( 0, - 1 ).reverse().map( ( [ a, b ] ): Point => [ - a, b ] ) ];
	// (the circle's bar shares its middle line with the great arch, and lies beside those of the lights)
	const near = ( y: number ) => 2 * half - Math.hypot( half, y ) - ( Math.hypot( own, y - low ) - own - 0.052 );
	let from = 0.25, to = 0.8;
	for ( let k = 0; k < 40; k ++ ) { const m = ( from + to ) / 2; if ( near( m ) > 0 ) from = m; else to = m; }
	const up = from, r = 2 * half - Math.hypot( half, up );
	// the foils of a light: a round one to each side, a pointed one above
	const side: Point[] = [ [ - 0.231, - 0.03 ], [ - 0.231, 0 ], [ - 0.226, 0.06 ], [ - 0.211, 0.112 ], [ - 0.176, 0.148 ], ...sharp( [ - 0.112, 0.155 ] ), [ - 0.148, 0.195 ], [ - 0.143, 0.245 ], [ - 0.1, 0.291 ], [ - 0.045, 0.328 ] ], foils: Point[] = [ ...side, ...sharp( [ 0, 0.354 ] ), ...[ ...side ].reverse().map( ( [ a, b ] ): Point => [ - a, b ] ) ];
	const lit = ( e: number ): Stroke[] => [ { ...inner, line: [ ...light, ...sharp( [ x, low - 0.04 ] ), ...foils.map( ( [ a, b ] ): Point => [ a, b + low ] ).reverse(), ...sharp( [ - x, low - 0.04 ] ) ].map( ( [ a, b ] ): Point => [ a + e * x, b ] ) } ];
	// four foils in the circle, their cusps on the slant
	const c = r - bar + 0.016, f = 0.47 * c, d = 0.5 * c, cusp = d / Math.SQRT2 + Math.sqrt( f * f - d * d / 2 ), reach = Math.atan2( cusp / Math.SQRT2, cusp / Math.SQRT2 - d );
	const petals = list( 4, ( k ) => { const a = Math.PI / 2 - k * Math.PI / 2; return arc( d * Math.cos( a ), d * Math.sin( a ), f, a + reach, a - reach, 18 ); } ).flat();
	const rose: Stroke[] = [ { ...inner, straight: true, line: [ ...arc( 0, 0, r, Math.PI / 2, Math.PI / 2 - 2 * Math.PI, 60 ), ...[ ...petals.slice( 9 ), ...petals.slice( 0, 10 ) ].reverse() ].map( ( [ a, b ] ): Point => [ a, b + up ] ) } ];
	const joints: Stroke[] = [ { line: [ [ - 0.06, low - 0.12 ], [ 0.06, low - 0.12 ] ], wide: 0.0014, high: 0.004, cut: true }, ...both( ( e ): Stroke[] => [ { line: [ [ e * ( half - 0.06 ), low - 0.1 ], [ e * ( half + 0.06 ), low - 0.1 ] ], wide: 0.0014, high: 0.004, cut: true }, { line: [ [ e * 0.86 * r, up - 0.62 * r ], [ e * 1.16 * r, up - 0.84 * r ] ], wide: 0.0014, high: 0.004, cut: true } ] ), { line: [ [ 0, up + 0.84 * r ], [ 0, up + 1.5 * r ] ], wide: 0.0014, high: 0.004, cut: true }, { line: [ [ 0, up - 1.3 * r ], [ 0, up - 0.8 * r ] ], wide: 0.0014, high: 0.004, cut: true } ];
	const of: Stroke[] = [
		...lit( - 1 ), ...lit( 1 ), ...rose,
		...[ - 1, 1 ].map( ( e ): Stroke => ( { ...main, line: [ [ - x, sill ], ...light, [ x, sill ] ].map( ( [ a, b ] ): Point => [ a + e * x, b ] ), straight: true } ) ),
		{ ...main, line: arc( 0, up, r, 0, 2 * Math.PI, 90 ), straight: true, wide: 0.032 }, { ...main, line: [ [ - half, sill ], ...pointed( half, 0, 40 ), [ half, sill ] ], straight: true, wide: 0.049 }, ...joints,
	];
	return { half: half + 0.049, sill, stone: { ...CUT, edge: 0.0024, warped: { length: 0.14, high: 0.0012 }, chips: { per: 1.4, deep: [ 0.0008, 0.01 ], long: [ 3, 8 ] }, form: { kind: 'pierced', thick: 0.075, of } } as Carved };

} )();

// ---- a pinnacle

const PINNACLE: Carved = ( () => {

	const h = 0.13, gable = 0.44, top = 1.3, spire = 0.56, corner = 0.112, tip = 0.017, arch: Point[] = [ [ - 0.066, - 0.13 ], [ - 0.066, - 0.13 ], [ - 0.066, 0.04 ], [ - 0.064, 0.075 ], [ - 0.052, 0.094 ], [ - 0.034, 0.094 ], [ - 0.034, 0.094 ], [ - 0.043, 0.118 ], [ - 0.03, 0.14 ], [ 0, 0.162 ] ];
	const panel: Stroke[] = [ { line: [ ...arch, ...[ ...arch ].reverse().map( ( [ x, y ] ): Point => [ - x, y ] ) ], filled: true, high: 0.02, over: 0.012, cut: true, swell: 'crest' } ], clover: Stroke[] = ringed( [ disc( 0, 0.021, 0.0185, { high: 0.016, over: 0.008, cut: true, swell: 'crest' } ) ], 3 ), half = ( y: number ) => corner + ( tip - corner ) * ( y - spire ) / ( top - spire );
	const side = ( k: number ): Placed => group( [
		{ form: { kind: 'sawn', straight: true, thick: 0.05, line: [ [ - 0.145, gable - 0.02 ], [ 0.145, gable - 0.02 ], [ 0.145, gable ], [ 0, gable + 0.29 ], [ - 0.145, gable ] ] }, at: [ 0, 0, h - 0.012 ], carved: [ { on: 'front', of: laid( clover, { at: [ 0, gable + 0.075 ], size: 1.05 } ) } ] },
		// (a moulding climbs its two slopes; buds on that, a flower at the top)
		...both( ( e ) => [ limb( [ [ e * 0.158, gable - 0.026, h + 0.013, 0.012 ], [ 0, gable + 0.29, h + 0.013, 0.012 ] ], { soft: 0.002 } ), limb( [ [ e * 0.163, gable - 0.018, h - 0.002, 0.016 ], [ 0, gable + 0.307, h - 0.002, 0.016 ] ], { soft: 0.002 } ), ...[ 0.24, 0.6 ].map( ( t ) => group( sized( crocket( 90 + 7 * k + 3 * e + 10 * t ), 0.058 ), [ e * 0.163 * ( 1 - t ), gable - 0.018 + 0.325 * t, h ], [ 0, e * Math.PI / 2, 0 ], { soft: 0.004 } ) ) ] ),
		limb( [ [ 0, gable + 0.29, h, 0.014 ], [ 0, gable + 0.345, h, 0.011 ] ], { soft: 0.004 } ), ...[ 0, 1, 2, 3 ].map( ( q ) => group( sized( crocket( 50 + q ), 0.03 ), [ 0, gable + 0.342, h ], [ 0, q * Math.PI / 2, 0 ], { soft: 0.003 } ) ), ball( [ 0, gable + 0.366, h ], [ 0.024, 0.034, 0.024 ], { soft: 0.004 } ),
	], [ 0, 0, 0 ], [ 0, k * Math.PI / 2, 0 ], { soft: 0.001 } );
	const lean = Math.atan2( corner - tip, top - spire ), slope = ( n: Vec, at: Vec ) => sliced( at, n, 1.6, 0.001 );
	return {
		...CUT, face: EXPOSED, edge: 0.0024, fine: 0.0015, chips: { per: 1.6, deep: [ 0.0008, 0.011 ], long: [ 3, 8 ] }, form: { kind: 'joined', soft: 0.001, of: [
			group( [ box( [ 2 * corner, top - spire + 0.1, 2 * corner ], [ 0, ( top + spire - 0.1 ) / 2, 0 ] ), ...( [ [ 1, 0 ], [ - 1, 0 ], [ 0, 1 ], [ 0, - 1 ] ] as Point[] ).map( ( [ a, b ] ) => slope( [ a * Math.cos( lean ), Math.sin( lean ), b * Math.cos( lean ) ], [ a * corner, spire, b * corner ] ) ) ] ),
			{ form: { kind: 'box', size: [ 2 * h, gable + 0.1, 2 * h ] }, at: [ 0, ( gable + 0.1 ) / 2, 0 ], carved: ( [ 'front', 'back', 'far', 'near' ] as const ).map( ( on ) => ( { on, of: laid( panel, { at: [ 0, - 0.02 ] } ) } ) ) },
			box( [ 0.33, 0.05, 0.33 ], [ 0, 0.025, 0 ] ), box( [ 0.3, 0.03, 0.3 ], [ 0, 0.062, 0 ] ), ...list( 4, side ),
			// the buds on the four edges of the spire, less and less toward the top
			...list( 4, ( k ) => list( 8, ( i ): Placed => {

				const y = 0.7 + 0.075 * i, a = Math.PI / 4 + k * Math.PI / 2, d = Math.SQRT2 * half( y ) - 0.006, own = 10 * k + i + 3;
				return group( sized( crocket( own ), 0.108 - 0.0062 * i ), [ d * Math.sin( a ), y + 0.004 * ( hash3i( own, 12, 5 ) - 0.5 ), d * Math.cos( a ) ], [ 0, a + 0.2 * ( hash3i( own, 13, 5 ) - 0.5 ), 0 ], { soft: 0.004 } );

			} ) ).flat(),
			// the flower: a ring, four leaves that open upward, a bud
			upright( [ ...sharp( [ top - 0.03, 0 ], [ top - 0.03, 0.022 ] ), [ top - 0.012, 0.03 ], [ top, 0.032 ], [ top + 0.012, 0.03 ], ...sharp( [ top + 0.025, 0.02 ] ), [ top + 0.05, 0.02 ], [ top + 0.09, 0.03 ], ...sharp( [ top + 0.12, 0 ] ) ] ),
			...list( 4, ( k ) => group( sized( crocket( 71 + k ), 0.105 ), [ 0, top + 0.07, 0 ], [ - 0.6, Math.PI / 4 + k * Math.PI / 2, 0 ], { soft: 0.005 } ) ), ball( [ 0, top + 0.115, 0 ], [ 0.075, 0.09, 0.075 ], { soft: 0.012 } ), ball( [ 0, top + 0.165, 0 ], [ 0.06, 0.075, 0.06 ], { soft: 0.012 } ),
		] },
		skin: { ...LIMESTONE, coats: [ greyed( 0.5 ), { ...crust( 0.3 ), cover: 0.68, length: 0.06, streak: 1.8 }, speckled( 0.5 ), ...lichens( 0.4 ) ] },
	};

} )();

// ---- a vault

const RIB = 2.1, DEEP = 0.21;
/** the ribs of a small vault: a filleted roll below, a hollow up to a square back */
const RIB_LINE: Point[] = ( () => { const side: Point[] = [ ...sharp( [ 0.08, DEEP ], [ 0.08, 0.128 ], [ 0.07, 0.122 ] ), [ 0.052, 0.112 ], [ 0.04, 0.09 ], ...sharp( [ 0.036, 0.07 ] ), [ 0.041, 0.056 ], [ 0.043, 0.041 ], [ 0.037, 0.022 ], [ 0.026, 0.01 ], ...sharp( [ 0.014, 0.006 ], [ 0.013, 0 ] ) ]; return [ ...side, ...[ ...side ].reverse().map( ( [ x, y ] ): Point => [ - x, y ] ) ].map( ( [ x, y ] ): Point => [ x, y + RIB ] ); } )();
const BOSS: Carved = {
	...CUT, skin: INDOORS, edge: 0.0018, warped: { length: 0.1, high: 0.0012 }, chips: { per: 0.8, deep: [ 0.0006, 0.006 ], long: [ 3, 8 ] }, fine: 0.0012,
	form: { kind: 'joined', soft: 0.004, of: [
		upright( [ ...sharp( [ - 0.05, 0 ] ), [ - 0.047, 0.05 ], [ - 0.034, 0.1 ], [ - 0.01, 0.142 ], [ 0.02, 0.165 ], ...sharp( [ 0.045, 0.172 ], [ 0.25, 0.172 ], [ 0.25, 0 ] ) ], [ 0, - 0.055, 0 ] ),
		...[ 0, 1, 2, 3 ].map( ( k ): Placed => ( { form: { kind: 'run', long: 0.2, line: RIB_LINE.map( ( [ x, y ] ): Point => [ x, y - RIB + 0.004 ] ) }, at: [ 0.14 * Math.cos( Math.PI / 4 + k * Math.PI / 2 ), 0, - 0.14 * Math.sin( Math.PI / 4 + k * Math.PI / 2 ) ], turn: [ 0, Math.PI / 4 + k * Math.PI / 2, 0 ] } ) ),
	] },
	carved: [ { on: 'under', of: [
		...list( 8, ( k ) => laid( WOOD_LEAF( 0.19 + 0.03 * ( k % 2 ), k % 2 === 0 ), { at: [ 0.055 * Math.sin( k * Math.PI / 4 + 0.12 ), 0.055 * Math.cos( k * Math.PI / 4 + 0.12 ) ], turn: - k * Math.PI / 4 - 0.12 + ( k % 2 ? 0.16 : - 0.14 ), size: k % 2 ? 0.138 : 0.148 } ) ).flat(),
		...list( 4, ( k ) => laid( WOOD_LEAF( 0.3, false ), { at: [ 0.012 * Math.sin( k * 1.571 ), 0.012 * Math.cos( k * 1.571 ) ], turn: - k * 1.571, size: 0.092 } ) ).flat(),
		...list( 7, ( k ): Stroke => disc( k ? 0.019 * Math.cos( k * 1.047 ) : 0, k ? 0.019 * Math.sin( k * 1.047 ) : 0, 0.0115, { high: 0.04, over: 0.011 } ) ),
	] } ],
};

// ---- the beast on the parapet

/** It lies along z, its hind feet on the wall, its neck stretched out, and spits what runs down the channel in its back: from the wall's face to its nose about 1 m. */
const BEAST: readonly Placed[] = ( () => {

	const claws = ( [ x, y, z ]: Vec, s: number, a = 0 ): Placed => group( [ ball( [ 0, 0.3 * s, 0 ], [ 0.95 * s, 0.7 * s, 1.2 * s ] ), ...[ - 0.36, 0, 0.36 ].flatMap( ( k ): Placed[] => [ limb( [ [ k * s, 0.36 * s, 0.3 * s, 0.2 * s ], [ 1.15 * k * s, 0.34 * s, ( 0.9 - 0.4 * Math.abs( k ) ) * s, 0.19 * s ], [ 1.25 * k * s, 0.1 * s, ( 1.2 - 0.4 * Math.abs( k ) ) * s, 0.13 * s ] ], { soft: 0.05 * s } ), limb( [ [ 1.25 * k * s, 0.14 * s, ( 1.22 - 0.4 * Math.abs( k ) ) * s, 0.11 * s ], [ 1.3 * k * s, - 0.16 * s, ( 1.42 - 0.4 * Math.abs( k ) ) * s, 0.03 * s ] ], { soft: 0.02 * s } ) ] ) ], [ x, y, z ], [ 0, a, 0 ], { soft: 0.012 }, 0.1 * s );
	const head: Placed[] = [
		// skull, muzzle and lower jaw, opened wide on a throat that is the spout
		ball( [ 0, 0.075, 0.8 ], [ 0.19, 0.18, 0.24 ], { soft: 0.03 } ), limb( [ [ 0, 0.085, 0.85, 0.07 ], [ 0, 0.075, 0.95, 0.056 ], [ 0, 0.082, 1.03, 0.048 ] ], { soft: 0.025 } ), limb( [ [ 0, - 0.015, 0.8, 0.065 ], [ 0, - 0.055, 0.9, 0.045 ], [ 0, - 0.07, 0.99, 0.034 ] ], { soft: 0.02 }, 1 ),
		...both( ( e ) => [ ball( [ e * 0.07, 0.03, 0.82 ], [ 0.09, 0.13, 0.15 ], { soft: 0.02 } ), limb( [ [ e * 0.035, - 0.03, 0.86, 0.022 ], [ e * 0.04, - 0.05, 0.93, 0.02 ], [ e * 0.028, - 0.06, 1.0, 0.018 ] ], { soft: 0.01 } ) ] ),
		limb( [ [ 0, 0.01, 0.74, 0.03 ], [ 0, 0.0, 0.88, 0.036 ], [ 0, - 0.003, 1.08, 0.043 ] ], { less: true, soft: 0.01 } ), ball( [ 0, - 0.005, 1.02 ], [ 0.12, 0.09, 0.16 ], { less: true, soft: 0.012 } ),
		limb( [ [ 0, - 0.05, 0.86, 0.024 ], [ 0, - 0.047, 0.95, 0.02 ], [ 0, - 0.062, 1.02, 0.012 ] ], { soft: 0.006 }, 1 ),
		ball( [ 0, 0.115, 1.05 ], [ 0.075, 0.055, 0.06 ], { soft: 0.015 } ),
		...both( ( e ) => [
			// nostril, the wrinkles of the lip, teeth, the eye under its brow, the ear laid back
			ball( [ e * 0.022, 0.112, 1.08 ], [ 0.02, 0.022, 0.03 ], { less: true, soft: 0.006 } ),
			...[ 0, 1, 2 ].map( ( k ) => limb( [ [ e * 0.022, 0.142 - 0.004 * k, 1.015 - 0.034 * k, 0.009 ], [ e * 0.05, 0.118, 1.0 - 0.034 * k, 0.01 ], [ e * 0.06, 0.075, 0.995 - 0.034 * k, 0.008 ] ], { soft: 0.007 } ) ),
			limb( [ [ e * 0.02, 0.05, 1.06, 0.013 ], [ e * 0.05, 0.045, 1.0, 0.014 ], [ e * 0.068, 0.032, 0.92, 0.014 ], [ e * 0.08, - 0.01, 0.86, 0.013 ] ], { soft: 0.008 } ),
			limb( [ [ e * 0.034, 0.035, 1.035, 0.014 ], [ e * 0.034, - 0.012, 1.045, 0.004 ] ], { soft: 0.004 } ), limb( [ [ e * 0.026, - 0.06, 0.995, 0.012 ], [ e * 0.028, - 0.018, 1.0, 0.004 ] ], { soft: 0.004 } ), ...[ 0, 1, 2 ].map( ( k ) => ball( [ e * ( 0.05 + 0.006 * k ), 0.024, 0.985 - 0.03 * k ], [ 0.017, 0.034, 0.024 ], { soft: 0.003 } ) ),
			ball( [ e * 0.075, 0.118, 0.875 ], [ 0.06, 0.06, 0.07 ], { less: true, soft: 0.015 } ), ball( [ e * 0.068, 0.118, 0.872 ], [ 0.046, 0.044, 0.05 ], { soft: 0.002 } ), ball( [ e * 0.092, 0.12, 0.884 ], [ 0.013, 0.013, 0.013 ], { less: true, soft: 0.003 } ),
			limb( [ [ e * 0.03, 0.135, 0.93, 0.013 ], [ e * 0.065, 0.166, 0.895, 0.019 ], [ e * 0.1, 0.152, 0.845, 0.017 ], [ e * 0.105, 0.11, 0.81, 0.011 ] ], { soft: 0.01 } ), limb( [ [ e * 0.045, 0.088, 0.91, 0.007 ], [ e * 0.08, 0.086, 0.88, 0.009 ], [ e * 0.1, 0.1, 0.84, 0.007 ] ], { soft: 0.006 } ),
			limb( [ [ e * 0.085, 0.14, 0.78, 0.034 ], [ e * 0.125, 0.18, 0.7, 0.036 ], [ e * 0.135, 0.19, 0.6, 0.012 ] ], { soft: 0.012 }, 1 ), limb( [ [ e * 0.106, 0.155, 0.775, 0.018 ], [ e * 0.146, 0.186, 0.7, 0.018 ], [ e * 0.15, 0.192, 0.64, 0.006 ] ], { less: true, soft: 0.008 } ),
			// locks of the mane, in two rows
			...[ 0, 1, 2 ].map( ( k ) => limb( [ [ e * ( 0.09 - 0.012 * k ), 0.05 - 0.05 * k, 0.76, 0.026 ], [ e * ( 0.115 - 0.012 * k ), 0.03 - 0.055 * k, 0.69, 0.026 ], [ e * ( 0.108 - 0.012 * k ), 0.0 - 0.055 * k, 0.61, 0.007 ] ], { soft: 0.006 } ) ), ...[ 0, 1, 2 ].map( ( k ) => limb( [ [ e * ( 0.08 - 0.016 * k ), 0.05 - 0.05 * k, 0.66, 0.024 ], [ e * ( 0.108 - 0.014 * k ), 0.028 - 0.052 * k, 0.59, 0.025 ], [ e * ( 0.105 - 0.014 * k ), 0.0 - 0.05 * k, 0.5, 0.007 ] ], { soft: 0.006 } ) ),
		] ),
	];
	return [
		limb( [ [ 0, 0.0, - 0.05, 0.125 ], [ 0, 0.0, 0.18, 0.125 ], [ 0, - 0.02, 0.38, 0.118 ], [ 0, 0.0, 0.54, 0.095 ], [ 0, 0.035, 0.68, 0.082 ], [ 0, 0.06, 0.78, 0.08 ] ] ), box( [ 0.2, 0.12, 0.46 ], [ 0, 0.065, 0.2 ] ),
		...both( ( e ) => [
			// haunch, shank and foot; the arm bent back under the breast; the ribs; the wing folded along the side
			ball( [ e * 0.11, - 0.03, 0.14 ], [ 0.14, 0.2, 0.3 ], { turn: [ 0.55, 0, 0 ], soft: 0.045 } ), limb( [ [ e * 0.155, - 0.08, 0.2, 0.045 ], [ e * 0.16, - 0.15, 0.1, 0.038 ], [ e * 0.155, - 0.175, 0.04, 0.04 ] ], { soft: 0.02 } ), claws( [ e * 0.155, - 0.215, 0.05 ], 0.075, e * 0.15 ),
			ball( [ e * 0.1, - 0.02, 0.45 ], [ 0.11, 0.21, 0.15 ], { turn: [ - 0.4, 0, 0 ], soft: 0.04 } ), limb( [ [ e * 0.125, - 0.07, 0.43, 0.044 ], [ e * 0.14, - 0.145, 0.36, 0.034 ], [ e * 0.125, - 0.16, 0.42, 0.03 ], [ e * 0.095, - 0.165, 0.5, 0.032 ] ], { soft: 0.015 } ), claws( [ e * 0.09, - 0.195, 0.515 ], 0.06, e * - 0.1 ),
			...[ 0, 1, 2, 3 ].map( ( k ) => limb( [ [ e * 0.112, 0.02, 0.265 + 0.036 * k, 0.012 ], [ e * 0.116, - 0.04, 0.275 + 0.036 * k, 0.013 ], [ e * 0.085, - 0.1, 0.285 + 0.034 * k, 0.012 ] ], { soft: 0.012 } ) ),
			...[ 0, 1, 2, 3 ].map( ( k ) => limb( [ [ e * 0.105, 0.11 - 0.012 * k, 0.46 - 0.012 * k, 0.024 ], [ e * ( 0.128 + 0.004 * k ), 0.115 - 0.036 * k, 0.32, 0.026 ], [ e * ( 0.128 + 0.004 * k ), 0.125 - 0.042 * k, 0.12 + 0.03 * k, 0.019 ], [ e * 0.12, 0.13 - 0.04 * k, 0.03 + 0.045 * k, 0.006 ] ], { soft: 0.003 }, 1 ) ), limb( [ [ e * 0.085, 0.1, 0.5, 0.03 ], [ e * 0.12, 0.125, 0.43, 0.032 ], [ e * 0.12, 0.13, 0.33, 0.022 ] ], { soft: 0.01 } ),
		] ),
		...head,
		// the channel along its back
		limb( [ [ 0, 0.13, - 0.3, 0.045 ], [ 0, 0.125, 0.2, 0.045 ], [ 0, 0.11, 0.5, 0.036 ], [ 0, 0.1, 0.62, 0.02 ] ], { less: true, soft: 0.006 } ),
	];

} )();
/** the same stone where water has run over it for some hundred years: black all down, pale where it runs most */
const STREAKED: Skin = { ...LIMESTONE, coats: [ greyed( 0.4 ), { colour: [ [ 0.115, 0.108, 0.095 ], [ 0.05, 0.047, 0.043 ] ], share: 0.42, cover: 0.72, length: 0.05, streak: 9, gather: [ 0.4, 0.4 ], roughness: 0.94 }, { colour: [ [ 0.5, 0.45, 0.35 ], [ 0.56, 0.5, 0.39 ] ], share: 0.2, cover: 0.5, length: 0.03, streak: 10, roughness: 0.92 } ] };
const GARGOYLE: Carved = {
	...CUT, edge: 0.0026, warped: { length: 0.09, high: 0.0022 }, chips: { per: 1.2, deep: [ 0.0008, 0.011 ], long: [ 3, 8 ] }, fine: 0.0015, form: { kind: 'joined', soft: 0.02, of: [ ...BEAST, box( [ 0.3, 0.215, 0.3 ], [ 0, - 0.005, - 0.13 ] ) ].map( ( p, k, all ) => k === all.length - 1 ? { ...p, soft: 0.004 } : p ) },
	face: EXPOSED,
	skin: { ...LIMESTONE, coats: [ greyed( 0.4 ), { ...crust( 0.4 ), cover: 0.75, length: 0.07, streak: 1.8, up: - 0.75 }, speckled( 0.5 ), ...lichens( 0.45 ) ] },
};

// ---- walls of stones as they come

/** the colours of one field's stones: grey limestone, buff, and one that has iron in it */
const FIELD: Colour[][] = [ [ [ 0.56, 0.525, 0.44 ], [ 0.5, 0.465, 0.385 ], [ 0.6, 0.57, 0.49 ] ], [ [ 0.4, 0.375, 0.315 ], [ 0.35, 0.33, 0.285 ], [ 0.45, 0.42, 0.35 ] ], [ [ 0.47, 0.4, 0.285 ], [ 0.41, 0.345, 0.24 ], [ 0.51, 0.445, 0.33 ] ], [ [ 0.38, 0.235, 0.12 ], [ 0.29, 0.165, 0.085 ], [ 0.45, 0.32, 0.19 ] ], [ [ 0.3, 0.285, 0.26 ], [ 0.26, 0.25, 0.23 ], [ 0.35, 0.33, 0.29 ] ] ];
const RUBBLE: Omit<Carved, 'form'> = {
	...CUT, surface: 'stone', edge: 0.013, warped: { length: 0.055, high: 0.0085 }, chips: { per: 1.4, deep: [ 0.0015, 0.011 ], long: [ 3, 7 ] }, cracks: { size: 0.11, wide: 0.0009, deep: 0.003, share: 0.05 }, fine: 0.0018,
	face: { sheets: [ { length: 0.12, piece: 0.045, high: 0.0016, share: 0.1, worn: 1, lean: 0.1, ragged: 0.35 } ], dishes: [ { size: 0.032, deep: 0.0034, worn: 0.9 } ], grain: { length: 0.03, high: 0.0017, fall: 0.85, least: 0.002 }, pits: [ { every: 0.015, radius: [ 0.001, 0.0042 ], deep: 0.7, share: 0.3, crowd: 0.08 } ] },
	skin: { ...LIMESTONE, differ: 0.14, edge: 0.12, mottle: [ [ 0.035, 0.12 ], [ 0.01, 0.08 ], [ 0.004, 0.06 ] ], iron: { colour: [ 0.4, 0.24, 0.11 ], share: 0.28, length: 0.05 }, coats: [ greyed( 0.24 ), speckled( 0.25 ), ...lichens( 0.2 ) ] },
};
const RUBBLE_BED: Block = { ...BED, face: { ...BED.face, grain: { length: 0.05, high: 0.0052, fall: 0.8, least: 0.002 } }, grit: { every: 0.0062, size: 0.0046, colour: [ 0.4, 0.34, 0.27 ], share: 0.6 }, skin: { ...BED.skin, beds: [ [ 0.33, 0.28, 0.215 ], [ 0.28, 0.24, 0.185 ], [ 0.38, 0.325, 0.25 ] ] } };

/** Split flint: a face of black glass with a shallow scoop or two where the hammer struck it off, chalk at its rim. */
const FLINT: Omit<Carved, 'form' | 'carved'> = {
	surface: 'flint', edge: 0.0007, warped: { length: 0.05, high: 0.0012 }, wears: 0.05, chips: { per: 7, deep: [ 0.0005, 0.005 ], long: [ 4, 9 ] }, fine: 0.0013,
	face: { dishes: [ { size: 0.03, deep: 0.0007, worn: 1 } ], grain: { length: 0.05, high: 0.0004, fall: 0.6, least: 0.003 } }, torn: { grain: { length: 0.02, high: 0.0002, fall: 0.6, least: 0.002 } }, marks: [], fresh: { colour: [ 0.05, 0.052, 0.055 ], share: 0.8 },
	skin: { beds: [ [ 0.4, 0.38, 0.33 ] ], band: 40, differ: 0.05, drift: [ 0.1, 0.05 ], mottle: [ [ 0.01, 0.08 ] ], grime: { colour: [ 0.2, 0.18, 0.14 ], most: 0.4, from: 0.2 }, edge: 0, top: 0, coats: [], roughness: [ 0.85, 0.3 ] },
	// ( the rind and the glass are painted on one coat a hair thick: gold says no more here than where the finish of glass lies )
	layers: [ { thick: 0.00002, off: { share: 0, flake: 0.01, length: 0.1 }, skin: { beds: [ [ 0.6, 0.57, 0.5 ], [ 0.56, 0.53, 0.46 ] ], band: 40, differ: 0.12, drift: [ 0.05, 0.16 ], mottle: [ [ 0.02, 0.18 ], [ 0.006, 0.12 ] ], grime: { colour: [ 0.32, 0.29, 0.23 ], most: 0.35, from: 0.25 }, edge: 0.04, top: 0, coats: [], roughness: [ 0.8, 0.3 ] } } ],
};
const FLINTS: Colour[] = [ [ 0.022, 0.023, 0.026 ], [ 0.045, 0.048, 0.055 ], [ 0.085, 0.092, 0.106 ], [ 0.15, 0.16, 0.176 ], [ 0.06, 0.05, 0.042 ], [ 0.27, 0.28, 0.29 ], [ 0.46, 0.45, 0.42 ] ];

// ---- floors

const FLAG: Block = {
	...dressed, surface: 'trodden', size: [ 0.7, 0.07, 0.45 ], differ: 0, askew: 0.003, bowed: - 0.003, twisted: 0.005, edge: [ 0.005, 0.016 ], wears: 0.12, ragged: { size: 0.055, high: 0.0017 }, chips: { per: 5, deep: [ 0.001, 0.012 ], long: [ 3, 8 ], corners: 0.4, corner: [ 0.005, 0.035 ] },
	face: { dishes: [ { size: 0.24, deep: 0.004, worn: 0.8 }, { size: 0.06, deep: 0.0005, worn: 1 } ], sheets: [ { length: 0.2, piece: 0.08, high: 0.0012, share: 0.3, worn: 1, ragged: 1 } ], grain: { length: 0.09, high: 0.0008, fall: 0.8, least: 0.002 }, pits: [ { every: 0.026, radius: [ 0.0008, 0.004 ], deep: 0.5, share: 0.22, crowd: 0.12 } ] },
	marks: [], cracks: { size: 0.5, wide: 0.0012, deep: 0.004, share: 0.18 }, fine: 0.0021, fresh: { colour: [ 0.42, 0.385, 0.32 ], share: 0.4 },
	skin: { ...INDOORS, beds: [ [ 0.29, 0.255, 0.195 ], [ 0.23, 0.21, 0.17 ], [ 0.34, 0.295, 0.22 ], [ 0.26, 0.205, 0.14 ], [ 0.19, 0.185, 0.17 ] ], band: 0.4, differ: 0.2, mottle: [ [ 0.06, 0.12 ], [ 0.015, 0.08 ], [ 0.004, 0.06 ] ], drift: [ 0.22, 0.1 ], grime: { colour: [ 0.09, 0.078, 0.06 ], most: 0.7, from: 0.1 }, coats: [ { colour: [ [ 0.2, 0.18, 0.145 ], [ 0.14, 0.125, 0.1 ] ], share: 0.42, cover: 0.55, length: 0.09, hollow: 0.7, roughness: 0.85 } ], roughness: [ 0.48, 0.3 ] },
};
const DIRT: Block = { ...mortar, surface: 'lime', face: { grain: { length: 0.04, high: 0.003, fall: 0.8, least: 0.002 } }, fine: 0.003, skin: { ...mortar.skin, beds: [ [ 0.17, 0.145, 0.11 ], [ 0.13, 0.112, 0.086 ], [ 0.22, 0.19, 0.145 ] ] } };
const GROUND: Block = { ...mortar, surface: 'earth', face: { grain: { length: 0.03, high: 0.006, fall: 0.8, least: 0.002 } }, grit: { every: 0.007, size: 0.005, colour: [ 0.26, 0.225, 0.17 ], share: 0.5 }, fine: 0.003, skin: { ...mortar.skin, beds: [ [ 0.135, 0.108, 0.076 ], [ 0.1, 0.082, 0.06 ], [ 0.175, 0.142, 0.1 ] ] } };

/** The cross cut on a grave: a ring about its crossing, arms that open in buds, on three steps. About 1.2 high. */
const CROSS: Stroke[] = ( () => {

	const line = ( l: Point[], w = 0.0085, straight = true ): Stroke => ( { line: l, wide: w, high: 0.0062, cut: true, swell: 'crest', straight } ), bud = ( at: Point, turn: number ): Stroke[] => laid( [ line( [ [ - 0.012, 0 ], [ - 0.02, 0.045 ], [ - 0.055, 0.058 ], [ - 0.05, 0.09 ], [ - 0.02, 0.088 ], [ 0, 0.125 ], [ 0.02, 0.088 ], [ 0.05, 0.09 ], [ 0.055, 0.058 ], [ 0.02, 0.045 ], [ 0.012, 0 ] ], 0.0062, false ) ], { at, turn } );
	return [ line( [ [ - 0.012, - 0.44 ], [ - 0.012, 0.38 ] ], 0.0062 ), line( [ [ 0.012, - 0.44 ], [ 0.012, 0.38 ] ], 0.0062 ), line( [ [ - 0.12, 0.262 ], [ 0.12, 0.262 ] ], 0.0062 ), line( [ [ - 0.12, 0.238 ], [ 0.12, 0.238 ] ], 0.0062 ), line( arc( 0, 0.25, 0.088, 0, 2 * Math.PI, 40 ), 0.0062 ), ...bud( [ 0, 0.375 ], 0 ), ...bud( [ 0.118, 0.25 ], - Math.PI / 2 ), ...bud( [ - 0.118, 0.25 ], Math.PI / 2 ), ...[ 0, 1, 2 ].map( ( k ) => line( [ [ - 0.07 - 0.05 * k, - 0.495 - 0.055 * k ], [ - 0.07 - 0.05 * k, - 0.44 - 0.055 * k ], [ 0.07 + 0.05 * k, - 0.44 - 0.055 * k ], [ 0.07 + 0.05 * k, - 0.495 - 0.055 * k ] ], 0.0065 ) ) ];

} )();
const GRAVE = { long: 1.42, wide: 0.62 };

/** A river's stones by their kinds: grey lime, dark slate, brown sandstone, pale quartz. */
const COBBLE = ( beds: Colour[], [ a, b ]: Point, k: number ): Carved => ( {
	...CUT, surface: 'trodden', edge: 0.001, warped: { length: 0.05, high: 0.0085 }, chips: undefined, cracks: { size: 0.09, wide: 0.0008, deep: 0.002, share: 0.12 }, fine: 0.0017,
	// (three lumps grown into one, and the top trodden flat)
	form: { kind: 'joined', soft: 0.022, of: [ ball( [ 0, 0, 0 ], [ 0.94 * a, 0.12, 0.94 * b ] ), ball( [ 0.17 * a, - 0.004, k * 0.13 * b ], [ 0.7 * a, 0.114, 0.78 * b ] ), ball( [ - 0.17 * a, - 0.006, - k * 0.1 * b ], [ 0.72 * a, 0.112, 0.8 * b ] ), sliced( [ 0, 0.053, 0 ], [ k * 0.09, 1, 0.07 ], 0.4, 0.016 ) ] },
	face: { dishes: [ { size: 0.03, deep: 0.0008, worn: 1 } ], grain: { length: 0.04, high: 0.0008, fall: 0.8, least: 0.002 }, pits: [ { every: 0.014, radius: [ 0.0006, 0.0022 ], deep: 0.5, share: 0.22, crowd: 0.05 } ] },
	skin: { ...FLAG.skin, beds, band: 0.045, differ: 0.18, drift: [ 0.07, 0.1 ], mottle: [ [ 0.012, 0.06 ], [ 0.003, 0.08 ] ], iron: undefined, grime: { colour: [ 0.11, 0.09, 0.066 ], most: 0.45, from: 0.3 }, edge: 0.02, coats: [ { colour: [ [ 0.17, 0.145, 0.11 ], [ 0.12, 0.1, 0.075 ] ], share: 0.3, cover: 0.45, length: 0.04, up: - 0.9, roughness: 0.9 } ], roughness: [ 0.56, 0.25 ] },
} );
const RIVER: Colour[][] = [ [ [ 0.27, 0.25, 0.21 ], [ 0.22, 0.205, 0.175 ], [ 0.31, 0.285, 0.24 ] ], [ [ 0.17, 0.168, 0.16 ], [ 0.13, 0.13, 0.126 ], [ 0.21, 0.205, 0.192 ] ], [ [ 0.27, 0.205, 0.14 ], [ 0.23, 0.165, 0.11 ], [ 0.31, 0.24, 0.17 ] ], [ [ 0.38, 0.345, 0.28 ], [ 0.33, 0.3, 0.245 ], [ 0.42, 0.385, 0.315 ] ] ];
export const BROAD: Point[] = [ [ 0.1, 0.092 ], [ 0.105, 0.078 ], [ 0.112, 0.066 ] ];

/** A step of a stair, 1.24 broad: a slab with a hollow trodden into it, deepest at its front edge. `at` where across, `deep` how deep. */
const RISE = 0.175, TREAD = 0.29, FLIGHT = 1.24;
const step = ( at: number, deep: number ): Carved => ( {
	...CUT, surface: 'trodden', skin: { ...FLAG.skin, beds: [ [ 0.38, 0.335, 0.255 ], [ 0.33, 0.295, 0.23 ], [ 0.3, 0.275, 0.22 ] ], differ: 0.14, grime: { colour: [ 0.1, 0.086, 0.066 ], most: 0.8, from: 0.06 }, coats: [ { colour: [ [ 0.27, 0.24, 0.19 ], [ 0.2, 0.18, 0.145 ] ], share: 0.45, cover: 0.5, length: 0.24, hollow: 0.9, roughness: 0.85 }, speckled( 0.3 ) ] }, edge: 0.007, fine: 0.0019, chips: { per: 3, deep: [ 0.001, 0.012 ], long: [ 3, 8 ] }, marks: [ { kind: 'strokes', on: [ 'sides' ], way: 1.0, apart: 0.0062, long: 0.055, deep: 0.0011, sure: 0.5, share: 0.6 } ],
	form: { kind: 'joined', of: [ box( [ FLIGHT, RISE - 0.004, TREAD + 0.06 ], [ 0, 0, 0 ] ),
		// (the ball of the foot comes down on the edge: it is rounded off there, and dished behind; wide, and with no border)
		ball( [ at, RISE / 2 + 0.42 - deep, TREAD / 2 + 0.05 ], [ 1.9, 0.84, 0.86 ], { less: true, soft: 0.055 } ), ball( [ at + 0.2, RISE / 2 + 0.3 - 0.8 * deep, TREAD / 2 + 0.03 ], [ 0.9, 0.6, 0.62 ], { less: true, soft: 0.05 } ), ball( [ at - 0.21, RISE / 2 + 0.3 - 0.85 * deep, TREAD / 2 + 0.02 ], [ 0.86, 0.6, 0.6 ], { less: true, soft: 0.05 } ),
	] },
} );

// ---- what a wall ends in

/** the string course under a parapet and the coping on it, z forward and y up */
const CORNICE: Point[] = [ ...sharp( [ - 0.14, - 0.1 ], [ 0, - 0.1 ] ), [ 0.006, - 0.075 ], [ 0.024, - 0.05 ], [ 0.055, - 0.036 ], ...sharp( [ 0.075, - 0.036 ] ), [ 0.092, - 0.028 ], [ 0.1, - 0.008 ], [ 0.094, 0.012 ], ...sharp( [ 0.08, 0.022 ], [ 0.08, 0.032 ], [ 0.012, 0.1 ], [ - 0.14, 0.1 ] ) ];
const COPING: Point[] = [ ...sharp( [ - 0.17, 0 ], [ 0.03, 0 ], [ 0.03, 0.012 ] ), [ 0.05, 0.018 ], ...sharp( [ 0.058, 0.036 ], [ 0.058, 0.05 ], [ - 0.05, 0.13 ], [ - 0.09, 0.13 ], [ - 0.17, 0.08 ] ) ];

export const EUROPE_STONES = {
	materials: MATERIALS, ashlar: ASHLAR, squared: SQUARED, cut: CUT as Omit<Carved, 'form'>, indoors: { ...CUT, skin: INDOORS } as Omit<Carved, 'form'>, streaked: STREAKED, bed: BED, joint: JOINT,
	rubble: { stone: RUBBLE, colours: FIELD, bed: RUBBLE_BED }, flint: { stone: FLINT, colours: FLINTS }, portal: { half: 0.4, foot: 0.2, orders: [ { out: 0, z: - 0.1, line: order( 0.14, 0.2, 0, 0.034 ) }, { out: 0.142, z: 0, line: order( 0.15, 0.2, 0, 0.036 ) } ], hood: HOOD( 0.075, 0.075 ) },
	pier: PIER, tracery: TRACERY, pinnacle: PINNACLE, vault: { rib: { ...CUT, skin: { ...INDOORS, beds: [ [ 0.52, 0.48, 0.4 ], [ 0.47, 0.435, 0.365 ], [ 0.56, 0.52, 0.44 ] ] }, edge: 0.002, form: { kind: 'turned', line: RIB_LINE, arc: 0.1446 } } as Carved, boss: BOSS, web: { ...ASHLAR, chips: { per: 2, deep: [ 0.0008, 0.006 ], long: [ 3, 8 ], corners: 0.05, corner: [ 0.003, 0.008 ] }, skin: { ...INDOORS, beds: [ [ 0.6, 0.575, 0.505 ], [ 0.54, 0.515, 0.45 ], [ 0.65, 0.625, 0.56 ], [ 0.56, 0.51, 0.42 ] ], differ: 0.16 }, marks: AXED( 0.7, 0.0006 ), fine: 0.002 } as Block },
	steps: [ step( - 0.07, 0.03 ), step( 0.05, 0.034 ), step( - 0.03, 0.04 ), step( 0.06, 0.026 ) ], flag: FLAG, dirt: DIRT, grave: { ...CUT, ...FLAG, chips: { per: 3, deep: [ 0.001, 0.012 ], long: [ 3, 8 ] }, edge: 0.004, warped: { length: 0.3, high: 0.0016 }, fine: 0.0018, form: { kind: 'box', size: [ GRAVE.wide, 0.07, GRAVE.long ] }, carved: [ { on: 'top', of: laid( CROSS, { at: [ 0, 0.08 ], size: 1.02 } ) } ] } as unknown as Carved,
	ground: GROUND, cobbles: RIVER.map( ( beds, i ) => BROAD.map( ( broad, j ) => COBBLE( beds, broad, ( i + j ) % 2 ? 1 : - 1 ) ) ), gargoyle: GARGOYLE, cornice: { ...CUT, form: { kind: 'run', long: 0.6, line: CORNICE } } as Carved, coping: { ...CUT, form: { kind: 'run', long: 0.6, line: COPING }, skin: { ...LIMESTONE, coats: [ greyed( 0.3 ), crust( 0.2 ), ...lichens( 0.4 ) ] } } as Carved,
};
type Numbers = typeof EUROPE_STONES;

/** What a mason cuts on a stone so that he is paid for it. */
const signed = ( lines: readonly ( readonly Point[] )[], at: Point, size: number, turn = 0 ): Stroke[] => laid( lines.map( ( line ): Stroke => ( { line, straight: true, wide: 0.042, high: 0.05, cut: true, swell: 'crest' } ) ), { at, size, turn } );
const MARKS_OF_MASONS = {
	glass: [ [ [ - 0.42, 0.55 ], [ 0.42, 0.55 ], [ - 0.42, - 0.55 ], [ 0.42, - 0.55 ], [ - 0.42, 0.55 ] ], [ [ 0, 0 ], [ 0.55, 0 ] ] ], arrow: [ [ [ 0, - 0.6 ], [ 0, 0.6 ] ], [ [ - 0.35, 0.2 ], [ 0, 0.6 ], [ 0.35, 0.2 ] ], [ [ - 0.3, - 0.6 ], [ 0.3, - 0.25 ] ] ],
} as const satisfies Record<string, readonly ( readonly Point[] )[]>;

/** A flint nobody split, or only knocked a corner off: a white nodule. */
function noduleOf( { stone: n }: Numbers[ 'flint' ], line: readonly Point[], rng: () => number ): Carved {

	const xs = line.map( ( p ) => p[ 0 ] ), ys = line.map( ( p ) => p[ 1 ] ), w = Math.max( ...xs ) - Math.min( ...xs ), h = Math.max( ...ys ) - Math.min( ...ys ), k = rng() < 0.5 ? 1 : - 1;
	return { ...n, warped: { length: 0.024, high: 0.0036 }, chips: { per: 5, deep: [ 0.0008, 0.006 ], long: [ 3, 7 ] }, form: { kind: 'joined', soft: 0.004, of: [ ball( [ 0, 0, 0 ], [ 1.0 * w, 1.02 * h, 0.05 ] ), ball( [ k * 0.24 * w, - 0.12 * h, 0.003 ], [ 0.56 * w, 0.8 * h, 0.05 ] ) ] } };

}

/** One split flint for an outline: its seed says how it was struck and what is left of its rind. */
export function flintOf( { stone: n, colours }: Numbers[ 'flint' ], line: readonly Point[], rng: () => number, thick = 0.05, rind = 1 ): Carved {

	const xs = line.map( ( p ) => p[ 0 ] ), ys = line.map( ( p ) => p[ 1 ] ), w = Math.max( ...xs ) - Math.min( ...xs ), h = Math.max( ...ys ) - Math.min( ...ys ), size = Math.max( w, h ), near = ( k: number ) => k * ( rng() - 0.5 );
	const scoops = list( 1 + Math.floor( ( 1.2 + 2.6 * rind ) * rng() ), (): Placed => { const r = size * ( 0.42 + 0.9 * rng() ), deep = 0.0014 + ( 0.0024 + 0.005 * rind ) * rng(); return ball( [ near( 0.9 * w ), near( 0.9 * h ), thick / 2 + r - deep ], [ 2 * r, 2 * r, 2 * r ], { less: true, soft: 0.0006 } ); } );
	// (a second blow took a side of it off: the face falls away toward its rim there)
	const facets = list( Math.floor( 0.5 + 2 * rng() * rind ), (): Placed => { const a = 6.283 * rng(), lean = 0.12 + 0.2 * rng(), x = Math.cos( a ), y = Math.sin( a ); return sliced( [ 0.24 * w * x, 0.24 * h * y, thick / 2 ], [ Math.sin( lean ) * x, Math.sin( lean ) * y, Math.cos( lean ) ], 0.6, 0.0006 ); } );
	// (the rind is thick on one side and all but gone on another)
	const left = ( 0.0003 + 0.0065 * rng() ** 2.2 ) * ( 0.35 + 0.65 * rind ), p = 6.283 * rng(), q = 6.283 * rng(), colour = Math.floor( rng() ** 1.3 * colours.length ), other = Math.min( colours.length - 1, colour + 1 + Math.floor( 2 * rng() ) );
	const within = line.map( ( [ x, y ] ): Point => { const a = Math.atan2( y, x ), k = 1 - left * Math.max( 0, 0.1 + 1.7 * Math.sin( a + p ) + 0.7 * Math.sin( 3 * a + q ) + 0.45 * Math.sin( 7 * a + p ) ) / Math.hypot( x, y ); return [ x * k, y * k ]; } );
	const c: Point = [ near( 0.6 * w ), near( 0.6 * h ) ], cloud: Stroke = { line: list( 14, ( k ): Point => { const a = k / 14 * 6.283, r = size * ( 0.16 + 0.05 * Math.sin( 2 * a + p ) + 0.035 * Math.sin( 5 * a + q ) ); return [ c[ 0 ] + r * Math.cos( a ), c[ 1 ] + 0.7 * r * Math.sin( a ) ]; } ), filled: true, high: 0, over: 0.03, paint: [ [ other, 1 ] ] };
	return { ...n, form: { kind: 'joined', of: [ { form: { kind: 'sawn', straight: true, line, thick } }, ...scoops, ...facets ] }, carved: [ { on: 'front', ground: colours.length, paints: [ ...colours.map( ( k ) => ( { colour: k, gold: true } ) ), { colour: [ 0.6, 0.57, 0.5 ] } ], of: [ { line: within, straight: true, filled: true, high: 0, over: 0.03, paint: [ [ colour, 1 ] ] }, ...rng() < 0.35 ? [ cloud ] : [] ] } ] };

}

/** A wall of squared stone round a pointed opening whose ring reaches `ring` outside its clear breadth, with the lime in its joints cut out like it. */
function pierced( s: Structure, numbers: Numbers, { half, ring, foot, wide, courses }: { half: number; ring: number; foot: number; wide: number; courses: readonly number[] } ): void {

	const { cut, joint } = numbers, high = courses.reduce( ( a, b ) => a + b, 0 );
	walled( s, standing(), 'wall', numbers, { wide, courses, cut: inArch( half, ring, foot ), less: opening( half, ring, foot ) } );
	s.place( carved( s, 'joints', { ...cut, surface: joint.surface, skin: joint.skin, face: joint.face, fine: 0.0028, chips: undefined, cracks: undefined, form: { kind: 'joined', of: [ box( [ wide - 0.004, high - 0.004, 0.06 ], [ 0, high / 2, 0 ] ), group( [ opening( half, ring - 0.02, foot ) ], [ 0, 0, 0 ], [ 0, 0, 0 ], { less: true } ) ] } }, 1 ), [ 0, 0, - 0.036 ], X, Y );

}

export const EUROPE_STONE_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	// brought to courses only here and there; what gaps the big ones leave are pinned with small ones
	rubblewall: ( build, { rubble }, seed ) => {

		const s = build.structure( { age: 0.55, damp: 0.08 }, seed ), p = standing(), wide = 1.4, tall = [ 0.12, 0.145, 0.085, 0.15, 0.1, 0.13, 0.08, 0.14, 0.095 ], high = tall.reduce( ( a, b ) => a + b, 0 );
		bedded( s, p, rubble.bed, wide, high, 0.014 );
		const waves = list( tall.length + 1, () => [ s.rng() * 9, s.rng() * 9 ] ), line = ( row: number, x: number ) => row === 0 || row === tall.length ? 0 : 0.013 * Math.sin( 4.1 * x + waves[ row ][ 0 ] ) + 0.008 * Math.sin( 11 * x + waves[ row ][ 1 ] );
		let count = 0;
		const lay = ( corners: Point[], r: number ): void => {

			// (its corners knocked off, each by itself)
			const [ cx, cy ] = middle( corners ), cut = corners.map( ( [ x, y ] ): Point => { const t = 1 - 0.2 * s.rng() ** 1.5, u = 1 - 0.26 * s.rng() ** 1.5; return [ cx + ( x - cx ) * t, cy + ( y - cy ) * u ]; } ), outline = rounded( cut, r ), at = middle( outline ), own = about( outline, at ), thick = 0.09, w = Math.max( ...own.map( ( q ) => q[ 0 ] ) ), h = Math.max( ...own.map( ( q ) => q[ 1 ] ) );
			const facets = list( Math.floor( 1 + 2.6 * s.rng() ), (): Placed => { const a = s.rng() * 6.283, lean = 0.15 + 0.35 * s.rng(); return sliced( [ 0.75 * w * Math.cos( a ), 0.75 * h * Math.sin( a ), thick / 2 - 0.003 - 0.006 * s.rng() ], [ Math.sin( lean ) * Math.cos( a ), Math.sin( lean ) * Math.sin( a ), Math.cos( lean ) ], 0.8, 0.003 ); } );
			const kind = [ 0, 0, 0, 1, 1, 2, 2, 2, 3, 4 ][ Math.floor( 10 * s.rng() ) ], n: Carved = { ...rubble.stone, skin: { ...rubble.stone.skin, beds: rubble.colours[ kind ] }, form: { kind: 'joined', of: [ { form: { kind: 'sawn', straight: true, thick, line: own } }, ...facets ] } };
			s.place( carved( s, `stone ${ count ++ }`, n, 1 ), spot( p, at[ 0 ], at[ 1 ], - thick / 2 + 0.002 + jog( s, 0.007 ) ), way( p, 1, 0, jog( s, 0.03 ) ), way( p, 0, 1, jog( s, 0.03 ) ), { older: jog( s, 0.2 ) } );

		};
		let y = 0;
		tall.forEach( ( h, row ) => {

			const lower = ( x: number ) => y + line( row, x ) + 0.0045, upper = ( x: number ) => y + h + line( row + 1, x ) - 0.0045;
			for ( let x = - wide / 2 + 0.004; x < wide / 2 - 0.05; ) {

				let w = h * ( 0.85 + 1.5 * s.rng() ** 1.3 ), lean0 = jog( s, 0.1 * h ), lean1 = jog( s, 0.1 * h );
				if ( x < - wide / 2 + 0.01 ) lean0 = 0;
				if ( x + w > wide / 2 - 0.09 ) { w = wide / 2 - 0.004 - x; lean1 = 0; }
				const a = x, b = x + w, quad = ( from: number, to: number ): Point[] => { const Y = ( q: number, t: number ) => lower( q ) + ( upper( q ) - lower( q ) ) * t, m = ( a + b ) / 2; return [ [ a - lean0 * ( 1 - 2 * from ), Y( a, from ) ], [ m, Y( m, from ) - 0.004 * s.rng() ], [ b - lean1 * ( 1 - 2 * from ), Y( b, from ) ], [ b - lean1 * ( 1 - 2 * to ), Y( b, to ) ], [ m, Y( m, to ) + 0.004 * s.rng() ], [ a - lean0 * ( 1 - 2 * to ), Y( a, to ) ] ]; };
				if ( h > 0.115 && s.rng() < 0.3 ) { const t = 0.4 + 0.25 * s.rng(); lay( quad( 0, t - 0.04 ), 0.016 ); lay( quad( t + 0.04, 1 ), 0.016 ); } else lay( quad( 0, 1 ), 0.26 * h );
				x = b + 0.009 + 0.009 * s.rng();
				// (a gap stuffed with pins, one on another)
				if ( s.rng() < 0.3 && x < wide / 2 - 0.2 ) {

					const g = 0.035 + 0.03 * s.rng();
					for ( let q = lower( x ) + 0.004; q < upper( x ) - 0.02; ) { const t = Math.min( 0.03 + 0.04 * s.rng(), upper( x ) - q ); lay( [ [ x + lean1, q ], [ x + g + lean1 * 0.5, q + 0.004 * s.rng() ], [ x + g, q + t ], [ x + 0.004, q + t - 0.003 ] ], 0.012 ); q += t + 0.011; }
					x += g + 0.014;

				}

			}
			y += h;

		} );

	},
	ashlar: ( build, numbers, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.06 }, seed ), p = standing(), wide = 1.5, courses = [ 0.25, 0.29, 0.24, 0.27 ];
		bedded( s, p, numbers.joint, wide, courses.reduce( ( a, b ) => a + b, 0 ) - 0.003, 0.0055 );
		walled( s, p, 'ashlar', numbers, { wide, courses, marked: { '1 1': signed( MARKS_OF_MASONS.glass, [ - 0.05, 0.01 ], 0.085, 0.1 ), '2 2': signed( MARKS_OF_MASONS.arrow, [ 0.04, 0.0 ], 0.08, - 0.15 ) } } );

	},
	// flints above, a band of stone, and under it panels of flint squared to the stone that frames them
	flintwall: ( build, { flint, bed, cut, ashlar, joint }, seed ) => {

		const limed: Block = { ...bed, skin: { ...bed.skin, beds: [ [ 0.4, 0.365, 0.3 ], [ 0.35, 0.32, 0.262 ], [ 0.45, 0.41, 0.34 ] ] } };
		const s = build.structure( { age: 0.4, damp: 0.06 }, seed ), wide = 1.4, foot = 0.075, tall = 0.44, band = 0.1, field = 0.42, base = foot + tall, start = base + band, panels = 4, each = wide / panels, half = 0.128;
		bedded( s, standing( [ 0, start, 0 ] ), limed, wide, field, 0.0055 );
		bedded( s, standing(), { ...joint, skin: limed.skin }, wide, start, 0.0085 );
		// ( the frames: each a stone with a cusped light cut through it )
		const light: Point[] = [ [ - half, - 0.19 ], [ - half, 0.05 ], ...arc( - 0.062, 0.062, 0.066, 3.0, 1.25, 7 ), ...arc( 0, 0.115, 0.07, 2.75, 1.75, 5 ), [ 0, 0.2 ] ], hole = [ ...light, ...[ ...light ].reverse().map( ( [ x, y ] ): Point => [ - x, y ] ) ], y0 = foot + tall / 2;
		for ( let i = 0; i < panels; i ++ ) {

			const x = ( i + 0.5 ) * each - wide / 2;
			s.place( carved( s, 'frame', { ...cut, edge: 0.0018, chips: { ...cut.chips!, deep: [ 0.0006, 0.004 ] }, cracks: undefined, form: { kind: 'sawn', straight: true, thick: 0.07, line: [ [ - each / 2 + 0.0015, - tall / 2 + 0.002 ], [ each / 2 - 0.0015, - tall / 2 + 0.002 ], [ each / 2 - 0.0015, tall / 2 - 0.002 ], [ - each / 2 + 0.0015, tall / 2 - 0.002 ] ], holes: [ hole ] } }, 4 ), [ x, y0, - 0.035 + jog( s, 0.0008 ) ], X, Y, { older: jog( s, 0.12 ) } );
			// (squared flints in rows, no two rows of one height; those at the head run under the stone)
			for ( let y = y0 - 0.19, row = 0; y < y0 + 0.2; row ++ ) {

				const h = 0.052 + 0.026 * s.rng();
				for ( let a = - half - ( row % 2 ? 0.03 : 0.004 ); a < half + 0.004; ) {

					let w = h * ( 0.8 + 0.7 * s.rng() );
					if ( half - a - w < 0.03 ) w = half + 0.004 - a;
					const q = ( k: number ) => k * s.rng(), line = rounded( [ [ - w / 2 + q( 0.003 ), - h / 2 + q( 0.003 ) ], [ w / 2 - q( 0.003 ), - h / 2 + q( 0.003 ) ], [ w / 2 - q( 0.003 ), h / 2 - q( 0.003 ) ], [ - w / 2 + q( 0.003 ), h / 2 - q( 0.003 ) ] ], 0.004 ), c = a + w / 2, inner = Math.abs( c ) - w / 2 < half;
					if ( inner && y + h / 2 < y0 + 0.21 ) s.place( carved( s, `squared flint ${ i } ${ row } ${ a.toFixed( 3 ) }`, flintOf( flint, line, s.rng, 0.04, 0.3 ), 1 ), [ x + c, y + h / 2, - 0.0225 + jog( s, 0.0012 ) ], [ 1, jog( s, 0.01 ), jog( s, 0.02 ) ], [ 0, 1, jog( s, 0.02 ) ] );
					a += w + 0.0025;

				}
				y += h + 0.0025;

			}

		}
		// the stone below and the band between
		const p = standing();
		for ( const [ y, h, out ] of [ [ 0, foot, 0.012 ], [ base, band, 0.004 ] ] ) for ( let x = - wide / 2 - ( y ? 0 : 0.2 ); x < wide / 2; ) {

			const l = Math.min( 0.4 + 0.25 * s.rng(), wide / 2 - x ), from = Math.max( x, - wide / 2 ), long = x + l - from;
			if ( long > 0.05 ) s.place( block( s, 'band', { ...ashlar, size: [ Math.round( 1e4 * ( long - 0.004 ) ) / 1e4, h - 0.004, 0.08 ] }, 1000 ), spot( p, from + long / 2, y + h / 2, - 0.04 + out ), X, Y, { older: jog( s, 0.15 ) } );
			x += l;

		}
		// (split, not squared: each with its own outline, the mortar round it)
		// (they lie on their long sides, so the cells are laid out in a field drawn up and pressed down again)
		const flat = 1.5, at = strewn( s.rng, wide, field * flat, 0.054, 0 );
		at.forEach( ( _, i ) => {

			let line = cellOf( at, i, 0.2, 0.0045 + 0.0045 * s.rng() ).map( ( [ x, y ] ): Point => [ x, y ] );
			for ( const [ n, far ] of [ [ [ 1, 0 ], wide / 2 - 0.003 ], [ [ - 1, 0 ], wide / 2 - 0.003 ], [ [ 0, - 1 ], - 0.006 ], [ [ 0, 1 ], field * flat - 0.004 ] ] as Array<[ Point, number ]> ) if ( line.length > 2 ) line = clipped( line, n, far );
			if ( line.length < 3 ) return;
			const outline = rounded( line.map( ( [ x, y ] ): Point => { const k = 0.24 * s.rng() ** 1.6; return [ x + ( at[ i ][ 0 ] - x ) * k, ( y + ( at[ i ][ 1 ] - y ) * k ) / flat ]; } ), 0.003 + 0.01 * s.rng() ), c = middle( outline ), own = about( outline, c );
			if ( Math.max( ...own.map( ( o ) => o[ 0 ] ) ) < 0.01 || Math.max( ...own.map( ( o ) => o[ 1 ] ) ) < 0.008 ) return;
			s.place( carved( s, `flint ${ i }`, s.rng() < 0.27 ? noduleOf( flint, own, s.rng ) : flintOf( flint, own, s.rng ), 1 ), [ c[ 0 ], start + c[ 1 ], - 0.0225 + jog( s, 0.003 ) ], [ 1, 0, jog( s, 0.06 ) ], [ 0, 1, jog( s, 0.06 ) ], { older: jog( s, 0.1 ) } );

		} );

	},
	archstones: ( build, numbers, seed ) => {

		const { portal: { half, foot, orders, hood }, cut } = numbers, s = build.structure( { age: 0.55, damp: 0.08 }, seed ), wide = 1.62, courses = [ 0.2, 0.24, 0.26, 0.23, 0.25, 0.17 ];
		orders.forEach( ( { out, z, line }, k ) => {

			arched( s, `order ${ k }`, cut, line, { half, out, foot, count: 5 + k, z } );
			jambs( s, `order ${ k }`, cut, line, { half, out, foot, z } );

		} );
		const clear = 0.142 + 0.15;
		arched( s, 'hood', cut, hood, { half, out: clear + 0.001, foot, count: 4 } );
		pierced( s, numbers, { half, ring: clear + 0.004, foot, wide, courses } );

	},
	capital: ( build, { pier }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.04 }, seed ), turn = 0.16, x: Vec = [ Math.cos( turn ), 0, Math.sin( turn ) ];
		let y = 0;
		for ( const [ name, part, high ] of [ [ 'foot', pier.foot, 0.24 ], [ 'drum', pier.drums[ 0 ], 0.29 ], [ 'upper drum', pier.drums[ 1 ], 0.21 ], [ 'head', pier.head, pier.high ] ] as Array<[ string, Carved, number ]> ) { s.place( carved( s, name, part, 1 ), [ jog( s, 0.0006 ), y, jog( s, 0.0006 ) ], x, Y, { older: jog( s, 0.08 ) } ); y += high + 0.003; }

	},
	tracery: ( build, numbers, seed ) => {

		const { tracery: { half, sill, stone: head }, cut } = numbers, s = build.structure( { age: 0.55, damp: 0.08 }, seed ), foot = - sill + 0.09, frame: Point[] = [ ...sharp( [ - 0.24, 0.13 ], [ - 0.24, 0 ], [ - 0.075, 0 ] ), [ - 0.07, 0.02 ], [ - 0.052, 0.045 ], [ - 0.028, 0.062 ], ...sharp( [ - 0.008, 0.068 ], [ 0, 0.075 ], [ 0, 0.13 ] ) ];
		s.place( carved( s, 'tracery', head, 1 ), [ 0, foot, - 0.13 ], X, Y );
		// (it stands in an arch of its own stones; the great curve is struck like the tracery's outer line)
		const inner = half - 0.012;
		arched( s, 'frame', cut, frame, { half: inner, out: 0, foot, count: 6 } );
		jambs( s, 'frame', cut, frame, { half: inner, out: 0, foot } );
		s.place( carved( s, 'sill', { ...cut, form: { kind: 'run', long: 1.384, line: [ ...sharp( [ - 0.26, 0 ], [ 0.05, 0 ], [ 0.05, 0.03 ], [ - 0.1, 0.09 ], [ - 0.26, 0.09 ] ) ] } }, 1 ), [ 0, 0, 0 ], X, Y );
		pierced( s, numbers, { half: inner, ring: 0.134, foot, wide: 1.74, courses: [ 0.24, 0.27, 0.25, 0.28, 0.24, 0.26, 0.22 ] } );

	},
	pinnacle: ( build, { pinnacle, cut }, seed ) => {

		const s = build.structure( { age: 0.65, damp: 0.12 }, seed );
		s.place( carved( s, 'weathered course', { ...cut, form: { kind: 'box', size: [ 0.4, 0.1, 0.4 ] } }, 1 ), [ 0, 0.05, 0 ], X, Y );
		s.place( carved( s, 'pinnacle', pinnacle, 1 ), [ 0, 0.1, 0 ], [ Math.cos( 0.42 ), 0, Math.sin( 0.42 ) ], Y );

	},
	// from below: the ribs run up to the crossing, the web lies on their backs
	vaultboss: ( build, { vault: { rib, boss, web }, joint }, seed ) => {

		const s = build.structure( { age: 0.2, damp: 0.02 }, seed ), H = 1, each = 0.146;
		s.place( carved( s, 'boss', boss, 1 ), [ 0, H, 0 ], X, Y );
		// (what fills the joints of the ribs: a slice of the same section, a hand's breadth thick, a little smaller)
		const lime: Carved = { ...rib, surface: joint.surface, skin: joint.skin, face: joint.face, chips: undefined, cracks: undefined, edge: 0.001, fine: 0.0022, form: { kind: 'turned', arc: 0.03, line: ( rib.form as Extract<Form, { kind: 'turned' }> ).line.map( ( [ x, y ] ): Point => [ 0.92 * x, RIB + 0.105 + 0.94 * ( y - RIB - 0.105 ) ] ) } };
		for ( let q = 0; q < 4; q ++ ) {

			const a = Math.PI / 4 + q * Math.PI / 2, d: Vec = [ Math.cos( a ), 0, Math.sin( a ) ], across: Vec = [ - d[ 2 ], 0, d[ 0 ] ];
			for ( let k = 0; k < 3; k ++ ) { const t = 0.108 + ( k + 0.5 ) * each, b = 0.108 + k * each; s.place( carved( s, 'rib joint', lime, 2 ), [ 0, H - RIB, 0 ], across, [ Math.sin( b ) * d[ 0 ], Math.cos( b ), Math.sin( b ) * d[ 2 ] ] ); s.place( carved( s, 'rib', rib, 5 ), [ 0, H - RIB, 0 ], across, [ Math.sin( t ) * d[ 0 ], Math.cos( t ), Math.sin( t ) * d[ 2 ] ], { older: jog( s, 0.1 ) } ); }

		}
		for ( let q = 0; q < 4; q ++ ) {

			// a cell is a barrel along `u`, its height at `v` that of the ribs' backs under it
			const u: Vec = [ Math.cos( q * Math.PI / 2 ), 0, Math.sin( q * Math.PI / 2 ) ], v: Vec = [ - u[ 2 ], 0, u[ 0 ] ], R = RIB + DEEP, broad = 0.118, thick = 0.08;
			for ( const e of [ - 1, 1 ] ) for ( let k = 0; k < 7; k ++ ) {

				const b = ( k + 0.5 ) * broad, y = H - RIB + Math.sqrt( R * R - 2 * b * b ) - 0.003, tilt = Math.atan( 2 * b / Math.sqrt( R * R - 2 * b * b ) ), side: Vec = [ e * Math.cos( tilt ) * v[ 0 ], - Math.sin( tilt ), e * Math.cos( tilt ) * v[ 2 ] ], up: Vec = [ e * Math.sin( tilt ) * v[ 0 ], Math.cos( tilt ), e * Math.sin( tilt ) * v[ 2 ] ], wide = broad / Math.cos( tilt ), end = 0.95;
				const at = ( a: number, lift: number ): Vec => [ a * u[ 0 ] + e * b * v[ 0 ] + lift * up[ 0 ], y + lift * up[ 1 ], a * u[ 2 ] + e * b * v[ 2 ] + lift * up[ 2 ] ];
				void side;
				s.place( block( s, 'web joint', { ...joint, size: [ Math.round( 1e3 * ( end - b ) ) / 1e3, 0.05, Math.round( 1e4 * ( wide + 0.004 ) ) / 1e4 ], face: joint.face }, 2 ), at( ( b + end ) / 2, 0.025 + 0.004 ), u, up );
				for ( let a = b - 0.05 - 0.12 * s.rng(); a < end; ) { const l = 0.2 + 0.03 * Math.round( 5 * s.rng() ), from = Math.max( a, b - 0.05 ); if ( a + l - from > 0.05 ) s.place( block( s, 'web', { ...web, marks: web.marks.map( ( m ) => ( { ...m, on: [ 'under' as const ] } ) ), size: [ Math.round( 1e3 * ( a + l - from ) ) / 1e3 - 0.007, thick, Math.round( 1e4 * ( wide - 0.007 ) ) / 1e4 ] }, 3 ), at( ( a + l + from ) / 2, thick / 2 + jog( s, 0.001 ) ), u, up, { older: jog( s, 0.15 ) } ); a += l; }

			}

		}

	},
	wornsteps: ( build, numbers, seed ) => {

		const { steps, joint } = numbers, s = build.structure( { age: 0.45, damp: 0.08 }, seed ), z0 = 0.62;
		steps.forEach( ( part, k ) => s.place( carved( s, `step ${ k }`, part, 1 ), [ jog( s, 0.004 ), ( k + 0.5 ) * RISE, z0 - k * TREAD - ( TREAD + 0.06 ) / 2 ], X, [ 0, 1, jog( s, 0.004 ) ], { older: jog( s, 0.1 ) } ) );
		// a wall of squared stone on the right
		for ( const e of [ 1 ] ) {

			const p: Plane = { at: [ e * ( FLIGHT / 2 + 0.003 ), 0, 0.05 ], along: [ 0, 0, e ], up: Y, out: [ - e, 0, 0 ] }, courses = [ 0.24, 0.27, 0.25, 0.22 ];
			const wide = 1.24;
			bedded( s, p, joint, wide - 0.012, courses.reduce( ( a, b ) => a + b, 0 ) - 0.008, 0.006 );
			walled( s, p, 'side', numbers, { wide, courses, deep: 0.2 } );

		}

	},
	flagfloor: ( build, { flag, dirt, grave }, seed ) => {

		const s = build.structure( { age: 0.3, damp: 0.04 }, seed ), p = lying( [ 0, 0, 0.95 ] ), wide = 2.6, deep = 2.3, x0 = - 0.1, [ , thick ] = flag.size, slab = { left: x0 - GRAVE.wide / 2 - 0.006, right: x0 + GRAVE.wide / 2 + 0.006, near: 0.36, far: 0.36 + GRAVE.long + 0.012 };
		bedded( s, p, dirt, wide - 0.02, deep - 0.02, 0.0105 );
		s.place( carved( s, 'grave', grave, 1 ), spot( p, x0, ( slab.near + slab.far ) / 2, - thick / 2 + 0.001 ), [ 1, 0, 0.004 ], [ 0.002, 1, - 0.002 ] );
		const row = ( from: number, to: number, b: number, h: number ): void => {

			for ( let a = from; a < to - 0.02; ) {

				let l = 0.36 + 0.36 * s.rng();
				if ( to - a - l < 0.24 ) l = to - a;
				s.place( block( s, 'flag', { ...flag, size: [ Math.round( 1e3 * ( l - 0.008 ) ) / 1e3, thick, Math.round( 1e3 * ( h - 0.008 ) ) / 1e3 ] }, 1000 ), spot( p, a + l / 2, b + h / 2, - thick / 2 + jog( s, 0.0035 ) ), way( p, 1, jog( s, 0.003 ), jog( s, 0.005 ) ), way( p, 0, jog( s, 0.004 ), 1 ), { older: jog( s, 0.2 ) } );
				a += l;

			}

		};
		row( - wide / 2, wide / 2, 0, slab.near );
		for ( const [ from, to, rows ] of [ [ - wide / 2, slab.left, [ 0.36, 0.31, 0.42, 0.342 ] ], [ slab.right, wide / 2, [ 0.41, 0.35, 0.3, 0.372 ] ] ] as Array<[ number, number, number[] ]> ) { let b = slab.near; for ( const h of rows ) { row( from, to, b, h ); b += h; } }
		row( - wide / 2, wide / 2, slab.far, deep - slab.far );

	},
	// it falls from both sides to a gutter of flat stones
	cobbles: ( build, { cobbles, ground, flag }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.25 }, seed ), wide = 2, deep = 1.9, z0 = 0.95, gutter = 0.17, middleOf = 0.16, fall = 0.075, height = ( x: number ) => Math.max( 0, Math.abs( x - middleOf ) - gutter ) * fall;
		for ( const e of [ - 1, 1 ] ) {

			const from = middleOf + e * gutter * 0.9, to = e * wide / 2, l = Math.abs( to - from ), up: Vec = [ - e * fall, 1, 0 ];
			s.place( block( s, 'ground', { ...ground, size: [ Math.round( 1e3 * l ) / 1e3 + 0.02, 0.07, deep ] }, 1 ), [ ( from + to ) / 2, height( ( from + to ) / 2 ) - 0.017 - 0.035, 0 ], [ 1, e * fall, 0 ], up );
			for ( let z = - deep / 2 - 0.1 * s.rng(); z < deep / 2; ) { const t = 0.2 + 0.03 * Math.round( 5 * s.rng() ), m = z + t / 2; s.place( block( s, 'gutter stone', { ...flag, edge: [ 0.005, 0.016 ], sides: undefined, size: [ t - 0.012, 0.07, gutter - 0.01 ], skin: { ...cobbles[ 0 ][ 0 ].skin, differ: 0.25 }, ragged: { size: 0.06, high: 0.0024 }, chips: { ...flag.chips, per: 9 } }, 12 ), [ middleOf + e * gutter / 2, - 0.043 + jog( s, 0.003 ), m ], [ jog( s, 0.03 ), jog( s, 0.015 ), 1 ], [ - e * 0.1, 1, jog( s, 0.012 ) ], { older: jog( s, 0.2 ) } ); z += t; }

		}
		s.place( block( s, 'gutter bed', { ...ground, size: [ 2 * gutter + 0.02, 0.05, deep ] }, 1 ), [ middleOf, - 0.057, 0 ], X, Y );
		// (each stone set on end where its neighbours leave it room, its broad side along that room)
		const at = strewn( s.rng, wide, deep, 0.076, 0 );
		at.forEach( ( q, i ) => {

			const x = q[ 0 ];
			let line = cellOf( at, i, 0.24, 0.004 );
			for ( const [ n, far ] of [ [ [ 1, 0 ], x < middleOf ? middleOf - gutter - 0.002 : wide / 2 ], [ [ - 1, 0 ], x < middleOf ? wide / 2 : - middleOf - gutter - 0.002 ], [ [ 0, 1 ], deep ], [ [ 0, - 1 ], 0 ] ] as Array<[ Point, number ]> ) if ( line.length > 2 ) line = clipped( line, n, far );
			if ( line.length < 3 ) return;
			// (how the room is spread about its middle says how long and how broad it is, and which way it lies)
			const c = middle( line ), rim = rounded( line, 0.02 ), [ xx, yy, xy ] = rim.reduce( ( t, [ a, b ] ) => [ t[ 0 ] + ( a - c[ 0 ] ) ** 2, t[ 1 ] + ( b - c[ 1 ] ) ** 2, t[ 2 ] + ( a - c[ 0 ] ) * ( b - c[ 1 ] ) ], [ 0, 0, 0 ] ).map( ( t ) => t / rim.length ), turn = 0.5 * Math.atan2( 2 * xy, xx - yy ), root = Math.hypot( ( xx - yy ) / 2, xy ), long = 2 * Math.sqrt( 2 * ( ( xx + yy ) / 2 + root ) ), broad = 2 * Math.sqrt( 2 * Math.max( 1e-9, ( xx + yy ) / 2 - root ) );
			if ( broad < 0.03 ) return;
			const shape = broad / long > 0.84 ? 0 : broad / long > 0.67 ? 1 : 2, tone = [ 0, 0, 0, 1, 1, 2, 2, 3 ][ Math.floor( 8 * s.rng() ) ], size = 1.16 * Math.sqrt( long * broad / ( BROAD[ shape ][ 0 ] * BROAD[ shape ][ 1 ] ) );
			s.place( carved( s, `cobble ${ tone } ${ shape }`, cobbles[ tone ][ shape ], 5 ), [ c[ 0 ], height( c[ 0 ] ) + 0.008 - 0.06 * size + jog( s, 0.005 ), z0 - c[ 1 ] ], [ Math.cos( turn ), jog( s, 0.1 ), - Math.sin( turn ) ], [ jog( s, 0.1 ), 1, jog( s, 0.1 ) ], { size, older: jog( s, 0.25 ) } );

		} );

	},
	arrowslit: ( build, numbers, seed ) => {

		const { cut, joint } = numbers, s = build.structure( { age: 0.55, damp: 0.08 }, seed ), wide = 1.24, half = 0.027, low = 0.28, high = 1.13, r = 0.088, deep = 0.3;
		// ( the slit, its round foot, both opening outward a little and inward much )
		const splay = ( a: number, b: number, z0: number, z1: number ): Placed => ( { form: { kind: 'sawn', straight: true, thick: high - low, line: [ [ - a, z0 ], [ a, z0 ], [ b, z1 ], [ - b, z1 ] ] }, at: [ 0, ( low + high ) / 2, 0 ], turn: [ Math.PI / 2, 0, 0 ] } );
		const slit = group( [ splay( half, half, - 0.1, 0.05 ), splay( 0.3, half, - 0.32, - 0.09 ), splay( half - 0.001, half + 0.02, - 0.018, 0.002 ), { form: { kind: 'turned', straight: true, line: sharp( [ - 0.34, 0 ], [ - 0.34, 0.32 ], [ - 0.1, r ], [ - 0.03, r ], [ 0.002, r + 0.036 ], [ 0.05, r + 0.036 ], [ 0.05, 0 ] ) }, at: [ 0, low, 0 ], turn: [ 0, - Math.PI / 2, 0 ] } ] );
		const inside = ( x: number, y: number ) => Math.hypot( x, y - low ) < r + 0.05 || Math.abs( x ) < half + 0.03 && y > low && y < high + 0.01, courses = [ 0.15, 0.26, 0.24, 0.27, 0.23, 0.2 ], tall = courses.reduce( ( a, b ) => a + b, 0 );
		const p = standing(), rows = [ [ - 0.21, 0.27 ], [ - 0.4, 0, 0.3 ], [ - 0.24, 0, 0.4 ], [ - 0.38, 0, 0.25 ], [ - 0.25, 0, 0.37 ], [ - 0.33, 0.29 ] ];
		walled( s, p, 'slit wall', numbers, { wide, courses, deep, cut: inside, less: slit, at: ( row ) => rows[ row ] } );
		s.place( carved( s, 'joints', { ...cut, surface: joint.surface, skin: joint.skin, face: joint.face, fine: 0.0028, chips: undefined, cracks: undefined, form: { kind: 'joined', of: [ box( [ wide - 0.004, tall - 0.004, deep - 0.012 ], [ 0, tall / 2, - deep / 2 ] ), { ...slit, less: true }, box( [ 2 * half + 0.03, high - low, 0.8 ], [ 0, ( high + low ) / 2, 0 ], true ), { form: { kind: 'turned', straight: true, line: sharp( [ - 0.4, 0 ], [ - 0.4, r + 0.012 ], [ 0.1, r + 0.012 ], [ 0.1, 0 ] ) }, at: [ 0, low, 0 ], turn: [ 0, - Math.PI / 2, 0 ], less: true } ] } }, 1 ), [ 0, 0, 0 ], X, Y );

	},
	gargoyle: ( build, numbers, seed ) => {

		const { gargoyle, cornice, coping, streaked, joint } = numbers, s = build.structure( { age: 0.75, damp: 0.18 }, seed ), wide = 1.4, below = [ 0.24, 0.26 ], foot = 0.5, up = foot + 0.2, above = 0.25;
		// (under the spout the wall is black for the breadth of the beast and a little more)
		walled( s, standing(), 'below', numbers, { wide, courses: below, skin: ( x ) => Math.abs( x ) < 0.34 ? streaked : undefined } );
		bedded( s, standing(), joint, wide, foot - 0.003, 0.0055 );
		for ( const e of [ - 1, 1 ] ) {

			// ( the string course stops on either side of the stone the beast is cut from )
			const l = wide / 2 - 0.152, x = e * ( 0.152 + l / 2 );
			for ( const [ name, part, y, z, long, mid ] of [ [ 'cornice', cornice, foot + 0.1, 0, l, x ], [ 'coping', coping, up + above, 0, wide / 2 - 0.002, e * wide / 4 ] ] as Array<[ string, Carved, number, number, number, number ]> ) s.place( carved( s, `${ name } ${ e }`, { ...part, form: { ...part.form, long: long - 0.003 } as Form }, 1 ), [ mid, y, z ], X, Y, { older: jog( s, 0.1 ) } );

		}
		s.place( carved( s, 'gargoyle', gargoyle, 1 ), [ 0, foot + 0.112, 0.005 ], X, [ 0, 1, 0.09 ] );
		walled( s, standing( [ 0, up, - 0.012 ] ), 'parapet', numbers, { wide, courses: [ above ] } );
		bedded( s, standing( [ 0, up, - 0.012 ] ), joint, wide, above, 0.0055 );

	},
};
