// The scales and plates and the feathers of all beasts on the graphics card ( LaidFile.ts, scale.wgsl, feather.wgsl ).
//
// A scale is one row, and how finely it is drawn is up to how large a picture shows it: before each picture a kernel lays those that are in sight into one of a few lists ( laidsift.wgsl ), and each list is one
// draw of a grid with so many corners. A small feather is drawn the same way. Scales and small feathers throw no shade of their own into the light's maps: they lie closer to the skin than a texel there is wide, and the skin throws it. Fins and long feathers do.
import { BUFFER, TEXTURE, type Bindings, type ComputePass, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit, type RenderPass } from '../detail/index.ts';
import type { RenderState } from '../detail/Gpu.ts';
import { levelAt, type Level } from '../detail/Levels.ts';
import feather from './feather.wgsl?raw';
import grain from './grain.wgsl?raw';
import laid from './laid.wgsl?raw';
import sift from './laidsift.wgsl?raw';
import { MAKE, MAKES, PLATE_ROW, QUILL_ROW, SCALE_ROW, type LaidFile } from './LaidFile.ts';
import scale from './scale.wgsl?raw';
import veil from './veil.wgsl?raw';

/** the grids that a scale may be drawn as ( laid.wgsl has the same ): quads across and along, and whether its rim shows its thickness */
const GRIDS = [ [ 12, 10, true ], [ 6, 5, true ], [ 4, 3, false ], [ 2, 2, false ] ] as const, LEVELS = GRIDS.length, DRAW = 5, GROUP = 256;
/** the grain's tile: texels across, scales */
const TILE = 256, LAYERS = 8;
const POINT = [ [ 0, 0, 'float32x3' ], [ 1, 12, 'snorm16x4' ], [ 2, 20, 'uint32' ], [ 3, 24, 'unorm8x4' ], [ 4, 28, 'snorm16x4' ], [ 5, 36, 'unorm8x4' ], [ 6, 40, 'unorm8x4' ], [ 7, 44, 'unorm8x4' ], [ 8, 48, 'unorm8x4' ] ] as const;
const points = ( arrayStride: number ): object[] => [ { arrayStride, attributes: POINT.filter( ( [ , offset ] ) => offset < arrayStride ).map( ( [ shaderLocation, offset, format ] ) => ( { shaderLocation, offset, format } ) ) } ], PLATE = points( PLATE_ROW ), QUILL = points( QUILL_ROW );

/** the corners of all grids, one after the other: the column in four bits, the row in four, and one more for the lower edge of the rim */
const GRID_INDEX = GRIDS.map( ( [ wide, high, thick ] ) => {

	const at = ( i: number, j: number ): number => i | j << 4, quad = ( a: number, b: number, c: number, d: number ): number[] => [ a, b, c, a, c, d ], out: number[] = [];
	for ( let j = 0; j < high; j ++ ) for ( let i = 0; i < wide; i ++ ) out.push( ...quad( at( i, j ), at( i + 1, j ), at( i + 1, j + 1 ), at( i, j + 1 ) ) );
	const rim = thick ? [ ...Array.from( { length: high + 1 }, ( _, j ) => at( 0, j ) ), ...Array.from( { length: wide }, ( _, i ) => at( i + 1, high ) ), ...Array.from( { length: high }, ( _, j ) => at( wide, high - 1 - j ) ) ] : [];
	for ( let k = 1; k < rim.length; k ++ ) out.push( ...quad( rim[ k ], rim[ k - 1 ], rim[ k - 1 ] | 256, rim[ k ] | 256 ) );
	return out;

} );
const NOTHING: Level = { from: 0, count: 0, strays: 0 };
const BEGINS = GRID_INDEX.map( ( _, k ) => GRID_INDEX.slice( 0, k ).reduce( ( n, g ) => n + g.length, 0 ) );

/** What a kind of beast wears of them. `hard`: the plates of its belly, as levels; `thin`: its fins or its long feathers. */
export interface Dress { feathers: boolean; count: number; hard: readonly Level[]; thin: readonly Level[]; buffers: Record<'laidRows' | 'laidMakes' | 'laid', GpuBuffer>; plates: GpuBuffer | null; index: GpuBuffer | null }

export class Laid {

