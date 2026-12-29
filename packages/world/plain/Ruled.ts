// Lines on the ground of a small world, by which one reads how a view and a foot move over it: a metre apart, and where asked for
// finer ones between them and the two through the middle in their own colours. They darken the ground's own colour, so it is lit as it is without them.
import type { GpuBuffer, Kit, RenderPass } from '../../render/detail/index.ts';
import { GUEST, GUESTS, type Guest, type Moment } from '../guests/Guest.ts';
import frame from '../picture/frame.wgsl?raw';
import type { High } from './Land.ts';
import code from './ruled.wgsl?raw';

/** how far apart the corners of what they are drawn on lie, metres: those of the finest ground ( land/format.ts ) */
const CELL = 0.5;

/** `reach`: how far from the middle they go, a whole number of metres; `strong`: how much of the ground's colour they take, 0 to 1; `fine`: ten more to a metre, and the middle ones coloured: red the one along x, blue the one along z. */
export interface Ruling { reach: number; strong: number; fine?: boolean }

export class Ruled implements Guest {

	private readonly heights: GpuBuffer;
	private readonly how: GpuBuffer;
	private readonly cells: number;

	/** `level`: the ground's height; or how high it lies at each place */
	constructor( private readonly kit: Kit, level: number | High, { reach, strong, fine = false }: Ruling ) {

		const cells = this.cells = 2 * reach / CELL, row = cells + 1;
		this.heights = kit.filled( 'ruled, heights', Float32Array.from( { length: row * row }, ( _, k ) => typeof level === 'number' ? level : level( k % row * CELL - reach, Math.floor( k / row ) * CELL - reach ) ) );
		this.how = kit.uniform( 'ruled', Float32Array.of( cells, CELL, strong, fine ? 1 : 0 ) );

	}

	stand( pass: RenderPass, { frame: uniform }: Moment ): void {

		// ( only the ground's colour is drawn over )
		const [ colours, ...others ] = GUESTS.targets, over = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } };
		this.kit.render( 'ruled', [ frame, GUEST, code ], { targets: [ { ...colours, blend: over }, ...others.map( ( t ) => ( { ...t, writeMask: 0 } ) ) ], depth: { ...GUESTS.depth, depthWriteEnabled: false } } ).set( pass, { frame: uniform, how: this.how, heights: this.heights } );
		pass.draw( this.cells ** 2 * 6 );

	}

	destroy(): void { this.heights.destroy(); this.how.destroy(); }

}
