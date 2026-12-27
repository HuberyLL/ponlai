// Everything that is made by itself in a works and then only fixed to a hull, a deck or a tower, by name. Each is
// grown to the size it is asked for, its 0 the middle of the side it is fixed by: x along it, y across, z out.
// Every one of them was made after something real; two are not built yet, and say so.
import type { Point, Structure, MadeVec as Vec } from '../../../../packages/render/making.ts';
import type { OutfitThing as Thing } from '../../../../packages/render/building.ts';
import { noise3 } from '../../../../packages/render/data.ts';
import { type Look, coarseOf, keyOf, oblong } from '../Drawn.ts';
import { X, Y, Z } from '../Laying.ts';
import { type Grow, ROUND, SQUARE, bar, body, box, growing, pane, rod } from '../dense/Shapes.ts';
import { tinted } from '../Wear.ts';
import { touched } from '../../../../packages/render/making.ts';
import type { Palette } from './Stuffs.ts';

interface Made { /** how many of it differ */ of?: number; /** how far apart the points of its mesh lie near by */ cell: number; grow: ( g: Grow, size: Readonly<Vec>, p: Palette ) => void }
const out = { up: Z, along: X } as const, turn = ( k: number, n: number, r: number, z = 0 ): Vec => [ r * Math.cos( 2 * Math.PI * k / n ), r * Math.sin( 2 * Math.PI * k / n ), z ];
/** how many sides something round of this size wants */
const sides = ( r: number, g: Grow ) => Math.max( 12, Math.min( 96, Math.round( 2 * Math.PI * r / Math.max( 0.02, 1.6 * g.cell ) / 4 ) * 4 ) );
const disc = ( g: Grow, look: Look, line: readonly Point[], at: Vec = [ 0, 0, 0 ], r = Math.max( ...line.map( ( p ) => p[ 0 ] ) ) ): void => body( g, look, line, at, { ...out, ring: ROUND( sides( r, g ) ) } );
/** Feet of a frame bolted down in the corners of an oblong. */
const lugs = ( g: Grow, look: Look, w: number, h: number ): void => { for ( const a of [ - 1, 1 ] ) for ( const b of [ - 1, 1 ] ) box( g, look, [ 0.06, 0.06, 0.02 ], [ a * w / 2, b * h / 2, 0.01 ] ); };
/** A wheel with spokes, as one turns to open a hatch. */
const wheel = ( g: Grow, look: Look, r: number, z: number, n = 3 ): void => { rod( g, look, Array.from( { length: 21 }, ( _, k ) => turn( k, 20, r, z ) ), 0.09 * r + 0.004 ); for ( let k = 0; k < n; k ++ ) rod( g, look, [ [ 0, 0, z - 0.02 ], turn( k, n, r, z ) ], 0.07 * r + 0.003 ); disc( g, look, [ [ 0.16 * r, z - 0.05 ], [ 0.16 * r, z + 0.015 ], [ 0.001, z + 0.02 ] ] ); };
/** Digits as a stencil cuts them, by which of seven strokes each has: top, upper right, lower right, foot, lower left, upper left, middle. */
const DIGITS = [ 0b1111110, 0b0110000, 0b1101101, 0b1111001, 0b0110011, 0b1011011, 0b1011111, 0b1110000, 0b1111111, 0b1111011 ];
const STROKES: ReadonlyArray<readonly [ number, number, number, number ]> = [ [ 0, 1, 1, 1 ], [ 1, 1, 1, 0.5 ], [ 1, 0.5, 1, 0 ], [ 0, 0, 1, 0 ], [ 0, 0, 0, 0.5 ], [ 0, 0.5, 0, 1 ], [ 0, 0.5, 1, 0.5 ] ];
/** A flat stroke of paint, laid on a face that may be round about x: `bend` is that radius, 0 for flat. */
const painted = ( g: Grow, look: Look, w: number, h: number, at: Point, bend: number, thick = 0.0015 ): void => pane( g, look, [ w, h ], ( u, v ) => { const x = at[ 0 ] + u, y = at[ 1 ] + v; if ( ! bend ) return [ x, y, thick ]; const a = y / bend; return [ x, ( bend + thick ) * Math.sin( a ), ( bend + thick ) * Math.cos( a ) - bend ]; }, { fine: Math.max( 0.04, h / 6 ), along: w } );

