// A picture in between the last two that were drawn, for a page that shows twice as many as the graphics card draws.
//
// Every pixel of a drawn picture knows how far off it lies and how far what it shows has gone, so it can be told where that is at any moment
// between the two. Both pictures are sown there, the nearest wins, and each pixel of the new picture is fetched from both along the way it
// has come ( between.wgsl ). This is the way of FSR 3's frame interpolation ( GPUOpen, `ffx_frameinterpolation` ): half of the motion
// splatted, what is hidden in one picture taken from the other. Two things differ. The older picture is sown too, by the eye's own way, so that what
// is only seen there needs no guess; and no flow of colours is looked for, since everything here tells how far it goes.
//
// What has no way of its own, such as what is mirrored in water or drifts as smoke, is laid together from both as it is.
import { TEXTURE, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import type { Matrix } from '../maths.ts';
import between from './between.wgsl?raw';
import frame from './frame.wgsl?raw';

/** What a drawn picture leaves for it: how deep all of it lies, how far it has gone, and the picture itself. */
export interface Left { front: GpuTexture; moves: GpuTexture; shown: GpuTexture }

const CODE = [ frame, between ];

export class Between {

	private field: GpuBuffer | null = null;
	private own: { ways: GpuTexture; seen: GpuTexture; picture: GpuTexture } | null = null;
	private readonly smoothly: GpuSampler;

	constructor( private readonly kit: Kit ) {

		this.smoothly = kit.sampler( 'between', true );

	}

	/**
	 * The picture at `share` of the way from the older one to the newer. `uniform`: what the newer was drawn by ( frame.wgsl ), whose last picture is the older;
	 * `mid`: from the world into the picture in between, `back`: from the older, with its shift, into the world; `goesOn`: how long the step to the newer is beside the one before it.
	 * It is the same texture each time.
	 */
	make( uniform: GpuBuffer, older: Left, newer: Left, { mid, back, near, share, goesOn }: { mid: Matrix; back: Matrix; near: number; share: number; goesOn: number }, writes?: object ): GpuTexture {

		const { kit, smoothly } = this, { width, height } = newer.front, { width: wide, height: high } = newer.shown, { ways, seen, picture } = this.sized( width, height, wide, high ), field = this.field!;
		const halfway = kit.uniform( 'halfway', Float32Array.of( ...mid, ...back, share, goesOn, near, 0 ) ), groups = [ Math.ceil( width / 8 ), Math.ceil( height / 8 ) ] as const;
		const lies = { frame: uniform, halfway, fronts: newer.front, moves: newer.moves, fronts_older: older.front, moves_older: older.moves, smoothly };
		kit.submit( 'between', ( encoder ) => {

			encoder.clearBuffer( field );
			const pass = encoder.beginComputePass( { label: 'between', ...writes } );
			for ( const OLDER of [ 0, 1 ] ) kit.compute( 'between, sow', CODE, 'sow', { OLDER } ).run( pass, { ...lies, sown: field }, ...groups );
			kit.compute( 'between, lay', CODE, 'lay' ).run( pass, { ...lies, field, ways_out: ways, seen_out: seen }, ...groups );
			kit.compute( 'between, paint', CODE, 'paint' ).run( pass, { ...lies, ways, seen, older: older.shown, newer: newer.shown, between: picture }, Math.ceil( wide / 8 ), Math.ceil( high / 8 ) );
			pass.end();

		} );
		halfway.destroy();
		return picture;

	}

	private sized( width: number, height: number, wide: number, high: number ): NonNullable<Between[ 'own' ]> {

		const { kit, own } = this;
		if ( own && own.ways.width === width && own.ways.height === height && own.picture.width === wide && own.picture.height === high ) return own;
		if ( own ) for ( const one of Object.values( own ) ) one.destroy();
		this.field = kit.roomy( this.field ?? kit.buffer( 'between', 4 ), width * height * 4 );
		return this.own = {
			ways: kit.texture( 'between, ways', 'rgba16float', [ width, height ] ), seen: kit.texture( 'between, seen', 'rgba8unorm', [ width, height ] ),
			picture: kit.texture( 'between', 'rgba8unorm', [ wide, high ], TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC ),
		};

	}

}
