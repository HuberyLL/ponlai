// What liquids that shine give to all that stands round them: a map of their light as seen from above, round the eye, that whoever lights a place asks for
// what lies about it ( glared.wgsl ). It is laid anew when the eye has gone some way on, and costs a picture in between nothing but the asking.
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import type { Vec } from '../maths.ts';
import frame from '../picture/frame.wgsl?raw';
import laid from './glare.wgsl?raw';
import code from './glared.wgsl?raw';
import { LIQUID, type Liquids } from './Liquids.ts';
import rivering from './rivers.wgsl?raw';
import sea from './sea.wgsl?raw';
import steaming from './steam.wgsl?raw';

/** what a shader that asks for it begins with */
export const GLARED = code;
/** and one that asks for the steam over them, or for where lights float */
export const STEAM = `${ code }\n${ steaming }`;

/** texels a side, how wide one is, metres, and how often the map is there: the last still tells a fifth of a kilometre from the next */
const SIDE = 512, CELL = 3, LEVELS = 7;
/** the eye goes so far before it is laid anew, metres */
const STEP = 96;

export class Glare {

	readonly lies: Readonly<Record<'glare' | 'glare_map' | 'glare_by' | 'steam_map', GpuBuffer | GpuTexture | GpuSampler>>;
	private readonly told: GpuBuffer;
	private readonly own: GpuBuffer;
	private readonly map: GpuTexture;
	private readonly steam: GpuTexture;
	private readonly some: boolean;
	private at: readonly [ number, number, number ] | null = null;
	/** whether anything shines within the map: where nothing does no one asks */
	private near = false;
	/** and whether anything steams there, or has lights that float over it */
	private steams = false;

	constructor( private readonly kit: Kit, private readonly liquids: Liquids, private readonly asks: Bindings ) {

		this.some = liquids.shines || liquids.steams;
		const side = this.some ? SIDE : 1;
		this.told = kit.buffer( 'glare', 32, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.own = kit.buffer( 'glare, laid', 16, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.map = kit.texture( 'glare', 'rgba16float', [ side, side ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '2d', this.some ? LEVELS : 1 );
		this.steam = kit.texture( 'steam', 'rgba16float', [ side, side ], TEXTURE.SAMPLED | TEXTURE.STORAGE );
		this.lies = { steam_map: this.steam, glare: this.told, glare_map: this.map, glare_by: kit.sampler( 'glare', true ) };

	}

	/** For the picture that this eye sees. */
	go( [ x, y, z ]: Vec, uniform: GpuBuffer ): void {

		if ( ! this.some ) return;
		const { kit, map, at } = this, wide = SIDE * CELL;
		if ( ! at || Math.max( Math.abs( x - at[ 0 ] ), Math.abs( z - at[ 1 ] ) ) > STEP ) {

			const [ a, b ] = [ x, z ].map( ( v ) => Math.round( v / STEP ) * STEP ), level = ( k: number ): Bindings[ string ] => ( { texture: map, view: map.createView( { baseMipLevel: k, mipLevelCount: 1 } ) } );
			this.at = [ a, b, y ];
			this.near = this.liquids.shinesBy( a, b, wide / 2 );
			this.steams = this.liquids.steamsBy( a, b, wide / 2 );
			// ( the first time it is laid wherever that is, so that its shaders are there before the eye comes to where it is needed )
			if ( this.near || this.steams || ! at ) {

				kit.device.queue.writeBuffer( this.own, 0, Float32Array.of( a - wide / 2, b - wide / 2, CELL, y ) );
				kit.computing( 'glare', ( pass ) => {

					kit.compute( 'glare', [ frame, LIQUID, sea, rivering, laid ], 'lay' ).run( pass, { ...this.asks, frame: uniform, P: this.own, made: level( 0 ), steamed: this.steam }, SIDE / 8, SIDE / 8 );
					for ( let k = 1; k < LEVELS; k ++ ) kit.compute( 'glare', [ frame, LIQUID, sea, rivering, laid ], 'halve' ).run( pass, { made: level( k ), large: level( k - 1 ) }, SIDE / 8 >> k, SIDE / 8 >> k );

				} );

			}

		}
		const [ a, b, base ] = this.at!;
		kit.device.queue.writeBuffer( this.told, 0, Float32Array.of( a - wide / 2, b - wide / 2, wide, base, this.near ? this.liquids.brighter : 0, LEVELS, this.steams ? 1 : 0, 0 ) );

	}

}