	private readonly grids: GpuBuffer;
	private readonly tile: GpuTexture;
	private readonly way: GpuSampler;
	private readonly draws: GpuBuffer;
	private seen: GpuBuffer;

	/** `most`: how many dresses there are. */
	constructor( private readonly kit: Kit, private readonly most: number ) {

		this.grids = kit.filled( 'beasts, grids of scales', Uint16Array.from( GRID_INDEX.flat() ), BUFFER.INDEX );
		this.draws = kit.buffer( 'beasts, draws of scales', Math.max( most, 1 ) * LEVELS * DRAW * 4, BUFFER.STORAGE | BUFFER.COPY_DST | BUFFER.INDIRECT );
		this.seen = kit.buffer( 'beasts, scales seen', Math.max( most, 1 ) * LEVELS * 4 );
		this.way = kit.sampler( 'grain', true );
		const levels = Math.log2( TILE ) + 1, tile = this.tile = kit.texture( 'beasts, grain of horn', 'rgba8unorm', [ TILE, TILE, LAYERS ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '2d', levels );
		const level = ( k: number ) => ( { texture: tile, view: tile.createView( { dimension: '2d-array', baseMipLevel: k, mipLevelCount: 1 } ) } );
		kit.computing( 'beasts, grain of horn', ( pass ) => {

			kit.compute( 'beasts, grain', grain, 'grain' ).run( pass, { grainOut: level( 0 ), grainFrom: level( 1 ) }, TILE / 8, TILE / 8, LAYERS );
			for ( let k = 1; k < levels; k ++ ) kit.compute( 'beasts, grain', grain, 'smaller' ).run( pass, { grainOut: level( k ), grainFrom: level( k - 1 ) }, Math.ceil( ( TILE >> k ) / 8 ), Math.ceil( ( TILE >> k ) / 8 ), LAYERS );

		} );

	}

	/** Puts them on the card. Of one beast's dresses the scales are the first and the feathers the second. */
	dress( { head, scales, plates, index, thinner }: LaidFile ): Dress {

		const { kit } = this, { name, feathers = false, lo, size, wide, broad = 0, across = 1, levels = { plates: [ NOTHING ], thin: [ NOTHING ] }, makes } = head, numbers = new Float32Array( MAKES * MAKE );
		makes.forEach( ( m, k ) => numbers.set( m, k * MAKE ) );
		return {
			feathers, count: head.scales, hard: levels.plates, thin: levels.thin,
			buffers: { laidRows: kit.filled( `${ name }, scales`, scales.length ? scales : new Uint8Array( SCALE_ROW ) ), laidMakes: kit.uniform( `${ name }, makes`, numbers ), laid: kit.uniform( `${ name }, about its scales`, Float32Array.of( ...lo, wide, ...size, head.scales, feathers ? 1 : 0, broad, across, 0 ) ) },
			plates: index.length ? kit.filled( `${ name }, plates`, plates, BUFFER.VERTEX ) : null, index: index.length ? indexOf( kit, `${ name }, index of plates`, { index, thinner } ) : null,
		};

	}

	/** Picks out what the eye sees. `nth`: whose it is, of all dresses that are worn; `bindings`: what every shader of a beast is handed. */
	sift( worn: readonly { dress: Dress; nth: number; code: readonly string[]; bindings: Bindings }[] ): void {

		const { kit, draws } = this, { queue } = kit.device, lists = Math.max( this.most, 1 ) * LEVELS, begins = new Uint32Array( lists ), counts = new Uint32Array( lists * DRAW );
		let from = lists;
		for ( const { dress: { count }, nth } of worn ) for ( let k = 0, first = nth * LEVELS; k < LEVELS; k ++ ) {

			begins[ first + k ] = from;
			counts.set( [ GRID_INDEX[ k ].length, 0, BEGINS[ k ], first + k << 9, 0 ], ( first + k ) * DRAW );
			from += count;

		}
		this.seen = kit.roomy( this.seen, from * 4 );
		queue.writeBuffer( this.seen, 0, begins );
		queue.writeBuffer( draws, 0, counts );
		if ( worn.length ) kit.computing( 'beasts, sift scales', ( pass: ComputePass ) => { for ( const { dress, code, bindings } of worn ) if ( dress.count ) kit.compute( 'beasts, sift scales', [ ...code, laid, sift ], 'sift_laid' ).run( pass, { ...bindings, ...dress.buffers, laidFound: this.seen, laidDraws: draws }, Math.ceil( dress.count / GROUP ) ); } );

	}

	/** Draws them. `fine`: how large a pixel is on them, metres; `state`: how whatever is drawn into the picture is. */
	stand( pass: RenderPass, dress: Dress, nth: number, code: readonly string[], bindings: Bindings, fine: number, state: RenderState ): void {

		const { kit, seen, way, tile } = this, { feathers } = dress, all = { ...bindings, ...dress.buffers, laidSeen: seen, grainWay: way, grainTile: tile }, of = [ ...code, laid, scale ];
		if ( dress.count ) {

			( feathers ? kit.render( 'beasts, feathers', [ ...of, feather ], { ...state, vertex: 'vs_feather', fragment: 'fs_feather', buffers: [] } ) : kit.render( 'beasts, scales', of, { ...state, vertex: 'vs_scale', fragment: 'fs_scale', buffers: [] } ) ).set( pass, all );
			pass.setIndexBuffer( this.grids, 'uint16' );
			for ( let k = 0; k < LEVELS; k ++ ) pass.drawIndexedIndirect( this.draws, ( nth * LEVELS + k ) * DRAW * 4 );

		}
		if ( dress.plates && dress.index ) {

			const hard = levelAt( dress.hard, fine ), thin = levelAt( dress.thin, fine ), plates = { ...state, vertex: 'vs_plate', buffers: PLATE };
			pass.setVertexBuffer( 0, dress.plates );
			pass.setIndexBuffer( dress.index, 'uint32' );
			if ( hard.count ) {

				kit.render( 'beasts, plates', of, { ...plates, fragment: 'fs_scale' } ).set( pass, all );
				pass.drawIndexed( hard.count, 1, hard.from );

			}
			if ( thin.count ) {

				( feathers ? kit.render( 'beasts, long feathers', [ ...of, feather ], { ...state, vertex: 'vs_quill', fragment: 'fs_feather', buffers: QUILL } ) : kit.render( 'beasts, fins', [ ...of, veil ], { ...plates, vertex: 'vs_veil', fragment: 'fs_veil' } ) ).set( pass, all );
				pass.drawIndexed( thin.count, 1, thin.from );

			}

		}

	}

	/** Draws its fins or long feathers into a map of the light. ( the rest of what is laid on lies closer to the skin than a texel there is wide ) `state`: how whatever is drawn into it is. */
	cast( pass: RenderPass, dress: Dress, code: readonly string[], bindings: Bindings, fine: number, state: RenderState ): void {

		const { count, from } = levelAt( dress.thin, fine );
		if ( ! count ) return;
		( dress.feathers ? this.kit.render( 'beasts, long feathers, cast', [ ...code, laid, scale, feather ], { ...state, vertex: 'vs_quill_cast', buffers: QUILL } ) : this.kit.render( 'beasts, fins, cast', [ ...code, laid, scale, veil ], { ...state, vertex: 'vs_veil_cast', buffers: PLATE } ) ).set( pass, { ...bindings, ...dress.buffers } );
		pass.setVertexBuffer( 0, dress.plates! );
		pass.setIndexBuffer( dress.index!, 'uint32' );
		pass.drawIndexed( count, 1, from );

	}

	destroy(): void { for ( const one of [ this.grids, this.tile, this.draws, this.seen ] ) one.destroy(); }

}

/** The corners of a mesh on the card, and after them those of its thinner ones. */
export function indexOf( kit: Kit, label: string, { index, thinner }: { index: Uint32Array; thinner: Uint32Array } ): GpuBuffer {

	const all = kit.buffer( label, index.byteLength + thinner.byteLength, BUFFER.INDEX | BUFFER.COPY_DST );
	kit.device.queue.writeBuffer( all, 0, index );
	kit.device.queue.writeBuffer( all, index.byteLength, thinner );
	return all;

}

export function undress( { buffers, plates, index }: Dress ): void { for ( const one of [ ...Object.values( buffers ), plates, index ] ) one?.destroy(); }
