// The great moon: its ground, grown once (moon.wgsl), how it stands in the sky, and what it is as a lamp.
import type { Air } from '../clouds/Air.ts';
import { WAVES, type SkyLamp } from '../clouds/ClearSky.ts';
import type { V3 } from '../clouds/Clouds.ts';
import type { View } from '../clouds/Lists.ts';
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { shader } from './shaders.ts';
import { along } from './Hours.ts';

export interface MoonLook {
	/** where its middle stands */
	way: V3;
	/** degrees across */
	wide: number;
	/** the light of its pale land as it is shown, a white card in the sun being 1; how many times brighter it lights the world; and by how much its lights and darks are drawn together (Hours.ts, `moonBy`) */
	bright: number;
	lamp: number;
	even: number;
	/** degrees that its top leans to the right */
	roll?: number;
	/** where the light on it comes from: degrees round from us, and above the level at its left */
	phase?: readonly [ number, number ];
	/** how strongly that light shows its hills */
	relief?: number;
	/** the light left on the side turned away, how softly it falls off, how flat it comes back */
	dark?: V3;
	/** round its edge: how strong and how wide the narrow glow is, and the wide one, in its half breadths */
	glow?: readonly [ number, number, number, number ];
}
/** Bytes of the numbers that `seen` writes. */
export const SEEN = 144;
const RAD = Math.PI / 180, ROOM = 1.012, PIECE = 512, PLACES = 19;
const BALL = { roll: 0, phase: [ 43, 28 ], relief: 2.5, dark: [ 0.035, 0.1, 0.1 ], glow: [ 0.035, 0.05, 0.04, 0.17 ] } as const;
/** What its ground sends back of the sun's light, by wavelength: grey rock, a little more of the red than of the blue. */
const SENDS = [ [ 385, 0.84 ], [ 450, 0.92 ], [ 550, 1 ], [ 650, 1.06 ], [ 715, 1.09 ] ] as const;
/** How much of the air's reddening its light is spared: it stands so low that it would light the night yellow. */
const COLD = 0.85;
/**
 * The sky across from it is so much darker than moonlit air: there the stars stand on near black, and the clouds, which it lights
 * from the front, are the brightest of all. In plain air they are hardly brighter than a blue sky, to an eye that sees blue best.
 */
const FAR_SIDE = 0.25;
/** The places of its face that stand for all of it, evenly spread. */
const SPOTS = Array.from( { length: PLACES }, ( _, k ) => [ Math.sqrt( ( k + 0.5 ) / PLACES ) * Math.cos( k * 2.399963 ), Math.sqrt( ( k + 0.5 ) / PLACES ) * Math.sin( k * 2.399963 ) ] as const );

export class Moon {

	private face: GpuTexture | null = null;
	private readonly smooth: GpuSampler;
	private shares: { key: string; of: readonly number[] } | null = null;

	/** `size`: pixels across its ground's picture. It is grown twice as fine: one so large is only seen where the moon fills a picture, and weighs as much as a whole forest. */
	constructor( private readonly kit: Kit, private readonly seed = 57, private readonly size = 2048 ) {

		this.smooth = kit.sampler( 'moon', true );

	}

	/** Grows its ground, a piece at a time. */
	async grow(): Promise<void> {

		const { kit, seed } = this, size = 2 * this.size, levels = Math.log2( size / 128 ) + 1, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE;
		const face = kit.texture( 'moon, twice as fine', 'rgba16float', [ size, size ], usage | TEXTURE.COPY_SRC, '2d', levels ), level = ( k: number ) => ( { texture: face, view: face.createView( { baseMipLevel: k, mipLevelCount: 1 } ) } );
		for ( let y = 0; y < size; y += PIECE ) for ( let x = 0; x < size; x += PIECE ) {

			const numbers = new Float32Array( [ 0, 0, 0, 0, 0, 1, 1, 1 ] );
			new Uint32Array( numbers.buffer ).set( [ size, seed, x, y ] );
			const F = kit.uniform( 'moon', numbers );
			kit.computing( 'moon, grow', ( pass ) => kit.compute( 'moon, grow', shader( 'moon.wgsl' ), 'grow' ).run( pass, { F, picture: level( 0 ) }, PIECE / 8, PIECE / 8 ) );
			await kit.device.queue.onSubmittedWorkDone();
			F.destroy();

		}
		for ( let k = 1; k < levels; k ++ ) kit.computing( 'moon, halve', ( pass ) => kit.compute( 'moon, halve', shader( 'moon.wgsl' ), 'halve' ).run( pass, { finer: level( k - 1 ), picture: level( k ) }, Math.ceil( ( size >> k ) / 8 ), Math.ceil( ( size >> k ) / 8 ) ) );
		const kept = this.face = kit.texture( 'moon', 'rgba16float', [ this.size, this.size ], TEXTURE.SAMPLED | TEXTURE.COPY_DST, '2d', levels - 1 );
		kit.submit( 'moon, keep', ( encoder ) => { for ( let k = 1; k < levels; k ++ ) encoder.copyTextureToTexture( { texture: face, mipLevel: k }, { texture: kept, mipLevel: k - 1 }, [ size >> k, size >> k ] ); } );
		face.destroy();

	}

