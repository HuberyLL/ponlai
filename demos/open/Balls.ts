// Three balls on the ground before the eye, chalk, wet stone and a leaf's green: the plainest guests of the world ( packages/world/guests/ ), to look at the
// light by. `world.html?balls`.
import { BUFFER, type GpuBuffer, type Kit, type RenderPass } from '../../packages/render/detail/index.ts';
import { CAST_DEPTH, GUEST, GUESTS, type Guest, type Moment, type OpenWorld, type Rod } from '../../packages/world/index.ts';
import frame from '../../packages/world/picture/frame.wgsl?raw';
import code from './balls.wgsl?raw';

/** how far before the eye they lie, how far apart, and how large they are, metres */
const BEFORE = 5, APART = 1.3, LARGE = 0.45;
/** corners of a ball, as balls.wgsl counts them */
const CORNERS = 48 * 24 * 6;

export class Balls implements Guest {

	private readonly balls: GpuBuffer;
	private at: [ number, number, number ][] | null = null;

	constructor( private readonly kit: Kit, private readonly world: OpenWorld ) {

		this.balls = kit.buffer( 'balls', 3 * 32, BUFFER.UNIFORM | BUFFER.COPY_DST );

	}

	/** They stay where the eye first saw them. */
	find( { still: { eye, toward } }: Moment ): void {

		const flat = Math.hypot( toward[ 0 ], toward[ 2 ] ) || 1, [ x, z ] = [ toward[ 0 ] / flat, toward[ 2 ] / flat ], what = this.world.around?.known( 8 + 64, 1, 1 ) ?? 0;
		// ( and lie on the ground as finely as it is there by now )
		const lie = this.at?.map( ( p ): [ number, number ] => [ p[ 0 ], p[ 2 ] ] ) ?? [ - 1, 0, 1 ].map( ( k ): [ number, number ] => [ eye[ 0 ] + x * BEFORE - z * k * APART, eye[ 2 ] + z * BEFORE + x * k * APART ] ), high = lie.map( ( [ a, b ] ) => this.world.tiles.highAt( a, b ) );
		if ( high.some( ( h ) => h === null || h === undefined ) ) return;
		this.at = lie.map( ( [ a, b ], k ) => [ a, high[ k ]! + LARGE, b ] );
		const looks = [ [ 0.8, 0.9 ], [ 0.08, 0.12 ], [ 0.3, 0.5 ] ];
		this.kit.device.queue.writeBuffer( this.balls, 0, Float32Array.from( this.at.flatMap( ( p, k ) => [ ...p, LARGE, ...looks[ k ], what, k ] ) ) );

	}

	stand( pass: RenderPass, { frame: uniform }: Moment ): void {

		if ( ! this.at ) return;
		this.kit.render( 'balls', [ frame, GUEST, code ], { targets: GUESTS.targets, depth: GUESTS.depth, primitive: { cullMode: 'none' } } ).set( pass, { frame: uniform, balls: this.balls } );
		pass.draw( CORNERS, 3 );

	}

	cast( pass: RenderPass, { toClip }: { toClip: GpuBuffer } ): void {

		this.kit.render( 'balls, cast', [ frame, GUEST, code ], { vertex: 'vs_cast', fragment: null, depth: CAST_DEPTH, primitive: { cullMode: 'none' } } ).set( pass, { toClip, balls: this.balls } );
		pass.draw( CORNERS, 3 );

	}

	round(): readonly { at: [ number, number, number ]; far: number }[] { return ( this.at ?? [] ).map( ( at ) => ( { at, far: LARGE } ) ); }

	bulk(): readonly { rods: readonly Rod[] }[] { return ( this.at ?? [] ).map( ( at ) => ( { rods: [ { a: at, b: at, thick: LARGE } ] } ) ); }

	destroy(): void { this.balls.destroy(); }

}
