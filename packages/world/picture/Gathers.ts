// How the pictures, each shifted by a part of a pixel, become one that is steady and has no steps: by the upscaler, or for a tool by the
// plain mean that the upscaler is measured against. Both take the same of a drawn picture: its light, its depth, and how far what is there has gone.
import { TEXTURE, type Bindings, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import { halton, type Vec } from '../maths.ts';
import back from './back.wgsl?raw';
import frame from './frame.wgsl?raw';
import soft from './soft.wgsl?raw';
import truth from './truth.wgsl?raw';
import went from './went.wgsl?raw';

/** An upscaler that makes its passes itself ( render/post/fsr3/Alone.ts ): `inputs` are written before it runs, `output` holds what comes of them. */
export interface Upscales {
	/** ( both are others after `resize` ) */
	readonly inputs: { colour: object; depth: object; moved: object };
	readonly output: object;
	/** Hands back how far to shift the next picture, in its own pixels, right and up. */
	begin( view: { eye: readonly number[]; target: readonly number[]; fov: number; near: number }, time: number, step: number ): [ x: number, y: number ];
	reset(): void;
	run(): void;
	/** Takes other sizes, and forgets the pictures before. */
	resize( drawn: Size, shown: Size ): void;
}
interface Size { width: number; height: number }
interface Seen { eye: Vec; toward: Vec; angle: number; near: number }
export type MakesUpscaler = ( drawn: Size, shown: Size ) => Upscales;

export interface Gathers {
	/** Before a picture is drawn: how far to shift it, in parts of it. */
	begin( drawn: Size, shown: Size, seen: Seen, time: number, step: number ): [ number, number ];
	/** Gathers what was drawn into `gathered`, as large as it is shown. */
	run( lies: Bindings, gathered: GpuTexture ): void;
	/** All that was gathered is forgotten. */
	jump(): void;
}
const same = ( a: Size, b: Size ): boolean => a.width === b.width && a.height === b.height;

/** The upscaler, at the size that is drawn just now. */
export class Upscaled implements Gathers {

	private one: { by: Upscales; drawn: Size; shown: Size } | null = null;

	constructor( private readonly kit: Kit, private readonly make: MakesUpscaler ) {}

	begin( drawn: Size, shown: Size, { eye, toward, angle, near }: Seen, time: number, step: number ): [ number, number ] {

		if ( ! this.one || ! same( this.one.drawn, drawn ) || ! same( this.one.shown, shown ) ) {

			const by = this.one?.by;
			by?.resize( drawn, shown );
			this.one = { by: by ?? this.make( drawn, shown ), drawn, shown };

		}
		const [ x, y ] = this.one.by.begin( { eye, target: eye.map( ( v, k ) => v + toward[ k ] ), fov: angle, near }, time, step );
		return [ x / drawn.width, y / drawn.height ];

	}

	jump(): void { this.one?.by.reset(); }

	run( lies: Bindings, gathered: GpuTexture ): void {

		const { kit } = this, { by: { inputs, output }, drawn: { width, height }, shown } = this.one!;
		kit.computing( 'went', ( pass ) => kit.compute( 'went', [ frame, soft, went ] ).run( pass, { ...lies, colour: inputs.colour as GpuTexture, ahead: inputs.depth as GpuTexture, went: inputs.moved as GpuTexture }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );
		kit.others( 'upscaler', () => this.one!.by.run() );
		kit.computing( 'back', ( pass ) => kit.compute( 'back', [ frame, soft, back ] ).run( pass, { ...lies, upscaled: output as GpuTexture, gathered }, Math.ceil( shown.width / 8 ), Math.ceil( shown.height / 8 ) ) );

	}

}

/** The plain mean of all pictures since it began, while nothing in them moves but their shift ( truth.wgsl ). */
export class Mean implements Gathers {

	/** how many pictures it is the mean of */
	count = 0;
	private kept: GpuTexture[] = [];

	constructor( private readonly kit: Kit ) {}

	begin( { width, height }: Size, shown: Size ): [ number, number ] {

		if ( ! this.kept[ 0 ] || ! same( this.kept[ 0 ], shown ) ) {

			for ( const one of this.kept ) one.destroy();
			this.kept = [ 0, 1 ].map( ( k ) => this.kit.texture( `mean ${ k }`, 'rgba16float', [ shown.width, shown.height ], TEXTURE.SAMPLED | TEXTURE.STORAGE ) );
			this.count = 0;

		}
		const k = this.count + 1;
		return [ ( halton( k, 2 ) - 0.5 ) / width, ( halton( k, 3 ) - 0.5 ) / height ];

	}

	jump(): void { this.count = 0; }

	run( lies: Bindings, gathered: GpuTexture ): void {

		const { kit, kept: [ last, mean ] } = this;
		kit.computing( 'mean', ( pass ) => kit.compute( 'mean', [ frame, soft, truth ] ).run( pass, { ...lies, last, mean, gathered }, Math.ceil( mean.width / 8 ), Math.ceil( mean.height / 8 ) ) );
		this.kept.reverse();
		this.count ++;

	}

}
