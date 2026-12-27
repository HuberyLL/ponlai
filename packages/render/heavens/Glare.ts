// How far the bright side of the sky is held back round a low sun (glare.wgsl), as a small picture by the way that is looked at:
// across, up to 180 degrees beside the sun; down, up to 45 degrees over the horizon.
import type { GpuBuffer, GpuTexture, Kit } from '../detail/Gpu.ts';
import { ClearSky } from '../clouds/ClearSky.ts';
import { shader } from '../clouds/shaders.ts';
import code from './glare.wgsl?raw';
import { airAt, along, lens } from './Hours.ts';

const HIGHS = [ - 8, - 6.5, - 5, - 3.5, - 2, - 0.5, 1, 2.5, 4, 6, 9, 12, 16, 25 ];
const MUCH = [ [ - 8, 0 ], [ - 5, 0.3 ], [ - 3.5, 0.4 ], [ 0, 0.72 ], [ 9, 0.78 ], [ 16, 0.55 ], [ 25, 0.3 ], [ 40, 0 ] ] as const;
const SIZE = [ 61, 90 ] as const, BRIGHT = 0.41;

export class Glare {

	readonly keeps: GpuTexture;
	private readonly plain: GpuBuffer;

	/** The plain sky is worked out once, for every height of the sun. */
	constructor( private readonly kit: Kit ) {

		this.keeps = kit.texture( 'glare', 'rgba16float', SIZE );
		this.plain = kit.buffer( 'glare, plain sky', HIGHS.length * SIZE[ 0 ] * SIZE[ 1 ] * 4 );
		const sky = new ClearSky( kit ), smooth_ = kit.sampler( 'glare', true, 'repeat' );
		HIGHS.forEach( ( high, row ) => {

			const e = high * Math.PI / 180, numbers = new Float32Array( [ 0, 1, 0, 0 ] );
			new Uint32Array( numbers.buffer ).set( [ row, HIGHS.length ], 2 );
			sky.update( [ { way: [ 0, Math.cos( e ), Math.sin( e ) ] } ], airAt( high ), 0.002, 2 ** - lens( high ) );
			const R = kit.uniform( 'glare, row', numbers ), of = { R, made: this.plain };
			kit.computing( 'glare, plain sky', ( pass ) => {

				kit.compute( 'glare, sweep', this.code, 'sweep' ).run( pass, { ...of, world: sky.world, smooth_ }, 8, 12 );
				kit.compute( 'glare, settle', this.code, 'settle' ).run( pass, of, 1 );

			} );

		} );
		sky.destroy();

	}

	private get code(): string { return shader( 'common.wgsl' ) + code; }

	/** `high`: of the sun, degrees. False if nothing is held back. */
	update( high: number ): boolean {

		const much = along( MUCH, high );
		if ( much <= 0 ) return false;
		const k = Math.min( Math.max( HIGHS.findIndex( ( h ) => h > high ) - 1, 0 ), HIGHS.length - 2 ), row = high >= HIGHS[ HIGHS.length - 1 ] ? HIGHS.length - 1.0001 : k + Math.min( Math.max( ( high - HIGHS[ k ] ) / ( HIGHS[ k + 1 ] - HIGHS[ k ] ), 0 ), 0.9999 );
		const N = this.kit.uniform( 'glare, now', new Float32Array( [ row, much, BRIGHT, 0 ] ) );
		this.kit.computing( 'glare', ( pass ) => this.kit.compute( 'glare, hold', this.code, 'hold' ).run( pass, { N, plain: this.plain, keeps: this.keeps }, 8, 12 ) );
		return true;

	}

}
