// What a style draws with: characters, pictures and a brush's strokes, in units.
//
// A unit is a 900th of the picture's height. The pen writes marks (what the shader needs of each) and
// their corners into two arrays, in the order they are drawn; Sheet.ts sends them to the card. It
// draws anew each frame, so a style holds no objects: it says what is there now.
import { brush, type Stroke, type WayName } from './Brush.ts';
import { SHEET, type Face, type Letters } from './Letters.ts';
import type { Land } from './Say.ts';
import { survey } from './Survey.ts';

/** Red, green, blue and how solid, 0..1, as the screen has them. */
export type Colour = readonly [ number, number, number, number ];
export const hex = ( code: string, a = 1 ): Colour => [ parseInt( code.slice( 1, 3 ), 16 ) / 255, parseInt( code.slice( 3, 5 ), 16 ) / 255, parseInt( code.slice( 5, 7 ), 16 ) / 255, a ];
export const faint = ( c: Colour, a: number ): Colour => [ c[ 0 ], c[ 1 ], c[ 2 ], c[ 3 ] * a ];
export const mix = ( a: Colour, b: Colour, t: number ): Colour => [ 0, 1, 2, 3 ].map( ( i ) => a[ i ] + ( b[ i ] - a[ i ] ) * t ) as unknown as Colour;
const CLEAR: Colour = [ 0, 0, 0, 0 ];

export interface Box { x: number; y: number; w: number; h: number }
/** The edges of a window something is seen through, units, and how softly they end. */
export interface Pane { x0: number; y0: number; x1: number; y1: number; soft: number; of: Box | null }
/** No window: the whole picture. */
export const WHOLE: Pane = { x0: - 1e5, y0: - 1e5, x1: 1e5, y1: 1e5, soft: 1, of: null };
/** Something the pointer can be on; `through` the window it is seen through, when it is. */
export interface Hit extends Box { key: string; through: Box | null }

export interface Written { face: Face; size: number; ink: Colour; align?: 'left' | 'middle' | 'right'; /** more room between characters, units */ track?: number; /** from the top down, as a scroll is written */ upright?: boolean; /** how much of it is written yet, 0..1 */ upto?: number; /** for a moment so much larger than it is set */ grown?: number; dry?: number; halo?: number }

/** numbers in a corner and in a mark, as Sheet.ts and ui.wgsl read them */
export const VERTEX = 6, MARK = 24;

export class Pen {

	corners = new Float32Array( VERTEX * 6 * 4096 );
	private words = new Uint32Array( this.corners.buffer );
	marks = new Float32Array( MARK * 4096 );
	corner = 0;
	mark = 0;
	/** the marks of the broad shades, drawn into a map of their own */
	readonly shades = { corners: new Float32Array( VERTEX * 6 * 64 ), count: 0 };
	readonly hits: Hit[] = [];
	/** pixels in a unit */
	k = 1;
	width = 1600;
	height = 900;
	solid = 1;
	/** seconds, for what moves by itself */
	clock = 0;
	/** the world's rest under a page: the colour it goes to, and how far, 0..1; and how far it stays in sight at the right */
	still: Colour = CLEAR;
	beside = 0;
	/** ink that comes in from the picture's edges: how deep, how strongly it beats now; and a blow: how fresh, and from where */
	edges: readonly [ number, number, number, number ] = [ 0, 0, 0, 0 ];
	/** the land a map of is drawn, for the card to have its survey: one in a picture */
	land: Land | null = null;
	private dx = 0;
	private dy = 0;
	private large = 1;
	private pane = WHOLE;
	readonly letters: Letters;

	constructor( letters: Letters ) {

		this.letters = letters;

	}

	/** A picture so many pixels wide and high, begun anew; `size` is how large the interface is on it. */
	clear( wide: number, high: number, size = 1 ): void {

		this.k = high / 900 * size;
		this.width = wide / this.k;
		this.height = high / this.k;
		this.corner = this.mark = this.shades.count = this.hits.length = 0;
		this.solid = 1;
		this.still = CLEAR;
		this.beside = 0;
		this.edges = [ 0, 0, 0, 0 ];
		this.land = null;

	}

	/** Draws with so much of its strength, moved so far, so large, and through a window. */
	with( o: { solid?: number; x?: number; y?: number; large?: number; pane?: Pane }, draw: () => void ): void {

		const { solid, dx, dy, large, pane } = this;
		this.solid *= o.solid ?? 1;
		this.dx += ( o.x ?? 0 ) * large;
		this.dy += ( o.y ?? 0 ) * large;
		this.large *= o.large ?? 1;
		this.pane = o.pane ?? pane;
		if ( this.solid > 0.003 ) draw();
		Object.assign( this, { solid, dx, dy, large, pane } );

	}

