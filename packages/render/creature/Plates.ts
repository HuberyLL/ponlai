// Scales: plates of horn in rows, each standing in the skin by its root and lying over the rows behind it.
// A big one is a leaf with a keel, a small one a pebble, and what lies between them in size does so in shape.
import { mulberry32, noise3 } from '../util/noise.ts';
import type { Tone } from './Coat.ts';
import { sizesAt, type Place } from './Fur.ts';
import { painted, type Layer } from './Paint.ts';
import { flowOf, within, type Ground, type Where } from './Regions.ts';
import { rowsOn } from './Rows.ts';
import type { Skin } from './Skin.ts';
import { add, cross, dot, mix, smooth, squareTo, times, unit, type Vec } from './Vec.ts';

/** What one plate is like. Lengths are shares of its row's distance, breadths and heights of its breadth. */
export interface PlateShape {
	/** how far it reaches over the rows behind it, 1 only to the next one; and how broad it is against its place in the row */
	over: number;
	across: number;
	/** how broad its root is against its broadest, how far along that is, and its end: 0 round, 1 a leaf's tip */
	root: number;
	belly: number;
	point: number;
	/** how high its middle stands over its sides, how high a ridge runs down it, and how thick its edge is */
	arch: number;
	keel: number;
	thick: number;
	/** degrees it stands off the skin */
	lift: number;
}

export interface Scales {
	tones: Record<string, Tone>;
	paint: Layer[];
	/** how far each one's colour is a blend of all the tones at its place, as a fish's are, and not one of them as a snake's, 0 to 1 */
	blend?: number;
	/** from one row to the next, at each place that a fur's length would be given at */
	long: Partial<Record<Place, number>>;
	/** how broad a place in the row is against that */
	broad: number;
	/** the shape at each length from row to row, from the smallest on; between two of them it passes over */
	shapes: [ number, PlateShape ][];
	/** where they grow, if not everywhere */
	where?: Where | Where[];
	sag?: number;
	/** how much chance there is in how each one lies and how long it is, 1 as a rule */
	wild?: number;
	/** how much its horn shines like metal ( a tone may take less of it: its `lustre` ), and its lustre's colour */
	metal?: number;
	sheen?: Vec;
	/** how thick the film is that gives them their lustre, on one and on another, in millionths of a millimetre: about 400 shines blue when seen aslant, 480 green */
	film?: [ number, number ];
	rough?: number;
	/** how strongly the lines show in which each one has grown, 1 as a rule */
	rings?: number;
}

/** All of them as one surface. Each plate goes with one place of the skin, as a hair does. */
export interface Plates {
	count: number;
	position: Float32Array;
	index: Uint32Array;
	/** which plate each point belongs to, how far it is along it from the root, and how far out from its middle */
	plate: Uint32Array;
	along: Float32Array;
	rim: Float32Array;
	/** each plate's place on the skin, its tone, and how much lighter or darker it is than that */
	triangle: Uint32Array;
	corner: Float32Array;
	/** the point of the skin under each one's tip: as the body bends, a plate lies on the skin by its root and by this */
	under: Uint32Array;
	tone: Uint8Array;
	shade: Float32Array;
	toneNames: string[];
	/** plates × tones, where they are blended */
	shares: Float32Array | null;
}

const KEYS = [ 'over', 'across', 'root', 'belly', 'point', 'arch', 'keel', 'thick', 'lift' ] as const;

function shapeAt( shapes: Scales['shapes'], long: number ): PlateShape {

	let i = 0;
	while ( i < shapes.length - 2 && shapes[ i + 1 ][ 0 ] < long ) i ++;
	const [ a, p ] = shapes[ i ], [ b, q ] = shapes[ Math.min( i + 1, shapes.length - 1 ) ], t = b > a ? smooth( a, b, long ) : 0;
	return Object.fromEntries( KEYS.map( ( k ) => [ k, mix( p[ k ], q[ k ], t ) ] ) ) as unknown as PlateShape;

}

/** Half a plate's breadth at a share of its length, 1 at its broadest. */
function outline( { root, belly, point }: PlateShape, v: number ) {

	if ( v < belly ) return mix( root, 1, Math.sin( Math.PI / 2 * v / belly ) );
	const t = Math.min( 1, ( v - belly ) / ( 1 - belly ) );
	return mix( Math.sqrt( Math.max( 0, 1 - t * t ) ), Math.cos( Math.PI / 2 * t ) ** 0.85 * ( 1 - 0.25 * t ), point );

}

