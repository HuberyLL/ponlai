// The lights that float over a liquid with power in it ( Liquids.ts `motes` ): they rise slowly in its steam, each breathes at its own pace, and they have the
// colour of its light.
//
// They are specks as the drops of the rain are ( rain/Rainfall.ts ): drawn last, over the finished picture.
import { BUFFER, type Bindings, type GpuBuffer, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import { Specks } from '../../render/light/index.ts';
import common from '../../render/light/common.wgsl?raw';
import speck from '../../render/light/speck.wgsl?raw';
import type { Draws, Guest, Lit } from '../guests/Guest.ts';
import type { View } from '../maths.ts';
import frame from '../picture/frame.wgsl?raw';
import { STEAM } from './Glare.ts';
import code from './motes.wgsl?raw';
import type { Water } from './Water.ts';

const COUNT = + code.match( /const MOTES = (\d+)u;/ )![ 1 ];
/** how far before the eye they are thickest, and how much farther those farther off, metres; how long a picture lets light in, seconds; less than this of them is none */
const BEFORE = 7, BEYOND = 38, OPEN = 1 / 100, LEAST = 0.004;
/** how brightly one shines before the lens makes of it what is seen */
const SHINES = 2.75;

export class Motes implements Guest {

	private readonly numbers: GpuBuffer;
	private readonly lies: Bindings;
	private specks: Specks | null = null;
	private much = 0;
	private shines = 0;

	constructor( private readonly kit: Kit, water: Water ) {

		this.numbers = kit.buffer( 'motes', 32, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.lies = { ...water.glare.lies, patterns: water.lies.patterns, again: water.lies.again };

	}

	/** `much`: how many there are near the eye, 0 to 1; `gain`: what the picture's lens multiplies light by. */
	go( much: number, gain: number ): void { Object.assign( this, { much, shines: SHINES / gain } ); }

	/** Whether there are any. */
	get some(): boolean { return this.much > LEAST; }

	late( { light, seen, frame: uniform, turn, time, view }: Lit, gathered: GpuTexture ): Draws {

		const { kit, numbers, much, shines } = this, { eye, toward } = view as View, along = Math.hypot( toward[ 0 ], toward[ 2 ] ) || 1, specks = this.specks ??= new Specks( kit, COUNT );
		kit.device.queue.writeBuffer( numbers, 0, Float32Array.of( time, OPEN, BEYOND, much, eye[ 0 ] + toward[ 0 ] / along * BEFORE, eye[ 1 ], eye[ 2 ] + toward[ 2 ] / along * BEFORE, shines ) );
		kit.computing( 'motes', ( pass ) => kit.compute( 'motes', [ common, speck, frame, STEAM, code ], 'motes' ).run( pass, { ...this.lies, eye: seen.eye, floating: numbers, specks: specks.all, frame: uniform }, COUNT / 64 ) );
		light.air( specks, seen, turn );
		return specks.late( seen, gathered, light.mist );

	}

	destroy(): void {

		this.specks?.destroy();
		this.numbers.destroy();

	}

}
