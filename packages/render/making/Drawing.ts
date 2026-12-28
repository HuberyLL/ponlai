// An ornament as it is drawn on a flat face before anything is cut: lines that swell and thin, and
// closed shapes, each laid over the last.
//
// One drawing serves every craft. Pressed into clay it is a tile's end, cut round in stone a panel of a
// balustrade, sawn through a board a bracket's leaves, and in its colours the paint on a beam. `draw`
// works out on a lattice how high each place of the face stands, how far it lies outside all that is
// drawn, and what colour it has; whoever grows the part reads that lattice (Form.ts).
//
// The plane is that of the face: x along it and y up, metres.
import { smoothstep } from '../util/noise.ts';
import type { Rgb } from '../ground/Skin.ts';

export type Point = readonly [ number, number ];

/** How the height runs from a stroke's rim to its middle: a cushion, a flat top with a worn rim, a crest, a dish with a raised rim. */
export type Swell = 'round' | 'flat' | 'crest' | 'dish';

export interface Stroke {
	/** The points it runs through, as a smooth curve. A point given twice is a corner. */
	line: readonly Point[];
	/** straight from point to point */
	straight?: boolean;
	/** its line closed and what lies within it filled: a petal, a disc */
	filled?: boolean;
	/** what is left open in a filled shape, each a closed line: the eye of a letter */
	holes?: readonly ( readonly Point[] )[];
	/** half its width: one for all of it, or one at each of its points. A filled shape is so much larger than its line */
	wide?: number | readonly number[];
	/** how far its middle stands out, or with `cut` how deep it goes in */
	high: number;
	cut?: boolean;
	swell?: Swell;
	/** how far from its rim it has its full height; half its width without it */
	over?: number;
	/** the share of its height it has at its very rim: one leaf lying over another ends in a step */
	lift?: number;
	/** it stands on whatever lies there, and not on the ground */
	on?: boolean;
	/** how deep the ground is cut away along its rim, and how far out */
	round?: { deep: number; wide: number };
	/** its colours by number, from the rim inward: each as wide as said, the last fills the rest */
	paint?: readonly ( readonly [ colour: number, wide: number ] )[];
}

/** One colour of a painting. Gold is leaf laid over a raised line. */
export interface Paint { colour: Rgb; gold?: boolean }

export interface Drawn {
	low: Point;
	step: number;
	nx: number;
	ny: number;
	/** how high each place stands, metres */
	high: Float32Array;
	/** how far it lies outside all that is drawn, metres, below 0 within, and no further than FAR */
	outside: Float32Array;
	/** four numbers a place: its colour, and how much of it is gold; and, where the ground was left as it is, how much of the place is painted: its colour is then as much darker */
	paint?: Float32Array;
	covers?: Float32Array;
}

const FAR = 0.05;

/** The curve through a stroke's points as short straight pieces, with its half width at each: `[ x, y, half width ]`. */
export function lineOf( { line, straight, filled, wide = 0 }: Stroke, step: number ): Array<[ number, number, number ]> {

	const w = ( i: number ) => typeof wide === 'number' ? wide : wide[ Math.min( wide.length - 1, i ) ], out: Array<[ number, number, number ]> = [], n = line.length;
	const same = ( a: Point, b: Point ) => a[ 0 ] === b[ 0 ] && a[ 1 ] === b[ 1 ];
	if ( straight ) for ( let i = 0; i < n; i ++ ) out.push( [ line[ i ][ 0 ], line[ i ][ 1 ], w( i ) ] );
	else {

		const last = filled ? n : n - 1, closed = filled === true, at = ( i: number ) => closed ? line[ ( i % n + n ) % n ] : line[ Math.max( 0, Math.min( n - 1, i ) ) ];
		for ( let i = 0; i < last; i ++ ) {

			const b = at( i ), c = at( i + 1 );
			if ( same( b, c ) ) continue;
			// (beyond a corner the curve knows nothing of what comes before it)
			let a = at( i - 1 ), d = at( i + 2 );
			if ( same( a, b ) ) a = [ 2 * b[ 0 ] - c[ 0 ], 2 * b[ 1 ] - c[ 1 ] ];
			if ( same( c, d ) ) d = [ 2 * c[ 0 ] - b[ 0 ], 2 * c[ 1 ] - b[ 1 ] ];
			const steps = Math.max( 2, Math.ceil( Math.hypot( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] ) / ( 1.6 * step ) ) ), w0 = w( i ), w1 = w( closed ? ( i + 1 ) % n : i + 1 );
			for ( let k = 0; k < steps; k ++ ) {

				const t = k / steps, t2 = t * t, t3 = t2 * t, p = ( e: 0 | 1 ) => 0.5 * ( 2 * b[ e ] + ( c[ e ] - a[ e ] ) * t + ( 2 * a[ e ] - 5 * b[ e ] + 4 * c[ e ] - d[ e ] ) * t2 + ( 3 * b[ e ] - a[ e ] - 3 * c[ e ] + d[ e ] ) * t3 );
				out.push( [ p( 0 ), p( 1 ), w0 + ( w1 - w0 ) * smoothstep( 0, 1, t ) ] );

			}

		}
		if ( ! closed ) out.push( [ line[ n - 1 ][ 0 ], line[ n - 1 ][ 1 ], w( n - 1 ) ] );

	}
	if ( filled && ! same( out[ 0 ] as unknown as Point, out[ out.length - 1 ] as unknown as Point ) ) out.push( [ ...out[ 0 ] ] );
	return out;

}

