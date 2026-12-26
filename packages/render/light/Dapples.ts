// The sun's light under the crowns: soft pictures of it on sheets that follow the land (dapple.wgsl).
import { TEXTURE, type Bindings, type ComputeStep, type GpuBuffer, type GpuTexture, type Kit } from './Gpu.ts';
import { dot, frameOf, type Vec } from './Directions.ts';
import { halfOf, onTexels, type Maps } from './Maps.ts';
import common from './common.wgsl?raw';
import floorCode from './floor.wgsl?raw';
import land from './land.wgsl?raw';
import dapple from './dapple.wgsl?raw';
import linger from './linger.wgsl?raw';
import soften from './soften.wgsl?raw';

const FLOATS = 28, SHEETS = 8;
/** Texels across a level's square of the picture that tells where its beams land (common.wgsl). */
const LANDFALL = 256;

export interface DapplesOptions {
	size: number;
	/** from one sheet to the next, metres along the light */
	step: number;
	/** how far the neighbours are blended, metres; at the least half a texel */
	blend: number;
	/** how high over the ground the crowns stand, metres */
	crowns: number;
}

/** What went on since the last picture: how far leaves were moved by the wind, metres. */
export interface Since { stirred: number }

/** So far may the last pictures lag behind, or their edges widen what the sun's own width makes soft: the
 * sun's way, in radians (its disc is .0093 wide), and what the wind moves, in metres. */
const LAG = { sun: 0.0018, wind: 0.01 };

export class Dapples {

	readonly numbers: GpuBuffer;
	/** four sheets a layer, level by level, and then where the beams of all levels land: the new picture, and the last one */
	private readonly pictures: GpuTexture[];
	private readonly before: GpuBuffer;
	private readonly ones: Record<'one' | 'across' | 'up' | 'linger', GpuBuffer>[] = [];
	private readonly scratch: GpuTexture[];
	private readonly land: ComputeStep;
	private readonly fall: ComputeStep;
	private readonly blend: ComputeStep;
	private readonly linger: ComputeStep;
	private readonly taps;
	private readonly soft;
	private packed: Float32Array | null = null;
	/** round which middle each level lies, on whole texels from where it lay before */
	private readonly middles: Vec[] = [];
	private toward: Vec = [ 0, 1, 0 ];
	private share = 1;

	/** `maps` hold what stands high, in directions over the sun's disc; `ground`: how high it is (floor.wgsl). */
	constructor( private readonly kit: Kit, private readonly maps: Maps, private readonly ground: Bindings, readonly options: DapplesOptions ) {

		const { size } = options, levels = maps.options.levels.length, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE;
		this.pictures = [ 0, 1 ].map( () => kit.texture( 'dapples', 'rgba16float', [ size, size, levels * SHEETS / 4 + 1 ], usage ) );
		this.scratch = [ 0, 1 ].map( ( i ) => kit.texture( `dapples being drawn ${ i }`, 'rgba16float', [ size, size ], usage ) );
		this.numbers = kit.buffer( 'dapples numbers', levels * FLOATS * 4 );
		this.before = kit.buffer( 'dapples numbers, the last', levels * FLOATS * 4 );
		this.land = kit.compute( 'where the sun lands', common + floorCode + land );
		this.fall = kit.compute( 'dapples', common + dapple );
		this.blend = kit.compute( 'dapples soften', soften );
		this.linger = kit.compute( 'dapples linger', common + linger );
		this.taps = kit.sampler( 'dapples taps', false );
		this.soft = kit.sampler( 'dapples soft', true );

	}

	get picture(): GpuTexture { return this.pictures[ 0 ]; }

