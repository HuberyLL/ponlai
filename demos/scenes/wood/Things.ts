// The wood seen by a camera: one drawing of everything into what each pixel shows, without light.
import { TEXTURE, type Beneath, type Bindings, type GpuBuffer, type GpuTexture, type Kit, type RenderPass, type RenderStep } from '../../../packages/render/detail/index.ts';
import { EVERYTHING, along, cross, unit, type Plane, type Vec } from '../../../packages/render/light/index.ts';
import type { DrawList, Place, PlaceView } from './Place.ts';
import { Sight, type Look } from './Sight.ts';
import common from '../../../packages/render/light/common.wgsl?raw';
import mistCode from '../../../packages/render/light/mist.wgsl?raw';
import volume from '../../../packages/render/light/volume.wgsl?raw';
import writes from '../../../packages/render/light/writes.wgsl?raw';
import rain from '../../../packages/render/light/rain.wgsl?raw';
import weather from './weather.wgsl?raw';
import worn from '../../../packages/render/effects/worn.wgsl?raw';
import straight from './straight.wgsl?raw';
import wood from './wood.wgsl?raw';
import format from '../../../packages/render/detail/format.wgsl?raw';
import packed from '../../../packages/render/detail/packed.wgsl?raw';
import finely from './finely.wgsl?raw';
import sight from './sight.wgsl?raw';
import flame from './flame.wgsl?raw';
import addflames from './addflames.wgsl?raw';

const NEAR = 0.05;
/** Lower than anything. */
const BOTTOM = - 1e9;
/** So far beside a straight line to the eye may lie what is seen bent in a pool, metres. */
const BENDS = 0.5;

export class Things {

	readonly depth: GpuTexture;
	readonly front: GpuTexture;
	readonly through: GpuTexture;
	readonly facing: GpuTexture;
	readonly kind: GpuTexture;
	readonly glow: GpuTexture;
	readonly eye: GpuBuffer;
	private readonly step: RenderStep;
	private readonly numbers = new Float32Array( 36 );
	/** how wide a pixel of the picture that is shown is, over one of this: the skins are read as finely as that one can show */
	fineness = 1;
	private seen: DrawList | null = null;
	/** most of it, where the place is cut for the detail system and all heights are shown */
	private sight: Sight | null = null;
	private fine: Omit<Look, 'toClip'> | null = null;
	private readonly painting: RenderStep;
	/** the flames alone, before they are added; made when any burn */
	private flames: GpuTexture | null = null;

