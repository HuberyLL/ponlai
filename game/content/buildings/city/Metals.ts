// Steel and aluminium as a modern city uses them: a bolted joint, sheets rolled into waves, chequer plate and
// grating, panels on a front, a shutter, a fence, a handrail, a scaffold, a seamed roof, bars for concrete.
//
// The mill makes one piece like the next, so the sizes here are fixed. What tells two pieces apart is what
// happened since: a sheet is never quite flat, zinc goes dull, paint goes first from an edge, and rust begins
// at what was cut, drilled or welded and runs down from there. `touched` lays that on a part once it is grown,
// because it depends on where the screws and the laps are.
//
// Tubes, wires and bars are sheets rolled round a line ( `growPipe` ), so that a wire may be woven, a tube bent
// and a bar carry ribs without the cost of asking a lattice.
import type { Carved, Colour, Form, Pane, PartMaterial, TouchedPlace as Place, Placed, Point, Run, DrawnStroke as Stroke, Structure, ThinSheet, Touch, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { arc, bentAt, drawnIn, growCarved, growPane, growPipe, growSheet, runsAt, touched, wayOf } from '../../../../packages/render/building.ts';
import { mulberry32, noise3, smoothstep } from '../../../../packages/render/data.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y, Z, carved, jog, sloping, spot, timber } from '../Laying.ts';
import { METAL, type Mineral, RUST, TONES, box, bright, enamelled, outward, plainSkin, sharp } from '../Making.ts';

type Mesh = Parameters<typeof growSheet>[ 0 ];
type Look = Pick<Carved, 'surface' | 'skin' | 'layers'>;

const lime = COMMON.materials.lime as Mineral;
const MATERIALS: Record<string, PartMaterial> = {
	steel: METAL.steel, enamel: METAL.enamel,
	// zinc in the open air: a grey bloom grows over it that mirrors nothing
	zinc: { ...METAL.steel, grain: { ...METAL.steel.grain, shade: 0.05 }, finish: { shine: 0.5, grain: 0.25, metal: true }, weathering: { ...METAL.steel.weathering, grime: { colour: [ 0.3, 0.305, 0.305 ], open: 0.3, low: 0.2 } } },
	// flakes of aluminium in a smooth lacquer
	silver: { ...METAL.steel, shine: 0.5, grain: { ...METAL.steel.grain, rough: { length: 0.004, high: 0.000004, fall: 0.75 }, pits: [], shade: 0.02, stain: 0 }, finish: { shine: 0.5, grain: 0.05, metal: true } }, timber: COMMON.materials.timber, timberEnd: COMMON.materials.timberEnd,
	concrete: { ...lime, shine: 0.25, weathering: { ...lime.weathering, grime: { colour: [ 0.13, 0.12, 0.105 ], open: 0.2, low: 0.55 }, lichen: { ...lime.weathering.lichen, share: 0 }, moss: 0.3 } },
	// float glass: flat, clear, green only through its edge
	glass: { kind: 'glass', clear: [ 0.34, 0.68, 0.56 ], bends: 1.52, stained: [ 0.87, 0.95, 0.92 ], weathering: { dust: { colour: [ 0.4, 0.38, 0.34 ], open: 0.3, rim: 0.7 } } },
};

// ---- looks

const FRESH = { colour: [ 0.4, 0.4, 0.39 ], share: 0 } as const, EVEN = { face: {}, torn: {}, marks: [], fresh: FRESH } as const;
/** a sheet of a metal or of paint on one; a piece rolled, forged or cut from the solid */
const sheeted = ( look: Look, more: Partial<ThinSheet> = {} ): ThinSheet => ( { ...EVEN, thick: 0.0007, waves: [], fine: 0.0016, ...look, ...more } );
const milled = ( form: Form, look: Look, more: Partial<Carved> = {} ): Carved => ( { ...EVEN, edge: 0.0008, wears: 0.05, fine: 0.001, form, ...look, ...more } );

/** Zinc on steel, bright from the bath or dull after some years. */
const zinced = ( ...of: Parameters<typeof bright> ): Look => ( { ...bright( ...of ), surface: 'zinc' } );
const DULL_ZINC: readonly Colour[] = [ [ 0.33, 0.342, 0.35 ], [ 0.29, 0.3, 0.31 ], [ 0.37, 0.382, 0.39 ] ], INOX: readonly Colour[] = [ [ 0.56, 0.545, 0.52 ], [ 0.53, 0.515, 0.49 ], [ 0.59, 0.575, 0.55 ] ];
const OLD_ZINC = zinced( DULL_ZINC, { gone: 0, rough: 0.5 } );
const STAINLESS = bright( INOX, { gone: 0, rough: 0.25 } ), BLACK = enamelled( [ [ 0.02, 0.02, 0.021 ], [ 0.025, 0.025, 0.025 ] ], { gone: 0, rough: 0.7 } );
/** Grey paint on steel. What has chipped off it is laid on afterwards ( `chipped` ). */
const COATED: Look = enamelled( [ [ 0.25, 0.265, 0.27 ], [ 0.235, 0.25, 0.257 ], [ 0.265, 0.28, 0.285 ] ], { gone: 0, rough: 0.42, thick: 0.0001 } );
const CONCRETE: Omit<Carved, 'form'> = {
	surface: 'concrete', face: { grain: { length: 0.05, high: 0.0006, fall: 0.8, least: 0.002 }, pits: [ { every: 0.024, radius: [ 0.0006, 0.0026 ], deep: 0.6, share: 0.3, crowd: 0.09 } ] }, torn: { grain: { length: 0.012, high: 0.0012, fall: 0.6, least: 0.002 } }, marks: [], fresh: { colour: [ 0.36, 0.35, 0.33 ], share: 0.4 },
	skin: { beds: [ [ 0.33, 0.322, 0.305 ], [ 0.3, 0.293, 0.278 ], [ 0.36, 0.352, 0.335 ] ], band: 40, differ: 0.05, drift: [ 0.22, 0.1 ], mottle: [ [ 0.04, 0.05 ], [ 0.008, 0.06 ] ], grime: { colour: [ 0.11, 0.1, 0.085 ], most: 0.6, from: 0.14 }, edge: 0.08, top: 0, coats: [ { colour: [ [ 0.2, 0.19, 0.17 ], [ 0.15, 0.14, 0.125 ] ], share: 0.3, cover: 0.45, length: 0.12, roughness: 0.92 } ], roughness: [ 0.9, 0.35 ] },
	edge: 0.002, wears: 0.08, chips: { per: 3, deep: [ 0.001, 0.007 ], long: [ 2, 6 ] }, fine: 0.0028,
};

// ---- what is laid on a part once it is grown

/** A bell: 1 in its middle, a third one unit off it. */
const bell = ( ...off: number[] ) => Math.exp( - off.reduce( ( t, d ) => t + d * d, 0 ) );
const clamped = ( v: number ) => Math.max( 0, Math.min( 1, v ) );
const tinted = ( p: Place, c: Colour, k: number, rough = p.rough ): void => {

	p.r += ( c[ 0 ] - p.r ) * k;
	p.g += ( c[ 1 ] - p.g ) * k;
	p.b += ( c[ 2 ] - p.b ) * k;
	p.rough += ( rough - p.rough ) * k;

};
const shaded = ( p: Place, k: number ): void => {

	p.r *= k;
	p.g *= k;
	p.b *= k;

};
/** Waves of three sizes, about - 1 to 1. */
const uneven = ( x: number, y: number, z: number ): number => noise3( x, y, z ) + 0.5 * noise3( 2.1 * x + 7.3, 2.1 * y, 2.1 * z + 3.1 ) + 0.27 * noise3( 4.3 * x, 4.3 * y + 9.7, 4.3 * z );
/** Rust: `much` 0 none, 0.4 a stain on what is still whole, 1 all through. It ends ragged, and it is brown; some weeks old ( `young` 1 ) it is the colour of ochre with dark specks. */
function rusts( p: Place, much: number, own: number, young = 0 ): void {

	if ( much < 0.03 ) return;
	const { x, y, z } = p, e = much + 0.22 * uneven( x / 0.022 + own, y / 0.03, z / 0.022 ) + 0.12 * uneven( x / 0.005, y / 0.005 + own, z / 0.005 ), stain = 0.5 * smoothstep( 0.18, 0.5, e ), full = smoothstep( 0.46, 0.66, e );
	if ( stain <= 0 ) return;
	const t = clamped( 0.36 + 0.42 * uneven( x / 0.03 - own, y / 0.045, z / 0.03 ) + ( 0.3 + 0.25 * young ) * uneven( x / 0.004, y / 0.004, z / 0.004 + own ) - 0.35 * ( much - 0.7 ) * ( 1 - young ) ), dark: Colour = [ 0.068 + 0.022 * young, 0.033 + 0.007 * young, 0.021 ], pale: Colour = [ 0.235 + 0.17 * young, 0.105 + 0.085 * young, 0.044 + 0.016 * young ];
	tinted( p, [ 0.2, 0.118, 0.066 ], stain * ( 1 - full ), 0.8 );
	tinted( p, [ dark[ 0 ] + ( pale[ 0 ] - dark[ 0 ] ) * t, dark[ 1 ] + ( pale[ 1 ] - dark[ 1 ] ) * t, dark[ 2 ] + ( pale[ 2 ] - dark[ 2 ] ) * t ], full, 0.94 );
	p.gone = Math.max( p.gone, full, 0.6 * stain );
	p.lift += 0.00012 * full * ( 0.6 + uneven( x / 0.004, y / 0.004 + own, z / 0.004 ) );

}

/** Paint that has gone from an edge and here and there from a face: first down to the red primer, then to the steel, which rusts. `rim`: how far off the next edge is, metres. */
function chipped( p: Place, own: number, rim: number ): void {

	const { x, y, z } = p, e = 0.46 * smoothstep( 0.009, 0.0005, rim ) + 0.4 * uneven( x / 0.014 + own, y / 0.014, z / 0.014 ) + 0.2 * uneven( x / 0.0042, y / 0.0042 + own, z / 0.0042 ) + 0.42 * noise3( x / 0.24, y / 0.24 + own, z / 0.24 ), primer = smoothstep( 0.64, 0.68, e );
	if ( primer <= 0 ) return;
	tinted( p, [ 0.15, 0.05, 0.034 ], primer, 0.75 );
	p.lift -= 0.0001 * primer;
	rusts( p, 0.95 * smoothstep( 0.78, 0.86, e ), own );

}
/** One of `variants` of a painted piece, its paint chipped; `rim`: how far a place of it lies from the next edge; `more`: what else has happened to it. */
const painted = ( s: Structure, name: string, n: Carved, variants: number, rim: ( p: Place ) => number, more?: Touch ) => s.kind( name, [], variants, ( mesh, k ) => {

	growCarved( mesh, n, k );
	touched( mesh, n.surface, ( p ) => {

		more?.( p );
		chipped( p, k % 77, rim( p ) );

	} );

} );

/** One of `variants` of a zinced piece out in the open: dirt has settled on it, and rust comes through where the zinc was thin. `rust`: how much of it has any, 0 to 1. */
const aged = ( s: Structure, name: string, n: Carved, variants: number, rust = 0.3 ) => s.kind( name, [], variants, ( mesh, k ) => {

	growCarved( mesh, n, k );
	const o = k % 71;
	touched( mesh, n.surface, ( p ) => {

		const { x, y, z } = p;
		tinted( p, [ 0.17, 0.155, 0.13 ], 0.4 * smoothstep( - 0.1, 0.8, uneven( x / 0.05 + o, y / 0.03, z / 0.05 ) ), 0.72 );
		rusts( p, 0.75 * smoothstep( 0.75, - 0.1, 1 - rust - 0.85 * noise3( x / 0.11 + o, y / 0.11, z / 0.11 ) ) + 0.18 * uneven( x / 0.012, y / 0.012 + o, z / 0.012 ), o );

	} );

} );

/** Threads of dirt that rain has drawn down an upright face, 0 to 1. */
const threads = ( x: number, y: number, own: number, broad = 0.012 ): number => smoothstep( 0.05, 0.75, 0.75 * noise3( x / broad + own, y / 0.5, 2.2 ) + 0.45 * noise3( x / broad * 3.1, y / 0.3 + own, 5.1 ) + 0.4 * noise3( x / 0.16, y / 0.4, own ) );

/** Scratches on a face: each a line from here to there with a hand's bend in it. Says how deep in one a place lies, 0 to 1. */
function scratched( seed: number, count: number, [ x0, x1, y0, y1 ]: readonly number[], long: readonly [ number, number ], wide: number, lean: ( chance: number ) => number ): ( x: number, y: number ) => number {

	const rng = mulberry32( seed ), of = Array.from( { length: count }, () => { const l = long[ 0 ] + ( long[ 1 ] - long[ 0 ] ) * rng() ** 2, a = lean( rng() ); return { x: x0 + ( x1 - x0 ) * rng(), y: y0 + ( y1 - y0 ) * rng(), c: Math.cos( a ), s: Math.sin( a ), l, bow: 0.08 * ( rng() - 0.5 ), w: wide * ( 0.5 + 0.8 * rng() ), much: 0.35 + 0.65 * rng() }; } );
	return ( x, y ) => {

		let most = 0;
		for ( const q of of ) {

			const u = ( x - q.x ) * q.c + ( y - q.y ) * q.s, t = u / q.l;
			if ( Math.abs( t ) > 0.5 ) continue;
			const d = Math.abs( ( y - q.y ) * q.c - ( x - q.x ) * q.s - q.bow * q.l * ( 1 - 4 * t * t ) );
			if ( d < q.w ) most = Math.max( most, q.much * ( 1 - d / q.w ) * Math.min( 1, 8 * ( 0.5 - Math.abs( t ) ) ) );

		}
		return most;

	};

}

/** The flowers zinc freezes into on a dipped sheet: which one a place of the flat sheet lies in ( 0 to 1 ), and how far it is to the next, metres. */
function flowered( u: number, v: number, size: number, own: number ): { which: number; rim: number } {

	const a = u / size + own, b = v / size, I = Math.floor( a ), J = Math.floor( b );
	let near = Infinity, next = Infinity, which = 0;
	for ( let j = J - 1; j <= J + 1; j ++ ) for ( let i = I - 1; i <= I + 1; i ++ ) {

		const h = Math.sin( i * 127.1 + j * 311.7 + own * 17.3 ) * 43758.5453, g = Math.sin( i * 269.5 + j * 183.3 + own * 5.1 ) * 43758.5453, d = Math.hypot( i + h - Math.floor( h ) - a, j + g - Math.floor( g ) - b );
		if ( d < near ) {

			next = near;
			near = d;
			which = ( h + g ) * 7.31;
			which -= Math.floor( which );

		} else if ( d < next ) next = d;

	}
	return { which, rim: 0.5 * ( next - near ) * size };

}
/** One flower is pale and the next dark, by how its crystal lies: it mirrors another part of the sky. */
function spangled( p: Place, u: number, v: number, size: number, own: number, much = 1 ): void {

	const { which, rim } = flowered( u + 0.3 * size * noise3( u / size * 1.7, v / size * 1.7, own ), v + 0.3 * size * noise3( u / size * 1.7, v / size * 1.7 + 9, own ), size, own ), turn = 6.283 * which, feather = noise3( ( u * Math.cos( turn ) + v * Math.sin( turn ) ) / 0.0025, ( v * Math.cos( turn ) - u * Math.sin( turn ) ) / 0.02, 9 * which );
	shaded( p, 1 + much * ( 0.3 * ( which - 0.5 ) + 0.16 * feather - 0.05 * smoothstep( 0.0012, 0, rim ) ) );
	p.rough += much * 0.16 * ( ( 3.7 * which ) % 1 - 0.5 );
	p.nx += much * 0.045 * Math.cos( turn );
	p.ny += much * 0.045 * Math.sin( turn );

}

// ---- what is long and thin

const minus = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], dot = ( a: Vec, b: Vec ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ], crossed = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const sized = ( a: Vec, l = 1 ): Vec => { const k = l / ( Math.hypot( ...a ) || 1 ); return [ a[ 0 ] * k, a[ 1 ] * k, a[ 2 ] * k ]; };
/** One of a kind that is told apart by a key: grown once and touched. */
const own = ( s: Structure, name: string, key: ReadonlyArray<number | string>, grow: ( mesh: Mesh, seed: number ) => void ) => s.kind( name, key, 1, grow );
const ORIGIN: Vec = [ 0, 0, 0 ];
/** where the seam of something rolled round a line is put: under it, or on the side away from who looks */
const BELOW: Vec = [ - 0.013, - 1, - 0.017 ], BEHIND: Vec = [ 0, 0, - 1 ];