/** The skin's point that lies nearest to a place a way off from one of its own, found by walking there. */
function walked( skin: Skin, from: number, at: Vec, way: Vec, far: number ): number {

	const P = skin.position, x = at[ 0 ] + way[ 0 ] * far, y = at[ 1 ] + way[ 1 ] * far, z = at[ 2 ] + way[ 2 ] * far;
	let v = from, d = ( P[ v * 3 ] - x ) ** 2 + ( P[ v * 3 + 1 ] - y ) ** 2 + ( P[ v * 3 + 2 ] - z ) ** 2;
	for ( let turn = 0; turn < 40; turn ++ ) {

		let next = - 1;
		for ( let k = skin.start[ v ]; k < skin.start[ v + 1 ]; k ++ ) { const o = skin.round[ k ], e = ( P[ o * 3 ] - x ) ** 2 + ( P[ o * 3 + 1 ] - y ) ** 2 + ( P[ o * 3 + 2 ] - z ) ** 2; if ( e < d ) { d = e; next = o; } }
		if ( next < 0 ) break;
		v = next;

	}
	return v;

}

/** How the skin bends away from a place in a direction: the turn of its normal over a way. */
function bendOf( skin: Skin, from: number, at: Vec, way: Vec, out: Vec, far: number ): number {

	const N = skin.normal, v = walked( skin, from, at, way, far ), n: Vec = [ N[ v * 3 ], N[ v * 3 + 1 ], N[ v * 3 + 2 ] ];
	return Math.atan2( dot( n, way ), Math.max( 0.05, dot( n, out ) ) ) / far;

}

const RINGS = [ 0.36, 0.68, 0.9, 1, 1 ];