/** The share of its height a stroke has at `t` of the way from its rim to its middle. */
function swollen( swell: Swell, t: number ): number {

	const u = 1 - t;
	if ( swell === 'round' ) return Math.sqrt( Math.max( 0, 1 - u * u ) );
	if ( swell === 'crest' ) return t;
	if ( swell === 'dish' ) return smoothstep( 0, 0.22, t ) * ( 1 - 0.75 * smoothstep( 0.2, 1, t ) );
	return 1 - u ** 5;

}

export function draw( strokes: readonly Stroke[], low: Point, high: Point, step: number, paints: readonly Paint[] = [], ground?: number ): Drawn {

	const nx = Math.ceil( ( high[ 0 ] - low[ 0 ] ) / step ) + 1, ny = Math.ceil( ( high[ 1 ] - low[ 1 ] ) / step ) + 1, all = nx * ny, up = new Float32Array( all ), outside = new Float32Array( all ).fill( FAR ), paint = paints.length ? new Float32Array( all * 4 ) : undefined, covers = paint && ground === undefined ? new Float32Array( all ) : undefined;
	if ( paint && ground !== undefined ) for ( let p = 0; p < all; p ++ ) paint.set( [ ...paints[ ground ].colour, paints[ ground ].gold ? 1 : 0 ], 4 * p );
	// (how far each place lies outside the stroke in hand, the half width of its line there, and which stroke that was)
	const off = new Float32Array( all ), half = new Float32Array( all ), seen = new Int32Array( all ).fill( - 1 );
	strokes.forEach( ( stroke, s ) => {

		const { filled, swell = 'round', cut, lift = 0, on, round, paint: bands } = stroke, lines = [ stroke.line, ...filled ? stroke.holes ?? [] : [] ].map( ( line ) => lineOf( { ...stroke, line }, step ) ), broad = lines[ 0 ].reduce( ( w, q ) => Math.max( w, q[ 2 ] ), 0 ), deep = filled ? Math.max( stroke.over ?? 0, bands ? bands.slice( 0, - 1 ).reduce( ( w, b ) => w + b[ 1 ], 0 ) : 0, 2 * step - Math.min( 0, typeof stroke.wide === 'number' ? stroke.wide : 0 ) ) : 0, margin = Math.max( round?.wide ?? 0, 2 * step );
		let x0 = nx, x1 = - 1, y0 = ny, y1 = - 1;
		const reach = ( filled ? deep : broad ) + margin;
		for ( const line of lines ) for ( let i = 0; i + 1 < line.length; i ++ ) {

			const [ ax, ay, aw ] = line[ i ], [ bx, by, bw ] = line[ i + 1 ], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-12;
			const i0 = Math.max( 0, Math.floor( ( Math.min( ax, bx ) - reach - low[ 0 ] ) / step ) ), i1 = Math.min( nx - 1, Math.ceil( ( Math.max( ax, bx ) + reach - low[ 0 ] ) / step ) ), j0 = Math.max( 0, Math.floor( ( Math.min( ay, by ) - reach - low[ 1 ] ) / step ) ), j1 = Math.min( ny - 1, Math.ceil( ( Math.max( ay, by ) + reach - low[ 1 ] ) / step ) );
			x0 = Math.min( x0, i0 );
			x1 = Math.max( x1, i1 );
			y0 = Math.min( y0, j0 );
			y1 = Math.max( y1, j1 );
			for ( let j = j0; j <= j1; j ++ ) for ( let k = i0; k <= i1; k ++ ) {

				const px = low[ 0 ] + k * step - ax, py = low[ 1 ] + j * step - ay, t = Math.max( 0, Math.min( 1, ( px * dx + py * dy ) / l2 ) ), w = aw + ( bw - aw ) * t, d = Math.hypot( px - t * dx, py - t * dy ) - ( filled ? 0 : w ), p = k + j * nx;
				if ( seen[ p ] !== s || d < off[ p ] ) {

					seen[ p ] = s;
					off[ p ] = d;
					half[ p ] = w;

				}

			}

		}
		if ( filled ) {

			// (what lies within: a row of the lattice goes in and out where it crosses the line)
			for ( let j = Math.max( 0, y0 ); j <= y1; j ++ ) {

				const y = low[ 1 ] + j * step, at: number[] = [];
				for ( const line of lines ) for ( let i = 0; i + 1 < line.length; i ++ ) {

					const [ ax, ay ] = line[ i ], [ bx, by ] = line[ i + 1 ];
					if ( ay > y !== by > y ) at.push( ax + ( y - ay ) / ( by - ay ) * ( bx - ax ) );

				}
				at.sort( ( a, b ) => a - b );
				for ( let e = 0; e + 1 < at.length; e += 2 ) for ( let k = Math.max( 0, Math.ceil( ( at[ e ] - low[ 0 ] ) / step ) ); k <= Math.min( nx - 1, Math.floor( ( at[ e + 1 ] - low[ 0 ] ) / step ) ); k ++ ) {

					const p = k + j * nx;
					off[ p ] = seen[ p ] === s ? - Math.abs( off[ p ] ) : - Math.max( deep, 2 * step );
					seen[ p ] = s;

				}

			}

		}
		for ( let j = Math.max( 0, y0 ); j <= y1; j ++ ) for ( let k = Math.max( 0, x0 ); k <= x1; k ++ ) {

			const p = k + j * nx;
			if ( seen[ p ] !== s ) continue;
			const within = ( filled && typeof stroke.wide === 'number' ? stroke.wide : 0 ) - off[ p ], cover = Math.max( 0, Math.min( 1, 0.5 + within / step ) );
			if ( ! cut ) outside[ p ] = Math.min( outside[ p ], - within );
			if ( cover > 0 ) {

				const full = stroke.over ?? ( filled ? Math.max( deep, 1e-6 ) : Math.max( half[ p ], 1e-6 ) ), rise = stroke.high * ( lift + ( 1 - lift ) * swollen( swell, Math.max( 0, Math.min( 1, within / full ) ) ) );
				const to = cut ? up[ p ] - rise : on ? up[ p ] + rise : rise;
				up[ p ] += ( to - up[ p ] ) * cover;
				if ( paint && bands ) {

					let from = 0, first = true;
					for ( const [ colour, wide ] of bands ) {

						const c = first ? cover : Math.max( 0, Math.min( 1, 0.5 + ( within - from ) / step ) ), { colour: rgb, gold } = paints[ colour ];
						for ( let e = 0; e < 3; e ++ ) paint[ 4 * p + e ] += ( rgb[ e ] - paint[ 4 * p + e ] ) * c;
						paint[ 4 * p + 3 ] += ( ( gold ? 1 : 0 ) - paint[ 4 * p + 3 ] ) * c;
						if ( covers ) covers[ p ] += ( 1 - covers[ p ] ) * c;
						from += wide;
						first = false;

					}

				}

			} else if ( round && within > - round.wide ) up[ p ] -= round.deep * ( 1 + within / round.wide ) ** 2;

		}

	} );
	return { low, step, nx, ny, high: up, outside, paint, covers };

}