// ---- bolts and welds

const hexagon = ( across: number ): Point[] => Array.from( { length: 6 }, ( _, k ): Point => { const a = ( k + 0.5 ) * Math.PI / 3, r = across / Math.sqrt( 3 ); return [ r * Math.cos( a ), r * Math.sin( a ) ]; } );
/** What a turner takes off the corners of a hexagon `across` its flats, whose top lies at `top`; `down`: off its lower side. */
const turnedOff = ( across: number, top: number, down = false ): Placed => { const e = down ? - 1 : 1, r = across / 2; return { less: true, turn: [ 0, - Math.PI / 2, 0 ], form: { kind: 'turned', hollow: true, straight: true, line: [ [ top + e * 0.0011, 0.86 * r ], [ top + e * 0.0011, 1.6 * r ], [ top - e * ( 0.45 * r - 0.0011 ), 1.6 * r ] ] } }; };
const washer = ( r: number, thick: number, at = 0 ): Placed => outward( sharp( [ at, 0 ], [ at, r ], [ at + thick, r ], [ at + thick, 0 ] ) );
/** the thread of a bolt: `long` of it from `at`, toward z */
const thread = ( r: number, at: number, long: number, pitch: number ): Placed => ( { turn: [ 0, - Math.PI / 2, 0 ], form: { kind: 'turned', straight: true, line: [ [ at, 0 ], ...Array.from( { length: 2 * Math.round( long / pitch ) }, ( _, k ): Point => [ at + k * pitch / 2, k % 2 ? r : 0.87 * r ] ), [ at + long, 0.8 * r ], [ at + long, 0 ] ] } } );
/** Its head and its washer, or its nut and the end of its thread, standing on a plate toward z: `d` how thick it is, `across` its flats. */
const boltHead = ( d: number, across: number ): Form => { const w = 0.15 * d, h = 0.63 * d; return { kind: 'joined', of: [ washer( 0.92 * d, w ), { form: { kind: 'sawn', straight: true, line: hexagon( across ), thick: h }, at: [ 0, 0, w + h / 2 ], carved: [ { on: 'front', of: [ - 0.17, 0.17 ].flatMap( ( x ): Stroke[] => [ - 0.05, 0.05 ].map( ( y ) => ( { line: arc( x * across, y * across + 0.0004, 0.045 * across, 0, 6.283, 12 ), wide: 0.0006, high: 0.0005 } ) ) ) } ] }, turnedOff( across, w + h ) ] }; };
const boltNut = ( d: number, across: number, out = 0.7 * d ): Form => { const w = 0.15 * d, h = 0.9 * d; return { kind: 'joined', of: [ washer( 0.92 * d, w ), { form: { kind: 'sawn', straight: true, line: hexagon( across ), thick: h }, at: [ 0, 0, w + h / 2 ] }, turnedOff( across, w + h ), turnedOff( across, w, true ), thread( d / 2, w + 0.5 * h, 0.5 * h + out, 0.125 * d ) ] }; };
const BOLT = zinced( DULL_ZINC, { gone: 0, rough: 0.46 } );

/** A seam a welder laid along a line: a bead, its ripples a few millimetres apart, no two quite alike. */
function weld( s: Structure, name: string, n: ThinSheet, points: readonly Vec[], r = 0.0052 ): void {

	const way = wayOf( points, BELOW ), key = points.flat().map( ( v ) => Math.round( 1e4 * v ) / 1e4 );
	s.place( own( s, name, key, ( mesh, seed ) => {

		const o = seed % 97, end = drawnIn( 1, way.long, 0.004 );
		growPipe( mesh, n, way, r, seed, ( u, a ) => { const t = u / 0.0031 + 0.35 * Math.cos( a - 0.8 ) + 0.5 * noise3( u / 0.012, o, 1 ); return r * end( u ) * ( 1 + 0.075 * ( Math.abs( t - Math.floor( t ) - 0.5 ) * 2 ) ** 1.6 - 0.06 + 0.12 * noise3( u / 0.017 + o, 0.4 * Math.cos( a ), 3 ) ); } );

	} ), ORIGIN, X, Y );

}

// ---- the numbers

/** A rolled section: `h` high and `b` broad, its web and its flanges so thick, the corner between them filled. As `run` takes it: across and up. */
function rolled( { h, b, web, flange, fillet }: { h: number; b: number; web: number; flange: number; fillet: number } ): Point[] {

	const B = b / 2, H = h / 2, w = web / 2, f = H - flange, r = fillet, corner = ( x: number, y: number, from: number ) => arc( x * ( w + r ), y * ( f - r ), r, from, from + ( x * y > 0 ? 1 : - 1 ) * Math.PI / 2, 6 );
	return [ [ - B, - H ], [ B, - H ], [ B, - f ], ...corner( 1, - 1, - Math.PI / 2 ).map( ( [ x, y ] ): Point => [ x, y ] ), ...corner( 1, 1, Math.PI ), [ B, f ], [ B, H ], [ - B, H ], [ - B, f ], ...corner( - 1, 1, Math.PI / 2 ), ...corner( - 1, - 1, 0 ), [ - B, - f ] ];

}

const HEB200 = { h: 0.2, b: 0.2, web: 0.009, flange: 0.015, fillet: 0.018 } as const, IPE240 = { h: 0.24, b: 0.12, web: 0.0062, flange: 0.0098, fillet: 0.015 } as const;
const JOINT = {
	heb: HEB200, ipe: IPE240, plate: [ 0.015, 0.37, 0.15 ] as Vec, bolts: { up: [ 0.15, 0.072 ], out: 0.042 },
	column: milled( { kind: 'run', straight: true, line: rolled( HEB200 ), long: 1.5 }, COATED, { edge: 0.0016, fine: 0.0018, warped: { length: 0.4, high: 0.0005 } } ),
	beam: milled( { kind: 'run', straight: true, line: rolled( IPE240 ), long: 0.95 }, COATED, { edge: 0.0014, fine: 0.0016, warped: { length: 0.4, high: 0.0005 } } ),
	endPlate: milled( { kind: 'box', size: [ 0.015, 0.37, 0.15 ] }, COATED, { edge: 0.0011, fine: 0.0014 } ),
	stiffener: milled( { kind: 'sawn', straight: true, thick: 0.01, line: [ [ - 0.085, 0.0955 ], [ - 0.085, 0.018 ], [ - 0.067, 0 ], [ 0.067, 0 ], [ 0.085, 0.018 ], [ 0.085, 0.0955 ] ] }, COATED, { fine: 0.0014 } ),
	head: milled( boltHead( 0.02, 0.03 ), BOLT, { edge: 0.0006, fine: 0.0007 } ), nut: milled( boltNut( 0.02, 0.03 ), BOLT, { edge: 0.0005, fine: 0.0007 } ),
	bead: sheeted( COATED, { thick: 0, fine: 0.0007 } ),
};

const WAVED = {
	wave: 0.076, deep: 0.018, high: 1.24,
	sheet: sheeted( zinced( [ [ 0.5, 0.515, 0.53 ], [ 0.47, 0.485, 0.5 ], [ 0.53, 0.545, 0.56 ] ], { gone: 0, rough: 0.4 } ), { thick: 0.0005, fine: 0.0014, along: 0.0022, waves: [ { long: 0.5, wide: 0.16, high: 0.0007 }, { long: 0.12, wide: 0.05, high: 0.00025 } ] } ),
	old: sheeted( zinced( DULL_ZINC, { gone: 0, rough: 0.55 } ), { thick: 0.0005, fine: 0.0014, along: 0.0022, waves: [ { long: 0.4, wide: 0.13, high: 0.0011 }, { long: 0.1, wide: 0.05, high: 0.0004 } ] } ),
	// a self-drilling screw with its rubber, and the old nail with a head like an umbrella
	rubber: milled( { kind: 'turned', line: [ [ 0, 0 ], ...sharp( [ 0, 0.0082 ] ), [ 0.0016, 0.0086 ], ...sharp( [ 0.0026, 0.0078 ], [ 0.0026, 0 ] ) ] }, BLACK, { fine: 0.0006, edge: 0.0004 } ),
	screw: milled( { kind: 'joined', of: [ outward( [ [ 0.0022, 0 ], ...sharp( [ 0.0022, 0.0079 ] ), [ 0.0032, 0.0077 ], [ 0.0038, 0.0055 ], ...sharp( [ 0.0038, 0 ] ) ] ), { form: { kind: 'sawn', straight: true, line: hexagon( 0.008 ), thick: 0.0045 }, at: [ 0, 0, 0.0058 ] } ] }, bright( TONES.zinc, { gone: 0.02, rough: 0.35 } ), { fine: 0.0005, edge: 0.0004 } ),
	nail: milled( { kind: 'turned', line: [ [ - 0.001, 0 ], ...sharp( [ - 0.001, 0.0105 ] ), [ 0.001, 0.0104 ], [ 0.0042, 0.0072 ], [ 0.006, 0.003 ], [ 0.0062, 0 ] ] }, bright( DULL_ZINC, { gone: 0.62, flake: 0.004, length: 0.03, rough: 0.6 } ), { fine: 0.0006 } ),
	rail: milled( { kind: 'box', size: [ 1.5, 0.05, 0.05 ] }, enamelled( [ [ 0.16, 0.05, 0.03 ], [ 0.14, 0.045, 0.028 ] ], { gone: 0.3, rough: 0.75 } ), { fine: 0.003 } ),
};
const TREAD = {
	// lens: how long and broad one of its raised marks is, how high, and how far from one to the next
	lens: { long: 0.031, wide: 0.0082, high: 0.0018, apart: 0.0235 }, size: [ 0.72, 0.86 ] as const,
	steel: sheeted( bright( [ [ 0.36, 0.355, 0.35 ], [ 0.33, 0.326, 0.32 ], [ 0.39, 0.384, 0.378 ] ], { gone: 0, rough: 0.46 } ), { thick: 0.005, fine: 0.0009, waves: [ { long: 0.4, wide: 0.4, high: 0.0012 } ] } ),
	paint: sheeted( enamelled( [ [ 0.105, 0.105, 0.1 ], [ 0.095, 0.095, 0.091 ] ], { gone: 0, rough: 0.4 } ), { thick: 0.005, fine: 0.0009, waves: [ { long: 0.4, wide: 0.4, high: 0.001 } ] } ),
	angle: milled( { kind: 'run', straight: true, long: 1.44, line: [ [ - 0.025, - 0.05 ], [ - 0.02, - 0.05 ], [ - 0.02, - 0.005 ], [ 0.025, - 0.005 ], [ 0.025, 0 ], [ - 0.025, 0 ] ] }, COATED, { fine: 0.002 } ),
	screw: milled( { kind: 'turned', line: sharp( [ - 0.003, 0 ], [ - 0.003, 0.0088 ], [ - 0.0003, 0.0092 ], [ - 0.0003, 0.0034 ], [ - 0.0022, 0.0032 ], [ - 0.0022, 0 ] ) }, bright( TONES.steel, { gone: 0.1, rough: 0.42 } ), { fine: 0.0006, edge: 0.0003 } ),
};

const GRATE = {
	bar: { high: 0.03, thick: 0.003, apart: 0.0343 }, rod: { half: 0.0027, apart: 0.1016, turn: 0.032 }, across: 29, deep: 0.62,
	bearing: milled( { kind: 'box', size: [ 0.62, 0.03, 0.003 ] }, OLD_ZINC, { fine: 0.0014, edge: 0.0007, warped: { length: 0.2, high: 0.0005 } } ),
	twisted: sheeted( OLD_ZINC, { thick: 0, fine: 0.0009, along: 0.0012 } ),
	band: milled( { kind: 'box', size: [ 1, 0.03, 0.005 ] }, OLD_ZINC, { fine: 0.0014, edge: 0.0008 } ),
	seat: milled( { kind: 'run', straight: true, long: 1.008, line: [ [ - 0.004, - 0.036 ], [ 0.03, - 0.036 ], [ 0.03, - 0.032 ], [ 0, - 0.032 ], [ 0, 0.002 ], [ - 0.004, 0.002 ] ] }, OLD_ZINC, { fine: 0.0018 } ),
	kerb: { ...CONCRETE, form: { kind: 'box', size: [ 1.33, 0.34, 0.16 ] } } as Carved, cheek: { ...CONCRETE, form: { kind: 'box', size: [ 0.644, 0.34, 0.16 ] } } as Carved,
	pit: { ...CONCRETE, skin: { ...CONCRETE.skin, beds: [ [ 0.02, 0.017, 0.014 ], [ 0.028, 0.024, 0.019 ] ] }, form: { kind: 'box', size: [ 1.2, 0.04, 0.8 ] }, fine: 0.006 } as Carved,
	leaf: sheeted( enamelled( [ [ 0.2, 0.11, 0.045 ], [ 0.26, 0.17, 0.06 ] ], { gone: 0, rough: 0.7 } ), { thick: 0.0003, fine: 0.0012 } ),
};

