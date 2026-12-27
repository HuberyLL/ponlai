// Strokes as a brush writes them: what the interface's lines, bars and icons are drawn with.
//
// A stroke is the line the brush follows and the two edges it leaves, each a line of its own. The
// brush comes down on its tip, at a slant, so the upper edge starts before the lower one; it is
// pressed and lifted on its way, and at the end it is pressed, cut off or flung out. That is a `Way`
// of writing, and they are calligraphy's own: 横 the level stroke, 竖 the upright, 撇 and 捺 the two
// that fall away, 点 the dot, 提 the flick. Both edges wander a little by noise of the stroke's seed,
// so no two strokes are alike and the same stroke is always the same.
//
// A small stroke (an icon's, a tick) is filled as an SVG outline (`outline`); a long or broad one is
// inked pixel by pixel (Ink.ts). Pure TypeScript, no DOM.

export interface Point { x: number; y: number }

type Keys = readonly ( readonly number[] )[];

/** Lengths along the stroke are in its widths, and edges in shares of its width (the line is 0). */
export interface Way {
	/** the landing: [ widths from the start, upper edge, lower edge ] */
	head: Keys;
	/** pressed and lifted: [ share of the length, share of the width ] */
	body: Keys;
	/** the leaving: [ widths before the end, upper edge, lower edge ], as shares of what they are there */
	tail?: Keys;
	/** how far the upper and the lower edge wander */
	wander: readonly [ number, number ];
	/** how unevenly the hairs leave the paper at the end (widths) */
	split: number;
	/** how much paper shows between the hairs in an outline (0: none) */
	slits: number;
	/** the ink it carries: the share of the length where it starts to run dry, and how wet it ends */
	dry: readonly [ number, number ];
}

const TIP: Keys = [ [ 0, - 0.3, - 0.2 ], [ 0.2, - 0.42, 0 ], [ 0.55, - 0.5, 0.36 ], [ 0.95, - 0.5, 0.56 ], [ 1.7, - 0.46, 0.5 ], [ 2.8, - 0.45, 0.45 ] ];
// the tip hidden in the stroke: turned back on itself, so its head is blunt
const HIDDEN: Keys = [ [ 0, - 0.24, 0.12 ], [ 0.14, - 0.44, 0.34 ], [ 0.42, - 0.52, 0.52 ], [ 0.9, - 0.48, 0.54 ], [ 1.9, - 0.44, 0.46 ], [ 2.8, - 0.45, 0.45 ] ];
const SOFT: Keys = [ [ 0, - 0.06, 0.06 ], [ 0.3, - 0.26, 0.24 ], [ 0.9, - 0.45, 0.45 ] ], WHOLE: Keys = [ [ 0, - 0.5, 0.5 ] ];
const CUT: Keys = [ [ 0, 0.8, 0.45 ], [ 0.14, 0.96, 0.8 ], [ 0.34, 1, 1 ] ], ROUND: Keys = [ [ 0, 0.1, 0.24 ], [ 0.12, 0.6, 0.7 ], [ 0.38, 1, 1 ] ];
const FLUNG: Keys = [ [ 0, 0.04, 0 ], [ 0.7, 0.42, 0.3 ], [ 2, 1, 1 ] ];

