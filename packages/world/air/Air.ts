// The air's tables, filled anew when what they hang on has changed.
import { TEXTURE, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import frame from '../picture/frame.wgsl?raw';
import air from './air.wgsl?raw';
import around from './around.wgsl?raw';
import tables from './tables.wgsl?raw';

export class Air {

	readonly through: GpuTexture;
	readonly sky: GpuTexture;
	/** nine numbers of the sky's light and the sun's at the ground, four floats each ( around.wgsl ) */
	readonly around: GpuBuffer;
	private readonly many: GpuTexture;
	private readonly none: GpuTexture;
	private readonly kit: Kit;
	private haze = - 1;

	constructor( kit: Kit ) {

		const table = ( label: string, w: number, h: number ): GpuTexture => kit.texture( label, 'rgba16float', [ w, h ], TEXTURE.SAMPLED | TEXTURE.STORAGE );
		this.kit = kit;
		this.through = table( 'let through', 256, 64 );
		this.many = table( 'many turns', 32, 32 );
		this.sky = table( 'sky', 256, 160 );
		this.none = table( 'none', 1, 1 );
		this.around = kit.buffer( 'around', 160 );

	}

	/** `how`: what its pass is told besides. */
	take( encoder: Encoder, of: GpuBuffer, smoothly: GpuSampler, haze: number, how: object = {} ): void {

		const { kit, through, many, sky, none } = this, pass = encoder.beginComputePass( { label: 'air', ...how } ), step = ( entry: string ) => kit.compute( `air ${ entry }`, frame + air + tables, entry );
		const run = ( entry: string, table: GpuTexture, from: { through: GpuTexture; many: GpuTexture } ): void => step( entry ).run( pass, { frame: of, smoothly, table, ...from }, Math.ceil( table.width / 8 ), Math.ceil( table.height / 8 ) );
		if ( haze !== this.haze ) {

			run( 'letThrough', through, { through: none, many: none } );
			run( 'manyTurns', many, { through, many: none } );
			this.haze = haze;

		}
		run( 'fromHere', sky, { through, many } );
		kit.compute( 'around', frame + air + around ).run( pass, { frame: of, smoothly, through, sky, dome: none, around: this.around }, 1 );
		pass.end();

	}

}
