// Depth maps along many directions at once: the sun's disc, or the whole sky.
//
// One map along the middle of the sun draws every shadow's edge equally hard and forgets every layer
// of leaves under the first. Here each direction has a map of its own: a place asks them all, and the
// width of a shadow's edge, the round spots under a gap in the leaves and the shade of leaves over
// leaves come out by themselves. A few levels lie round one middle, each wider and coarser.
//
// Each map has a middle of its own, and goes after the camera by whole texels: so what stays in it falls on the
// same texels as before, and no shadow's edge crawls. A map that need not be drawn for every picture may lag
// behind the others: whoever asks a place asks each map whether it reaches there.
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

/** One level of maps: how far round the middle it reaches; how high over it the places stand that are to ask it, and how far under it, metres. */
export interface Level { reach: number; tall: number; deep?: number }

/** Levels that reach so far each, for places that stand so high over the ground. The last of them, and those marked `all`, serve them however much the land rises and falls (`relief`, metres): whoever finds no place in a finer one finds it there. */
export function levelsOf( reaches: readonly number[], tall: number | readonly number[], relief: number, all = false ): Level[] {

	return reaches.map( ( reach, i ) => {

		const land = i === reaches.length - 1 || all ? Math.min( reach / 2, relief ) : 0;
		return { reach, tall: ( typeof tall === 'number' ? tall : tall[ i ] ) + land, deep: land };

	} );

}

export interface MapsOptions {
	label: string;
	size: number;
	/** directions at once */
	count: number;
	/** the finest first */
	levels: readonly Level[];
	which: Which;
	/** levels farther out, each a single map along the first direction: from there a light far off is one direction */
	beyond?: readonly Level[];
	/** how much nearer to the light than the places that ask a map it still tells one height from another, metres: what stands farther off counts as standing there. All of it by default */
	over?: number;
	/** drawn as things are now, not as they rest: all levels but those anew for every picture */
	moving?: boolean;
	/** so far may a map lag behind the camera, over how far it reaches */
	slack?: number;
}

const FLOATS = 24, STRIDE = 256;
/** So little may a direction have turned for its texels to turn with it, radians. */
const TURNED = 0.035;

/** Half as wide and as high as a map is: its receivers fill a round slab, that is narrower when it is seen aslant. */
export const halfOf = ( d: Vec, reach: number, high: number ): [ number, number ] => [ reach, reach * d[ 1 ] + high / 2 * Math.hypot( d[ 0 ], d[ 2 ] ) + 0.05 ];

/** `middle`, moved by less than a texel along a map's own ways `u` and `v`, so that its texels lie as those do of one that stood at `was`: by default, one in the middle of the world. */
export function onTexels( middle: Vec, u: Vec, v: Vec, texel: readonly number[], was: Vec = [ 0, 0, 0 ] ): Vec {

	const [ a, b ] = [ u, v ].map( ( axis, i ) => {

		const far = dot( axis, middle ) - dot( axis, was );
		return Math.round( far / texel[ i ] ) * texel[ i ] - far;

	} );
	return middle.map( ( m, i ) => m + a * u[ i ] + b * v[ i ] ) as unknown as Vec;

}

export class Maps {

	readonly depth: GpuTexture;
	/** every map's numbers (common.wgsl `Map`), level by level */
	readonly numbers: GpuBuffer;
	readonly layers: number;
	private readonly each: GpuBuffer;
	private readonly step: RenderStep;
	private readonly planes: Plane[][] = [];
	private readonly sway: Sway;
	/** in which direction and round which middle each map was drawn last, and which are to be drawn now */
	private stands: { d: Vec; c: Vec }[] = [];
	private due: number[] = [];
	/** how far each layer reaches, how high a slab its receivers fill and how far that goes under the middle, and which direction it is drawn along: level by level, then those beyond */
	private readonly kept: readonly { reach: number; high: number; deep: number; i: number }[];