export const WAYS = {
	/** 横: down on a slant, lifted through the middle, pressed at its end */
	heng: { head: TIP, body: [ [ 0, 0.95 ], [ 0.3, 0.68 ], [ 0.6, 0.72 ], [ 0.88, 1.08 ], [ 1, 1 ] ], tail: CUT, wander: [ 0.05, 0.08 ], split: 0.4, slits: 0.6, dry: [ 0.4, 0.8 ] },
	/** a long 横 that runs dry */
	sweep: { head: TIP, body: [ [ 0, 1 ], [ 0.22, 0.76 ], [ 0.64, 1.04 ], [ 1, 0.72 ] ], tail: CUT, wander: [ 0.05, 0.09 ], split: 1.3, slits: 1, dry: [ 0.15, 0.3 ] },
	/** the same, flung out to a point: the stroke under what is chosen */
	dash: { head: TIP, body: [ [ 0, 0.95 ], [ 0.24, 0.82 ], [ 0.58, 0.96 ], [ 1, 0.46 ] ], tail: FLUNG, wander: [ 0.05, 0.08 ], split: 2.4, slits: 1, dry: [ 0.25, 0.46 ] },
	/** down out of the air, pressed on and on, and stopped */
	lead: { head: WHOLE, body: [ [ 0, 0.05 ], [ 0.3, 0.4 ], [ 0.7, 0.84 ], [ 0.94, 1.1 ], [ 1, 1 ] ], tail: CUT, wander: [ 0.05, 0.09 ], split: 0.3, slits: 0.6, dry: [ 0.5, 0.9 ] },
	/** 竖: a heavy head, lifted, and a dew drop to end */
	shu: { head: TIP, body: [ [ 0, 1.05 ], [ 0.35, 0.74 ], [ 0.7, 0.74 ], [ 0.93, 0.98 ], [ 1, 0.9 ] ], tail: ROUND, wander: [ 0.05, 0.07 ], split: 0, slits: 0.4, dry: [ 0.4, 0.8 ] },
	/** the same, ending in a needle */
	needle: { head: TIP, body: [ [ 0, 1.05 ], [ 0.4, 0.8 ], [ 0.75, 0.7 ], [ 1, 0.3 ] ], tail: FLUNG, wander: [ 0.05, 0.07 ], split: 0.5, slits: 0.4, dry: [ 0.3, 0.45 ] },
	/** 撇: heavy, then flung out down to the left */
	pie: { head: TIP, body: [ [ 0, 1.08 ], [ 0.3, 0.96 ], [ 0.62, 0.66 ], [ 1, 0.24 ] ], tail: FLUNG, wander: [ 0.03, 0.06 ], split: 0.7, slits: 0.6, dry: [ 0.3, 0.5 ] },
	/** 捺: light, pressed wider and wider down to the right, then lifted flat */
	na: { head: SOFT, body: [ [ 0, 0.4 ], [ 0.35, 0.56 ], [ 0.66, 0.92 ], [ 0.84, 1.18 ], [ 1, 0.7 ] ], tail: [ [ 0, 0.02, 0 ], [ 0.45, 0.62, 0.62 ], [ 1.1, 1, 1 ] ], wander: [ 0.03, 0.05 ], split: 0, slits: 0.5, dry: [ 0.5, 0.7 ] },
	/** 点: one press */
	dian: { head: SOFT, body: [ [ 0, 0.4 ], [ 0.35, 0.8 ], [ 0.72, 1.12 ], [ 1, 0.9 ] ], tail: ROUND, wander: [ 0.05, 0.07 ], split: 0, slits: 0, dry: [ 1, 1 ] },
	/** 提: a press flung away */
	ti: { head: TIP, body: [ [ 0, 1 ], [ 0.3, 0.86 ], [ 0.7, 0.42 ], [ 1, 0.1 ] ], tail: [ [ 0, 0.05, 0 ], [ 0.5, 1, 1 ] ], wander: [ 0.04, 0.06 ], split: 0, slits: 0, dry: [ 1, 1 ] },
	/** a line that turns: light, pressed round the outside, light again */
	arc: { head: TIP, body: [ [ 0, 0.74 ], [ 0.16, 0.66 ], [ 0.42, 1.08 ], [ 0.7, 0.86 ], [ 1, 0.42 ] ], tail: FLUNG, wander: [ 0.04, 0.07 ], split: 0.8, slits: 0.9, dry: [ 0.3, 0.4 ] },
	/** a ring written in one turn: pressed over the top, and dry by the time it comes round */
	ring: { head: TIP, body: [ [ 0, 0.9 ], [ 0.1, 0.74 ], [ 0.34, 1.1 ], [ 0.62, 0.94 ], [ 0.86, 0.74 ], [ 1, 0.5 ] ], tail: FLUNG, wander: [ 0.05, 0.09 ], split: 2.6, slits: 1, dry: [ 0.6, 0.55 ] },
	/** from a fine point to full and back to one */
	leaf: { head: WHOLE, body: [ [ 0, 0.03 ], [ 0.16, 0.5 ], [ 0.4, 1 ], [ 0.7, 0.72 ], [ 1, 0.02 ] ], wander: [ 0.03, 0.06 ], split: 0, slits: 0.5, dry: [ 0.5, 0.7 ] },
	/** a fine line */
	wire: { head: SOFT, body: [ [ 0, 1.1 ], [ 0.4, 0.7 ], [ 0.75, 1 ], [ 1, 0.5 ] ], tail: ROUND, wander: [ 0.05, 0.08 ], split: 0, slits: 0, dry: [ 1, 1 ] },
	/** pressed at both ends, as a joint of bamboo is painted */
	bone: { head: [ [ 0, - 0.3, 0.36 ], [ 0.14, - 0.54, 0.56 ], [ 0.5, - 0.5, 0.5 ] ], body: [ [ 0, 1.02 ], [ 0.5, 0.92 ], [ 1, 1.02 ] ], tail: [ [ 0, 0.7, 0.6 ], [ 0.14, 1.03, 1.02 ], [ 0.5, 1, 1 ] ], wander: [ 0.03, 0.05 ], split: 0, slits: 0.7, dry: [ 1, 1 ] },
	/** the brush's belly laid down: from a point to full, rounded off */
	belly: { head: WHOLE, body: [ [ 0, 0.02 ], [ 0.18, 0.2 ], [ 0.42, 0.6 ], [ 0.68, 0.98 ], [ 0.84, 0.96 ], [ 0.94, 0.66 ], [ 1, 0.1 ] ], wander: [ 0.015, 0.03 ], split: 0, slits: 0, dry: [ 1, 1 ] },
	/** a branch: slow and dry, pressed at its joint, and thinner from there on */
	bough: { head: SOFT, body: [ [ 0, 1.02 ], [ 0.2, 0.84 ], [ 0.42, 1.06 ], [ 0.6, 0.76 ], [ 1, 0.6 ] ], tail: ROUND, wander: [ 0.13, 0.17 ], split: 0.4, slits: 2, dry: [ 0.12, 0.5 ] },
	/** pressed and turned: a round pool, as long as it is wide */
	pool: { head: WHOLE, body: [ [ 0, 0.02 ], [ 0.04, 0.4 ], [ 0.14, 0.7 ], [ 0.5, 1 ], [ 0.86, 0.7 ], [ 0.96, 0.4 ], [ 1, 0.02 ] ], wander: [ 0.035, 0.045 ], split: 0, slits: 0, dry: [ 1, 1 ] },
	/** set down broad and drawn to a point */
	wedge: { head: [ [ 0, - 0.4, 0.42 ], [ 0.06, - 0.5, 0.5 ] ], body: [ [ 0, 1 ], [ 0.5, 0.56 ], [ 1, 0.05 ] ], wander: [ 0.02, 0.035 ], split: 0, slits: 0.6, dry: [ 1, 1 ] },
	/** even and full to both its ends: a bar, which says a length */
	bar: { head: TIP, body: [ [ 0, 1.02 ], [ 0.26, 0.86 ], [ 0.66, 1.08 ], [ 1, 0.84 ] ], tail: CUT, wander: [ 0.09, 0.14 ], split: 0.7, slits: 0, dry: [ 0.2, 0.82 ] },
} as const satisfies Record<string, Way>;
export type WayName = keyof typeof WAYS;

