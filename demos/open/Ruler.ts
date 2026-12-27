// Measures how steady the pictures of a world are, for a tool: how much of each differs from the last one though nothing has moved
// there but the eye.
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture, type Kit } from '../../packages/render/detail/index.ts';
import { viewFrom, type Sight } from '../../packages/world/index.ts';
import ruler from './ruler.wgsl?raw';

/** a leap counts from so many of a screen's 255 steps on ( ruler.wgsl `STEPS` ) */
export const STEPS = [ 2, 4, 8, 16, 32 ];

type Eye = ReturnType<typeof viewFrom>;

export class Ruler {

	private readonly kit: Kit;
	private readonly size: readonly [ number, number ];
	private readonly numbers: GpuBuffer;
	private readonly sum: GpuBuffer;
	private readonly before: GpuBuffer;
	private readonly most: GpuBuffer;
	private readonly counts: GpuBuffer;
	readonly map: GpuTexture;
	private last: Eye | null = null;

	constructor( kit: Kit, width: number, height: number ) {

		this.kit = kit;
		this.size = [ width, height ];
		this.numbers = kit.buffer( 'ruler', 160, BUFFER.UNIFORM | BUFFER.COPY_DST );
		[ this.sum, this.before ] = [ 'ruler sum', 'ruler before' ].map( ( name ) => kit.buffer( name, width * height * 16 ) );
		this.most = kit.buffer( 'ruler most', width * height * 8 );
		this.counts = kit.buffer( 'ruler counts', 64 );
		this.map = kit.texture( 'ruler map', 'rgba8unorm', [ width, height ], TEXTURE.STORAGE | TEXTURE.COPY_SRC );

	}

	private run( entry: string, more: Record<string, GpuBuffer | GpuTexture> ): void {

		const [ width, height ] = this.size;
		this.kit.computing( `ruler ${ entry }`, ( pass ) => this.kit.compute( `ruler ${ entry }`, ruler, entry ).run( pass, { ruler: this.numbers, sum: this.sum, before: this.before, most: this.most, counts: this.counts, map: this.map, ...more }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );

	}

	/** Adds one picture to those that make a stop, `of` them in all. `shown` holds light, `gain` is what it is multiplied by. */
	gather( shown: GpuTexture, gain: number, of: number ): void {

		this.kit.device.queue.writeBuffer( this.numbers, 128, Float32Array.of( ...this.size, 0, 0, gain, of, 0, 0 ) );
		this.run( 'gather', { shown } );

	}

	/** What was gathered against the last stop: the share of what both saw that has leapt by more than each of STEPS, in hundredths; null at the first. */
	async compare( look: Sight, depths: GpuTexture, far = 6 ): Promise<number[] | null> {

		const { kit, size: [ width, height ], last } = this, view = viewFrom( look.eye, look.turn, look.lift, look.angle, width, height );
		kit.device.queue.writeBuffer( this.numbers, 0, Float32Array.of( ...view.back, ...( last ?? view ).clip, width, height, depths.width, depths.height, 1, 1, far, last ? 1 : 0 ) );
		kit.submit( 'ruler clear', ( encoder ) => encoder.clearBuffer( this.counts ) );
		this.run( 'compare', { depths } );
		this.run( 'keep', {} );
		this.last = view;
		if ( ! last ) return null;
		const n = new Uint32Array( await kit.read( this.counts ) );
		return STEPS.map( ( _, k ) => 100 * n[ k + 1 ] / Math.max( 1, n[ 0 ] ) );

	}

	/** Where the largest leaps were, as a picture: white from 48 of 255 on. */
	draw(): GpuTexture {

		this.run( 'draw', {} );
		return this.map;

	}

	destroy(): void {

		for ( const b of [ this.numbers, this.sum, this.before, this.most, this.counts, this.map ] ) b.destroy();

	}

}