	constructor( private readonly kit: Kit, private readonly casters: Casters, readonly options: MapsOptions ) {

		const { label, size, count, levels, beyond = [], moving = false } = options, kept = ( { reach, tall, deep = 0 }: Level, i: number ) => ( { reach, high: tall + deep, deep, i } );
		this.kept = [ ...levels.flatMap( ( level ) => Array.from( { length: count }, ( _, i ) => kept( level, i ) ) ), ...beyond.map( ( level ) => kept( level, 0 ) ) ];
		this.layers = this.kept.length;
		this.depth = kit.texture( label, 'depth16unorm', [ size, size, this.layers ], TEXTURE.TARGET | TEXTURE.SAMPLED );
		this.numbers = kit.buffer( `${ label } numbers`, this.layers * FLOATS * 4 );
		this.each = kit.buffer( `${ label } numbers, one by one`, this.layers * STRIDE, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.sway = moving ? casters.sway ?? STILL : STILL;
		this.step = kit.render( label, common + this.sway.code + depth, { fragment: null, buffers: [ ...casters.layout ], primitive: { cullMode: 'none' }, depth: { format: 'depth16unorm', depthWriteEnabled: true, depthCompare: 'less' } } );

	}

	/** Points the maps: `light` is what each direction brings to a card that faces it. All of them are to be drawn, or `most` at a time: those that lag farthest behind `middle` and their direction go there, the others stay as they are. `only`: one level's alone, the others are not to be asked. Hands back how many. */
	aim( directions: readonly Vec[], light: readonly Vec[], middle: Vec, most = Infinity, only?: number ): number {

		const { size, count, levels, moving = false, slack = 0.02, over = Infinity } = this.options, { lo, hi } = this.casters.bounds, { stands } = this;
		const wanted = this.kept.flatMap( ( { reach, high, deep, i }, layer ) => {

			if ( only !== undefined && Math.floor( layer / count ) !== only ) return [];
			const d = directions[ i ], was = stands[ layer ], { u, v } = frameOf( d ), turned = was ? Math.hypot( ...d.map( ( a, k ) => a - was.d[ k ] ) ) : Infinity;
			const c = onTexels( [ middle[ 0 ], middle[ 1 ] - deep + high / 2, middle[ 2 ] ], u, v, halfOf( d, reach, high ).map( ( h ) => 2 * h / size ), turned < TURNED ? was.c : undefined );
			// (1: as far as it may, so that what stands high still throws its shade within a texel of its place)
			const lags = was ? Math.max( Math.hypot( ...c.map( ( a, k ) => a - was.c[ k ] ) ) / ( slack * reach ), turned * high * size / ( 2 * reach ) ) : Infinity;
			return [ { layer, d, c, lags } ];

		} );
		const always = ( layer: number ) => most === Infinity || moving && layer < levels.length * count;
		const behind = wanted.filter( ( { layer, lags } ) => lags > 1 && ! always( layer ) ).sort( ( a, b ) => b.lags - a.lags ).filter( ( { lags }, n ) => n < most || lags === Infinity );
		const due = [ ...wanted.filter( ( { layer } ) => always( layer ) ), ...behind ];
		for ( const { layer, d, c } of due ) stands[ layer ] = { d, c };
		this.due = due.map( ( { layer } ) => layer ).sort( ( a, b ) => a - b );
		const packed = new Float32Array( this.layers * FLOATS ), spread = new Float32Array( this.layers * STRIDE / 4 );
		this.kept.forEach( ( { reach, high, i }, layer ) => {

			if ( ! stands[ layer ] ) return;
			const { d, c } = stands[ layer ], { u, v } = frameOf( d ), half = halfOf( d, reach, high ), flat = Math.hypot( d[ 0 ], d[ 2 ] );
			const along = [ lo, hi ].flatMap( ( a ) => [ lo, hi ].flatMap( ( b ) => [ lo, hi ].map( ( e ) => dot( d, [ a[ 0 ], b[ 1 ], e[ 2 ] ] ) ) ) );
			const deepest = reach * flat + high / 2 * d[ 1 ], near = Math.min( Math.max( ...along ) + 0.1, dot( d, c ) + deepest + over ), far = Math.max( Math.min( ...along ), dot( d, c ) - deepest - 1 ), range = near - far;
			// (two surfaces must differ by more than a rough one rises within a texel, or it shades itself. Leaves
			// are smooth and lie close to one another: little is enough for them, so whatever is rough is drawn
			// the rest further off)
			const rough = 0.002 + Math.min( 0.3 * 2 * half[ 0 ] / size, layer < levels.length * count ? 0.008 : 0.3 ), apart = Math.min( rough, 0.004 );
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

		} );
		this.kit.device.queue.writeBuffer( this.numbers, 0, packed );
		this.kit.device.queue.writeBuffer( this.each, 0, spread );
		return this.due.length;

	}

	/** Round which place a map stands. */
	middle( layer: number ): Vec { return this.stands[ layer ].c; }

	/** How far round a place all directions have a map that holds what stands there, however far some of them lag behind, metres. */
	holding( middle: Vec ): number {

		const { count, levels } = this.options, last = ( levels.length - 1 ) * count, { reach } = levels.at( - 1 )!;
		return 0.98 * Math.min( ...Array.from( { length: count }, ( _, i ) => reach - Math.hypot( this.stands[ last + i ].c[ 0 ] - middle[ 0 ], this.stands[ last + i ].c[ 2 ] - middle[ 2 ] ) ) );

	}

	/** Something else stands there: all the maps are to be drawn anew. */
	forget(): void { this.stands = []; }

	/** Draws the maps that are to be drawn. `together`: the directions lie so close that what one of a level sees serves them all. */
	draw( together = false ): void {

		const { count, which, label } = this.options;
		let list: { instances: GpuBuffer } | null = null, level = - 1;
		for ( const layer of this.due ) {

			// (a single map of its own each, farther out)
			const own = layer < this.options.levels.length * count ? Math.floor( layer / count ) : layer;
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
		this.due = [];

	}

	destroy(): void {

		this.depth.destroy();
		this.numbers.destroy();
		this.each.destroy();

	}

}
