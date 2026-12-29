// What stands beyond the air: the great moon, the stars, the Milky Way and the coloured light, put together (beyond.wgsl).
//
// `all_round` tells what of it lights the clouds and what the sea mirrors; `picture` makes a camera's picture of it, to lay
// behind the clouds and the light of the air. Its light is in the units that the clear sky was given.
import { WAVES, WHITE, type AirTables, type SkyLamp } from '../clouds/ClearSky.ts';
import type { View } from '../clouds/Lists.ts';
import { BUFFER, TEXTURE, type Bindings, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { Curtains, type CurtainLook, type CurtainsAt } from './Curtains.ts';
import { METEORS, type Meteor } from './Meteors.ts';
import { EVEN, milkyWay } from './MilkyWay.ts';
import { Moon, SEEN, type MoonLook } from './Moon.ts';
import { shader } from './shaders.ts';
import { GALAXY, across, starTable, times, turning, type M3, type Turning } from './Stars.ts';

export interface Heaven {
	moon?: MoonLook;
	/** how the sky has turned, how bright its stars are, and the Milky Way beside them */
	stars?: Turning & { bright: number; milky: number };
	curtains?: Partial<CurtainLook>;
	meteors?: readonly Meteor[];
	/** by how much all that is to look steady is made fainter (Hours.ts, `lens`) */
	faint: number;
}
/** The least that a night sky sends of itself. */
const AIRGLOW = [ 0.0004, 0.001, 0.0015 ];
const ROUND = [ 2048, 512 ] as const, LESS = 8;
/** Places that stand for all of the coloured light, as a lamp for the air. */
const PLACES = 14;
/** Numbers of `Night` in beyond.wgsl. */
const NUMBERS = 144;
/** A moon that nobody sees. */
const DARK: MoonLook = { way: [ 0, 0, - 1 ], wide: 1, bright: 0, lamp: 1, even: 0 };
const STILL: M3 = [ [ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ] ];
const columns = ( m: M3 ) => across( m ).flatMap( ( c ) => [ ...c, 0 ] );

export class Beyond {

	/** the upper half of the round (lamp.wgsl, `dome_at`): what lights the clouds and the sea; and what the sea mirrors, the moon among it */
	readonly aglow: GpuTexture;
	readonly mirror: GpuTexture;
	readonly moon: Moon;
	private readonly curtains: Curtains;
	private readonly smooth: GpuSampler;
	private sky: { chart: GpuTexture; stars: GpuBuffer; first: GpuBuffer; near: GpuBuffer; brightest: Float32Array } | null = null;
	/** the numbers of a camera's picture and of the round, each beside the moon's own */
	private readonly numbers: Record<'view' | 'round', { B: GpuBuffer; S: GpuBuffer }>;

	/** `clear`: the air before it, which may be changed for another's. */
	constructor( private readonly kit: Kit, public clear: AirTables ) {

		const usage = TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC;
		this.aglow = kit.texture( 'beyond, lights the clouds', 'rgba16float', ROUND, usage );
		this.mirror = kit.texture( 'beyond, mirrored', 'rgba16float', ROUND, usage );
		this.moon = new Moon( kit );
		this.curtains = new Curtains( kit );
		this.smooth = kit.sampler( 'beyond', true, 'repeat' );
		const both = ( name: string ) => ( { B: kit.buffer( `beyond, ${ name }`, NUMBERS * 4, BUFFER.UNIFORM | BUFFER.COPY_DST ), S: kit.buffer( `beyond, moon, ${ name }`, SEEN, BUFFER.UNIFORM | BUFFER.COPY_DST ) } );
		this.numbers = { view: both( 'view' ), round: both( 'round' ) };

	}

	/** Makes what never changes: the moon's ground, the Milky Way, the stars. `catalogue`: public/sky/stars.bin. */
	async grow( catalogue: ArrayBuffer ): Promise<void> {

		const { kit } = this, { chart, glimmer } = await milkyWay( kit ), { stars, first, near, brightest } = starTable( catalogue, glimmer );
		this.sky = { chart, brightest, stars: kit.filled( 'stars', stars ), first: kit.filled( 'stars, first of a cell', first ), near: kit.filled( 'stars, near a cell', near ) };
		await this.moon.grow();

	}

	/** The coloured light goes on, to a second of the scene's clock. */
	goOn( s: number, curtains: CurtainsAt ): void {

		this.curtains.goOn( s, curtains );

	}

	/** The coloured light of a single picture. */
	make( { curtains }: Pick<Heaven, 'curtains'> ): void {

		this.curtains.make( curtains );

	}

	/** What stands there now. What the air leaves of it comes from the clear sky's last update. */
	all_round( heaven: Heaven, unit: number ): void {

		const { kit, aglow, mirror } = this, lights = this.lights( heaven, { round: true, size: ROUND }, unit );
		kit.computing( 'beyond, round', ( pass ) => kit.compute( 'beyond, round', shader( 'beyond.wgsl' ), 'all_round' ).run( pass, { ...lights, out: aglow, mirror_out: mirror }, ROUND[ 0 ] / 8, ROUND[ 1 ] / 8 ) );

	}

	/** Adds its light to what the clear sky brings to level ground; after each update of that. */
	on_ground(): void {

		const { kit, clear, aglow } = this;
		kit.computing( 'beyond, on the ground', ( pass ) => kit.compute( 'beyond, on the ground', shader( 'beyond.wgsl' ), 'on_ground' ).run( pass, { aglow, lamps: clear.lamps }, 1 ) );

	}

	/** The coloured light as a lamp for the air; null if there is hardly any. `share`: how much of it lights the air. */
	async lamp( share: number, unit: number ): Promise<SkyLamp | null> {

		const { kit, aglow } = this, [ w, h ] = [ ROUND[ 0 ] / LESS, ROUND[ 1 ] / LESS ], less = kit.buffer( 'beyond, small', w * h * 16 ), Q = kit.uniform( 'beyond, small', Uint32Array.of( LESS, 0, 0, 0 ) );
		kit.computing( 'beyond, small', ( pass ) => kit.compute( 'beyond, small', shader( 'beyond.wgsl' ), 'shrink' ).run( pass, { Q, whole: aglow, less }, w / 8, h / 8 ) );
		const p = new Float32Array( await kit.read( less ) ), light = [ 0, 0, 0 ], upTo: number[] = [];
		[ less, Q ].forEach( ( b ) => b.destroy() );
		let all = 0;
		for ( let k = 0; k < w * h; k ++ ) {

			const e = ( 1 - ( Math.floor( k / w ) + 0.5 ) / h ) * Math.PI / 2, falls = Math.sin( e ) * Math.cos( e ) * Math.PI / 2 / h * 2 * Math.PI / w * share * unit;
			for ( let c = 0; c < 3; c ++ ) {

				light[ c ] += p[ 4 * k + c ] * falls;
				all += p[ 4 * k + c ] * falls / Math.sin( e );

			}
			upTo.push( all );

		}
		if ( Math.max( ...light ) < 1e-5 ) return null;
		const parts = Array.from( { length: PLACES }, ( _, n ) => {

			const at = upTo.findIndex( ( v ) => v > ( n + 0.5 ) / PLACES * all ), e = ( 1 - ( Math.floor( at / w ) + 0.5 ) / h ) * Math.PI / 2, a = ( 0.5 - ( at % w + 0.5 ) / w ) * 2 * Math.PI;
			return { way: [ Math.cos( e ) * Math.cos( a ), Math.cos( e ) * Math.sin( a ), Math.sin( e ) ] as const, share: 1 / PLACES };

		} );
		const mid = [ 0, 1, 2 ].map( ( k ) => parts.reduce( ( s, { way } ) => s + way[ k ], 0 ) ), l = Math.hypot( ...mid ), [ r, g, b ] = light.map( ( v, c ) => v / WHITE[ c ] );
		const by = ( wave: number ) => wave < 540 ? b + ( g - b ) * Math.max( ( wave - 450 ) / 90, 0 ) : g + ( r - g ) * Math.min( ( wave - 540 ) / 75, 1 );
		return { way: [ mid[ 0 ] / l, mid[ 1 ] / l, mid[ 2 ] / l ], light: WAVES.map( by ), parts };

	}

	/** Its light in a camera's picture. The caller lets the texture go. `fronts`: how deep what stands before the sky lies in it, 0 where nothing does: behind that it stays black. */
	picture( heaven: Heaven, view: View, unit: number, fronts?: GpuTexture ): GpuTexture {

		const { kit } = this, out = kit.passing( 'beyond, picture', 'rgba16float', view.size, TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC ), lights = this.lights( heaven, view, unit );
		kit.computing( 'beyond, picture', ( pass ) => kit.compute( 'beyond, picture', shader( 'beyond.wgsl' ), fronts ? 'view_past' : 'view' ).run( pass, { ...lights, ...fronts && { fronts }, out }, Math.ceil( view.size[ 0 ] / 8 ), Math.ceil( view.size[ 1 ] / 8 ) ) );
		return out;

	}

	private lights( { moon, stars, curtains, meteors = [], faint }: Heaven, view: View | { round: true; size: readonly [ number, number ] }, unit: number ): Bindings {

		const { kit, clear, smooth, sky } = this, round = 'round' in view, [ w, h ] = view.size, { B, S } = this.numbers[ round ? 'round' : 'view' ];
		if ( ! sky ) throw new Error( 'beyond: not grown yet' );
		const { bindings: drapes, share } = this.curtains.seen, f = new Float32Array( NUMBERS ), to = stars ? turning( stars ) : STILL;
		f.set( [ ...round ? [ 0, 0, 0 ] : view.right, 0, ...round ? [ 0, 0, 0 ] : view.up, share, ...round ? [ 0, 0, 0 ] : view.ahead, curtains ? curtains.strength ?? 1 : 0 ] );
		f.set( [ Math.max( 0.75 * w / 1920, 0.55 ), stars?.bright ?? 0, ...columns( to ), ...columns( times( GALAXY, to ) ), ...AIRGLOW.map( ( v ) => v * faint ), ( stars?.milky ?? 0 ) * EVEN, unit, moon?.lamp ?? 1 ], 14 );
		f.set( sky.brightest, 48 );
		new Uint32Array( f.buffer ).set( [ w, h ], 12 );
		meteors.slice( 0, METEORS ).forEach( ( { from, to, at, secs, light }, k ) => f.set( [ ...from, at, ...to, secs, light * faint ], 96 + 12 * k ) );
		new Uint32Array( f.buffer ).set( [ stars ? sky.brightest.length / 4 : 0, Math.min( meteors.length, METEORS ) ], 46 );
		kit.device.queue.writeBuffer( B, 0, f );
		return { B, ...this.moon.seen( moon ?? DARK, view, S ), ...drapes, chart: sky.chart, smooth_: smooth, leaves: clear.leaves, first: sky.first, near_: sky.near, stars: sky.stars };

	}

	destroy(): void {

		this.moon.destroy();
		this.curtains.destroy();
		for ( const { B, S } of Object.values( this.numbers ) ) [ B, S ].forEach( ( b ) => b.destroy() );
		for ( const one of [ this.aglow, this.mirror, this.sky?.chart, this.sky?.stars, this.sky?.first, this.sky?.near ] ) one?.destroy();

	}

}
