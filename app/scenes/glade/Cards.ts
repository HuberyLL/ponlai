// White cards in the wood, by which it is asked for its light: they are written down as its own things write themselves, as an eye far overhead would see them, and lit as
// everything else is. Where they lie and which way they face is a fragment shader's to say.
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture } from '../../../packages/render/detail/index.ts';
import type { Light, Shining } from '../../../packages/render/light/index.ts';
import type { Given, Kernels } from '../../../packages/render/sea/index.ts';

/** How high that eye stands, metres: so high that all its ways go straight down. */
export const HIGH = 1e4;
export const NEAR = 0.05;

export class Cards {

	/** what each sends back of all the light, and of all but the sun's */
	readonly all: GpuBuffer;
	readonly round: GpuBuffer;
	private readonly card: { width: number; height: number; eye: GpuBuffer; depth: GpuTexture; front: GpuTexture; through: GpuTexture; facing: GpuTexture; kind: GpuTexture; glow: GpuTexture };

	/** So many cards from a south-west corner on over so wide a piece of ground, metres in the water's own room: x goes east, y north. `level`: about how high they lie. */
	constructor( private readonly kernels: Kernels, corner: readonly [ number, number ], side: readonly [ number, number ], many: readonly [ number, number ], level: number ) {

		const { kit } = kernels, [ width, height ] = many, half = [ side[ 0 ] / 2, side[ 1 ] / 2 ], down = HIGH - level, picture = ( label: string, format: string ) => kit.texture( `asked: ${ label }`, format, many, TEXTURE.TARGET | TEXTURE.SAMPLED ), sums = ( label: string ) => kit.buffer( label, width * height * 16, BUFFER.STORAGE );
		const eye = new Float32Array( 36 );
		// (packages/render/light/common.wgsl `Eye`; the rows go from the south, as the water's do)
		eye.set( [ corner[ 0 ] + half[ 0 ], HIGH, - corner[ 1 ] - half[ 1 ], NEAR, half[ 0 ] / down, 0, 0, width, 0, 0, half[ 1 ] / down, height, 0, - 1, 0, - 1e9 ], 16 );
		this.card = { width, height, eye: kit.uniform( 'an eye overhead', eye ), depth: picture( 'depth', 'depth32float' ), front: picture( 'front', 'rgba16float' ), through: picture( 'through', 'rgba16float' ), facing: picture( 'facing', 'rgba16float' ), kind: picture( 'kind', 'rgba8uint' ), glow: picture( 'glow', 'r32uint' ) };
		this.all = sums( 'all the light' );
		this.round = sums( 'the light from round about' );

	}

	/** `shining`: what shines on the wood now; `from`: the shader that writes the cards down, and what it binds. */
	ask( light: Light, shining: Shining, [ file, fragment ]: readonly [ string, string ], given: Given ): void {

		const { kernels, card, all, round } = this, { depth, front, through, facing, kind, glow } = card, into = [ front, through, facing, kind, glow ];
		const drawer = kernels.drawer( file, { vertex: 'all_over', fragment, targets: into.map( ( t ) => ( { format: t.format } ) ), depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'always' } } );
		kernels.work( 'cards in the wood' ).draw( {
			colorAttachments: into.map( ( t ) => ( { view: t.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [ 0, 0, 0, 0 ] } ) ), depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 0 },
		}, ( pass, set ) => {

			set( drawer, given );
			pass.draw( 3 );

		} ).go();
		// (that eye is not there: what the mist before it sends it is not the cards')
		light.shine( { ...shining, mist: null } );
		light.shade( card, all, { backdrop: false } );
		light.shade( card, round, { backdrop: false, beam: false } );
		light.shine( shining );

	}

	destroy(): void {

		const { card: { eye, depth, front, through, facing, kind, glow }, all, round } = this;
		for ( const thing of [ eye, depth, front, through, facing, kind, glow, all, round ] ) thing.destroy();

	}

}
