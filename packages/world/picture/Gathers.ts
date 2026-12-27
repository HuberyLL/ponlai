// How the pictures, each shifted by a part of a pixel, become one that is steady and has no steps: which way of it is used, and what each
// needs. All of them take the same of a drawn picture: its light, its depth, and how far what is there has gone.
import type { Bindings, GpuTexture, Kit } from '../../render/detail/index.ts';
import { halton, type Vec } from '../maths.ts';
import back from './back.wgsl?raw';
import frame from './frame.wgsl?raw';
import soft from './soft.wgsl?raw';
import went from './went.wgsl?raw';

/** `own`: steady.wgsl and sharp.wgsl; `upscaler`: the one that is handed in ( Upscales ); `truth`: the plain mean of pictures that stand still, to measure the others against. */
export type Way = 'own' | 'upscaler' | 'truth';

/** An upscaler that makes its passes itself ( render/post/fsr3/Alone.ts ): `inputs` are written before it runs, `output` holds what comes of them. */
export interface Upscales {
	readonly inputs: { colour: object; depth: object; moved: object };
	readonly output: object;
	/** Hands back how far to shift the next picture, in its own pixels, right and up. */
	begin( view: { eye: readonly number[]; target: readonly number[]; fov: number; near: number }, time: number, step: number ): [ x: number, y: number ];
	reset(): void;
	run(): void;
	destroy(): void;
}
interface Size { width: number; height: number }
export type MakesUpscaler = ( drawn: Size, shown: Size ) => Upscales;

/** How far Halton's numbers shift a picture, in parts of it. */
export function shiftOf( n: number, many: number, width: number, height: number ): [ number, number ] {

	const k = n % many + 1;
	return [ ( halton( k, 2 ) - 0.5 ) / width, ( halton( k, 3 ) - 0.5 ) / height ];

}

/** The upscaler for the size that is drawn just now. */
export class Upscaled {

	private one: { by: Upscales; drawn: Size; shown: Size } | null = null;

	constructor( private readonly kit: Kit, private readonly make: MakesUpscaler ) {}

	/** Before a picture is drawn: how far to shift it, in parts of it. */
	begin( drawn: Size, shown: Size, { eye, toward, angle, near }: { eye: Vec; toward: Vec; angle: number; near: number }, time: number, step: number ): [ number, number ] {

		const same = ( a: Size, b: Size ): boolean => a.width === b.width && a.height === b.height;
		if ( ! this.one || ! same( this.one.drawn, drawn ) || ! same( this.one.shown, shown ) ) {

			this.one?.by.destroy();
			this.one = { by: this.make( drawn, shown ), drawn, shown };

		}
		const [ x, y ] = this.one.by.begin( { eye, target: eye.map( ( v, k ) => v + toward[ k ] ), fov: angle, near }, time, step );
		return [ x / drawn.width, y / drawn.height ];

	}

	/** All that was gathered is forgotten. */
	jump(): void { this.one?.by.reset(); }

	/** Gathers what was drawn into `sharp`, as large as it is shown. */
	run( lies: Bindings, sharp: GpuTexture ): void {

		const { kit } = this, { by: { inputs, output }, drawn: { width, height }, shown } = this.one!;
		kit.computing( 'went', ( pass ) => kit.compute( 'went', [ frame, soft, went ] ).run( pass, { ...lies, colour: inputs.colour as GpuTexture, ahead: inputs.depth as GpuTexture, went: inputs.moved as GpuTexture }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );
		kit.others( 'upscaler', () => this.one!.by.run() );
		kit.computing( 'back', ( pass ) => kit.compute( 'back', [ frame, soft, back ] ).run( pass, { ...lies, gathered: output as GpuTexture, sharp }, Math.ceil( shown.width / 8 ), Math.ceil( shown.height / 8 ) ) );

	}

}
