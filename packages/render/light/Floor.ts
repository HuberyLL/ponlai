// The ground's heights round a place, as the light's shaders read them (floor.wgsl): fine near by, and coarser as
// far as the coarsest of the light's cells go.
import { TEXTURE, type Bindings, type ComputeStep, type GpuBuffer, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import type { Vec } from './Directions.ts';
import { Maps, type Casters } from './Maps.ts';
import common from './common.wgsl?raw';
import code from './heights.wgsl?raw';

const SIZE = 2048;
/** How far round the middle each of the maps goes, metres. In high land each tells of heights as far from the middle's as twice that: all it has is spread over them. */
const REACHES = [ 64, 512, 2048 ];

export class Floor {

	readonly bindings: Bindings;
	private readonly maps: Maps;
	private readonly heights: GpuTexture;
	private readonly span: GpuBuffer;
	private readonly step: ComputeStep;

	/** `lowest`, `highest`: the heights between which all the ground lies. */
	constructor( private readonly kit: Kit, casters: Casters, private readonly lowest: number, private readonly highest: number ) {

		const relief = highest - lowest;
		this.maps = new Maps( kit, casters, { label: 'the ground from above', size: SIZE, count: 1, levels: REACHES.map( ( reach ) => { const span = Math.min( relief, 2 * reach ); return { reach, tall: span, deep: span }; } ), which: [ 'ground' ], slack: 0.12 } );
		this.heights = kit.texture( 'the ground, heights', 'r32float', [ SIZE, SIZE, REACHES.length ], TEXTURE.SAMPLED | TEXTURE.STORAGE );
		this.span = kit.uniform( 'the ground, span', new Float32Array( REACHES.length * 4 + 4 ) );
		this.step = kit.compute( 'the ground, heights', common + code );
		this.bindings = { heights: this.heights, span: this.span };

	}

	/** Something else stands there. */
	forget(): void { this.maps.forget(); }

	/** Draws what of it does not reach far enough round a place. */
	draw( middle: Vec ): void {

		const { kit, maps, lowest, highest } = this;
		maps.want( [ [ 0, 1, 0 ] ], [ [ 0, 0, 0 ] ], middle );
		if ( maps.aim( 1 ) === 0 ) return;
		maps.draw();
		// (a map seen from straight above is some centimetres wider one way: Maps.ts)
		const covers = REACHES.flatMap( ( reach, level ) => [ maps.middle( level )[ 0 ], maps.middle( level )[ 2 ], reach, reach + 0.05 ] );
		kit.device.queue.writeBuffer( this.span, 0, Float32Array.from( [ ...covers, highest, lowest, 0, 0 ] ) );
		kit.computing( 'the ground, heights', ( pass ) => this.step.run( pass, { above: maps.depth, maps: maps.numbers, heights: this.heights }, SIZE / 8, SIZE / 8, REACHES.length ) );

	}

	destroy(): void {

		for ( const one of [ this.maps, this.heights, this.span ] ) one.destroy();

	}

}
