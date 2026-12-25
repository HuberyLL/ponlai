// What falls, splashes and drifts in the wood's air (rainfall.wgsl, adrift.wgsl), and the mist and the smoke in
// it (lying.wgsl, smoke.wgsl). Where each thing is, its shader tells from its number and the second alone; the
// light then lights them all alike, and they are laid over the frame.
import { BUFFER, Specks, TEXTURE, along, unit, type Glow, type GpuBuffer, type GpuTexture, type Kit, type Light, type Vapour } from '../../../packages/render/light/index.ts';
import type { Place, PlaceView } from './Place.ts';
import type { Things } from './Things.ts';
import common from '../../../packages/render/light/common.wgsl?raw';
import speck from '../../../packages/render/light/speck.wgsl?raw';
import rain from '../../../packages/render/light/rain.wgsl?raw';
import weather from './weather.wgsl?raw';
import rainfall from './rainfall.wgsl?raw';
import adrift from './adrift.wgsl?raw';
import cloudy from './cloudy.wgsl?raw';
import lying from './lying.wgsl?raw';
import smoke from './smoke.wgsl?raw';

/** While a frame is open: from which second on, and how long. */
export interface Open { from: number; long: number }

/** What drifts in the air: how many motes, and tufts of down, 0 to 1; how bright the spores are that glowing plants let go; whether the fire throws up sparks;
 * how many leaves fall, 0 to 1 (Leaffall.ts); how thick the mist is that lies on the ground, and the smoke over the fire, as what part of a beam a metre of it turns aside; how high that mist lies, metres. */
export interface Drifting { motes?: number; leaves?: number; seeds?: number; spores?: number; sparks?: boolean; mist?: number; high?: number; smoke?: number }

/** A number a shader says of itself. */
const told = ( code: string, name: string ) => + code.match( new RegExp( `const ${ name } = (\\d+)u;` ) )![ 1 ];

const RAIN = { streaks: told( rainfall, 'STREAKS' ), drips: told( rainfall, 'DRIPS' ), splashes: told( rainfall, 'SPLASHES' ) * told( rainfall, 'THROWN' ), hanging: 2 * told( rainfall, 'TIPS' ) };
const AIR = { motes: told( adrift, 'MOTES' ), seeds: told( adrift, 'SEEDS' ) * told( adrift, 'HAIRS' ), spores: told( adrift, 'SPORES' ), sparks: told( adrift, 'SPARKS' ) };
/** How far before the camera the rain is thickest, and what drifts, metres; and how many times more is seen of a drop
 * than it hides, and of a mote than it turns back: a true one is lost on a film, whose rain is made of larger ones. */
const BEFORE = 9, AHEAD = 5, SEEN = 16, SHOWN = 14;
/** The most places that spores rise from; and how far off the camera, metres. */
const SPRINGS = 256, NEAR = 14;
/** Texels across the block of uneven air. */
const BLOCK = 64;
const count = ( of: Record<string, number> ) => Object.values( of ).reduce( ( a, b ) => a + b, 0 );

export class Airborne {

	private readonly drops: Specks | null;
	private readonly falling: GpuBuffer;
	private readonly motes: Specks | null;
	private readonly adrift: GpuBuffer;
	private readonly springs: GpuBuffer;
	/** the mist on the ground, and the smoke: where they are asked for, and the numbers of each */
	private readonly vapours: { vapour: Vapour; numbers: GpuBuffer; now: () => number[] }[] = [];
	private readonly cloud: GpuTexture | null = null;
	private view: PlaceView = { eye: [ 0, 0, 0 ], target: [ 0, 0, - 1 ], fov: 40 };

