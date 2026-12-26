// The glass of a modern city: a piece of a curtain wall, a sliding window of aluminium with its fly screen, and
// wired and patterned glass in a steel door.
//
// Float glass is flat, and still no two panes mirror the same picture: each was set at its own slight angle, and
// the air shut in between two panes draws them hollow or blows them out by a millimetre or two. `growLight` grows
// a pane from three functions: how it is bowed as a whole, what is rolled into its face, and where dust lies on it.
//
// The bars that hold it are drawn through a die, one section all along: `growBar` takes that section and lays it
// from one place to another, its ends cut square or to a mitre; `growFrame` makes four of them a frame. What use
// has left on a part depends on where it stands, so it is laid on once the part is grown ( `touched` ).
//
// The plastics and what hangs on the walls ( Plastics.ts, Units.ts ) take these makers from here.
import type { Carved, Colour, Form, PartMaterial, Place, Point, Run, Structure, ThinSheet, Touch, Vec } from '../../../render/building.ts';
import { arc, growCarved, growSheet, runsAt, touched } from '../../../render/building.ts';
import { noise3, smoothstep } from '../../../render/data.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y } from '../Laying.ts';
import { METAL, type Mineral, TONES, box, bright, enamelled, outward, plainSkin, sharp } from '../Making.ts';

export type Mesh = Parameters<typeof growSheet>[ 0 ];
export type Look = Pick<Carved, 'surface' | 'skin' | 'layers'>;

const lime = COMMON.materials.lime as Mineral, NONE = { ...lime.weathering.lichen, share: 0 };
/** What is moulded or cast in one go: hardly a grain, a soft shine. */
const PLASTIC: Mineral = { ...lime, shine: 0.45, grain: { ...lime.grain, rough: { length: 0.003, high: 0.000012, fall: 0.8 }, grains: [ { size: 0.0006, high: 0.000008, differ: 0.05, share: 0.4 } ], pits: [], cracks: undefined, shade: 0.06, stain: 0.02 }, weathering: { grime: { colour: [ 0.16, 0.14, 0.11 ], open: 0.1, low: 0.45 }, lichen: NONE, soaked: [ 0.8, 0.78, 0.75 ], slick: 0.1, moss: 0 } };
const float = ( stained: Colour | undefined, bends: number, open: number, rim: number, colour: Colour = [ 0.42, 0.39, 0.34 ] ): PartMaterial => ( { kind: 'glass', clear: [ 0.34, 0.68, 0.56 ], bends, stained, weathering: { dust: { colour, open, rim } } } );
export const SHARED: Record<string, PartMaterial> = {
	steel: METAL.steel, enamel: METAL.enamel, plastic: PLASTIC,
	// a wall's render under a masonry paint that a roller has laid on
	render: { ...lime, shine: 0.18, grain: { ...lime.grain, rough: { length: 0.005, high: 0.00022, fall: 0.75 }, grains: [ { size: 0.0012, high: 0.00016, differ: 0.06, share: 0.6 }, { size: 0.0032, high: 0.00022, differ: 0.05, share: 0.3 } ], cracks: undefined, shade: 0.16, stain: 0.04 }, weathering: { grime: { colour: [ 0.17, 0.155, 0.125 ], open: 0.14, low: 0.5 }, lichen: NONE, soaked: [ 0.6, 0.58, 0.55 ], slick: 0.2, moss: 0.3 } },
};
const MATERIALS: Record<string, PartMaterial> = {
	...SHARED,
	// a coat of metal thinner than a wave of light mirrors eight times what bare glass does, and greys what comes through
	coated: float( [ 0.5, 0.6, 0.57 ], 3.8, 0.06, 0.55 ), clear: float( [ 0.86, 0.92, 0.89 ], 1.52, 0.05, 0.55 ), bare: float( undefined, 1.52, 0.1, 0.6 ),
	wired: float( [ 0.74, 0.84, 0.78 ], 1.52, 0.1, 0.65 ), pressed: float( [ 0.84, 0.91, 0.87 ], 1.52, 0.1, 0.6 ),
	cloth: { ...lime, shine: 0.15, grain: { ...lime.grain, rough: { length: 0.004, high: 0.00004, fall: 0.8 }, grains: [ { size: 0.0007, high: 0.00004, differ: 0.12, share: 0.6 } ], pits: [], cracks: undefined, shade: 0.12, stain: 0.04 }, through: { colour: [ 0.92, 0.88, 0.78 ], share: 0.35 }, weathering: { grime: { colour: [ 0.3, 0.26, 0.2 ], open: 0.1, low: 0.3 }, lichen: NONE, soaked: [ 0.7, 0.68, 0.64 ], slick: 0.1, moss: 0 } },
};

// ---- what use leaves on a part once it is grown

export const clamped = ( v: number ) => Math.max( 0, Math.min( 1, v ) );
/** 1 in its middle, a third one unit off it. */
export const bell = ( ...off: number[] ) => Math.exp( - off.reduce( ( t, d ) => t + d * d, 0 ) );
export const tinted = ( p: Place, c: Colour, k: number, rough = p.rough ): void => {

	p.r += ( c[ 0 ] - p.r ) * k;
	p.g += ( c[ 1 ] - p.g ) * k;
	p.b += ( c[ 2 ] - p.b ) * k;
	p.rough += ( rough - p.rough ) * k;

};
export const shaded = ( p: Place, k: number ): void => {

	p.r *= k;
	p.g *= k;
	p.b *= k;

};
/** Waves of three sizes, about - 1 to 1. */
export const uneven = ( x: number, y: number, z: number ): number => noise3( x, y, z ) + 0.5 * noise3( 2.1 * x + 7.3, 2.1 * y, 2.1 * z + 3.1 ) + 0.27 * noise3( 4.3 * x, 4.3 * y + 9.7, 4.3 * z );
/** Dust: it lies on what looks up, thin and patchy, and hides a metal's shine. `up`: how far a place looks up, for a part that will stand otherwise than it was grown. */
export const DUST: Colour = [ 0.3, 0.27, 0.22 ];
export const dusted = ( p: Place, much: number, own: number, colour = DUST, up = p.ny ): void => {

	const k = much * smoothstep( 0.25, 0.95, up ) * clamped( 0.75 + 0.5 * uneven( p.x / 0.05 + own, p.y / 0.05, p.z / 0.03 ) + 0.2 * noise3( p.x / 0.004, p.y / 0.004, p.z / 0.004 + own ) );
	if ( k <= 0 ) return;
	tinted( p, colour, k, 0.92 );
	p.gone = Math.max( p.gone, k );

};
/** Rust: `much` 0 none, 0.4 a stain on what is still whole, 1 all through; orange where it is young, brown where it is old. */
export const rusted = ( p: Place, much: number, own: number ): void => {

	if ( much < 0.03 ) return;
	const { x, y, z } = p, e = much + 0.22 * uneven( x / 0.022 + own, y / 0.03, z / 0.022 ) + 0.12 * uneven( x / 0.005, y / 0.005 + own, z / 0.005 ), stain = 0.5 * smoothstep( 0.18, 0.5, e ), full = smoothstep( 0.46, 0.66, e ), t = clamped( 0.45 + 0.4 * uneven( x / 0.03 - own, y / 0.045, z / 0.03 ) + 0.3 * uneven( x / 0.004, y / 0.004, z / 0.004 + own ) - 0.35 * ( much - 0.7 ) );
	tinted( p, [ 0.27, 0.14, 0.062 ], stain * ( 1 - full ), 0.8 );
	tinted( p, [ 0.085 + 0.215 * t, 0.037 + 0.091 * t, 0.02 + 0.026 * t ], full, 0.94 );
	p.gone = Math.max( p.gone, full, 0.6 * stain );
	p.lift += 0.0001 * full * ( 0.6 + uneven( x / 0.004, y / 0.004 + own, z / 0.004 ) );

};