/** One of a drawing's lattices read between its places; beyond its border, what lies on the border. */
export function readFrom( { low, step, nx, ny }: Drawn, of: Float32Array, x: number, y: number, every = 1, which = 0 ): number {

	const u = Math.max( 0, Math.min( nx - 1.001, ( x - low[ 0 ] ) / step ) ), v = Math.max( 0, Math.min( ny - 1.001, ( y - low[ 1 ] ) / step ) ), i = Math.floor( u ), j = Math.floor( v ), a = u - i, b = v - j, p = ( i + j * nx ) * every + which, q = p + nx * every;
	return ( of[ p ] * ( 1 - a ) + of[ p + every ] * a ) * ( 1 - b ) + ( of[ q ] * ( 1 - a ) + of[ q + every ] * a ) * b;

}

/** How far a place lies outside a closed line, below 0 within: worked out once on a lattice, for the outline of a part. */
export function outlineOf( line: readonly Point[], step: number, straight = false ): Drawn {

	const xs = line.map( ( p ) => p[ 0 ] ), ys = line.map( ( p ) => p[ 1 ] ), room = FAR / 2;
	const low: Point = [ Math.min( ...xs ) - room, Math.min( ...ys ) - room ], high: Point = [ Math.max( ...xs ) + room, Math.max( ...ys ) + room ];
	return draw( [ { line, straight, filled: true, high: 0, over: FAR, round: { deep: 0, wide: FAR } } ], low, high, step );

}

