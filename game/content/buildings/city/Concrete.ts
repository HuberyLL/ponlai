// Concrete as a modern city shows it, and the stone it clads its walls and floors with: concrete that kept
// the face of its formwork, precast panels, terrazzo, hollow blocks, kerbstones, granite, marble.
//
// What a machine made is even: its sizes, its joints, its planes. What differs from one piece to the next is
// how the mix set, what ran over it and who walked on it. So most parts here are plates: a level face whose
// relief and colour are both read from one rule at each place of it, as a seam in the formwork is at once a
// thin fin, a dark line and the place the water leaked from. In those rules x runs along the face, and y up
// the wall or away over the floor.
//
// Sizes: Japanese formwork 900 by 1800 with its ties 600 and 450 apart, a tie's hole 30 across; a block 390
// by 190 by 190 with walls of 32; a half-battered kerb 125 by 255 by 915; cladding 30 thick, its joints 8.
import type { MasonryBlock as Block, Carved, Colour, Form, PartMaterial, Placed, Point, Structure, ThinSheet, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { growCarved, growSheet } from '../../../../packages/render/building.ts';
import { hash3i, noise3, smoothstep } from '../../../../packages/render/data.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y, Z, bedded, block, carved, jog, laidInCourses, lying } from '../Laying.ts';
import { type Mineral, BRASS, METAL, RUST, TONES, box, bright, sharp } from '../Making.ts';

const { mortar } = COMMON, stone = COMMON.materials.stone as Mineral, lime = COMMON.materials.lime as Mineral;

// ---- a plate: one rule for its relief, one for its colour

type Mesh = Parameters<typeof growCarved>[ 0 ];
type Surface = ReturnType<Mesh[ 'surface' ]>;
type Skin = Carved[ 'skin' ];
/** What a place of a face looks like: `t` holds its colour and its roughness and is changed. What it returns is how much of its finish has gone there. */
export type Tint = ( x: number, y: number, out: number, t: Float64Array ) => number | void;
export type Relief = ( x: number, y: number ) => number;

export const clamp = ( v: number, a = 0, b = 1 ): number => Math.max( a, Math.min( b, v ) );
export const mix = ( a: number, b: number, k: number ): number => a + ( b - a ) * k;
/** Waves of three sizes, the longest 1 long. */
export const waves = ( x: number, y: number, own: number ): number => noise3( x, y, own ) + 0.5 * noise3( 2.1 * x, 2.1 * y, own + 7.3 ) + 0.25 * noise3( 4.3 * x, 4.3 * y, own + 3.1 );
export const blend = ( t: Float64Array, c: Colour, k: number ): void => { for ( let e = 0; e < 3; e ++ ) t[ e ] += ( c[ e ] - t[ e ] ) * k; };
export const shade = ( t: Float64Array, k: number ): void => { for ( let e = 0; e < 3; e ++ ) t[ e ] *= k; };
export const colour = ( t: Float64Array, c: Colour, light = 1 ): void => { for ( let e = 0; e < 3; e ++ ) t[ e ] = c[ e ] * light; };

/** Something of irregular outline strewn over a face: how far apart, its least and greatest radius, metres, the share of places that have one, and how many sides it has, 0 a pebble. */
export interface Strewn { every: number; radius: readonly [ number, number ]; share: number; sides: number }
/** What lies at a place: how deep within its rim that is, metres, below 0 beside all of them, its radius, a number of its own from 0 to 1, which of the lists it is of, and where in it the place lies, -1 to 1. */
export const FOUND = { deep: - 1, r: 1, id: 0, of: 0, u: 0, v: 0 };
/** Looks for it, the first of the lists first: a later one fills what those before it left open. */
export function strewn( lists: readonly Strewn[], x: number, y: number, own: number ): typeof FOUND {

	FOUND.deep = - 1;
	for ( let k = 0; k < lists.length; k ++ ) {

		const { every, radius, share, sides } = lists[ k ], o = own + 40 * k, X = x / every, Y = y / every, I = Math.floor( X ), J = Math.floor( Y );
		for ( let j = J - 1; j <= J + 1; j ++ ) for ( let i = I - 1; i <= I + 1; i ++ ) {

			if ( hash3i( i, j, o ) >= share ) continue;
			const dx = x - ( i + 0.5 + 0.8 * ( hash3i( i, j, o + 1 ) - 0.5 ) ) * every, dy = y - ( j + 0.5 + 0.8 * ( hash3i( i, j, o + 2 ) - 0.5 ) ) * every, r = mix( radius[ 0 ], radius[ 1 ], hash3i( i, j, o + 3 ) ** 1.4 );
			if ( dx * dx + dy * dy > 1.7 * r * r ) continue;
			const a = 6.2832 * hash3i( i, j, o + 4 ), c = Math.cos( a ), s = Math.sin( a ), u = ( dx * c + dy * s ) / r, v = ( dy * c - dx * s ) / r;
			let d = Infinity;
			if ( sides ) for ( let e = 0; e < sides; e ++ ) {

				const w = ( e + 0.7 * ( hash3i( i, j, o + 5 + e ) - 0.5 ) ) / sides * 6.2832;
				d = Math.min( d, 0.62 + 0.46 * hash3i( i, j, o + 15 + e ) - u * Math.cos( w ) - v * Math.sin( w ) );

			} else d = 1 - ( Math.abs( u ) ** 2.3 + Math.abs( v / ( 0.5 + 0.48 * hash3i( i, j, o + 5 ) ) ) ** 2.3 ) ** ( 1 / 2.3 );
			if ( d * r <= FOUND.deep ) continue;
			FOUND.deep = d * r;
			FOUND.r = r;
			FOUND.id = hash3i( i, j, o + 30 );
			FOUND.of = k;
			FOUND.u = u;
			FOUND.v = v;

		}
		if ( FOUND.deep > 0 ) return FOUND;

	}
	return FOUND;

}

/** Grains grown up against one another: `id` is the number of the one a place lies in, `rim` how far it is to the next, a share of `size`, and `pair` a number of the border between the two. */
export const GRAIN = { id: 0, rim: 0, pair: 0 };
export function grained( x: number, y: number, size: number, own: number ): typeof GRAIN {

	const X = x / size, Y = y / size, I = Math.floor( X ), J = Math.floor( Y );
	let a = 9, b = 9, mine = 0, other = 0;
	for ( let j = J - 1; j <= J + 1; j ++ ) for ( let i = I - 1; i <= I + 1; i ++ ) {

		const d = Math.hypot( i + hash3i( i, j, own ) - X, j + hash3i( i, j, own + 1 ) - Y );
		if ( d < a ) {

			b = a;
			other = mine;
			a = d;
			mine = hash3i( i, j, own + 2 );

		} else if ( d < b ) {

			b = d;
			other = hash3i( i, j, own + 2 );

		}

	}
	GRAIN.id = mine;
	GRAIN.rim = ( b - a ) / 2;
	GRAIN.pair = ( mine + other ) * 7.13 % 1;
	return GRAIN;

}

/** How much of a stain that runs down from a place reaches another, 0 to 1. */
export function ran( x: number, y: number, [ x0, y0 ]: Point, wide: number, long: number, own: number ): number {

	const t = ( y0 - y ) / long;
	if ( t <= 0 || t >= 1 ) return 0;
	const off = Math.abs( x - x0 - 0.35 * wide * noise3( y / 0.09, own, 2.7 ) ) / ( wide * ( 0.55 + 0.35 * t + 0.35 * noise3( y / 0.05, own, 8.1 ) ) );
	return smoothstep( 1, 0.25, off ) * ( 1 - t ) ** 1.2 * smoothstep( 0, 0.03, t ) * ( 0.75 + 0.5 * noise3( x / 0.004, y / 0.06, own ) );

}

/** The three numbers of a vertex; the list they lie in is kept in blocks, whose borders may run between them. */
const three = ( of: Surface[ 'position' ], v: number ): Vec => [ of.get( 3 * v ), of.get( 3 * v + 1 ), of.get( 3 * v + 2 ) ];

/** Where the rain has run down a wall, about -1 to 1: in broad veils with finer threads in them, that start and end and give way to one another. */
export const rained = ( x: number, y: number, own: number ): number => { const sway = 0.012 * noise3( x / 0.2, y / 0.35, own ); return 0.75 * noise3( ( x + sway ) / 0.075, y / 0.55, own + 2 ) + 0.42 * noise3( ( x + sway ) / 0.021, y / 0.3, own + 5 ) + 0.2 * noise3( ( x + sway ) / 0.0075, y / 0.16, own + 9 ) + 0.25 * noise3( x / 0.12, y / 0.12, own + 6 ); };

/** Colours what has grown, place by place. */
export function tinted( s: Surface, tint: Tint ): void {

	for ( let v = 0; v < s.count; v ++ ) {

		const p = 3 * v, gone = tint( s.position.get( p ), - s.position.get( p + 2 ), s.position.get( p + 1 ), s.tone.slice( 4 * v, 4 * v + 4 ) );
		if ( typeof gone === 'number' ) s.uv.slice( 2 * v, 2 * v + 2 )[ 1 ] = gone;

	}

}

export interface Plate {
	wide: number;
	high: number;
	/** how far its face is folded back at its rim, metres, 0 not at all, and how far that edge is rounded */
	rim: number;
	round: number;
}
/** One plate, its middle at 0, its face toward y: up the wall or away over the floor is against z. Down its sides its rule of colour goes on as if they lay flat beside it: other stones are cut through there, and none is drawn out into a stripe. */
export function plate( mesh: Mesh, n: ThinSheet, { wide, high, rim, round }: Plate, up: Relief, tint: Tint, seed: number, hole?: Relief ): void {

	// (what is folded back goes on behind for a little, where it is closed and nobody looks; but the wall of a hole is made by that closing, so there it stays deep)
	const deep = rim > 0 ? rim + 0.018 : 0, nu = Math.round( wide / n.fine ), nv = Math.round( high / n.fine ), du = wide / nu, dv = high / nv, ku = Math.ceil( deep / du ), kv = Math.ceil( deep / dv ), quarter = round * Math.PI / 2;
	const folded = ( s: number, half: number ): [ number, number ] => {

		const over = rim > 0 ? Math.abs( s ) - half + round : 0, e = Math.sign( s );
		if ( over <= 0 ) return [ s, 0 ];
		return over < quarter ? [ e * ( half - round + round * Math.sin( over / round ) ), round * ( 1 - Math.cos( over / round ) ) ] : [ e * half, round + over - quarter ];

	};
	growSheet( mesh, { ...n, along: du, fine: dv, back: hole ? 0.02 : 0.02 - ( deep - rim ) }, [ wide + 2 * ku * du, high + 2 * kv * dv ], ( u, v ) => {

		const [ x, a ] = folded( u, wide / 2 ), [ z, b ] = folded( v, high / 2 );
		return [ x, up( x, - z ) - Math.max( a, b ), z ];

	}, seed, hole && ( ( u, v ) => hole( u, - v ) ) );
	const flat = ( s: number, half: number, out: number ) => deep > 0 && Math.abs( s ) > half - 1e-5 ? s + Math.sign( s ) * Math.max( 0, - out ) : s;
	tinted( mesh.surface( n.surface ), ( x, y, out, t ) => tint( flat( x, wide / 2, out ), flat( y, high / 2, out ), out, t ) );

}
/** The kind of a plate, grown by `grow` from a number of its own. */
export const plated = ( s: Structure, name: string, form: ReadonlyArray<number | string>, variants: number, grow: ( mesh: Mesh, own: number ) => void ): number => s.kind( name, form, variants, grow );

/** What a plate starts from: no marks, no stains, a thin sheet of points; its rule says the rest. */
export const PLAIN: Skin = { beds: [ [ 0.35, 0.34, 0.32 ] ], band: 40, differ: 0, drift: [ 0.3, 0 ], mottle: [], grime: { colour: [ 0.1, 0.09, 0.075 ], most: 0.3, from: 0.3 }, edge: 0.02, top: 0, coats: [], roughness: [ 0.85, 0.3 ] };
export const BARE: Omit<ThinSheet, 'surface'> = { thick: 0, waves: [], face: {}, torn: {}, marks: [], skin: PLAIN, fresh: { colour: [ 0.4, 0.39, 0.37 ], share: 0 }, fine: 0.0015 };

// ---- what it is made of

const CEMENT: Mineral = {
	...lime, shine: 0.25, grain: { ...lime.grain, rough: { length: 0.008, high: 0.00016, fall: 0.75 }, grains: [ { size: 0.0009, high: 0.0001, differ: 0.12, share: 0.7 }, { size: 0.0024, high: 0.00008, differ: 0.1, share: 0.3 } ], pits: [ { every: 0.009, radius: [ 0.0002, 0.0009 ], deep: 0.9, share: 0.25 } ], cracks: undefined, shade: 0.2, stain: 0.07 },
	weathering: { grime: { colour: [ 0.13, 0.12, 0.1 ], open: 0.1, low: 0.5 }, lichen: { colours: [ [ 0.3, 0.32, 0.25 ], [ 0.42, 0.4, 0.3 ] ], share: 0 }, soaked: [ 0.52, 0.51, 0.5 ], slick: 0.25, moss: 0.4 },
};
/** Polished stone: a mirror with hardly any grain; where the finish has gone, the stone as it was sawn. */
const POLISHED: Mineral = { ...stone, shine: 0.45, finish: { shine: 0.5, grain: 0.015 }, grain: { ...stone.grain, rough: { length: 0.006, high: 0.00016, fall: 0.8 }, grains: [ { size: 0.0016, high: 0.00016, differ: 0.12, share: 0.8 } ], pits: [ { every: 0.008, radius: [ 0.0003, 0.0009 ], deep: 0.6, share: 0.2 } ], shade: 0.2, stain: 0.05 }, weathering: { ...CEMENT.weathering, grime: { colour: [ 0.2, 0.185, 0.16 ], open: 0.02, low: 0.1 }, moss: 0 } };
export const CITY_MINERALS = {
	concrete: CEMENT, polished: POLISHED,
	// what lay against a varnished board: the skin of the cement, as smooth as that was
	smooth: { ...CEMENT, shine: 0.32, grain: { ...CEMENT.grain, rough: { length: 0.012, high: 0.00004, fall: 0.8 }, grains: [ { size: 0.0012, high: 0.00001, differ: 0.06, share: 0.6 } ], pits: [ { every: 0.007, radius: [ 0.0002, 0.0007 ], deep: 0.8, share: 0.16 } ], shade: 0.16, stain: 0.06 } } as Mineral,
	// the coarse face of a block pressed from an almost dry mix: more holes than skin
	pressed: { ...CEMENT, shine: 0.2, grain: { ...CEMENT.grain, side: 0.16, rough: { length: 0.006, high: 0.0004, fall: 0.6 }, grains: [ { size: 0.0013, high: 0.0004, differ: 0.2, share: 0.85 }, { size: 0.003, high: 0.0005, differ: 0.2, share: 0.4 } ], pits: [ { every: 0.0045, radius: [ 0.0004, 0.0013 ], deep: 0.9, share: 0.45 } ], shade: 0.42 } } as Mineral,
	// stones washed or worn clean
	gravel: { ...stone, shine: 0.4, grain: { ...stone.grain, rough: { length: 0.006, high: 0.00005, fall: 0.8 }, grains: [ { size: 0.0009, high: 0.00002, differ: 0.1, share: 0.7 } ], pits: [ { every: 0.007, radius: [ 0.0002, 0.0007 ], deep: 0.6, share: 0.2 } ], shade: 0.24, stain: 0.08 }, weathering: { ...CEMENT.weathering, moss: 0.3 } } as Mineral,
	// asphalt, and the tar in its cracks where it is whole
	asphalt: { ...stone, shine: 0.32, finish: { shine: 0.5, grain: 0.25 }, grain: { ...stone.grain, side: 0.16, rough: { length: 0.005, high: 0.0003, fall: 0.6 }, grains: [ { size: 0.0011, high: 0.0003, differ: 0.3, share: 0.8 }, { size: 0.0026, high: 0.0003, differ: 0.25, share: 0.4 } ], pits: [ { every: 0.005, radius: [ 0.0003, 0.0012 ], deep: 0.8, share: 0.4 } ], shade: 0.4, stain: 0.08 }, weathering: { ...CEMENT.weathering, grime: { colour: [ 0.15, 0.135, 0.11 ], open: 0.12, low: 0.3 }, moss: 0.2 } } as Mineral,
	lime: lime, earth: COMMON.materials.earth, steel: METAL.steel, bronze: METAL.bronze, iron: COMMON.materials.iron,
} as const satisfies Record<string, PartMaterial>;
const MATERIALS: Record<string, PartMaterial> = CITY_MINERALS;

// ---- the numbers

const RUSTY: Colour = [ 0.255, 0.125, 0.056 ], SOOT: Colour = [ 0.085, 0.082, 0.073 ];
const FAIRFACE = { sheet: { ...BARE, surface: 'smooth', fine: 0.0014 } as ThinSheet, wide: 1.9, high: 1.42, panel: [ 1.8, 0.9 ], seam: [ 0.42, - 0.3 ], ties: { across: [ 0.3, 0.9, 1.5 ], up: [ 0.225, 0.675 ], radius: 0.015, deep: 0.0075 }, tone: [ 0.375, 0.366, 0.345 ] as Colour, dark: [ 0.215, 0.21, 0.198 ] as Colour, pale: [ 0.5, 0.49, 0.462 ] as Colour };
/** What the cone at a tie's end left, closed with mortar a little behind the face; it lies along x, its mouth at 0. */
const CUP: Carved = {
	...BARE, surface: 'smooth', form: { kind: 'turned', straight: true, line: sharp( [ - 0.03, 0 ], [ - 0.03, 0.0195 ], [ - 0.0014, 0.0195 ], [ - 0.0009, 0.0152 ], [ - FAIRFACE.ties.deep, 0.0138 ], [ - FAIRFACE.ties.deep + 0.0008, 0 ] ) }, edge: 0.0004, wears: 0.02, warped: { length: 0.014, high: 0.0006 }, fine: 0.0007,
	skin: { ...PLAIN, beds: [ [ 0.3, 0.292, 0.274 ], [ 0.25, 0.243, 0.228 ], [ 0.34, 0.332, 0.312 ] ], differ: 0.12, mottle: [ [ 0.006, 0.08 ] ], grime: { colour: [ 0.09, 0.085, 0.075 ], most: 0.75, from: 0.06 } },
};
const BOARDED = { sheet: { ...BARE, surface: 'smooth', fine: 0.0012 } as ThinSheet, wide: 1.6, high: 1.2, boards: [ 0.118, 0.142, 0.105, 0.13, 0.15, 0.11, 0.136, 0.122, 0.146, 0.108, 0.128 ], year: 0.0052, tone: [ 0.35, 0.337, 0.31 ] as Colour, dark: [ 0.17, 0.162, 0.147 ] as Colour, pale: [ 0.47, 0.455, 0.425 ] as Colour };
const AGGREGATE = {
	sheet: { ...BARE, surface: 'gravel', fine: 0.00115 } as ThinSheet, high: 1.06, joint: 0.018, border: 0.038, matrix: [ 0.4, 0.375, 0.325 ] as Colour,
	stones: [ { every: 0.026, radius: [ 0.0095, 0.0175 ], share: 0.8, sides: 0 }, { every: 0.0165, radius: [ 0.0062, 0.0108 ], share: 0.85, sides: 0 }, { every: 0.0092, radius: [ 0.003, 0.0055 ], share: 0.55, sides: 0 } ] as Strewn[],
	colours: [ [ 0.42, 0.37, 0.29 ], [ 0.52, 0.48, 0.4 ], [ 0.29, 0.21, 0.145 ], [ 0.27, 0.265, 0.25 ], [ 0.56, 0.54, 0.49 ], [ 0.36, 0.25, 0.155 ], [ 0.16, 0.155, 0.145 ], [ 0.45, 0.41, 0.34 ], [ 0.34, 0.33, 0.3 ], [ 0.3, 0.2, 0.15 ], [ 0.38, 0.36, 0.32 ], [ 0.23, 0.22, 0.205 ], [ 0.48, 0.45, 0.39 ] ] as Colour[],
};
const TERRAZZO = {
	sheet: { ...BARE, surface: 'polished', fine: 0.00095 } as ThinSheet, strip: { ...BRASS, form: { kind: 'box', size: [ 1, 0.02, 0.003 ] }, face: {}, torn: {}, marks: [], fresh: { colour: [ 0.6, 0.42, 0.18 ], share: 0 }, edge: 0.0003, wears: 0.1, fine: 0.0008 } as Carved,
	field: { cement: [ 0.44, 0.43, 0.4 ] as Colour, chips: [ { every: 0.02, radius: [ 0.004, 0.0105 ], share: 0.8, sides: 6 }, { every: 0.0095, radius: [ 0.002, 0.0048 ], share: 0.88, sides: 6 }, { every: 0.0046, radius: [ 0.0009, 0.002 ], share: 0.65, sides: 5 } ] as Strewn[], colours: [ [ 0.71, 0.69, 0.64 ], [ 0.66, 0.63, 0.57 ], [ 0.055, 0.055, 0.056 ], [ 0.74, 0.725, 0.69 ], [ 0.23, 0.24, 0.225 ], [ 0.5, 0.36, 0.235 ], [ 0.68, 0.66, 0.62 ], [ 0.11, 0.105, 0.1 ] ] as Colour[] },
	band: { cement: [ 0.21, 0.075, 0.05 ] as Colour, chips: [ { every: 0.017, radius: [ 0.0035, 0.0085 ], share: 0.72, sides: 6 }, { every: 0.0085, radius: [ 0.0018, 0.0042 ], share: 0.85, sides: 6 }, { every: 0.0046, radius: [ 0.0009, 0.002 ], share: 0.6, sides: 5 } ] as Strewn[], colours: [ [ 0.66, 0.6, 0.51 ], [ 0.42, 0.2, 0.14 ], [ 0.72, 0.68, 0.61 ], [ 0.065, 0.055, 0.05 ], [ 0.52, 0.31, 0.22 ] ] as Colour[] },
};

/** A column of about 1965 whose corner has come off: half its breadth, its height, where the bar in it lies, and what it is made of. */
const HALF = 0.17, TALL = 1.36, BAR = HALF - 0.044;
const COLUMN: ThinSheet = {
	...BARE, surface: 'concrete', fine: 0.00125, face: { grain: { length: 0.08, high: 0.0006, fall: 0.8, least: 0.002 }, pits: [ { every: 0.017, radius: [ 0.0008, 0.0032 ], deep: 0.7, share: 0.24, crowd: 0.1 } ] }, marks: [ { kind: 'drawn', on: [ 'top' ], apart: 0.0034, long: 0.3, high: 0.0002, grit: { per: 5, long: 0.1, deep: 0.0005 } } ],
	skin: { ...PLAIN, beds: [ [ 0.33, 0.315, 0.285 ], [ 0.3, 0.287, 0.26 ], [ 0.36, 0.345, 0.312 ] ], drift: [ 0.25, 0.12 ], mottle: [ [ 0.05, 0.05 ], [ 0.011, 0.04 ] ], grime: { colour: [ 0.11, 0.1, 0.08 ], most: 0.6, from: 0.15 }, edge: 0.1, coats: [ { colour: [ [ 0.2, 0.195, 0.17 ], [ 0.13, 0.127, 0.11 ] ], share: 0.3, cover: 0.5, length: 0.1, roughness: 0.93 } ] },
};
/** iron that has gone to dark leaves under the concrete, orange only where it is young */
const OXIDE: Skin = { ...RUST, beds: [ [ 0.105, 0.052, 0.03 ], [ 0.075, 0.042, 0.029 ], [ 0.145, 0.066, 0.031 ] ], coats: [ { ...RUST.coats[ 0 ], share: 0.24, cover: 0.55 }, RUST.coats[ 1 ] ] };
const BAR_SHEET: ThinSheet = { ...BARE, surface: 'iron', face: { grain: { length: 0.02, high: 0.0007, fall: 0.6, least: 0.0008 }, pits: [ { every: 0.007, radius: [ 0.0006, 0.0024 ], deep: 0.4, share: 0.5, crowd: 0.03 } ] }, skin: OXIDE, fine: 0.0008 };
const TIE: Omit<Carved, 'form'> = { surface: 'iron', face: { grain: { length: 0.02, high: 0.0006, fall: 0.6, least: 0.0008 } }, torn: {}, marks: [], skin: OXIDE, fresh: { colour: [ 0.2, 0.1, 0.05 ], share: 0 }, edge: 0.0004, wears: 0.1, warped: { length: 0.03, high: 0.0007 }, fine: 0.0009 };

/** A hollow block, its two holes a little wider at the foot, their corners round. */
const HOLLOW = ( () => {

	const [ long, tall, deep ] = [ 0.39, 0.19, 0.19 ], a = 0.0765, b = 0.063, r = 0.024, core = ( x: number ): Placed => ( { less: true, soft: 0.001, turn: [ Math.PI / 2, 0, 0 ], at: [ x, 0, 0 ], form: { kind: 'sawn', thick: 0.3, line: ( [ [ 1, 1 ], [ - 1, 1 ], [ - 1, - 1 ], [ 1, - 1 ] ] as const ).flatMap( ( [ p, q ] ): Point[] => { const one: Point = [ p * a, q * ( b - r ) ], bend: Point = [ p * ( a - 0.3 * r ), q * ( b - 0.3 * r ) ], two: Point = [ p * ( a - r ), q * b ]; return p * q > 0 ? [ one, one, bend, two, two ] : [ two, two, bend, one, one ]; } ) } } );
	return {
		surface: 'pressed', form: { kind: 'joined', of: [ box( [ long, tall, deep ], [ 0, 0, 0 ] ), core( - 0.091 ), core( 0.091 ) ] } as Form, edge: 0.0022, wears: 0.05, warped: { length: 0.05, high: 0.0007 }, chips: { per: 5, deep: [ 0.001, 0.009 ], long: [ 2.5, 6 ] }, fine: 0.0016,
		face: { dishes: [ { size: 0.0062, deep: 0.0007, worn: 1 } ], grain: { length: 0.012, high: 0.0006, fall: 0.5, least: 0.001 }, pits: [ { every: 0.0085, radius: [ 0.001, 0.0036 ], deep: 0.8, share: 0.55, crowd: 0.05 } ] }, torn: { dishes: [ { size: 0.008, deep: 0.002, worn: 1 } ], grain: { length: 0.01, high: 0.0012, fall: 0.5, least: 0.001 } }, marks: [],
		skin: { ...PLAIN, beds: [ [ 0.35, 0.34, 0.317 ], [ 0.31, 0.302, 0.283 ], [ 0.385, 0.373, 0.345 ], [ 0.33, 0.315, 0.285 ] ], differ: 0.12, drift: [ 0.12, 0.1 ], mottle: [ [ 0.02, 0.05 ], [ 0.005, 0.08 ] ], grime: { colour: [ 0.12, 0.112, 0.098 ], most: 0.7, from: 0.12 }, edge: 0.12, coats: [ { colour: [ [ 0.24, 0.23, 0.205 ], [ 0.19, 0.182, 0.16 ] ], share: 0.22, cover: 0.4, length: 0.09, roughness: 0.94 } ], roughness: [ 0.94, 0.35 ] }, fresh: { colour: [ 0.42, 0.41, 0.38 ], share: 0.5 },
	} as const satisfies Carved;

} )();
const JOINTED: Omit<Carved, 'form'> = {
	surface: 'lime', edge: 0.0015, wears: 0.05, warped: { length: 0.03, high: 0.0024 }, fine: 0.0016, face: { grain: { length: 0.012, high: 0.0009, fall: 0.6, least: 0.0012 }, pits: [ { every: 0.012, radius: [ 0.0006, 0.0022 ], deep: 0.8, share: 0.35, crowd: 0.04 } ] }, torn: {}, marks: [], fresh: { colour: [ 0.5, 0.48, 0.44 ], share: 0 },
	skin: { ...PLAIN, beds: [ [ 0.44, 0.425, 0.39 ], [ 0.4, 0.385, 0.35 ], [ 0.48, 0.465, 0.43 ] ], drift: [ 0.12, 0.12 ], mottle: [ [ 0.02, 0.07 ], [ 0.004, 0.08 ] ], grime: { colour: [ 0.16, 0.15, 0.13 ], most: 0.6, from: 0.14 }, coats: [ { colour: [ [ 0.27, 0.26, 0.23 ], [ 0.22, 0.21, 0.185 ] ], share: 0.25, cover: 0.45, length: 0.07, roughness: 0.94 } ] },
};

/** Pressed kerbstones: a front that leans back over its upper part, its edge round. */
const KERB = ( () => {

	const stoneOf = ( line: Point[], long = 0.911 ): Carved => ( {
		surface: 'concrete', form: { kind: 'run', long, line }, edge: 0.0025, wears: 0.09, warped: { length: 0.3, high: 0.0012 }, chips: { per: 3.5, deep: [ 0.001, 0.015 ], long: [ 3, 8 ] }, fine: 0.0015,
		face: { grain: { length: 0.05, high: 0.0005, fall: 0.7, least: 0.0015 }, pits: [ { every: 0.012, radius: [ 0.0006, 0.0026 ], deep: 0.7, share: 0.35, crowd: 0.09 } ] }, torn: { dishes: [ { size: 0.009, deep: 0.002, worn: 1 } ], grain: { length: 0.01, high: 0.001, fall: 0.6, least: 0.0015 } }, marks: [], fresh: { colour: [ 0.45, 0.425, 0.38 ], share: 0.6 },
		skin: { ...PLAIN, beds: [ [ 0.255, 0.245, 0.22 ], [ 0.225, 0.217, 0.196 ], [ 0.285, 0.272, 0.243 ] ], differ: 0.1, drift: [ 0.2, 0.1 ], mottle: [ [ 0.03, 0.05 ], [ 0.005, 0.07 ] ], grime: { colour: [ 0.13, 0.12, 0.1 ], most: 0.6, from: 0.15 }, edge: 0.12, coats: [ { colour: [ [ 0.27, 0.255, 0.22 ], [ 0.21, 0.2, 0.17 ] ], share: 0.35, cover: 0.45, length: 0.11, roughness: 0.92 } ] },
	} );
	return {
		kerb: stoneOf( [ ...sharp( [ - 0.125, - 0.145 ], [ 0, - 0.145 ], [ 0, 0.045 ] ), [ - 0.012, 0.09 ], [ - 0.016, 0.1 ], [ - 0.023, 0.107 ], [ - 0.034, 0.11 ], ...sharp( [ - 0.05, 0.11 ], [ - 0.125, 0.11 ] ) ] ),
		channel: stoneOf( [ ...sharp( [ 0.004, - 0.12 ], [ 0.204, - 0.12 ], [ 0.204, 0.002 ] ), [ 0.17, - 0.001 ], [ 0.12, - 0.008 ], [ 0.06, - 0.011 ], [ 0.02, - 0.008 ], ...sharp( [ 0.004, - 0.004 ] ) ], 0.606 ),
	};

} )();

/** Granite by its crystals: how large, metres, the colours of the pale ones, of the clear ones and of the black, and the share of the last two. */
export interface Granite { size: number; pale: Colour[]; clear: Colour; black: Colour; shares: [ number, number ] }
const GRANITE = {
	sheet: { ...BARE, surface: 'polished', fine: 0.001 } as ThinSheet, slab: [ 0.9, 0.6 ], joint: 0.008,
	dark: { size: 0.0037, pale: [ [ 0.075, 0.075, 0.078 ], [ 0.055, 0.056, 0.059 ], [ 0.105, 0.104, 0.105 ], [ 0.045, 0.046, 0.048 ] ], clear: [ 0.034, 0.035, 0.037 ], black: [ 0.015, 0.015, 0.016 ], shares: [ 0.25, 0.26 ] } as Granite,
	light: { size: 0.0056, pale: [ [ 0.47, 0.44, 0.405 ], [ 0.41, 0.385, 0.355 ], [ 0.54, 0.51, 0.475 ], [ 0.45, 0.4, 0.35 ] ], clear: [ 0.24, 0.232, 0.22 ], black: [ 0.055, 0.052, 0.05 ], shares: [ 0.3, 0.17 ] } as Granite,
	seal: { ...JOINTED, surface: 'concrete', warped: undefined, form: { kind: 'box', size: [ 1, 1, 1 ] }, edge: 0.001, fine: 0.0014, face: { grain: { length: 0.05, high: 0.0004, fall: 0.8, least: 0.002 } }, skin: { ...PLAIN, beds: [ [ 0.085, 0.083, 0.079 ] ], roughness: [ 0.6, 0.3 ] } } as Carved,
	back: { ...mortar, surface: 'concrete', skin: { ...PLAIN, beds: [ [ 0.2, 0.192, 0.175 ] ] } } as Block, metal: { ...TIE, ...bright( TONES.steel, { gone: 0.02 } ), warped: undefined, face: {} } as Omit<Carved, 'form'>,
};
const MARBLE = {
	sheet: { ...BARE, surface: 'polished', fine: 0.0011 } as ThinSheet, side: 0.6, band: 0.13, joint: 0.0012, ground: [ 0.725, 0.715, 0.69 ] as Colour, cloud: [ 0.46, 0.465, 0.465 ] as Colour, vein: [ 0.19, 0.187, 0.18 ] as Colour, gold: [ 0.5, 0.385, 0.225 ] as Colour, black: [ 0.017, 0.017, 0.018 ] as Colour, white: [ 0.64, 0.625, 0.59 ] as Colour,
	grout: { ...mortar, surface: 'concrete', size: [ 1, 1, 0.04 ], skin: { ...PLAIN, beds: [ [ 0.33, 0.31, 0.27 ] ] } } as Block,
};

/** A road: its stones, the tar between them, what was painted on it, a crack that was filled, a trench that was closed. */
export interface Road {
	sheet: ThinSheet;
	stones: readonly Strewn[];
	colours: readonly Colour[];
	tar: Colour;
	/** how much of the tar has gone from the tops of its stones, 0 to 1 */
	worn: number;
	/** the middle of a wheel's track, metres along x, and half its breadth */
	track?: readonly [ number, number ];
	line?: { at: number; wide: number; colour: Colour; left: number };
	crack?: { from: Point; to: Point; wide: number };
	patch?: { from: Point; to: Point };
	/** new asphalt round something let into it: where, from which radius to which */
	ring?: { at: Point; inner: number; outer: number };
}
export const ROAD: Road = {
	sheet: { ...BARE, surface: 'asphalt', fine: 0.0012 }, stones: [ { every: 0.0125, radius: [ 0.0032, 0.0066 ], share: 0.72, sides: 6 }, { every: 0.0068, radius: [ 0.0016, 0.0034 ], share: 0.75, sides: 5 }, { every: 0.0038, radius: [ 0.0009, 0.0017 ], share: 0.6, sides: 5 } ],
	colours: [ [ 0.165, 0.161, 0.153 ], [ 0.13, 0.128, 0.124 ], [ 0.205, 0.194, 0.175 ], [ 0.15, 0.145, 0.135 ], [ 0.115, 0.114, 0.112 ], [ 0.25, 0.23, 0.198 ], [ 0.185, 0.155, 0.13 ] ], tar: [ 0.064, 0.063, 0.061 ], worn: 0.42,
};
/** The two rules of a road. */
export function roadOf( n: Road, own: number ): { up: Relief; tint: Tint } {

	const { line, crack, patch, ring, track } = n, o = own % 911;
	/** how far a place lies within the new asphalt, metres */
	const renewed = ( x: number, y: number ): number => {

		let d = - 1;
		if ( patch ) d = Math.min( x - patch.from[ 0 ], patch.to[ 0 ] - x, y - patch.from[ 1 ], patch.to[ 1 ] - y ) + 0.0012 * noise3( x / 0.03, y / 0.03, o );
		if ( ring ) { const r = Math.hypot( x - ring.at[ 0 ], y - ring.at[ 1 ] ); d = Math.max( d, Math.min( r - ring.inner + 0.05, ring.outer + 0.012 * waves( x / 0.2, y / 0.2, o ) - r ) ); }
		return d;

	};
	/** how far within the tar that fills the crack, metres */
	const filled = ( x: number, y: number ): number => {

		if ( ! crack ) return - 1;
		const { from: [ ax, ay ], to: [ bx, by ], wide } = crack, l = Math.hypot( bx - ax, by - ay ), u = ( bx - ax ) / l, v = ( by - ay ) / l, along = ( x - ax ) * u + ( y - ay ) * v, off = ( y - ay ) * u - ( x - ax ) * v - 0.075 * waves( along / 0.55, 1.3, o ) - 0.012 * waves( along / 0.07, 4.1, o );
		return wide * ( 0.85 + 0.35 * noise3( along / 0.13, 9.1, o ) + 0.12 * noise3( along / 0.02, 3.3, o ) ) - Math.abs( off );

	};
	const place = ( x: number, y: number ) => {

		const fresh = renewed( x, y ), anew = fresh > 0 ? 1 : 0, f = strewn( n.stones, x, y, own % 5000 + 300 * anew ), body = 0.0012 * waves( x / 0.09, y / 0.09, o ) + 0.0006 * noise3( x / 0.011, y / 0.011, o );
		// (its stones were rolled flat, some have come out)
		const out = f.id > ( anew ? 0.985 : 0.95 ) && f.of < 2, tops = anew ? 0.0004 : 0.0009, h = f.deep > 0 && ! out ? Math.min( tops, 0.8 * f.deep ) * ( 0.65 + 0.6 * ( f.id * 17 % 1 ) ) + 0.12 * f.r * ( f.u * ( f.id * 31 % 1 - 0.5 ) + f.v * ( f.id * 53 % 1 - 0.5 ) ) : - ( out ? 0.0016 : 0.0007 ) + 0.0009 * noise3( x / 0.003, y / 0.003, o );
		return { fresh, anew, h, body, out, deep: out ? - 1 : f.deep, id: f.id, of: f.of };

	};
	/** how much paint is left at a place, 0 to 1 */
	const painted = ( x: number, y: number, h: number ): number => {

		if ( ! line ) return 0;
		const e = line.wide / 2 - Math.abs( x - line.at ) + 0.0011 * noise3( y / 0.012, x > line.at ? 3.1 : 7.7, o );
		if ( e <= - 0.001 ) return 0;
		const gone = 0.95 * waves( x / 0.12, y / 0.17, o + 5 ) + 0.55 * noise3( x / 0.012, y / 0.012, o + 2 ) + 280 * ( h - 0.0004 ) + 0.5 * smoothstep( 0.02, 0, e ) - 1.5 * ( line.left - 0.5 );
		const c = grained( x + 0.006 * noise3( x / 0.02, y / 0.02, o ), y + 0.006 * noise3( x / 0.02, y / 0.02, o + 9 ), 0.07, own % 7000 + 9 ), wideCrack = c.pair < 0.4 && c.rim * 0.07 < 0.0009, f = grained( x + 0.004 * noise3( x / 0.009, y / 0.009, o ), y + 0.004 * noise3( x / 0.009, y / 0.009, o + 9 ), 0.021, own % 7000 + 70 ), split = wideCrack || f.pair < 0.6 && f.rim * 0.021 < 0.0007 * smoothstep( - 0.35, 0.5, waves( x / 0.09, y / 0.09, o + 12 ) ) ? 0 : 1;
		return split * smoothstep( - 0.001, 0.0008, e ) * smoothstep( 0.22, 0.02, gone );

	};
	return {
		up: ( x, y ) => {

			const p = place( x, y ), seal = filled( x, y ), paint = p.anew ? 0 : painted( x, y, p.h ), k = smoothstep( - 0.001, 0.004, seal );
			let h = p.body + mix( p.h, 0.0014 + 0.4 * p.h, paint );
			if ( patch || ring ) h += ( ring ? - 0.002 : 0.003 ) * smoothstep( - 0.002, 0.004, p.fresh ) - 0.0035 * smoothstep( 0.004, 0.001, Math.abs( p.fresh ) );
			return mix( h, p.body + 0.0014 + 0.0008 * noise3( x / 0.02, y / 0.02, o ) - 0.0022 * smoothstep( crack ? 0.8 * crack.wide : 1, crack ? 1.05 * crack.wide : 2, seal ), k );

		},
		tint: ( x, y, out, t ) => {

			// (where the road was sawn through, its stones show in section)
			if ( out < - 0.006 ) { const f = strewn( n.stones, x - y, out, own % 5000 ); colour( t, f.deep > 0 && f.id < 0.7 ? n.colours[ Math.floor( f.id * 997 ) % n.colours.length ] : n.tar, 0.9 ); return 1; }
			const p = place( x, y ), seal = filled( x, y ), wheel = track ? smoothstep( 1, 0.2, Math.abs( x - track[ 0 ] ) / track[ 1 ] ) : 0.4, dust = 0.5 + 0.7 * waves( x / 0.3, y / 0.4, o + 3 );
			colour( t, n.tar, ( p.anew ? 0.62 : 1.25 + 0.5 * dust ) * ( 0.9 + 0.35 * noise3( x / 0.006, y / 0.006, o ) ) );
			t[ 3 ] = p.anew ? 0.72 : 0.86;
			if ( p.deep > 0 ) {

				// (tar still sticks to some of a stone's top, less where wheels go)
				const bare = ( p.anew ? 0.2 : n.worn + 0.42 * ( wheel - 0.4 ) ) + 0.55 * ( p.id * 71 % 1 - 0.5 ) + 0.4 * noise3( x / 0.0045, y / 0.0045, o );
				blend( t, n.colours[ Math.floor( p.id * 997 ) % n.colours.length ], smoothstep( 0, 0.0009, p.deep ) * smoothstep( 0.22, 0.75, bare ) * ( p.of === 2 ? 0.55 : 0.95 ) );
				t[ 3 ] = mix( 0.8, 0.62, wheel );

			}
			shade( t, 1 + 0.12 * waves( x / 0.5, y / 0.9, o + 1 ) );
			const paint = p.anew ? 0 : painted( x, y, p.h );
			if ( paint > 0 ) {

				blend( t, line!.colour, 0.94 * paint );
				shade( t, 1 - paint * ( 0.12 + 0.16 * smoothstep( - 0.2, 0.6, waves( x / 0.07, y / 0.11, o + 8 ) ) + 0.1 * smoothstep( 0.1, 0.5, noise3( x / 0.004, y / 0.05, o ) ) ) );
				t[ 3 ] = mix( t[ 3 ], 0.6, paint );

			}
			if ( patch || ring ) blend( t, [ 0.02, 0.02, 0.02 ], 0.8 * smoothstep( 0.0065, 0.004, Math.abs( p.fresh - 0.002 ) ) );
			const k = smoothstep( - 0.001, 0.001, seal );
			if ( k > 0 ) {

				blend( t, [ 0.021, 0.0205, 0.02 ], k * ( 0.93 - 0.25 * smoothstep( 0.1, 0.6, waves( x / 0.05, y / 0.05, o + 4 ) ) ) );
				t[ 3 ] = mix( t[ 3 ], 0.36 + 0.14 * noise3( x / 0.03, y / 0.03, o ), k );

			}
			return 1 - k;

		},
	};

}
const KERB_ROAD: Road = { ...ROAD, worn: 0.34 };
/** Small pavers of concrete, a coarse face on a coarse body, and the sand between them. */
export const PAVER: Block = {
	surface: 'pressed', size: [ 0.1975, 0.06, 0.0975 ], differ: 0.0008, askew: 0.0015, bowed: 0.0002, twisted: 0, edge: [ 0.002, 0.0042 ], wears: 0.05, chips: { per: 5, deep: [ 0.0006, 0.0075 ], long: [ 3, 7 ], corners: 0.09, corner: [ 0.002, 0.012 ] }, fine: 0.0011,
	face: { dishes: [ { size: 0.0042, deep: 0.00055, worn: 1 } ], grain: { length: 0.012, high: 0.0005, fall: 0.5, least: 0.001 }, pits: [ { every: 0.0055, radius: [ 0.0007, 0.0022 ], deep: 0.85, share: 0.6, crowd: 0 } ] }, torn: { dishes: [ { size: 0.006, deep: 0.0016, worn: 1 } ], grain: { length: 0.01, high: 0.0012, fall: 0.5, least: 0.001 } }, marks: [],
	skin: { ...PLAIN, beds: [ [ 0.235, 0.228, 0.212 ], [ 0.2, 0.195, 0.182 ], [ 0.265, 0.255, 0.236 ] ], differ: 0.14, drift: [ 0.1, 0.1 ], mottle: [ [ 0.02, 0.05 ], [ 0.0036, 0.12 ] ], grime: { colour: [ 0.1, 0.09, 0.074 ], most: 0.75, from: 0.1 }, edge: 0.12, coats: [ { colour: [ [ 0.2, 0.185, 0.155 ], [ 0.15, 0.14, 0.12 ] ], share: 0.42, cover: 0.5, length: 0.08, roughness: 0.93 } ], roughness: [ 0.93, 0.35 ] }, fresh: { colour: [ 0.36, 0.345, 0.315 ], share: 0.5 },
};
export const JOINT_SAND: Block = { ...mortar, surface: 'earth', size: [ 1, 1, 0.05 ], face: { grain: { length: 0.03, high: 0.0032, fall: 0.6, least: 0.002 } }, skin: { ...mortar.skin, beds: [ [ 0.19, 0.155, 0.11 ], [ 0.14, 0.115, 0.082 ], [ 0.24, 0.2, 0.145 ] ] } };
export const PEBBLE: Carved = { surface: 'gravel', form: { kind: 'ball', size: [ 0.011, 0.0065, 0.0085 ] }, edge: 0.001, wears: 0.02, warped: { length: 0.008, high: 0.002 }, face: {}, torn: {}, marks: [], skin: { ...PLAIN, beds: [ [ 0.27, 0.255, 0.23 ], [ 0.18, 0.172, 0.16 ], [ 0.36, 0.33, 0.28 ] ], differ: 0.3 }, fresh: { colour: [ 0.4, 0.4, 0.4 ], share: 0 }, fine: 0.0008 };

export const CITY_CONCRETE = { materials: MATERIALS, asphalt: ROAD, fairface: FAIRFACE, cup: CUP, boarded: BOARDED, aggregate: AGGREGATE, terrazzo: TERRAZZO, column: COLUMN, bar: BAR_SHEET, tie: TIE, hollow: HOLLOW as Carved, jointed: JOINTED, core: { ...mortar, surface: 'concrete', skin: PLAIN } as Block, kerbstone: KERB, road: KERB_ROAD, paver: PAVER, sand: JOINT_SAND, pebble: PEBBLE, granite: GRANITE, marble: MARBLE };

// ---- their rules

/** Where the ties went through the wall: their places on its face. */
export function tiesOf( { wide, high, panel: [ pw, ph ], seam: [ sx, sy ], ties }: typeof FAIRFACE ): Point[] {

	const out: Point[] = [];
	for ( let i = - 2; i <= 1; i ++ ) for ( let j = - 2; j <= 2; j ++ ) for ( const a of ties.across ) for ( const b of ties.up ) {

		const x = sx + i * pw + a, y = sy + j * ph + b;
		if ( Math.abs( x ) < wide / 2 - 0.03 && Math.abs( y ) < high / 2 - 0.03 ) out.push( [ x, y ] );

	}
	return out;

}

export function fairFace( n: typeof FAIRFACE, own: number ): Plate & { up: Relief; tint: Tint; hole: Relief } {

	const { wide, high, panel: [ pw, ph ], seam: [ sx, sy ], ties } = n, o = own % 877, at = ( x: number, y: number ) => [ Math.floor( ( x - sx ) / pw ), Math.floor( ( y - sy ) / ph ) ] as const;
	const rings = tiesOf( n );
	/** how far off the next seam a place lies, metres, and which way that runs */
	const seam = ( x: number, y: number ): [ number, boolean ] => { const a = Math.abs( x - sx - pw * Math.round( ( x - sx ) / pw ) ), b = Math.abs( y - sy - ph * Math.round( ( y - sy ) / ph ) ); return a < b ? [ a, true ] : [ b, false ]; };
	const tie = ( x: number, y: number ): number => rings.reduce( ( d, r ) => Math.min( d, Math.hypot( x - r[ 0 ], y - r[ 1 ] ) ), 9 );
	const bubbles: Strewn[] = [ { every: 0.05, radius: [ 0.0008, 0.0044 ], share: 0.2, sides: 0 }, { every: 0.016, radius: [ 0.0006, 0.0016 ], share: 0.4, sides: 0 } ];
	/** air that did not find its way out: more of it under the upper edge of a panel, in flocks */
	const bubble = ( x: number, y: number ): number => { const up = ( y - sy ) / ph - Math.floor( ( y - sy ) / ph ); return waves( x / 0.24, y / 0.2, o + 6 ) + 0.7 * up < 0.3 ? - 1 : strewn( bubbles, x, y, own % 5000 ).deep; };
	return {
		wide, high, rim: 0.05, round: 0.004, hole: ( x, y ) => ties.radius - tie( x, y ),
		up: ( x, y ) => {

			const [ i, j ] = at( x, y ), [ off, stands ] = seam( x, y ), along = stands ? y : x, fin = smoothstep( - 0.35, 0.35, noise3( along / 0.16, o, stands ? 1.7 : 5.3 ) );
			let h = 0.0013 * ( hash3i( i, j, own ) - 0.5 ) + 0.0007 * waves( x / 0.6, y / 0.5, o ) + 0.00012 * waves( x / 0.05, y / 0.05, o );
			// (a thread of grout stands where two panels met, or a little of it has come away)
			h += 0.001 * fin * smoothstep( 0.0024, 0.0004, off ) - 0.0009 * ( 1 - fin ) * smoothstep( 0.0024, 0.0004, off );
			const b = bubble( x, y );
			if ( b > 0 ) h -= Math.min( 0.0024, 1.3 * b );
			// (the board was drawn tight against the cone there)
			return h * smoothstep( ties.radius + 0.001, 0.05, tie( x, y ) );

		},
		tint: ( x, y, _out, t ) => {

			const [ i, j ] = at( x, y ), [ off, stands ] = seam( x, y ), d = tie( x, y ), own2 = hash3i( i, j, own + 3 ), grain = 0.03 * noise3( x / 0.012, y / 0.012, o ) + 0.025 * noise3( x / 0.004, y / 0.004, o );
			colour( t, n.tone, 0.93 + 0.14 * own2 + grain );
			// (how wet the mix lay against the board, in clouds with a soft rim; and a paler band where one lift ended)
			const cloud = waves( x / 0.42 + 3 * i, y / 0.27 + 5 * j, o ), patch = waves( x / 0.13, y / 0.1 + 2 * j, o + 4 ), lift = ( y - sy ) / ph - Math.floor( ( y - sy ) / ph );
			blend( t, n.dark, 0.5 * smoothstep( - 0.05, 0.75, cloud ) + 0.24 * smoothstep( 0.05, 0.6, patch ) );
			blend( t, n.pale, 0.45 * smoothstep( 0, 0.75, - cloud ) + 0.24 * smoothstep( 0.12, 0.6, - patch ) + 0.28 * smoothstep( 0.09, 0, Math.abs( lift - 0.6 + 0.05 * waves( x / 0.3, 3.3, o ) ) ) );
			// (a leak: the grout's water gone, the sand dark beside the seam, a pale skin on it)
			const leak = noise3( ( stands ? y : x ) / 0.11, stands ? 2.2 : 6.6, o );
			blend( t, n.dark, 0.6 * smoothstep( - 0.1, 0.5, leak ) * smoothstep( 0.02, 0.002, off + 0.008 * noise3( x / 0.02, y / 0.02, o ) ) + 0.45 * smoothstep( 0.0024, 0.0008, off ) );
			// rain runs down it, and from two of the ties a little rust
			const wet = rained( x, y, o );
			blend( t, SOOT, 0.42 * smoothstep( 0.1, 0.75, wet ) * smoothstep( - 0.5, high / 2, y + 0.12 * waves( x / 0.09, 1.1, o ) ) );
			blend( t, n.pale, 0.16 * smoothstep( 0.2, 0.8, - wet ) );
			if ( d < 0.4 ) rings.forEach( ( r, q ) => { const rusts = hash3i( q, 4, own ) < 0.4; blend( t, rusts ? RUSTY : SOOT, ( rusts ? 0.42 : 0.3 ) * ran( x, y, [ r[ 0 ], r[ 1 ] - 0.012 ], rusts ? 0.017 : 0.013, rusts ? 0.27 : 0.2, q + o ) ); } );
			blend( t, n.dark, 0.42 * smoothstep( 0.05 + 0.02 * patch, 0.012, d ) );
			if ( bubble( x, y ) > 0 ) shade( t, 0.55 );
			t[ 3 ] = 0.7 - 0.12 * smoothstep( 0, 0.6, cloud );

		},
	};

}

export function boardMarked( n: typeof BOARDED, own: number ): Plate & { up: Relief; tint: Tint } {

	const { wide, high, boards, year } = n, o = own % 877, foot: number[] = [ - high / 2 - 0.05 ];
	for ( const b of boards ) foot.push( foot[ foot.length - 1 ] + b );
	/** the board a place lay against: its number, how far across it and off its rim, and what its wood left there */
	const print = { id: 0, rim: 0, across: 0, line: 0, knot: 0, end: false };
	const of = ( x: number, y: number ): typeof print => {

		let k = 0;
		while ( k < boards.length - 1 && foot[ k + 1 ] < y ) k ++;
		const at = - 1.2 + 2.6 * hash3i( k, 1, own ), far = x > at, id = 2 * k + ( far ? 1 : 0 ), v = y - foot[ k ], w = boards[ k ], side = Math.min( v, w - v ), end = Math.abs( x - at );
		print.id = id;
		print.end = end < side;
		print.rim = Math.min( side, end );
		print.across = v / w - 0.5;
		// (sawn beside the heart of a stem that is nowhere quite straight: its years come out as flames)
		const c = ( hash3i( id, 2, own ) - 0.5 ) * w * 1.2, deep = 0.012 + 0.05 * hash3i( id, 3, own ) + 0.018 * noise3( x / 0.55, id, 3.7 ) + 0.03 * x * ( hash3i( id, 4, own ) - 0.5 );
		let R = Math.hypot( v - w / 2 - c + 0.007 * noise3( x / 0.3, id, 1.1 ), deep ), knot = 0;
		for ( let q = 0; q < 3; q ++ ) {

			if ( hash3i( id, 10 + q, own ) > 0.2 ) continue;
			const dx = x + wide / 2 - wide * hash3i( id, 20 + q, own ), dv = v - w * ( 0.2 + 0.6 * hash3i( id, 30 + q, own ) ), r = 0.007 + 0.011 * hash3i( id, 40 + q, own ), e = Math.hypot( dx / 1.25, dv ) / r;
			// (the years go round a knot)
			R += Math.sign( dv ) * 1.5 * r * Math.exp( - ( ( dx / ( 3.4 * r ) ) ** 2 ) - ( dv / ( 2.4 * r ) ) ** 2 );
			if ( e < 1.12 ) knot = Math.max( knot, smoothstep( 1.12, 0.95, e ) * ( 0.6 + 0.4 * Math.cos( 9 * e ) ) );

		}
		const f = R / year + 0.4 * noise3( x / 0.12, y / 0.012, o ), g = f - Math.floor( f );
		print.line = smoothstep( 0.35, 0.86, g ) * smoothstep( 1, 0.93, g ) * ( 0.5 + 0.5 * hash3i( Math.floor( f ), id, own ) ) * ( 1 - Math.min( 1, 2 * knot ) );
		print.knot = knot;
		return print;

	};
	const bubbles: Strewn[] = [ { every: 0.045, radius: [ 0.0007, 0.0046 ], share: 0.2, sides: 0 } ];
	return {
		wide, high, rim: 0.06, round: 0.005,
		up: ( x, y ) => {

			const p = of( x, y ), rough = 0.45 + 0.9 * hash3i( p.id, 5, own ), fibre = noise3( x / 0.055, y / 0.0016, o ) + 0.6 * noise3( x / 0.02, y / 0.0031, o ), along = noise3( x / 0.13, p.end ? y / 0.03 : p.id >> 1, 8.8 );
			let h = 0.0036 * ( hash3i( p.id, 6, own ) - 0.5 ) + 0.0032 * p.across * ( hash3i( p.id, 7, own ) - 0.5 ) + rough * ( - 0.0004 * p.line + 0.0003 * fibre ) + 0.0006 * waves( x / 0.3, y / 0.3, o ) + 0.00011 * noise3( x / 0.0032 + 2 * p.across, y / 0.05, p.id ) * smoothstep( - 0.1, 0.35, noise3( x / 0.16, y / 0.05, o + 4 ) );
			h -= 0.0007 * p.knot;
			// (what ran between two boards stands as a ragged fin; here and there it broke off, and the stones show)
			const fin = smoothstep( - 0.25, 0.5, along ), here = smoothstep( 0.0032, 0.0004, p.rim );
			h += here * ( 0.0021 * fin * ( 0.75 + 0.5 * noise3( x / 0.009, y / 0.009, o ) ) - 0.0014 * ( 1 - fin ) );
			const b = strewn( bubbles, x, y, own % 5000 ).deep;
			return b > 0 ? h - Math.min( 0.0028, 1.2 * b ) : h;

		},
		tint: ( x, y, _out, t ) => {

			const p = of( x, y ), light = hash3i( p.id, 8, own );
			colour( t, n.tone, 0.86 + 0.26 * light + 0.04 * noise3( x / 0.07, y / 0.003, o ) + 0.04 * noise3( x / 0.005, y / 0.005, o ) );
			t[ 0 ] *= 1 + 0.05 * ( hash3i( p.id, 9, own ) - 0.4 );
			const cloud = waves( x / 0.36 + 2 * p.id, y / 0.16, o ), wet = rained( x, y, o );
			blend( t, n.dark, 0.32 * smoothstep( 0, 0.7, cloud ) + 0.12 * p.line + 0.25 * p.knot + 0.38 * smoothstep( 0.012, 0.001, p.rim + 0.005 * cloud ) );
			blend( t, n.pale, 0.28 * smoothstep( 0.1, 0.7, - cloud ) );
			blend( t, SOOT, 0.42 * smoothstep( 0.05, 0.7, wet ) * smoothstep( - 0.25, high / 2, y + 0.12 * waves( x / 0.09, 1.1, o ) ) );
			if ( strewn( bubbles, x, y, own % 5000 ).deep > 0 ) shade( t, 0.55 );
			t[ 3 ] = 0.88;

		},
	};

}

/** A panel whose face was washed before it was hard. */
export function washedPanel( n: typeof AGGREGATE, wide: number, own: number ): Plate & { up: Relief; tint: Tint } {

	const { high, border } = n, o = own % 877, within = ( x: number, y: number ) => Math.min( wide / 2 - Math.abs( x ), high / 2 - Math.abs( y ) ) - border + 0.0015 * noise3( x / 0.02, y / 0.02, o );
	/** a pebble's height over what holds it; a few have come out and left their bed */
	const dome = ( x: number, y: number ): number => { const f = strewn( n.stones, x, y, own % 5000 ); return f.deep <= 0 ? 0 : f.id > 0.985 ? - 0.3 * f.deep : 0.0014 + Math.sqrt( f.deep * ( 2 * f.r - f.deep ) ) * ( 0.34 + 0.2 * ( f.id * 13 % 1 ) ); };
	return {
		wide, high, rim: 0.05, round: 0.003,
		up: ( x, y ) => {

			const e = within( x, y ), k = smoothstep( - 0.001, 0.003, e ), wave = 0.0005 * waves( x / 0.3, y / 0.3, o ), stands = e > 0.001 ? dome( x, y ) : 0;
			return wave + k * ( - 0.0062 + ( stands || 0.0013 * noise3( x / 0.004, y / 0.004, o ) ) );

		},
		tint: ( x, y, _out, t ) => {

			const e = within( x, y ), h = e > 0.001 ? dome( x, y ) : 0, wet = rained( x, y, o );
			colour( t, n.matrix, 0.95 + 0.1 * waves( x / 0.2, y / 0.2, o ) + 0.12 * noise3( x / 0.003, y / 0.003, o ) );
			t[ 3 ] = 0.9;
			if ( h > 0 ) {

				const { id, deep, u, v } = FOUND, c = n.colours[ Math.floor( id * 997 ) % n.colours.length ];
				colour( t, c, ( 0.82 + 0.36 * ( id * 37 % 1 ) ) * ( 1 + 0.12 * noise3( u * 1.6 + 20 * id, v * 3, o ) + 0.03 * noise3( x / 0.003, y / 0.003, o ) ) );
				// (a film of cement is left round its foot)
				blend( t, n.matrix, 0.75 * smoothstep( 0.0016, 0, deep ) + 0.12 );
				t[ 3 ] = 0.5;

			} else if ( e > 0 ) shade( t, 0.6 );
			blend( t, [ 0.13, 0.122, 0.105 ], 0.3 * smoothstep( 0.1, 0.8, wet ) * smoothstep( - 0.3, high / 2, y + 0.1 * waves( x / 0.09, 1.1, o ) ) + ( e < 0 ? 0.12 * smoothstep( 0, 0.6, waves( x / 0.15, y / 0.15, o + 2 ) ) : 0 ) );

		},
	};

}

/** Terrazzo as the stone of the grinder left it: everything at one height, the chips cut through. `at`: where the plate's middle lies on the floor. */
export function groundFloor( n: typeof TERRAZZO[ 'field' ], [ ax, ay ]: Point, own: number ): { up: Relief; tint: Tint } {

	const o = own % 877;
	return {
		up: ( x, y ) => 0.00008 * noise3( ( x + ax ) / 0.35, ( y + ay ) / 0.35, o ),
		tint: ( x, y, _out, t ) => {

			const X = x + ax, Y = y + ay, f = strewn( n.chips, X, Y, own % 5000 ), dull = smoothstep( - 0.2, 0.7, waves( X / 0.4, Y / 0.5, 3.3 ) );
			colour( t, n.cement, 0.94 + 0.1 * waves( X / 0.12, Y / 0.12, o ) + 0.09 * noise3( X / 0.0024, Y / 0.0024, o ) );
			t[ 3 ] = 0.12 + 0.1 * dull;
			if ( f.deep > 0 ) {

				const { id, u, v, deep } = f, c = n.colours[ Math.floor( id * 997 ) % n.colours.length ];
				const vein = 1 - Math.min( 1, 9 * Math.abs( noise3( u * 1.3 + 30 * id, v * 1.3, 4.4 ) ) );
				const own2 = Float64Array.of( ...c );
				shade( own2, ( 0.84 + 0.32 * ( id * 37 % 1 ) ) * ( 1 + 0.14 * noise3( u * 1.6 + 20 * id, v * 1.6, o ) + 0.05 * noise3( X / 0.0016, Y / 0.0016, o ) - 0.14 * vein ) );
				blend( t, [ own2[ 0 ], own2[ 1 ], own2[ 2 ] ], smoothstep( 0, 0.0006, deep ) );
				t[ 3 ] = 0.06 + 0.09 * dull;

			} else if ( noise3( X / 0.0045, Y / 0.0045, o + 8 ) > 0.62 ) shade( t, 0.45 );

		},
	};

}

/** One slab of granite, polished or with the flame gone over it. `sealed`: which of its edges the sealant's oil has crept into, left, right, foot and head. */
export function graniteSlab( g: Granite, flamed: boolean, wide: number, high: number, sealed: readonly number[], own: number ): { up: Relief; tint: Tint } {

	const o = own % 877, crystal = ( x: number, y: number ) => { const a = 0.0012 * noise3( x / 0.003, y / 0.003, o ); return grained( x + a, y - a, g.size, own % 9000 ); };
	return {
		up: ( x, y ) => {

			if ( ! flamed ) return 0.00012 * noise3( x / 0.5, y / 0.5, o );
			const { id, rim } = crystal( x, y );
			// (the flame springs one grain off and leaves the next)
			return 0.0008 * ( id - 0.5 ) * smoothstep( 0, 0.2, rim ) + 0.00045 * waves( x / 0.03, y / 0.03, o ) + 0.0004 * noise3( x / 0.0028, y / 0.0028, o );

		},
		tint: ( x, y, _out, t ) => {

			const { id, rim } = crystal( x, y ), [ clear, black ] = g.shares, pick = id * 53 % 1, flock = 0.16 * noise3( x / 0.022, y / 0.022, o );
			const fleck = grained( x + 0.0008 * noise3( x / 0.002, y / 0.002, o ), y, 0.55 * g.size, own % 9000 + 60 ).id + flock;
			if ( fleck < black * 0.75 ) colour( t, g.black, 1 );
			else if ( pick < clear ) colour( t, g.clear, 0.85 + 0.3 * ( id * 11 % 1 ) );
			else colour( t, g.pale[ Math.floor( id * 997 ) % g.pale.length ], 0.8 + 0.4 * ( id * 29 % 1 ) );
			shade( t, 1 + 0.05 * waves( x / 0.3, y / 0.3, o ) + 0.08 * noise3( x / 0.0015, y / 0.0015, o ) - 0.14 * smoothstep( 0.05, 0, rim ) );
			if ( flamed ) blend( t, [ 0.44, 0.425, 0.4 ], 0.12 );
			const [ l, r, f, h ] = sealed, e = Math.min( l ? x + wide / 2 : 9, r ? wide / 2 - x : 9, f ? y + high / 2 : 9, h ? high / 2 - y : 9 ), reach = 0.019 + 0.013 * waves( x / 0.12, y / 0.12, o + 3 );
			shade( t, 1 - ( flamed ? 0.34 : 0.12 ) * smoothstep( reach + 0.005, reach - 0.008, e ) );
			// (water drips from the joint above and has left its way down)
			const wet = rained( x, y, o );
			if ( flamed ) blend( t, [ 0.17, 0.16, 0.14 ], 0.32 * smoothstep( 0.15, 0.85, wet ) * smoothstep( - 0.35 * high, high / 2, y + 0.1 * waves( x / 0.07, 1.1, o ) ) );
			t[ 3 ] = flamed ? 0.82 : 0.04 + 0.03 * smoothstep( 0, 0.7, waves( x / 0.2, y / 0.2, o + 1 ) );
			return flamed ? 1 : 0;

		},
	};

}

/** Where one of the seams of a rock lies at a place: its core, the grey that has soaked out of it, and how near it is, 0 to 1. */
const SEAM = { core: 0, soft: 0, near: 0 };
/** How far a seam strays from its line, metres: crinkled at every size, with corners in it, for that is how rock parts. */
const strayed = ( u: number, v: number, own: number ): number => 0.085 * noise3( u / 0.5, v / 0.42, own ) + 0.034 * ( 1 - 2.4 * Math.abs( noise3( u / 0.2, v / 0.13, own + 2 ) ) ) + 0.012 * noise3( u / 0.05, v / 0.043, own + 5 ) + 0.0036 * ( 1 - 2.4 * Math.abs( noise3( u / 0.03, v / 0.017, own + 8 ) ) ) + 0.0014 * noise3( u / 0.006, v / 0.0055, own + 11 );
/** Rock that was pressed parts along one way, one seam beside the next, and what filled them later is another stone. They run along `b`, about `apart` from one another; each starts and ends, swells and is pinched off. */
function seams( a: number, b: number, apart: number, wide: number, long: number, own: number ): typeof SEAM {

	SEAM.core = SEAM.soft = SEAM.near = 0;
	const i = Math.floor( a / apart ), o = own % 97;
	for ( let k = i - 1; k <= i + 1; k ++ ) {

		const off = a - ( k + 0.12 + 0.76 * hash3i( k, 1, own ) ) * apart, w = wide * ( 0.3 + 1.7 * hash3i( k, 2, own ) ** 2 ), here = smoothstep( - 0.2, 0.3, noise3( b / long + 9.1 * k, 3.3 * k, o ) + 0.5 * hash3i( k, 3, own ) - 0.2 );
		SEAM.core = Math.max( SEAM.core, here * Math.exp( - ( ( off / ( w * ( 0.4 + 1.3 * Math.max( 0, 0.5 + noise3( b / 0.05, 5.1 * k, o + 3 ) ) ) ) ) ** 2 ) ) );
		// (it has soaked further to one side)
		SEAM.soft = Math.max( SEAM.soft, here * Math.exp( off > 0 ? - off / ( 5 * w + 0.012 ) : off / ( 1.5 * w + 0.002 ) ) );
		SEAM.near = Math.max( SEAM.near, here * Math.exp( - Math.abs( off ) / 0.05 ) );

	}
	return SEAM;

}
/** Seams that run at an angle to x, strayed `more` or less than usual. */
const slanted = ( x: number, y: number, turn: number, more: number, apart: number, wide: number, long: number, own: number ): typeof SEAM => {

	const u = Math.cos( turn ) * x - Math.sin( turn ) * y, v = Math.sin( turn ) * x + Math.cos( turn ) * y;
	return seams( u + more * strayed( u, v, own % 877 ), v, apart, wide, long, own );

};

/** White marble at a place of the block it was sawn from: a few long grey seams, thin ones that leave them aslant, clouds drawn out the same way, a little gold beside some of them. */
export function marbleAt( n: typeof MARBLE, x: number, y: number, o: number, t: Float64Array ): void {

	const { core, soft, near } = slanted( x, y, 0.62, 1, 0.21, 0.0042, 0.55, o ), branch = slanted( x, y, 0.2, 0.8, 0.075, 0.0011, 0.16, o + 31 ).core * smoothstep( 0.12, 0.6, near ), third = slanted( x, y, 1.12, 0.8, 0.11, 0.0008, 0.14, o + 57 ).core * smoothstep( 0.05, 0.5, near );
	const a = 0.814 * x - 0.581 * y, b = 0.581 * x + 0.814 * y, cloud = waves( ( a + strayed( a, b, o ) ) / 0.2, b / 0.65, o + 3 );
	colour( t, n.ground, 1 + 0.02 * noise3( x / 0.002, y / 0.002, o ) + 0.02 * waves( x / 0.03, y / 0.03, o ) );
	blend( t, n.cloud, clamp( 0.46 * smoothstep( - 0.2, 0.9, cloud ) + 0.12 * waves( a / 0.05, b / 0.2, o + 6 ) * smoothstep( - 0.3, 0.5, cloud ) + 0.62 * soft ) );
	blend( t, n.gold, 0.45 * soft * smoothstep( 0, 0.5, noise3( a / 0.12, b / 0.25, o + 9 ) ) );
	blend( t, n.vein, clamp( 0.8 * core * ( 0.8 + 0.5 * noise3( a / 0.004, b / 0.02, o ) ) + 0.6 * branch + 0.42 * third ) );

}
/** Black marble: broken many times over and healed with white. */
function blackAt( n: typeof MARBLE, x: number, y: number, o: number, t: Float64Array ): void {

	const { core, near } = slanted( x, y, 0.5, 0.9, 0.12, 0.0013, 0.2, o ), second = slanted( x, y, - 0.35, 1, 0.1, 0.0007, 0.12, o + 31 ).core * smoothstep( 0.04, 0.4, near ), third = slanted( x, y, 1.3, 1, 0.07, 0.0004, 0.09, o + 61 ).core;
	colour( t, n.black, 1 + 0.35 * waves( x / 0.05, y / 0.05, o ) );
	blend( t, n.white, clamp( 0.9 * core + 0.7 * second + 0.3 * third ) );

}

/** A ribbed bar as the rust has left it, along x: crescents on two sides, a rib along each of the other two. */
function ribbed( mesh: Mesh, n: ThinSheet, radius: number, long: number, thin: ( x: number ) => number, seed: number ): void {

	const round = 2 * Math.PI * radius;
	growSheet( mesh, n, [ long, round ], ( u, v ) => {

		const a = v / radius, side = Math.sin( a ), t = ( u + Math.sign( side ) * 0.35 * radius * Math.cos( a ) ) / 0.0105, k = Math.abs( t - Math.round( t ) ) * 0.0105, left = thin( u );
		const r = radius * ( 1 - 0.24 * left ) + ( 1 - 0.8 * left ) * ( 0.0016 * smoothstep( 0.0022, 0.0008, k ) * smoothstep( 0.12, 0.6, Math.abs( side ) ) + 0.0015 * smoothstep( 0.17, 0.08, Math.abs( side ) ) );
		return [ u, r * Math.cos( a ), r * Math.sin( a ) ];

	}, seed );

}

/** Two sides of the column round their corner, by its own axes: x up it, y and z out of the two. The rust has pushed the corner off; what is left is a break as deep as the bar. */
function spalled( mesh: Mesh, n: ThinSheet, own: number ): void {

	const o = own % 877, deepest = 0.12, stones: Strewn[] = [ { every: 0.021, radius: [ 0.005, 0.0115 ], share: 0.7, sides: 6 }, { every: 0.0095, radius: [ 0.002, 0.0042 ], share: 0.75, sides: 5 } ];
	/** the crack that runs on over the end of what has fallen: how far off it a place lies, `s` from the corner */
	const split = ( x: number, s: number ) => x < 0.3 || x > 0.64 ? 9 : Math.abs( Math.abs( s ) - 0.042 - 0.02 * noise3( x / 0.1, s > 0 ? 2.1 : 8.4, o ) - 0.004 * noise3( x / 0.014, s > 0 ? 2.1 : 8.4, o ) ) + 0.0016 * smoothstep( 0.45, 0.64, x );
	/** how far the break reaches from the corner over one side: from corner to corner in straight runs, as concrete parts, ragged by its stones */
	const reach = ( x: number, side: number, wide: number, ragged = 1 ): number => {

		const t = x / 0.085 + 40, k = Math.floor( t ), at = ( i: number ) => hash3i( i, side, own % 5000 ), f = t - k, ends = Math.min( smoothstep( - 0.46, - 0.3, x ), smoothstep( 0.4, 0.27, x ) );
		return ends * wide * ( 0.62 + 0.95 * mix( at( k ), at( k + 1 ), f ) ) - 0.012 * ( 1 - ends ) + ragged * ( 0.0075 * noise3( x / 0.022, side, o ) + 0.003 * noise3( x / 0.007, side, o ) );

	};
	const broken = ( x: number, s: number ): number => {

		const a = Math.abs( s ), side = s > 0 ? 1 : 2, w = reach( x, side, 0.094 ), t = w - a, shell = reach( x + 0.31, side + 4, 0.085 ) - a;
		// (beside the break a thin shell has come away by itself)
		let d = 0.0058 * smoothstep( 0, 0.004, shell ) * smoothstep( - 0.1, 0.2, noise3( x / 0.16, side, o + 3 ) );
		if ( t > 0 ) {

			const f = strewn( stones, x, s, own % 5000 ), lump = f.deep > 0 ? ( f.id > 0.78 ? - 0.5 : 1 ) * Math.min( 0.005, 0.0006 + 0.55 * Math.sqrt( f.deep * f.r ) ) : 0;
			const floor = ( 0.052 + 0.022 * noise3( x / 0.12, 3.3, o ) ) * clamp( 1 - a / w ) ** 0.8 + 0.012 + 0.0045 * waves( x / 0.045, s / 0.045, o + 1 ) + 0.0016 * waves( x / 0.012, s / 0.012, o + 2 );
			d = Math.max( d, Math.min( 2.5 * t + 0.002, Math.max( 0.003, Math.min( 0.8 * ( reach( x, side, 0.094, 0 ) - a ) + 0.007 + 0.003 * noise3( x / 0.03, s / 0.02, o ), floor ) - lump ) ) );

		}
		return d + 0.003 * smoothstep( 0.0016, 0.0004, split( x, s ) );

	};
	growSheet( mesh, n, [ TALL, 4 * HALF ], ( x, v ) => {

		// (every place gives way toward the middle of the column)
		const s = - v, a = Math.abs( s ), far = Math.max( a, deepest ), chamfer = 0.45 * Math.max( 0, 0.009 - a ), l = Math.hypot( far - a, deepest ), d = broken( x, s ) + chamfer, along = HALF - a - d * ( far - a ) / l, out = HALF - d * deepest / l;
		return s > 0 ? [ x, out, along ] : [ x, along, out ];

	}, own );
	const surface = mesh.surface( n.surface ), inside = ( y: number, z: number ) => Math.min( HALF - y, HALF - z ), within = ( x: number, y: number, z: number ) => split( x, y - z ) < 0.003 || Math.abs( x ) > 0.5 ? 0 : smoothstep( 0.0022, 0.0042, inside( y, z ) - ( Math.abs( y - z ) < 0.012 ? 0.004 : 0 ) );
	// (from the foot of the break over each side: how far from the corner, how high, how broad and how long)
	const runs = [ 1, 2 ].map( ( side ) => [ [ 0.022, 0.012, 0.34 ], [ 0.046, 0.026, 0.42 ], [ 0.071, 0.01, 0.3 ], [ 0.093, 0.016, 0.24 ] ].map( ( [ at, wide, long ] ) => { let x = - 0.5; while ( x < 0.3 && reach( x, side, 0.094 ) < at ) x += 0.004; return [ at, x, wide, long ] as const; } ) );
	for ( let v = 0; v < surface.count; v ++ ) {

		const [ x, y, z ] = three( surface.position, v ), t = surface.tone.slice( 4 * v, 4 * v + 4 ), k = within( x, y, z ), bar = Math.hypot( y - BAR, z - BAR ), side = y > z ? z : y;
		if ( k > 0 ) {

			const f = strewn( stones, x, y - z, own % 5000 ), c = Float64Array.of( 0.42, 0.39, 0.335, 0.93 );
			shade( c, 0.9 + 0.2 * waves( x / 0.05, ( y - z ) / 0.05, o ) + 0.2 * noise3( x / 0.003, y / 0.003, z / 0.003 ) );
			if ( f.deep > 0 && f.id <= 0.78 ) blend( c, ( [ [ 0.33, 0.315, 0.285 ], [ 0.26, 0.225, 0.18 ], [ 0.43, 0.39, 0.32 ], [ 0.2, 0.195, 0.185 ] ] as Colour[] )[ Math.floor( f.id * 997 ) % 4 ], 0.8 * smoothstep( 0, 0.0014, f.deep ) );
			blend( c, RUSTY, 0.8 * smoothstep( 0.034, 0.011, bar + 0.012 * waves( x / 0.03, ( y - z ) / 0.03, o ) ) + 0.16 * smoothstep( 0.1, 0.7, waves( x / 0.06, ( y - z ) / 0.05, o + 2 ) ) );
			blend( c, [ 0.15, 0.135, 0.11 ], 0.35 * smoothstep( 0, 0.7, waves( x / 0.09, ( y - z ) / 0.07, o + 5 ) ) );
			for ( let e = 0; e < 4; e ++ ) t[ e ] = mix( t[ e ], c[ e ], k );

		}
		// (rust washed down over both faces from the foot of the break)
		const from = HALF - side, which = y > z ? 0 : 1;
		if ( k < 1 && from < 0.14 ) blend( t, RUSTY, 0.8 * ( 1 - k ) * runs[ which ].reduce( ( m, [ at, foot, wide, long ], q ) => Math.max( m, ran( from, x, [ at, foot + 0.012 ], wide, long, q + 3.3 * which ) ), 0 ) );
		const off = split( x, y - z );
		blend( t, [ 0.05, 0.04, 0.032 ], 0.85 * smoothstep( 0.0018, 0.0006, off ) );
		blend( t, RUSTY, 0.28 * smoothstep( 0.012, 0.001, off ) );

	}

}

/** Puts a plate on a wall, its middle at a place, its face toward who looks. */
const hung = ( s: Structure, kind: number, x: number, y: number, z = 0, older = 0 ): void => s.place( kind, [ x, y, z ], X, Z, { older } );

export const CITY_CONCRETE_SAMPLES: Readonly<Record<string, Sample<typeof CITY_CONCRETE>>> = {
	fairface: ( build, { fairface: n, cup, core }, seed ) => {

		const s = build.structure( { age: 0.3, damp: 0.03 }, seed );
		hung( s, plated( s, 'face', [], 1, ( mesh, own ) => { const { up, tint, hole, ...p } = fairFace( n, own ); plate( mesh, n.sheet, p, up, tint, own, hole ); } ), 0, n.high / 2 );
		for ( const [ x, y ] of tiesOf( n ) ) s.place( carved( s, 'cup', cup, 5 ), [ x, n.high / 2 + y, 0 ], Z, [ jog( s, 1 ), jog( s, 1 ), 0 ], { older: jog( s, 0.2 ) } );
		s.place( block( s, 'core', { ...core, size: [ n.wide - 0.004, n.high - 0.004, 0.16 ] }, 1 ), [ 0, n.high / 2, - 0.1 ], X, Y );

	},
	boardmarked: ( build, { boarded: n, core }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.04 }, seed );
		hung( s, plated( s, 'face', [], 1, ( mesh, own ) => { const { up, tint, ...p } = boardMarked( n, own ); plate( mesh, n.sheet, p, up, tint, own ); } ), 0, n.high / 2 );
		s.place( block( s, 'core', { ...core, size: [ n.wide - 0.006, n.high - 0.006, 0.16 ] }, 1 ), [ 0, n.high / 2, - 0.105 ], X, Y );

	},
	// one panel and the edge of the next, the joint between them filled
	aggregate: ( build, { aggregate: n, granite, core }, seed ) => {

		const s = build.structure( { age: 0.35, damp: 0.03 }, seed ), all = [ 1.02, 0.52 ], left = - ( all[ 0 ] + all[ 1 ] + n.joint ) / 2;
		all.forEach( ( wide, k ) => hung( s, plated( s, 'panel', [ k ], 1, ( mesh, own ) => { const { up, tint, ...p } = washedPanel( n, wide, own ); plate( mesh, n.sheet, p, up, tint, own ); } ), left + ( k ? all[ 0 ] + n.joint + wide / 2 : wide / 2 ), n.high / 2, 0.0015 * k ) );
		s.place( carved( s, 'seal', { ...granite.seal, form: { kind: 'run', long: n.high, line: [ ...sharp( [ - 0.011, - 0.02 ], [ 0.011, - 0.02 ], [ 0.011, 0 ] ), [ 0.005, - 0.003 ], [ 0, - 0.004 ], [ - 0.005, - 0.003 ], ...sharp( [ - 0.011, 0 ] ) ] }, skin: { ...granite.seal.skin, beds: [ [ 0.24, 0.23, 0.21 ] ] } }, 1 ), [ left + all[ 0 ] + n.joint / 2, n.high / 2, - 0.007 ], Y, Z );
		s.place( block( s, 'core', { ...core, size: [ - 2 * left - 0.006, n.high - 0.006, 0.08 ] }, 1 ), [ 0, n.high / 2, - 0.068 ], X, Y );

	},
	// two fields of a floor, a red band between strips of brass
	terrazzo: ( build, { terrazzo: n, core }, seed ) => {

		const s = build.structure( { age: 0.15, damp: 0 }, seed ), t = 0.0031, deep = 1.1, rows: Array<[ number, number ]> = [ [ - deep / 2, - 0.17 ], [ - 0.17 + t, deep / 2 ] ], strips: Array<[ number, number, boolean, number ]> = [];
		const lay = ( kind: 'field' | 'band', x0: number, x1: number, y0: number, y1: number ) => {

			const x = ( x0 + x1 ) / 2, y = ( y0 + y1 ) / 2;
			s.place( plated( s, 'ground floor', [ kind, x, y ], 1, ( mesh, own ) => { const { up, tint } = groundFloor( n[ kind ], [ x, y ], own ); plate( mesh, n.sheet, { wide: x1 - x0, high: y1 - y0, rim: 0.006, round: 0.0003 }, up, tint, own ); } ), [ x, 0, - y ], X, Y );

		};
		for ( const [ y0, y1 ] of rows ) {

			lay( 'field', - 0.75, 0.22, y0, y1 );
			lay( 'field', 0.36 + 2 * t, 0.75, y0, y1 );

		}
		lay( 'band', 0.22 + t, 0.36 + t, - deep / 2, deep / 2 );
		strips.push( [ - 0.265, - 0.17 + t / 2, false, 0.97 ], [ 0.555 + t, - 0.17 + t / 2, false, 0.39 - 2 * t ], [ 0.22 + t / 2, 0, true, deep ], [ 0.36 + 1.5 * t, 0, true, deep ] );
		for ( const [ x, y, away, long ] of strips ) s.place( carved( s, `strip ${ long }`, { ...n.strip, form: { kind: 'box', size: [ long, 0.02, 0.0031 ] } }, 1 ), [ x, - 0.0099, - y ], away ? Z : X, Y );
		s.place( block( s, 'core', { ...core, size: [ 1.49, 0.05, deep - 0.01 ] }, 1 ), [ 0, - 0.032, 0 ], X, Y );

	},
	oldconcrete: ( build, { column, bar, tie, core }, seed ) => {

		const s = build.structure( { age: 0.6, damp: 0.08 }, seed ), a = 0.95, y: Vec = [ - Math.sin( a ), 0, Math.cos( a ) ], z: Vec = [ y[ 2 ], 0, - y[ 0 ] ], mid = TALL / 2, at = ( up: number, b: number, c: number ): Vec => [ y[ 0 ] * b + z[ 0 ] * c, mid + up, y[ 2 ] * b + z[ 2 ] * c ];
		s.place( s.kind( 'column', [], 1, ( mesh, own ) => spalled( mesh, column, own ) ), at( 0, 0, 0 ), Y, y );
		s.place( block( s, 'core', { ...core, size: [ TALL - 0.004, 2 * HALF - 0.09, 2 * HALF - 0.09 ] }, 1 ), at( 0, - 0.043, - 0.043 ), Y, y );
		s.place( s.kind( 'bar', [], 1, ( mesh, own ) => ribbed( mesh, bar, 0.009, 1.1, ( x ) => smoothstep( - 0.1, 0.6, waves( x / 0.12, own % 97, 2.2 ) + 0.3 ), own ) ), at( 0, BAR, BAR ), Y, y );
		// (the hoops that hold the bars go round them just under the face)
		const e = HALF - 0.031, r = 0.004;
		for ( const up of [ - 0.33, - 0.15, 0.035, 0.215 ] ) s.place( carved( s, 'hoop', { ...tie, form: { kind: 'limb', line: [ [ - 0.08, e, 0, r ], [ 0, e, 0, 0.9 * r ], [ e - 0.05, e, 0, 0.95 * r ], [ e - 0.018, e, 0, r ], [ e - 0.005, e - 0.005, 0, r ], [ e, e - 0.018, 0, r ], [ e, e - 0.05, 0, 0.85 * r ], [ e, 0, 0, r ], [ e, - 0.08, 0, r ] ] } }, 2 ), at( up + jog( s, 0.008 ), 0, 0 ), y, z );

	},
	blockwall: ( build, { hollow, jointed }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.08 }, seed ), [ long, tall, deep ] = [ 0.39, 0.19, 0.19 ], j = 0.01, step = long + j, rise = tall + j, right = 0.8;
		// (a course is a block shorter the higher it stands: the wall was left as it was being built)
		const courses = [ 4, 3.5, 3, 2.5, 1 ], end = right - j / 2;
		const bed = ( from: number, to: number, y: number ) => { for ( const z of [ - 0.0165, - deep + 0.0165 ] ) s.place( carved( s, `bed ${ Math.round( 100 * ( to - from ) ) } ${ Math.round( 100 * from ) }`, { ...jointed, form: { kind: 'run', long: to - from, line: [ ...sharp( [ - 0.018, - 0.0062 ], [ 0.0135, - 0.0062 ] ), [ 0.0115, - 0.002 ], [ 0.0115, 0.002 ], ...sharp( [ 0.0135, 0.0062 ], [ - 0.018, 0.0062 ] ) ] } }, 3 ), [ ( from + to ) / 2, y, z ], X, z < - 0.1 ? [ 0, 1, 0 ] : Y, { older: jog( s, 0.1 ) } ); };
		courses.forEach( ( count, row ) => {

			const y = row * rise + tall / 2 + 0.004, odd = row % 2 === 1, sizes = Array.from( { length: Math.ceil( count ) } );
			let x = end;
			sizes.forEach( ( _, k ) => {

				const half = odd && k === 0, l = half ? tall : long, form: Form = { kind: 'joined', of: [ box( [ l, tall, deep ], [ 0, 0, 0 ] ), box( [ 0.125, 0.3, 0.125 ], [ 0, 0, 0 ], true ) ] };
				s.place( carved( s, half ? 'half block' : 'block', half ? { ...hollow, form } : hollow, half ? 2 : 9 ), [ x - l / 2 + jog( s, 0.0012 ), y + jog( s, 0.0008 ), - deep / 2 + jog( s, 0.0018 ) ], [ s.rng() < 0.5 ? 1 : - 1, jog( s, 0.003 ), jog( s, 0.005 ) ], Y, { older: jog( s, 0.16 ) } );
				x -= l + j;
				if ( k < sizes.length - 1 ) for ( const z of [ - 0.0165, - deep + 0.0165 ] ) s.place( carved( s, 'head joint', { ...jointed, form: { kind: 'run', long: tall + 0.004, line: [ ...sharp( [ - 0.0062, - 0.018 ], [ 0.0062, - 0.018 ], [ 0.0062, 0.0135 ] ), [ 0.002, 0.0112 ], [ - 0.002, 0.0112 ], ...sharp( [ - 0.0062, 0.0135 ] ) ] } }, 6 ), [ x + j / 2, y, z ], Y, z < - 0.1 ? [ 0, 0, - 1 ] : Z, { older: jog( s, 0.1 ) } );

			} );
			// (mortar is already spread on the next length of it)
			if ( row < courses.length - 1 ) bed( Math.max( x + j, end - courses[ row + 1 ] * step - ( odd ? 0 : 0.05 ) ), end, y + rise / 2 );

		} );

	},
	kerb: ( build, { kerbstone, road, paver, sand, pebble }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.12 }, seed ), l = 0.915, wide = 2 * l, mid = 0.1;
		const laidKerb = ( name: 'kerb' | 'channel', x: number, turn: number, k: number ) => s.place( s.kind( name, [], 3, ( mesh, own ) => {

			growCarved( mesh, kerbstone[ name ], own );
			const f = mesh.surface( 'concrete' ), o = own % 877;
			for ( let v = 0; v < f.count; v ++ ) {

				const [ a, b, c ] = three( f.position, v ), t = f.tone.slice( 4 * v, 4 * v + 4 );
				if ( name === 'kerb' ) {

					// (tyres have rubbed along its shoulder, the gutter's water has left its line at the foot)
					const rub = smoothstep( 0.02, 0.05, b ) * smoothstep( 0.112, 0.085, b ) * smoothstep( - 0.03, - 0.012, c ) * smoothstep( 0.1, 0.8, noise3( a / 0.2, b / 0.02, o ) + 0.4 * noise3( a / 0.06, b / 0.004, o ) + 0.45 * noise3( a / 0.007, b / 0.006, o ) );
					blend( t, [ 0.06, 0.058, 0.055 ], 0.62 * rub );
					blend( t, [ 0.12, 0.108, 0.085 ], 0.55 * smoothstep( 0.03, - 0.004, b + 0.012 * waves( a / 0.08, 1.7, o ) ) );

				} else blend( t, [ 0.1, 0.088, 0.066 ], clamp( 0.72 * smoothstep( 0.075, 0.01, c + 0.03 * waves( a / 0.16, c / 0.03, o ) ) + 0.35 * smoothstep( 0, 0.6, waves( a / 0.1, c / 0.05, o + 3 ) ) ) );

			}

		} ), [ x, jog( s, 0.0016 ) + 0.001 * k, jog( s, 0.0015 ) ], [ 1, 0, turn ], Y, { older: jog( s, 0.12 ) } );
		for ( const k of [ - 0.5, 0.5 ] ) laidKerb( 'kerb', mid + k * l, jog( s, 0.0022 ), 2 * k );
		for ( let k = - 1; k <= 1; k ++ ) laidKerb( 'channel', mid + k * 2 * l / 3, 0, 0 );
		s.place( block( s, 'joint', { ...sand, size: [ wide - 0.02, 0.2, 0.05 ] }, 1 ), [ mid, 0.006, - 0.06 ], X, Y );
		const deep = 0.72;
		s.place( plated( s, 'road', [], 1, ( mesh, own ) => { const { up, tint } = roadOf( road, own ); plate( mesh, road.sheet, { wide, high: deep, rim: 0.03, round: 0.003 }, up, tint, own ); } ), [ mid, 0.002, 0.206 + deep / 2 ], X, Y );
		const p = lying( [ mid, 0.107, - 0.128 ] );
		bedded( s, p, sand, wide - 0.2, 0.61, 0.007 );
		laidInCourses( s, { ...p, at: [ mid, 0.107, - 0.129 ] }, 'paver', { ...paver, size: [ paver.size[ 0 ], paver.size[ 2 ], paver.size[ 1 ] ], face: paver.face }, { wide, high: 0.61, joint: 0.003, loose: [ 0.0008, 0.0012, 0.004 ], variants: 14, older: 0.2 } );
		// (grit the rain has brought down lies along the gutter)
		for ( let k = 0; k < 60; k ++ ) s.place( carved( s, 'pebble', pebble, 7 ), [ mid + jog( s, wide / 2 ), - 0.004, 0.012 + 0.075 * s.rng() ** 2 ], [ jog( s, 1 ), jog( s, 0.2 ), jog( s, 1 ) ], [ jog( s, 0.3 ), 1, jog( s, 0.3 ) ], { size: 0.35 + 0.55 * s.rng() ** 2 } );

	},
	// rough slabs over a polished foot; above, open joints, and the steel that holds the next course
	granitewall: ( build, { granite: n }, seed ) => {

		const s = build.structure( { age: 0.25, damp: 0.02 }, seed ), [ long, tall ] = n.slab, j = n.joint, wide = 1.72, right = wide / 2, cut = 0.3;
		const xs: Array<[ number, number ]> = [ [ - wide / 2, cut - j ], [ cut, right ] ], ys: Array<[ number, number, boolean ]> = [ [ 0, tall, false ], [ tall + j, 2 * tall + j, true ] ];
		s.place( block( s, 'back', { ...n.back, size: [ wide + 0.02, 2 * tall + 0.1, 0.1 ] }, 1 ), [ 0, tall + 0.05, - 0.13 ], X, Y );
		for ( const [ y0, y1, flamed ] of ys ) for ( const [ x0, x1 ] of xs ) {

			const w = Math.min( x1 - x0, long + 0.3 ), h = y1 - y0, sealed = [ ! flamed && x0 > 0, ! flamed && x0 < 0, flamed, ! flamed ].map( Number );
			s.place( plated( s, 'slab', [ x0, y0 ], 1, ( mesh, own ) => { const { up, tint } = graniteSlab( flamed ? n.light : n.dark, flamed, w, h, sealed, own ); plate( mesh, n.sheet, { wide: w, high: h, rim: 0.03, round: flamed ? 0.0014 : 0.0009 }, up, tint, own ); } ), [ ( x0 + x1 ) / 2, ( y0 + y1 ) / 2, jog( s, 0.0005 ) ], [ 1, 0, jog( s, 0.0008 ) ], [ 0, jog( s, 0.0008 ), 1 ] );

		}
		const seal = ( l: number, name: string ) => carved( s, name, { ...n.seal, form: { kind: 'run', long: l, line: [ ...sharp( [ - 0.0048, - 0.012 ], [ 0.0048, - 0.012 ], [ 0.0048, 0 ] ), [ 0.002, - 0.0014 ], [ - 0.002, - 0.0014 ], ...sharp( [ - 0.0048, 0 ] ) ] } }, 1 );
		s.place( seal( tall, 'seal' ), [ cut - j / 2, tall / 2, - 0.0018 ], Y, Z );
		s.place( seal( wide, 'long seal' ), [ 0, tall + j / 2, - 0.0018 ], X, Z );
		for ( const x of [ - 0.62, 0.05, 0.52 ] ) {

			// (a plate on the wall's bracket, a pin through it into a hole in the slab's edge)
			const metal = ( name: string, form: Form, at: Vec ) => s.place( carved( s, name, { ...n.metal, form }, 1 ), at, X, Y );
			metal( 'anchor', { kind: 'joined', soft: 0.001, of: [ box( [ 0.05, 0.004, 0.075 ], [ 0, 0, - 0.0475 ] ), box( [ 0.05, 0.055, 0.004 ], [ 0, 0.0275, - 0.0785 ] ), { form: { kind: 'limb', line: [ [ 0, - 0.02, - 0.016, 0.0025 ], [ 0, 0.024, - 0.016, 0.0025 ] ] } }, { form: { kind: 'turned', line: sharp( [ 0, 0 ], [ 0, 0.0095 ], [ 0.007, 0.0095 ], [ 0.007, 0 ] ) }, at: [ 0, 0.031, - 0.077 ], turn: [ 0, - Math.PI / 2, 0 ] } ] }, [ x, 2 * tall + j + 0.0025, 0 ] );

		}

	},
	// four slabs opened like a book, a dark border round two sides
	marblefloor: ( build, { marble: n }, seed ) => {

		const s = build.structure( { age: 0.08, damp: 0 }, seed ), { side, band, joint: j } = n, o = 311 * seed, x0 = - 0.72;
		const slab = ( name: string, wide: number, deep: number, x: number, y: number, at: ( a: number, b: number, t: Float64Array ) => void ) => s.place( plated( s, name, [ x, y ], 1, ( mesh, own ) => plate( mesh, n.sheet, { wide, high: deep, rim: 0.008, round: 0.0006 }, ( a, b ) => 0.0001 * noise3( a / 0.4, b / 0.4, own % 97 ), ( a, b, _out, t ) => {

			at( a, b, t );
			// (dust and wax along its rim, a dull way where people walk)
			shade( t, 1 - 0.1 * smoothstep( 0.004, 0, Math.min( wide / 2 - Math.abs( a ), deep / 2 - Math.abs( b ) ) ) );
			t[ 3 ] = 0.05 + 0.05 * smoothstep( - 0.1, 0.7, waves( ( a + x ) / 0.5, ( b + y ) / 0.3, 2.2 ) );
			return 0;

		}, own ) ), [ x, jog( s, 0.00015 ), - y ], [ 1, jog( s, 0.0005 ), 0 ], [ 0, 1, jog( s, 0.0005 ) ] );
		for ( const i of [ 0, 1 ] ) for ( const k of [ 0, 1 ] ) slab( 'slab', side, side, x0 + band + j + side / 2 + i * ( side + j ), - 0.55 + side / 2 + k * ( side + j ), ( a, b, t ) => marbleAt( n, i ? side / 2 - a : side / 2 + a, k ? side / 2 - b : side / 2 + b, o, t ) );
		// (the border, laid in two lengths each way)
		const l = side - ( band + j ) / 2 + band + j / 2, far = - 0.55 + 2 * side + 1.5 * j + band / 2 + j / 2;
		for ( const k of [ 0, 1 ] ) slab( 'border', band, side, x0 + band / 2, - 0.55 + side / 2 + k * ( side + j ), ( a, b, t ) => blackAt( n, a + 2, b + k * 3, o, t ) );
		slab( 'border', l, band, x0 + l / 2, far, ( a, b, t ) => blackAt( n, a + 5, b, o, t ) );
		slab( 'border', 2 * side + band + 2 * j - l - j, band, x0 + l + j + ( 2 * side + band + 2 * j - l - j ) / 2, far, ( a, b, t ) => blackAt( n, a + 8, b, o, t ) );
		s.place( block( s, 'bed', { ...n.grout, size: [ 2 * side + band - 0.03, 0.03, 2 * side + band - 0.03 ] }, 1 ), [ x0 + side + band / 2, - 0.0205, 0.55 - side - band / 2 ], X, Y );

	},
};