/** Threads of dirt that rain has drawn down an upright face, 0 to 1. */
export const threads = ( x: number, y: number, own: number, broad = 0.012 ): number => smoothstep( 0.05, 0.75, 0.75 * noise3( x / broad + own, y / 0.5, 2.2 ) + 0.45 * noise3( x / broad * 3.1, y / 0.3 + own, 5.1 ) + 0.4 * noise3( x / 0.16, y / 0.4, own ) );

// ---- the makers

export const ORIGIN: Vec = [ 0, 0, 0 ];
/** Something of which there is one, grown where it stands. */
export const alone = ( s: Structure, name: string, grow: ( mesh: Mesh, seed: number ) => void ): void => s.place( s.kind( name, [], 1, grow ), ORIGIN, X, Y );

export const EVEN = { face: {}, torn: {}, marks: [], fresh: { colour: [ 0.4, 0.4, 0.39 ], share: 0 } } as const;
/** a skin of something: a sheet, a bar, a tube; and a piece moulded, cast or cut */
export const sheeted = ( look: Look, more: Partial<ThinSheet> = {} ): ThinSheet => ( { ...EVEN, thick: 0, waves: [], fine: 0.0009, along: 0.005, ...look, ...more } );
export const milled = ( form: Form, look: Look, more: Partial<Carved> = {} ): Carved => ( { ...EVEN, edge: 0.0008, wears: 0.05, fine: 0.001, form, ...look, ...more } );
export const plastic = ( beds: Colour[], rough = 0.4 ): Look => ( { surface: 'plastic', skin: plainSkin( beds, { drift: [ 0.25, 0.03 ], mottle: [ [ 0.03, 0.015 ], [ 0.005, 0.015 ] ], grime: { colour: [ 0.17, 0.145, 0.11 ], most: 0.4, from: 0.16 }, roughness: [ rough, 0.2 ] } ) } );
export const RUBBER = plastic( [ [ 0.016, 0.016, 0.017 ], [ 0.02, 0.02, 0.02 ] ], 0.62 );

const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], dot = ( a: Vec, b: Vec ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];

/** From where to where a bar runs, and the two directions its section is drawn in. `mitre`: how much shorter it is at either end for each metre along `b`. */
export interface Lies { from: Vec; to: Vec; a: Vec; b: Vec; mitre?: readonly [ number, number ] }
/** What lies within a closed line, as triangles: one ear after another is cut off it. Three places of the line each, wound as the line is. */
function filled( line: readonly Point[] ): number[] {

	const left = line.map( ( _, i ) => i ), out: number[] = [], turn = ( a: Point, b: Point, c: Point ) => ( b[ 0 ] - a[ 0 ] ) * ( c[ 1 ] - a[ 1 ] ) - ( b[ 1 ] - a[ 1 ] ) * ( c[ 0 ] - a[ 0 ] ), way = line.reduce( ( t, p, i ) => { const q = line[ ( i + 1 ) % line.length ]; return t + p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; }, 0 ) > 0 ? 1 : - 1;
	while ( left.length > 2 ) {

		let cut = - 1;
		for ( let i = 0; i < left.length && cut < 0; i ++ ) {

			const [ a, b, c ] = [ left[ ( i + left.length - 1 ) % left.length ], left[ i ], left[ ( i + 1 ) % left.length ] ].map( ( k ) => line[ k ] );
			if ( way * turn( a, b, c ) <= 1e-14 ) continue;
			if ( left.every( ( k ) => { const p = line[ k ]; return p === a || p === b || p === c || ! ( way * turn( a, b, p ) >= 0 && way * turn( b, c, p ) >= 0 && way * turn( c, a, p ) >= 0 ); } ) ) cut = i;

		}
		if ( cut < 0 ) cut = 0;
		out.push( left[ ( cut + left.length - 1 ) % left.length ], left[ cut ], left[ ( cut + 1 ) % left.length ] );
		left.splice( cut, 1 );

	}
	return out;

}
/** One section all along: `line` closed, its corners rounded by `r`; ends cut square are shut. */
export function growBar( mesh: Mesh, n: ThinSheet, line: readonly Point[], { from, to, a, b, mitre = [ 0, 0 ] }: Lies, seed: number, r = 0.0008 ): void {

	const way: Vec = [ to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ], long = Math.hypot( ...way ), u = way.map( ( v ) => v / long ) as Vec;
	const area = line.reduce( ( t, p, i ) => { const q = line[ ( i + 1 ) % line.length ]; return t + p[ 0 ] * q[ 1 ] - q[ 0 ] * p[ 1 ]; }, 0 ), round = area > 0 === dot( cross( a, b ), u ) > 0 ? line : [ ...line ].reverse(), m = round.length, out: Point[] = [];
	// (begun in the middle of a side, where a seam does not show)
	out.push( [ ( round[ m - 1 ][ 0 ] + round[ 0 ][ 0 ] ) / 2, ( round[ m - 1 ][ 1 ] + round[ 0 ][ 1 ] ) / 2 ] );
	round.forEach( ( p, i ) => {

		const e = round[ ( i + m - 1 ) % m ], f = round[ ( i + 1 ) % m ], le = Math.hypot( e[ 0 ] - p[ 0 ], e[ 1 ] - p[ 1 ] ), lf = Math.hypot( f[ 0 ] - p[ 0 ], f[ 1 ] - p[ 1 ] ), k = Math.min( r, 0.45 * le, 0.45 * lf );
		for ( const t of [ 0, 0.25, 0.5, 0.75, 1 ] ) { const g = k * ( 1 - t ) ** 2, h = k * t * t; out.push( [ p[ 0 ] + ( e[ 0 ] - p[ 0 ] ) / le * g + ( f[ 0 ] - p[ 0 ] ) / lf * h, p[ 1 ] + ( e[ 1 ] - p[ 1 ] ) / le * g + ( f[ 1 ] - p[ 1 ] ) / lf * h ] ); }

	} );
	out.push( out[ 0 ] );
	const run = [ 0 ];
	for ( let i = 1; i < out.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( out[ i ][ 0 ] - out[ i - 1 ][ 0 ], out[ i ][ 1 ] - out[ i - 1 ][ 1 ] ) );
	const all = run[ run.length - 1 ], place = ( p: number, q: number, t: number ) => [ 0, 1, 2 ].map( ( e ) => from[ e ] + u[ e ] * t + a[ e ] * p + b[ e ] * q ) as Vec, skin = mesh.surface( n.surface ), first = skin.count;
	growSheet( mesh, n, [ long, all ], ( s, v ) => {

		const d = Math.max( 0, Math.min( all, v + all / 2 ) );
		let i = 1;
		while ( i < run.length - 1 && run[ i ] < d ) i ++;
		const f = ( d - run[ i - 1 ] ) / ( run[ i ] - run[ i - 1 ] || 1 ), p = out[ i - 1 ][ 0 ] + ( out[ i ][ 0 ] - out[ i - 1 ][ 0 ] ) * f, q = out[ i - 1 ][ 1 ] + ( out[ i ][ 1 ] - out[ i - 1 ][ 1 ] ) * f, t0 = mitre[ 0 ] * q, t = t0 + ( long - t0 - mitre[ 1 ] * q ) * ( s / long + 0.5 );
		return place( p, q, t );

	}, seed );
	if ( mitre[ 0 ] || mitre[ 1 ] ) return;
	const rim = out.slice( 0, - 1 ), ears = filled( rim ), tone = [ ...skin.tone.slice( 4 * first, 4 * first + 4 ) ] as [ number, number, number, number ], gone = skin.uv.get( 2 * first + 1 );
	for ( const e of [ 0, 1 ] ) {

		const start = skin.count, look = u.map( ( v ) => e ? v : - v ) as Vec;
		for ( const [ p, q ] of rim ) skin.vertex( place( p, q, e * long ), look, 0.5, gone, tone, 0, 0, 0 );
		// (the section goes round so that its sides look out: seen along the bar it goes one way, seen back along it the other)
		for ( let k = 0; k < ears.length; k += 3 ) skin.index.push( start + ears[ k ], start + ears[ k + ( e ? 1 : 2 ) ], start + ears[ k + ( e ? 2 : 1 ) ] );

	}

}
export const oblong = ( a0: number, a1: number, b0: number, b1: number ): Point[] => [ [ a0, b0 ], [ a1, b0 ], [ a1, b1 ], [ a0, b1 ] ];
/** Left, right, foot, head of something upright. */
export type Sides = readonly [ number, number, number, number ];
/** Four bars round an opening, mitred: the section is drawn out of the wall ( from `z` ) and inward from the rim. */
export function growFrame( mesh: Mesh, n: ThinSheet, line: readonly Point[], [ x0, x1, y0, y1 ]: Sides, z: number, seed: number, r?: number ): void {

	const a: Vec = [ 0, 0, 1 ], mitre = [ 1, 1 ] as const;
	growBar( mesh, n, line, { from: [ x0, y0, z ], to: [ x1, y0, z ], a, b: [ 0, 1, 0 ], mitre }, seed, r );
	growBar( mesh, n, line, { from: [ x0, y1, z ], to: [ x1, y1, z ], a, b: [ 0, - 1, 0 ], mitre }, seed + 1, r );
	growBar( mesh, n, line, { from: [ x0, y0, z ], to: [ x0, y1, z ], a, b: [ 1, 0, 0 ], mitre }, seed + 2, r );
	growBar( mesh, n, line, { from: [ x1, y0, z ], to: [ x1, y1, z ], a, b: [ - 1, 0, 0 ], mitre }, seed + 3, r );

}