	/** What a shader needs to see it (ball.wgsl) in a picture, or in the upper half of the whole round of the sky ( `wide` by `wide / 4` ), with `spp` looks at each pixel of its face. `to`: where its numbers go, SEEN bytes. */
	seen( look: MoonLook, view: View | { round: true; size: readonly [ number, number ] }, to: GpuBuffer, spp = 16 ): Bindings {

		const { kit, face } = this;
		if ( ! face ) throw new Error( 'moon: not grown yet' );
		const { way, wide, bright, even, roll, phase, relief, dark, glow } = { ...BALL, ...look }, half = wide / 2 * RAD, across = side( way ), above = cross( across, way ), top = above.map( ( v, k ) => v * Math.cos( roll * RAD ) + across[ k ] * Math.sin( roll * RAD ) );
		const round = 'round' in view, [ w, h ] = view.size, pixels = round ? w * wide / 360 : w * Math.tan( half ) / Math.hypot( ...view.right );
		const level = Math.max( Math.min( Math.floor( Math.log2( this.size / ( 2 * pixels ) ) ), Math.log2( this.size / 128 ) ), 0 );
		const [ a, t ] = phase.map( ( v ) => v * RAD ), x = - Math.sin( a ) * Math.cos( t ), y = Math.sin( a ) * Math.sin( t ), c = Math.cos( roll * RAD ), s = Math.sin( roll * RAD );
		const numbers = new Float32Array( SEEN / 4 );
		numbers.set( [ ...( round ? [ 0, 0, 0 ] : view.right ), level, ...( round ? [ 0, 0, 0 ] : view.up ), 0, ...( round ? [ 0, 0, 0 ] : view.ahead ), 0, ...way, Math.sin( half ), ...top, bright, 0, 0, 0, round ? 1 : 0, ...glow, x * c - y * s, x * s + y * c, Math.cos( a ), relief, ...dark, even ] );
		new Uint32Array( numbers.buffer ).set( [ w, round ? h * 2 : h, spp ], 20 );
		kit.device.queue.writeBuffer( to, 0, numbers );
		return { S: to, face, still: this.smooth };

	}

	/** The moon as the lamp of a night: its light by band, and the parts of its face, each with its share. */
	async lamp( look: MoonLook, air: Air ): Promise<SkyLamp> {

		await this.sharesOf( { ...BALL, ...look } );
		return this.lampNow( look, air );

	}

	/** The same at once, by the shares that were last found. */
	lampNow( look: MoonLook, air: Air ): SkyLamp {

		const { way, wide, bright, lamp } = look, half = wide / 2 * RAD, over = side( way ), up = cross( over, way ), of = this.shares?.of;
		if ( ! of ) throw new Error( 'moon: its face was not looked at yet' );
		const lost = ( w: number ) => 1.24062e-3 * ( w * 1e-3 ) ** - 4 * 8 + air.haze * air.low * ( w / 550 ) ** - air.slope, slant = 1 / Math.max( way[ 2 ], 0.12 );
		return {
			way, far: FAR_SIDE, light: WAVES.map( ( w ) => along( SENDS, w ) * Math.exp( COLD * slant * ( lost( w ) - lost( 550 ) ) ) * 0.5 * bright * lamp * Math.sin( half ) ** 2 ),
			parts: SPOTS.map( ( [ x, y ], k ) => {

				const d = way.map( ( v, q ) => v + ( over[ q ] * x + up[ q ] * y ) * Math.tan( half ) ), l = Math.hypot( ...d );
				return { way: [ d[ 0 ] / l, d[ 1 ] / l, d[ 2 ] / l ] as const, share: of[ k ] };

			} ),
		};

	}

	private async sharesOf( { roll, phase, relief, dark }: Required<MoonLook> ): Promise<readonly number[]> {

		const key = JSON.stringify( [ roll, phase, relief, dark ] ), n = 128, tiny = 0.01;
		if ( this.shares?.key !== key ) {

			// its face alone, looked at straight
			const S = this.kit.buffer( 'moon, look', SEEN, BUFFER.UNIFORM | BUFFER.COPY_DST ), out = this.kit.buffer( 'moon, picture', n * n * 16 ), seen = this.seen( { roll, phase, relief, dark, way: [ 0, 1, 0 ], wide: 2 * Math.asin( tiny ) / RAD, bright: 1, lamp: 1, even: 0, glow: [ 0, 1, 0, 1 ] }, { eye: [ 0, 0, 0 ], ahead: [ 0, 1, 0 ], right: [ tiny * ROOM, 0, 0 ], up: [ 0, 0, tiny * ROOM ], size: [ n, n ] }, S, 1 );
			this.kit.computing( 'moon, look', ( pass ) => this.kit.compute( 'moon, look', shader( 'moon.wgsl' ), 'look' ).run( pass, { ...seen, out_: out }, n / 8, n / 8 ) );
			const light = new Float32Array( await this.kit.read( out ) ), sums = SPOTS.map( () => 0 );
			for ( const one of [ out, S ] ) one.destroy();
			for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

				const x = ( i + 0.5 ) / ( n / 2 ) - 1, y = 1 - ( j + 0.5 ) / ( n / 2 ), far = SPOTS.map( ( [ u, v ] ) => ( x - u ) ** 2 + ( y - v ) ** 2 );
				sums[ far.indexOf( Math.min( ...far ) ) ] += light[ 4 * ( j * n + i ) + 1 ];

			}
			const all = sums.reduce( ( p, q ) => p + q, 0 );
			this.shares = { key, of: sums.map( ( v ) => v / all ) };

		}
		return this.shares.of;

	}

	destroy(): void {

		this.face?.destroy();

	}

}

const cross = ( a: V3, b: V3 ): V3 => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
/** To the right of a way, level. */
function side( way: V3 ): V3 {

	const l = Math.hypot( way[ 0 ], way[ 1 ] );
	return [ way[ 1 ] / l, - way[ 0 ] / l, 0 ];

}