export interface Stroke {
	points: Point[];
	/** each point's distance from the start */
	at: number[];
	/** the edges, across the line: the one to its left as it runs (negative) and the one to its right */
	lo: number[];
	hi: number[];
	width: number;
	length: number;
	way: Way;
	seed: number;
}

function hash( a: number, b: number, seed: number ): number {

	let h = Math.imul( a | 0, 0x27d4eb2d ) ^ Math.imul( b | 0, 0x165667b1 ) ^ Math.imul( seed | 0, 0x9e3779b1 );
	h = Math.imul( h ^ ( h >>> 15 ), 0x85ebca6b );
	h = Math.imul( h ^ ( h >>> 13 ), 0xc2b2ae35 );
	return ( ( h ^ ( h >>> 16 ) ) >>> 0 ) / 4294967296;

}

const fade = ( t: number ) => t * t * ( 3 - 2 * t );
export const smoothstep = ( a: number, b: number, x: number ): number => fade( Math.min( Math.max( ( x - a ) / ( b - a ), 0 ), 1 ) );

/** Value noise, 0..1. */
export function noise( x: number, y: number, seed: number ): number {

	const i = Math.floor( x ), j = Math.floor( y ), u = fade( x - i ), v = fade( y - j );
	const a = hash( i, j, seed ), b = hash( i + 1, j, seed ), c = hash( i, j + 1, seed ), d = hash( i + 1, j + 1, seed );
	return ( a * ( 1 - u ) + b * u ) * ( 1 - v ) + ( c * ( 1 - u ) + d * u ) * v;

}