/** A pane upright in x and y, its face toward z: how thick, metres between two points across and up, how far it is bowed as a whole, what stands out of its face, and how much dust lies where, 0 to 1. */
export interface Light { surface: string; thick: number; fine: Point; bow?: ( x: number, y: number ) => number; relief?: ( x: number, y: number ) => number; dust?: ( x: number, y: number ) => number }
export function growLight( mesh: Mesh, { surface, thick, fine, bow = () => 0, relief = () => 0, dust = () => 0 }: Light, [ x0, x1, y0, y1 ]: Sides, z: number, own: number ): void {

	const out = mesh.surface( surface ), nx = Math.max( 2, Math.round( ( x1 - x0 ) / fine[ 0 ] ) ), ny = Math.max( 2, Math.round( ( y1 - y0 ) / fine[ 1 ] ) ), ex = 0.3 * fine[ 0 ], ey = 0.3 * fine[ 1 ];
	for ( const side of [ 1, - 1 ] ) {

		const high = ( x: number, y: number ) => bow( x, y ) + ( side > 0 ? thick / 2 + relief( x, y ) : - thick / 2 ), first = out.count;
		for ( let j = 0; j <= ny; j ++ ) for ( let i = 0; i <= nx; i ++ ) {

			// (the back is written from the other side, so that it looks back)
			const t = side > 0 ? i / nx : 1 - i / nx, x = x0 + ( x1 - x0 ) * t, y = y0 + ( y1 - y0 ) * j / ny, gx = ( high( x + ex, y ) - high( x - ex, y ) ) / ( 2 * ex ), gy = ( high( x, y + ey ) - high( x, y - ey ) ) / ( 2 * ey ), l = side * Math.hypot( gx, gy, 1 );
			out.vertex( [ x, y, z + high( x, y ) ], [ - gx / l, - gy / l, 1 / l ], x, y, [ dust( x, y ), 1, 0, own ], 0, 0, own );

		}
		out.grid( first, ny, nx );

	}
	// (its cut edges)
	const h = thick / 2, rim = ( p: Vec, q: Vec, n: Vec ) => {

		const first = out.count;
		for ( const e of [ h, - h ] ) for ( const c of [ p, q ] ) out.vertex( [ c[ 0 ], c[ 1 ], z + e ], n, c[ 0 ], c[ 1 ], [ 1, 1, 0, own ], 0, 0, own );
		out.index.push( first, first + 2, first + 1, first + 1, first + 2, first + 3 );

	};
	rim( [ x0, y0, 0 ], [ x1, y0, 0 ], [ 0, - 1, 0 ] );
	rim( [ x1, y0, 0 ], [ x1, y1, 0 ], [ 1, 0, 0 ] );
	rim( [ x1, y1, 0 ], [ x0, y1, 0 ], [ 0, 1, 0 ] );
	rim( [ x0, y1, 0 ], [ x0, y0, 0 ], [ - 1, 0, 0 ] );

}
/** Where dust stays on a pane: along its rim, most at its foot, where the last of the rain dries, with a wavy edge of its own. */
export const rimmed = ( [ x0, x1, y0, y1 ]: Sides, own: number, foot = 0.035, rim = 0.012 ) => ( x: number, y: number ): number => {

	const wave = 1 + 0.55 * noise3( x / 0.06 + own, 1.3, own ) + 0.3 * noise3( x / 0.017, own, 2.1 ), low = ( y - y0 ) / ( foot * wave ), side = Math.min( x - x0, x1 - x, y1 - y ) / rim;
	// (the drop's last edge is the darkest)
	return clamped( Math.max( 0.75 * smoothstep( 1.1, 0.2, low ) + 0.35 * bell( ( low - 1 ) / 0.09 ), 0.65 * smoothstep( 1.2, 0, side + 0.4 * noise3( x / 0.02, y / 0.02, own ) ) ) );

};

/** Wires too thin to be worth a skin: straight pieces of so many sides through some places. */
export function growStrands( mesh: Mesh, surface: string, lines: ReadonlyArray<readonly Vec[]>, r: number, colour: Colour, rough: number, sides = 3 ): void {

	const out = mesh.surface( surface );
	for ( const line of lines ) {

		const t: Vec = [ 0, 1, 2 ].map( ( e ) => line[ line.length - 1 ][ e ] - line[ 0 ][ e ] ) as Vec, l = Math.hypot( ...t ), w = t.map( ( v ) => v / l ) as Vec, p = cross( w, Math.abs( w[ 2 ] ) > 0.9 ? [ 1, 0, 0 ] : [ 0, 0, 1 ] ), k = Math.hypot( ...p ), a = p.map( ( v ) => v / k ) as Vec, b = cross( w, a ), first = out.count;
		for ( const q of line ) for ( let i = 0; i <= sides; i ++ ) {

			const c = Math.cos( i / sides * 6.2832 ), s = Math.sin( i / sides * 6.2832 ), n: Vec = [ 0, 1, 2 ].map( ( e ) => c * a[ e ] + s * b[ e ] ) as Vec;
			out.vertex( [ q[ 0 ] + r * n[ 0 ], q[ 1 ] + r * n[ 1 ], q[ 2 ] + r * n[ 2 ] ], n, 0.5, 0, [ colour[ 0 ], colour[ 1 ], colour[ 2 ], rough ], 0, 0, 0 );

		}
		out.grid( first, line.length - 1, sides );

	}

}

