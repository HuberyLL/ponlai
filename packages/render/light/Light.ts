// All the light of one place: the sun or the moon, the sky, fires and lamps, the mist, and what things
// send one another.
//
// `stand` says round which place it is worked out, `shine` what shines. `work` hands back what is then
// to be done as named pieces in their order, to be run at once or spread over frames, and `shade` adds
// the light of one picture to a sum. Whatever the weather and the hour, the pieces and their numbers
// are the same: only what shines differs.
import type { ComputeStep, GpuBuffer, GpuTexture, Kit } from './Gpu.ts';
import { skyDirections, type Vec } from './Directions.ts';
import { glossTable } from './Gloss.ts';
import { Lamps, type Lamp } from './Lamps.ts';
import { Maps, STILL, type Sway } from './Maps.ts';
import { sharedOut, type Panorama } from './Sky.ts';
import { Skylight } from './Skylight.ts';
import { Sunlight, type Beam } from './Sunlight.ts';
import { Volume, type Mist, type Stuff } from './Volume.ts';
import common from './common.wgsl?raw';
import volumeCode from './volume.wgsl?raw';
import levelsCode from './levels.wgsl?raw';
import floorCode from './floor.wgsl?raw';
import mistCode from './mist.wgsl?raw';
import walkCode from './walk.wgsl?raw';
import sunCode from './sun.wgsl?raw';
import skyCode from './sky.wgsl?raw';
import airCode from './air.wgsl?raw';
import lampCode from './lamps.wgsl?raw';
import glossCode from './gloss.wgsl?raw';
import probesCode from './probes.wgsl?raw';
import thingCode from './thing.wgsl?raw';
import shade from './shade.wgsl?raw';
import lamplit from './lamplit.wgsl?raw';
import shafts from './shafts.wgsl?raw';

/** What shines on a place, and through what. */
export interface Shining {
	/** the sun or the moon; null when clouds hide it */
	sun: Beam | null;
	sky: Panorama;
	lamps?: readonly Lamp[];
	mist?: Mist | null;
}

/** Where light is worked out, and how finely. */
export interface Round {
	middle: Vec;
	/** how far the finest maps of the trees reach, metres */
	wide: number;
	/** how large the finest cells are, metres */
	cell: number;
}

/** One picture as the scene wrote it down, without any light (thing.wgsl). */
export interface Seen { readonly width: number; readonly height: number; readonly eye: GpuBuffer; readonly depth: GpuTexture; readonly front: GpuTexture; readonly through: GpuTexture; readonly facing: GpuTexture; readonly kind: GpuTexture }

export interface Piece { name: string; run(): void }

/** Directions over the sun's disc; over the sky, as each place in the picture asks them, and as the
 * probes do, so many at a time; and texels across their maps. */
const SUN = { directions: 16, size: 2048 }, SKY = { directions: 64, size: 1024 }, PAST = { directions: 256, size: 1024, together: 16 };
/** How high trees stand, and how far off they still cast shade on what is seen, metres. */
const TALL = 26, FAR = 64;
/** How high over the ground the crowns stand, on the whole. */
const CROWNS = 9;

/** For a camera near by, round a place a little ahead of it; for one that looks from afar, round what it looks at. */
export function roundView( eye: Vec, target: Vec ): Round {

	const off = Math.hypot( ...eye.map( ( e, i ) => e - target[ i ] ) ), near = off < 20, ahead = near ? 0.35 : 1;
	return { middle: [ eye[ 0 ] + ( target[ 0 ] - eye[ 0 ] ) * ahead, 0, eye[ 2 ] + ( target[ 2 ] - eye[ 2 ] ) * ahead ], wide: Math.round( 12 + off * 0.35 ), cell: near ? 0.1 : 0.2 };

}

export class Light {

