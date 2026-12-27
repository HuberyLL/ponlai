// Foam as it grows old, seen from above ( lace.wgsl ): worked out once, when the world is made.
import { BUFFER, TEXTURE, type Bindings, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import lace from './lace.wgsl?raw';

/** texels a side, of the foam and of what stirs it; seconds of a step; the ages that are kept, seconds ( surface.wgsl AGES ) */
const N = 1024, COARSE = 512, LEVELS = 11, STEP = 0.125, AGES = [ 0.4, 1.2, 3, 6, 10 ], SIDE = 40, WAVES = 24, BINS = 4096;
/** the boils by size: how wide, metres, how fast, m/s, how long one lasts, s, and how soon after the breaking they die against the largest, s */
const BOILS = [ [ 6, 0.34, 9, 1e9 ], [ 3, 0.32, 4.5, 1e9 ], [ 1.5, 0.28, 2.4, 20 ], [ 0.75, 0.2, 1.3, 10 ], [ 0.36, 0.13, 0.7, 6 ] ];

/** Layer k holds the ages k and k + 1: of each the rank and its square. */
export function lacework( kit: Kit ): GpuTexture {

	// ( a lot of its own: the same foam in every world )
	let seed = 3;
	const lot = (): number => { seed = Math.imul( seed ^ seed >>> 15, 0x2c1b3c6d ) + 0x9e3779b9 | 0; return ( Math.imul( seed ^ seed >>> 12, 0x297a2d39 ) >>> 8 ) / 2 ** 24; };
	const stirs = BOILS.flatMap( ( [ wide, fast, lasts ] ) => {

		const own: number[] = [], a = fast * Math.sqrt( 2 / WAVES );
		while ( own.length < WAVES * 8 ) {

			// ( longer across the shore than along it )
			const turn = 2 * Math.PI * lot(), many = SIDE / wide * ( 0.75 + 0.6 * lot() ), x = Math.round( many * Math.cos( turn ) ), y = Math.round( 0.62 * many * Math.sin( turn ) );
			if ( x || y ) own.push( x, y, 2 * Math.PI * lot(), ( lot() + lot() + lot() - 1.5 ) * 5.6 / lasts, 2 * Math.PI * lot(), 0.75 * a, a, 0 );

		}
		return own;

	} );
	const own = { stirs: kit.filled( 'lace stirs', Float32Array.from( stirs ) ), now: kit.buffer( 'lace now', 48, BUFFER.UNIFORM | BUFFER.COPY_DST ), counts: kit.buffer( 'lace counts', BINS * 4 ), younger: kit.buffer( 'lace younger', BINS * 4 ), ranks: kit.buffer( 'lace ranks', BINS * 4 ) };
	const pushes = kit.texture( 'lace pushes', 'rgba16float', [ COARSE, COARSE ] ), layers = [ 0, 1, 2 ].map( ( k ) => kit.texture( `lace layer ${ k }`, 'rgba16float', [ N, N ] ) ), out = kit.texture( 'lace', 'rgba8unorm', [ N, N, AGES.length - 1 ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '2d', LEVELS );
	const again = kit.sampler( 'lace again', true, 'repeat', 'repeat' ), run = ( entry: string, bindings: Bindings, side: number ): void => kit.computing( `lace ${ entry }`, ( pass ) => kit.compute( `lace ${ entry }`, lace, entry ).run( pass, { ...own, again, ...bindings }, Math.ceil( side / 8 ), Math.ceil( side / 8 ) ) );
	const level = ( layer: number, k: number ): Bindings[ string ] => ( { texture: out, view: out.createView( { dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1, baseMipLevel: k, mipLevelCount: 1 } ) } );
	let [ foam, next, last ] = layers, time = 0;
	run( 'lay', { layered: foam }, N );
	AGES.forEach( ( age, k ) => {

		for ( ; time < age - 1e-6; time += STEP ) {

			const all = 2 / ( 1 + time / 3 ) ** 0.8;
			kit.device.queue.writeBuffer( own.now, 0, Float32Array.of( time, STEP, BOILS.length * WAVES, 0, ...BOILS.map( ( b ) => all / ( 1 + time / b[ 3 ] ) ), 0, 0, 0 ) );
			run( 'stir', { pushed: pushes }, COARSE );
			run( 'carry', { pushes, layer: foam, layered: next }, N );
			[ foam, next ] = [ next, foam ];

		}
		kit.submit( 'lace counts', ( encoder ) => { encoder.copyBufferToBuffer( own.ranks, 0, own.younger, 0, BINS * 4 ); encoder.clearBuffer( own.counts ); } );
		run( 'count', { layer: foam }, N );
		run( 'sum', {}, 1 );
		kit.submit( 'lace ranks', ( encoder ) => encoder.copyBufferToBuffer( own.counts, 0, own.ranks, 0, BINS * 4 ) );
		if ( k ) {

			run( 'rank', { layer: last, older: foam, lace: level( k - 1, 0 ) }, N );
			for ( let l = 1; l < LEVELS; l ++ ) run( 'halve', { large: level( k - 1, l - 1 ), lace: level( k - 1, l ) }, N >> l );

		}
		// ( what this age is stays, and goes on from a copy )
		run( 'keep', { layer: foam, layered: last }, N );

	} );
	for ( const one of [ pushes, ...layers, ...Object.values( own ) ] ) one.destroy();
	return out;

}
