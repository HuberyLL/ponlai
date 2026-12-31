// What the world's guests hide of the light from round about ( hides.wgsl ): for each pixel of a picture, how much of it is left. The light multiplies by that what comes from everywhere at once
// ( light/shown.wgsl ), as it does with what the hollows of a surface hide.
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import frame from '../picture/frame.wgsl?raw';
import type { Guest } from './Guest.ts';
import code from './hides.wgsl?raw';

/** farther from the eye than so much, metres, it is too small to be seen */
const FAR = 60;

interface Drawn { width: number; height: number; depth: GpuTexture; facing: GpuTexture; moves: GpuTexture }

export class Hides {

	private readonly many: GpuBuffer;
	private bulks: GpuBuffer;
	private rods: GpuBuffer;
	private readonly none: GpuTexture;
	private hidden: GpuTexture | null = null;

	constructor( private readonly kit: Kit ) {

		this.many = kit.buffer( 'guests, how many hide', 16, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.bulks = kit.buffer( 'guests, bulks', 16 * 32 );
		this.rods = kit.buffer( 'guests, rods', 256 * 32 );
		this.none = kit.texture( 'guests hide nothing', 'rgba8unorm', [ 1, 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		kit.device.queue.writeTexture( { texture: this.none }, new Uint8Array( 4 ).fill( 255 ), { bytesPerRow: 4 }, [ 1, 1 ] );

	}

	/** For a picture whose solids all stand. */
	draw( guests: readonly Guest[], eye: Readonly<ArrayLike<number>>, uniform: GpuBuffer, { width, height, depth, facing, moves }: Drawn ): GpuTexture {

		const { kit } = this, bulks: number[] = [], rods: number[] = [], near = ( [ x, y, z ]: Readonly<ArrayLike<number>> & Iterable<number>, far: number ): boolean => Math.hypot( x - eye[ 0 ], y - eye[ 1 ], z - eye[ 2 ] ) - far <= FAR;
		for ( const guest of guests ) for ( const { rods: own, of } of guest.bulk?.( near ) ?? [] ) {

			// ( the ball round all of its rods )
			const ends = own.flatMap( ( { a, b } ) => [ a, b ] ), [ x, y, z ] = [ 0, 1, 2 ].map( ( c ) => ends.reduce( ( s, e ) => s + e[ c ], 0 ) / ends.length ), far = Math.max( ...own.flatMap( ( { a, b, thick } ) => [ a, b ].map( ( e ) => Math.hypot( e[ 0 ] - x, e[ 1 ] - y, e[ 2 ] - z ) + thick ) ) );
			if ( ! near( [ x, y, z ], far ) ) continue;
			bulks.push( x, y, z, far, rods.length / 8, own.length, of ? Math.min( ...of ) : 1e6, of ? Math.max( ...of ) : 0 );
			for ( const { a, b, thick } of own ) rods.push( ...a, thick, ...b, 0 );

		}
		if ( bulks.length === 0 ) return this.none;
		const held = ( buffer: GpuBuffer, data: Float32Array ): GpuBuffer => {

			let to = buffer;
			if ( to.size < data.byteLength ) {

				to.destroy();
				to = kit.buffer( to.label, data.byteLength * 2 );

			}
			kit.device.queue.writeBuffer( to, 0, data );
			return to;

		};
		this.bulks = held( this.bulks, Float32Array.from( bulks ) );
		this.rods = held( this.rods, Float32Array.from( rods ) );
		kit.device.queue.writeBuffer( this.many, 0, Uint32Array.of( bulks.length / 8, 0, 0, 0 ) );
		if ( this.hidden?.width !== width || this.hidden.height !== height ) {

			this.hidden?.destroy();
			this.hidden = kit.texture( 'guests, hidden', 'rgba8unorm', [ width, height ] );

		}
		const { hidden } = this;
		kit.computing( 'guests, hidden', ( pass ) => kit.compute( 'guests, hidden', [ frame, code ] ).run( pass, { frame: uniform, many: this.many, bulks: this.bulks, rods: this.rods, depth, facing, moves, hidden }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );
		return hidden;

	}

}