	/** Whether nothing of this can be seen: it lies outside the picture or its window. */
	private lost( x0: number, y0: number, x1: number, y1: number ): boolean {

		const { dx, dy, large: q, pane } = this;
		return x1 * q + dx < Math.max( 0, pane.x0 ) || x0 * q + dx > Math.min( this.width, pane.x1 ) || y1 * q + dy < Math.max( 0, pane.y0 ) || y0 * q + dy > Math.min( this.height, pane.y1 );

	}

	private put( into: Float32Array, i: number, x: number, y: number, u: number, v: number, r: number, mark: number ): void {

		const o = i * VERTEX;
		into[ o ] = x * this.large + this.dx; into[ o + 1 ] = y * this.large + this.dy; into[ o + 2 ] = u; into[ o + 3 ] = v; into[ o + 4 ] = r;
		( into === this.corners ? this.words : new Uint32Array( into.buffer ) )[ o + 5 ] = mark;

	}

	private begin( kind: number, ink: Colour, a: readonly number[], b: readonly number[], seed: number, halo: number ): number {

		if ( ( this.mark + 1 ) * MARK > this.marks.length ) {

			const more = new Float32Array( this.marks.length * 2 );
			more.set( this.marks );
			this.marks = more;

		}
		const o = this.mark * MARK, { marks, pane } = this;
		for ( let i = 0; i < 4; i ++ ) { marks[ o + i ] = ink[ i ]; marks[ o + 4 + i ] = a[ i ]; marks[ o + 8 + i ] = b[ i ]; }
		marks[ o + 3 ] *= this.solid;
		marks[ o + 12 ] = kind; marks[ o + 13 ] = this.large; marks[ o + 14 ] = seed; marks[ o + 15 ] = halo;
		marks[ o + 16 ] = pane.x0; marks[ o + 17 ] = pane.y0; marks[ o + 18 ] = pane.x1; marks[ o + 19 ] = pane.y1; marks[ o + 20 ] = pane.soft;
		return this.mark ++;

	}

	private room( corners: number ): void {

		if ( ( this.corner + corners ) * VERTEX <= this.corners.length ) return;
		const more = new Float32Array( this.corners.length * 2 );
		more.set( this.corners );
		this.corners = more;
		this.words = new Uint32Array( more.buffer );

	}

	private quad( x0: number, y0: number, x1: number, y1: number, u0: number, v0: number, u1: number, v1: number, mark: number ): void {

		this.room( 6 );
		const put = ( x: number, y: number, u: number, v: number ) => this.put( this.corners, this.corner ++, x, y, u, v, 0, mark );
		put( x0, y0, u0, v0 ); put( x1, y0, u1, v0 ); put( x0, y1, u0, v1 );
		put( x0, y1, u0, v1 ); put( x1, y0, u1, v0 ); put( x1, y1, u1, v1 );

	}

	/** How long the text is, units. */
	long( text: string, { face, size, track = 0 }: Pick<Written, 'face' | 'size' | 'track'> ): number {

		let w = 0;
		const px = Math.max( 6, Math.round( size * this.k ) );
		for ( const c of text ) w += this.letters.advance( face, px, c ) * size / px + track;
		return Math.max( 0, w - track );

	}

