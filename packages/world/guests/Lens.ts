// A lens that is open: what lies nearer or farther than what is sharp spreads over the discs that the opening makes of its points. It is laid
// over the lit picture before many are gathered into one, so its grain goes with theirs. A page that has a camera with such a lens pushes it
// behind all other guests; closed, it costs nothing.
import type { GpuBuffer, Kit } from '../../render/detail/index.ts';
import frame from '../picture/frame.wgsl?raw';
import type { Guest, Lit } from './Guest.ts';
import code from './lens.wgsl?raw';

/** the widest disc, in parts of the picture's height, half across */
const MOST = 0.035;

export class Lens implements Guest {

	/** what is sharp, metres along the view, and how wide the lens is open, metres across: 0, and all is sharp */
	focus = Infinity;
	opening = 0;
	private readonly how: GpuBuffer;
	private spread: GpuBuffer | null = null;

	constructor( private readonly kit: Kit ) { this.how = kit.uniform( 'lens', new Float32Array( 4 ) ); }

	upon( { sum, seen: { width, height, depth }, frame: uniform }: Lit ): void {

		if ( this.opening <= 0 ) return;
		const { kit } = this, size = width * height * 16, over = [ Math.ceil( width / 8 ), Math.ceil( height / 8 ) ] as const;
		if ( this.spread?.size !== size ) { this.spread?.destroy(); this.spread = kit.buffer( 'lens, spread', size ); }
		kit.device.queue.writeBuffer( this.how, 0, Float32Array.of( 1 / this.focus, this.opening / 2, MOST * height, 0 ) );
		const lies = { frame: uniform, how: this.how, fronts: depth, sum, spread: this.spread };
		kit.computing( 'lens', ( pass ) => {

			kit.compute( 'lens', [ frame, code ], 'spreads' ).run( pass, lies, ...over );
			kit.compute( 'lens', [ frame, code ], 'lays' ).run( pass, lies, ...over );

		} );

	}

	destroy(): void { this.how.destroy(); this.spread?.destroy(); }

}