export const SPACE_THINGS: Readonly<Record<string, Made>> = {
	// ---- doors: rings that hold one another by hooks, after those by which modules berth
	'door ring': { cell: 0.03, grow: ( g, [ w, , d ], p ) => { const r = w / 2, a = 1.1 * r; disc( g, p.metal, [ [ r - 0.02, - d / 2 ], [ a, - d / 2 ], [ a, - 0.02 ], [ a - 0.03, - 0.012 ], [ a - 0.03, 0.012 ], [ a, 0.02 ], [ a, d / 2 ], [ r - 0.02, d / 2 ] ] ); for ( let k = 0; k < 16; k ++ ) { const q = turn( k + 0.5, 16, a + 0.02 ), u: Vec = [ q[ 0 ] / Math.hypot( ...q ), q[ 1 ] / Math.hypot( ...q ), 0 ]; box( g, k % 4 ? p.second : p.dark, [ 0.07, 0.11, 0.16 ], q, { along: u, up: [ - u[ 1 ], u[ 0 ], 0 ] } ); } } },
	/** a hatch of machined metal with a wheel, a round eye of glass and two hinges */
	'door hatch': { cell: 0.03, grow: ( g, [ w ], p ) => { const r = w / 2, c = 0.68 * r; frame( g, p, r ); disc( g, p.second, [ [ c, 0.0 ], [ c, 0.05 ], [ c - 0.05, 0.085 ], [ 0.62 * c, 0.1 ], [ 0.6 * c, 0.075 ], [ 0.001, 0.07 ] ] ); for ( let k = 0; k < 8; k ++ ) { const q = turn( k + 0.5, 8, 0.8 * c, 0.1 ), l = Math.hypot( q[ 0 ], q[ 1 ] ), u: Vec = [ q[ 0 ] / l, q[ 1 ] / l, 0 ]; box( g, p.metal, [ 0.36 * c, 0.05, 0.05 ], q, { along: u, up: [ - u[ 1 ], u[ 0 ], 0 ], wear: p.wear } ); } wheel( g, p.signal, 0.2 * r, 0.2 ); disc( g, p.metal, [ [ 0.16, 0.06 ], [ 0.16, 0.11 ], [ 0.12, 0.115 ] ], [ 0, 0.36 * r, 0 ] ); disc( g, p.glass, [ [ 0.13, 0.09 ], [ 0.001, 0.1 ] ], [ 0, 0.36 * r, 0 ] ); for ( const e of [ - 1, 1 ] ) box( g, p.metal, [ 0.34, 0.09, 0.09 ], [ - 0.78 * r, e * 0.24 * r, 0.06 ], { wear: p.wear } ); } },
	/** the door of a lock: taller than wide with round corners, and a frame of rails round it */
	'door lock': { cell: 0.03, grow: ( g, [ w ], p ) => { const r = w / 2, c = 0.66 * r; frame( g, p, r ); body( g, p.body, [ [ c, 0 ], [ c, 0.07 ], [ c - 0.03, 0.1 ], [ 0.001, 0.11 ] ], [ 0, 0, 0 ], { ...out, ring: SQUARE( 0.55, 8 ), wear: p.wear } ); wheel( g, p.signal, 0.17 * r, 0.21 ); disc( g, p.metal, [ [ 0.15, 0.09 ], [ 0.15, 0.13 ], [ 0.115, 0.135 ] ], [ 0, 0.4 * r, 0 ] ); disc( g, p.glass, [ [ 0.12, 0.11 ], [ 0.001, 0.12 ] ], [ 0, 0.4 * r, 0 ] ); for ( const e of [ - 1, 1 ] ) rod( g, p.signal, [ [ e * 0.84 * r, - 0.5 * r, 0.05 ], [ e * 0.84 * r, - 0.5 * r, 0.15 ], [ e * 0.84 * r, 0.5 * r, 0.15 ], [ e * 0.84 * r, 0.5 * r, 0.05 ] ], 0.018 ); } },
	/** four leaves of cloth over a door that nobody uses yet */
	'door cover': { cell: 0.03, grow: ( g, [ w ], p ) => { const r = w / 2; frame( g, p, r ); disc( g, p.cover, [ [ 0.93 * r, - 0.02 ], [ 0.93 * r, 0.06 ], [ 0.86 * r, 0.09 ], [ 0.001, 0.1 ] ] ); for ( let k = 0; k < 4; k ++ ) { const q = turn( k + 0.5, 4, 0.44 * r, 0.105 ), l = Math.hypot( q[ 0 ], q[ 1 ] ); box( g, p.second, [ 0.84 * r, 0.025, 0.018 ], q, { along: [ q[ 0 ] / l, q[ 1 ] / l, 0 ], up: [ - q[ 1 ] / l, q[ 0 ] / l, 0 ] } ); } disc( g, p.metal, [ [ 0.1, 0.09 ], [ 0.1, 0.13 ], [ 0.001, 0.135 ] ] ); } },
	/** a hoop round a drum, bolted in quarters */
	hoop: { cell: 0.05, grow: ( g, [ w, , d ], p ) => { const r = w / 2; disc( g, p.metal, [ [ r - 0.02, - d / 2 ], [ r + 0.055, - d / 2 ], [ r + 0.055, - 0.2 * d ], [ r + 0.025, - 0.2 * d ], [ r + 0.025, 0.2 * d ], [ r + 0.055, 0.2 * d ], [ r + 0.055, d / 2 ], [ r - 0.02, d / 2 ] ] ); } },
	/** a round window: a ring with bolts, dark glass behind, and its lid turned aside on a hinge */
	port: { of: 2, cell: 0.02, grow: ( g, [ w, , d ], p ) => { const r = w / 2; disc( g, p.metal, [ [ 1.28 * r, - 0.05 ], [ 1.28 * r, 0.4 * d ], [ 1.2 * r, 0.6 * d ], [ 1.02 * r, 0.6 * d ], [ 0.98 * r, 0.2 * d ] ] ); disc( g, p.glass, [ [ r, 0.24 * d ], [ 0.001, 0.26 * d ] ] ); for ( let k = 0; k < 12; k ++ ) disc( g, p.dark, [ [ 0.014, 0.58 * d ], [ 0.014, 0.7 * d ], [ 0.001, 0.72 * d ] ], turn( k, 12, 1.12 * r ) ); if ( g.own % 2 ) { const c: Vec = [ 2.15 * r, 0, 0 ]; disc( g, p.cover, [ [ 1.12 * r, 0.3 * d ], [ 1.12 * r, 0.75 * d ], [ 0.9 * r, 0.95 * d ], [ 0.001, d ] ], c ); box( g, p.metal, [ 0.5 * r, 0.3 * r, 0.05 ], [ 1.25 * r, 0, 0.6 * d ] ); } } },
	/** a rail for a gloved hand, on two feet */
	handrail: { cell: 0.015, grow: ( g, [ w, , d ], p ) => { for ( const e of [ - 1, 1 ] ) box( g, p.metal, [ 0.05, 0.06, d ], [ e * ( w / 2 - 0.05 ), 0, d / 2 ] ); bar( g, p.signal, [ - w / 2, 0, d ], [ w / 2, 0, d ], oblong( - 0.011, 0.011, - 0.019, 0.019 ), Z, { round: 0.008, wear: { worn: 0.6 } } ); } },
	// ---- power and heat
	/** a stiff sheet with rows of cells on it; the back of it gold-brown, a hinge along each end */
	cells: { of: 3, cell: 0.06, grow: ( g, [ w, h ], p ) => {

		const c = 0.13 * Math.max( 1, Math.min( 4, g.cell / 0.05 ) ), nu = Math.max( 1, Math.round( w / c ) ), nv = Math.max( 1, Math.round( h / c ) ), a = w / nu, b = h / nv, e = 0.0035 * Math.max( 1, g.cell / 0.05 );
		box( g, p.back, [ w, h, 0.012 ], [ 0, 0, 0.006 ] );
		// ( a few cells of another making, and none where the wires come together )
		for ( let i = 0; i < nu; i ++ ) for ( let j = 0; j < nv; j ++ ) { const first = g.mesh.surface( p.cells.surface ).count, x = ( i + 0.5 ) * a - w / 2, y = ( j + 0.5 ) * b - h / 2, k = 0.86 + 0.28 * g.rng(); pane( g, p.cells, [ a - 2 * e, b - 2 * e ], ( u, v ) => [ x + u, y + v, 0.0145 ], { fine: b, along: a } ); touched( g.mesh, p.cells.surface, ( q ) => { q.r *= k; q.g *= k; q.b *= k; }, first ); }
		for ( const s of [ - 1, 1 ] ) box( g, p.metal, [ 0.02, h, 0.02 ], [ s * ( w / 2 - 0.004 ), 0, 0.008 ] );

	} },
	'wing box': { cell: 0.06, grow: ( g, [ w, h, d ], p ) => { box( g, p.body, [ w, h, d ], [ 0, 0, d / 2 ], { wear: p.wear } ); for ( let k = 0, n = Math.max( 2, Math.round( h / 0.7 ) ); k <= n; k ++ ) box( g, p.metal, [ w + 0.03, 0.05, d + 0.03 ], [ 0, ( k / n - 0.5 ) * ( h - 0.06 ), d / 2 ] ); } },
	/** a drum that turns: the root of a wing */
	joint: { cell: 0.04, grow: ( g, [ w, , d ], p ) => { const r = w / 2; disc( g, p.metal, [ [ 1.1 * r, 0 ], [ 1.1 * r, 0.1 * d ], [ 0.86 * r, 0.12 * d ], [ 0.86 * r, 0.42 * d ], [ r, 0.44 * d ], [ r, 0.62 * d ], [ 0.7 * r, 0.65 * d ], [ 0.62 * r, d ], [ 0.001, d ] ] ); for ( let k = 0; k < 8; k ++ ) { const q = turn( k, 8, 0.93 * r, 0.27 * d ); box( g, p.dark, [ 0.12 * r, 0.12 * r, 0.26 * d ], q ); } } },
	hinge: { cell: 0.02, grow: ( g, [ w, h, d ], p ) => { rod( g, p.metal, [ [ 0, - h / 2, d / 2 ], [ 0, h / 2, d / 2 ] ], 0.28 * d ); for ( const e of [ - 1, 1 ] ) box( g, p.metal, [ w / 2, 0.8 * h, 0.012 ], [ e * w / 4, 0, d / 2 ] ); } },
	/** a white plate with the pipes in it showing as ribs, one along each edge */
	radiator: { of: 3, cell: 0.06, grow: ( g, [ w, h, d ], p ) => { const n = Math.max( 4, Math.round( h / 0.3 ) ), first = g.mesh.surface( p.body.surface ).count; box( g, p.body, [ w, h, 0.4 * d ], [ 0, 0, 0 ] ); for ( let k = 1; k < n; k ++ ) for ( const s of [ - 1, 1 ] ) box( g, p.body, [ w - 0.12, 0.022, 0.008 ], [ 0, ( k / n - 0.5 ) * h, s * ( 0.2 * d + 0.004 ) ] ); for ( const e of [ - 1, 1 ] ) { rod( g, p.metal, [ [ e * ( w / 2 - 0.03 ), - h / 2, 0 ], [ e * ( w / 2 - 0.03 ), h / 2, 0 ] ], 0.35 * d ); } const o = g.own % 91; touched( g.mesh, p.body.surface, ( q ) => tinted( q, [ 0.5, 0.45, 0.36 ], 0.16 * Math.max( 0, 0.5 + noise3( q.x / 0.6 + o, q.y / 0.5, o ) ) ), first ); } },
	dish: { cell: 0.05, grow: ( g, [ w, , d ], p ) => { const r = w / 2, n = 10, deep = ( q: number ) => 0.62 * d * q * q, line = Array.from( { length: n + 1 }, ( _, k ): Point => { const q = Math.max( 0.02, k / n ); return [ r * q, deep( q ) ]; } ); disc( g, p.second, line.map( ( [ a, z ] ): Point => [ a, z - 0.02 ] ), [ 0, 0, 0 ], r ); disc( g, p.body, [ ...line ].reverse(), [ 0, 0, 0 ], r ); disc( g, p.metal, [ [ r, deep( 1 ) - 0.025 ], [ 1.02 * r, deep( 1 ) - 0.01 ], [ 1.02 * r, deep( 1 ) + 0.01 ], [ r, deep( 1 ) + 0.012 ] ] ); const f: Vec = [ 0, 0, 0.62 * d + 0.62 * r ]; for ( let k = 0; k < 3; k ++ ) rod( g, p.metal, [ turn( k + 0.25, 3, 0.93 * r, deep( 0.93 ) ), f ], 0.012 + 0.006 * r ); disc( g, p.dark, [ [ 0.1 * r + 0.03, - 0.09 ], [ 0.13 * r + 0.03, 0 ], [ 0.1 * r, 0.09 ], [ 0.001, 0.1 ] ], f ); for ( let k = 0; k < 6; k ++ ) bar( g, p.metal, [ 0, 0, - 0.05 ], turn( k, 6, 0.9 * r, deep( 0.9 ) - 0.04 ), oblong( - 0.03, 0.02, - 0.008, 0.008 ), Z ); } },
	// ---- what hangs on a hull
	/** a tank for air or water under its blanket, in two straps on a cradle */
	tank: { of: 2, cell: 0.04, grow: ( g, [ w, h, d ], p ) => { const r = Math.min( h, d ) / 2 - 0.02, z = d - r, half = w / 2 - r, line: Point[] = [ ...Array.from( { length: 6 }, ( _, k ): Point => { const a = Math.PI / 2 * k / 5; return [ Math.max( 0.001, r * Math.sin( a ) ), - half - r * Math.cos( a ) ]; } ), ...Array.from( { length: 6 }, ( _, k ): Point => { const a = Math.PI / 2 * k / 5; return [ Math.max( 0.001, r * Math.cos( a ) ), half + r * Math.sin( a ) ]; } ) ]; body( g, g.own % 2 ? p.body : p.cover, line, [ 0, 0, z ], { up: X, along: Y, ring: ROUND( sides( r, g ) ), wear: p.wear } ); for ( const e of [ - 0.55, 0.55 ] ) { body( g, p.metal, [ [ r + 0.002, - 0.035 ], [ r + 0.012, - 0.035 ], [ r + 0.012, 0.035 ], [ r + 0.002, 0.035 ] ], [ e * ( half + 0.3 * r ), 0, z ], { up: X, along: Y, ring: ROUND( sides( r, g ) ) } ); box( g, p.metal, [ 0.06, 1.5 * r, z ], [ e * ( half + 0.3 * r ), 0, 0.4 * z ] ); } rod( g, p.metal, [ [ half + r, 0, z ], [ half + r + 0.09, 0, z ], [ half + r + 0.09, 0, 0 ] ], 0.014 ); } },
	/** a box of works: a lid with screws, a handle, sockets for its cables */
	box: { of: 4, cell: 0.03, grow: ( g, [ w, h, d ], p ) => { const k = g.own % 4, look = k === 1 ? p.cover : k === 3 ? p.second : p.body; box( g, look, [ w, h, d ], [ 0, 0, d / 2 + 0.015 ], { wear: p.wear } ); box( g, p.metal, [ w + 0.02, h + 0.02, 0.018 ], [ 0, 0, d - 0.02 ] ); lugs( g, p.metal, w + 0.06, h - 0.12 ); if ( k !== 2 ) rod( g, p.signal, [ [ - 0.2 * w, 0.2 * h, d + 0.01 ], [ - 0.2 * w, 0.2 * h, d + 0.06 ], [ 0.2 * w, 0.2 * h, d + 0.06 ], [ 0.2 * w, 0.2 * h, d + 0.01 ] ], 0.011 ); else for ( let i = 0; i < 7; i ++ ) box( g, p.dark, [ 0.8 * w, 0.03, 0.02 ], [ 0, ( i / 6 - 0.5 ) * 0.75 * h, d + 0.02 ] ); for ( let i = 0; i < 3; i ++ ) disc( g, p.dark, [ [ 0.028, d + 0.01 ], [ 0.028, d + 0.05 ], [ 0.001, d + 0.055 ] ], [ ( i - 1 ) * 0.09, - 0.32 * h, 0 ] ); } },
	/** whips and horns that talk to what is near */
	aerial: { of: 3, cell: 0.03, grow: ( g, [ w, , d ], p ) => { disc( g, p.metal, [ [ 0.5 * w, 0 ], [ 0.5 * w, 0.03 ], [ 0.3 * w, 0.05 ], [ 0.12 * w, 0.2 * d ] ] ); if ( g.own % 3 === 2 ) disc( g, p.body, [ [ 0.25 * w, 0.2 * d ], [ 0.42 * w, 0.4 * d ], [ 0.42 * w, 0.8 * d ], [ 0.2 * w, d ], [ 0.001, d ] ] ); else { rod( g, p.body, [ [ 0, 0, 0 ], [ 0, 0, d ] ], 0.012 ); if ( g.own % 3 ) for ( const t of [ 0.55, 0.75, 0.95 ] ) rod( g, p.metal, [ [ - 0.5 * w, 0, t * d ], [ 0.5 * w, 0, t * d ] ], 0.007 ); } } },
	/** a lamp on a bracket with a hood; it looks out and down a little */
	lamp: { cell: 0.03, grow: ( g, [ w, h, d ], p ) => { box( g, p.metal, [ 0.05, 0.05, d ], [ 0, 0, d / 2 ] ); body( g, p.dark, [ [ 0.2 * w, - 0.24 * d ], [ 0.42 * w, - 0.2 * d ], [ 0.5 * w, 0 ], [ 0.47 * w, 0 ], [ 0.4 * w, - 0.15 * d ] ], [ 0, 0, d ], { ...out, squash: h / w } ); body( g, p.lamp, [ [ 0.44 * w, - 0.04 * d ], [ 0.001, - 0.02 * d ] ], [ 0, 0, d ], { ...out, squash: h / w } ); } },
	/** four floodlights on a frame */
	floods: { cell: 0.05, grow: ( g, [ w, h, d ], p ) => { for ( const y of [ 0, h ] ) bar( g, p.metal, [ - w / 2, y, 0.5 * d ], [ w / 2, y, 0.5 * d ], oblong( - 0.04, 0.04, - 0.04, 0.04 ), Z ); const n = Math.max( 2, Math.round( w / 0.55 ) ), m = Math.max( 1, Math.round( h / 0.6 ) ); for ( let i = 0; i < n; i ++ ) for ( let j = 0; j < m; j ++ ) { const at: Vec = [ ( ( i + 0.5 ) / n - 0.5 ) * w, ( j + 0.5 ) / m * h, d ], v: Vec = [ 0, - 0.35, 0.94 ], u: Vec = [ 0, 0.94, 0.35 ]; box( g, p.dark, [ 0.42, 0.34, 0.16 ], at, { up: u } ); box( g, p.lamp, [ 0.36, 0.28, 0.02 ], at.map( ( q, e ) => q + 0.09 * v[ e ] ) as Vec, { up: u } ); } } },
	/** a small engine that turns a ship: four bells on a box */
	jets: { cell: 0.03, grow: ( g, [ w, , d ], p ) => { box( g, p.cover, [ 0.5 * w, 0.5 * w, 0.8 * d ], [ 0, 0, 0.4 * d ] ); for ( let k = 0; k < 4; k ++ ) { const a = turn( k, 4, 1 ), o: Vec = [ a[ 0 ], a[ 1 ], 0 ]; body( g, p.metal, [ [ 0.05 * w, 0 ], [ 0.06 * w, 0.08 * w ], [ 0.14 * w, 0.3 * w ], [ 0.12 * w, 0.3 * w ], [ 0.04 * w, 0.08 * w ] ], [ 0.22 * w * o[ 0 ], 0.22 * w * o[ 1 ], 0.55 * d ], { up: o, along: Z } ); } } },
	/** an engine's bell with its pipes: it opens away from what it is fixed to */
	bell: { cell: 0.04, grow: ( g, [ w, , d ], p ) => { const r = w / 2, n = 12, line: Point[] = [ [ 0.4 * r, 0 ], [ 0.42 * r, 0.12 * d ], [ 0.24 * r, 0.22 * d ], ...Array.from( { length: n }, ( _, k ): Point => { const t = ( k + 1 ) / n; return [ 0.24 * r + 0.76 * r * t ** 0.62, 0.22 * d + 0.78 * d * t ]; } ) ]; disc( g, p.metal, line ); disc( g, p.dark, [ ...line.slice( 2 ) ].reverse().map( ( [ a, z ] ): Point => [ 0.97 * a, z ] ) ); for ( const t of [ 0.45, 0.62, 0.8, 0.99 ] ) { const a = 0.24 * r + 0.76 * r * ( ( t - 0.22 ) / 0.78 ) ** 0.62; disc( g, p.metal, [ [ a, t * d - 0.02 ], [ a + 0.02 + 0.01 * r, t * d ], [ a, t * d + 0.01 ] ] ); } for ( let k = 0; k < 3; k ++ ) { const q = turn( k + 0.2, 3, 0.62 * r ); rod( g, p.bright, [ [ q[ 0 ], q[ 1 ], 0 ], [ q[ 0 ], q[ 1 ], 0.3 * d ], [ 0.5 * q[ 0 ], 0.5 * q[ 1 ], 0.38 * d ] ], 0.05 * r ); } } },
	// ---- on the ground
	/** a flat foot under a leg, with a lip, as wide as the ground is soft; its ball joint in the middle */
	foot: { cell: 0.03, grow: ( g, [ w, , d ], p ) => { const r = w / 2; disc( g, p.cover, [ [ 0.3 * r, 0 ], [ 0.86 * r, 0.02 ], [ r, 0.55 * d ], [ 1.02 * r, 0.56 * d ], [ 1.02 * r, 0.62 * d ], [ 0.96 * r, 0.6 * d ], [ 0.8 * r, 0.24 * d ], [ 0.2 * r, 0.26 * d ] ] ); disc( g, p.metal, [ [ 0.2 * r, 0.2 * d ], [ 0.2 * r, 0.6 * d ], [ 0.12 * r, 0.8 * d ], [ 0.13 * r, 0.95 * d ], [ 0.001, 1.1 * d ] ] ); } },
	/** a runner that is turned up before and behind */
	ski: { cell: 0.06, grow: ( g, [ w, h, d ], p ) => { pane( g, p.body, [ w, h ], ( u, v ) => { const t = Math.abs( u ) / ( w / 2 ); return [ u, v, 0.03 + 0.5 * d * Math.max( 0, ( t - 0.72 ) / 0.28 ) ** 2 ]; }, { thick: 0.05, along: w / 20, fine: h / 3 } ); for ( const y of [ - 0.3, 0.3 ] ) box( g, p.metal, [ 0.62 * w, 0.07, 0.4 * d ], [ 0, y * h, 0.25 * d ] ); box( g, p.metal, [ 0.24 * w, 0.7 * h, 0.2 * d ], [ 0, 0, 0.5 * d ], { wear: p.wear } ); } },
	pad: { cell: 0.06, grow: ( g, [ w, h, d ], p ) => { box( g, p.metal, [ w, h, d ], [ 0, 0, d / 2 ] ); for ( const a of [ - 1, 1 ] ) for ( const b of [ - 1, 1 ] ) disc( g, p.dark, [ [ 0.05 * w, d ], [ 0.05 * w, d + 0.04 ], [ 0.001, d + 0.045 ] ], [ 0.36 * a * w, 0.36 * b * h, 0 ] ); } },
	/** a crate with corners of metal, strapped shut */
	crate: { of: 3, cell: 0.05, grow: ( g, [ w, h, d ], p ) => { box( g, g.own % 3 === 1 ? p.signal : g.own % 3 ? p.second : p.body, [ w, h, d ], [ 0, 0, d / 2 ], { wear: { ...p.wear, worn: 0.6 } } ); for ( const a of [ - 1, 1 ] ) { for ( const b of [ - 1, 1 ] ) box( g, p.metal, [ 0.06, 0.06, d + 0.01 ], [ a * ( w / 2 - 0.02 ), b * ( h / 2 - 0.02 ), d / 2 ] ); box( g, p.dark, [ 0.05, h + 0.02, d + 0.016 ], [ a * 0.26 * w, 0, d / 2 ] ); } } },
	/** a wheel of woven wire with treads, for ground without water */
	tyre: { cell: 0.04, grow: ( g, [ w, , d ], p ) => { const r = w / 2; disc( g, p.metal, [ [ 0.62 * r, 0.1 * d ], [ 0.94 * r, 0.02 * d ], [ r, 0.2 * d ], [ r, 0.8 * d ], [ 0.94 * r, 0.98 * d ], [ 0.62 * r, 0.9 * d ] ] ); disc( g, p.second, [ [ 0.62 * r, 0.12 * d ], [ 0.62 * r, 0.5 * d ], [ 0.2 * r, 0.7 * d ], [ 0.2 * r, 0.95 * d ], [ 0.001, d ] ] ); for ( let k = 0; k < 18; k ++ ) { const q = turn( k, 18, 1.01 * r, d / 2 ), l = Math.hypot( q[ 0 ], q[ 1 ] ), u: Vec = [ q[ 0 ] / l, q[ 1 ] / l, 0 ]; box( g, p.metal, [ 0.03, 0.09 * r, 0.8 * d ], q, { along: u, up: [ - u[ 1 ], u[ 0 ], 0 ] } ); } } },
	/** bottles for gas stood in a frame */
	bottles: { cell: 0.04, grow: ( g, [ w, h, d ], p ) => { const n = Math.max( 2, Math.round( w / 0.3 ) ), m = Math.max( 1, Math.round( h / 0.3 ) ); for ( let i = 0; i < n; i ++ ) for ( let j = 0; j < m; j ++ ) { const r = 0.42 * Math.min( w / n, h / m ), at: Vec = [ ( ( i + 0.5 ) / n - 0.5 ) * w, ( ( j + 0.5 ) / m - 0.5 ) * h, 0 ]; disc( g, i % 3 === 1 ? p.signal : p.body, [ [ r, 0.02 ], [ r, 0.8 * d ], [ 0.7 * r, 0.88 * d ], [ 0.3 * r, 0.92 * d ], [ 0.3 * r, d ], [ 0.001, d ] ], at ); } for ( const z of [ 0.25, 0.7 ] ) for ( const e of [ - 1, 1 ] ) { box( g, p.metal, [ w + 0.05, 0.03, 0.05 ], [ 0, e * h / 2, z * d ] ); box( g, p.metal, [ 0.03, h + 0.05, 0.05 ], [ e * w / 2, 0, z * d ] ); } } },
	/** a sheet riveted over a hole that was mended; `size[ 2 ]` the radius of what it lies on, 0 for flat */
	patch: { of: 3, cell: 0.05, grow: ( g, [ w, h, bend ], p ) => { const on = ( u: number, v: number, o: number ): Vec => { const a = bend ? v / bend : 0; return bend ? [ u, ( bend + o ) * Math.sin( a ), ( bend + o ) * Math.cos( a ) - bend ] : [ u, v, o ]; }; pane( g, [ p.second, p.metal, p.signal ][ g.own % 3 ], [ w, h ], ( u, v ) => on( u, v, 0.012 + 0.003 * noise3( u * 3, v * 3, g.own ) ), { fine: Math.min( 0.12, h / 5 ), along: w / 6 } ); const n = Math.max( 2, Math.round( w / 0.13 ) ), m = Math.max( 2, Math.round( h / 0.13 ) ); for ( let i = 0; i <= n; i ++ ) for ( let j = 0; j <= m; j ++ ) if ( ! i || i === n || ! j || j === m ) box( g, p.metal, [ 0.018, 0.018, 0.012 ], on( ( i / n - 0.5 ) * ( w - 0.05 ), ( j / m - 0.5 ) * ( h - 0.05 ), 0.016 ) ); } },
	/** somebody in a suit, standing, at work with both hands, or afloat ( `which` ). x is the way they look, z their upright, `size[ 2 ]` how tall they are */
	suit: { of: 3, cell: 0.03, grow: ( g, [ , , tall ], p ) => {

		const k = tall / 1.92, s = ( v: Vec ): Vec => [ v[ 0 ] * k, v[ 1 ] * k, v[ 2 ] * k ], limb = ( look: Look, line: readonly Vec[], r: number ) => rod( g, look, line.map( s ), r * k ), afloat = g.own % 3 === 2, busy = g.own % 3 > 0;
		disc( g, p.cover, ( [ [ 0.001, 0.86 ], [ 0.13, 0.865 ], [ 0.19, 0.9 ], [ 0.222, 0.96 ], [ 0.218, 1.03 ], [ 0.216, 1.1 ], [ 0.232, 1.19 ], [ 0.25, 1.28 ], [ 0.259, 1.36 ], [ 0.25, 1.44 ], [ 0.22, 1.5 ], [ 0.17, 1.545 ], [ 0.001, 1.56 ] ] as const ).map( ( [ r, z ] ): Point => [ r * k, z * k ] ), [ 0, 0, 0 ], 0.4 );
		disc( g, p.metal, ( [ [ 0.232, 1.03 ], [ 0.24, 1.045 ], [ 0.24, 1.075 ], [ 0.232, 1.09 ] ] as const ).map( ( [ r, z ] ): Point => [ r * k, z * k ] ) );
		// ( a round helmet, and before it a visor with gold on it )
		const round = ( r: number, z: number, n = 19 ): Point[] => Array.from( { length: n }, ( _, i ): Point => { const a = Math.PI * i / ( n - 1 ); return [ Math.max( 0.001, r * Math.sin( a ) ) * k, ( z - r * Math.cos( a ) ) * k ]; } );
		disc( g, p.body, round( 0.185, 1.7 ), [ 0, 0, 0 ], 0.4 ); disc( g, p.back, round( 0.165, 1.695 ), s( [ 0.052, 0, 0 ] ), 0.4 );
		// ( what keeps them alive on their back, what they read on their breast: boxes with their edges rounded )
		const soft = ( [ w, h, d ]: Vec, at: Vec, r: number ) => body( g, p.body, ( [ [ 0.001, 0 ], [ 0.5 - r, 0 ], [ 0.5 - 0.3 * r, 0.3 * r ], [ 0.5, r ], [ 0.5, 1 - r ], [ 0.5 - 0.3 * r, 1 - 0.3 * r ], [ 0.5 - r, 1 ], [ 0.001, 1 ] ] as const ).map( ( [ a, b ] ): Point => [ a * h * k, b * d * k ] ), s( at ), { ...out, along: Y, squash: w / h, ring: Array.from( { length: 24 }, ( _, i ): Point => { const a = 2 * Math.PI * i / 24, c = Math.cos( a ), q = Math.sin( a ); return [ Math.sign( c ) * Math.abs( c ) ** 0.45, Math.sign( q ) * Math.abs( q ) ** 0.45 ]; } ) } );
		soft( [ 0.24, 0.52, 0.74 ], [ - 0.31, 0, 0.95 ], 0.13 ); soft( [ 0.15, 0.32, 0.25 ], [ 0.27, 0, 1.2 ], 0.16 ); box( g, p.dark, s( [ 0.02, 0.2, 0.1 ] ), s( [ 0.355, 0, 1.36 ] ) );
		/** a length of the suit: it swells a little, and lies in rings where it bends */
		const sleeve = ( look: Look, from: Vec, to: Vec, r0: number, r1: number ) => { const v = to.map( ( q, i ) => q - from[ i ] ) as Vec, long = Math.hypot( ...v ), up = v.map( ( q ) => q / long ) as Vec, n = 22; body( g, look, Array.from( { length: n + 1 }, ( _, i ): Point => { const t = i / n, end = Math.min( t, 1 - t ) * long; return [ Math.max( 0.001, ( r0 + ( r1 - r0 ) * t ) * ( i % n ? 0.9 + 0.1 * Math.min( 1, end / 0.05 ) : 0 ) + ( i % n ? 0.005 * Math.cos( 2 * Math.PI * end / 0.045 ) * Math.max( 0, 1 - end / 0.14 ) : 0 ) ) * k, t * long * k ]; } ), s( from ), { up, along: Math.abs( up[ 1 ] ) > 0.9 ? X : Y, ring: ROUND( 16 ) } ); };
		const ball = ( look: Look, at: Vec, r: number ) => disc( g, look, round( r, 0 ), s( at ) );
		for ( const e of [ - 1, 1 ] ) {

			const hip: Vec = [ 0, 0.115 * e, 0.95 ], knee: Vec = afloat ? [ 0.16, 0.16 * e, 0.52 + 0.05 * e ] : [ 0.05 * e, 0.14 * e, 0.5 ], ankle: Vec = afloat ? [ - 0.06 + 0.06 * e, 0.17 * e, 0.1 ] : [ - 0.02 + 0.07 * e, 0.16 * e, 0.1 ], shoulder: Vec = [ 0, 0.25 * e, 1.45 ], elbow: Vec = busy ? [ 0.2, 0.36 * e, 1.24 ] : [ 0.03, 0.4 * e, 1.16 ], hand: Vec = busy ? [ 0.5, 0.17 * e, 1.34 + 0.06 * e ] : [ 0.17, 0.38 * e, 0.93 ];
			const on = ( a: Vec, b: Vec, t: number ) => a.map( ( q, i ) => q + ( b[ i ] - q ) * t ) as Vec;
			sleeve( p.cover, hip, knee, 0.125, 0.1 ); sleeve( p.cover, knee, ankle, 0.1, 0.092 ); ball( p.cover, knee, 0.1 ); ball( p.cover, hip, 0.12 );
			body( g, p.second, ( [ [ 0.001, 0 ], [ 0.155, 0 ], [ 0.165, 0.02 ], [ 0.16, 0.05 ], [ 0.13, 0.1 ], [ 0.1, 0.17 ], [ 0.085, 0.18 ] ] as const ).map( ( [ r, z ] ): Point => [ r * k, z * k ] ), s( [ ankle[ 0 ] + 0.04, ankle[ 1 ], ankle[ 2 ] - 0.1 ] ), { ...out, squash: 0.48, ring: SQUARE( 0.75, 6 ) } );
			ball( p.cover, shoulder, 0.115 ); sleeve( p.cover, shoulder, elbow, 0.1, 0.085 ); ball( p.cover, elbow, 0.085 ); sleeve( p.cover, elbow, hand, 0.085, 0.07 );
			const reach = on( elbow, hand, 1.28 ), palm = on( elbow, hand, 1.12 ); limb( p.metal, [ on( elbow, hand, 0.95 ), on( elbow, hand, 0.99 ) ], 0.075 ); sleeve( p.second, hand, reach, 0.06, 0.045 ); for ( const f of [ - 1, 0, 1 ] ) limb( p.second, [ on( elbow, hand, 1.2 ), [ reach[ 0 ] + 0.03, reach[ 1 ] + 0.028 * f, reach[ 2 ] - 0.015 ] ], 0.017 ); limb( p.second, [ palm, [ palm[ 0 ] + 0.05, palm[ 1 ] - 0.05 * e, palm[ 2 ] ] ], 0.02 );
			// ( bands of colour, so that one is told from the other )
			limb( p.signal, [ on( shoulder, elbow, 0.5 ), on( shoulder, elbow, 0.62 ) ], 0.1 );

		}

	} },
	/** where a tree stands, by a plain crown on a stem: whoever draws the place puts a grown one there */
	tree: { of: 5, cell: 0.5, grow: ( g, [ w, , d ], p ) => { const tip = g.own % 5 > 2; disc( g, p.dark, [ [ 0.03 * d, 0 ], [ 0.02 * d, 0.5 * d ], [ 0.001, 0.52 * d ] ] ); disc( g, p.cover, ( tip ? [ [ 0.001, 0.12 * d ], [ 0.42 * w, 0.16 * d ], [ 0.3 * w, 0.45 * d ], [ 0.14 * w, 0.76 * d ], [ 0.001, d ] ] : [ [ 0.001, 0.3 * d ], [ 0.36 * w, 0.38 * d ], [ 0.5 * w, 0.58 * d ], [ 0.4 * w, 0.82 * d ], [ 0.18 * w, 0.96 * d ], [ 0.001, d ] ] ) as Point[] ); } },
	/** a stone as it lies about, a little sunk: broken along flat faces, then worn */
	stone: { of: 7, cell: 0.06, grow: ( g, [ w, h, d ], p ) => {

		const o = g.own % 7 * 3.1, cuts = Array.from( { length: 15 }, () => { const z = 2 * g.rng() - 1, a = 2 * Math.PI * g.rng(), q = Math.sqrt( 1 - z * z ); return [ q * Math.cos( a ), q * Math.sin( a ), z, 0.46 + 0.42 * g.rng() ] as const; } ), n = Math.max( 0.012, Math.min( 0.1, g.cell / Math.max( w, 0.1 ) ) );
		pane( g, p.back, [ 1, 1 ], ( u, v ) => { const a = 2 * Math.PI * u, b = Math.PI * 0.998 * v, c: Vec = [ Math.cos( b ) * Math.cos( a ), Math.cos( b ) * Math.sin( a ), Math.sin( b ) ], r = Math.min( 1, ...cuts.map( ( q ) => { const t = q[ 0 ] * c[ 0 ] + q[ 1 ] * c[ 1 ] + q[ 2 ] * c[ 2 ]; return t > 0.01 ? q[ 3 ] / t : 9; } ) ) * ( 1 + 0.05 * noise3( 2.4 * c[ 0 ] + o, 2.4 * c[ 1 ], 2.4 * c[ 2 ] ) + 0.025 * noise3( 7 * c[ 0 ] + o, 7 * c[ 1 ], 7 * c[ 2 ] ) ); return [ c[ 0 ] * r * w / 2, c[ 1 ] * r * h / 2, d * ( 0.3 + 0.7 * c[ 2 ] * r ) ]; }, { fine: n, along: n } );

	} },
	// ---- marks: numbers and stripes, all invented
	/** a number by its digits, `size[ 2 ]` the radius of what it is painted on, 0 for flat */
	number: { of: 1000, cell: 0.05, grow: ( g, [ w, h, bend ], p ) => { const text = String( g.own % 1000 ), n = text.length, one = w / n, k = 0.15 * h; [ ...text ].forEach( ( c, i ) => { const bits = DIGITS[ + c ], x0 = ( i + 0.14 ) * one - w / 2, wide = 0.72 * one; STROKES.forEach( ( [ a, b, a1, b1 ], q ) => { if ( ! ( bits >> ( 6 - q ) & 1 ) ) return; const level = b === b1, at: Point = [ x0 + ( a + a1 ) / 2 * wide, ( ( b + b1 ) / 2 - 0.5 ) * ( h - k ) ]; painted( g, p.dark, level ? wide + 0.6 * k : k, level ? k : ( h - k ) / 2 - 0.25 * k, at, bend ); } ); } ); } },
	/** a band of one colour, or of slanting stripes ( an odd `which` ) */
	stripe: { of: 4, cell: 0.05, grow: ( g, [ w, h, bend ], p ) => { painted( g, p.signal, w, h, [ 0, 0 ], bend ); if ( g.own % 2 ) for ( let x = - w / 2, q = 0.9 * h; x < w / 2 - 0.5 * q; x += 2 * q ) { const l = Math.min( q, w / 2 - x ); pane( g, p.dark, [ l, h ], ( u, v ) => { const s = Math.max( - w / 2, Math.min( w / 2, x + l / 2 + u + 0.5 * v ) ), a = bend ? v / bend : 0; return bend ? [ s, ( bend + 0.003 ) * Math.sin( a ), ( bend + 0.003 ) * Math.cos( a ) - bend ] : [ s, v, 0.003 ]; }, { fine: h / 4, along: l } ); } } },
};
/** The ring a door sits in. */
function frame( g: Grow, p: Palette, r: number ): void {

	disc( g, p.metal, [ [ r - 0.02, - 0.12 ], [ 1.09 * r, - 0.12 ], [ 1.09 * r, 0.02 ], [ 1.05 * r, 0.045 ], [ 0.9 * r, 0.045 ], [ 0.7 * r, 0.02 ], [ 0.69 * r, - 0.02 ] ] );
	for ( let k = 0; k < 16; k ++ ) { const q = turn( k + 0.5, 16, 0.98 * r, 0.05 ), l = Math.hypot( q[ 0 ], q[ 1 ] ), u: Vec = [ q[ 0 ] / l, q[ 1 ] / l, 0 ]; box( g, k % 4 ? p.metal : p.dark, [ 0.08, 0.1, 0.045 ], q, { along: u, up: [ - u[ 1 ], u[ 0 ], 0 ] } ); }

}

/** Puts one in its place. */
export function set( s: Structure, { of, at, along, out: z, size, which = 0 }: Thing, p: Palette, more: Readonly<Record<string, Made>> = {} ): void {

	const made = more[ of ] ?? SPACE_THINGS[ of ];
	if ( ! made ) throw new Error( `nothing here is called "${ of }"` );
	const coarse = coarseOf( s ), tidy = size.map( ( v ) => Math.round( v * 100 ) / 100 ) as Vec, own = which % ( made.of ?? 1 ), up: Vec = [ z[ 1 ] * along[ 2 ] - z[ 2 ] * along[ 1 ], z[ 2 ] * along[ 0 ] - z[ 0 ] * along[ 2 ], z[ 0 ] * along[ 1 ] - z[ 1 ] * along[ 0 ] ];
	s.place( s.kind( of, [ ...tidy, own, keyOf( p ), coarse ], 1, ( mesh ) => made.grow( growing( mesh, own, made.cell * Math.max( 1, coarse ** 0.8 ) ), tidy, p ) ), at, along, up );

}
export type { Made };
