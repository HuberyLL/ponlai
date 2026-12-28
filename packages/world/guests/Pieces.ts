// Draws what is large enough to show its shape of all that happens ( Happens.ts ): clods that fly, stones, chips, leaves, and the
// logs of a fire. The effects say where each copy is ( render/effects/Effects.ts `copies` ), the shapes are numbers ( Shapes.ts ).
import { BUFFER, type Bindings, type GpuBuffer, type GpuTexture, type Kit, type RenderPass, type RenderStep } from '../../render/detail/index.ts';
import type { Copies } from '../../render/effects/index.ts';
import type { Vec } from '../../render/light/index.ts';
import common from '../../render/light/common.wgsl?raw';
import { CAST_DEPTH, GUESTS } from './Guest.ts';
import { NAMES, normalsOf, solidsOf, type Name } from './Shapes.ts';
import painted from './pieces.wgsl?raw';
import writes from './writes.wgsl?raw';

const CODE = [ common, writes, painted ];

export class Pieces {

	/** which meshes have the shape that is asked for by a name, and how far they go from their middle, as the effects want to know it */
	readonly shapes: Record<Name, { meshes: number[]; half: Vec }>;
	private readonly corners: GpuBuffer;
	private readonly index: GpuBuffer;
	private readonly meshes: { first: number; count: number; base: number }[] = [];
	private readonly standing: RenderStep;
	private readonly casting: RenderStep;

	constructor( kit: Kit ) {

		const corners: number[] = [], index: number[] = [];
		this.shapes = Object.fromEntries( NAMES.map( ( name, what ) => {

			const solids = solidsOf( name ), meshes = solids.map( ( solid ) => {

				const base = corners.length / 8, faces = normalsOf( solid );
				this.meshes.push( { first: index.length, count: solid.faces.length, base } );
				index.push( ...solid.faces );
				solid.at.forEach( ( p, k ) => corners.push( ...p, what, ...faces[ k ], 0 ) );
				return this.meshes.length - 1;

			} );
			return [ name, { meshes, half: [ 0, 1, 2 ].map( ( a ) => solids.reduce( ( sum, s ) => sum + s.half[ a ] / solids.length, 0 ) ) as unknown as Vec } ];

		} ) ) as Pieces[ 'shapes' ];
		this.corners = kit.filled( 'pieces, corners', Float32Array.from( corners ) );
		this.index = kit.filled( 'pieces, index', Uint32Array.from( index ), BUFFER.INDEX );
		this.standing = kit.render( 'pieces', CODE, { targets: GUESTS.targets, depth: GUESTS.depth, primitive: { cullMode: 'none' } } );
		this.casting = kit.render( 'pieces, cast', CODE, { vertex: 'vs_cast', fragment: null, depth: CAST_DEPTH, primitive: { cullMode: 'none' } } );

	}

	/** Among all that stands. `burns`: the light of glowing wood, the second it is, and half of how wide `soil` is, the colour of the ground, of which a clod is made. */
	stand( pass: RenderPass, copies: Copies, eye: GpuBuffer, burns: GpuBuffer, soil: GpuTexture ): void { this.draw( this.standing, pass, copies, { eye, burns, soil } ); }

	/** As the sun sees them. */
	cast( pass: RenderPass, copies: Copies, toClip: GpuBuffer ): void { this.draw( this.casting, pass, copies, { toClip } ); }

	private draw( step: RenderStep, pass: RenderPass, { instances, draws }: Copies, bindings: Bindings ): void {

		if ( draws.length === 0 ) return;
		step.set( pass, { corners: this.corners, rows: instances, ...bindings } );
		pass.setIndexBuffer( this.index, 'uint32' );
		for ( const { mesh, first, count } of draws ) { const m = this.meshes[ mesh ]; pass.drawIndexed( m.count, count, m.first, m.base, first ); }

	}

	destroy(): void { for ( const one of [ this.corners, this.index ] ) one.destroy(); }

}
