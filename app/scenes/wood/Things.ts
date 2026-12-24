// The wood seen by a camera: one drawing of everything into what each pixel shows, without light.
import { TEXTURE, along, cross, unit, type GpuBuffer, type GpuTexture, type Kit, type Plane, type RenderStep, type Vec } from '../../../packages/render/light/index.ts';
import type { DrawList, Place, PlaceView } from './Place.ts';
import common from '../../../packages/render/light/common.wgsl?raw';
import wood from './wood.wgsl?raw';
import flame from './flame.wgsl?raw';
import addflames from './addflames.wgsl?raw';

const NEAR = 0.05;

export class Things {

	readonly depth: GpuTexture;
	readonly front: GpuTexture;
	readonly through: GpuTexture;
	readonly facing: GpuTexture;
	readonly kind: GpuTexture;
	readonly eye: GpuBuffer;
	private readonly step: RenderStep;
	private readonly numbers = new Float32Array( 36 );
	private seen: DrawList | null = null;
	private readonly flames: { list: DrawList; sends: GpuBuffer; picture: GpuTexture } | null;

	constructor( private readonly kit: Kit, private readonly place: Place, readonly width: number, readonly height: number ) {

		const usage = TEXTURE.TARGET | TEXTURE.SAMPLED, size = [ width, height ];
		this.depth = kit.texture( 'things depth', 'depth32float', size, usage );
		this.front = kit.texture( 'things front', 'rgba16float', size, usage );
		this.through = kit.texture( 'things through', 'rgba16float', size, usage );
		this.facing = kit.texture( 'things facing', 'rgba16float', size, usage );
		this.kind = kit.texture( 'things kind', 'rg8uint', size, usage );
		this.eye = kit.uniform( 'eye', this.numbers );
		this.step = kit.render( 'things', common + place.sway.code + wood, {
			buffers: place.layout, primitive: { cullMode: 'none' },
			targets: [ this.front, this.through, this.facing, this.kind ].map( ( t ) => ( { format: t.format } ) ),
			depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' },
		} );
		const flames = place.flames();
		this.flames = flames && { list: flames.list, sends: kit.uniform( 'what a flame sends', Float32Array.from( [ ...flames.sends, 0 ] ) ), picture: kit.texture( 'flames', 'rgba16float', size, usage ) };

	}

	/** Stands the camera; what lies outside its picture is left out from here on. */
	look( view: PlaceView ): void {

		const { width, height, numbers } = this, ahead = unit( along( view.target, view.eye, - 1 ) ), side = unit( cross( ahead, [ 0, 1, 0 ] ) ), up = cross( side, ahead );
		const t = Math.tan( view.fov * Math.PI / 360 ), a = t * width / height, e = view.eye, at = ( d: Vec ) => - ( d[ 0 ] * e[ 0 ] + d[ 1 ] * e[ 1 ] + d[ 2 ] * e[ 2 ] );
		// (depth runs from 1 at the near plane to 0 without end: the floats lie densest far away)
		numbers.set( [ side[ 0 ] / a, up[ 0 ] / t, 0, ahead[ 0 ], side[ 1 ] / a, up[ 1 ] / t, 0, ahead[ 1 ], side[ 2 ] / a, up[ 2 ] / t, 0, ahead[ 2 ], at( side ) / a, at( up ) / t, NEAR, at( ahead ) ], 0 );
		numbers.set( [ ...e, NEAR, ...side.map( ( s ) => s * a ), width, ...up.map( ( s ) => s * t ), height, ...ahead, 0 ], 16 );
		const planes: Plane[] = [ [ ...ahead, at( ahead ) ] ];
		for ( const [ axis, half ] of [ [ side, a ], [ up, t ] ] as const ) for ( const s of [ - 1, 1 ] ) {

			// (a hair wider than the picture, for the shifts of its frames)
			const n = unit( along( [ axis[ 0 ] * s, axis[ 1 ] * s, axis[ 2 ] * s ], ahead, half * 1.01 ) );
			planes.push( [ ...n, at( n ) ] );

		}
		this.seen?.instances.destroy();
		this.seen = this.place.list( 'seen by the camera', planes, [ 'low', 'high', 'ground' ] );

	}

	/** Draws the frame, its picture shifted by so many pixels. */
	draw( shiftX = 0, shiftY = 0 ): void {

		const { kit, numbers } = this;
		numbers.set( [ 2 * shiftX / this.width, 2 * shiftY / this.height, shiftX, shiftY ], 32 );
		kit.device.queue.writeBuffer( this.eye, 0, numbers );
		kit.submit( 'things', ( encoder ) => {

			const clear = { r: 0, g: 0, b: 0, a: 0 };
			const pass = encoder.beginRenderPass( {
				label: 'things',
				colorAttachments: [ this.front, this.through, this.facing, this.kind ].map( ( t ) => ( { view: t.createView(), loadOp: 'clear', storeOp: 'store', clearValue: clear } ) ),
				depthStencilAttachment: { view: this.depth.createView(), depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 0 },
			} );
			this.step.set( pass, { eye: this.eye, materials: this.place.materials, ...this.place.sway.bindings } );
			this.place.draw( pass, this.seen! );
			pass.end();

		} );

	}

	/** Adds the flames of the frame just drawn to a picture's sum. */
	addFlames( sum: GpuBuffer ): void {

		const { kit, flames, place, width, height } = this;
		if ( ! flames ) return;
		const adding = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } };
		const step = kit.render( 'flames', common + flame, { buffers: place.layout, primitive: { cullMode: 'none' }, targets: [ { format: 'rgba16float', blend: adding } ], depth: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'greater' } } );
		kit.submit( 'flames', ( encoder ) => {

			const pass = encoder.beginRenderPass( { label: 'flames', colorAttachments: [ { view: flames.picture.createView(), loadOp: 'clear', storeOp: 'store' } ], depthStencilAttachment: { view: this.depth.createView(), depthReadOnly: true } } );
			step.set( pass, { eye: this.eye, sends: flames.sends } );
			place.draw( pass, flames.list );
			pass.end();

		} );
		kit.computing( 'flames added', ( pass ) => kit.compute( 'flames added', addflames ).run( pass, { flames: flames.picture, sum }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );

	}

	destroy(): void {

		if ( this.flames ) for ( const one of [ this.flames.list.instances, this.flames.sends, this.flames.picture ] ) one.destroy();
		for ( const t of [ this.depth, this.front, this.through, this.facing, this.kind ] ) t.destroy();
		this.eye.destroy();
		this.seen?.instances.destroy();

	}

	get triangles(): number {

		return this.seen?.triangles ?? 0;

	}

}