/** A coil lacquered in the works: one colour from end to end, no stains of its own. */
const SILVER: Look = { surface: 'silver', skin: RUST, layers: [ { thick: 0.00002, off: { share: 0, flake: 0.01, length: 0.1 }, skin: { ...plainSkin( [ [ 0.6, 0.612, 0.625 ], [ 0.59, 0.602, 0.615 ] ], { drift: [ 0.5, 0.012 ], mottle: [] } ), grime: { colour: [ 0.2, 0.19, 0.17 ], most: 0.2, from: 0.3 }, roughness: [ 0.1, 0.1 ] } } ] };
const CASSETTE = {
	joint: 0.014, fold: 0.03, bend: 0.0026, bulge: 0.0016, columns: [ 0.8, 0.6 ], rows: [ 0.5, 0.42, 0.34 ],
	panel: sheeted( SILVER, { thick: 0.003, fine: 0.0021, waves: [ { long: 0.3, wide: 0.2, high: 0.00042 }, { long: 0.1, wide: 0.09, high: 0.00006 } ] } ),
	behind: milled( { kind: 'box', size: [ 1.36, 1.24, 0.02 ] }, BLACK, { fine: 0.006 } ),
	rail: milled( { kind: 'run', straight: true, long: 1.24, line: [ [ - 0.02, - 0.018 ], [ - 0.008, - 0.018 ], [ - 0.008, 0.012 ], [ 0.008, 0.012 ], [ 0.008, - 0.018 ], [ 0.02, - 0.018 ], [ 0.02, - 0.022 ], [ - 0.02, - 0.022 ] ].map( ( [ a, b ] ): Point => [ b, a ] ) }, bright( TONES.aluminium, { gone: 0, rough: 0.4 } ), { fine: 0.0025 } ),
	rivet: milled( { kind: 'turned', line: [ [ 0, 0 ], ...sharp( [ 0, 0.0048 ] ), [ 0.0008, 0.0046 ], [ 0.0014, 0.003 ], [ 0.0014, 0 ] ] }, bright( TONES.aluminium, { gone: 0, rough: 0.35 } ), { fine: 0.0005 } ),
};

const POWDERED = enamelled( [ [ 0.42, 0.4, 0.36 ], [ 0.4, 0.38, 0.345 ] ], { gone: 0, rough: 0.5 } );
const SCREEN = {
	hole: 0.02, apart: 0.03, margin: 0.036, fold: 0.03, size: [ 0.66, 1.2 ] as const,
	plate: sheeted( POWDERED, { thick: 0.002, fine: 0.0011, waves: [ { long: 0.5, wide: 0.3, high: 0.0012 } ] } ),
	post: milled( { kind: 'joined', of: [ { form: { kind: 'box', size: [ 1.36, 0.05, 0.05 ] } } ] }, OLD_ZINC, { edge: 0.003, fine: 0.002 } ),
	screw: milled( { kind: 'joined', of: [ outward( [ [ 0, 0 ], ...sharp( [ 0, 0.0065 ] ), [ 0.0016, 0.0062 ], [ 0.0034, 0.0045 ], ...sharp( [ 0.004, 0 ] ) ] ), { form: { kind: 'sawn', straight: true, line: hexagon( 0.005 ), thick: 0.006 }, at: [ 0, 0, 0.0045 ], less: true } ] }, bright( TONES.steel, { gone: 0.02, rough: 0.3 } ), { fine: 0.0005, edge: 0.0003 } ),
};

const CURTAIN = {
	slat: 0.0755, count: 15, wide: 1.26,
	sheet: sheeted( enamelled( [ [ 0.085, 0.165, 0.18 ], [ 0.078, 0.155, 0.17 ], [ 0.092, 0.175, 0.19 ] ], { gone: 0, rough: 0.42 } ), { thick: 0.0009, fine: 0.0013, along: 0.0018, waves: [ { long: 0.3, wide: 0.06, high: 0.0005 } ] } ),
	guide: milled( { kind: 'run', straight: true, long: 1.3, line: [ [ - 0.034, - 0.03 ], [ 0.034, - 0.03 ], [ 0.034, 0.03 ], [ 0.026, 0.03 ], [ 0.026, 0.032 ], [ 0.036, 0.032 ], [ 0.036, - 0.032 ], [ - 0.036, - 0.032 ], [ - 0.036, 0.032 ], [ - 0.026, 0.032 ], [ - 0.026, 0.03 ], [ - 0.034, 0.03 ] ].map( ( [ a, b ] ): Point => [ a, b ] ) }, OLD_ZINC, { fine: 0.0014, edge: 0.0006 } ),
	bottom: milled( { kind: 'run', straight: true, long: 1.25, line: [ [ - 0.012, 0 ], [ 0.014, 0 ], [ 0.014, 0.012 ], [ 0.007, 0.014 ], [ 0.007, 0.082 ], [ 0.004, 0.088 ], [ - 0.004, 0.088 ], [ - 0.004, 0.014 ], [ - 0.012, 0.012 ] ] }, bright( TONES.aluminium, { gone: 0, rough: 0.42 } ), { fine: 0.0016 } ),
	foot: milled( { kind: 'run', long: 1.25, line: [ ...sharp( [ - 0.011, 0.014 ] ), [ - 0.013, 0.004 ], [ 0, 0 ], [ 0.014, 0.004 ], ...sharp( [ 0.012, 0.014 ] ) ] }, BLACK, { fine: 0.002 } ),
	lock: milled( { kind: 'joined', of: [ { form: { kind: 'sawn', thick: 0.003, line: [ ...sharp( [ - 0.055, - 0.024 ], [ 0.055, - 0.024 ], [ 0.055, 0.024 ], [ - 0.055, 0.024 ] ) ] }, at: [ 0, 0, 0.0015 ] }, outward( [ [ 0.002, 0 ], ...sharp( [ 0.002, 0.0145 ], [ 0.008, 0.0135 ] ), ...sharp( [ 0.008, 0.0088 ], [ 0.0065, 0.0086 ], [ 0.0065, 0 ] ) ] ), box( [ 0.0018, 0.0085, 0.006 ], [ 0, 0, 0.0075 ], true ), ...[ - 1, 1 ].map( ( e ) => outward( [ [ 0.002, 0 ], ...sharp( [ 0.002, 0.0042 ] ), [ 0.0042, 0.003 ], [ 0.0046, 0 ] ], [ e * 0.045, 0, 0 ] ) ) ] }, STAINLESS, { fine: 0.0006, edge: 0.0006 } ),
	pull: milled( { kind: 'joined', soft: 0.001, of: [ { form: { kind: 'limb', line: [ [ - 0.05, 0, 0, 0.0045 ], [ - 0.05, 0, 0.02, 0.0045 ], [ - 0.038, 0, 0.03, 0.0045 ], [ 0.038, 0, 0.03, 0.0045 ], [ 0.05, 0, 0.02, 0.0045 ], [ 0.05, 0, 0, 0.0045 ] ] } }, { form: { kind: 'box', size: [ 0.024, 0.022, 0.003 ] }, at: [ - 0.055, 0, 0.001 ] }, { form: { kind: 'box', size: [ 0.024, 0.022, 0.003 ] }, at: [ 0.055, 0, 0.001 ] } ] }, bright( TONES.steel, { gone: 0.12, rough: 0.38 } ), { fine: 0.0008 } ),
	sill: { ...CONCRETE, form: { kind: 'box', size: [ 1.62, 0.1, 0.36 ] } } as Carved, lintel: { ...CONCRETE, form: { kind: 'box', size: [ 1.254, 0.16, 0.05 ] } } as Carved, jamb: { ...CONCRETE, form: { kind: 'box', size: [ 0.13, 1.32, 0.2 ] } } as Carved,
	dark: milled( { kind: 'box', size: [ 1.3, 1.3, 0.01 ] }, BLACK, { fine: 0.008 } ),
};

const FENCE = {
	eye: 0.05, wire: 0.0015, high: 24, across: 40, post: 0.03,
	strand: sheeted( zinced( DULL_ZINC, { gone: 0, rough: 0.46 } ), { thick: 0, fine: 0.0009, along: 0.0014 } ),
	tube: sheeted( OLD_ZINC, { thick: 0.0028, fine: 0.0016, along: 0.0024 } ),
	cap: milled( { kind: 'turned', line: [ [ - 0.014, 0 ], ...sharp( [ - 0.014, 0.0322 ], [ 0.001, 0.0322 ] ), [ 0.007, 0.028 ], [ 0.012, 0.015 ], [ 0.0135, 0 ] ] }, OLD_ZINC, { fine: 0.0012 } ),
	band: milled( { kind: 'joined', soft: 0.001, of: [ { form: { kind: 'turned', hollow: true, straight: true, line: [ [ - 0.011, 0.0303 ], [ 0.011, 0.0303 ], [ 0.011, 0.0325 ], [ - 0.011, 0.0325 ] ] }, turn: [ 0, 0, Math.PI / 2 ] }, box( [ 0.03, 0.022, 0.0022 ], [ 0.043, 0, 0.0052 ] ), box( [ 0.03, 0.022, 0.0022 ], [ 0.043, 0, - 0.0052 ] ), { form: { kind: 'sawn', straight: true, line: hexagon( 0.013 ), thick: 0.006 }, at: [ 0.041, 0, 0.0095 ] }, { form: { kind: 'limb', line: [ [ 0.041, 0, - 0.014, 0.004 ], [ 0.041, 0, 0.0145, 0.004 ] ] } } ] }, OLD_ZINC, { fine: 0.0009 } ),
	stretcher: milled( { kind: 'box', size: [ 0.9, 0.016, 0.0048 ] }, OLD_ZINC, { fine: 0.0014 } ),
};

const RAIL = {
	tube: 0.0212, rod: 0.006, high: 1.05, posts: [ - 0.62, 0.1, 0.7 ], elbow: 0.05,
	pipe: sheeted( STAINLESS, { thick: 0, fine: 0.0009, along: 0.0014 } ),
	flange: milled( { kind: 'turned', line: [ [ 0, 0 ], ...sharp( [ 0, 0.052 ] ), [ 0.0055, 0.0515 ], [ 0.012, 0.044 ], [ 0.0165, 0.03 ], [ 0.018, 0.0218 ], ...sharp( [ 0.018, 0 ] ) ] }, STAINLESS, { fine: 0.0009 } ),
	top: milled( { kind: 'joined', soft: 0.0015, of: [ { form: { kind: 'turned', line: [ [ - 0.004, 0 ], ...sharp( [ - 0.004, 0.0214 ] ), [ 0.003, 0.021 ], [ 0.0085, 0.015 ], [ 0.0105, 0.007 ], [ 0.034, 0.007 ], ...sharp( [ 0.034, 0 ] ) ] }, turn: [ 0, 0, Math.PI / 2 ] }, { form: { kind: 'run', long: 0.07, line: arc( 0, 0.0552, 0.0212, - Math.PI / 2 - 0.75, - Math.PI / 2 + 0.75, 8 ).concat( arc( 0, 0.0552, 0.0242, - Math.PI / 2 + 0.75, - Math.PI / 2 - 0.75, 8 ) ).flatMap( ( p, k ) => k % 9 === 0 || k % 9 === 8 ? [ p, p ] : [ p ] ) } } ] }, STAINLESS, { fine: 0.0008 } ),
	clamp: milled( { kind: 'joined', soft: 0.001, of: [ { form: { kind: 'sawn', thick: 0.026, line: [ ...sharp( [ 0, - 0.022 ], [ 0.024, - 0.022 ] ), [ 0.04, - 0.0155 ], [ 0.046, 0 ], [ 0.04, 0.0155 ], ...sharp( [ 0.024, 0.022 ], [ 0, 0.022 ] ) ] } }, box( [ 0.05, 0.06, 0.0125 ], [ 0.037, 0, 0 ], true ), ...[ outward( sharp( [ 0.0115, 0 ], [ 0.0115, 0.0048 ], [ 0.016, 0.0048 ], [ 0.016, 0 ] ), [ 0.027, 0, 0 ], { less: true } ) ] ] }, STAINLESS, { fine: 0.0008, edge: 0.0012 } ),
	collar: milled( { kind: 'turned', line: [ [ - 0.001, 0 ], ...sharp( [ - 0.001, 0.0105 ], [ 0.004, 0.0105 ] ), [ 0.0085, 0.0085 ], ...sharp( [ 0.0095, 0 ] ) ] }, STAINLESS, { fine: 0.0007 } ),
	plug: milled( { kind: 'turned', line: [ [ - 0.002, 0 ], ...sharp( [ - 0.002, 0.0213 ] ), [ 0.002, 0.0208 ], [ 0.0052, 0.0155 ], [ 0.0065, 0 ] ] }, STAINLESS, { fine: 0.0008 } ),
	pane: { surface: 'glass', thick: 0.01, waves: [ { apart: 0.4, long: 2, high: 0.00002 } ], bubbles: { per: 0, long: [ 0.001, 0.002 ], slim: 3 }, rim: 0.02, fine: 0.006 } as Pane,
	floor: { ...CONCRETE, form: { kind: 'box', size: [ 1.72, 0.1, 0.42 ] } } as Carved,
};