// Column `k` of the keys at `t`, smooth through them (a cubic Hermite spline).
function keyed( keys: Keys, t: number, k: number ): number {

	const last = keys.length - 1;
	if ( t <= keys[ 0 ][ 0 ] ) return keys[ 0 ][ k ];
	if ( t >= keys[ last ][ 0 ] ) return keys[ last ][ k ];
	let i = 0;
	while ( i < last - 1 && keys[ i + 1 ][ 0 ] < t ) i ++;
	const a = keys[ i ], b = keys[ i + 1 ], p = keys[ Math.max( i - 1, 0 ) ], q = keys[ Math.min( i + 2, last ) ];
	const h = b[ 0 ] - a[ 0 ], f = ( t - a[ 0 ] ) / h, f2 = f * f, f3 = f2 * f;
	const from = ( b[ k ] - p[ k ] ) / ( b[ 0 ] - p[ 0 ] ) * h, to = ( q[ k ] - a[ k ] ) / ( q[ 0 ] - a[ 0 ] ) * h;
	return ( 2 * f3 - 3 * f2 + 1 ) * a[ k ] + ( f3 - 2 * f2 + f ) * from + ( 3 * f2 - 2 * f3 ) * b[ k ] + ( f3 - f2 ) * to;

}

// How close together a stroke's points lie: enough for its head's shape, and no more than MOST.
const MOST = 420;