/** A piece of a rendered wall, its face at z = 0 and its foot at y = 0; `relief`: how far its face lies out at a place. */
export function growWall( mesh: Mesh, n: ThinSheet, wide: number, high: number, seed: number, touch?: Touch, relief: ( x: number, y: number ) => number = () => 0 ): void {

	growSheet( mesh, { ...n, back: 0.03 }, [ wide, high ], ( u, v ) => [ u, high / 2 - v, relief( u, high / 2 - v ) - n.thick / 2 ], seed );
	if ( touch ) touched( mesh, n.surface, ( p ) => { if ( p.nz > 0.3 ) touch( p ); } );

}
/** Render with paint on it: its colours, and those of the dirt that has run down it. */
const dimmed = ( [ r, g, b ]: Colour, k: number ): Colour => [ k * r, k * g, k * b ];
export const rendered = ( beds: Colour[], dark: readonly [ Colour, Colour ] = [ [ 0.3, 0.28, 0.24 ], [ 0.22, 0.205, 0.175 ] ], much = 0.24 ): ThinSheet => sheeted( { surface: 'render', skin: plainSkin( beds, { differ: 0.02, drift: [ 0.3, 0.05 ], mottle: [ [ 0.06, 0.02 ], [ 0.012, 0.02 ] ], grime: { colour: dark[ 1 ], most: 0.45, from: 0.14 }, roughness: [ 0.88, 0.35 ], coats: [ { colour: dark, share: much, cover: 0.24, length: 0.022, streak: 26, gather: [ 0.4, 0.5 ], roughness: 0.92 }, { colour: [ dimmed( beds[ 0 ], 0.8 ), dimmed( beds[ 0 ], 0.7 ) ], share: 0.3, cover: 0.3, length: 0.2, roughness: 0.9 } ] } ) }, { thick: 0.07, fine: 0.0021, along: 0.0021, waves: [ { long: 0.5, wide: 0.4, high: 0.0016 }, { long: 0.09, wide: 0.08, high: 0.0004 } ], face: { grain: { length: 0.03, high: 0.00035, fall: 0.8, least: 0.004 } } } );

// ---- the numbers

const SILVER = bright( [ [ 0.6, 0.605, 0.61 ], [ 0.57, 0.575, 0.58 ] ], { gone: 0, rough: 0.34 } ), ANODISED = bright( TONES.aluminium, { gone: 0, rough: 0.36 } );
const WALL = {
	// metres between two upright joints, the heights of the caps, half the breadth of a cap and how far it stands out
	step: 0.92, count: 3, rows: [ 0.03, 0.98, 1.62, 2.6 ], cap: 0.025, proud: 0.021, joint: 0.016, spandrel: 1,
	bar: sheeted( SILVER, { fine: 0.0011, along: 0.006, waves: [ { long: 0.5, wide: 0.1, high: 0.0002 } ] } ), box: sheeted( ANODISED, { fine: 0.003, along: 0.02 } ), black: sheeted( RUBBER, { fine: 0.0012, along: 0.005, waves: [ { long: 0.03, wide: 0.01, high: 0.00025 } ] } ),
	behind: sheeted( enamelled( [ [ 0.042, 0.05, 0.054 ], [ 0.038, 0.046, 0.05 ] ], { gone: 0, rough: 0.5 } ), { fine: 0.01, along: 0.01 } ),
	blind: sheeted( { surface: 'cloth', skin: plainSkin( [ [ 0.62, 0.6, 0.55 ], [ 0.6, 0.58, 0.53 ] ] ) }, { fine: 0.006, along: 0.006, waves: [ { long: 0.3, wide: 0.9, high: 0.002 } ] } ),
	bow: [ 0.0018, 0.005 ], tilt: 0.011, roll: 0.00022, wave: 0.0009,
};

const PAINTED = rendered( [ [ 0.62, 0.6, 0.54 ], [ 0.6, 0.575, 0.515 ], [ 0.64, 0.62, 0.56 ] ] );
const WINDOW = {
	opening: [ - 0.62, 0.62, 0.32, 1.34 ] as Sides, back: - 0.032, stile: 0.048,
	wall: { ...milled( { kind: 'sawn', straight: true, thick: 0.17, line: [ [ - 0.82, - 0.8 ], [ 0.82, - 0.8 ], [ 0.82, 0.8 ], [ - 0.82, 0.8 ] ], holes: [ [ [ - 0.62, - 0.48 ], [ 0.62, - 0.48 ], [ 0.62, 0.54 ], [ - 0.62, 0.54 ] ] ] }, { surface: 'render', skin: PAINTED.skin }, { edge: 0.003, fine: 0.0026, warped: { length: 0.4, high: 0.0016 } } ), face: PAINTED.face } as Carved,
	sill: milled( { kind: 'box', size: [ 1.33, 0.032, 0.14 ] }, { surface: 'render', skin: rendered( [ [ 0.42, 0.41, 0.385 ], [ 0.39, 0.38, 0.36 ] ] ).skin }, { edge: 0.003, fine: 0.002, chips: { per: 5, deep: [ 0.0006, 0.004 ], long: [ 2, 6 ] } } ),
	bar: sheeted( bright( [ [ 0.55, 0.555, 0.56 ], [ 0.52, 0.525, 0.53 ] ], { gone: 0, rough: 0.42 } ), { fine: 0.0009, along: 0.004, waves: [ { long: 0.4, wide: 0.1, high: 0.00015 } ] } ), black: sheeted( RUBBER, { fine: 0.0009, along: 0.004, waves: [ { long: 0.05, wide: 0.01, high: 0.0003 } ] } ),
	putty: sheeted( plastic( [ [ 0.5, 0.49, 0.455 ], [ 0.44, 0.43, 0.39 ] ], 0.5 ), { fine: 0.0012, along: 0.003, waves: [ { long: 0.03, wide: 0.02, high: 0.0009 }, { long: 0.12, wide: 0.02, high: 0.0008 } ] } ),
	curtain: sheeted( { surface: 'cloth', skin: plainSkin( [ [ 0.6, 0.53, 0.4 ], [ 0.57, 0.5, 0.37 ] ] ) }, { fine: 0.004, along: 0.006 } ),
	// the hand grip let into the meeting stile, with a black bolt that a thumb draws down
	latch: milled( { kind: 'joined', of: [ box( [ 0.024, 0.125, 0.004 ], [ 0, 0, 0.002 ] ), { form: { kind: 'sawn', line: [ [ - 0.0075, - 0.03 ], [ 0.0075, - 0.03 ], [ 0.0075, 0.03 ], [ - 0.0075, 0.03 ] ], thick: 0.02 }, less: true, at: [ 0, 0.018, 0.006 ] }, box( [ 0.011, 0.02, 0.009 ], [ 0, 0.008, 0.0035 ] ), outward( sharp( [ 0.003, 0 ], [ 0.003, 0.0034 ], [ 0.005, 0.0028 ], [ 0.005, 0 ] ), [ 0, 0.055, 0 ] ), outward( sharp( [ 0.003, 0 ], [ 0.003, 0.0034 ], [ 0.005, 0.0028 ], [ 0.005, 0 ] ), [ 0, - 0.053, 0 ] ) ] }, plastic( [ [ 0.03, 0.03, 0.031 ] ], 0.45 ), { fine: 0.0006 } ),
	mesh: { apart: 0.0015, wire: 0.00013 },
};