/** Half a coupler: a saddle and a cap round a tube that lies along x, hinged below and drawn together above by a bolt whose nut looks toward z. */
const CLASP: readonly Placed[] = [
	{ form: { kind: 'turned', line: sharp( [ - 0.023, 0 ], [ - 0.023, 0.0296 ], [ - 0.015, 0.0312 ], [ 0.015, 0.0312 ], [ 0.023, 0.0296 ], [ 0.023, 0 ] ) } },
	box( [ 0.036, 0.034, 0.012 ], [ 0, 0, - 0.0285 ] ), box( [ 0.034, 0.026, 0.0075 ], [ 0, 0.039, - 0.0085 ] ), box( [ 0.034, 0.026, 0.0075 ], [ 0, 0.039, 0.0085 ] ),
	{ form: { kind: 'limb', line: [ [ - 0.022, - 0.0355, 0, 0.0075 ], [ 0.022, - 0.0355, 0, 0.0075 ] ] } }, { form: { kind: 'limb', line: [ [ - 0.0265, - 0.0355, 0, 0.0036 ], [ 0.0265, - 0.0355, 0, 0.0036 ] ] } },
	box( [ 0.06, 0.05, 0.0085 ], [ 0, 0.05, 0 ], true ), { form: { kind: 'turned', line: sharp( [ - 0.03, 0 ], [ - 0.03, 0.0243 ], [ 0.03, 0.0243 ], [ 0.03, 0 ] ) }, less: true },
	{ form: { kind: 'limb', line: [ [ 0, 0.043, - 0.017, 0.0062 ], [ 0, 0.043, 0.03, 0.0062 ] ] } }, { form: { kind: 'limb', line: [ [ - 0.012, 0.043, - 0.017, 0.0062 ], [ 0.012, 0.043, - 0.017, 0.0062 ] ] } },
	outward( sharp( [ 0.0118, 0 ], [ 0.0118, 0.0155 ], [ 0.0142, 0.0148 ], [ 0.0142, 0 ] ), [ 0, 0.043, 0 ] ), { form: { kind: 'sawn', straight: true, line: hexagon( 0.022 ), thick: 0.0125 }, at: [ 0, 0.043, 0.02 ], turn: [ 0, 0, 0.3 ] }, { ...thread( 0.0066, 0.026, 0.022, 0.00175 ), at: [ 0, 0.043, 0 ] },
];
const coupler = ( angle: number ): Form => ( { kind: 'joined', soft: 0.0016, of: [ { form: { kind: 'joined', soft: 0.0012, of: CLASP }, at: [ 0, 0, 0.0335 ] }, { form: { kind: 'joined', soft: 0.0012, of: CLASP }, at: [ 0, 0, - 0.0335 ], turn: [ 0, Math.PI, angle ] } ] } );
const FORGED = zinced( [ [ 0.3, 0.3, 0.29 ], [ 0.26, 0.26, 0.252 ], [ 0.34, 0.34, 0.33 ] ], { gone: 0, rough: 0.55 } );
const STAGE = {
	tube: 0.02415, wall: 0.004, brace: 0.9, gap: 0.067,
	pipe: sheeted( zinced( DULL_ZINC, { gone: 0, rough: 0.55 } ), { thick: 0.004, fine: 0.0013, along: 0.0019, waves: [ { long: 0.1, wide: 0.05, high: 0.00015 } ] } ),
	right: milled( coupler( Math.PI / 2 ), FORGED, { edge: 0.0009, fine: 0.0009 } ), swivel: milled( coupler( Math.PI + 0.9 ), FORGED, { edge: 0.0009, fine: 0.0009 } ),
	plate: milled( { kind: 'joined', soft: 0.003, of: [ { form: { kind: 'box', size: [ 0.15, 0.006, 0.15 ] } }, { form: { kind: 'turned', line: sharp( [ 0, 0 ], [ 0, 0.0185 ], [ 0.09, 0.0185 ], [ 0.09, 0 ] ) }, turn: [ 0, 0, Math.PI / 2 ] }, ...[ - 1, 1 ].map( ( e ) => outward( sharp( [ - 0.01, 0 ], [ - 0.01, 0.005 ], [ 0.01, 0.005 ], [ 0.01, 0 ] ), [ e * 0.052, 0, e * 0.052 ], { turn: [ Math.PI / 2, 0, Math.PI / 2 ], less: true } ) ) ] }, FORGED, { fine: 0.0012 } ),
	sole: { ...COMMON.plank, size: [ 0.95, 0.038, 0.225 ] } as typeof COMMON.plank,
};

const PATINA: readonly Colour[] = [ [ 0.262, 0.27, 0.276 ], [ 0.242, 0.25, 0.256 ], [ 0.282, 0.29, 0.296 ] ];
const SEAMED = {
	apart: 0.44, high: 0.025, long: 1.15, pitch: 0.4, drop: 0.032,
	pan: sheeted( zinced( PATINA, { gone: 0, rough: 0.36 } ), { thick: 0.0007, fine: 0.0017, along: 0.0017, waves: [ { long: 0.34, wide: 0.15, high: 0.0017 }, { long: 0.12, wide: 0.1, high: 0.00022 } ] } ),
	seam: sheeted( zinced( PATINA, { gone: 0, rough: 0.42 } ), { thick: 0.0011, fine: 0.0009, along: 0.0022, waves: [ { long: 0.13, wide: 0.05, high: 0.0006 } ] } ),
	deck: { ...COMMON.plank, size: [ 1.36, 0.024, 0.16 ] } as typeof COMMON.plank,
	fascia: milled( { kind: 'box', size: [ 1.4, 0.15, 0.022 ] }, enamelled( [ [ 0.6, 0.59, 0.55 ], [ 0.57, 0.56, 0.52 ] ], { gone: 0, rough: 0.5 } ), { fine: 0.0028, edge: 0.002 } ),
};

const MILL = bright( [ [ 0.075, 0.08, 0.088 ], [ 0.062, 0.066, 0.074 ], [ 0.09, 0.094, 0.1 ] ], { gone: 0, rough: 0.46 } );
const BARS = {
	// how thick inside its ribs, how high those stand, how far from one to the next
	thick: { core: 0.0077, rib: 0.0015, spine: 0.0017, apart: 0.01 }, thin: { core: 0.00575, rib: 0.0012, spine: 0.0014, apart: 0.008 }, grid: 0.15,
	steel: sheeted( MILL, { thick: 0, fine: 0.0009, along: 0.0009 } ), wire: sheeted( bright( [ [ 0.07, 0.066, 0.062 ], [ 0.09, 0.083, 0.077 ] ], { gone: 0.15, flake: 0.003, length: 0.02, rough: 0.5 } ), { thick: 0, fine: 0.0005, along: 0.0009 } ),
	block: { ...CONCRETE, form: { kind: 'box', size: [ 0.045, 0.03, 0.045 ] }, fine: 0.0014 } as Carved, floor: { ...CONCRETE, form: { kind: 'box', size: [ 1.7, 0.05, 1.3 ] }, chips: undefined, fine: 0.0034 } as Carved,
};

export const CITY_METALS = { materials: MATERIALS, joint: JOINT, waved: WAVED, tread: TREAD, grate: GRATE, cassette: CASSETTE, screen: SCREEN, curtain: CURTAIN, fence: FENCE, rail: RAIL, stage: STAGE, seamed: SEAMED, bars: BARS };

// ---- the pieces to look at

/** Brushed with a band along its length: its light is drawn out across it, and hands have left dull places on it. */
function brushed( p: Place, axis: 0 | 1, own: number, handled = 0 ): void {

	const along = axis ? p.y : p.x, l = axis ? [ 1100, 14, 1100 ] : [ 14, 1100, 1100 ], q = noise3( p.x * l[ 0 ] + own, p.y * l[ 1 ], p.z * l[ 2 ] ) + 0.6 * noise3( p.x * l[ 0 ] * 0.45, p.y * l[ 1 ] * 0.5 + own, p.z * l[ 2 ] * 0.45 );
	shaded( p, 1 + 0.07 * q );
	const t: Vec = axis ? [ 0, 1, 0 ] : [ 1, 0, 0 ], e = crossed( t, [ p.nx, p.ny, p.nz ] ), k = 0.07 * q;
	p.nx += k * e[ 0 ];
	p.ny += k * e[ 1 ];
	p.nz += k * e[ 2 ];
	const hand = handled * smoothstep( 0.05, 0.6, uneven( along / 0.035 + own, p.z / 0.02, p.y / 0.02 ) + 0.4 * noise3( along / 0.3, own, 2 ) );
	p.rough += 0.17 * hand;
	shaded( p, 1 - 0.1 * hand );

}
/** What a weld leaves on stainless steel within a finger's breadth: straw, then brown, then blue. `d`: how far off it is, metres. */
function burnished( p: Place, d: number ): void {

	const t = Math.abs( d ) / 0.011;
	if ( t > 1 ) return;
	const c: Colour = t < 0.35 ? [ 0.24, 0.25, 0.3 ] : t < 0.65 ? [ 0.36, 0.25, 0.17 ] : [ 0.53, 0.45, 0.33 ];
	tinted( p, c, 0.5 * ( 1 - t * t ) );

}

