// The strokes every ornament is put together from: circles, scrolls, curls, petals, beads, frets.
//
// Each returns strokes (Drawing.ts) round its own middle or along x, in whatever unit it is asked for;
// `laid`, `ringed` and `doubled` put them in their places.
import { type Point, type Stroke, laid } from './Drawing.ts';

type Look = Omit<Stroke, 'line'>;

/** Points along a circle from one angle to the other, radians. */
export function arc( x: number, y: number, r: number, from: number, to: number, steps = Math.max( 3, Math.ceil( Math.abs( to - from ) / 0.3 ) ) ): Point[] {

	return Array.from( { length: steps + 1 }, ( _, k ): Point => { const a = from + ( to - from ) * k / steps; return [ x + r * Math.cos( a ), y + r * Math.sin( a ) ]; } );

}

/** Points that wind inward from `outer` to `inner`, `turns` times round ( below 0: clockwise ). */
export function scroll( x: number, y: number, outer: number, inner: number, start: number, turns: number, steps = Math.ceil( Math.abs( turns ) * 16 ) ): Point[] {

	return Array.from( { length: steps + 1 }, ( _, k ): Point => { const t = k / steps, a = start + turns * 2 * Math.PI * t, r = outer + ( inner - outer ) * t ** 0.8; return [ x + r * Math.cos( a ), y + r * Math.sin( a ) ]; } );

}

/** A line all round. */
export const ring = ( r: number, look: Look ): Stroke => ( { line: arc( 0, 0, r, 0, 2 * Math.PI, 40 ), ...look } );

export const disc = ( x: number, y: number, r: number, look: Look ): Stroke => ( { line: arc( x, y, r, 0, 2 * Math.PI * 11 / 12, 11 ), filled: true, ...look } );

/** Beads side by side on a circle. */
export const beads = ( count: number, at: number, r: number, look: Look, start = 0 ): Stroke[] => Array.from( { length: count }, ( _, k ) => { const a = start + k / count * 2 * Math.PI; return disc( at * Math.cos( a ), at * Math.sin( a ), r, look ); } );

/** A comma: it begins as broad as `wide` and winds in to nothing, out of `line` into a scroll at its end. `way`: 1 it winds to the left, - 1 to the right. */
export function curl( from: Point, to: Point, r: number, way: 1 | - 1, wide: number, look: Look, turns = 1.1 ): Stroke {

	// (the scroll is begun where the line meets it, going the way the line goes)
	const dx = to[ 0 ] - from[ 0 ], dy = to[ 1 ] - from[ 1 ], l = Math.hypot( dx, dy ) || 1, nx = - dy / l * way, ny = dx / l * way, cx = to[ 0 ] + nx * r, cy = to[ 1 ] + ny * r, wound = scroll( cx, cy, r, 0.28 * r, Math.atan2( - ny, - nx ), way * turns ), all = 2 + wound.length;
	const line: Point[] = [ from, [ from[ 0 ] + 0.55 * dx - 0.12 * nx * l, from[ 1 ] + 0.55 * dy - 0.12 * ny * l ], ...wound ];
	return { line, wide: line.map( ( _, k ) => wide * ( 1 - 0.72 * k / ( all - 1 ) ) ), ...look };

}

/** A petal that stands on ( 0, `from` ) and reaches to ( 0, `to` ), pointed by `point` ( 0 round, 1 sharp ), as an outline. */
export function petal( from: number, to: number, half: number, point = 0.4, foot = 0.5 ): Point[] {

	const l = to - from, tip: Point[] = point > 0.6 ? [ [ 0, to ], [ 0, to ] ] : [ [ 0, to ] ], side = ( s: number ): Point[] => [ [ s * half * foot, from ], [ s * half * ( 0.5 + 0.5 * foot ), from + 0.22 * l ], [ s * half, from + 0.55 * l ], [ s * half * ( 0.8 - 0.25 * point ), from + 0.82 * l ], [ s * half * ( 0.42 - 0.22 * point ), from + ( 0.95 - 0.02 * point ) * l ] ];
	return [ ...side( 1 ), ...tip, ...side( - 1 ).reverse() ];

}