	private readonly sunlight: Sunlight;
	private readonly skylight: Skylight;
	private readonly past: Maps;
	private readonly volume: Volume;
	private lamps: Lamps;
	private readonly gloss: GpuBuffer;
	private readonly choice: GpuBuffer;
	private readonly march: GpuBuffer;
	private readonly steps: Record<'shade' | 'lamplit' | 'shafts', ComputeStep>;
	private readonly sway: Sway;
	private middle: Vec = [ 0, 0, 0 ];
	private moved = true;
	private shining: Shining = { sun: null, sky: { width: 4, height: 2, data: new Float32Array( 32 ) } };

	constructor( private readonly kit: Kit, private readonly stuff: Stuff, private readonly round: Omit<Round, 'middle'> ) {

		// (each level about twice as wide as the one within it: a branch's shadow is lost where a texel is as wide as the branch)
		const rings = [ round.wide ];
		while ( rings.at( - 1 )! * 3 < FAR ) rings.push( Math.round( rings.at( - 1 )! * 2.1 ) );
		rings.push( FAR );
		const tall = rings.map( () => TALL );
		this.sunlight = new Sunlight( kit, stuff, { ...SUN, low: [ 6, 20, 45 ], lowTall: [ 4, 6, 8 ], high: rings, highTall: tall, blend: 0.012, crowns: CROWNS } );
		this.skylight = new Skylight( kit, stuff, { ...SKY, near: [ 8, 22 ], nearTall: [ 4, TALL ], wide: rings, wideTall: tall } );
		this.past = new Maps( kit, stuff, { label: 'sky past the high things', size: PAST.size, count: PAST.together, reaches: [ 14, 70 ], tall: [ 12, TALL ], which: [ 'high', 'ground' ] } );
		this.volume = new Volume( kit, stuff );
		this.lamps = new Lamps( kit, stuff, [] );
		this.gloss = kit.uniform( 'gloss table', glossTable() );
		this.choice = kit.uniform( 'choice', new Uint32Array( 4 ) );
		this.march = kit.uniform( 'march', new Uint32Array( 4 ) );
		this.sway = stuff.sway ?? STILL;
		const step = ( label: string, ...code: string[] ) => kit.compute( label, common + code.join( '\n' ) ), thing = this.sway.code + thingCode;
		this.steps = {
			shade: step( 'shade', volumeCode, levelsCode, floorCode, mistCode, walkCode, sunCode, skyCode, glossCode, probesCode, thing, shade ),
			lamplit: step( 'shade by lamps', mistCode, glossCode, thing, lampCode, lamplit ),
			shafts: step( 'shafts', volumeCode, levelsCode, mistCode, sunCode, skyCode, airCode, probesCode, shafts ),
		};

	}

	/** Works it out round this place from now on. */
	stand( middle: Vec ): void {

		this.middle = middle;
		this.moved = true;

	}

	shine( shining: Shining ): void {

		if ( shining.lamps !== this.shining.lamps ) {

			this.lamps.destroy();
			this.lamps = new Lamps( this.kit, this.stuff, shining.lamps ?? [] );

		}
		this.shining = shining;

	}