export const CITY_METAL_SAMPLES: Readonly<Record<string, Sample<typeof CITY_METALS>>> = {
	steeljoint: ( build, { joint: n }, seed ) => {

		const s = build.structure( { age: 0.3, damp: 0.02 }, seed ), x = - 0.26, y = 0.62, face = x + n.heb.h / 2, plate = face + n.plate[ 0 ], half = n.ipe.h / 2, runs: Run[] = [];
		for ( const e of [ 1, - 1 ] ) for ( const up of n.bolts.up ) runs.push( { at: [ e * up, 0 ], long: 0.05 + 0.09 * s.rng(), wide: 0.007 + 0.006 * s.rng(), much: s.rng() < 0.75 ? 0.6 + 0.4 * s.rng() : 0 } );
		// (along it is up; its web looks toward z, what water stood on lies under the stiffeners)
		s.place( painted( s, 'column', n.column, 1, ( p ) => n.heb.b / 2 - Math.abs( p.z ), ( p ) => {

			const h = p.x + 0.65, dirt = threads( p.z + p.y * 0.7, h, 3 ) * 0.3;
			tinted( p, [ 0.1, 0.088, 0.072 ], dirt, 0.7 );
			if ( Math.abs( p.y ) < 0.09 ) for ( const e of [ 1, - 1 ] ) rusts( p, runsAt( [ { at: [ e * 0.078, y + e * ( half - 0.005 ) - 0.006 ], long: 0.09, wide: 0.009, much: 0.62 }, { at: [ - e * 0.05, y + e * ( half - 0.005 ) - 0.006 ], long: 0.13, wide: 0.006, much: 0.5 } ], p.y, h, 5 ), 2 );

		} ), [ x, y + 0.03, 0 ], Y, X );
		// (dust and what the rain left lie on its lower flange, and a line of it up the web)
		s.place( painted( s, 'beam', n.beam, 1, ( p ) => n.ipe.b / 2 - Math.abs( p.z ), ( p ) => {

			const lies = p.ny > 0.6 && p.y < 0 ? 1 : 0, foot = Math.abs( p.z ) < 0.03 ? smoothstep( 0.05, 0.005, p.y + 0.11 ) : 0;
			tinted( p, [ 0.17, 0.15, 0.12 ], clamped( ( 0.55 * lies + 0.4 * foot ) * ( 0.6 + 0.6 * noise3( p.x / 0.05, p.z / 0.03, 4 ) ) + 0.12 * threads( p.x, p.y, 6, 0.02 ) ), 0.8 );

		} ), [ plate + 0.475, y, 0 ], X, Y );
		s.place( painted( s, 'end plate', n.endPlate, 1, ( p ) => Math.min( n.plate[ 1 ] / 2 - Math.abs( p.y ), n.plate[ 2 ] / 2 - Math.abs( p.z ) ), ( p ) => {

			if ( p.nx > 0.5 ) for ( const e of [ 1, - 1 ] ) rusts( p, runsAt( runs.map( ( r ) => ( { ...r, at: [ e * n.bolts.out, r.at[ 0 ] - 0.012 ] } ) ), p.z, p.y, e ), 4 );

		} ), [ face + n.plate[ 0 ] / 2, y, 0 ], X, Y );
		for ( const e of [ 1, - 1 ] ) for ( const f of [ 1, - 1 ] ) {

			for ( const up of n.bolts.up ) {

				const a = 6.283 * s.rng(), c = Math.cos( a ), d = Math.sin( a );
				s.place( aged( s, 'bolt', n.head, 4 ), [ plate, y + e * up, f * n.bolts.out ], [ 0, c, d ], [ 0, - d, c ], { older: jog( s, 0.25 ) } );
				s.place( aged( s, 'nut', n.nut, 4 ), [ face - n.heb.flange, y + e * up, f * n.bolts.out ], [ 0, c, d ], [ 0, d, - c ], { older: jog( s, 0.25 ) } );

			}
			// a plate stands in the column where a flange of the beam pulls
			const h = y + e * ( half - n.ipe.flange / 2 ), w = n.heb.web / 2;
			s.place( painted( s, 'stiffener', n.stiffener, 3, ( p ) => 0.0955 - p.y, ( p ) => tinted( p, [ 0.17, 0.15, 0.12 ], 0.5 * smoothstep( 0.03, 0, p.y ) + 0.25 * smoothstep( - 0.2, 0.6, uneven( p.x / 0.05, p.y / 0.05, 1 ) ), 0.8 ) ), [ x, h, f * w ], [ f, 0, 0 ], [ 0, 0, f ] );
			for ( const g of [ 1, - 1 ] ) {

				weld( s, 'weld', n.bead, [ [ x - 0.066, h + g * 0.0065, f * ( w + 0.0015 ) ], [ x + 0.066, h + g * 0.0065, f * ( w + 0.0015 ) ] ] );
				for ( const q of [ 1, - 1 ] ) weld( s, 'weld', n.bead, [ [ x + q * 0.0835, h + g * 0.0065, f * ( w + 0.02 ) ], [ x + q * 0.0835, h + g * 0.0065, f * ( w + 0.093 ) ] ] );

			}

		}
		for ( const e of [ 1, - 1 ] ) {

			weld( s, 'weld', n.bead, [ [ plate + 0.0015, y + e * ( half + 0.0015 ), - 0.059 ], [ plate + 0.0015, y + e * ( half + 0.0015 ), 0.059 ] ], 0.0062 );
			for ( const f of [ 1, - 1 ] ) weld( s, 'weld', n.bead, [ [ plate + 0.0015, y + e * ( half - n.ipe.flange - 0.0012 ), f * 0.059 ], [ plate + 0.0015, y + e * ( half - n.ipe.flange - 0.0012 ), f * 0.018 ] ] );

		}
		for ( const f of [ 1, - 1 ] ) weld( s, 'weld', n.bead, [ [ plate + 0.0012, y - half + 0.024, f * ( n.ipe.web / 2 + 0.0012 ) ], [ plate + 0.0012, y + half - 0.024, f * ( n.ipe.web / 2 + 0.0012 ) ] ], 0.0045 );

	},
	corrugated: ( build, { waved: n }, seed ) => {

		const s = build.structure( { age: 0.25, damp: 0.02 }, seed ), P = n.wave, top = ( x: number ) => 0.5 * n.deep * Math.cos( 2 * Math.PI * x / P ), lap = 0.56, over = 0.0024, foot = 0.06;
		const rails = [ 0.2, 0.66, 1.14 ], old: Point[] = [], fresh: Point[] = [];
		for ( const y of rails ) for ( let k = 1; k < 10; k += 2 + ( k % 4 === 1 ? 1 : 0 ) ) {

			old.push( [ k * P, y + jog( s, 0.006 ) ] );
			fresh.push( [ - k * P, y + jog( s, 0.004 ) ] );

		}
		const runs = old.map( ( at ): Run => ( { at, long: 0.05 + 0.2 * s.rng() ** 2, wide: 0.012 + 0.006 * s.rng(), much: 0.75 + 0.4 * s.rng() } ) );
		const lay = ( name: string, sheet: ThinSheet, x0: number, x1: number, y0: number, y1: number, out: number, touch: Touch ) => s.place( own( s, name, [], ( mesh, k ) => {

			const x = ( x0 + x1 ) / 2, y = ( y0 + y1 ) / 2, o = k % 89;
			growSheet( mesh, sheet, [ y1 - y0, x1 - x0 ], ( u, v ) => {

				// (a knock at its foot has pressed a wave or two flat; its corner is bent)
				const X0 = x + v, Y0 = y + u, knock = bell( ( X0 - 0.45 ) / 0.05, ( Y0 - 0.2 ) / 0.09 ) + 0.7 * bell( ( X0 + 0.5 ) / 0.045, ( Y0 - 0.06 ) / 0.05 );
				return [ X0, Y0 + 0.0025 * noise3( X0 / 0.3 + o, 1, 1 ), top( X0 + 0.002 * noise3( X0 / 0.1, Y0 / 0.4, o ) ) * ( 1 - 0.55 * knock ) - 0.006 * knock + out + 0.004 * Math.exp( - ( Y0 - y0 ) / 0.012 ) * noise3( X0 / 0.06 + o, 2, 2 ) ];

			}, k );
			touched( mesh, sheet.surface, touch );

		} ), [ 0, foot, 0 ], X, Y );
		lay( 'new sheet', n.sheet, - 0.76, 0.038, 0, n.high, 0, ( p ) => {

			spangled( p, p.x, p.y, 0.016, 3 );
			p.gone = 0.3;
			// (chalk where wet sheets lay on one another, dirt in threads, the cut edge gone first)
			tinted( p, [ 0.55, 0.56, 0.56 ], 0.3 * smoothstep( 0.25, 0.8, uneven( p.x / 0.14, p.y / 0.1, 4 ) ), 0.7 );
			tinted( p, [ 0.16, 0.145, 0.12 ], 0.13 * threads( p.x, p.y, 8, 0.02 ) + 0.3 * smoothstep( 0.12, 0, p.y ) * ( 0.6 + 0.5 * noise3( p.x / 0.03, p.y / 0.03, 1 ) ), 0.72 );
			rusts( p, 0.85 * smoothstep( 0.006, 0, p.y ) + 0.4 * smoothstep( 0.03, 0, p.y ), 1 );

		} );
		const worn = ( y0: number, much: ( p: Place ) => number ): Touch => ( p ) => {

			spangled( p, p.x, p.y, 0.015, 7, 0.4 );
			p.gone = 0.3;
			// (where zinc begins to fail, brown specks come through it, most in the valleys)
			const speck = 0.7 * noise3( p.x / 0.0055 + 5, p.y / 0.008, y0 ) + 0.55 * noise3( p.x / 0.05, p.y / 0.2, y0 + 4 ) - 0.32 * Math.cos( 2 * Math.PI * p.x / P );
			tinted( p, [ 0.115, 0.08, 0.054 ], 0.85 * smoothstep( 0.42, 0.6, speck ), 0.9 );
			tinted( p, [ 0.4, 0.405, 0.4 ], 0.35 * smoothstep( 0.1, 0.7, uneven( p.x / 0.1, p.y / 0.12, 9 ) ), 0.8 );
			tinted( p, [ 0.12, 0.1, 0.078 ], 0.45 * threads( p.x, p.y, y0 + 2, 0.018 ), 0.8 );
			// (water stands longer in the valleys)
			rusts( p, Math.max( runsAt( runs, p.x, p.y, 3 ), much( p ) + 0.2 * uneven( p.x / 0.11, p.y / 0.3, 3 ) + 0.16 * threads( p.x, p.y, 5, 0.03 ) - 0.09 * Math.cos( 2 * Math.PI * p.x / P ) ), y0 );
			// (the oldest rust is dark, and lies where the water runs)
			shaded( p, 1 - 0.38 * p.gone * smoothstep( - 0.3, 0.6, uneven( p.x / 0.06, p.y / 0.28, 6 ) - 0.5 * Math.cos( 2 * Math.PI * p.x / P ) ) );

		};
		lay( 'lower sheet', n.old, - 0.038, 0.76, 0, 0.71, over, worn( 1, ( p ) => 0.42 + 0.75 * Math.exp( - Math.max( 0, lap - p.y ) / 0.16 ) + 0.5 * Math.exp( - p.y / 0.06 ) ) );
		lay( 'upper sheet', n.old, - 0.038, 0.76, lap, n.high, 2 * over, worn( 6, ( p ) => 0.1 + 0.85 * Math.exp( - ( p.y - lap ) / 0.045 ) + 0.12 * Math.exp( - ( p.y - lap ) / 0.3 ) ) );
		for ( const [ x, y ] of old ) s.place( carved( s, 'nail', n.nail, 5 ), [ x, y + foot, top( x ) + ( y > lap ? 2 : 1 ) * over + 0.0006 ], [ jog( s, 0.12 ), jog( s, 0.12 ), 1 ], Y, { older: jog( s, 0.2 ) } );
		for ( const [ x, y ] of fresh ) {

			const a = 6.28 * s.rng();
			s.place( carved( s, 'rubber', n.rubber, 2 ), [ x, y + foot, top( x ) ], Z, Y );
			s.place( carved( s, 'screw', n.screw, 3 ), [ x, y + foot, top( x ) + 0.0004 ], [ Math.cos( a ), Math.sin( a ), jog( s, 0.04 ) ], [ - Math.sin( a ), Math.cos( a ), 0 ] );

		}
		for ( const y of rails ) s.place( carved( s, 'rail', n.rail, 1 ), [ 0, y + foot, - 0.5 * n.deep - 0.027 ], X, Y );

	},
	checkerplate: ( build, { tread: n }, seed ) => {

		const s = build.structure( { age: 0.2, damp: 0.03 }, seed ), { long, wide, high, apart } = n.lens, [ w, d ] = n.size, level = 0.12, R = ( long * long / 4 + wide * wide / 4 ) / wide, inner = R - wide / 2;
		/** how high the plate stands at a place: each mark the shape two circles share, every other one across */
		const raised = ( x: number, z: number ): number => {

			const a = ( x + z ) * Math.SQRT1_2 / apart, b = ( x - z ) * Math.SQRT1_2 / apart, i = Math.round( a ), j = Math.round( b );
			let most = 0;
			for ( let q = i - 1; q <= i + 1; q ++ ) for ( let r = j - 1; r <= j + 1; r ++ ) {

				let e = ( a - q ) * apart, f = ( b - r ) * apart;
				if ( ( q + r ) % 2 ) [ e, f ] = [ f, e ];
				const off = Math.hypot( e, Math.abs( f ) + inner ) - R;
				if ( off < 0 ) most = Math.max( most, Math.min( 1, - off / 0.0036 ) );

			}
			return high * ( 1 - ( 1 - most ) ** 1.5 );

		};
		const holes = [ [ - 1, - 1 ], [ 1, - 1 ], [ - 1, 1 ], [ 1, 1 ] ].map( ( [ e, f ] ): Point => [ e * ( w / 2 - 0.035 ), f * ( d / 2 - 0.035 ) ] );
		const plate = ( name: string, sheet: ThinSheet, x: number, touch: ( p: Place, up: number, by: number ) => void ) => s.place( own( s, name, [], ( mesh, k ) => {

			// (u runs away from who looks, so that it faces up)
			growSheet( mesh, sheet, [ d, w ], ( u, v ) => { const bore = Math.min( ...holes.map( ( [ a, b ] ) => Math.hypot( v - a, - u - b ) ) ); return [ v, raised( v + x, - u ) * smoothstep( 0.0095, 0.012, bore ) - 0.0032 * smoothstep( 0.0098, 0.0082, bore ), - u ]; }, k );
			touched( mesh, sheet.surface, ( p ) => touch( p, p.ny > 0.3 ? raised( p.x + x, p.z ) / high : 0, Math.min( p.x + w / 2, w / 2 - p.x, p.z + d / 2, d / 2 - p.z ) ) );

		} ), [ x, level, 0 ], X, Y );
		const scores = scratched( seed + 5, 46, [ - 0.4, 0.4, - 0.45, 0.45 ], [ 0.05, 0.42 ], 0.0011, ( c ) => 6.28 * c );
		plate( 'worn plate', n.steel, - w / 2 - 0.002, ( p, up, by ) => {

			// (feet have kept the middle of it bright; toward its edges and round its marks it is brown)
			const trodden = clamped( 0.5 + 0.65 * uneven( p.x / 0.34 + 1, p.z / 0.42, 2 ) + 1.4 * ( by - 0.12 ) ), low = 1 - smoothstep( 0.1, 0.6, up );
			tinted( p, [ 0.125, 0.115, 0.1 ], low * ( 0.45 + 0.3 * noise3( p.x / 0.02, p.z / 0.02, 4 ) ), 0.82 );
			tinted( p, [ 0.56, 0.55, 0.53 ], smoothstep( 0.72, 0.97, up ) * ( 0.35 + 0.55 * trodden ), 0.27 );
			rusts( p, ( 0.5 - 0.42 * trodden ) * ( 0.35 + 0.75 * low ) + 0.4 * smoothstep( 0.02, 0, by ), 6 );
			tinted( p, [ 0.6, 0.59, 0.57 ], 0.8 * scores( p.x, p.z ) * ( 0.35 + 0.65 * smoothstep( 0.4, 0.9, up ) ), 0.3 );

		} );
		plate( 'painted plate', n.paint, w / 2 + 0.002, ( p, up, by ) => {

			const trodden = clamped( 0.35 + 0.7 * uneven( p.x / 0.3 + 4, p.z / 0.36, 7 ) - 0.9 * ( p.x + 0.1 ) ), bare = smoothstep( 0.55, 0.8, smoothstep( 0.6, 1, up ) * ( 0.25 + 0.75 * trodden ) + 0.16 * noise3( p.x / 0.006, p.z / 0.006, 3 ) );
			const low = 1 - smoothstep( 0.05, 0.5, up );
			tinted( p, [ 0.19, 0.17, 0.142 ], 0.34 * low * smoothstep( - 0.35, 0.5, uneven( p.x / 0.09, p.z / 0.09, 6 ) ), 0.85 );
			tinted( p, [ 0.34, 0.33, 0.315 ], bare, 0.36 );
			tinted( p, [ 0.3, 0.29, 0.275 ], 0.7 * scores( p.x + 0.13, - p.z ), 0.5 );
			rusts( p, 0.75 * smoothstep( 0.008, 0, by ) + 0.25 * smoothstep( 0.05, 0, by ), 9 );

		} );
		for ( const e of [ - 1, 1 ] ) {

			for ( const [ a, b ] of holes ) s.place( carved( s, 'screw', n.screw, 4 ), [ e * ( w / 2 + 0.002 ) + a, level + 0.0024, b ], Y, [ jog( s, 1 ), 0, jog( s, 1 ) ], { older: jog( s, 0.2 ) } );
			s.place( painted( s, 'angle', n.angle, 2, ( p ) => Math.min( p.y + 0.05, 0.025 - p.z, Math.max( - p.y, p.z + 0.025 ) ) ), [ 0, level - 0.0032, e * ( d / 2 - 0.028 ) ], [ - e, 0, 0 ], Y );

		}

	},
	grating: ( build, { grate: n }, seed ) => {

		const s = build.structure( { age: 0.35, damp: 0.06 }, seed ), level = 0.34, wide = n.across * n.bar.apart, y = level - 0.004 - n.bar.high / 2, z0 = n.deep / 2;
		for ( let i = 0; i <= n.across; i ++ ) s.place( aged( s, 'bearing bar', n.bearing, 6 ), [ - wide / 2 + i * n.bar.apart + jog( s, 0.0004 ), y + jog( s, 0.0003 ), 0 ], Z, Y, { older: jog( s, 0.15 ) } );
		for ( const e of [ 1, - 1 ] ) s.place( aged( s, 'band', { ...n.band, form: { kind: 'box', size: [ wide + 0.003, n.bar.high, 0.005 ] } }, 2 ), [ 0, y, e * ( z0 + 0.0022 ) ], X, Y );
		const top = y + n.bar.high / 2 - n.rod.half * 0.85, count = Math.floor( ( n.deep - 0.06 ) / n.rod.apart );
		for ( let k = 0; k <= count; k ++ ) s.place( s.kind( 'twisted rod', [], 4, ( mesh, own ) => {

			const o = own % 61, way = wayOf( [ [ - wide / 2 - 0.004, 0, 0 ], [ wide / 2 + 0.004, 0, 0 ] ], BELOW ), c = n.rod.half;
			// (it was pressed glowing into the bars, and they melted together there)
			growPipe( mesh, n.twisted, way, 1.13 * c, own, ( u, a ) => {

				const b = a + 6.283 * u / n.rod.turn + o, t = ( ( u - 0.004 ) / n.bar.apart + 0.5 ) % 1 - 0.5, melted = bell( t * n.bar.apart / 0.0035 );
				return Math.min( 1.28 * c, c / Math.max( Math.abs( Math.cos( b ) ), Math.abs( Math.sin( b ) ) ) ) * ( 1 - 0.3 * melted ) + 1.05 * c * melted;

			} );
			touched( mesh, 'zinc', ( p ) => rusts( p, 0.5 * smoothstep( 0.1, 0.6, noise3( p.x / 0.1, o, 6 ) ), o ) );

		} ), [ 0, top, - count * n.rod.apart / 2 + k * n.rod.apart ], X, Y );
		for ( const e of [ 1, - 1 ] ) {

			s.place( aged( s, 'seat', n.seat, 2 ), [ 0, level, e * ( z0 + 0.0125 ) ], [ e, 0, 0 ], Y );
			s.place( carved( s, 'kerb', n.kerb, 2 ), [ 0, level - 0.17, e * ( z0 + 0.017 + 0.08 ) ], X, Y );
			s.place( carved( s, 'cheek', n.cheek, 2 ), [ e * ( wide / 2 + 0.008 + 0.08 ), level - 0.1715, 0 ], Z, Y );

		}
		s.place( carved( s, 'pit', n.pit, 1 ), [ 0, 0.05, 0 ], X, Y );
		// two dry leaves the wind has left
		for ( const [ x, z, a, k ] of [ [ - 0.21, 0.13, 0.5, 0 ], [ 0.24, - 0.12, 2.2, 1 ] ] ) s.place( own( s, 'leaf', [ k ], ( mesh, g ) => growSheet( mesh, n.leaf, [ 0.082, 0.046 ], ( u, v ) => [ - v * ( 1 + 0.1 * Math.sin( 60 * u ) ), 0.005 + 0.009 * ( v / 0.023 ) ** 2 + 0.006 * Math.sin( 48 * u + k ) - 0.0016 * bell( v / 0.0012 ), u ], g, ( u, v ) => Math.abs( v ) - 0.021 * Math.max( 0, Math.cos( Math.PI * u / 0.082 ) ) ** 0.75 * ( 1 + 0.1 * Math.cos( 480 * u ) ) ) ), [ x, level - 0.003, z ], [ Math.cos( a ), 0, Math.sin( a ) ], Y );

	},
	alupanels: ( build, { cassette: n }, seed ) => {

		const s = build.structure( { age: 0.12, damp: 0 }, seed ), wide = n.columns.reduce( ( a, b ) => a + b, 0 ), high = n.rows.reduce( ( a, b ) => a + b, 0 ), foot = 0.03, B = n.bend * Math.PI / 2;
		let x = - wide / 2;
		n.columns.forEach( ( w, i ) => {

			let y = high;
			n.rows.forEach( ( h, j ) => {

				const a = ( w - n.joint ) / 2, b = ( h - n.joint ) / 2, at: Vec = [ x + w / 2, foot + y - h / 2, 0 ], k = 3 * i + j;
				/** how far a place `t` beyond the flat of the face goes on across, and how far back, round the fold */
				const folded = ( t: number, flat: number ): Point => { const q = Math.abs( t ), over = q - ( flat - n.bend ), g = Math.min( over / n.bend, Math.PI / 2 ); return over <= 0 ? [ t, 0 ] : [ Math.sign( t ) * ( flat - n.bend + n.bend * Math.sin( g ) ), - n.bend * ( 1 - Math.cos( g ) ) - Math.max( 0, over - B ) ]; };
				const A = a - n.bend + B + n.fold, C = b - n.bend + B + n.fold;
				s.place( own( s, 'panel', [ k ], ( mesh, g ) => {

					const o = g % 71, bulge = n.bulge * ( 0.5 + ( o % 10 ) / 9 ) * ( k % 3 === 1 ? - 0.8 : 1 );
					growSheet( mesh, n.panel, [ 2 * C, 2 * A ], ( u, v ) => {

						const [ X0, z0 ] = folded( v, a ), [ Y0, z1 ] = folded( u, b );
						return [ X0, Y0, z0 + z1 + bulge * Math.max( 0, Math.cos( Math.PI * X0 / 2 / a ) * Math.cos( Math.PI * Y0 / 2 / b ) ) ** 0.7 ];

					}, g, ( u, v ) => Math.min( Math.abs( u ) - ( b - n.bend + B ), Math.abs( v ) - ( a - n.bend + B ) ) );
					// (rain gathers in the joint above and comes out at its ends and where a stiffener lies)
					const runs: Run[] = [ - 0.96, - 0.31, 0.3, 0.95, 0.62 * Math.sin( o ) ].map( ( e, q ) => ( { at: [ e * a, b ], long: 0.08 + 0.05 * ( ( o * ( q + 2 ) ) % 5 ), wide: 0.008 + 0.004 * ( ( o + q ) % 4 ), much: j ? 0.42 : 0.28 } ) );
					touched( mesh, 'silver', ( p ) => {

						// (a part of its light the lacquer scatters)
						p.gone = 0.16;
						if ( p.nz < 0.3 ) return;
						const dirt = clamped( runsAt( runs, p.x, p.y, o ) + 0.07 * threads( p.x, p.y, o, 0.016 ) * smoothstep( - b, b, p.y ) );
						tinted( p, [ 0.17, 0.16, 0.14 ], 0.55 * dirt, 0.5 );
						const dust = 0.35 * smoothstep( 0.04, 0, p.y + b ) * ( 0.6 + 0.5 * noise3( p.x / 0.04, p.y / 0.03, o ) );
						tinted( p, [ 0.36, 0.34, 0.31 ], 0.6 * dust, 0.4 );

					} );

				} ), at, [ 1, jog( s, 0.0006 ), jog( s, 0.0022 ) ], [ 0, 1, jog( s, 0.0024 ) ], { older: jog( s, 0.08 ) } );
				y -= h;

			} );
			x += w;

		} );
		s.place( carved( s, 'behind', n.behind, 1 ), [ 0, foot + high / 2, - 0.075 ], X, Y );
		let e = - wide / 2;
		for ( const w of [ 0, ...n.columns ] ) s.place( carved( s, 'rail', n.rail, 1 ), [ e += w, foot + high / 2, - 0.044 ], Y, X );

	},
	perforated: ( build, { screen: n }, seed ) => {

		const s = build.structure( { age: 0.25, damp: 0.02 }, seed ), [ w, h ] = n.size, foot = 0.05, a = w / 2, b = h / 2, r = n.hole / 2, row = n.apart * Math.sqrt( 3 ) / 2, bend = 0.0025, B = bend * Math.PI / 2, A = a - bend + B + n.fold;
		// (as many rows and holes as fit between plain margins)
		const rows = Math.floor( ( h - 2 * n.margin - n.hole ) / row ), across = Math.floor( ( w - 2.7 * n.margin - n.hole ) / n.apart );
		const holed = ( u: number, v: number ): number => {

			const j = Math.max( 0, Math.min( rows, Math.round( u / row + rows / 2 ) ) ), shift = j % 2 ? 0.5 : 0, i = Math.max( 0, Math.min( across - ( j % 2 ), Math.round( v / n.apart + across / 2 - shift ) ) );
			return r - Math.hypot( u - ( j - rows / 2 ) * row, v - ( i - across / 2 + shift ) * n.apart );

		}, screws = [ - 1, 1 ].flatMap( ( e ) => [ - 0.93, 0, 0.93 ].map( ( f ): Point => [ e * ( a - 0.012 ), f * ( b - 0.005 ) ] ) );
		for ( const [ x, k ] of [ [ - a - 0.005, 0 ], [ a + 0.005, 1 ] ] ) {

			s.place( own( s, 'screen', [ k ], ( mesh, g ) => {

				growSheet( mesh, n.plate, [ h, 2 * A ], ( u, v ) => { const q = Math.abs( v ) - ( a - bend ), t = Math.min( q / bend, Math.PI / 2 ); return q <= 0 ? [ v, u, 0 ] : [ Math.sign( v ) * ( a - bend + bend * Math.sin( t ) ), u, - bend * ( 1 - Math.cos( t ) ) - Math.max( 0, q - B ) ]; }, g, holed );
				touched( mesh, 'enamel', ( p ) => {

					const under = holed( p.y + 0.006, p.x );
					tinted( p, [ 0.13, 0.115, 0.092 ], 0.2 * threads( p.x, p.y, 3 + k ) + 0.28 * smoothstep( - 0.004, 0.003, under ) * ( 0.5 + 0.5 * noise3( p.x / 0.08, p.y / 0.2, k ) ) + 0.35 * smoothstep( 0.1, 0, p.y + b ) * smoothstep( - 0.4, 0.4, uneven( p.x / 0.05, p.y / 0.05, 2 ) ), 0.7 );
					rusts( p, 0.8 * runsAt( screws.map( ( at, q ) => ( { at, long: 0.05 + 0.03 * ( q % 3 ), wide: 0.006, much: q % 3 === 1 ? 0.2 : 0.62 } ) ), p.x, p.y, 2 ), 4 );

				} );

			} ), [ x, foot + b, 0 ], [ 1, 0, jog( s, 0.003 ) ], Y );
			for ( const [ e, f ] of screws ) s.place( carved( s, 'screw', n.screw, 3 ), [ x + e, foot + b + f, 0.001 ], [ Math.cos( 9 * f ), Math.sin( 9 * f ), 0 ], [ - Math.sin( 9 * f ), Math.cos( 9 * f ), 0 ] );

		}
		for ( const x of [ - w - 0.004, 0, w + 0.004 ] ) s.place( aged( s, 'post', n.post, 3 ), [ x, 0.68, - 0.03 - n.fold ], Y, X );

	},
	shutter: ( build, { curtain: n }, seed ) => {

		const s = build.structure( { age: 0.3, damp: 0.04 }, seed ), sill = 0.1, base = sill + 0.1, W = n.wide, H = n.slat;
		// the section of a slat, up and out: a hook, the curve, and the hook the next one hangs in
		const line: Point[] = [ [ 0.0035, - 0.0085 ], [ - 0.001, - 0.0065 ], [ - 0.0012, - 0.0022 ], [ 0.0022, 0.0012 ], [ 0.009, 0.0048 ], [ 0.02, 0.0092 ], [ 0.0365, 0.0118 ], [ 0.053, 0.0092 ], [ 0.0635, 0.0048 ], [ 0.0696, 0.001 ], [ 0.0722, - 0.0035 ], [ 0.0735, - 0.009 ], [ 0.079, - 0.0118 ] ], run = [ 0 ];
		for ( let k = 1; k < line.length; k ++ ) run.push( run[ k - 1 ] + Math.hypot( line[ k ][ 0 ] - line[ k - 1 ][ 0 ], line[ k ][ 1 ] - line[ k - 1 ][ 1 ] ) );
		const all = run[ run.length - 1 ], raw = ( t: number ): Point => { let k = 1; while ( k < run.length - 1 && run[ k ] < t ) k ++; const f = ( t - run[ k - 1 ] ) / ( run[ k ] - run[ k - 1 ] ), a = line[ k - 1 ], b = line[ k ]; return [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * f, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * f ]; };
		const section = ( t: number ): Point => { const q = [ - 0.003, - 0.0015, 0, 0.0015, 0.003 ].map( ( d ) => raw( Math.max( 0, Math.min( all, t + d ) ) ) ); return [ q.reduce( ( v, e ) => v + e[ 0 ], 0 ) / 5, q.reduce( ( v, e ) => v + e[ 1 ], 0 ) / 5 ]; };
		// (somebody leant a load against it, and a foot has been at it lower down)
		const dent = ( x: number, y: number ): number => - 0.044 * bell( ( x - 0.2 ) / 0.17, ( y - 0.62 ) / 0.13 ) - 0.011 * bell( ( x + 0.33 ) / 0.07, ( y - 0.3 ) / 0.05 ) - 0.006 * bell( x / 0.5, ( y - 0.8 ) / 0.6 );
		const long = scratched( seed + 3, 34, [ - 0.6, 0.6, 0.15, 1.3 ], [ 0.05, 0.6 ], 0.0016, ( c ) => 0.5 * ( c - 0.5 ) ), sheer = scratched( seed + 8, 26, [ - 0.6, 0.6, 0.15, 1.3 ], [ 0.03, 0.3 ], 0.0014, ( c ) => 1.57 + 0.7 * ( c - 0.5 ) );
		for ( let k = 0; k < n.count; k ++ ) s.place( own( s, 'slat', [ k ], ( mesh, g ) => {

			const y0 = base + k * H;
			// (u runs along it and v down, so that it looks out)
			growSheet( mesh, n.sheet, [ W, all ], ( u, v ) => { const [ up, out ] = section( all / 2 - v ), press = bell( ( u - 0.2 ) / 0.12, ( y0 + up - 0.62 ) / 0.09 ); return [ u, up, ( out + 0.002 ) * ( 1 - 0.55 * press ) - 0.002 + dent( u, y0 + up ) ]; }, g );
			touched( mesh, 'enamel', ( p ) => {

				const y = y0 + p.y, up = p.y / H, mid = bell( ( up - 0.49 ) / 0.13 );
				tinted( p, [ 0.13, 0.115, 0.09 ], clamped( 0.22 * threads( p.x, y, 4, 0.02 ) + 0.38 * smoothstep( 0.18, 0.03, up ) * ( 0.7 + 0.5 * noise3( p.x / 0.05, k, 1 ) ) + 0.42 * smoothstep( 0.52, 0.12, y ) * smoothstep( - 0.5, 0.5, uneven( p.x / 0.09, y / 0.06, 5 ) ) ), 0.72 );
				// (each time it goes up, its crowns rub on the turn below; what is bare there is zinc)
				const bare = smoothstep( 0.5, 0.68, 0.62 * mid * ( 0.65 + 0.6 * noise3( p.x / 0.28 + 2, k * 0.37, 3 ) ) + 0.14 * noise3( p.x / 0.05, y / 0.0025, 8 ) + 0.08 * noise3( p.x / 0.006, y / 0.002, 2 ) );
				tinted( p, [ 0.3, 0.31, 0.315 ], 0.85 * bare, 0.5 );
				const cut = Math.max( long( p.x, y ) * ( 0.25 + 0.75 * mid ), sheer( p.x, y ) * ( 0.2 + 0.8 * mid ) );
				tinted( p, [ 0.34, 0.35, 0.35 ], 0.85 * smoothstep( 0.1, 0.5, cut ), 0.45 );
				rusts( p, 0.75 * smoothstep( 0.42, 0.08, y ) * ( 0.45 + 0.75 * smoothstep( 0.4, 0.05, up ) + 0.5 * uneven( p.x / 0.12, y / 0.07, 3 ) ) + 0.42 * smoothstep( 0.05, 0, W / 2 - Math.abs( p.x ) ) + 0.35 * cut * smoothstep( 0.6, 0.2, y ), 3 );

			} );

		} ), [ 0, base + k * H, 0 ], X, Y );
		for ( const e of [ 1, - 1 ] ) {

			s.place( aged( s, 'guide', n.guide, 2 ), [ e * ( W / 2 + 0.006 ), sill + 0.65, - 0.004 ], Y, [ - e, 0, 0 ] );
			s.place( carved( s, 'jamb', n.jamb, 2 ), [ e * ( W / 2 + 0.042 + 0.066 ), sill + 0.66, - 0.05 ], X, Y );

		}
		s.place( own( s, 'bottom bar', [], ( mesh, g ) => { growCarved( mesh, n.bottom, g ); const cut = scratched( g, 30, [ - 0.62, 0.62, 0, 0.09 ], [ 0.03, 0.25 ], 0.0013, ( c ) => 0.3 * ( c - 0.5 ) ); touched( mesh, 'steel', ( p ) => { tinted( p, [ 0.14, 0.125, 0.1 ], 0.5 * smoothstep( - 0.3, 0.6, uneven( p.x / 0.08, p.y / 0.03, 2 ) ) * smoothstep( 0.09, 0, p.y ), 0.7 ); tinted( p, [ 0.72, 0.72, 0.71 ], 0.6 * cut( p.x, p.y ), 0.3 ); } ); } ), [ 0, sill + 0.012, 0 ], X, Y );
		s.place( carved( s, 'foot', n.foot, 1 ), [ 0, sill, 0 ], X, Y );
		s.place( carved( s, 'lock', n.lock, 1 ), [ 0, sill + 0.058, 0.0072 ], X, Y );
		for ( const e of [ 1, - 1 ] ) s.place( carved( s, 'pull', n.pull, 2 ), [ e * 0.34, sill + 0.056, 0.0074 ], X, Y );
		s.place( carved( s, 'sill', n.sill, 1 ), [ 0, sill / 2, 0 ], X, Y );
		s.place( carved( s, 'lintel', n.lintel, 1 ), [ 0, sill + 1.24, 0.005 ], X, Y );
		s.place( carved( s, 'dark', n.dark, 1 ), [ 0, sill + 0.65, - 0.1 ], X, Y );

	},
	chainlink: ( build, { fence: n }, seed ) => {

		const s = build.structure( { age: 0.35, damp: 0.03 }, seed ), h = n.eye * Math.SQRT1_2, foot = 0.05, high = n.high * h, r = n.wire, x0 = - 0.6, A = h / 2 + r, D = 1.08 * r;
		// (the mesh hangs a little slack, and somebody has climbed it)
		const slack = ( x: number, y: number ): Vec => { const t = clamped( ( x - x0 ) / 0.4 ), c = bell( ( x - 0.35 ) / 0.28 ); return [ x + 0.003 * t * noise3( x / 0.3, y / 0.3, 4 ), foot + y - 0.028 * c * smoothstep( 0.55, 1, y / high ), t * ( 0.016 * noise3( x / 0.5, y / 0.5, 7 ) + 0.02 * c * smoothstep( 0.3, 0.8, y / high ) ) ]; };
		for ( let k = 0; k < n.across; k ++ ) s.place( own( s, 'strand', [ k ], ( mesh, g ) => {

			const mid = x0 + ( k + 0.5 ) * h, steps = 16, line: Vec[] = [], q = k % 2;
			for ( let i = 0; i <= steps * n.high; i ++ ) {

				const t = i / steps + q, a = Math.PI * t, y = i / steps * h, x = mid - A * Math.asin( 0.985 * Math.cos( a ) ) / Math.asin( 0.985 ), z = D * Math.tanh( 4.2 * Math.sin( a ) );
				const [ X0, Y0, Z0 ] = slack( x, y );
				line.push( [ X0, Y0, Z0 + z ] );

			}
			// (above and below, the ends of two are bent over one another)
			for ( const e of [ 1, - 1 ] ) {

				const [ x, y, z ] = e > 0 ? line[ line.length - 1 ] : line[ 0 ], to = ( mid - x ) > 0 ? 1 : - 1, hook = [ [ 0.0012, 0.0035, 1.2 ], [ 0.0035, 0.0068, 1.5 ], [ 0.0066, 0.0066, 0.4 ], [ 0.0078, 0.0022, - 1.6 ], [ 0.0068, - 0.0035, - 2.3 ] ].map( ( [ a, b, c ] ): Vec => [ x - to * a, y + e * b, z + c * r * ( q ? 1 : - 1 ) ] );
				if ( e > 0 ) line.push( ...hook );
				else line.unshift( ...hook.reverse() );

			}
			const way = wayOf( line, BEHIND ), o = g % 83;
			growPipe( mesh, n.strand, way, r, g, drawnIn( r, way.long ) );
			touched( mesh, 'zinc', ( p ) => {

				const y = p.y - foot;
				shaded( p, 0.92 + 0.12 * ( ( o * 0.37 ) % 1 ) );
				tinted( p, [ 0.42, 0.425, 0.42 ], 0.35 * smoothstep( 0, 0.7, uneven( p.x / 0.02, p.y / 0.03, o ) ), 0.75 );
				rusts( p, 0.72 * smoothstep( 0.13, 0, y ) + 0.6 * smoothstep( high - 0.012, high + 0.004, y ) + 0.36 * smoothstep( 0.1, 0.8, uneven( p.x / 0.22 + 3, p.y / 0.26, 2 ) ), 2 );

			} );

		} ), ORIGIN, X, Y );
		// the post, the bar that holds the mesh to it with its bands, and the line wires with their ties
		const px = x0 - 0.052;
		s.place( own( s, 'post', [], ( mesh, g ) => { growPipe( mesh, n.tube, wayOf( [ [ 0, - 0.1, 0 ], [ 0, 1.0, 0 ] ], BEHIND ), n.post - 0.0014, g ); touched( mesh, 'zinc', ( p ) => { tinted( p, [ 0.17, 0.155, 0.125 ], 0.3 * threads( Math.atan2( p.x, p.z ) * 0.03, p.y, 3 ), 0.75 ); rusts( p, 0.8 * smoothstep( 0.12, 0, p.y ) + 0.34 * smoothstep( 0.1, 0.8, uneven( p.x / 0.05, p.y / 0.12, p.z / 0.05 ) ), 5 ); } ); } ), [ px, 0, 0 ], X, Y );
		s.place( aged( s, 'cap', n.cap, 1 ), [ px, 1.0, 0 ], Y, X );
		s.place( aged( s, 'stretcher', n.stretcher, 1 ), [ x0 + 0.011, foot + high / 2, 0 ], Y, X );
		for ( const y of [ 0.1, 0.37, 0.64, 0.87 ] ) s.place( aged( s, 'band', n.band, 2 ), [ px, y, 0 ], [ 1, 0, 0 ], Y, { older: jog( s, 0.2 ) } );
		for ( const [ k, y ] of [ [ 0, 0.035 ], [ 1, 0.5 * high + 0.01 ], [ 2, high - 0.03 ] ] ) {

			const line = Array.from( { length: 60 }, ( _, i ): Vec => { const x = px + 0.028 + i / 59 * ( n.across * h + 0.05 ), p = slack( x, y ); return [ p[ 0 ], p[ 1 ], p[ 2 ] - 0.0052 ]; } );
			s.place( own( s, 'line wire', [ k ], ( mesh, g ) => { const way = wayOf( line, BELOW ); growPipe( mesh, n.strand, way, 0.002, g, drawnIn( 0.002, way.long ) ); touched( mesh, 'zinc', ( p ) => rusts( p, k ? 0.2 : 0.6, 8 ) ); } ), ORIGIN, X, Y );
			for ( let i = 3 + k; i < n.across; i += 9 ) {

				// (a tie goes round both and is twisted off behind)
				const x = x0 + ( i + 0.5 ) * h + jog( s, 0.004 ), p = slack( x, y ), tie = Array.from( { length: 45 }, ( _, q ): Vec => { const a = 0.6 * q; return [ p[ 0 ] + ( q - 22 ) * 0.0007, p[ 1 ] + 0.0042 * Math.cos( a ), p[ 2 ] - 0.0024 + 0.0062 * Math.sin( a ) ]; } );
				s.place( own( s, 'tie', [ k, i ], ( mesh, g ) => { const way = wayOf( tie, BELOW ); growPipe( mesh, { ...n.strand, fine: 0.0006, along: 0.0009 }, way, 0.0009, g, drawnIn( 0.0009, way.long ) ); } ), ORIGIN, X, Y );

			}

		}

	},
	handrail: ( build, { rail: n }, seed ) => {

		const s = build.structure( { age: 0.08, damp: 0 }, seed ), floor = 0.1, [ a, b, c ] = n.posts, R = n.tube, top = floor + n.high, end = c + 0.09, turn = n.elbow;
		const pipe = ( name: string, points: readonly Vec[], r: number, touch: Touch, radius?: ( s: number ) => number ) => s.place( own( s, name, points.flat(), ( mesh, g ) => { growPipe( mesh, n.pipe, wayOf( points, BEHIND ), r, g, radius ); touched( mesh, 'steel', touch ); } ), ORIGIN, X, Y );
		// the rail and the first post are one line, with a cast elbow set in and welded at both its ends
		const line = bentAt( [ [ a, floor + 0.004, 0 ], [ a, top, 0 ], [ end, top, 0 ] ], turn, 20 ), up = n.high - 0.004 - turn, over = turn * Math.PI / 2;
		pipe( 'rail', line, R, ( p ) => {

			const flat = p.x > a + turn, sheer = p.y < top - turn;
			if ( flat ) brushed( p, 0, 3, 1 );
			else if ( sheer ) brushed( p, 1, 5, 0.3 );
			else {

				p.rough -= 0.05;
				shaded( p, 1.04 + 0.05 * uneven( p.x / 0.03, p.y / 0.03, p.z / 0.03 ) );

			}
			burnished( p, flat ? p.x - a - turn : sheer ? top - turn - p.y : 1 );
			if ( flat ) burnished( p, Math.min( Math.abs( p.x - b ), Math.abs( p.x - c ) ) > 0.036 ? Math.min( Math.abs( p.x - b ), Math.abs( p.x - c ) ) - 0.036 + ( p.ny > - 0.2 ? 1 : 0 ) : 1 );

		}, ( u ) => R + 0.0006 * smoothstep( up - 0.001, up + 0.001, u ) * smoothstep( up + over + 0.001, up + over - 0.001, u ) - 0.0007 * ( bell( ( u - up ) / 0.0012 ) + bell( ( u - up - over ) / 0.0012 ) ) );
		s.place( carved( s, 'plug', n.plug, 1 ), [ end, top, 0 ], X, Y );
		for ( const x of [ b, c ] ) {

			pipe( 'post', [ [ x, floor + 0.004, 0 ], [ x, top - 0.0552, 0 ] ], R, ( p ) => { brushed( p, 1, x * 9, 0.35 ); burnished( p, top - 0.057 - p.y ); } );
			s.place( carved( s, 'top', n.top, 2 ), [ x, top - 0.0552, 0 ], X, Y );

		}
		for ( const x of n.posts ) s.place( carved( s, 'flange', n.flange, 2 ), [ x, floor, 0 ], Y, X );
		// glass between the first two, rods between the others
		const l = a + R + 0.018, r = b - R - 0.018, y0 = floor + 0.09, y1 = top - 0.12;
		s.place( own( s, 'pane', [], ( mesh, g ) => growPane( mesh, n.pane, r - l, y1 - y0, g ) ), [ ( l + r ) / 2, ( y0 + y1 ) / 2, - 0.005 ], X, Z );
		for ( const y of [ y0 + 0.15, y1 - 0.15 ] ) {

			s.place( carved( s, 'clamp', n.clamp, 2 ), [ a + R - 0.001, y, 0 ], X, Y );
			s.place( carved( s, 'clamp', n.clamp, 2 ), [ b - R + 0.001, y, 0 ], [ - 1, 0, 0 ], Y );

		}
		for ( let k = 0; k < 7; k ++ ) {

			const y = floor + 0.12 + k * 0.122;
			pipe( 'rod', [ [ b + R - 0.002, y, 0 ], [ c - R + 0.002, y, 0 ] ], n.rod, ( p ) => brushed( p, 0, k ) );
			s.place( carved( s, 'collar', n.collar, 2 ), [ b + R - 0.0012, y, 0 ], X, Y );
			s.place( carved( s, 'collar', n.collar, 2 ), [ c - R + 0.0012, y, 0 ], [ - 1, 0, 0 ], Y );

		}
		s.place( carved( s, 'floor', n.floor, 1 ), [ 0.04, floor / 2, 0 ], X, Y );

	},
	scaffold: ( build, { stage: n }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.04 }, seed ), R = n.tube, x = - 0.3, y = 0.92, g = n.gap, base = 0.0365, at: Point = [ 0.24, y ], c = Math.cos( n.brace ), d = Math.sin( n.brace );
		/** An old tube: its zinc dull, the paint of its owner at its ends, scratched where couplers sat, splashed with cement. */
		const tube = ( name: string, from: Vec, to: Vec, colour: Colour, own1: number, sky: Vec ) => s.place( own( s, name, [], ( mesh, k ) => {

			const way = wayOf( [ from, to ], minus( ORIGIN, sky ) ), t = sized( minus( to, from ) ), rings = scratched( k, 34, [ 0, way.long, - 0.08, 0.08 ], [ 0.015, 0.09 ], 0.0012, ( e ) => 0.6 + 1.9 * e );
			growPipe( mesh, n.pipe, way, R - n.wall / 2, k );
			touched( mesh, 'zinc', ( p ) => {

				const q = minus( [ p.x, p.y, p.z ], from ), u = dot( q, t ), off = minus( q, [ u * t[ 0 ], u * t[ 1 ], u * t[ 2 ] ] ), a = Math.atan2( dot( off, crossed( t, sky ) ), dot( off, sky ) ) * R, e = Math.min( u, way.long - u ), outer = Math.hypot( ...off ) > R - n.wall / 2;
				if ( ! outer ) { rusts( p, 0.8, own1 ); return; }
				tinted( p, [ 0.2, 0.185, 0.16 ], 0.3 * smoothstep( - 0.2, 0.7, uneven( u / 0.09 + own1, a / 0.03, 2 ) ), 0.75 );
				const band = smoothstep( 0.118, 0.116, e + 0.004 * noise3( a / 0.01, own1, 1 ) ) * smoothstep( - 0.32, - 0.2, uneven( u / 0.016, a / 0.016 + own1, 5 ) + 3 * clamped( ( e - 0.008 ) / 0.03 ) - 0.6 );
				tinted( p, colour, 0.94 * band, 0.5 );
				p.gone = Math.max( p.gone, band );
				tinted( p, [ 0.48, 0.485, 0.48 ], 0.75 * rings( u, a ), 0.36 );
				rusts( p, 0.65 * smoothstep( 0.012, 0, e ) + 0.42 * smoothstep( 0.15, 0.85, uneven( u / 0.16 + own1, a / 0.05, 7 ) ), own1 );
				// (drops of cement, thick in the middle, on the side that looked up)
				const drop = uneven( u / 0.019 + own1, a / 0.013, 9 ) + 0.55 * noise3( u / 0.22, own1, 3 ) + 0.35 * dot( off, sky ) / R - 0.88, on = smoothstep( 0, 0.06, drop );
				tinted( p, [ 0.42, 0.41, 0.385 ], on, 0.95 );
				p.gone = Math.max( p.gone, on );
				p.lift += 0.0011 * smoothstep( 0, 0.3, drop );

			} );

		} ), ORIGIN, X, Y );
		tube( 'standard', [ x, base + 0.004, 0 ], [ x, 1.32, 0 ], [ 0.42, 0.27, 0.03 ], 2, Z );
		tube( 'ledger', [ x - 0.2, y, g ], [ 0.72, y, g ], [ 0.42, 0.27, 0.03 ], 5, Y );
		tube( 'brace', [ at[ 0 ] - 0.92 * c, y - 0.92 * d, 2 * g ], [ at[ 0 ] + 0.5 * c, y + 0.5 * d, 2 * g ], [ 0.05, 0.13, 0.28 ], 9, sized( [ - d, c, 0.4 ] ) );
		s.place( aged( s, 'right-angle coupler', n.right, 1 ), [ x, y, g / 2 ], X, Y );
		s.place( aged( s, 'swivel coupler', n.swivel, 1 ), [ at[ 0 ], y, 1.5 * g ], [ c, d, 0 ], [ - d, c, 0 ] );
		s.place( aged( s, 'base plate', n.plate, 1 ), [ x, base + 0.003, 0 ], [ 1, 0, 0.08 ], Y );
		s.place( timber( s, 'sole', n.sole, 1 ), [ x + 0.12, 0.0165, 0 ], [ 1, 0, 0.03 ], Y );

	},
	seamroof: ( build, { seamed: n }, seed ) => {

		const s = build.structure( { age: 0.2, damp: 0.02 }, seed ), p = sloping( n.pitch, [ 0, 0.42, 0.34 ] ), c = Math.cos( n.pitch ), d = Math.sin( n.pitch ), up = 3, half = n.apart / 2;
		// one pan from its hem up: down the front, round the edge, up the slope ( metres down the slope and out of it )
		const edge = bentAt( [ [ n.drop * d - 0.006 * c, - n.drop * c - 0.004, 0 ], [ n.drop * d, - n.drop * c, 0 ], [ 0, 0, 0 ], [ - n.long, 0, 0 ] ], 0.0035, 8 ), way = wayOf( edge, BEHIND );
		for ( let i = 0; i < up; i ++ ) s.place( own( s, 'pan', [ i ], ( mesh, k ) => {

			const o = k % 67;
			growSheet( mesh, n.pan, [ way.long, n.apart - 0.0022 ], ( u, v ) => {

				const t = u + way.long / 2, { p: [ down, out ] } = way.at( t ), over = Math.max( 0, Math.abs( v ) - ( half - 0.005 ) ) / 0.004;
				// (where it is bent up to the seam it stands a little higher, and between the seams it is never flat)
				return [ v, out + smoothstep( 0.036, 0.05, t ) * 0.004 * over * over, down ];

			}, k );
			touched( mesh, 'zinc', ( q ) => {

				const u = - q.z, side = half - Math.abs( q.x );
				shaded( q, [ 1, 0.93, 1.09 ][ i ] * ( 1 + 0.05 * uneven( q.x / 0.12 + o, u / 0.3, 2 ) ) );
				// (white bloom where water stood, dust that the rain has drawn down, dirt along the seams)
				tinted( q, [ 0.4, 0.415, 0.42 ], 0.12 * smoothstep( 0, 0.9, uneven( q.x / 0.045 + o, u / 0.2, 5 ) ), 0.55 );
				q.gone = 0.34;
				tinted( q, [ 0.12, 0.112, 0.098 ], 0.3 * threads( q.x, u, o, 0.014 ) + 0.42 * smoothstep( 0.03, 0.002, side ) * ( 0.6 + 0.6 * noise3( q.x * 9, u / 0.05, o ) ) + 0.25 * smoothstep( 0.09, 0.01, u ) * smoothstep( - 0.3, 0.5, uneven( q.x / 0.03, u / 0.03, 3 ) ), 0.72 );

			} );

		} ), spot( p, ( i - 1 ) * n.apart, 0 ), p.along, p.out );
		// the seam: the edge of one pan folded twice over the edge of the next
		const line: Point[] = [ [ 0, 0 ], [ 0, n.high - 0.001 ], [ 0.0015, n.high ], [ 0.0052, n.high ], [ 0.0062, n.high - 0.0012 ], [ 0.0062, n.high - 0.0098 ], [ 0.005, n.high - 0.0108 ], [ 0.0018, n.high - 0.0104 ], [ 0.0018, 0 ] ], run = [ 0 ];
		for ( let k = 1; k < line.length; k ++ ) run.push( run[ k - 1 ] + Math.hypot( line[ k ][ 0 ] - line[ k - 1 ][ 0 ], line[ k ][ 1 ] - line[ k - 1 ][ 1 ] ) );
		const all = run[ run.length - 1 ];
		for ( let i = 0; i <= up; i ++ ) s.place( own( s, 'seam', [ i ], ( mesh, k ) => {

			const o = k % 59, long = n.long - 0.004;
			growSheet( mesh, n.seam, [ long, all ], ( u, v ) => {

				const t = v + all / 2, e = u + long / 2;
				let q = 1;
				while ( q < run.length - 1 && run[ q ] < t ) q ++;
				const f = ( t - run[ q - 1 ] ) / ( run[ q ] - run[ q - 1 ] ), a = line[ q - 1 ], b = line[ q ];
				// (the seamer's jaws have pinched it every hand's breadth)
				const pinch = 1 - 0.12 * Math.max( 0, noise3( e / 0.035, o, 1 ) );
				return [ ( a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * f ) * pinch - 0.001 + 0.0012 * noise3( e / 0.16, o, 4 ), a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * f, - e - 0.004 ];

			}, k );
			touched( mesh, 'zinc', ( q ) => { tinted( q, [ 0.42, 0.43, 0.435 ], 0.35 * smoothstep( n.high - 0.004, n.high, q.y ), 0.36 ); tinted( q, [ 0.12, 0.112, 0.098 ], 0.45 * smoothstep( 0.013, 0, q.y ), 0.72 ); } );

		} ), spot( p, ( i - 1.5 ) * n.apart, 0 ), p.along, p.out );
		for ( let k = 0; k < 7; k ++ ) s.place( timber( s, 'deck', n.deck, 4 ), spot( p, jog( s, 0.006 ), 0.09 + k * 0.163, - 0.021 ), p.along, p.out );
		s.place( carved( s, 'fascia', n.fascia, 1 ), [ 0, 0.42 - 0.1, 0.34 - 0.0125 ], X, Y );

	},
	rebar: ( build, { bars: n }, seed ) => {

		const s = build.structure( { age: 0.1, damp: 0 }, seed ), slab = 0.05, low = slab + 0.03, g = n.grid;
		type Size = typeof n.thick | typeof n.thin;
		/** A bar along x: two spines, and between them on either side ribs like new moons that lean against each other. */
		const bar = ( name: string, z: Size, long: number, which: number, rust: number, sway = 0.0016 ) => s.kind( name, [ long, which ], 1, ( mesh, k ) => {

			const o = k % 53, core: number = z.core, tilt = 0.62 * Math.PI * core, way = wayOf( Array.from( { length: 24 }, ( _, i ): Vec => { const x = ( i / 23 - 0.5 ) * long; return [ x, 0, sway * Math.sin( 2.3 * x + o ) ]; } ), minus( ORIGIN, [ 0, Math.cos( 0.5 * o ), Math.sin( 0.5 * o ) ] ) ), end = drawnIn( 1, long, 0.002 );
			growPipe( mesh, n.steel, way, core + 0.5 * z.rib, k, ( u, a ) => {

				const side = Math.sin( a ), t = Math.abs( Math.atan2( side, Math.cos( a ) ) ) / Math.PI - 0.5, along = ( u + ( side > 0 ? 1 : - 1 ) * t * tilt + ( side > 0 ? 0 : 0.4 * z.apart ) ) / z.apart, off = Math.abs( along - Math.round( along ) ) * z.apart;
				const moon = z.rib * Math.max( 0, 1 - ( 2.15 * t ) ** 2 ) ** 0.55 * smoothstep( 0.0021, 0.0008, off ), spine = z.spine * smoothstep( 0.0021, 0.0009, ( 0.5 - Math.abs( t ) ) * Math.PI * core );
				return end( u ) * ( core + Math.max( moon, spine ) );

			} );
			touched( mesh, 'steel', ( p ) => {

				const r = Math.hypot( p.y, p.z - sway * Math.sin( 2.3 * p.x + o ) ), proud = smoothstep( core + 0.0002, core + z.rib, r );
				shaded( p, 1 + 0.2 * uneven( p.x / 0.05 + o, p.y / 0.02, p.z / 0.02 ) );
				tinted( p, [ 0.2, 0.2, 0.2 ], 0.3 * proud, 0.38 );
				rusts( p, rust + 0.3 * uneven( p.x / 0.12 + o, p.y / 0.03, p.z / 0.03 ) + 0.12 * ( 1 - 0.7 * proud ) + 0.6 * smoothstep( 0.012, 0, 0.5 * long - Math.abs( p.x ) ), o, 1 );

			} );

		} );
		const r1 = n.thick.core + n.thick.rib, r2 = n.thin.core + n.thin.rib, y1 = low + r1, y2 = y1 + r1 + r2 - 0.0008, xs: number[] = [], zs: number[] = [];
		for ( let k = 0; k < 6; k ++ ) {

			const z = ( k - 2.5 ) * g + jog( s, 0.006 );
			zs.push( z );
			s.place( bar( 'bar', n.thick, 1.46, k % 4, [ 0.46, 0.26, 0.62, 0.38 ][ k % 4 ] ), [ jog( s, 0.03 ), y1, z ], [ s.rng() < 0.5 ? 1 : - 1, 0, jog( s, 0.004 ) ], Y );

		}
		for ( let k = 0; k < 9; k ++ ) {

			const x = ( k - 4 ) * g + jog( s, 0.007 );
			xs.push( x );
			s.place( bar( 'cross bar', n.thin, 1.0, k % 4, [ 0.34, 0.6, 0.24, 0.48 ][ k % 4 ] ), [ x, y2, jog( s, 0.02 ) ], [ jog( s, 0.005 ), 0, s.rng() < 0.5 ? 1 : - 1 ], Y );

		}
		// two wires slung under a crossing from corner to corner, drawn up and twisted with the hook
		const tie = ( which: number ) => own( s, 'tie', [ which ], ( mesh, k ) => {

			const o = 0.4 * which, a = r1 + 0.0012, b = r2 + 0.0012, h = r1 + r2 - 0.0008, twist: Vec[] = [];
			for ( const e of [ 1, - 1 ] ) {

				const f = 0.0011 * e, loop: Vec[] = [ [ 0.002, h + 0.55 * b + 0.004, 0.002 ], [ 0.72 * b, h + 0.86 * b, 0.72 * b ], [ 1.12 * b, h - 0.1 * b, 1.0 * a ], [ 1.05 * b, 0, 1.12 * a ], [ 0.72 * a, - 0.8 * a, 0.72 * a ], [ 0, - 1.05 * a, 0 ], [ - 0.72 * a, - 0.8 * a, - 0.72 * a ], [ - 1.05 * b, 0, - 1.12 * a ], [ - 1.12 * b, h - 0.1 * b, - 1.0 * a ], [ - 0.72 * b, h + 0.86 * b, - 0.72 * b ], [ - 0.002, h + 0.55 * b + 0.004, - 0.002 ] ].map( ( [ x, y, z ] ): Vec => [ x + f, y, z - f ] );
				const way = wayOf( bentAt( loop, 0.0022, 4 ), BELOW );
				growPipe( mesh, n.wire, way, 0.0006, k + e );
				// (its tail, bent over where it stood in the way)
				twist.length = 0;
				for ( let i = 0; i <= 90; i ++ ) { const t = i / 90, c = 0.75 * i + ( e > 0 ? 0 : Math.PI ), lie = t * t * 0.019; twist.push( [ 0.0008 * Math.cos( c ) + lie * Math.cos( o * 3 ), h + b + 0.002 + 0.02 * t * ( 1 - 0.45 * t ) , 0.0008 * Math.sin( c ) + lie * Math.sin( o * 3 ) ] ); }
				const tail = wayOf( twist, BELOW );
				growPipe( mesh, n.wire, tail, 0.0006, k + 3 * e, drawnIn( 0.0006, tail.long ) );

			}

		} );
		xs.forEach( ( x, i ) => zs.forEach( ( z, j ) => { if ( ( i + j ) % 2 === 0 || s.rng() < 0.12 ) s.place( tie( Math.floor( s.rng() * 6 ) ), [ x, y1, z ], s.rng() < 0.5 ? X : [ - 1, 0, 0 ], Y ); } ) );
		for ( const [ x, j ] of [ [ - 0.53, 1 ], [ 0.08, 1 ], [ 0.52, 1 ], [ - 0.22, 4 ], [ 0.38, 4 ], [ - 0.23, 0 ], [ 0.68, 0 ] ] ) s.place( carved( s, 'spacer', n.block, 4 ), [ x, slab + 0.015, zs[ j ] ], [ 1, 0, jog( s, 0.3 ) ], Y );
		s.place( carved( s, 'floor', n.floor, 1 ), [ 0, slab / 2, 0 ], X, Y );

	},
};