/** A petal carved the old way: a rim round two swollen lobes that turn over at the tip. */
export function lobedPetal( from: number, to: number, half: number, high: number ): Stroke[] {

	const l = to - from, lobe = ( s: number ): Point[] => [ [ s * 0.09 * half, from + 0.06 * l ], [ s * 0.1 * half, from + 0.5 * l ], [ s * 0.14 * half, from + 0.74 * l ], [ s * 0.42 * half, from + 0.82 * l ], [ s * 0.72 * half, from + 0.66 * l ], [ s * 0.74 * half, from + 0.4 * l ], [ s * 0.42 * half, from + 0.06 * l ] ];
	return [
		{ line: petal( from, to, half, 0.75, 0.62 ), filled: true, high, over: 0.28 * half, swell: 'flat', lift: 0.25 },
		{ line: petal( from, from + 0.93 * l, 0.84 * half, 0.6, 0.6 ), filled: true, high: 0.42 * high, over: 0.1 * half, swell: 'flat', cut: true },
		...[ 1, - 1 ].map( ( s ): Stroke => ( { line: lobe( s ), filled: true, high: 0.78 * high, over: 0.34 * half, on: true } ) ),
	];

}

/** A smooth line through some points as short even steps, to be asked where it is and which way it goes at a share of its length, 0 to 1. */
export function pathOf( points: readonly Point[] ): { long: number; at: ( t: number ) => { p: Point; way: number } } {

	const fine: Point[] = [], run = [ 0 ], n = points.length, near = ( i: number ) => points[ Math.max( 0, Math.min( n - 1, i ) ) ];
	for ( let i = 0; i + 1 < n; i ++ ) for ( let k = 0; k < 12; k ++ ) {

		const t = k / 12, a = near( i - 1 ), b = near( i ), c = near( i + 1 ), d = near( i + 2 ), p = ( e: 0 | 1 ) => 0.5 * ( 2 * b[ e ] + ( c[ e ] - a[ e ] ) * t + ( 2 * a[ e ] - 5 * b[ e ] + 4 * c[ e ] - d[ e ] ) * t * t + ( 3 * b[ e ] - a[ e ] - 3 * c[ e ] + d[ e ] ) * t ** 3 );
		fine.push( [ p( 0 ), p( 1 ) ] );

	}
	fine.push( points[ n - 1 ] );
	for ( let i = 1; i < fine.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( fine[ i ][ 0 ] - fine[ i - 1 ][ 0 ], fine[ i ][ 1 ] - fine[ i - 1 ][ 1 ] ) );
	const long = run[ run.length - 1 ];
	return { long, at: ( t ) => {

		const s = Math.max( 0, Math.min( 1, t ) ) * long;
		let i = 1;
		while ( i < run.length - 1 && run[ i ] < s ) i ++;
		const f = ( s - run[ i - 1 ] ) / ( run[ i ] - run[ i - 1 ] || 1 ), [ x0, y0 ] = fine[ i - 1 ], [ x1, y1 ] = fine[ i ];
		return { p: [ x0 + ( x1 - x0 ) * f, y0 + ( y1 - y0 ) * f ], way: Math.atan2( y1 - y0, x1 - x0 ) };

	} };

}