	/** Text from (x, y) on its line; an upright one from its top, about x. Gives its length. */
	write( text: string, x: number, y: number, o: Written ): number {

		const { face, size, ink, track = 0, align = 'left', upright = false, upto = 1, grown = 1, dry = 0, halo = 1 } = o;
		const px = Math.max( 6, Math.round( size * this.k ) ), q = size * grown / px, chars = [ ...text ];
		const long = ( upright ? chars.length * ( size + track ) - track : this.long( text, o ) ) * grown;
		let at = align === 'left' ? 0 : align === 'middle' ? - long / 2 : - long;
		if ( ! upright && this.lost( x + at - 9, y - size * 1.2, x + at + long + 9, y + size * 0.5 ) ) return long;
		// (on whole pixels a character is as sharp as it was set)
		const snap = ( v: number ) => Math.round( v * this.k ) / this.k;
		// (a line comes from its beginning on: what stands behind a character that waits for its turn waits too)
		let waits = false;
		chars.forEach( ( c, i ) => {

			const wide = this.letters.advance( face, px, c ) * q, here = Math.min( 1, Math.max( 0, upto * ( chars.length + 2 ) - i ) / 2 );
			const gx = upright ? x - wide / 2 : x + at, gy = upright ? y + at + size * 0.86 : y;
			at += upright ? size + track : wide + track;
			if ( waits || here <= 0 || c.trim() === '' ) return;
			const g = this.letters.glyph( face, px, c );
			waits = ! g;
			if ( ! g?.w ) return;
			const mark = this.begin( 1, faint( ink, here ), [ dry, 0, 0, 0 ], [ 0, 0, 0, 0 ], i * 3.7 + size, halo );
			const s = size * grown / g.px, x0 = snap( gx + this.dx ) - this.dx + g.x * s, y0 = snap( gy + this.dy ) - this.dy + g.y * s;
			this.quad( x0, y0, x0 + g.w * s, y0 + g.h * s, g.u / SHEET, g.v / SHEET, ( g.u + g.w ) / SHEET, ( g.v + g.h ) / SHEET, mark );

		} );
		return long;

	}

	/** The picture in a square of `size` about (x, y); `grown` is how much larger it is for a moment. */
	picture( name: string, x: number, y: number, size: number, ink: Colour, o: { dry?: number; halo?: number; grown?: number } = {} ): void {

		const { grown = 1 } = o;
		if ( this.lost( x - size, y - size, x + size, y + size ) ) return;
		const g = this.letters.picture( name, Math.max( 8, Math.round( size * this.k ) ) );
		if ( ! g ) return;
		const q = size * grown / g.px;
		const mark = this.begin( 1, ink, [ o.dry ?? 0, 0, 0, 0 ], [ 0, 0, 0, 0 ], size, o.halo ?? 1 );
		const x0 = x - g.advance * q / 2 + g.x * q, y0 = y - size * grown / 2 + g.y * q;
		this.quad( x0, y0, x0 + g.w * q, y0 + g.h * q, g.u / SHEET, g.v / SHEET, ( g.u + g.w ) / SHEET, ( g.v + g.h ) / SHEET, mark );

	}

	/** A brush's stroke, moved to (x, y): written from `from` to `to` of its length, drier by `dry`. `seep`: another colour that has come into it, from there on. */
	stroke( s: Stroke, x: number, y: number, ink: Colour, o: { from?: number; to?: number; dry?: number; halo?: number; squash?: number; seep?: { from: number; ink: Colour } } = {} ): void {

		const { from = 0, to = 1, dry = 0, halo = 0.8, squash = 1, seep } = o;
		if ( to <= from ) return;
		const { strip, box } = laid( s );
		if ( this.lost( x + box.x, y + box.y, x + box.x + box.w, y + box.y + box.h ) ) return;
		const way = s.way, mark = this.begin( 2, ink, [ s.length, from * s.length, to >= 1 ? s.length + s.width : to * s.length, s.width ], [ way.dry[ 0 ], way.dry[ 1 ], to >= 1 ? way.split : Math.max( 0.5, way.split * 0.6 ), dry ], s.seed % 97, halo );
		// (a colour in one number: each of its three parts a byte)
		this.marks.set( seep ? [ seep.from * s.length, seep.ink.slice( 0, 3 ).reduce( ( t, v ) => t * 256 + Math.round( v * 255 ), 0 ) ] : [ 1e6, 0 ], mark * MARK + 21 );
		const n = strip.length / 8;
		this.room( ( n - 1 ) * 6 );
		const put = ( o: number, side: number ) => this.put( this.corners, this.corner ++, x + strip[ o + side ], y + strip[ o + side + 1 ] * squash, strip[ o + 6 ], strip[ o + side + 2 ], strip[ o + 7 ], mark );
		for ( let i = 8; i < strip.length; i += 8 ) {

			put( i - 8, 0 ); put( i, 0 ); put( i - 8, 3 );
			put( i - 8, 3 ); put( i, 0 ); put( i, 3 );

		}

	}

