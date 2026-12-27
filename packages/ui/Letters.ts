// Characters and pictures as the browser writes them, kept on one sheet for the graphics card.
//
// The browser sets every character (its shapes, its hinting, the fallback from one font to the next)
// at the size it has on the screen, so text is as sharp as text on a page. A character is kept twice:
// itself, and itself blurred, which tells a shader how near any point is to its ink (ui.wgsl makes the
// shade behind it from that). A character is kept by itself, never a whole line: numbers that change
// all the time cost nothing, and a line can be written on one character after another.
//
// No frame waits for them. How long a line is can be asked without setting it; a frame sets no more
// than a few. What waits for its turn is drawn from another size of it when there is one (all of them
// change at once when the interface is made larger), or in the next frame: nothing comes in at full
// strength, so it is not seen. The sheet is cut into bands: when it is full, the band nobody has looked at for the
// longest is written over.
import { brush, hand, outline, through } from './Brush.ts';
import { PICTURES } from './Pictures.ts';

export interface Face { /** the fonts, as CSS lists them */ family: string; weight?: number; /** every digit as wide as the widest */ even?: boolean }
interface Band { y: number; h: number; /** how much of it is taken */ x: number; /** the frame it was last looked at */ used: number; keys: string[] }
/** One on the sheet, set at `px` pixels: its place there and its size, in the screen's pixels; its corner from the pen's place on the line. */
export interface Glyph { px: number; u: number; v: number; w: number; h: number; x: number; y: number; advance: number; band: Band }

export const SHEET = 2048;
/** how many a frame sets at most; in what steps of height the bands are cut; and the size characters are measured at, pixels */
const FEW = 10, STEP = 32, BIG = 100;
interface Measure { width: number; advance: number; left: number; right: number; up: number; down: number; /** its font is here */ here: boolean }
const font = ( face: Face, px: number ) => `${ face.weight ?? 400 } ${ px }px ${ face.family }`;
type Context = OffscreenCanvasRenderingContext2D;

export class Letters {

	/** what was set since the last frame, to be sent to the card */
	readonly fresh: { x: number; y: number; w: number; h: number; data: Uint8Array }[] = [];
	private readonly kept = new Map<string, Glyph>();
	/** under what key each character and picture was set last, at whatever size */
	private readonly latest = new Map<string, string>();
	private readonly measures = new Map<string, Measure>();
	/** how wide the widest digit of a face is */
	private readonly digits = new Map<string, number>();
	private readonly context: Context;
	private bands: Band[] = [];
	private frame = 0;
	private left = FEW;
	private readonly coming = new Set<Promise<void>>();
	/** characters whose slice of the font has come, or never will */
	private readonly come = new Set<string>();

	private readonly fonts: FontFaceSet;

	/** `fonts`: the page's, `document.fonts`. */
	constructor( fonts: FontFaceSet ) {

		this.fonts = fonts;
		this.context = new OffscreenCanvas( 512, 512 ).getContext( '2d', { willReadFrequently: true } )!;

	}

	/** Call between frames; `few` is how many the next may set. */
	turn( few = FEW ): void {

		this.frame ++;
		this.left = few;

	}

	/** When every character asked for so far has its font. */
	async here(): Promise<void> {

		await Promise.all( this.coming );

	}

	/** The character's measures at BIG pixels: at any other size they are as much smaller as it is. */
	private measured( face: Face, char: string ): Measure {

		const own = ( face.weight ?? 400 ) + face.family, key = own + char, known = this.measures.get( key );
		if ( known ) return known;
		const c = this.context, f = font( face, BIG );
		c.font = f;
		const m = c.measureText( char ), digit = face.even && char >= '0' && char <= '9', here = this.come.has( key ) || this.fonts.check( f, char );
		if ( digit && ! this.digits.has( own ) ) this.digits.set( own, Math.max( ...[ ...'0123456789' ].map( ( d ) => c.measureText( d ).width ) ) );
		const measure: Measure = { width: m.width, advance: digit ? this.digits.get( own )! : m.width, left: m.actualBoundingBoxLeft, right: m.actualBoundingBoxRight, up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent, here };
		this.measures.set( key, measure );
		// (a web font comes in slices: the character waits for its own, and is measured anew by it)
		if ( ! here ) {

			const done = () => { this.come.add( key ); this.measures.delete( key ); this.digits.delete( own ); this.coming.delete( load ); }, load: Promise<void> = this.fonts.load( f, char ).then( done, done );
			this.coming.add( load );

		}
		return measure;

	}

	/** How far the character moves the pen at `px` pixels. */
	advance( face: Face, px: number, char: string ): number {

		return this.measured( face, char ).advance * px / BIG;

	}

	private known( key: string | undefined ): Glyph | null {

		const g = key === undefined ? undefined : this.kept.get( key );
		if ( g ) g.band.used = this.frame;
		return g ?? null;

	}

	/** The character at `px` pixels, or at another size while this one waits its turn; null while it cannot be drawn yet. */
	glyph( face: Face, px: number, char: string ): Glyph | null {

		const key = font( face, px ) + char, known = this.known( key );
		if ( known ) return known;
		const m = this.measured( face, char ), q = px / BIG, own = font( face, 0 ) + char;
		if ( ! m.here || m.left + m.right <= 0 ) return null;
		if ( this.left <= 0 ) return this.known( this.latest.get( own ) );
		const c = this.context, pad = Math.ceil( px * 0.42 ) + 2, left = Math.ceil( m.left * q ), up = Math.ceil( m.up * q );
		return this.set( own, key, px, Math.ceil( left + m.right * q ) + 2 * pad, Math.ceil( up + m.down * q ) + 2 * pad, px * 0.16, () => { c.font = font( face, px ); c.fillText( char, left + pad, up + pad ); }, { x: ( m.advance - m.width ) * q / 2 - left - pad, y: - up - pad, advance: m.advance * q } );

	}