/** The leaf of a scroll: a broad comma that leaves ( 0, 0 ) along x, swings toward y and rolls its tip in, a groove down its back. About 1 long. */
export function leaf( high: number ): Stroke[] {

	return [
		{ line: [ [ 0, 0 ], [ 0.16, - 0.13 ], [ 0.42, - 0.17 ], [ 0.7, - 0.08 ], [ 0.92, 0.12 ], [ 0.99, 0.36 ], [ 0.9, 0.55 ], [ 0.73, 0.6 ], [ 0.6, 0.51 ], [ 0.6, 0.38 ], [ 0.7, 0.34 ], [ 0.74, 0.42 ], [ 0.79, 0.36 ], [ 0.72, 0.24 ], [ 0.54, 0.2 ], [ 0.3, 0.2 ], [ 0.12, 0.12 ] ], filled: true, high, over: 0.17, lift: 0.22 },
		{ line: [ [ 0.1, 0.0 ], [ 0.36, - 0.02 ], [ 0.64, 0.05 ], [ 0.83, 0.2 ], [ 0.89, 0.38 ], [ 0.8, 0.5 ] ], wide: [ 0.018, 0.03, 0.032, 0.028, 0.02, 0.008 ], high: 0.42 * high, cut: true, swell: 'crest' },
	];

}

/** A stem along a line with leaves off both its sides by turns, each lying over the root of the last; at its end it opens in three of them. */
export function leafed( line: readonly Point[], { wide, high, size, every, lean = 0.55, first = 1, from = 0.05, to = 0.95 }: { wide: number; high: number; size: number; every: number; lean?: number; first?: 1 | - 1; from?: number; to?: number } ): Stroke[] {

	const { long, at } = pathOf( line ), out: Stroke[] = [], count = Math.max( 1, Math.floor( ( to - from ) * long / every ) ), one = leaf( high / size );
	out.push( { line: Array.from( { length: 33 }, ( _, k ) => at( k / 32 ).p ), wide: Array.from( { length: 33 }, ( _, k ) => wide * ( 1 - 0.45 * k / 32 ) ), high: 0.8 * high } );
	for ( let k = 0; k < count; k ++ ) {

		const t = from + ( to - from ) * ( k + 0.5 ) / count, side = k % 2 ? - first : first, { p, way } = at( t );
		out.push( ...laid( side > 0 ? one : laid( one, { flip: true, turn: Math.PI } ), { at: p, turn: way + side * lean, size: size * ( 1 - 0.3 * t ) } ) );

	}
	const { p, way } = at( 1 );
	for ( const [ side, a, k ] of [ [ 1, 0.75, 0.62 ], [ - 1, 0.75, 0.62 ], [ 1, 0, 0.7 ] ] ) out.push( ...laid( side > 0 ? one : laid( one, { flip: true, turn: Math.PI } ), { at: p, turn: way + side * a, size: k * size } ) );
	return out;

}

/** One wave of a scrolling vine, `long` from crest to crest and to either side `tall` of its middle line: in the hollow of each half a branch winds in, both hung with leaves. Laid side by side the waves run on. */
export function vine( long: number, tall: number, { high, wide, bloom = false }: { high: number; wide: number; bloom?: boolean } ): Stroke[] {

	const q = long / 4, stem: Point[] = Array.from( { length: 17 }, ( _, k ): Point => [ ( k / 16 - 0.5 ) * long, 0.74 * tall * Math.sin( ( k / 16 - 0.5 ) * 2 * Math.PI ) ] ), size = 0.62 * tall;
	const half: Stroke[] = [ ...leafed( [ [ - 0.98 * q, 0.02 * tall ], [ - 0.5 * q, - 0.3 * tall ], [ 0.12 * q, - 0.36 * tall ], [ 0.5 * q, - 0.05 * tall ], [ 0.3 * q, 0.3 * tall ], [ - 0.1 * q, 0.26 * tall ], [ - 0.16 * q, 0.02 * tall ] ], { wide, high, size, every: 0.42 * tall, first: - 1, from: 0.12, to: 0.9 } ), ...bloom ? laid( peony( 1, 0.42 ), { at: [ 0.08 * q, 0 ], size: 0.52 * tall } ) : [] ];
	return [ { line: stem, wide: 1.15 * wide, high: 0.9 * high }, ...[ 1, - 1 ].flatMap( ( s ) => laid( half, { at: [ s * q, 0 ], turn: s > 0 ? 0 : Math.PI } ) ) ];

}

