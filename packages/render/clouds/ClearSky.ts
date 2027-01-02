/*!
 * The sun's spectrum and what ozone takes of it ( `SUN`, `OZONE` ) are the tables of Precomputed Atmospheric Scattering by Eric Bruneton
 * (https://github.com/ebruneton/precomputed_atmospheric_scattering, atmosphere/demo/demo.cc): means over 10 nm of ASTM G-173 and of the
 * University of Bremen's measurements at 233 K.
 * SPDX-FileCopyrightText: Copyright (c) 2017 Eric Bruneton
 * SPDX-License-Identifier: BSD-3-Clause
 */

// The clear sky on the graphics card: what stands behind the clouds, what lights them, and the air between the eye and any place.
//
// Its light is worked out for sixteen bands of true wavelengths (sky.wgsl) and told in linear sRGB. The
// sun over the air lights a white card that faces it to 1. Night is a million times darker than day,
// more than half floats can hold, so all is kept in units of `unit`, which the caller chooses.
//
// The eye's curves are those of Wyman, Sloan and Shirley (2013).
import { BUFFER, TEXTURE, type Bindings, type ComputePass, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { atWave, thinAt, type Air } from './Air.ts';
import { shader } from './shaders.ts';

/** A lamp in the sky. */
export interface SkyLamp {
	/** where it stands: x east, y north, z up, one long */
	way: readonly [ number, number, number ];
	/** its light by band, the sun's being 1 */
	light?: number | readonly number[];
	/** how bright the air on the far side of the sky from it is, beside plain air: 1 if left out */
	far?: number;
	/** the parts of a wide one: where each stands and its share of the light. Lighting the ground or a cloud it is one lamp; the air takes its light from all of them. */
	parts?: readonly { way: SkyLamp[ 'way' ]; share: number }[];
}
const FROM = 360, SUN = [ 1.11776, 1.14259, 1.01249, 1.14716, 1.72765, 1.73054, 1.6887, 1.61253, 1.91198, 2.03474, 2.02042, 2.02212, 1.93377, 1.95809, 1.91686, 1.8298, 1.8685, 1.8931, 1.85149, 1.8504, 1.8341, 1.8345, 1.8147, 1.78158, 1.7533, 1.6965, 1.68194, 1.64654, 1.6048, 1.52143, 1.55622, 1.5113, 1.474, 1.4482, 1.41018, 1.36775, 1.34188, 1.31429, 1.28303, 1.26758, 1.2367, 1.2082, 1.18737, 1.14683, 1.12362, 1.1058, 1.07124, 1.04992 ];
const OZONE = [ 1.18e-27, 2.182e-28, 2.818e-28, 6.636e-28, 1.527e-27, 2.763e-27, 5.52e-27, 8.451e-27, 1.582e-26, 2.316e-26, 3.669e-26, 4.924e-26, 7.752e-26, 9.016e-26, 1.48e-25, 1.602e-25, 2.139e-25, 2.755e-25, 3.091e-25, 3.5e-25, 4.266e-25, 4.672e-25, 4.398e-25, 4.701e-25, 5.019e-25, 4.305e-25, 3.74e-25, 3.215e-25, 2.662e-25, 2.238e-25, 1.852e-25, 1.473e-25, 1.209e-25, 9.423e-26, 7.455e-26, 6.566e-26, 5.105e-26, 4.15e-26, 4.228e-26, 3.237e-26, 2.451e-26, 2.801e-26, 2.534e-26, 1.624e-26, 1.465e-26, 2.078e-26, 1.383e-26, 7.105e-27 ];
export const BANDS = 16;
/** The wavelengths in the middle of the bands, nm. */
export const WAVES = Array.from( { length: BANDS }, ( _, k ) => 385 + 22 * k );
const told = ( table: readonly number[], w: number ) => {

	const u = Math.min( Math.max( ( w - FROM ) / 10, 0 ), table.length - 1 ), i = Math.min( Math.floor( u ), table.length - 2 );
	return table[ i ] + ( table[ i + 1 ] - table[ i ] ) * ( u - i );

};
const bump = ( w: number, m: number, a: number, b: number ) => Math.exp( - 0.5 * ( ( w - m ) / ( w < m ? a : b ) ) ** 2 );
/** The eye's three curves at a wavelength. */
const eye = ( w: number ) => [
	1.056 * bump( w, 599.8, 37.9, 31 ) + 0.362 * bump( w, 442, 16, 26.7 ) - 0.065 * bump( w, 501.1, 20.4, 26.2 ),
	0.821 * bump( w, 568.8, 46.9, 40.5 ) + 0.286 * bump( w, 530.9, 16.3, 31.1 ),
	1.217 * bump( w, 437, 11.8, 36 ) + 0.681 * bump( w, 459, 26, 13.8 ),
];
const RGB = [ [ 3.2406, - 1.5372, - 0.4986 ], [ - 0.9689, 1.8758, 0.0415 ], [ 0.0557, - 0.204, 1.057 ] ];
let whole = 0;
for ( let w = FROM; w < FROM + 471; w ++ ) whole += eye( w )[ 1 ] * told( SUN, w );
const SUNS = WAVES.map( ( w ) => told( SUN, w ) );
/** What a band's light adds to each colour. */
const TO = RGB.map( ( row ) => WAVES.map( ( w ) => eye( w ).reduce( ( sum, v, k ) => sum + v * row[ k ], 0 ) * 22 / whole * Math.PI ) );
/** The sun over the air as a colour. */
export const WHITE = TO.map( ( row ) => row.reduce( ( sum, v, k ) => sum + v * SUNS[ k ], 0 ) );

const THROUGH = [ 512, 128 ], MANY = [ 64, 64 ], ROUND = [ 512, 512 ], AIR = [ 64, 65, 48 ];
const ceil = ( n: number, by: number ) => Math.ceil( n / by );

/** What a shader reads of the clear sky. */
export interface AirTables {
	/** all round: across, the way from east by north; down, from straight down to straight up, finest at the horizon */
	readonly world: GpuTexture;
	/** the air up to a place: its light, and the share it leaves of what is behind it */
	readonly light: GpuTexture;
	readonly left: GpuTexture;
	/** the first lamp's light at sixteen heights from the sea to 15 km, then the light of the sky on level ground */
	readonly lamps: GpuBuffer;
	/** what the air leaves of light from beyond it, 256 colours by the square root of the sine of its height */
	readonly leaves: GpuBuffer;
}
export function airTables( kit: Kit ): AirTables {

	const picture = TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC;
	return {
		world: kit.texture( 'sky, all round', 'rgba16float', ROUND, picture ), light: kit.texture( 'sky, light of the air', 'rgba16float', AIR, picture, '3d' ), left: kit.texture( 'sky, what the air leaves', 'rgba16float', AIR, picture, '3d' ),
		lamps: kit.buffer( 'sky, lamps', 17 * 16, BUFFER.STORAGE | BUFFER.UNIFORM | BUFFER.COPY_DST | BUFFER.COPY_SRC ), leaves: kit.buffer( 'sky, from beyond', 256 * 16 ),
	};

}
/** A part of the work, small enough for one frame. */
export type Work = ( encoder: Encoder ) => void;
/** Pieces that the round picture and the air are worked out in, one after the other. */
const STRIPS = 4, SLABS = 2;

export class ClearSky implements AirTables {

	readonly world: GpuTexture;
	readonly light: GpuTexture;
	readonly left: GpuTexture;
	readonly lamps: GpuBuffer;
	readonly leaves: GpuBuffer;
	private readonly through: GpuTexture[] = [];
	private readonly many: GpuTexture[] = [];
	private readonly smooth: GpuSampler;
	private readonly round: GpuBuffer;
	private readonly deep: GpuBuffer;
	private readonly down: GpuBuffer;
	private spent: GpuBuffer[] = [];

	constructor( private readonly kit: Kit ) {

		for ( let b = 0; b < BANDS / 4; b ++ ) {

			this.through.push( kit.texture( `sky, what is left ${ b }`, 'rgba32float', THROUGH ) );
			this.many.push( kit.texture( `sky, turned often ${ b }`, 'rgba32float', MANY ) );

		}
		const { world, light, left, lamps, leaves } = airTables( kit );
		[ this.world, this.light, this.left, this.lamps, this.leaves ] = [ world, light, left, lamps, leaves ];
		this.round = kit.buffer( 'sky, round', ROUND[ 0 ] * ROUND[ 1 ] * 16 );
		this.deep = kit.buffer( 'sky, air', AIR[ 0 ] * AIR[ 1 ] * AIR[ 2 ] * 32 );
		this.down = kit.buffer( 'sky, comes down', 16 * 16 );
		this.smooth = kit.sampler( 'sky', true );

	}

	/** The first lamp gives the light that comes straight. `eye`: km over the sea; `unit`: how much light counts as 1. */
	update( lamps: readonly SkyLamp[], air: Air, eye: number, unit = 1 ): void {

		const { works, spent } = this.works( lamps, air, eye, unit );
		this.kit.submit( 'sky', ( encoder ) => works.forEach( ( work ) => work( encoder ) ) );
		this.spent.splice( 0, Infinity, ...spent ).forEach( ( b ) => b.destroy() );

	}

	/** The same bit by bit: works to be done one after the other, before those of any other sky. The last ones write `into` the tables. Whoever asks lets go what they `spent`, once all are done. */
	works( lamps: readonly SkyLamp[], air: Air, eye: number, unit = 1, into: AirTables = this ): { works: Work[]; spent: GpuBuffer[] } {

		const { kit, smooth, through, many, round, deep, down } = this, step = ( name: string ) => kit.compute( `sky, ${ name }`, shader( 'clear.wgsl' ), name ), lay = ( name: string ) => kit.compute( `sky, lay ${ name }`, shader( 'lay.wgsl' ), name );
		const out: Work[] = [], spent: GpuBuffer[] = [], pass = ( label: string, run: ( pass: ComputePass ) => void ) => out.push( ( encoder ) => {

			const one = encoder.beginComputePass( { label } );
			run( one );
			one.end();

		} );
		out.push( ( encoder ) => [ round, deep, down, into.leaves ].forEach( ( b ) => encoder.clearBuffer( b ) ) );
		const by = ( way: SkyLamp[ 'way' ], { light, far = 1 }: SkyLamp, share: number, first: boolean ) => through.map( ( _, b ) => this.numbers( [ ...way, far ], light, unit / share, lamps[ 0 ].way, first, b, air, eye, spent ) );
		const numbers = lamps.map( ( lamp, n ) => by( lamp.way, lamp, 1, n === 0 ) ), parts = lamps.map( ( lamp, n ) => lamp.parts?.map( ( { way, share }, k ) => by( way, lamp, share, n === 0 && k === 0 ) ) ?? [ numbers[ n ] ] );
		pass( 'sky, tables', ( p ) => through.forEach( ( t, b ) => step( 'make_through' ).run( p, { S: numbers[ 0 ][ b ].S, table_out: t }, ceil( THROUGH[ 0 ], 8 ), ceil( THROUGH[ 1 ], 8 ) ) ) );
		pass( 'sky, turned often', ( p ) => through.forEach( ( t, b ) => step( 'make_many' ).run( p, { S: numbers[ 0 ][ b ].S, smooth_: smooth, through: t, table_out: many[ b ] }, ceil( MANY[ 0 ], 4 ), ceil( MANY[ 1 ], 4 ) ) ) );
		numbers.forEach( ( one, n ) => one.forEach( ( { S, M }, b ) => {

			const tables: Bindings = { S, M: M( 0 ), smooth_: smooth, through: through[ b ], many: many[ b ] };
			for ( const part of parts[ n ] ) {

				for ( let k = 0; k < STRIPS; k ++ ) pass( 'sky, all round', ( p ) => step( 'all_round' ).run( p, { ...tables, S: part[ b ].S, M: part[ b ].M( k * ROUND[ 1 ] / STRIPS ), sum: round }, ceil( ROUND[ 0 ], 8 ), ceil( ROUND[ 1 ] / STRIPS, 8 ) ) );
				for ( let k = 0; k < SLABS; k ++ ) pass( 'sky, air', ( p ) => step( 'up_to' ).run( p, { ...tables, S: part[ b ].S, M: part[ b ].M( k * AIR[ 2 ] / SLABS ), sum: deep }, ceil( AIR[ 0 ], 4 ), ceil( AIR[ 1 ], 4 ), ceil( AIR[ 2 ] / SLABS, 4 ) ) );

			}
			pass( 'sky, comes down', ( p ) => {

				step( 'comes_down' ).run( p, { ...tables, sum: down }, 1 );
				if ( n === 0 ) step( 'from_beyond' ).run( p, { ...tables, sum: into.leaves }, 4 );

			} );

		} ) );
		pass( 'sky, lay', ( p ) => {

			lay( 'round' ).run( p, { sum: round, flat_: into.world }, ceil( ROUND[ 0 ], 8 ), ceil( ROUND[ 1 ], 8 ) );
			lay( 'air' ).run( p, { sum: deep, light: into.light, left: into.left }, ceil( AIR[ 0 ], 4 ), ceil( AIR[ 1 ], 4 ), ceil( AIR[ 2 ], 4 ) );

		} );
		out.push( ( encoder ) => encoder.copyBufferToBuffer( down, 0, into.lamps, 0, 16 * 16 ) );
		pass( 'sky, on the ground', ( p ) => lay( 'on_ground' ).run( p, { picture: into.world, total: into.lamps }, 1 ) );
		return { works: out, spent };

	}

	private numbers( way: readonly number[], light: SkyLamp[ 'light' ], unit: number, turn: SkyLamp[ 'way' ], first: boolean, b: number, air: Air, high: number, spent: GpuBuffer[] ): { S: GpuBuffer; M: ( from: number ) => GpuBuffer } {

		const four = ( f: ( w: number, k: number ) => number ) => [ 0, 1, 2, 3 ].map( ( i ) => f( WAVES[ 4 * b + i ], 4 * b + i ) );
		const haze = ( w: number ) => air.haze * ( w / 550 ) ** - air.slope, S = new ArrayBuffer( 160 ), f = new Float32Array( S );
		f.set( [
			...four( ( w ) => thinAt( w, air ) ), ...four( haze ), ...four( ( w ) => air.ozone * 2.687e20 / 15000 * told( OZONE, w ) * 1e3 ), ...four( ( w ) => haze( w ) * air.eaten ),
			...four( ( _, k ) => SUNS[ k ] * ( typeof light === 'object' ? light[ k ] : light ?? 1 ) * ( air.sun ? atWave( air.sun, WAVES[ k ] ) : 1 ) / unit ), ...four( () => air.ground ), ...way, air.low, air.lean, high,
		] );
		new Uint32Array( S )[ 31 ] = 96;
		f.set( [ 0, 0, 20, 4, ...four( ( w ) => air.dust * ( w / 550 ) ** - 1.2 ) ], 32 );
		const M = new Float32Array( 24 );
		M.set( [ ...TO.flatMap( ( row ) => four( ( _, k ) => row[ k ] ) ), ...four( ( _, k ) => SUNS[ k ] ), ...WHITE.map( ( v ) => 1 / v ), first ? 1 : 0, Math.atan2( turn[ 1 ], turn[ 0 ] ) ] );
		const kept = ( one: GpuBuffer ) => {

			spent.push( one );
			return one;

		};
		return { S: kept( this.kit.uniform( 'sky, numbers', f ) ), M: ( from ) => {

			M[ 21 ] = from;
			return kept( this.kit.uniform( 'sky, colours', M ) );

		} };

	}

	destroy(): void {

		for ( const one of [ this.world, this.light, this.left, this.lamps, this.round, this.deep, this.down, this.leaves, ...this.through, ...this.many, ...this.spent ] ) one.destroy();

	}

}
