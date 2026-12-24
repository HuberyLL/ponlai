// The ground's heights round a place, as the light's shaders read them (floor.wgsl).
import { TEXTURE, type Bindings, type ComputeStep, type GpuBuffer, type GpuTexture, type Kit } from './Gpu.ts';
import type { Vec } from './Directions.ts';
import { Maps, type Casters } from './Maps.ts';
import common from './common.wgsl?raw';
import code from './heights.wgsl?raw';

const SIZE = 2048;

export class Floor {

	readonly bindings: Bindings;
	private readonly maps: Maps;
	private readonly heights: GpuTexture;
	private readonly span: GpuBuffer;
	private readonly step: ComputeStep;

	/** `reach`: how far round the middle the map goes, metres; `highest`: the height no ground rises over. */
	constructor( private readonly kit: Kit, casters: Casters, private readonly reach: number, private readonly highest: number ) {

		this.maps = new Maps( kit, casters, { label: 'the ground from above', size: SIZE, count: 1, reaches: [ reach ], tall: [ 1 ], which: [ 'ground' ] } );
		this.heights = kit.texture( 'the ground, heights', 'r32float', [ SIZE, SIZE ], TEXTURE.SAMPLED | TEXTURE.STORAGE );
		this.span = kit.uniform( 'the ground, span', new Float32Array( 8 ) );
		this.step = kit.compute( 'the ground, heights', common + code );
		this.bindings = { heights: this.heights, span: this.span };

	}

	draw( middle: Vec ): void {

		const { kit, maps, reach, highest } = this;
		maps.aim( [ [ 0, 1, 0 ] ], [ [ 0, 0, 0 ] ], middle );
		maps.draw();
		kit.device.queue.writeBuffer( this.span, 0, Float32Array.from( [ middle[ 0 ], middle[ 2 ], reach, reach + 0.05, highest, 0, 0, 0 ] ) );
		kit.computing( 'the ground, heights', ( pass ) => this.step.run( pass, { above: maps.depth, maps: maps.numbers, heights: this.heights }, SIZE / 8, SIZE / 8 ) );

	}

	destroy(): void {

		for ( const one of [ this.maps, this.heights, this.span ] ) one.destroy();

	}

}