const DOOR_PAINT = enamelled( [ [ 0.22, 0.29, 0.27 ], [ 0.205, 0.275, 0.255 ], [ 0.235, 0.305, 0.285 ] ], { gone: 0, rough: 0.4 } );
const SATIN = bright( TONES.steel, { gone: 0.02, flake: 0.003, length: 0.04, rough: 0.3 } );
const SCREWED: Point[] = [ [ 0.0022, 0 ], [ 0.0022, 0.0034 ], [ 0.0036, 0.0028 ], [ 0.0036, 0 ] ];
const DOOR = {
	leaf: [ - 0.17, 0.6, 0.012, 2.02 ] as Sides, stile: 0.095, rail: [ 0.93, 1.05 ], kick: 0.2, deep: 0.022, side: [ - 0.6, - 0.215, - 0.005, 2.02 ] as Sides,
	bar: sheeted( DOOR_PAINT, { fine: 0.0013, along: 0.004, waves: [ { long: 0.3, wide: 0.08, high: 0.00025 } ] } ), black: sheeted( RUBBER, { fine: 0.001, along: 0.005, waves: [ { long: 0.05, wide: 0.01, high: 0.0003 } ] } ),
	bead: 0.011, wire: { apart: 0.0127, thick: 0.00027 },
	screw: milled( { kind: 'joined', of: [ outward( sharp( ...SCREWED ) ), box( [ 0.007, 0.001, 0.003 ], [ 0, 0, 0.0034 ], true ) ] }, SATIN, { fine: 0.0005, edge: 0.0003 } ),
	// (one for either side of the leaf: the lever points away from its edge)
	handles: ( [ 1, - 1 ] as const ).map( ( e ) => milled( { kind: 'joined', soft: 0.0012, of: [ { form: { kind: 'sawn', thick: 0.0035, line: [ ...arc( 0, 0.075, 0.02, 0, Math.PI, 8 ), ...arc( 0, - 0.105, 0.02, Math.PI, 2 * Math.PI, 8 ) ] }, at: [ 0, 0, 0.0018 ] }, outward( sharp( [ 0.002, 0 ], [ 0.002, 0.0125 ], [ 0.012, 0.0125 ], [ 0.012, 0 ] ), [ 0, 0.04, 0 ] ), { form: { kind: 'limb', line: [ [ 0, 0.04, 0.005, 0.009 ], [ 0, 0.04, 0.036, 0.009 ], [ e * 0.012, 0.04, 0.05, 0.0092 ], [ e * 0.03, 0.04, 0.053, 0.0092 ], [ e * 0.118, 0.0385, 0.051, 0.0088 ] ] } }, { ...outward( sharp( [ 0.002, 0 ], [ 0.002, 0.0085 ], [ 0.0065, 0.0082 ], [ 0.0065, 0 ] ), [ 0, - 0.045, 0 ] ) }, box( [ 0.0016, 0.009, 0.006 ], [ 0, - 0.045, 0.007 ], true ), outward( sharp( ...SCREWED ), [ 0, 0.082, 0.0004 ] ), outward( sharp( ...SCREWED ), [ 0, - 0.112, 0.0004 ] ) ] }, SATIN, { fine: 0.0009, edge: 0.0007 } ) ),
	hinge: milled( { kind: 'joined', of: [ { form: { kind: 'turned', line: sharp( [ - 0.055, 0 ], [ - 0.055, 0.0075 ], [ - 0.0012, 0.0085 ], [ - 0.0012, 0.007 ], [ 0.0012, 0.007 ], [ 0.0012, 0.0085 ], [ 0.055, 0.0075 ], [ 0.055, 0 ] ) } } ] }, DOOR_PAINT, { fine: 0.0009 } ),
};

export const CITY_GLASS = { materials: MATERIALS, wall: WALL, window: WINDOW, door: DOOR };

/** The rolled pattern of cast glass: blisters some millimetres across, no two alike, a sharp valley between them. */
const hammered = ( own: number ) => ( x: number, y: number ): number => {

	const size = 0.0125, a = x / size + own, b = y / size, I = Math.floor( a ), J = Math.floor( b );
	let near = 9, next = 9;
	for ( let j = J - 1; j <= J + 1; j ++ ) for ( let i = I - 1; i <= I + 1; i ++ ) {

		const h = Math.sin( i * 127.1 + j * 311.7 ) * 43758.5453, g = Math.sin( i * 269.5 + j * 183.3 ) * 43758.5453, d = Math.hypot( i + h - Math.floor( h ) - a, j + g - Math.floor( g ) - b );
		if ( d < near ) [ near, next ] = [ d, near ];
		else if ( d < next ) next = d;

	}
	return 0.0009 * Math.min( 1, 1.5 * ( next - near ) ) ** 0.6 + 0.00005 * noise3( x / 0.002, y / 0.002, own );

};