/** Written along `line` (its points close together, as `through` gives them), `width` at its fullest. */
export function brush( line: readonly Point[], width: number, name: WayName, seed: number ): Stroke {

	const way: Way = WAYS[ name ], cum = [ 0 ];
	for ( let i = 1; i < line.length; i ++ ) cum.push( cum[ i - 1 ] + Math.hypot( line[ i ].x - line[ i - 1 ].x, line[ i ].y - line[ i - 1 ].y ) );
	const length = cum[ cum.length - 1 ], n = Math.min( Math.max( 12, Math.ceil( length / Math.min( width / 7, 0.9 ) ) ), MOST );
	const out: Stroke = { points: [], at: [], lo: [], hi: [], width, length, way, seed };
	// a hand lands its tip openly here, hides it there, and slants it more or less
	const hidden = way.head === TIP ? smoothstep( 0.3, 0.75, noise( seed * 1.37, 0.5, 71 ) ) * 0.85 : 0, slant = 0.75 + 0.55 * noise( seed * 1.91, 3.5, 72 );
	const landed = ( a: number, k: number ) => keyed( way.head, a, k ) * ( 1 - hidden ) + ( hidden > 0 ? keyed( HIDDEN, a, k ) * hidden : 0 );
	for ( let i = 0, j = 1; i <= n; i ++ ) {

		// (closer together at the ends, where the edges turn)
		const q = i / n, s = length * ( n < MOST ? q : 0.35 * q + 0.65 * fade( q ) );
		while ( j < cum.length - 1 && cum[ j ] < s ) j ++;
		const f = ( s - cum[ j - 1 ] ) / ( cum[ j ] - cum[ j - 1 ] || 1 ), p = line[ j - 1 ], r = line[ j ];
		out.points.push( { x: p.x + ( r.x - p.x ) * f, y: p.y + ( r.y - p.y ) * f } );
		out.at.push( s );
		const a = s / width, z = ( length - s ) / width, pressed = keyed( way.body, s / length, 1 );
		let lo = landed( a / slant, 1 ) * pressed, hi = landed( a / slant, 2 ) * pressed;
		if ( way.tail ) {

			lo *= keyed( way.tail, z, 1 );
			hi *= keyed( way.tail, z, 2 );

		}
		const stray = Math.min( 1, ( hi - lo ) * 1.6 );
		lo += way.wander[ 0 ] * stray * ( ( noise( a / 2.7, 0.5, seed + 21 ) - 0.5 ) * 1.5 + ( noise( a / 0.9, 0.5, seed + 22 ) - 0.5 ) * 0.5 );
		hi += way.wander[ 1 ] * stray * ( ( noise( a / 2.2, 9.5, seed + 21 ) - 0.5 ) * 1.5 + ( noise( a / 0.8, 9.5, seed + 22 ) - 0.5 ) * 0.5 );
		out.lo.push( lo * width );
		out.hi.push( Math.max( hi, lo + 0.02 ) * width );

	}
	return out;

}

/** A smooth line through points given as x, y, x, y... (a centripetal Catmull-Rom spline, which
 * makes no loop where they lie unevenly). */
export function through( c: readonly number[], step = 0.6 ): Point[] {

	const p: Point[] = [];
	for ( let i = 0; i < c.length; i += 2 ) p.push( { x: c[ i ], y: c[ i + 1 ] } );
	const n = p.length, out: Point[] = [ p[ 0 ] ];
	const past = ( a: Point, b: Point ): Point => ( { x: 2 * a.x - b.x, y: 2 * a.y - b.y } );
	const apart = ( a: Point, b: Point ) => Math.max( Math.hypot( b.x - a.x, b.y - a.y ) ** 0.5, 1e-3 );
	const mix = ( a: Point, b: Point, s: number, r: number, t: number ): Point => ( { x: ( a.x * ( r - t ) + b.x * ( t - s ) ) / ( r - s ), y: ( a.y * ( r - t ) + b.y * ( t - s ) ) / ( r - s ) } );
	for ( let i = 0; i < n - 1; i ++ ) {

		const b = p[ i ], d = p[ i + 1 ], a = i > 0 ? p[ i - 1 ] : past( b, d ), e = i + 2 < n ? p[ i + 2 ] : past( d, b );
		const t1 = apart( a, b ), t2 = t1 + apart( b, d ), t3 = t2 + apart( d, e ), pieces = Math.max( 2, Math.ceil( Math.hypot( d.x - b.x, d.y - b.y ) / step ) );
		for ( let j = 1; j <= pieces; j ++ ) {

			const t = t1 + ( t2 - t1 ) * j / pieces, u = mix( a, b, 0, t1, t ), v = mix( b, d, t1, t2, t ), w = mix( d, e, t2, t3, t );
			out.push( mix( mix( u, v, 0, t2, t ), mix( v, w, t1, t3, t ), t1, t2, t ) );

		}

	}
	return out;

}

/** A seed from a name, so that whatever has a name is written in a hand of its own. */
export function hand( name: string ): number {

	let seed = 7;
	for ( const c of name ) seed = ( seed * 31 + c.charCodeAt( 0 ) ) % 9973;
	return seed;

}

