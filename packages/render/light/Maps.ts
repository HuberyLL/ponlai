// Depth maps along many directions at once: the sun's disc, or the whole sky.
//
// One map along the middle of the sun draws every shadow's edge equally hard and forgets every layer
// of leaves under the first. Here each direction has a map of its own: a place asks them all, and the
// width of a shadow's edge, the round spots under a gap in the leaves and the shade of leaves over
// leaves come out by themselves. A few levels lie round one middle, each wider and coarser.
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type Kit, type RenderPass, type RenderStep } from './Gpu.ts';
import { dot, frameOf, type Vec } from './Directions.ts';
import common from './common.wgsl?raw';
import depth from './depth.wgsl?raw';
import still from './still.wgsl?raw';

/** A half space: a sphere is out of it when a x + b y + c z + d < - radius. */
export type Plane = readonly [ number, number, number, number ];
/** The low things (ferns, grass, stones), the high ones (trees) and the ground. */
export type Which = readonly ( 'low' | 'high' | 'ground' )[];

/** How things move in the wind: a shader file with the functions of still.wgsl, and what it binds, in group 0 from 20 on. */
export interface Sway { code: string; bindings: Bindings }
export const STILL: Sway = { code: still, bindings: {} };

/** What casts shade. */
export interface Casters<List extends { instances: GpuBuffer } = { instances: GpuBuffer }> {
	/** the vertex buffers: the place at location 0, the rows of its matrix at 2 to 4, the material's number at 5 */
	readonly layout: readonly object[];
	/** what things are made of (common.wgsl `Material`) */
	readonly materials: GpuBuffer;
	/** how it moves; by default it does not */
	readonly sway?: Sway;
	/** the box all of it stands in */
	readonly bounds: { lo: Vec; hi: Vec };
	/** what reaches into all the half spaces; `thick`: of that the thick things alone (common.wgsl's kinds), or all but those */
	list( label: string, planes: readonly Plane[], which: Which, thick?: boolean ): List;
	draw( pass: RenderPass, list: List ): void;
}

export interface MapsOptions {
	label: string;
	size: number;
	/** directions at once */
	count: number;
	/** how far round the middle each level reaches, metres, the finest first */
	reaches: readonly number[];
	/** how high over the middle a level's own receivers stand, metres */
	tall: readonly number[];
	which: Which;
	/** drawn as things are now, not as they rest */
	moving?: boolean;
}

const FLOATS = 24, STRIDE = 256;

export class Maps {

	readonly depth: GpuTexture;
	/** every map's numbers (common.wgsl `Map`), level by level */
	readonly numbers: GpuBuffer;
	readonly layers: number;
	private readonly each: GpuBuffer;
	private readonly step: RenderStep;
	private readonly planes: Plane[][] = [];
	private readonly sway: Sway;