	/** `how` they are seen: a shader file with the functions of straight.wgsl. */
	constructor( private readonly kit: Kit, private readonly place: Place, readonly width: number, readonly height: number, private readonly how: string = straight ) {

		const usage = TEXTURE.TARGET | TEXTURE.SAMPLED, size = [ width, height ];
		this.depth = kit.texture( 'things depth', 'depth32float', size, usage );
		this.front = kit.texture( 'things front', 'rgba16float', size, usage );
		this.through = kit.texture( 'things through', 'rgba16float', size, usage );
		this.facing = kit.texture( 'things facing', 'rgba16float', size, usage );
		this.kind = kit.texture( 'things kind', 'rgba8uint', size, usage );
		this.glow = kit.texture( 'things glow', 'r32uint', size, usage );
		this.eye = kit.uniform( 'eye', this.numbers );
		const code = [ common, volume, writes, place.sway.code, rain, weather, worn, how, wood ], targets = this.shown.map( ( t ) => ( { format: t.format } ) );
		this.step = kit.render( 'things', code, { buffers: [ ...place.seenLayout ], primitive: { cullMode: 'none' }, targets, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } );
		this.painting = kit.render( 'things, pixel by pixel', [ ...code, format, packed, finely, sight ], { vertex: 'whole', fragment: 'asked', targets, depth: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'always' } } );

	}

	/** What each pixel shows, as the pass writes it. */
	private get shown(): GpuTexture[] {

		return [ this.front, this.through, this.facing, this.kind, this.glow ];

	}

	/** The same as the light asks for it (Light.ts `Seen`). */
	get told(): Bindings { return { front: this.front, through: this.through, facing: this.facing, kind: this.kind, glowing: this.glow }; }

	/** Stands the camera; what lies outside its picture is left out from here on. `above`: a height under which nothing is shown, and `beneath`: how high what is shown lies at the most; `head`: -1 stands it on its head. */
	look( view: PlaceView, { above = BOTTOM, beneath, head = 1 }: { above?: number; beneath?: Beneath; head?: 1 | - 1 } = {} ): void {

		const { width, height, numbers } = this, ahead = unit( along( view.target, view.eye, - 1 ) ), side = unit( cross( ahead, [ 0, 1, 0 ] ) ), up = cross( side, ahead ).map( ( c ) => c * head ) as unknown as Vec;
		const t = Math.tan( view.fov * Math.PI / 360 ), a = t * width / height, e = view.eye, at = ( d: Vec ) => - ( d[ 0 ] * e[ 0 ] + d[ 1 ] * e[ 1 ] + d[ 2 ] * e[ 2 ] );
		// (depth runs from 1 at the near plane to 0 without end: the floats lie densest far away)
		numbers.set( [ side[ 0 ] / a, up[ 0 ] / t, 0, ahead[ 0 ], side[ 1 ] / a, up[ 1 ] / t, 0, ahead[ 1 ], side[ 2 ] / a, up[ 2 ] / t, 0, ahead[ 2 ], at( side ) / a, at( up ) / t, NEAR, at( ahead ) ], 0 );
		numbers.set( [ ...e, NEAR, ...side.map( ( s ) => s * a ), width, ...up.map( ( s ) => s * t ), height, ...ahead, above ], 16 );
		const { place: { fine } } = this, bends = this.how !== straight, beside = bends ? BENDS : 0;
		const planes: Plane[] = [ [ ...ahead, at( ahead ) ] ];
		for ( const [ axis, half ] of [ [ side, a ], [ up, t ] ] as const ) for ( const s of [ - 1, 1 ] ) {

			// (a hair wider than the picture, for the shifts of its frames)
			const n = unit( along( [ axis[ 0 ] * s, axis[ 1 ] * s, axis[ 2 ] * s ], ahead, half * 1.01 ) );
			planes.push( [ ...n, at( n ) + beside ] );

		}
		this.kit.device.queue.writeBuffer( this.eye, 0, numbers );
		if ( above > BOTTOM ) planes.push( [ 0, 1, 0, - above ] );
		this.fine = fine ? { eye: e, planes, near: NEAR, high: t, wide: a, beneath } : null;
		if ( fine ) this.sight ??= new Sight( fine, this.place, width, height, { how: this.how, eye: this.eye, leaves: bends || above > BOTTOM, bends } );
		this.seen = this.place.list( planes, EVERYTHING, this.fine ? 'left' : undefined, 'eye' );

	}

	/** Where the camera brings a place in the picture, without the frame's shift, column by column. */
	get toClip(): Float32Array { return this.numbers.slice( 0, 16 ); }

	/** Draws the frame, its picture shifted by so many pixels; `more`: what else is there just now; `own`: draws what brings its own shaders into the same pictures (writes.wgsl). */
	draw( shiftX = 0, shiftY = 0, more: readonly Pick<DrawList, 'instances' | 'draws'>[] = [], own?: ( pass: RenderPass ) => void ): void {

		const { kit, numbers, place, sight, fine } = this;
		numbers.set( [ 2 * shiftX / this.width, 2 * shiftY / this.height, this.fineness, 0 ], 32 );
		kit.device.queue.writeBuffer( this.eye, 0, numbers );
		kit.submit( 'things', ( encoder ) => {

			const clear = { r: 0, g: 0, b: 0, a: 0 }, drawn = sight && fine;
			if ( drawn ) sight.draw( encoder, this.depth, { ...fine, toClip: Array.from( { length: 16 }, ( _, k ) => numbers[ k ] + ( k % 4 < 2 ? numbers[ 32 + k % 4 ] * numbers[ k - k % 4 + 3 ] : 0 ) ) } );
			const pass = encoder.beginRenderPass( {
				label: 'things',
				colorAttachments: this.shown.map( ( t ) => ( { view: t.createView(), loadOp: 'clear', storeOp: 'store', clearValue: clear } ) ),
				depthStencilAttachment: { view: this.depth.createView(), depthLoadOp: drawn ? 'load' : 'clear', depthStoreOp: 'store', depthClearValue: 0 },
			} );
			const bindings = { eye: this.eye, materials: place.materials, ...place.paints, ...place.sway.bindings, ...place.weather.bindings };
			if ( drawn ) {

				this.painting.set( pass, { ...bindings, ...sight.bindings, shown: place.shining4 } );
				pass.draw( 3 );

			}
			this.step.set( pass, bindings );
			for ( const list of [ this.seen!, ...more ] ) place.draw( pass, list, true );
			own?.( pass );
			pass.end();

		} );

	}

	/** Adds the flames of the frame just drawn to a picture's sum; `mist`: what is before them (mist.wgsl). */
	addFlames( sum: GpuBuffer, mist: Bindings ): void {

		const { kit, place, width, height } = this, list = place.flames();
		if ( ! list ) return;
		const picture = this.flames ??= kit.texture( 'flames', 'rgba16float', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED ), adding = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } };
		const step = kit.render( 'flames', common + mistCode + flame, { buffers: [ ...place.seenLayout ], primitive: { cullMode: 'none' }, targets: [ { format: 'rgba16float', blend: adding } ], depth: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'greater' } } );
		kit.submit( 'flames', ( encoder ) => {

			const pass = encoder.beginRenderPass( { label: 'flames', colorAttachments: [ { view: picture.createView(), loadOp: 'clear', storeOp: 'store' } ], depthStencilAttachment: { view: this.depth.createView(), depthReadOnly: true } } );
			step.set( pass, { eye: this.eye, dance: place.dance, ...mist } );
			place.draw( pass, list, true );
			pass.end();

		} );
		kit.computing( 'flames added', ( pass ) => kit.compute( 'flames added', addflames ).run( pass, { flames: picture, sum }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );

	}

	destroy(): void {

		this.flames?.destroy();
		this.sight?.destroy();
		for ( const t of [ this.depth, ...this.shown ] ) t.destroy();
		this.eye.destroy();

	}

	/** How much the detail system drew of the last picture; an error where it had no room for it. */
	async count(): Promise<{ blocks: number; places: number; triangles: number } | undefined> { return this.sight?.count(); }

	get triangles(): number {

		return this.seen?.triangles ?? 0;

	}

}