/** A peony: broad petals with waved rims, ring within ring, no two alike, closed over its middle. `r` across from its middle to its rim. */
export function peony( r: number, high: number, own = 1 ): Stroke[] {

	const out: Stroke[] = [], chance = ( k: number ) => { const v = Math.sin( ( k + 1 ) * 127.1 + own * 311.7 ) * 43758.5453; return v - Math.floor( v ); };
	[ [ 7, 1, 0.62 ], [ 6, 0.78, 0.72 ], [ 5, 0.56, 0.84 ], [ 3, 0.34, 1 ] ].forEach( ( [ count, reach, up ], ring ) => {

		for ( let i = 0; i < count; i ++ ) {

			const n = ring * 13 + i * 5, to = r * reach * ( 0.92 + 0.16 * chance( n ) ), half = ( 1.12 + 0.2 * chance( n + 1 ) ) * Math.PI / count, turn = ( i + 0.5 * ( ring % 2 ) + 0.28 * ( chance( n + 2 ) - 0.5 ) ) / count * 2 * Math.PI, foot = 0.12 * to, wave = 2.1 * Math.PI, shift = 6 * chance( n + 3 );
			const rim = Array.from( { length: 15 }, ( _, k ): Point => { const t = k / 7 - 1, a = half * t, l = to * ( 1 - 0.16 * t ** 4 ) * ( 0.96 + 0.036 * Math.cos( wave * t + shift ) ); return [ - l * Math.sin( a ), l * Math.cos( a ) ]; } );
			out.push( ...laid( [
				{ line: [ [ 0.05 * r, foot ], ...[ ...rim ], [ - 0.05 * r, foot ] ], filled: true, high: high * up, over: 0.3 * to, swell: ring === 3 ? 'round' : 'dish', lift: 0.5, round: { deep: 0.1 * high, wide: 0.05 * r } },
				...[ - 0.5, 0, 0.5 ].map( ( t ): Stroke => ( { line: [ [ - 0.35 * to * Math.sin( half * t ), 0.35 * to * Math.cos( half * t ) ], [ - 0.86 * to * Math.sin( half * t * 1.12 ), 0.86 * to * Math.cos( half * t * 1.12 ) ] ], wide: [ 0.008 * r, 0.014 * r ], high: 0.09 * high, cut: true, swell: 'crest' } ) ),
			], { turn } ) );

		}

	} );
	return out;

}

/** The leaf of a peony: three points, their veins cut in. It leaves ( 0, 0 ) along x and is about 1 long. */
export function peonyLeaf( high: number ): Stroke[] {

	return [
		{ line: [ [ 0, 0 ], [ 0.2, - 0.13 ], [ 0.44, - 0.4 ], [ 0.62, - 0.44 ], [ 0.62, - 0.44 ], [ 0.62, - 0.26 ], [ 0.7, - 0.17 ], [ 0.9, - 0.12 ], [ 1.02, 0 ], [ 1.02, 0 ], [ 0.9, 0.12 ], [ 0.7, 0.17 ], [ 0.62, 0.26 ], [ 0.62, 0.44 ], [ 0.62, 0.44 ], [ 0.44, 0.4 ], [ 0.2, 0.13 ] ], filled: true, high, over: 0.14, lift: 0.25 },
		{ line: [ [ 0.02, 0 ], [ 0.92, 0 ] ], wide: [ 0.022, 0.008 ], high: 0.5 * high, cut: true, swell: 'crest' }, ...[ 1, - 1 ].flatMap( ( s ): Stroke[] => [ { line: [ [ 0.24, 0 ], [ 0.42, s * 0.18 ], [ 0.57, s * 0.36 ] ], wide: [ 0.018, 0.015, 0.006 ], high: 0.45 * high, cut: true, swell: 'crest' }, { line: [ [ 0.52, 0 ], [ 0.68, s * 0.07 ], [ 0.82, s * 0.09 ] ], wide: [ 0.014, 0.011, 0.005 ], high: 0.4 * high, cut: true, swell: 'crest' } ] ),
	];

}