	constructor( private readonly kit: Kit, private readonly casters: Casters, readonly options: MapsOptions ) {

		const { label, size, count, reaches, moving = false } = options;
		this.layers = count * reaches.length;
		this.depth = kit.texture( label, 'depth16unorm', [ size, size, this.layers ], TEXTURE.TARGET | TEXTURE.SAMPLED );
		this.numbers = kit.buffer( `${ label } numbers`, this.layers * FLOATS * 4 );
		this.each = kit.buffer( `${ label } numbers, one by one`, this.layers * STRIDE, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.sway = moving ? casters.sway ?? STILL : STILL;
		this.step = kit.render( label, common + this.sway.code + depth, { fragment: null, buffers: [ ...casters.layout ], primitive: { cullMode: 'none' }, depth: { format: 'depth16unorm', depthWriteEnabled: true, depthCompare: 'less' } } );

	}

	/** Points the maps: `light` is what each direction brings to a card that faces it. */
	aim( directions: readonly Vec[], light: readonly Vec[], middle: Vec ): void {

		const { size, count, reaches, tall } = this.options, { lo, hi } = this.casters.bounds;
		const packed = new Float32Array( this.layers * FLOATS ), spread = new Float32Array( this.layers * STRIDE / 4 );
		reaches.forEach( ( reach, level ) => directions.forEach( ( d, i ) => {

			const layer = level * count + i, { u, v } = frameOf( d ), high = tall[ level ], flat = Math.hypot( d[ 0 ], d[ 2 ] );
			// (the receivers fill a round slab: seen aslant it is narrower, and the map with it)
			const c: Vec = [ middle[ 0 ], middle[ 1 ] + high / 2, middle[ 2 ] ], half = [ reach, reach * d[ 1 ] + high / 2 * flat + 0.05 ];
			const along = [ lo, hi ].flatMap( ( a ) => [ lo, hi ].flatMap( ( b ) => [ lo, hi ].map( ( e ) => dot( d, [ a[ 0 ], b[ 1 ], e[ 2 ] ] ) ) ) );
			const near = Math.max( ...along ) + 0.1, far = Math.max( Math.min( ...along ), dot( d, c ) - reach * flat - high / 2 * d[ 1 ] - 1 ), range = near - far;
			// (two surfaces must differ by more than a rough one rises within a texel, or it shades itself. Leaves
			// are smooth and lie close to one another: little is enough for them, so whatever is rough is drawn
			// the rest further off)
			const rough = 0.002 + Math.min( 0.3 * 2 * half[ 0 ] / size, 0.008 ), apart = Math.min( rough, 0.004 );
			const numbers = [
				...u.map( ( a ) => a / half[ 0 ] ), - dot( u, c ) / half[ 0 ],
				...v.map( ( a ) => a / half[ 1 ] ), - dot( v, c ) / half[ 1 ],
				...d.map( ( a ) => - a / range ), near / range,
				...d, size,
				...light[ i ], 0,
				2 * half[ 0 ] ** 2 / size / range, 2 * half[ 1 ] ** 2 / size / range, apart / range, ( rough - apart ) / range,
			];
			packed.set( numbers, layer * FLOATS );
			spread.set( numbers, layer * STRIDE / 4 );
			this.planes[ layer ] = ( [ [ u, half[ 0 ] ], [ v, half[ 1 ] ] ] as const ).flatMap( ( [ axis, h ] ) => [ 1, - 1 ].map( ( s ): Plane => [ s * axis[ 0 ], s * axis[ 1 ], s * axis[ 2 ], h - s * dot( axis, c ) ] ) );

		} ) );
		this.kit.device.queue.writeBuffer( this.numbers, 0, packed );
		this.kit.device.queue.writeBuffer( this.each, 0, spread );

	}

	/** Draws some of the maps, all by default. `together`: the directions lie so close that what one of a level sees serves them all. */
	draw( together = false, from = 0, to = this.layers ): void {

		const { count, which, label } = this.options;
		let list: { instances: GpuBuffer } | null = null, level = - 1;
		for ( let layer = from; layer < to; layer ++ ) {

			const own = Math.floor( layer / count );
			if ( ! together || own !== level || ! list ) {

				list?.instances.destroy();
				list = this.casters.list( label, together ? this.planes[ layer ].map( ( p ): Plane => [ p[ 0 ], p[ 1 ], p[ 2 ], p[ 3 ] + 0.4 ] ) : this.planes[ layer ], which );
				level = own;

			}
			const drawn = list;
			this.kit.submit( label, ( encoder ) => {

				const pass = encoder.beginRenderPass( { label, colorAttachments: [], depthStencilAttachment: { view: this.depth.createView( { dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 } ), depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 1 } } );
				this.step.set( pass, { map: { buffer: this.each, offset: layer * STRIDE, size: FLOATS * 4 }, materials: this.casters.materials, ...this.sway.bindings } );
				this.casters.draw( pass, drawn );
				pass.end();

			} );

		}
		list?.instances.destroy();

	}

	destroy(): void {

		this.depth.destroy();
		this.numbers.destroy();
		this.each.destroy();

	}

}
