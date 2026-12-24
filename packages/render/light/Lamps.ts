// Fires and lamps: a few places that send light to every side, with six maps of what stands round
// each, and the bindings a shader asks them with (lamps.wgsl).
//
// A wood's trees are far from most of its lamps, so what a side's maps draw is chosen once for all the
// places of one lamp.
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type Kit, type RenderStep } from './Gpu.ts';
import { along, type Vec } from './Directions.ts';
import { STILL, type Casters, type Plane, type Sway } from './Maps.ts';
import common from './common.wgsl?raw';
import code from './lampdepth.wgsl?raw';

export interface Lamp {
	/** places strewn over all that shines, and what part of the light each stands for */
	places: readonly { at: Vec; share: number }[];
	/** what the whole of it brings to a card a metre off to the side, over a white card's brightness times pi */
	light: Vec;
	/** how much of that a card straight over it gets */
	top: number;
}

/** The most places all lamps have together (lamps.wgsl), a map's texels across, the nearest that is drawn and how far off things still cast shade, metres. */
const MOST = 32, SIZE = 512, NEAR = 0.002, REACH = 30, STRIDE = 256, PLACE = 12;
/** A side's picture leaves a texel free all round, so that the four texels round a place lie in its own map. */
const WIDE = 1 - 2 / SIZE;

export class Lamps {

	readonly bindings: Bindings;
	/** the most their light brings to a card that faces it, a quarter of a metre off */
	readonly brightest: number;
	private readonly depth: GpuTexture;
	private readonly numbers: GpuBuffer;
	private readonly each: GpuBuffer;
	private readonly step: RenderStep;
	private readonly sway: Sway;

	constructor( private readonly kit: Kit, private readonly casters: Casters, private readonly lamps: readonly Lamp[] ) {

		const all = lamps.flatMap( ( l ) => l.places.map( ( { at, share }, i ) => ( { at, top: l.top, light: l.light.map( ( c ) => c * share ), apart: gapOf( l ), mates: i === 0 ? l.places.length : 0 } ) ) );
		if ( all.length > MOST ) throw new Error( `light: ${ all.length } places shine, ${ MOST } are allowed` );
		const packed = new Float32Array( 4 + MOST * PLACE ), whole = new Uint32Array( packed.buffer ), sides = new Float32Array( Math.max( 1, all.length ) * 6 * STRIDE / 4 );
		packed.set( [ 0, SIZE, NEAR, WIDE ] );
		whole[ 0 ] = all.length;
		all.forEach( ( p, i ) => {

			packed.set( [ ...p.at, p.top, ...p.light, p.apart ], 4 + i * PLACE );
			whole[ 4 + i * PLACE + 8 ] = p.mates;
			for ( let side = 0; side < 6; side ++ ) {

				const o = ( i * 6 + side ) * STRIDE / 4;
				sides.set( [ ...p.at, NEAR, 0, side % 2 ? - 1 : 1, WIDE, 2 / SIZE ], o );
				new Uint32Array( sides.buffer )[ o + 4 ] = side >> 1;

			}

		} );
		this.brightest = 16 * Math.max( 0, ...lamps.flatMap( ( l ) => l.light ) );
		this.numbers = kit.uniform( 'lamps', packed );
		this.each = kit.filled( 'lamps, side by side', sides, BUFFER.UNIFORM );
		this.depth = kit.texture( 'lamps, what stands round them', 'depth32float', all.length ? [ SIZE, SIZE, all.length * 6 ] : [ 4, 4, 1 ], TEXTURE.TARGET | TEXTURE.SAMPLED );
		this.sway = casters.sway ?? STILL;
		this.step = kit.render( 'lamps', common + this.sway.code + code, { fragment: null, buffers: [ ...casters.layout ], primitive: { cullMode: 'none' }, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } );
		this.bindings = { lamps: this.numbers, lampMaps: this.depth, lampTaps: kit.sampler( 'lamp taps', false ) };

	}

	get any(): boolean {

		return this.lamps.length > 0;

	}

	/** Draws what stands round every place. */
	draw(): void {

		let first = 0;
		for ( const lamp of this.lamps ) {

			const { middle, reach } = roundOf( lamp );
			for ( let side = 0; side < 6; side ++ ) {

				const seen = this.casters.list( 'round a lamp', sidePlanes( middle, reach, side ), [ 'low', 'high', 'ground' ] );
				this.kit.submit( 'round a lamp', ( encoder ) => lamp.places.forEach( ( _, i ) => {

					const layer = ( first + i ) * 6 + side;
					const pass = encoder.beginRenderPass( { label: 'round a lamp', colorAttachments: [], depthStencilAttachment: { view: this.depth.createView( { dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 } ), depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 0 } } );
					this.step.set( pass, { one: { buffer: this.each, offset: layer * STRIDE, size: 32 }, materials: this.casters.materials, ...this.sway.bindings } );
					this.casters.draw( pass, seen );
					pass.end();

				} ) );
				seen.instances.destroy();

			}
			first += lamp.places.length;

		}

	}

	destroy(): void {

		for ( const one of [ this.depth, this.numbers, this.each ] ) one.destroy();

	}

}

const apart = ( a: Vec, b: Vec ) => Math.hypot( ...along( a, b, - 1 ) );

/** The middle of a lamp's places and how far the furthest lies from it. */
function roundOf( { places }: Lamp ): { middle: Vec; reach: number } {

	const middle = [ 0, 1, 2 ].map( ( a ) => places.reduce( ( s, p ) => s + p.at[ a ], 0 ) / places.length ) as unknown as Vec;
	return { middle, reach: Math.max( ...places.map( ( p ) => apart( p.at, middle ) ) ) };

}

/** How far a place lies from its nearest neighbour, a mean. */
function gapOf( { places }: Lamp ): number {

	return places.length < 2 ? 0 : places.reduce( ( s, p ) => s + Math.min( ...places.filter( ( q ) => q !== p ).map( ( q ) => apart( p.at, q.at ) ) ), 0 ) / places.length;

}

/** What any place within `reach` of the middle sees on one side: axis by axis, each to its positive and its negative. */
function sidePlanes( middle: Vec, reach: number, side: number ): Plane[] {

	const axis = side >> 1, way = side % 2 ? - 1 : 1, h = Math.SQRT1_2;
	const plane = ( n: number[], off: number ): Plane => [ n[ 0 ], n[ 1 ], n[ 2 ], off - n[ 0 ] * middle[ 0 ] - n[ 1 ] * middle[ 1 ] - n[ 2 ] * middle[ 2 ] ];
	const toward = ( along: number, aside = 0, other = 0 ) => [ 0, 1, 2 ].map( ( a ) => a === axis ? way * along : a === ( axis + 1 ) % 3 ? aside : other );
	return [
		plane( toward( 1 ), reach ), plane( toward( - 1 ), REACH ),
		// (a hair wider than a quarter turn: the map's free texel)
		...[ - h, h ].flatMap( ( s ) => [ plane( toward( h, s ), 2 * h * reach + 0.1 ), plane( toward( h, 0, s ), 2 * h * reach + 0.1 ) ] ),
	];

}
