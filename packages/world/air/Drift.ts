// What drifts in the air round the eye, by what the air of the place has in it ( Airs.ts ) and what falls there: snow, sand, ash, embers, petals, motes of light, and dew.
//
// They are specks as the drops of the rain are ( rain/Rainfall.ts ): drawn last, over the finished picture, and lit by the light round the eye.
import { BUFFER, type GpuBuffer, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import { Specks } from '../../render/light/index.ts';
import common from '../../render/light/common.wgsl?raw';
import speck from '../../render/light/speck.wgsl?raw';
import type { Draws, Guest, Lit } from '../guests/Guest.ts';
import type { Vec, View } from '../maths.ts';
import frame from '../picture/frame.wgsl?raw';
import code from './drift.wgsl?raw';

/** How much of each is in the air, 0 to 1. */
export interface Drifts { snow: number; sand: number; ash: number; embers: number; petals: number; motes: number; dew: number }
export const STILL: Drifts = { snow: 0, sand: 0, ash: 0, embers: 0, petals: 0, motes: 0, dew: 0 };

const COUNT = + code.match( /const DRIFTS = (\d+)u;/ )![ 1 ];
/** how far before the eye they are thickest, and how much farther those farther off, metres; how long a picture lets light in, seconds; less than this of all is nothing */
const BEFORE = 7, BEYOND = 38, OPEN = 1 / 100, LEAST = 0.004;

export class Drift implements Guest {

	private readonly numbers: GpuBuffer;
	private specks: Specks | null = null;
	private now = STILL;
	private level = 0;
	private shines = 0;
	private tint: Vec = [ 1, 1, 1 ];

	constructor( private readonly kit: Kit ) { this.numbers = kit.buffer( 'drift', 80, BUFFER.UNIFORM | BUFFER.COPY_DST ); }

	/** `level`: how high the ground lies near the eye; `shines`: how brightly an ember glows; `tint`: the motes' colour, and the dew's. */
	go( now: Drifts, level: number, shines: number, tint: Vec ): void { Object.assign( this, { now, level, shines, tint } ); }

	/** Whether there is any. */
	get some(): boolean { return Object.values( this.now ).reduce( ( a, b ) => a + b, 0 ) > LEAST; }

	late( { light, seen, frame: uniform, turn, time, view }: Lit, gathered: GpuTexture ): Draws {

		const { kit, numbers, level, shines, tint, now: { snow, sand, ash, embers, petals, motes, dew } } = this, { eye, toward } = view as View, along = Math.hypot( toward[ 0 ], toward[ 2 ] ) || 1, specks = this.specks ??= new Specks( kit, COUNT );
		kit.device.queue.writeBuffer( numbers, 0, Float32Array.of( time, OPEN, level, BEYOND, eye[ 0 ] + toward[ 0 ] / along * BEFORE, eye[ 1 ], eye[ 2 ] + toward[ 2 ] / along * BEFORE, shines, snow, sand, ash, embers, petals, motes, dew, 0, ...tint, 0 ) );
		kit.computing( 'drift', ( pass ) => kit.compute( 'drift', [ common, speck, frame, code ], 'drift' ).run( pass, { eye: seen.eye, drifting: numbers, specks: specks.all, frame: uniform }, COUNT / 64 ) );
		light.air( specks, seen, turn );
		return specks.late( seen, gathered, light.mist );

	}

	destroy(): void {

		this.specks?.destroy();
		this.numbers.destroy();

	}

}