	/** The land as it lies seen from above, its corner at (x, y) and `large` units to a metre, as far from `from` as `reach` metres: how strongly its light and shade are drawn, and the lines of equal height every `step` metres. */
	terrain( land: Land, x: number, y: number, large: number, ink: Colour, o: { from: readonly [ number, number ]; reach: number; shade: number; lines: number; step: number } ): void {

		this.land = land;
		survey( land );
		const mark = this.begin( 4, ink, [ x, y, large, o.reach ], [ ...o.from, o.shade, o.lines ], o.step, 0 );
		this.marks.set( [ land.wide, land.high ], mark * MARK + 21 );
		this.quad( - this.dx, - this.dy, this.width - this.dx, this.height - this.dy, 0, 0, 0, 0, mark );

	}

	/** Words stand here: the picture under them is brought down as far as they need. The system asks for it. */
	shade( b: Box, soft: number, much = 1 ): void {

		if ( ( this.shades.count + 1 ) * 6 * VERTEX > this.shades.corners.length ) return;
		const mark = this.begin( 3, [ 0, 0, 0, much ], [ b.w / 2, b.h / 2, soft, 0 ], [ 0, 0, 0, 0 ], 0, 0 );
		const cx = b.x + b.w / 2, cy = b.y + b.h / 2, w = b.w / 2 + soft, h = b.h / 2 + soft, to = this.shades.corners;
		let i = this.shades.count ++ * 6;
		for ( const [ sx, sy ] of [ [ - 1, - 1 ], [ 1, - 1 ], [ - 1, 1 ], [ - 1, 1 ], [ 1, - 1 ], [ 1, 1 ] ] ) this.put( to, i ++, cx + sx * w, cy + sy * h, sx * w, sy * h, 0, mark );

	}

	/** The pointer can be on this. */
	hit( key: string, x: number, y: number, w: number, h: number ): void {

		this.hits.push( { key, x: x + this.dx, y: y + this.dy, w, h, through: this.pane.of } );

	}

}

interface Laid { strip: Float32Array; box: Box }
const strips = new WeakMap<Stroke, Laid>();
/** A stroke as a strip of the picture with room for its shade, once: at each place its one side and its other (x, y, how far from its middle), how far along it is, and half its width. */
function laid( s: Stroke ): Laid {

	const known = strips.get( s );
	if ( known ) return known;
	const n = s.points.length, reach = 7, step = Math.max( 1, Math.floor( n / Math.min( 90, 14 + s.length / 3 ) ) ), rows: number[] = [], box = { x: 1e9, y: 1e9, w: 0, h: 0 };
	let right = - 1e9, low = - 1e9;
	for ( let i = 0; i < n; i = i === n - 1 ? n : Math.min( i + step, n - 1 ) ) {

		const p = s.points[ Math.max( i - 1, 0 ) ], q = s.points[ Math.min( i + 1, n - 1 ) ], l = Math.hypot( q.x - p.x, q.y - p.y ) || 1, nx = - ( q.y - p.y ) / l, ny = ( q.x - p.x ) / l;
		const middle = ( s.lo[ i ] + s.hi[ i ] ) / 2, half = Math.max( ( s.hi[ i ] - s.lo[ i ] ) / 2, 0.15 ), out = half + reach, c = s.points[ i ];
		for ( const o of [ middle - out, middle + out ] ) { box.x = Math.min( box.x, c.x + nx * o ); box.y = Math.min( box.y, c.y + ny * o ); right = Math.max( right, c.x + nx * o ); low = Math.max( low, c.y + ny * o ); }
		rows.push( c.x + nx * ( middle - out ), c.y + ny * ( middle - out ), - out, c.x + nx * ( middle + out ), c.y + ny * ( middle + out ), out, s.at[ i ], half );

	}
	const made = { strip: new Float32Array( rows ), box: { ...box, w: right - box.x, h: low - box.y } };
	strips.set( s, made );
	return made;

}

const strokes = new Map<string, Stroke>();
/** The stroke of this name, made once: a hand's line is always the same line. */
export function kept( key: string, make: () => Stroke ): Stroke {

	let s = strokes.get( key );
	if ( ! s ) strokes.set( key, s = make() );
	return s;

}
/** An arc about nothing, of radius `r`, from one angle to another. */
export function bow( r: number, from: number, to: number, width: number, way: WayName, seed: number ): Stroke {

	return kept( `bow ${ r } ${ from } ${ to } ${ width } ${ way } ${ seed }`, () => {

		const line = [], n = Math.max( 8, Math.ceil( Math.abs( to - from ) * 14 ) );
		for ( let i = 0; i <= n; i ++ ) line.push( { x: Math.cos( from + ( to - from ) * i / n ) * r, y: Math.sin( from + ( to - from ) * i / n ) * r } );
		return brush( line, width, way, seed );

	} );

}