/** Its bow and its slope come from the seed where they are left out. */
export interface LineShape {
	way?: WayName;
	/** how far it bows (up, or to the right, for a positive one) */
	bend?: number;
	/** how far its end rises (or, of an upright, leans to the left) */
	rise?: number;
	seed?: number;
}

const bowOf = ( seed: number, width: number ) => width * 0.34 * ( noise( seed * 1.3, 0.5, 73 ) - 0.3 );
const slopeOf = ( seed: number, width: number ) => width * 0.28 * noise( seed * 1.7, 0.5, 74 );

/** From x0 to x1 at y. A hand's line is not straight: it bows in its first half, and turns back a little. */
export function level( x0: number, x1: number, y: number, width: number, { way = 'sweep', seed = 1, bend = bowOf( seed, width ), rise = slopeOf( seed, width ) }: LineShape = {} ): Stroke {

	return brush( bowed( ( t, off ) => ( { x: x0 + ( x1 - x0 ) * t, y: y - off } ), bend, rise ), width, way, seed );

}

/** From y0 down to y1 at x. */
export function upright( x: number, y0: number, y1: number, width: number, { way = 'needle', seed = 1, bend = bowOf( seed, width ), rise = slopeOf( seed, width ) }: LineShape = {} ): Stroke {

	return brush( bowed( ( t, off ) => ( { x: x + off, y: y0 + ( y1 - y0 ) * t } ), bend, - rise ), width, way, seed );

}

/** Round ( x, y ), in one turn from its lower left; it leaves a gap there, as a hand does. */
export function round( x: number, y: number, radius: number, width: number, seed: number ): Stroke {

	// a little flat and tilted, and drawn in towards its end
	const n = 18, tilt = - 0.35, line: number[] = [], from = 2.1 + 0.3 * noise( seed * 1.3, 0.5, 75 ), sweep = 5.6 + 0.35 * noise( seed * 1.7, 0.5, 76 );
	for ( let i = 0; i <= n; i ++ ) {

		const a = from + sweep * i / n - tilt, r = radius * ( 1.03 - 0.06 * i / n ), u = Math.cos( a ) * r, v = Math.sin( a ) * r * 0.95;
		line.push( x + u * Math.cos( tilt ) - v * Math.sin( tilt ), y + u * Math.sin( tilt ) + v * Math.cos( tilt ) );

	}
	return brush( through( line ), width, 'ring', seed );

}

function bowed( at: ( t: number, off: number ) => Point, bend: number, rise: number ): Point[] {

	const out: Point[] = [];
	for ( let i = 0; i <= 32; i ++ ) {

		const t = i / 32;
		out.push( at( t, bend * ( Math.sin( Math.PI * t ** 0.8 ) - 0.35 * Math.sin( 2 * Math.PI * t ) ) + rise * t ) );

	}
	return out;

}

/** The place `s` along the stroke and `q` across it (0 its upper edge, 1 its lower). */
function placed( k: Stroke, s: number, q: number ): Point {

	const { points, at, lo, hi } = k, n = points.length;
	let a = 1, b = n - 1;
	while ( a < b ) {

		const m = ( a + b ) >> 1;
		if ( at[ m ] < s ) a = m + 1; else b = m;

	}
	const f = Math.min( Math.max( ( s - at[ a - 1 ] ) / ( at[ a ] - at[ a - 1 ] || 1 ), 0 ), 1 ), mix = ( v: number, w: number ) => v + ( w - v ) * f;
	const slope = ( i: number ): Point => {

		const p = points[ Math.max( i - 1, 0 ) ], r = points[ Math.min( i + 1, n - 1 ) ], l = Math.hypot( r.x - p.x, r.y - p.y ) || 1;
		return { x: ( r.x - p.x ) / l, y: ( r.y - p.y ) / l };

	};
	const t0 = slope( a - 1 ), t1 = slope( a ), off = mix( lo[ a - 1 ], lo[ a ] ) * ( 1 - q ) + mix( hi[ a - 1 ], hi[ a ] ) * q;
	return { x: mix( points[ a - 1 ].x, points[ a ].x ) - mix( t0.y, t1.y ) * off, y: mix( points[ a - 1 ].y, points[ a ].y ) + mix( t0.x, t1.x ) * off };

}