/** Strokes moved, turned (radians) and sized; with `flip` mirrored first, left to right. Their heights grow with their size. */
export function laid( strokes: readonly Stroke[], { at = [ 0, 0 ], turn = 0, size = 1, flip = false }: { at?: Point; turn?: number; size?: number; flip?: boolean } ): Stroke[] {

	const c = Math.cos( turn ) * size, s = Math.sin( turn ) * size;
	const to = ( [ x, y ]: Point ): Point => { const X = flip ? - x : x; return [ at[ 0 ] + X * c - y * s, at[ 1 ] + X * s + y * c ]; };
	return strokes.map( ( k ) => ( {
		...k, line: k.line.map( to ), ...k.holes && { holes: k.holes.map( ( h ) => h.map( to ) ) },
		...k.wide !== undefined && { wide: typeof k.wide === 'number' ? k.wide * size : k.wide.map( ( w ) => w * size ) }, high: k.high * size,
		...k.over !== undefined && { over: k.over * size }, ...k.round && { round: { deep: k.round.deep * size, wide: k.round.wide * size } }, ...k.paint && { paint: k.paint.map( ( [ colour, wide ] ) => [ colour, wide * size ] as const ) },
	} ) );

}

/** Strokes and their mirror image on the other side of the line x = 0. */
export const doubled = ( strokes: readonly Stroke[] ): Stroke[] => [ ...strokes, ...laid( strokes, { flip: true } ) ];

/** Strokes `count` times round the middle. */
export const ringed = ( strokes: readonly Stroke[], count: number, start = 0 ): Stroke[] => Array.from( { length: count }, ( _, k ) => laid( strokes, { turn: start + k / count * 2 * Math.PI } ) ).flat();

/** A drawing made along x bent round a middle at ( 0, 0 ): its own middle comes to lie so far up from there. What is straight and long is parted, so that it bends too. */
export const bentRound = ( strokes: readonly Stroke[], radius: number ): Stroke[] => strokes.map( ( s ) => {

	const to = ( [ x, y ]: Point ): Point => { const q = radius + y, a = x / radius; return [ q * Math.sin( a ), q * Math.cos( a ) ]; }, line: Point[] = [], wide: number[] = [], w = ( i: number ) => typeof s.wide === 'number' || ! s.wide ? 0 : s.wide[ Math.min( i, s.wide.length - 1 ) ];
	s.line.forEach( ( p, i ) => {

		const q = s.line[ i - 1 ], parts = s.straight && q ? Math.max( 1, Math.ceil( Math.abs( p[ 0 ] - q[ 0 ] ) / radius / 0.05 ) ) : 1;
		for ( let k = 1; k <= parts; k ++ ) { const t = k / parts; line.push( to( q ? [ q[ 0 ] + ( p[ 0 ] - q[ 0 ] ) * t, q[ 1 ] + ( p[ 1 ] - q[ 1 ] ) * t ] : p ) ); wide.push( q ? w( i - 1 ) + ( w( i ) - w( i - 1 ) ) * t : w( i ) ); }

	} );
	return { ...s, line, ...typeof s.wide === 'object' && { wide } };

} );