	/** All there is to do now, in order. `bounces`: how many times light goes on from thing to thing; 0: only
	 * what comes straight from what shines. `afresh`: it starts in the dark; else it goes on from the light there
	 * was, so that a picture that follows the last one needs a bounce or two. `stirred`: how far the wind has
	 * moved the leaves since the last picture, metres. */
	work( { bounces = 6, afresh = true, stirred = 0 }: { bounces?: number; afresh?: boolean; stirred?: number } = {} ): Piece[] {

		const { sunlight, skylight, past, volume, lamps, middle, shining: { sun, sky, mist = null } } = this, pieces: Piece[] = [], piece = ( name: string, run: () => void ) => pieces.push( { name, run } );
		piece( 'sun', () => {

			sunlight.aim( sun, middle, this.stuff.floor[ 0 ], afresh ? null : { stirred } );
			sunlight.draw();

		} );
		skylight.aim( sky, middle );
		// the probes ask the sky in more directions than the picture does, a few that lie far apart at a time
		const all = skyDirections( PAST.directions ), turns = PAST.directions / PAST.together, asked = all.map( ( _, i ) => all[ i % PAST.together * turns + Math.floor( i / PAST.together ) ] );
		if ( this.moved ) {

			piece( 'sky', () => skylight.draw() );
			piece( 'cells', () => {

				volume.stand( middle, this.round.cell );
				volume.fill();

			} );
			for ( let first = 0; first < asked.length; first += PAST.together ) piece( 'sky past', () => {

				past.aim( asked.slice( first, first + PAST.together ), asked.slice( 0, PAST.together ).map( () => [ 0, 0, 0 ] ), middle );
				past.draw();
				volume.askSky( past, first );

			} );

		}
		this.moved = false;
		piece( 'lamps', () => lamps.draw() );
		const shares = sharedOut( sky, asked );
		piece( 'light', () => {

			volume.lay( mist, sun );
			volume.seeSky( asked, shares );

		} );
		const brightest = Math.max( ...( sun?.light ?? [ 0 ] ).map( ( c ) => c * Math.PI ), ...[ 0, 1, 2 ].map( ( c ) => shares.reduce( ( s, one ) => s + one[ c ], 0 ) ), lamps.brightest );
		// (as many rays down as up, each opposite one that goes up)
		const up = skylight.toward, bright = sharedOut( sky, up ), rays = up.flatMap( ( d, i ): { toward: Vec; sky: Vec }[] => [ { toward: d, sky: bright[ i ] }, { toward: [ - d[ 0 ], - d[ 1 ], - d[ 2 ] ], sky: [ 0, 0, 0 ] } ] );
		piece( 'light', () => {

			if ( afresh ) volume.darken();
			if ( bounces > 0 || mist ) volume.light( sunlight.bindings, skylight.bindings, lamps.bindings, brightest );

		} );
		if ( afresh ) piece( 'passes', () => volume.pass( { rays, still: true } ) );
		// (without bounces the mist alone passes its own light on)
		for ( let i = 0; i < ( bounces > 0 ? bounces + ( afresh ? 1 : 0 ) : mist ? 6 : 0 ); i ++ ) piece( 'passes', () => volume.pass( { rays, still: bounces === 0 } ) );
		return pieces;

	}

	/** Adds the light of one picture to a sum of four numbers a pixel: red, green, blue, and whether something is there. `first`: starts the sum anew; `turn`: which frame of it this is. */
	shade( seen: Seen, sum: GpuBuffer, { first = true, turn = 0, glossOnly = false, backdrop = true }: { first?: boolean; turn?: number; glossOnly?: boolean; backdrop?: boolean } = {} ): void {

		const { kit, steps, sunlight, skylight, volume, lamps, gloss, choice, march } = this, { eye, depth, front, through, facing, kind } = seen;
		const queue = kit.device.queue, groups = [ Math.ceil( seen.width / 8 ), Math.ceil( seen.height / 8 ) ] as const, things = { eye, depth, front, through, facing, kind, choice, glossTable: gloss, sum, ...this.sway.bindings };
		queue.writeBuffer( choice, 0, new Uint32Array( [ first ? 1 : 0, skylight.nearLevels, glossOnly ? 1 : 0, backdrop ? 1 : 0 ] ) );
		queue.writeBuffer( march, 0, new Uint32Array( [ turn, 0, 0, 0 ] ) );
		kit.computing( 'shade', ( pass ) => steps.shade.run( pass, { ...sunlight.bindings, ...skylight.bindings, ...volume.bindings, ...volume.cells, ...things }, ...groups ) );
		if ( lamps.any ) kit.computing( 'shade by lamps', ( pass ) => steps.lamplit.run( pass, { ...volume.bindings, ...lamps.bindings, ...things }, ...groups ) );
		if ( this.shining.mist && ! glossOnly ) kit.computing( 'shafts', ( pass ) => steps.shafts.run( pass, { ...sunlight.bindings, ...skylight.bindings, ...volume.bindings, eye, depth, sum, how: march }, ...groups ) );

	}

	destroy(): void {

		for ( const one of [ this.sunlight, this.skylight, this.past, this.volume, this.lamps, this.gloss, this.choice, this.march ] ) one.destroy();

	}

}
