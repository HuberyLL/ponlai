// The clear sky for a sky that is seen live.
//
// To work it out takes many times as long as a frame has, and it changes slowly. So it is worked out for moments a little ahead,
// one small work after the other (ClearSky.ts, `works`), and a frame shows it between the two moments that it lies between.
import { BUFFER, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import type { Air } from './Air.ts';
import { airTables, type AirTables, type ClearSky, type SkyLamp, type Work } from './ClearSky.ts';
import { shader } from './shaders.ts';

/** What lights the air at a moment. `eye`: km over the sea; `unit`: how much light counts as 1. */
export interface AirState { lamps: readonly SkyLamp[]; air: Air; eye: number; unit: number }
/** s from one moment to the next, at least; and works in a frame, if there are many. */
const APART = 0.75, WORKS = 3, FRAMES = 60;
/** Works for a lamp, or for each part of a wide one, more or less. */
const EACH = 25;
interface Moment { at: number; state: AirState; tables: AirTables; works: Work[]; spent: GpuBuffer[] }

/** Whether nobody could tell two skies apart: all their numbers are the same within a thousandth. */
function alike( a: AirState, b: AirState ): boolean {

	const numbers = ( one: unknown ): number[] => typeof one === 'number' ? [ one ] : one && typeof one === 'object' ? Object.values( one ).flatMap( numbers ) : [], p = numbers( a ), q = numbers( b );
	return p.length === q.length && p.every( ( v, k ) => Math.abs( v - q[ k ] ) <= 1e-3 * Math.max( Math.abs( v ), Math.abs( q[ k ] ), 1e-3 ) );

}

export class LiveAir implements AirTables {

	readonly world: GpuTexture;
	readonly light: GpuTexture;
	readonly left: GpuTexture;
	readonly lamps: GpuBuffer;
	readonly leaves: GpuBuffer;
	private readonly all: AirTables[];
	private readonly B: GpuBuffer;
	private readonly around: GpuSampler;
	private first: Moment | null = null;
	private second: Moment | null = null;
	/** the moment after the second, and what of its works is still to be done */
	private third: Moment | null = null;
	/** what works needed that are done, and may go when the frame is sent off */
	private spent: GpuBuffer[] = [];

	constructor( private readonly kit: Kit, private readonly clear: ClearSky ) {

		const now = airTables( kit );
		[ this.world, this.light, this.left, this.lamps, this.leaves ] = [ now.world, now.light, now.left, now.lamps, now.leaves ];
		this.all = [ now, ...[ 0, 1, 2 ].map( () => airTables( kit ) ) ];
		this.B = kit.buffer( 'sky, between', 32, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.around = kit.sampler( 'sky, between', true, 'repeat' );

	}

	/** Goes on to the scene's second `s`, `seconds` after the last frame; `at` tells how things are at any second, a little ahead too. What a frame shows is in `unit`. */
	frame( encoder: Encoder, s: number, seconds: number, at: ( s: number ) => AirState, state = at( s ) ): void {

		this.spent.splice( 0 ).forEach( ( b ) => b.destroy() );
		if ( ! this.first || ! this.second || s < this.first.at || ( this.third && s > this.third.at ) ) {

			// a new beginning: both moments at once
			const [ , a, b ] = this.all;
			if ( this.third ) this.spent.push( ...this.third.spent );
			this.third = null;
			this.first = this.moment( s, state, a );
			this.run( encoder, this.first, Infinity );
			this.second = this.moment( s + APART, at( s + APART ), b );
			this.run( encoder, this.second, Infinity );

		}
		if ( s >= this.second.at ) {

			if ( this.third ) this.run( encoder, this.third, Infinity );
			const spare = this.first.tables;
			if ( this.third ) [ this.first, this.second, this.third ] = [ this.second, this.third, null ];
			else {

				const next = this.second.at + APART;
				[ this.first, this.second ] = [ this.second, this.moment( next, at( next ), spare ) ];
				this.run( encoder, this.second, Infinity );

			}

		}
		if ( ! this.third ) {

			// as far ahead as its works need, if few are done in each frame
			const tables = this.spare( this.first.tables, this.second.tables ), many = at( this.second.at + APART ).lamps.reduce( ( n, lamp ) => n + EACH * ( lamp.parts?.length ?? 1 ), 0 ), next = this.second.at + Math.max( APART, many / WORKS / FRAMES );
			const state = at( next );
			// ( deep in the night nothing changes for hours: then the tables of before are those of after, too )
			this.third = alike( state, this.second.state ) ? { at: next, state, tables: this.second.tables, works: [], spent: [] } : this.moment( next, state, tables );

		}
		// so many that it is done when it is needed, by how fast frames follow one another: were some left over, they would all fall to one
		const { first, second, third } = this, left = Math.max( ( second.at - s ) / Math.max( seconds, 1 / 240 ) - 2, 1 );
		this.run( encoder, third, Math.ceil( third.works.length / left ) );
		this.between( encoder, first, second, ( s - first.at ) / ( second.at - first.at ), state );

	}

	/** The next frame begins with it from nothing. */
	anew(): void {

		this.first = null;

	}

	private spare( ...used: readonly AirTables[] ): AirTables {

		return this.all.slice( 1 ).find( ( t ) => ! used.includes( t ) )!;

	}

	private moment( at: number, state: AirState, tables: AirTables ): Moment {

		return { at, state, tables, ...this.clear.works( state.lamps, state.air, state.eye, state.unit, tables ) };

	}

	private run( encoder: Encoder, { works, spent }: Moment, many: number ): void {

		works.splice( 0, many ).forEach( ( work ) => work( encoder ) );
		if ( works.length === 0 ) this.spent.push( ...spent.splice( 0 ) );

	}

	private between( encoder: Encoder, a: Moment, b: Moment, share: number, now: AirState ): void {

		const { kit, B, around, world, light, left, lamps, leaves } = this, code = shader( 'between.wgsl' ), step = ( name: string ) => kit.compute( `sky, ${ name } now`, code, name ), turn = ( { lamps: [ { way } ] }: AirState ) => Math.atan2( way[ 1 ], way[ 0 ] ) / ( 2 * Math.PI ), on = turn( now );
		kit.device.queue.writeBuffer( B, 0, Float32Array.of( Math.min( Math.max( share, 0 ), 1 ), 0, a.state.unit / now.unit, b.state.unit / now.unit, on - turn( a.state ), on - turn( b.state ), 0, 0 ) );
		const pass = encoder.beginComputePass( { label: 'sky, now' } ), two = ( name: 'lamps' | 'leaves' ) => ( { first: a.tables[ name ], second: b.tables[ name ] } );
		step( 'world' ).run( pass, { B, world_a: a.tables.world, world_b: b.tables.world, world_out: world }, world.width / 8, world.height / 8 );
		step( 'air' ).run( pass, { B, around, light_a: a.tables.light, light_b: b.tables.light, left_a: a.tables.left, left_b: b.tables.left, light_out: light, left_out: left }, light.width / 4, Math.ceil( light.height / 4 ), light.depthOrArrayLayers / 4 );
		step( 'lamps' ).run( pass, { B, ...two( 'lamps' ), out: lamps }, 1 );
		step( 'leaves' ).run( pass, { B, ...two( 'leaves' ), out: leaves }, 4 );
		pass.end();

	}

	destroy(): void {

		for ( const { world, light, left, lamps, leaves } of this.all ) for ( const one of [ world, light, left, lamps, leaves ] ) one.destroy();
		this.B.destroy();

	}

}