/** The plates that a body bears. */
export function platesOn( ground: Ground, scales: Scales, seed = 1 ): Plates {

	const { skin } = ground, { wild = 1, blend = 0 } = scales, P = skin.position, I = skin.index, n = P.length / 3, long = sizesAt( ground, scales.long ), on = within( ground, scales.where, seed ), wide = long.map( ( l, i ) => on[ i ] > 0.5 && skin.bare[ i ] < 0.5 ? l * scales.broad : 0 );
	const flow = flowOf( ground, scales.sag ?? 0.4 ), rows = rowsOn( skin, flow, Float32Array.from( wide ), long, { seed } ), { names, shares } = painted( ground, scales.tones, scales.paint ), rng = mulberry32( seed + 7 );
	const many = ( l: number ) => l < 8 ? 10 : l < 15 ? 14 : 20, spokes = Array.from( rows.long, many ), points = spokes.reduce( ( s, m ) => s + 1 + m * RINGS.length, 0 ), faces = spokes.reduce( ( s, m ) => s + m + 2 * m * ( RINGS.length - 1 ), 0 );
	const out: Plates = { count: rows.count, position: new Float32Array( points * 3 ), index: new Uint32Array( faces * 3 ), plate: new Uint32Array( points ), along: new Float32Array( points ), rim: new Float32Array( points ), triangle: rows.triangle, corner: rows.corner, under: new Uint32Array( rows.count ), tone: new Uint8Array( rows.count ), shade: new Float32Array( rows.count ), toneNames: names, shares: blend ? new Float32Array( rows.count * names.length ) : null };
	let p = 0, f = 0;
	for ( let q = 0; q < rows.count; q ++ ) {

		const t = rows.triangle[ q ], u0 = rows.corner[ q * 2 ], v0 = rows.corner[ q * 2 + 1 ], w0 = 1 - u0 - v0, [ a, b, c ] = [ I[ t * 3 ], I[ t * 3 + 1 ], I[ t * 3 + 2 ] ], near = u0 > v0 && u0 > w0 ? a : v0 > w0 ? b : c;
		const at = [ 0, 1, 2 ].map( ( k ) => P[ a * 3 + k ] * u0 + P[ b * 3 + k ] * v0 + P[ c * 3 + k ] * w0 ) as Vec, nn = unit( [ rows.out[ q * 3 ], rows.out[ q * 3 + 1 ], rows.out[ q * 3 + 2 ] ] );
		const shape = shapeAt( scales.shapes, rows.long[ q ] ), jog = ( by: number ) => 1 + wild * by * ( rng() + rng() - 1 );
		const L = rows.long[ q ] * shape.over * jog( 0.12 ), W = rows.wide[ q ] * shape.across * jog( 0.1 ), roll = 0.12 * wild * ( rng() - 0.5 ), side0 = cross( nn, unit( [ rows.way[ q * 3 ], rows.way[ q * 3 + 1 ], rows.way[ q * 3 + 2 ] ] ) ), up = unit( add( nn, side0, roll ) );
		const way = squareTo( add( [ rows.way[ q * 3 ], rows.way[ q * 3 + 1 ], rows.way[ q * 3 + 2 ] ], side0, 0.16 * wild * ( rng() - 0.5 ) ), up ), side = cross( up, way ), bendL = Math.max( - 0.6 / L, Math.min( 1.1 / L, bendOf( skin, near, at, way, nn, 0.8 * L ) ) ), bendW = Math.max( - 0.5 / W, Math.min( 1.6 / W, 0.5 * ( bendOf( skin, near, at, side, nn, 0.6 * W ) + bendOf( skin, near, at, times( side, - 1 ), nn, 0.6 * W ) ) ) );
		const lift = Math.tan( shape.lift * jog( 0.5 ) * Math.PI / 180 ), sunk = 0.1 * L, first = p, m = spokes[ q ], own = rng() * 99;
		const put = ( u: number, v: number, r: number, deep: number ) => {

			// ( along the skin's own curve, and off it: the root sunk, the rest rising; domed across, with a ridge down its middle )
			const x = u * W / 2, y = ( v - 0.08 ) * L, high = y * lift - sunk * ( 1 - smooth( 0, 0.22, v ) ) + W * ( shape.arch * ( 1 - u * u ) * smooth( - 0.1, 0.5, v ) + shape.keel * Math.exp( - ( ( u / 0.17 ) ** 2 ) ) * Math.sin( Math.PI * Math.min( 1, v ) ** 0.8 ) - deep * shape.thick );
			const ly = y * bendL, lx = x * bendW, ny = Math.abs( ly ) > 1e-4 ? ( 1 - Math.cos( ly ) ) / bendL : 0, sy = Math.abs( ly ) > 1e-4 ? Math.sin( ly ) / bendL : y, nx = Math.abs( lx ) > 1e-4 ? ( 1 - Math.cos( lx ) ) / bendW : 0, sx = Math.abs( lx ) > 1e-4 ? Math.sin( lx ) / bendW : x;
			const stand = unit( add( add( up, way, Math.sin( ly ) ), side, Math.sin( lx ) ) );
			for ( let k = 0; k < 3; k ++ ) out.position[ p * 3 + k ] = at[ k ] + way[ k ] * sy + side[ k ] * sx - up[ k ] * ( ny + nx ) + stand[ k ] * high;
			out.plate[ p ] = q; out.along[ p ] = Math.max( 0, Math.min( 1, v ) ); out.rim[ p ] = r + deep;
			p ++;

		};
		const heart = mix( shape.belly, 0.5, 0.5 );
		put( 0, heart, 0, 0 );
		for ( let r = 0; r < RINGS.length; r ++ ) for ( let s = 0; s < m; s ++ ) {

			// ( round the middle, the points on the outline evenly by its turn )
			const g = s / m * 2 * Math.PI, v1 = Math.cos( g ) > 0 ? heart + ( 1 - heart ) * Math.cos( g ) : heart + heart * Math.cos( g ), worn = 1 - 0.05 * Math.max( 0, noise3( own, 2.2 * Math.cos( g ), 2.2 * Math.sin( g ) ) ), side1 = Math.sign( Math.sin( g ) ) * outline( shape, v1 ) * ( Math.abs( Math.sin( g ) ) < 1e-6 ? 0 : 1 );
			const k = RINGS[ r ] * ( r > 1 ? worn : 1 );
			put( side1 * k, heart + ( v1 - heart ) * k, RINGS[ r ], r === 3 ? 0.3 : r === 4 ? 1.1 : 0 );
			const next = ( s + 1 ) % m, base = first + 1 + r * m;
			if ( r === 0 ) { out.index.set( [ first, base + next, base + s ], f ); f += 3; } else { out.index.set( [ base - m + s, base + next, base + s, base - m + s, base - m + next, base + next ], f ); f += 6; }

		}
		// ( which of its tones it bears: by their shares there )
		let left = rng(), tone = names.length - 1;
		for ( let k = 0; k < names.length; k ++ ) { left -= shares[ near * names.length + k ]; if ( left < 0 ) { tone = k; break; } }
		out.under[ q ] = walked( skin, near, at, way, 0.85 * L );
		out.tone[ q ] = tone;
		if ( out.shares ) for ( let k = 0; k < names.length; k ++ ) out.shares[ q * names.length + k ] = mix( k === tone ? 1 : 0, shares[ near * names.length + k ], blend );
		out.shade[ q ] = 0.7 * ( rng() + rng() + rng() - 1.5 ) + 0.8 * noise3( at[ 0 ] / 60 + 5, at[ 1 ] / 60, at[ 2 ] / 60 );

	}
	if ( n && ! rows.count ) throw new Error( 'no scale has found a place' );
	return out;

}