export const CITY_GLASS_SAMPLES: Readonly<Record<string, Sample<typeof CITY_GLASS>>> = {
	curtainwall: ( build, { wall }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0 }, seed ), { step, count, rows, cap, proud, joint, bow, tilt, roll, wave } = wall, W = step * count / 2, foot = rows[ 0 ], head = rows[ rows.length - 1 ], Z: Vec = [ 0, 0, 1 ];
		for ( let j = 0; j + 1 < rows.length; j ++ ) for ( let i = 0; i < count; i ++ ) {

			const sides: Sides = [ - W + i * step + joint / 2, - W + ( i + 1 ) * step - joint / 2, rows[ j ] + 0.012, rows[ j + 1 ] - 0.012 ], [ x0, x1, y0, y1 ] = sides, a = tilt * ( 2 * s.rng() - 1 ), b = tilt * ( 2 * s.rng() - 1 ), mx = ( x0 + x1 ) / 2, my = ( y0 + y1 ) / 2, o = 50 * s.rng(), dark = j === wall.spandrel;
			// (most of them drawn hollow, for the glass was shut on a warm day; and the rollers of the furnace have left a wave in it, crest over crest)
			const by = ( bow[ 0 ] + ( bow[ 1 ] - bow[ 0 ] ) * s.rng() ) * ( s.rng() < 0.7 ? - 1 : 0.7 ), blown = ( k: number ) => ( x: number, y: number ) => { const u = 2 * ( x - mx ) / ( x1 - x0 ), v = 2 * ( y - my ) / ( y1 - y0 ); return a * ( x - mx ) + b * ( y - my ) + k * by * ( 1 - u * u ) * ( 1 - v * v ) + wave * noise3( x / 0.3 + o, y / 0.24, 1.7 ) + roll * Math.sin( 24 * y + o + 0.7 * noise3( x / 0.4, y / 0.5, o ) ); };
			const lip: Sides = [ x0, x1, rows[ j ] + cap + 0.006, rows[ j + 1 ] - cap - 0.004 ], edge = rimmed( lip, o, 0.03, 0.008 );
			alone( s, `pane ${ i } ${ j }`, ( mesh ) => {

				growLight( mesh, { surface: 'coated', thick: 0.006, fine: [ 0.01, 0.006 ], bow: blown( 1 ), dust: ( x, y ) => clamped( edge( x, y ) + 0.3 * threads( x, y, o, 0.02 ) * smoothstep( 0.4, 0, y1 - y ) ) }, sides, - 0.003, o );
				if ( ! dark ) growLight( mesh, { surface: 'clear', thick: 0.006, fine: [ 0.03, 0.03 ], bow: blown( - 1 ) }, sides, - 0.025, o + 1 );

			} );
			if ( dark ) alone( s, `behind ${ i }`, ( mesh, own ) => growBar( mesh, wall.behind, oblong( - 0.05, - 0.034, y0, y1 ), { from: [ x0, 0, 0 ], to: [ x1, 0, 0 ], a: Z, b: Y }, own ) );
			else alone( s, `spacer ${ i } ${ j }`, ( mesh, own ) => growFrame( mesh, wall.black, oblong( - 0.0215, - 0.0065, 0.004, 0.0235 ), sides, 0, own ) );

		}
		alone( s, 'caps', ( mesh, own ) => {

			const line: Point[] = [ [ 0.0055, - cap ], [ proud, - cap ], [ proud, cap ], [ 0.0055, cap ] ];
			rows.forEach( ( y, k ) => growBar( mesh, wall.bar, line.map( ( [ p, q ] ): Point => [ p, q + y ] ), { from: [ - W - 0.03, 0, 0 ], to: [ W + 0.03, 0, 0 ], a: Z, b: Y }, own + k, 0.0014 ) );
			touched( mesh, 'steel', ( p ) => {

				// (a joint in the cap where two lengths meet, holes below for the water, dust above)
				const at = Math.abs( p.x - W + 1.33 * step ), hole = Math.abs( ( ( p.x + 9.2 ) % ( step / 2 ) ) - step / 4 ) < 0.013 && p.ny < - 0.6 && Math.abs( p.z - 0.014 ) < 0.0035;
				if ( at < 0.0035 || hole ) { tinted( p, [ 0.012, 0.012, 0.012 ], hole ? 1 : smoothstep( 0.0035, 0.001, at ), 0.8 ); p.gone = 1; }
				dusted( p, 0.75, own % 40 );
				const t = 0.3 * threads( p.x, p.y, own % 31, 0.01 ) * smoothstep( 0.5, 1, p.nz );
				tinted( p, [ 0.2, 0.19, 0.17 ], t, 0.75 );
				p.gone = Math.max( p.gone, 0.7 * t );

			} );

		} );
		alone( s, 'rubber', ( mesh, own ) => {

			rows.forEach( ( y, k ) => growBar( mesh, wall.black, oblong( - 0.03, 0.0062, y - cap - 0.0045, y + cap + 0.0045 ), { from: [ - W - 0.02, 0, 0 ], to: [ W + 0.02, 0, 0 ], a: Z, b: Y }, own + k ) );
			// (silicone in the upright joints, drawn hollow with a wet finger)
			for ( let i = 1; i < count; i ++ ) { const x = - W + i * step, h = joint / 2 + 0.0004; growBar( mesh, wall.black, [ [ - 0.028, - h ], [ - 0.0006, - h ], [ - 0.0022, - 0.5 * h ], [ - 0.0028, 0 ], [ - 0.0022, 0.5 * h ], [ - 0.0006, h ], [ - 0.028, h ] ], { from: [ x, foot, 0 ], to: [ x, head, 0 ], a: Z, b: X }, own + 20 + i ); }
			touched( mesh, 'plastic', ( p ) => {

				dusted( p, 0.8, own % 40 );
				tinted( p, [ 0.2, 0.185, 0.16 ], 0.35 * clamped( 0.3 + uneven( p.x / 0.02, p.y / 0.12, own % 13 ) ), 0.85 );

			} );

		} );
		alone( s, 'mullions', ( mesh, own ) => {

			for ( let i = 0; i <= count; i ++ ) { const end = i === 0 ? - 1 : i === count ? 1 : 0, x = - W + i * step + end * 0.012; growBar( mesh, wall.box, oblong( - 0.17, end ? 0.004 : - 0.031, - 0.025, 0.025 ), { from: [ x, foot - cap, 0 ], to: [ x, head + cap, 0 ], a: Z, b: X }, own + i, 0.0014 ); }
			for ( const y of rows ) growBar( mesh, wall.box, oblong( - 0.13, - 0.031, y - 0.025, y + 0.025 ), { from: [ - W, 0, 0 ], to: [ W, 0, 0 ], a: Z, b: Y }, own + 9, 0.0014 );

		} );
		// (somebody has let a blind down against the sun)
		alone( s, 'blind', ( mesh, own ) => {

			const x = - W + 0.5 * step, top = rows[ 3 ] - 0.03, high = 0.52;
			growSheet( mesh, wall.blind, [ step - 0.1, high ], ( u, v ) => [ x + u, top - high / 2 - v, - 0.1 ], own );
			growBar( mesh, wall.box, oblong( - 0.012, 0.012, - 0.02, 0.004 ), { from: [ x - step / 2 + 0.05, top - high, - 0.1 ], to: [ x + step / 2 - 0.05, top - high, - 0.1 ], a: Z, b: Y }, own + 1 );

		} );

	},
	aluwindow: ( build, { window: w }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.03 }, seed ), [ x0, x1, y0, y1 ] = w.opening, z = w.back, Z: Vec = [ 0, 0, 1 ];
		s.place( s.kind( 'wall', [], 1, ( mesh, own ) => {

			growCarved( mesh, w.wall, own );
			const runs: Run[] = [ { at: [ - 0.655, - 0.515 ], long: 0.2, wide: 0.02, much: 1 }, { at: [ 0.65, - 0.515 ], long: 0.26, wide: 0.024, much: 1 }, ...Array.from( { length: 11 }, ( _, k ): Run => ( { at: [ - 0.58 + 0.116 * k + 0.03 * Math.sin( 5 * k ), - 0.515 ], long: 0.05 + 0.05 * Math.abs( Math.sin( 7.3 * k ) ), wide: 0.03, much: 0.5 } ) ) ];
			touched( mesh, 'render', ( p ) => { if ( p.nz > 0.5 ) tinted( p, [ 0.1, 0.094, 0.077 ], 0.85 * runsAt( runs, p.x, p.y, own % 60 ), 0.92 ); } );

		} ), [ 0, 0.8, - 0.085 ], X, Y );
		s.place( s.kind( 'sill', [], 1, ( mesh, own ) => { growCarved( mesh, w.sill, own ); touched( mesh, 'render', ( p ) => dusted( p, 0.5, own % 50, [ 0.2, 0.185, 0.15 ] ) ); } ), [ 0, y0 - 0.017, - 0.026 ], X, [ 0, 1, 0.09 ] );
		alone( s, 'frame', ( mesh, own ) => {

			growFrame( mesh, w.bar, [ [ - 0.085, 0 ], [ 0, 0 ], [ 0, 0.029 ], [ - 0.004, 0.031 ], [ - 0.004, 0.038 ], [ - 0.085, 0.038 ] ], w.opening, z, own );
			// (three rails below, as many above)
			for ( const d of [ - 0.012, - 0.036, - 0.066 ] ) for ( const [ y, e ] of [ [ y0 + 0.037, 1 ], [ y1 - 0.037, - 1 ] ] ) growBar( mesh, w.bar, oblong( - 0.0013, 0.0013, 0, 0.017 ), { from: [ x0 + 0.037, y, z + d ], to: [ x1 - 0.037, y, z + d ], a: Z, b: [ 0, e, 0 ] }, own + 7 );
			touched( mesh, 'steel', ( p ) => {

				const slot = [ - 0.42, 0.4 ].some( ( x ) => Math.abs( p.x - x ) < 0.014 ) && Math.abs( p.y - y0 - 0.014 ) < 0.003 && p.nz > 0.5;
				if ( slot ) { tinted( p, [ 0.01, 0.01, 0.01 ], 1, 0.9 ); p.gone = 1; }
				spotted( p, own % 70 );
				dusted( p, 0.85, own % 30, [ 0.16, 0.145, 0.115 ] );

			} );

		} );
		// one sash runs before the other, and where they meet their stiles lie over one another
		const in0 = x0 + 0.038, in1 = x1 - 0.038, low = y0 + 0.044, high = y1 - 0.044;
		for ( const [ k, a, b, d ] of [ [ 0, in0, 0.026, - 0.036 ], [ 1, - 0.026, in1, - 0.066 ] ] as const ) {

			const sides: Sides = [ a, b, low, high ], g: Sides = [ a + 0.044, b - 0.044, low + 0.044, high - 0.044 ], o = 40 * s.rng(), lean = 0.003 * ( 2 * s.rng() - 1 );
			alone( s, `sash ${ k }`, ( mesh, own ) => {

				growFrame( mesh, w.bar, [ [ - 0.012, 0 ], [ 0.012, 0 ], [ 0.012, 0.039 ], [ 0.0085, w.stile ], [ - 0.0085, w.stile ], [ - 0.012, 0.039 ] ], sides, z + d, own );
				touched( mesh, 'steel', ( p ) => { spotted( p, own % 70 ); dusted( p, 0.6, own % 30 ); } );
				growFrame( mesh, w.black, oblong( - 0.0062, 0.0062, w.stile - 0.002, w.stile + 0.0042 ), sides, z + d, own );
				touched( mesh, 'plastic', ( p ) => dusted( p, 0.8, own % 30 ) );
				const edge = rimmed( [ a + 0.052, b - 0.052, low + 0.052, high - 0.052 ], o, 0.05, 0.014 );
				growLight( mesh, { surface: 'bare', thick: 0.005, fine: [ 0.006, 0.004 ], bow: ( x, y ) => lean * ( y - 0.8 ) + 0.0003 * noise3( x / 0.3 + o, y / 0.25, 1 ), dust: ( x, y ) => clamped( edge( x, y ) + 0.4 * threads( x, y, o, 0.014 ) * clamped( 0.2 + noise3( x / 0.2, y / 0.3, o ) ) ) }, g, z + d, o );

			} );

		}
		alone( s, 'screen', ( mesh, own ) => {

			const sides: Sides = [ - 0.012, in1, low - 0.002, high + 0.002 ], [ a, b, c, e ] = sides, m = 0.02, d = z - 0.012, { apart, wire } = w.mesh, lies = ( x: number, y: number ): Vec => { const u = ( x - a ) / ( b - a ), v = ( y - c ) / ( e - c ); return [ x, y, d + 16 * u * ( 1 - u ) * v * ( 1 - v ) * 0.004 + 0.0012 * noise3( x / 0.12, y / 0.12, own % 20 ) ]; }, lines: Vec[][] = [];
			growFrame( mesh, w.bar, [ [ - 0.005, 0 ], [ 0.005, 0 ], [ 0.005, 0.022 ], [ 0.001, 0.022 ], [ - 0.005, 0.022 ] ], sides, d, own );
			touched( mesh, 'steel', ( p ) => { spotted( p, own % 70 ); dusted( p, 0.6, own % 30 ); } );
			growFrame( mesh, w.black, oblong( - 0.001, 0.0056, 0.0145, 0.0185 ), sides, d, own );
			for ( let x = a + m; x < b - m; x += apart ) lines.push( Array.from( { length: 13 }, ( _, k ) => lies( x, c + m + ( e - c - 2 * m ) * k / 12 ) ) );
			for ( let y = c + m; y < e - m; y += apart ) lines.push( Array.from( { length: 9 }, ( _, k ) => lies( a + m + ( b - a - 2 * m ) * k / 8, y ) ) );
			growStrands( mesh, 'plastic', lines, wire, [ 0.06, 0.06, 0.058 ], 0.6 );

		} );
		alone( s, 'putty', ( mesh, own ) => { growFrame( mesh, w.putty, [ [ - 0.01, - 0.003 ], [ 0.007, - 0.003 ], [ 0.004, 0.004 ], [ 0.0012, 0.009 ], [ - 0.01, 0.009 ] ], w.opening, z, own, 0.002 ); touched( mesh, 'plastic', ( p ) => { dusted( p, 0.7, own % 30, [ 0.12, 0.11, 0.09 ] ); tinted( p, [ 0.13, 0.12, 0.1 ], 0.5 * clamped( uneven( p.x / 0.05, p.y / 0.05, own % 9 ) - 0.1 ) ); } ); } );
		s.place( s.kind( 'latch', [], 1, ( mesh, own ) => growCarved( mesh, w.latch, own ) ), [ 0.003, 0.83, z - 0.0245 ], X, Y );
		alone( s, 'curtain', ( mesh, own ) => growSheet( mesh, w.curtain, [ 0.62, 1 ], ( u, v ) => [ - 0.27 + 0.93 * u, 0.83 - v, - 0.2 + 0.021 * Math.sin( 70 * u + 2.6 * noise3( 5 * u, 0.7 * v, 3 ) + 0.5 * v ) * ( 0.7 + 0.5 * noise3( 7 * u, 0.4 * v, 8 ) + 0.2 * v ) + 0.007 * noise3( 26 * u, 1.6 * v, 5 ) ], own ) );

	},
	wiredglass: ( build, { door: d }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.02 }, seed ), [ x0, x1, y0, y1 ] = d.leaf, Z: Vec = [ 0, 0, 1 ], a = x0 + d.stile, b = x1 - d.stile, half = d.deep;
		const lights = [ { name: 'wired', at: [ a, b, d.rail[ 1 ], y1 - d.stile ] as Sides }, { name: 'hammered', at: [ a, b, y0 + d.kick, d.rail[ 0 ] ] as Sides }, { name: 'reeded', at: d.side } ];
		alone( s, 'leaf', ( mesh, own ) => {

			growFrame( mesh, d.bar, oblong( - half, half, 0, d.stile ), d.leaf, 0, own, 0.0016 );
			growBar( mesh, d.bar, oblong( - half, half, y0 + d.stile - 0.001, y0 + d.kick ), { from: [ a - 0.001, 0, 0 ], to: [ b + 0.001, 0, 0 ], a: Z, b: Y }, own + 8, 0.0016 );
			growBar( mesh, d.bar, oblong( - half, half, d.rail[ 0 ], d.rail[ 1 ] ), { from: [ a - 0.001, 0, 0 ], to: [ b + 0.001, 0, 0 ], a: Z, b: Y }, own + 9, 0.0016 );
			// (the frame it shuts against, and the one beside it)
			growFrame( mesh, d.bar, [ [ - 0.045, 0 ], [ 0.045, 0 ], [ 0.045, 0.058 ], [ 0.026, 0.058 ], [ 0.026, 0.04 ], [ - 0.045, 0.04 ] ], [ x0 - 0.045, x1 + 0.045, - 0.05, y1 + 0.045 ], 0, own + 10, 0.0016 );
			growFrame( mesh, d.bar, oblong( - 0.045, 0.045, 0, 0.045 ), [ d.side[ 0 ] - 0.045, d.side[ 1 ] + 0.0452, d.side[ 2 ] - 0.045, d.side[ 3 ] + 0.045 ], 0, own + 20, 0.0016 );
			for ( const { at } of lights ) for ( const e of [ - 1, 1 ] ) growFrame( mesh, d.bar, e < 0 ? [ [ - half + 0.004, 0 ], [ - 0.0055, 0 ], [ - 0.0055, d.bead ], [ - 0.01, d.bead ], [ - half + 0.004, 0.006 ] ] : oblong( 0.0055, half - 0.004, 0, d.bead ), at, 0, own + 30 );
			touched( mesh, 'enamel', ( p ) => {

				// (hands and boots: a grey bloom by the handle, dark scuffs along the foot)
				const hand = bell( ( p.x - x0 - 0.05 ) / 0.09, ( p.y - 1.02 ) / 0.22 ), foot = smoothstep( 0.26, 0.02, p.y + 0.05 * noise3( p.x / 0.06, p.y / 0.03, 3 ) ), scuff = foot * smoothstep( 0.15, 0.5, noise3( p.x / 0.05, p.y / 0.006, own % 20 ) );
				tinted( p, [ 0.09, 0.09, 0.08 ], 0.3 * hand + 0.3 * scuff + 0.25 * foot, 0.5 );
				// (rust from the foot up, and at the corners where the paint was knocked off)
				rusted( p, 0.5 * smoothstep( 0.05, 0.005, p.y ) * clamped( 0.5 + noise3( p.x / 0.05, 1, p.z / 0.05 ) ) + 0.55 * bell( ( p.x - x1 + 0.004 ) / 0.008, ( p.y - 1.32 ) / 0.03 ) + 0.5 * bell( ( p.x - x0 - 0.02 ) / 0.02, ( p.y - 0.19 ) / 0.012 ), own % 30 );
				dusted( p, 0.7, own % 30 );

			} );

		} );
		alone( s, 'putty', ( mesh, own ) => { for ( const { at } of lights ) for ( const e of [ - 1, 1 ] ) growFrame( mesh, d.black, e < 0 ? oblong( - 0.0068, - 0.003, 0.004, d.bead + 0.0022 ) : oblong( 0.003, 0.0068, 0.004, d.bead + 0.0022 ), at, 0, own ); } );
		for ( const { name, at: [ p, q, u, v ] } of lights ) {

			const at: Sides = [ p + 0.004, q - 0.004, u + 0.004, v - 0.004 ], o = 60 * s.rng(), dust = rimmed( [ p + 0.012, q - 0.012, u + 0.012, v - 0.012 ], o, 0.05, 0.02 );
			alone( s, name, ( mesh, own ) => {

				if ( name === 'hammered' ) return growLight( mesh, { surface: 'pressed', thick: 0.005, fine: [ 0.0011, 0.0011 ], relief: hammered( o ), dust }, at, 0, o );
				if ( name === 'reeded' ) return growLight( mesh, { surface: 'pressed', thick: 0.005, fine: [ 0.0006, 0.02 ], relief: ( x ) => 0.0014 * Math.sqrt( Math.max( 0, 1 - ( 2 * ( ( x + 9 ) / 0.0125 % 1 ) - 1 ) ** 2 * 0.96 ) ), dust }, at, 0, o );
				growLight( mesh, { surface: 'wired', thick: 0.0065, fine: [ 0.0022, 0.0022 ], bow: ( x, y ) => 0.00004 * noise3( x / 0.018 + o, y / 0.018, 3 ), relief: ( x, y ) => 0.000035 * noise3( x / 0.011, y / 0.014 + o, 7 ), dust }, at, 0, o );
				// (the net was rolled into it while it was soft, so its lines wander)
				const { apart, thick } = d.wire, lines: Vec[][] = [], sway = ( x: number, y: number ): Vec => [ x + 0.0011 * noise3( x / 0.2, y / 0.13 + o, 1 ), y + 0.0011 * noise3( x / 0.13 + o, y / 0.2, 5 ), 0.0004 * noise3( x / 0.1, y / 0.1, own % 7 ) ];
				for ( let x = at[ 0 ] + 0.006; x < at[ 1 ]; x += apart ) lines.push( Array.from( { length: 31 }, ( _, k ) => sway( x, at[ 2 ] + 0.001 + ( at[ 3 ] - at[ 2 ] - 0.002 ) * k / 30 ) ) );
				for ( let y = at[ 2 ] + 0.004; y < at[ 3 ]; y += apart ) lines.push( Array.from( { length: 21 }, ( _, k ) => sway( at[ 0 ] + 0.001 + ( at[ 1 ] - at[ 0 ] - 0.002 ) * k / 20, y ) ) );
				growStrands( mesh, 'steel', lines, thick, [ 0.34, 0.33, 0.31 ], 0.45, 5 );

			} );

		}
		// (screws through the beads, seen from the room)
		const back: Vec = [ - 1, 0, 0 ], screw = s.kind( 'screw', [], 1, ( mesh, own ) => growCarved( mesh, d.screw, own ) );
		for ( const { at: [ p, q, u, v ] } of lights ) for ( let k = 0; k < 4; k ++ ) for ( const x of [ p + 0.0055, q - 0.0055 ] ) s.place( screw, [ x, u + ( 0.08 + 0.28 * k ) * ( v - u ), - half + 0.0052 ], [ - Math.cos( 5 * k + x ), Math.sin( 5 * k + x ), 0 ], [ Math.sin( 5 * k + x ), Math.cos( 5 * k + x ), 0 ] );
		d.handles.forEach( ( n, k ) => s.place( s.kind( 'handle', [ k ], 1, ( mesh, own ) => growCarved( mesh, n, own ) ), [ x0 + 0.048, 1.0, k ? - half : half ], k ? back : X, Y ) );
		for ( const y of [ 0.24, 1.76 ] ) s.place( s.kind( 'hinge', [], 1, ( mesh, own ) => growCarved( mesh, d.hinge, own ) ), [ x1 + 0.002, y, - half - 0.006 ], Y, Z );

	},
};

/** Aluminium long out in the rain: pale spots where its own rust has come through, a dull veil between them. */
function spotted( p: Place, own: number ): void {

	const spot = smoothstep( 0.62, 0.8, noise3( p.x / 0.0045 + own, p.y / 0.0045, p.z / 0.0045 ) + 0.5 * noise3( p.x / 0.09, p.y / 0.09 + own, p.z / 0.09 ) ), veil = 0.35 * clamped( 0.35 + 0.7 * uneven( p.x / 0.04 + own, p.y / 0.16, p.z / 0.04 ) );
	tinted( p, [ 0.62, 0.62, 0.6 ], 0.7 * spot, 0.9 );
	tinted( p, [ 0.3, 0.29, 0.265 ], veil, 0.7 );
	p.gone = Math.max( p.gone, 0.8 * spot, 0.6 * veil );

}
