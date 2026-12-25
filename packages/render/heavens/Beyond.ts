// What stands beyond the air: the great moon, the stars, the Milky Way and the coloured light, put together (beyond.wgsl).
//
// `all_round` tells what of it lights the clouds and what the sea mirrors; `picture` makes a camera's picture of it, to lay
// behind the clouds and the light of the air. Its light is in the units that the clear sky was given.
import { WAVES, WHITE, type ClearSky, type SkyLamp } from '../clouds/ClearSky.ts';
import type { View } from '../clouds/Lists.ts';
import { TEXTURE, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { Curtains, type CurtainLook } from './Curtains.ts';
import { METEORS, type Meteor } from './Meteors.ts';
import { EVEN, milkyWay } from './MilkyWay.ts';
import { Moon, type MoonLook } from './Moon.ts';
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

	constructor( private readonly kit: Kit, private readonly clear: ClearSky ) {

		const usage = TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC;
		this.aglow = kit.texture( 'beyond, lights the clouds', 'rgba16float', ROUND, usage );
		this.mirror = kit.texture( 'beyond, mirrored', 'rgba16float', ROUND, usage );
		this.moon = new Moon( kit );
		this.curtains = new Curtains( kit );
		this.smooth = kit.sampler( 'beyond', true, 'repeat' );

	}

	/** Makes what never changes: the moon's ground, the Milky Way, the stars. `catalogue`: public/sky/stars.bin. */
	async grow( catalogue: ArrayBuffer ): Promise<void> {

		const { kit } = this, { chart, glimmer } = await milkyWay( kit ), { stars, first, near, brightest } = starTable( catalogue, glimmer );
		this.sky = { chart, brightest, stars: kit.filled( 'stars', stars ), first: kit.filled( 'stars, first of a cell', first ), near: kit.filled( 'stars, near a cell', near ) };
		await this.moon.grow();

	}

	/** What stands there now. What the air leaves of it comes from the clear sky's last update. */
	all_round( heaven: Heaven, unit: number ): void {

		const { kit, aglow, mirror } = this, view = { round: true, size: ROUND } as const, groups = [ ROUND[ 0 ] / 8, ROUND[ 1 ] / 8 ] as const;
		if ( heaven.curtains ) this.curtains.set( heaven.curtains );
		const lights = this.lights( heaven, view, unit );
		kit.computing( 'beyond, round', ( pass ) => kit.compute( 'beyond, round', shader( 'beyond.wgsl' ), 'all_round' ).run( pass, { ...lights.bindings, out: aglow, mirror_out: mirror }, ...groups ) );
		lights.free();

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

	/** Its light in a camera's picture. The caller lets the texture go. */
	picture( heaven: Heaven, view: View, unit: number ): GpuTexture {

		const { kit } = this, out = kit.texture( 'beyond, picture', 'rgba16float', view.size, TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC ), lights = this.lights( heaven, view, unit );
		kit.computing( 'beyond, picture', ( pass ) => kit.compute( 'beyond, picture', shader( 'beyond.wgsl' ), 'view' ).run( pass, { ...lights.bindings, out }, Math.ceil( view.size[ 0 ] / 8 ), Math.ceil( view.size[ 1 ] / 8 ) ) );
		lights.free();
		return out;

	}

	private lights( { moon, stars, curtains, meteors = [], faint }: Heaven, view: View | { round: true; size: readonly [ number, number ] }, unit: number ) {

		const { kit, clear, smooth, sky } = this, [ w, h ] = view.size, none = () => kit.buffer( 'beyond, nothing', w * h * 16 );
		if ( ! sky ) throw new Error( 'beyond: not grown yet' );
		const disc = moon ? this.moon.picture( moon, view ) : none(), glow = curtains ? this.curtains.picture( view ) : none(), B = new Float32Array( 144 ), to = stars ? turning( stars ) : STILL;
		if ( ! ( 'round' in view ) ) B.set( [ ...view.right, 0, ...view.up, 0, ...view.ahead, 0 ] );
		B.set( [ Math.max( 0.75 * w / 1920, 0.55 ), stars?.bright ?? 0, ...columns( to ), ...columns( times( GALAXY, to ) ), ...AIRGLOW.map( ( v ) => v * faint ), ( stars?.milky ?? 0 ) * EVEN, unit, moon?.lamp ?? 1 ], 14 );
		B.set( sky.brightest, 48 );
		new Uint32Array( B.buffer ).set( [ w, h ], 12 );
		meteors.slice( 0, METEORS ).forEach( ( { from, to, at, secs, light }, k ) => B.set( [ ...from, at, ...to, secs, light * faint ], 96 + 12 * k ) );
		new Uint32Array( B.buffer ).set( [ stars ? sky.brightest.length / 4 : 0, Math.min( meteors.length, METEORS ) ], 46 );
		const numbers = kit.uniform( 'beyond', B );
		return { bindings: { B: numbers, moon: disc, curtains: glow, chart: sky.chart, smooth_: smooth, leaves: clear.leaves, first: sky.first, near_: sky.near, stars: sky.stars }, free: () => [ disc, glow, numbers ].forEach( ( b ) => b.destroy() ) };

	}

	destroy(): void {

		this.moon.destroy();
		this.curtains.destroy();
		for ( const one of [ this.aglow, this.mirror, this.sky?.chart, this.sky?.stars, this.sky?.first, this.sky?.near ] ) one?.destroy();

	}

}