	constructor( private readonly kit: Kit, private readonly place: Place, private readonly drifting: Drifting = {} ) {

		this.drops = place.weather.falls ? new Specks( kit, count( RAIN ) ) : null;
		this.falling = kit.uniform( 'falling', new Float32Array( 8 ) );
		const { motes, seeds, spores, sparks, mist, high = 0.35, smoke: smokes } = drifting;
		this.motes = motes || seeds || spores || sparks ? new Specks( kit, count( AIR ) ) : null;
		this.adrift = kit.uniform( 'adrift', new Float32Array( 20 ) );
		this.springs = kit.buffer( 'springs', SPRINGS * 32, BUFFER.STORAGE | BUFFER.COPY_DST );
		if ( ! mist && ! smokes ) return;
		const cloud = this.cloud = kit.texture( 'uneven air', 'rgba8unorm', [ BLOCK, BLOCK, BLOCK ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		kit.computing( 'uneven air', ( pass ) => kit.compute( 'uneven air', cloudy ).run( pass, { out: cloud }, BLOCK / 4, BLOCK / 4, BLOCK / 4 ) );
		const drifts = ( name: string, code: string, now: () => number[] ) => {

			const numbers = kit.uniform( name, new Float32Array( 8 ) );
			this.vapours.push( { numbers, now, vapour: { code: place.sway.code + code, bindings: { [ name ]: numbers, cloud, cloudy: kit.sampler( 'cloudy', true, 'repeat', 'repeat' ), ...place.sway.bindings } } } );

		};
		if ( mist ) drifts( 'lying', lying, () => [ mist, high ] );
		if ( smokes ) drifts( 'smoke', smoke, () => {

			const fire = place.embers();
			return fire ? [ ...fire.at, 0.6 * fire.wide, smokes ] : [ 0, 0, 0, 0, 0 ];

		} );

	}

	look( view: PlaceView ): void { this.view = view; }

	/** Says where everything is while a frame is open, and lights it. */
	fly( seen: Things, light: Light, turn: number, { from, long }: Open ): void {

		if ( this.drops ) this.rain( this.drops, seen, { from, long } );
		if ( this.motes ) this.drift( this.motes, seen, { from, long } );
		for ( const specks of [ this.drops, this.motes ] ) if ( specks ) light.air( specks, seen, turn );
		for ( const { numbers, now } of this.vapours ) this.kit.device.queue.writeBuffer( numbers, 0, Float32Array.from( now() ) );

	}

	/** A place so far before the camera, on its own level. */
	private before( far: number ): PlaceView[ 'eye' ] {

		const { eye, target } = this.view;
		return along( eye, unit( [ target[ 0 ] - eye[ 0 ], 0, target[ 2 ] - eye[ 2 ] ] ), far );

	}

	private rain( drops: Specks, seen: Things, { from, long }: Open ): void {

		const { kit, place, falling } = this;
		kit.device.queue.writeBuffer( falling, 0, Float32Array.from( [ from, long, SEEN, place.tips.count, ...this.before( BEFORE ), place.floor[ 0 ] ] ) );
		const code = [ common, speck, rain, weather, place.sway.code, rainfall ].join( '\n' ), all = { eye: seen.eye, falling, specks: drops.all, depth: seen.depth, kind: seen.kind, tips: place.tips.at, ...place.sway.bindings, ...place.weather.bindings };
		kit.computing( 'rainfall', ( pass ) => {

			for ( const [ name, n ] of Object.entries( RAIN ) ) kit.compute( name, code, name ).run( pass, all, n / 64 );

		} );

	}

	private drift( motes: Specks, seen: Things, { from, long }: Open ): void {

		const { kit, place, adrift: numbers, springs, view, drifting: { motes: many = 0, seeds = 0, spores = 0, sparks = false } } = this, { queue } = kit.device, fire = sparks ? place.embers() : null;
		const near = spores > 0 ? springsOf( place.shown, view ) : [];
		if ( near.length > 0 ) queue.writeBuffer( springs, 0, Float32Array.from( near.flatMap( ( { at, wide, light } ) => [ ...at, wide, ...light, 0 ] ) ) );
		const data = Float32Array.from( [ from + long / 2, long, many, SHOWN, ...this.before( AHEAD ), 0, ...( fire?.at ?? [ 0, 0, 0 ] ), fire?.wide ?? 0, ...( fire?.light ?? [ 0, 0, 0 ] ), spores, seeds, 0, 0, 0 ] );
		new Uint32Array( data.buffer )[ 7 ] = near.length;
		queue.writeBuffer( numbers, 0, data );
		const code = [ common, speck, place.sway.code, adrift ].join( '\n' ), all = { eye: seen.eye, adrift: numbers, specks: motes.all, springs, ...place.sway.bindings };
		kit.computing( 'adrift', ( pass ) => { for ( const [ name, n ] of Object.entries( AIR ) ) kit.compute( name, code, name ).run( pass, all, n / 64 ); } );

	}

	/** Lays it over a frame's lit things. */
	lay( seen: Things, frame: GpuBuffer, light: Light, turn: number ): void {

		for ( const { vapour } of this.vapours ) light.wisps( vapour, seen, frame, turn );
		for ( const specks of [ this.drops, this.motes ] ) specks?.lay( seen, frame, light.mist );

	}

	destroy(): void {

		for ( const one of [ this.drops, this.falling, this.motes, this.adrift, this.springs, this.cloud, ...this.vapours.map( ( v ) => v.numbers ) ] ) one?.destroy();

	}

}

/** The plants that glow round a view, the nearest first. */
function springsOf( glows: readonly Glow[], { eye, target }: PlaceView ): Pick<Glow, 'at' | 'wide' | 'light'>[] {

	const far = ( { at }: Glow ) => Math.hypot( at[ 0 ] - ( eye[ 0 ] + target[ 0 ] ) / 2, at[ 2 ] - ( eye[ 2 ] + target[ 2 ] ) / 2 );
	return glows.map( ( glow ) => ( { glow, off: far( glow ) } ) ).filter( ( { off } ) => off < NEAR ).sort( ( a, b ) => a.off - b.off ).slice( 0, SPRINGS ).map( ( { glow } ) => glow );

}
