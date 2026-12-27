// The detail page's sun and sky, and the pictures of what stands before each: the detail system is asked for those too.
//
// The sun has squares round the eye, each twice as wide as the last, so that near and far its picture's pixels are about as
// wide as the eye's. The sky is 32 ways, each with one square for all there is, and where that is much, one more round the
// eye. A caster may be as coarse as a pixel of the square it is drawn in, as what is seen may be a pixel of the eye's off,
// however far it is from the eye: it is its shade that is seen, and that lies near. The sky's pictures are coarse, a pixel
// as wide as a moss is high, so what is drawn in them is much finer than that, and moss shades itself by its real blades;
// but round the eye not much finer than it would be seen from there, since a part of the sky is wide, and what stands far
// off before it has no sharp shade. They are of what stands there at rest, in any wind, and are asked by where a place
// rests. The sun's squares hold only what the eye will ask of them (wanted.wgsl).
import scene from './scene.wgsl?raw';
import wanted from './wanted.wgsl?raw';
import { BUFFER, COUNTS, Depths, TEXTURE, type Detail, type GpuBuffer, type GpuTexture, type GpuView, type Hiding, type Kit, type Picks, type Seen, type Standing } from '../../../packages/render/detail/index.ts';

export type Vec = [ number, number, number ];
export const add = ( a: Vec, b: Vec, k = 1 ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ];
export const dot = ( a: Vec, b: Vec ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
export const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
export const unit = ( a: Vec ): Vec => add( [ 0, 0, 0 ], a, 1 / Math.hypot( ...a ) );
/** A matrix from its four rows, as WGSL wants it. */
export const fromRows = ( rows: number[][] ): number[] => [ 0, 1, 2, 3 ].flatMap( ( c ) => rows.map( ( r ) => r[ c ] ) );

const SKIES = 32, SUN_SIDE = 2048, SKY_SIDE = 1024, SUN_SQUARES = 12;
/** the parts a side of a square of the sun that are asked apart */
const TILES = 128;
/** a square of the sky round the eye, where what stands there is wider than this, metres */
const AROUND = 32;
export const SUNWARD = unit( [ - 0.62, 0.95, 0.55 ] ), SUNLIGHT: Vec = [ 9.2, 8.5, 7.2 ];

/** Two ways across a way. */
const frame = ( to: Vec ): [ across: Vec, up: Vec ] => {

	const across = unit( cross( Math.abs( to[ 1 ] ) > 0.95 ? [ 0, 0, 1 ] : [ 0, 1, 0 ], to ) );
	return [ across, cross( to, across ) ];

};
const skyOf = ( to: Vec ): Vec => {

	const h = Math.max( 0, to[ 1 ] ) ** 0.45, a: Vec = [ 0.78, 0.86, 0.95 ], b: Vec = [ 0.2, 0.38, 0.75 ];
	return a.map( ( v, k ) => v + ( b[ k ] - v ) * h ) as Vec;

};

/** What the pictures are taken of, and for which eye. */
export interface Lit { detail: Detail; picks: Picks; standing: readonly Standing[]; ball: readonly number[]; eye: Vec; toward: Vec; /** names the way it looks */ view: string; focal: number; /** the error that may be seen, pixels; 0 for the finest */ limit: number; /** what the eye sees: the page's numbers (scene.wgsl) and how deep each pixel lies */ scene: GpuBuffer; depth: GpuTexture; /** everything is drawn, whoever asks for it */ through: boolean }

interface Square { way: number; at: number; /** its middle, across and up */ a: number; b: number; half: number }

export class Lights {

	readonly sunMaps: GpuTexture;
	readonly skyMaps: GpuTexture;
	/** the ways of the light and the light itself (shade.wgsl `Way`), and the squares of each way's pictures */
	readonly ways: GpuBuffer;
	readonly squares: GpuBuffer;
	private readonly kit: Kit;
	private readonly to: { to: Vec; across: Vec; up: Vec }[];
	private readonly numbers = new Float32Array( ( SKIES * 2 + SUN_SQUARES ) * 4 );
	private readonly tally: GpuBuffer;
	private readonly wanted: GpuBuffer;
	private readonly looks = new Map<string, GpuBuffer>();
	/** of the sun's squares, and what each showed last */
	private readonly depths: Depths;
	private readonly showed: ( Hiding | null )[] = Array( SUN_SQUARES ).fill( null );
	private drawnSun = '';
	/** from where it was asked last, and which way that looked */
	private last: { eye: Vec; toward: Vec } | null = null;
	private readonly drawnSky = [ '', '' ];

	constructor( kit: Kit ) {

		this.kit = kit;
		this.sunMaps = kit.texture( 'sun maps', 'depth32float', [ SUN_SIDE, SUN_SIDE, SUN_SQUARES ], TEXTURE.TARGET | TEXTURE.SAMPLED );
		this.skyMaps = kit.texture( 'sky maps', 'depth32float', [ SKY_SIDE, SKY_SIDE, SKIES * 2 ], TEXTURE.TARGET | TEXTURE.SAMPLED );
		this.tally = kit.buffer( 'light tally', ( SKIES * 2 + SUN_SQUARES ) * 8 );
		this.wanted = kit.buffer( 'wanted', TILES * TILES * SUN_SQUARES * 4 );
		this.depths = new Depths( kit, SUN_SIDE, SUN_SIDE, SUN_SQUARES, { wanted: this.wanted, tiles: TILES, pixels: SUN_SIDE / TILES } );
		// the sky's ways lie evenly all round, those from below bring what the ground turns back
		const ways = Array.from( { length: SKIES }, ( _, i ) => {

			// (one turn asks two, one from each half)
			const j = ( i % 2 ) * SKIES / 2 + ( i >> 1 ), y = 1 - ( j + 0.5 ) * 2 / SKIES, r = Math.sqrt( 1 - y * y ), a = j * 2.399963, to: Vec = [ r * Math.cos( a ), y, r * Math.sin( a ) ];
			const light = y > 0 ? skyOf( to ).map( ( v ) => v * 1.7 ) : [ 0.1, 0.09, 0.05 ].map( ( c, k ) => c * ( SUNLIGHT[ k ] * SUNWARD[ 1 ] + 2.5 ) / Math.PI );
			return { to, light: light.map( ( v ) => v * 2 * Math.PI ) as Vec };

		} );
		ways.push( { to: SUNWARD, light: SUNLIGHT } );
		const data = new Float32Array( ways.length * 16 );
		this.to = ways.map( ( { to, light }, k ) => {

			const [ across, up ] = frame( to );
			[ to, across, up, light ].forEach( ( v, i ) => data.set( v, k * 16 + i * 4 ) );
			return { to, across, up };

		} );
		this.ways = kit.uniform( 'ways', data );
		this.squares = kit.buffer( 'squares', this.numbers.byteLength, BUFFER.UNIFORM | BUFFER.COPY_DST );

	}

	/** Takes the sky's pictures, of what stands there at rest, and none twice. `tag` names what that is. */
	takeSky( lit: Lit, tag: string ): void {

		const { ball, limit } = lit, middle: Vec = [ ball[ 0 ], ball[ 1 ], ball[ 2 ] ], kind = `${ tag } ${ limit === 0 ? 'finest' : 'ours' }`;
		if ( this.drawnSky[ 1 ] !== kind ) {

			this.numbers.fill( 0, 0, SKIES * 8 );
			for ( let k = 0; k < SKIES; k ++ ) this.draw( lit, [ this.squareOf( k, k * 2 + 1, middle, ball[ 3 ], SKY_SIDE ) ], this.skyMaps, SKY_SIDE );
			this.drawnSky[ 0 ] = '';

		}
		// (those round the eye stay until it has gone some way)
		const eye = lit.eye.map( ( v ) => Math.round( v * 4 / AROUND ) * AROUND / 4 ) as Vec, here = `${ kind } ${ eye.join( ' ' ) } ${ lit.focal } ${ limit }`;
		if ( ball[ 3 ] > AROUND * 1.25 && this.drawnSky[ 0 ] !== here ) for ( let k = 0; k < SKIES; k ++ ) this.draw( { ...lit, eye }, [ this.squareOf( k, k * 2, eye, AROUND, SKY_SIDE ) ], this.skyMaps, SKY_SIDE );
		this.drawnSky[ 1 ] = kind;
		this.drawnSky[ 0 ] = here;
		this.kit.device.queue.writeBuffer( this.squares, 0, this.numbers );

	}

	/** Takes the sun's squares, once what the eye sees is drawn. `tag` names what stands there and how it has moved. */
	take( lit: Lit, tag: string ): void {

		const { ball, eye, limit } = lit, middle: Vec = [ ball[ 0 ], ball[ 1 ], ball[ 2 ] ], away = Math.hypot( ...add( eye, middle, - 1 ) );
		const sun = `${ tag } ${ limit === 0 ? 'finest' : 'ours' } ${ lit.view } ${ limit } ${ lit.through }`;
		if ( this.drawnSun !== sun ) {

			// (from the nearest place that is there to the farthest)
			this.numbers.fill( 0, SKIES * 8 );
			const near = Math.max( away - ball[ 3 ], 2 ), far = away + ball[ 3 ], squares: Square[] = [];
			for ( let k = 0, half = near; k < SUN_SQUARES; k ++, half *= 2 ) {

				squares.push( this.squareOf( SKIES, SKIES * 2 + k, eye, k === SUN_SQUARES - 1 ? Math.max( half, far ) : half, SUN_SIDE ) );
				if ( half >= far ) break;

			}
			this.kit.device.queue.writeBuffer( this.squares, 0, this.numbers );
			const asking = [ 'clear', 'main' ].map( ( entry ) => this.kit.compute( 'wanted', scene + wanted, entry ) ), all = { scene: lit.scene, depth: lit.depth, ways: this.ways, squares: this.squares, wanted: this.wanted };
			this.kit.submit( 'wanted', ( encoder ) => {

				encoder.clearBuffer( this.tally, SKIES * 16 );
				const pass = encoder.beginComputePass( { label: 'wanted' } );
				asking[ 0 ].run( pass, all, TILES * TILES * SUN_SQUARES / 64 );
				asking[ 1 ].run( pass, all, Math.ceil( lit.depth.width / 8 ), Math.ceil( lit.depth.height / 8 ) );
				pass.end();

			} );
			// (what the last pictures show is of use only where the eye asks for about the same again)
			if ( ! this.last || Math.hypot( ...add( eye, this.last.eye, - 1 ) ) > near / 2 || dot( lit.toward, this.last.toward ) < 0.94 ) this.showed.fill( null );
			this.last = { eye, toward: lit.toward };
			// (all at once, but the finest, which would not fit)
			for ( const some of limit === 0 ? squares.map( ( q ) => [ q ] ) : [ squares ] ) this.draw( lit, some, this.sunMaps, SUN_SIDE );
			this.drawnSun = sun;

		}
		this.kit.device.queue.writeBuffer( this.squares, 0, this.numbers );

	}

	/** How many triangles the sky's pictures took together, and each of the sun's squares. */
	async count(): Promise<{ sky: number; sun: number[] }> {

		const n = new Uint32Array( await this.kit.read( this.tally ) );
		for ( let k = 0; k < n.length; k += 2 ) if ( n[ k + 1 ] ) throw new RangeError( `detail: too much to pick for the light's picture ${ k / 2 }: ${ n[ k + 1 ] }, ${ n[ k ] } triangles` );
		return { sky: n.filter( ( _, k ) => k % 2 === 0 && k < SKIES * 4 ).reduce( ( a, b ) => a + b, 0 ), sun: Array.from( n.subarray( SKIES * 4 ) ).filter( ( _, k ) => k % 2 === 0 ) };

	}

	/** A square along a way, round a place; `at` is its number among all of them. */
	private squareOf( way: number, at: number, round: Vec, half: number, side: number ): Square {

		// (its pixels stay where they are in the world as the eye moves)
		const { across, up } = this.to[ way ], texel = 2 * half / side, a = Math.round( dot( round, across ) / texel ) * texel, b = Math.round( dot( round, up ) / texel ) * texel;
		this.numbers.set( [ a, b, half, texel ], at * 4 );
		return { way, at, a, b, half };

	}

	/** Takes the pictures of some squares of one light, which are walked together; the sun's lie one after the other. */
	private draw( lit: Lit, squares: readonly Square[], map: GpuTexture, side: number ): void {

		const { detail, picks, standing, ball, eye, focal, limit, through } = lit, { kit, depths, showed } = this, isSun = squares[ 0 ].way === SKIES, middle: Vec = [ ball[ 0 ], ball[ 1 ], ball[ 2 ] ], reach = ball[ 3 ];
		const hides = isSun && ! through, layerOf = ( at: number ) => isSun ? at - SKIES * 2 : at, first = layerOf( squares[ 0 ].at );
		const shown = squares.map( ( { way, at, a, b, half } ) => {

			const { to, across, up } = this.to[ way ], texel = 2 * half / side, layer = layerOf( at ), deep = 0.5 / reach;
			const matrix = fromRows( [ [ ...across.map( ( v ) => v / half ), - a / half ], [ ...up.map( ( v ) => v / half ), - b / half ], [ ...to.map( ( v ) => v * deep ), 0.5 - dot( to, middle ) * deep ], [ 0, 0, 0, 1 ] ] );
			const planes = [ [ ...across, half - a ], [ ...across.map( ( v ) => - v ), half + a ], [ ...up, half - b ], [ ...up.map( ( v ) => - v ), half + b ], [ 0, 0, 0, 1 ], [ 0, 0, 0, 1 ] ].flat(), near = ! isSun && at % 2 === 0;
			const seen: Seen = { planes, eye, focal, limit: near ? limit / 2 : 0, flat: limit === 0 ? 0 : texel * ( isSun ? 1 : near || texel < 0.5 ? 0.1 : 0.5 ) };
			const now: Hiding = { by: depths, layer, matrix, wide: [ 1 / half, 1 / half ], deep };
			return { at, layer, to, matrix, seen, now, view: map.createView( { dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 } ) };

		} );
		const looks = ( [ 1, 2 ] as const ).map( ( go ) => shown.map( ( { layer, matrix, to }, v ) => {

			const name = isSun ? `sun ${ layer } ${ go }` : `sky ${ go }`;
			if ( ! this.looks.has( name ) ) this.looks.set( name, kit.buffer( name, 96, BUFFER.UNIFORM | BUFFER.COPY_DST ) );
			const buffer = this.looks.get( name )!;
			kit.device.queue.writeBuffer( buffer, 0, Float32Array.of( ...matrix, ...to, 0 ) );
			kit.device.queue.writeBuffer( buffer, 80, Uint32Array.of( ...picks.begins( go, v, shown.length ), 0, 0 ) );
			return buffer;

		} ) );
		kit.submit( isSun ? 'sun' : 'sky', ( encoder ) => {

			const cleared = ( view: GpuView, load: 'clear' | 'load' ) => encoder.beginRenderPass( { colorAttachments: [], depthStencilAttachment: { view, depthClearValue: 0, depthLoadOp: load, depthStoreOp: 'store' } } );
			const draw = ( go: 1 | 2 ) => shown.forEach( ( { view }, v ) => {

				const pass = cleared( view, go === 1 ? 'clear' : 'load' );
				detail.draw( pass, picks, looks[ go - 1 ][ v ], false, go, v );
				pass.end();

			} );
			if ( hides && shown.some( ( { layer } ) => ! showed[ layer ] ) ) {

				// (no last picture to go by, but who asks is known)
				for ( const { view } of shown ) cleared( view, 'clear' ).end();
				depths.take( encoder, map, first, shown.length );
				for ( const { layer, now } of shown ) showed[ layer ] = now;

			}
			detail.pick( encoder, picks, standing, shown.map( ( { seen, layer } ) => hides ? { ...seen, behind: showed[ layer ]! } : seen ), hides ? 1 : 0 );
			draw( 1 );
			if ( hides ) {

				depths.take( encoder, map, first, shown.length );
				detail.pick( encoder, picks, standing, shown.map( ( { seen, now } ) => ( { ...seen, behind: now } ) ), 2 );
				draw( 2 );
				depths.take( encoder, map, first, shown.length );
				for ( const { layer, now } of shown ) showed[ layer ] = now;

			}
			// (how many triangles, and which list was too short)
			shown.forEach( ( { at }, v ) => {

				encoder.copyBufferToBuffer( picks.counts, COUNTS.triangles + v * 4, this.tally, at * 8, 4 );
				encoder.copyBufferToBuffer( picks.counts, COUNTS.full, this.tally, at * 8 + 4, 4 );

			} );

		} );

	}

}
