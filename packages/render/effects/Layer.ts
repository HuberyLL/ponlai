// The nearest surface of something that is seen through, water, ice, glass: pictures of its own, written down as the
// scene's things are (render/light/writes.wgsl), so that the same light lights it. Its gloss then mirrors the sun, the sky,
// the lamps and what stands round it. What is seen through it the element adds itself (behind.wgsl), and lays both over the frame.
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type Kit, type RenderPass } from '../detail/Gpu.ts';
import type { Seen } from '../light/Light.ts';
import type { Over } from './Drawer.ts';
import { NAMES, WRITES } from './Writes.ts';
import layer from './layer.wgsl?raw';

export class Layer {

	/** how deep it lies, 0 where neither it nor the scene is; where it is not, the scene */
	depth!: GpuTexture;
	/** the light it sends to the eye, but for what is seen through it, as the mist before it leaves it: red, green, blue, and whether it is there at all */
	lit!: GpuBuffer;
	private pictures: GpuTexture[] = [];
	private seen: Seen | null = null;

	constructor( private readonly kit: Kit, private readonly label: string ) {}

	/** Its pictures by the names faces.wgsl and shown.wgsl read them with (`thingAt`, `kind`); empty before the first `draw`. */
	get told(): Bindings { return Object.fromEntries( this.pictures.map( ( picture, i ) => [ NAMES[ i ], picture ] ) ); }

	private sized( { width, height, eye }: Seen ): Seen {

		if ( this.seen?.width !== width || this.seen.height !== height || this.seen.eye !== eye ) {

			this.destroy();
			const { kit, label } = this, usage = TEXTURE.TARGET | TEXTURE.SAMPLED, size = [ width, height ];
			this.depth = kit.texture( `${ label }, depth`, 'depth32float', size, usage );
			this.lit = kit.buffer( `${ label }, lit`, width * height * 16, BUFFER.STORAGE );
			this.pictures = WRITES.targets.map( ( format, i ) => kit.texture( `${ label }, ${ NAMES[ i ] }`, format, size, usage ) );
			this.seen = { width, height, eye, depth: this.depth, told: this.told };

		}
		return this.seen!;

	}

	/** Draws it where nothing of the scene stands before it (`draws`: steps with the targets of `WRITES` and the depth `GREATER`), and lights it: its gloss alone, or its own colour too (`whole`). */
	draw( { seen, light, turn }: Over, draws: ( pass: RenderPass ) => void, { whole = false } = {} ): void {

		const { kit, label } = this, own = this.sized( seen );
		const begins = kit.render( 'a layer begins', layer, { targets: WRITES.targets.map( ( format ) => ( { format, writeMask: 0 } ) ), depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'always' } } );
		kit.submit( label, ( encoder ) => {

			const pass = encoder.beginRenderPass( { label, colorAttachments: this.pictures.map( ( picture ) => ( { view: picture.createView(), loadOp: 'clear', storeOp: 'store' } ) ), depthStencilAttachment: { view: this.depth.createView(), depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 0 } } );
			begins.set( pass, { depth: seen.depth } );
			pass.draw( 3 );
			draws( pass );
			pass.end();

		} );
		light.shade( own, this.lit, { turn, glossOnly: ! whole, alone: true } );

	}

	destroy(): void { if ( this.seen ) for ( const one of [ this.depth, this.lit, ...this.pictures ] ) one.destroy(); }

}