/** One bend of a square fret, `size` high, along x. */
export const fret = ( size: number, wide: number, high: number ): Stroke[] => [ { line: ( [ [ - 0.62, - 0.5 ], [ 0.5, - 0.5 ], [ 0.5, 0.5 ], [ - 0.3, 0.5 ], [ - 0.3, - 0.12 ], [ 0.14, - 0.12 ], [ 0.14, 0.16 ] ] as Point[] ).map( ( [ x, y ] ): Point => [ x * size, y * size ] ), straight: true, wide, high, swell: 'flat' } ];

/** A flower seen from above: rings of notched petals round an eye, `r` across from its middle to its rim. */
export function flower( r: number, counts: readonly number[], high: number ): Stroke[] {

	const out: Stroke[] = [];
	counts.forEach( ( count, k ) => {

		const to = r * ( 1 - 0.3 * k ), from = 0.12 * r, half = Math.min( 0.62 * to, 1.25 * Math.PI * to / count ), l = to - from;
		const one: Stroke[] = [ { line: [ [ 0.2 * half, from ], [ 0.85 * half, from + 0.45 * l ], [ 0.95 * half, from + 0.76 * l ], [ 0.6 * half, from + 0.97 * l ], [ 0.3 * half, from + 0.9 * l ], [ 0, from + 1.02 * l ], [ - 0.3 * half, from + 0.9 * l ], [ - 0.6 * half, from + 0.97 * l ], [ - 0.95 * half, from + 0.76 * l ], [ - 0.85 * half, from + 0.45 * l ], [ - 0.2 * half, from ] ], filled: true, high: high * ( 0.7 + 0.3 * k ), over: 0.42 * half, swell: 'round', lift: 0.3, round: { deep: 0.12 * high, wide: 0.08 * r } },
			{ line: [ [ 0, from + 0.2 * l ], [ 0, from + 0.86 * l ] ], wide: [ 0.12 * half, 0.05 * half ], high: 0.25 * high, cut: true, swell: 'crest' } ];
		for ( let i = 0; i < count; i ++ ) out.push( ...laid( one, { turn: ( i + 0.5 * k ) / count * 2 * Math.PI } ) );

	} );
	return [ ...out, disc( 0, 0, 0.17 * r, { high: 1.15 * high, over: 0.17 * r } ), ...beads( 7, 0.09 * r, 0.035 * r, { high: 0.25 * high, on: true } ) ];

}

/** A cloud: three rolled heads over one another, its tail drawn out behind it along x. About 1 broad. */
export function cloud( high: number, wide: number, tail = 0.9 ): Stroke[] {

	const body: Point[] = [ [ - 0.5, - 0.08 ], [ - 0.46, 0.14 ], [ - 0.27, 0.2 ], [ - 0.2, 0.38 ], [ 0.04, 0.47 ], [ 0.24, 0.35 ], [ 0.29, 0.19 ], [ 0.47, 0.12 ], [ 0.52, - 0.08 ], [ 0.36, - 0.22 ], [ 0.16, - 0.18 ], [ 0, - 0.27 ], [ - 0.2, - 0.18 ], [ - 0.38, - 0.22 ] ], look = { high: 0.45 * high, cut: true, swell: 'crest' } as const;
	return [
		...tail > 0 ? [ { line: [ [ 0.2, - 0.1 ], [ 0.6, - 0.16 ], [ 0.75 + 0.5 * tail, - 0.05 ], [ 0.6 + tail, - 0.14 ] ], wide: [ 0.13, 0.1, 0.05, 0.01 ], high: 0.7 * high } satisfies Stroke ] : [],
		{ line: body, filled: true, high, over: 0.13, lift: 0.25 },
		{ line: scroll( 0.03, 0.2, 0.19, 0.03, - 0.6, 1.35 ), wide, ...look }, { line: scroll( - 0.28, 0, 0.15, 0.03, 0.4, 1.3 ), wide, ...look }, { line: scroll( 0.31, - 0.03, 0.15, 0.03, Math.PI - 0.4, - 1.3 ), wide, ...look },
	];

}