/** The stroke as closed shapes to fill together: its ink, then the paper left between its hairs, wound
 * the other way round (so the nonzero rule cuts it out). */
export function shapes( k: Stroke ): Point[][] {

	const { width: w, length, way, seed } = k, ink: Point[] = [];
	const split = Math.min( way.split * w, length * 0.35 ), step = Math.max( Math.min( Math.max( w / 5, 0.35 ), 1 ), w / 30 );
	const left = ( q: number ) => split * ( 0.65 * noise( q * 3.7, 1.5, seed + 16 ) + 0.35 * noise( q * 9, 2.5, seed + 17 ) );
	const upper = length - left( 0 ), lower = length - left( 1 ), ease = ( t: number ) => 0.4 * t + 0.6 * fade( t );
	for ( let i = 0, n = Math.max( 3, Math.ceil( upper / step ) ); i < n; i ++ ) ink.push( placed( k, upper * ease( i / n ), 0 ) );
	if ( split > 0 ) {

		// the hairs leave one after another
		const n = Math.max( 3, Math.round( w * 1.1 ) ) * 2;
		for ( let i = 0; i <= n; i ++ ) ink.push( placed( k, length - left( i / n ) - ( i % 2 ? split * 0.32 * noise( i / n * 11, 7.5, seed + 18 ) : 0 ), i / n ) );

	} else for ( const q of [ 0, 0.5, 1 ] ) ink.push( placed( k, length, q ) );
	for ( let n = Math.max( 3, Math.ceil( lower / step ) ), i = n - 1; i >= 0; i -- ) ink.push( placed( k, lower * ease( i / n ), 1 ) );
	const out = [ ink ], slits = Math.round( way.slits * ( 1 + noise( 0.5, 3.5, seed + 30 ) * 1.6 ) );
	for ( let i = 0; i < slits && length > w * 1.6; i ++ ) {

		const pick = ( j: number ) => noise( i * 3 + 0.5, j + 0.5, seed + 31 );
		const q = 0.22 + 0.56 * pick( 0 ), from = length * ( 0.34 + 0.4 * pick( 1 ) ), long = Math.min( w * ( 0.9 + 2.2 * pick( 2 ) ), length * 0.96 - from ), thick = 0.03 + 0.045 * pick( 4 );
		if ( long < w * 0.5 ) continue;
		const up: Point[] = [], down: Point[] = [];
		for ( let j = 0; j <= 8; j ++ ) {

			const f = j / 8, open = Math.sin( Math.PI * f ** 0.8 ) * thick * ( 0.7 + 0.6 * noise( f * 5, i + 0.5, seed + 33 ) );
			up.push( placed( k, from + long * f, q - open ) );
			down.push( placed( k, from + long * f, q + open ) );

		}
		out.push( [ ...down, ...up.reverse() ] );

	}
	return out;

}

const n2 = ( v: number ) => String( Math.round( v * 100 ) / 100 );

/** Its shapes as an SVG path, to fill with the nonzero rule. Every corner is rounded by the paper. */
export function outline( k: Stroke ): string {

	return shapes( k ).map( rounded ).join( '' );

}

/** Closed and smooth, through the middles of its sides. */
export function rounded( shape: readonly Point[] ): string {

	const n = shape.length, middle = ( i: number ) => {

		const p = shape[ i % n ], q = shape[ ( i + 1 ) % n ];
		return `${ n2( ( p.x + q.x ) / 2 ) } ${ n2( ( p.y + q.y ) / 2 ) }`;

	};
	let d = `M${ middle( 0 ) }`;
	for ( let i = 1; i <= n; i ++ ) d += `Q${ n2( shape[ i % n ].x ) } ${ n2( shape[ i % n ].y ) } ${ middle( i ) }`;
	return d + 'Z';

}