	/** The picture at `px` pixels a side, written by the brush: every style has the same hand. Null while it cannot be drawn yet. */
	picture( name: string, px: number ): Glyph | null {

		const own = `picture ${ name }`, key = `${ own } ${ px }`, known = this.known( key );
		if ( known || this.left <= 0 ) return known ?? this.known( this.latest.get( own ) );
		const art = PICTURES[ name ] ?? PICTURES.none, [ bw, bh ] = art.box ?? [ 32, 32 ], k = px / bh, pad = Math.ceil( px * 0.2 ) + 2, c = this.context;
		return this.set( own, key, px, Math.ceil( bw * k ) + 2 * pad, Math.ceil( bh * k ) + 2 * pad, px * 0.07, () => {

			art.marks.forEach( ( [ way, width, ...line ], i ) => {

				const paper = way === 'paper', d = outline( brush( through( line ), width, paper ? 'wire' : way, hand( name ) + i * 17 ) );
				c.save();
				c.translate( pad, pad );
				c.scale( k, k );
				if ( paper ) c.globalCompositeOperation = 'destination-out';
				c.fill( new Path2D( d ) );
				c.restore();

			} );

		}, { x: - pad, y: - pad, advance: bw * k } );

	}

	/** Room for so much on the sheet; null when all of it is being looked at. */
	private room( w: number, h: number ): Band | null {

		const high = Math.ceil( ( h + 1 ) / STEP ) * STEP, { bands } = this, open = bands.find( ( b ) => b.h === high && b.x + w <= SHEET );
		if ( open ) return open;
		const end = bands.at( - 1 ), y = end ? end.y + end.h : 0, band: Band = { y, h: high, x: 0, used: 0, keys: [] };
		if ( w > SHEET ) return null;
		if ( y + high <= SHEET ) { bands.push( band ); return band; }
		// the bands beside one another that are high enough together and were looked at longest ago
		let best: [ number, number ] | null = null, least = this.frame - 1;
		for ( let i = 0; i < bands.length; i ++ ) for ( let j = i, all = 0, used = 0; j < bands.length; j ++ ) {

			all += bands[ j ].h;
			used = Math.max( used, bands[ j ].used );
			if ( used >= least ) break;
			if ( all >= high ) { best = [ i, j ]; least = used; break; }

		}
		if ( ! best ) return null;
		const [ i, j ] = best, gone = bands.slice( i, j + 1 ), all = gone.reduce( ( t, b ) => t + b.h, 0 );
		for ( const b of gone ) for ( const k of b.keys ) this.kept.delete( k );
		band.y = gone[ 0 ].y;
		bands.splice( i, gone.length, band, ...all > high ? [ { y: band.y + high, h: all - high, x: 0, used: 0, keys: [] } ] : [] );
		this.fresh.push( { x: 0, y: band.y, w: SHEET, h: all, data: new Uint8Array( SHEET * all * 2 ) } );
		return band;

	}

	private set( own: string, key: string, px: number, w: number, h: number, blur: number, draw: () => void, at: { x: number; y: number; advance: number } ): Glyph | null {

		const c = this.context, band = this.room( w, h );
		if ( ! band ) return null;
		if ( c.canvas.width < w || c.canvas.height < h ) Object.assign( c.canvas, { width: Math.max( w, c.canvas.width ), height: Math.max( h, c.canvas.height ) } );
		c.setTransform( 1, 0, 0, 1, 0, 0 );
		c.globalCompositeOperation = 'source-over';
		c.clearRect( 0, 0, w, h );
		c.fillStyle = '#fff';
		draw();
		const ink = c.getImageData( 0, 0, w, h ).data, data = new Uint8Array( w * h * 2 );
		for ( let i = 0; i < w * h; i ++ ) data[ i * 2 ] = ink[ i * 4 + 3 ];
		blurred( data, w, h, Math.max( 1, Math.round( blur ) ) );
		this.fresh.push( { x: band.x, y: band.y, w, h, data } );
		const glyph: Glyph = { px, u: band.x, v: band.y, w, h, ...at, band };
		band.x += w + 1;
		band.used = this.frame;
		band.keys.push( key );
		this.kept.set( key, glyph );
		this.latest.set( own, key );
		this.left --;
		return glyph;

	}

}

let scratch = [ new Float32Array( 128 * 128 ), new Float32Array( 128 * 128 ) ];
/** The first channel blurred into the second: a box three times over is a bell. */
function blurred( data: Uint8Array, w: number, h: number, r: number ): void {

	if ( scratch[ 0 ].length < w * h ) scratch = [ new Float32Array( w * h ), new Float32Array( w * h ) ];
	let [ from, to ] = scratch;
	for ( let i = 0; i < w * h; i ++ ) from[ i ] = data[ i * 2 ];
	const run = ( n: number, lines: number, step: number, apart: number ) => {

		for ( let l = 0; l < lines; l ++ ) {

			let sum = 0;
			const o = l * apart;
			for ( let i = - r; i < n; i ++ ) {

				if ( i + r < n ) sum += from[ o + ( i + r ) * step ];
				if ( i - r - 1 >= 0 ) sum -= from[ o + ( i - r - 1 ) * step ];
				if ( i >= 0 ) to[ o + i * step ] = sum / ( 2 * r + 1 );

			}

		}
		[ from, to ] = [ to, from ];

	};
	for ( let i = 0; i < 3; i ++ ) {

		run( w, h, 1, w );
		run( h, w, w, 1 );

	}
	for ( let i = 0; i < w * h; i ++ ) data[ i * 2 + 1 ] = Math.min( 255, from[ i ] * 1.6 );

}