	/** `middle`: on the ground; `since`: null when no picture went before this one. */
	aim( toward: Vec, light: Vec, middle: Vec, since: Since | null ): void {

		const { levels, count } = this.maps.options, { step, blend, size, crowns } = this.options, { u, v } = frameOf( toward ), packed = new Float32Array( levels.length * FLOATS ), { queue } = this.kit.device;
		for ( const o of this.ones ) for ( const b of Object.values( o ) ) b.destroy();
		this.ones.length = 0;
		this.share = since && this.packed ? 1 - Math.exp( - Math.hypot( ...toward.map( ( c, i ) => c - this.toward[ i ] ) ) / LAG.sun - since.stirred / LAG.wind ) : 1;
		if ( this.packed ) queue.writeBuffer( this.before, 0, this.packed );
		levels.forEach( ( { reach, tall, deep = 0 }, level ) => {

			const soften = Math.max( blend * size / 2 / reach, 0.55 );
			const high = tall + deep, half = halfOf( toward, reach, high );
			const c = this.middles[ level ] = onTexels( [ middle[ 0 ], middle[ 1 ] - deep + high / 2, middle[ 2 ] ], u, v, half.map( ( h ) => 2 * h / size ), this.packed ? this.middles[ level ] : undefined );
			packed.set( [
				...u.map( ( a ) => a / half[ 0 ] ), - dot( u, c ) / half[ 0 ],
				...v.map( ( a ) => a / half[ 1 ] ), - dot( v, c ) / half[ 1 ],
				...c, SHEETS,
				...u.map( ( a ) => a * half[ 0 ] ), Math.round( middle[ 1 ] ),
				...v.map( ( a ) => a * half[ 1 ] ), step * toward[ 1 ],
				...toward, count,
				...light, 0,
			], level * FLOATS );
			for ( let first = 0; first < SHEETS; first += 4 ) {

				const one = ( along: [ number, number ], spread: number ) => {

					const data = new Int32Array( 6 );
					data.set( [ level, first, ...along ] );
					new Float32Array( data.buffer )[ 4 ] = spread;
					return this.kit.uniform( 'dapples one', data );

				};
				const linger = new Uint32Array( [ level, 0, 0, 0 ] );
				new Float32Array( linger.buffer ).set( [ this.share, crowns ], 1 );
				// (blended as far up as across: the picture's texels are lower than wide under a low sun)
				this.ones.push( { one: one( [ 0, 0 ], 0 ), across: one( [ 1, 0 ], soften ), up: one( [ 0, 1 ], Math.min( 6, soften * half[ 0 ] / half[ 1 ] ) ), linger: this.kit.uniform( 'dapples linger', linger ) } );

			}

		} );
		queue.writeBuffer( this.numbers, 0, packed );
		this.packed = packed;
		this.toward = toward;

	}

	/** The next picture stands for itself: there is no light now to go on from. */
	forget(): void { this.packed = null; }

	draw(): void {

		this.pictures.reverse();
		const { maps, numbers, before, taps, soft, scratch, pictures: [ picture, old ], share } = this, groups = Math.ceil( this.options.size / 8 ), levels = maps.options.levels.length;
		const layerOf = ( texture: GpuTexture, layer: number ) => ( { texture, view: texture.createView( { dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 } ) } ), lands = layerOf( picture, this.ones.length );
		this.kit.computing( 'where the sun lands', ( pass ) => this.land.run( pass, { ...this.ground, falls: numbers, drawn: lands }, levels * LANDFALL / 8, LANDFALL / 8 ) );
		this.kit.computing( 'dapples', ( pass ) => this.ones.forEach( ( o, layer ) => {

			const drawn = layerOf( picture, layer ), last = layerOf( old, layer );
			this.fall.run( pass, { one: o.one, falls: numbers, maps: maps.depth, suns: maps.numbers, taps, soft, lands, drawn: scratch[ 0 ] }, groups, groups );
			this.blend.run( pass, { one: o.across, raw: scratch[ 0 ], drawn: scratch[ 1 ] }, groups, groups );
			this.blend.run( pass, { one: o.up, raw: scratch[ 1 ], drawn: share < 1 ? scratch[ 0 ] : drawn }, groups, groups );
			if ( share < 1 ) this.linger.run( pass, { one: o.linger, falls: numbers, before, fresh: scratch[ 0 ], last, soft, lands, drawn }, groups, groups );

		} ) );

	}

	destroy(): void {

		for ( const one of [ ...this.pictures, ...this.scratch, ...this.ones.flatMap( ( o ) => Object.values( o ) ), this.numbers, this.before ] ) one.destroy();

	}

}
