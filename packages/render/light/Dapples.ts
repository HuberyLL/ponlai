// The sun's light under the crowns: soft pictures of it on level planes (dapple.wgsl).
import { TEXTURE, type ComputeStep, type GpuBuffer, type GpuTexture, type Kit } from './Gpu.ts';
import { dot, frameOf, type Vec } from './Directions.ts';
import type { Maps } from './Maps.ts';
import common from './common.wgsl?raw';
import dapple from './dapple.wgsl?raw';
import soften from './soften.wgsl?raw';

const FLOATS = 28, PLANES = 8;

export interface DapplesOptions {
	size: number;
	/** from one plane to the next, metres along the light */
	step: number;
	/** how far the neighbours are blended, metres; at the least half a texel */
	blend: number;
}

export class Dapples {

	/** four planes a layer, level by level */
	readonly picture: GpuTexture;
	readonly numbers: GpuBuffer;
	private readonly ones: { one: GpuBuffer; across: GpuBuffer; up: GpuBuffer }[] = [];
	private readonly scratch: GpuTexture[];
	private readonly fall: ComputeStep;
	private readonly blend: ComputeStep;
	private readonly taps;

	/** `maps` hold what stands high, in directions over the sun's disc. */
	constructor( private readonly kit: Kit, private readonly maps: Maps, readonly options: DapplesOptions = { size: 2048, step: 3, blend: 0.012 } ) {

		const { size } = options, levels = maps.options.reaches.length, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE;
		this.picture = kit.texture( 'dapples', 'rgba16float', [ size, size, levels * PLANES / 4 ], usage );
		this.scratch = [ 0, 1 ].map( ( i ) => kit.texture( `dapples being drawn ${ i }`, 'rgba16float', [ size, size ], usage ) );
		this.numbers = kit.buffer( 'dapples numbers', levels * FLOATS * 4 );
		this.fall = kit.compute( 'dapples', common + dapple );
		this.blend = kit.compute( 'dapples soften', soften );
		this.taps = kit.sampler( 'dapples taps', false );

	}

	/** `lowest`: the height of the lowest places that stand under the crowns. */
	aim( toward: Vec, light: Vec, middle: Vec, lowest: number ): void {

		const { reaches, tall, count } = this.maps.options, { step, blend, size } = this.options, { u, v } = frameOf( toward ), packed = new Float32Array( reaches.length * FLOATS );
		for ( const o of this.ones ) for ( const b of [ o.one, o.across, o.up ] ) b.destroy();
		this.ones.length = 0;
		reaches.forEach( ( reach, level ) => {

			const soften = Math.max( blend * size / 2 / reach, 0.55 );
			const high = tall[ level ], c: Vec = [ middle[ 0 ], middle[ 1 ] + high / 2, middle[ 2 ] ], half = [ reach, reach * toward[ 1 ] + high / 2 * Math.hypot( toward[ 0 ], toward[ 2 ] ) + 0.05 ];
			packed.set( [
				...u.map( ( a ) => a / half[ 0 ] ), - dot( u, c ) / half[ 0 ],
				...v.map( ( a ) => a / half[ 1 ] ), - dot( v, c ) / half[ 1 ],
				...c, PLANES,
				...u.map( ( a ) => a * half[ 0 ] ), lowest + 2 * toward[ 1 ],
				...v.map( ( a ) => a * half[ 1 ] ), step * toward[ 1 ],
				...toward, count,
				...light, 0,
			], level * FLOATS );
			for ( let first = 0; first < PLANES; first += 4 ) {

				const one = ( along: [ number, number ], spread: number ) => {

					const data = new Int32Array( 6 );
					data.set( [ level, first, ...along ] );
					new Float32Array( data.buffer )[ 4 ] = spread;
					return this.kit.uniform( 'dapples one', data );

				};
				// (blended as far up as across: the picture's texels are lower than wide under a low sun)
				this.ones.push( { one: one( [ 0, 0 ], 0 ), across: one( [ 1, 0 ], soften ), up: one( [ 0, 1 ], Math.min( 6, soften * half[ 0 ] / half[ 1 ] ) ) } );

			}

		} );
		this.kit.device.queue.writeBuffer( this.numbers, 0, packed );

	}

	draw(): void {

		const { maps, numbers, taps, scratch, picture } = this, groups = Math.ceil( this.options.size / 8 );
		this.kit.computing( 'dapples', ( pass ) => this.ones.forEach( ( o, layer ) => {

			const view = picture.createView( { dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 } );
			this.fall.run( pass, { one: o.one, falls: numbers, maps: maps.depth, suns: maps.numbers, taps, drawn: scratch[ 0 ] }, groups, groups );
			this.blend.run( pass, { one: o.across, raw: scratch[ 0 ], drawn: scratch[ 1 ] }, groups, groups );
			this.blend.run( pass, { one: o.up, raw: scratch[ 1 ], drawn: { texture: picture, view } }, groups, groups );

		} ) );

	}

	destroy(): void {

		for ( const t of [ this.picture, ...this.scratch ] ) t.destroy();
		for ( const o of this.ones ) for ( const b of [ o.one, o.across, o.up ] ) b.destroy();
		this.numbers.destroy();

	}

}
