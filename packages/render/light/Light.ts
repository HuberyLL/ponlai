// All the light of one place: the sun or a moon, the sky, fires and lamps, things that glow, the mist, and
// what things send one another.
//
// `stand` says round which place it is worked out, `shine` what shines. `work` hands back what is then
// to be done as named pieces in their order, to be run at once or spread over frames, and `shade` adds
// the light of one picture to a sum. Whatever the weather and the hour, the pieces and their numbers
// are the same: only what shines differs.
import type { Bindings, ComputeStep, GpuBuffer, GpuTexture, Kit } from './Gpu.ts';
import { TEXTURE } from './Gpu.ts';
import { DISC, cross, skyDirections, unit, type Vec } from './Directions.ts';
import { glossTable } from './Gloss.ts';
import { Floor } from './Floor.ts';
import { Glows, type Glow } from './Glows.ts';
import { Lamps, type Lamp } from './Lamps.ts';
import { Maps, STILL, levelsOf, type Sway } from './Maps.ts';
import { Moonlight } from './Moonlight.ts';
import { sharedOut, type Panorama } from './Sky.ts';
import { Skylight } from './Skylight.ts';
import { Sunlight, type Beam, type Beams } from './Sunlight.ts';
import { ALL, Volume, type Mist, type Near, type Stuff } from './Volume.ts';
import common from './common.wgsl?raw';
import volumeCode from './volume.wgsl?raw';
import levelsCode from './levels.wgsl?raw';
import floorCode from './floor.wgsl?raw';
import mistCode from './mist.wgsl?raw';
import walkCode from './walk.wgsl?raw';
import nobeam from './nobeam.wgsl?raw';
import skyCode from './sky.wgsl?raw';
import glossCode from './gloss.wgsl?raw';
import probesCode from './probes.wgsl?raw';
import thingCode from './thing.wgsl?raw';
import shade from './shade.wgsl?raw';
import lamplit from './lamplit.wgsl?raw';
import shafts from './shafts.wgsl?raw';
import unlit from './unlit.wgsl?raw';
import haloes from './haloes.wgsl?raw';
import evenly from './evenly.wgsl?raw';
import wispy from './wispy.wgsl?raw';
import wisps from './wisps.wgsl?raw';
import speckCode from './speck.wgsl?raw';
import airlit from './airlit.wgsl?raw';
import airlamps from './airlamps.wgsl?raw';
import casts from './casts.wgsl?raw';
import celllamps from './celllamps.wgsl?raw';
import fitted from './fitted.wgsl?raw';
import type { Specks } from './Specks.ts';

/** The face of a moon as the eye sees it: a square picture round its middle, up is up, four half floats a texel. The light it sends is its beam's. */
export interface Face { size: number; data: Uint16Array }

/** What shines on a place, and through what. */
export interface Shining {
	/** the sun or a moon; null when clouds hide it */
	sun: Beam | null;
	sky: Panorama;
	/** what the eye sees of the two where nothing stands: how much of the sky's light, all of it by default, and the moon's face */
	seen?: { sky?: number; face?: Face | null };
	lamps?: readonly Lamp[];
	/** plants, shining water; handed over anew only when something else glows */
	glows?: readonly Glow[];
	mist?: Mist | null;
}

/** One picture as the scene wrote it down, without any light (thing.wgsl). */
export interface Seen { readonly width: number; readonly height: number; readonly eye: GpuBuffer; readonly depth: GpuTexture; readonly front: GpuTexture; readonly through: GpuTexture; readonly facing: GpuTexture; readonly kind: GpuTexture; readonly glow: GpuTexture }

/** Vapour that drifts, low mist or smoke: how thick it is where (vapour.wgsl says what is asked), and what that code is asked with. It may ask how high the ground is (floor.wgsl). */
export interface Vapour { code: string; bindings: Bindings; /** its code says itself what fires and lamps send through it (`cells`) */ lamplit?: boolean }

export interface Piece { name: string; run(): void }

/** Directions over the sun's disc; over a great moon's; over the sky, as each place in the picture asks them, and as the
 * probes do, so many at a time; and texels across their maps. */
const SUN = { directions: 16, size: 2048 }, MOON = { directions: 64, size: 1024 }, SKY = { directions: 64, size: 1024 }, PAST = { directions: 256, size: 1024, together: 16 };
/** How far round the middle each level of the maps goes with which the probes ask the sky, metres, how high over it, and which levels' probes ask it: all they stand among is in it. */
const PASTS: readonly { reach: number; tall: number; serves: readonly number[] }[] = [ { reach: 20, tall: 12, serves: [ 0, 1 ] }, { reach: 116, tall: 26, serves: [ 2, 3, 4 ] }, { reach: 464, tall: 26, serves: [ 5, 6 ] }, { reach: 1856, tall: 26, serves: [ 7, 8 ] } ];
/** So many of the sky's maps, or of a great moon's, go after the camera with each picture. */
const MOST = 8;
/** After so many passes light has gone round often enough: what another one adds is not seen. */
const SETTLED = 8;
/** How high trees stand, and how far round the middle the maps of them reach, metres: a branch's shadow is lost where a texel is as wide as the branch. */
const TALL = 26, RINGS = [ 16, 32, 64 ];
/** And how far the sun's and the moon's go beyond them, one direction each. */
const BEYOND = [ 160, 480, 1440 ];
/** What stands farther than this toward the light from the places a map serves counts as standing there, metres: more than the highest sheet of the dapples is up its beam (Dapples.ts), and so little that a map of a wide land still tells a leaf from the next. */
const OVER = 45;
/** How high over the ground the crowns stand, on the whole. */
const CROWNS = 9;
/** Half the angle from which on a light is asked as a great moon is, not as the sun, radians. */
const GREAT = 0.02;

/** Round which place on the ground the light is worked out for a camera: a little ahead of one that is near by, what it looks at for one that looks from afar. */
export function middleOf( eye: Vec, target: Vec, groundAt: ( x: number, z: number ) => number ): Vec {

	const off = Math.hypot( ...eye.map( ( e, i ) => e - target[ i ] ) ), ahead = 0.35 + 0.65 * Math.min( 1, Math.max( 0, ( off - 10 ) / 20 ) ), [ x, z ] = [ 0, 2 ].map( ( a ) => eye[ a ] + ( target[ a ] - eye[ a ] ) * ahead );
	return [ x, groundAt( x, z ), z ];

}

export class Light {

	/** made when they are first asked for: a sunny day has no use for a great moon's maps */
	private sunlight: Sunlight | null = null;
	private moonlight: Moonlight | null = null;
	private readonly dark: Beams;
	private readonly floor: Floor;
	/** how much the land rises and falls, metres */
	private readonly relief: number;
	private readonly skylight: Skylight;
	private readonly past: Maps;
	private readonly volume: Volume;
	private lamps: Lamps;
	private glows: Glows;
	private readonly gloss: GpuBuffer;
	private readonly choice: GpuBuffer;
	private readonly march: GpuBuffer;
	private readonly halo: GpuBuffer;
	private readonly airy: GpuBuffer;
	private readonly behind: GpuBuffer;
	private readonly smooth;
	private face: GpuTexture;
	private readonly sway: Sway;
	private middle: Vec = [ 0, 0, 0 ];
	private moved = true;
	/** for each level of the maps with which the probes ask the sky: how many more times it is to be asked, some directions each time, and which are next; and which level was asked last */
	private asks = PASTS.map( () => 0 );
	private next = PASTS.map( () => 0 );
	private asked = 0;
	/** how many passes yet the light of all levels is to get, since what shines has changed; for how many pictures one level after another is to get some, since the camera has gone on; and which had its turn last */
	private unsettled = 0;
	private turns = 0;
	private served = 0;
	private shining: Shining = { sun: null, sky: { width: 4, height: 2, data: new Float32Array( 32 ) } };

	constructor( private readonly kit: Kit, private readonly stuff: Stuff ) {

		this.dark = { code: nobeam, bindings: { taps: kit.sampler( 'taps', false ) } };
		const [ lowest, highest ] = stuff.floor, relief = this.relief = highest - lowest;
		this.floor = new Floor( kit, stuff, lowest, highest );
		this.skylight = new Skylight( kit, stuff, { ...SKY, near: levelsOf( [ 8, 22 ], [ 4, TALL ], relief ), wide: levelsOf( RINGS, TALL, relief ), over: OVER } );
		this.past = new Maps( kit, stuff, { label: 'sky past the high things', size: PAST.size, count: PAST.together, levels: levelsOf( PASTS.map( ( p ) => p.reach ), PASTS.map( ( p ) => p.tall ), relief, true ), over: OVER, which: [ 'high', 'ground' ] } );
		this.volume = new Volume( kit, stuff, this.floor );
		this.sway = stuff.sway ?? STILL;
		this.lamps = new Lamps( kit, stuff, NONE );
		this.glows = new Glows( kit, NONE, this.sway );
		this.gloss = kit.uniform( 'gloss table', glossTable() );
		this.choice = kit.uniform( 'choice', new Uint32Array( 4 ) );
		this.march = kit.uniform( 'march', new Uint32Array( 4 ) );
		this.halo = kit.uniform( 'halo', new Float32Array( 72 ) );
		this.airy = kit.uniform( 'airy', new Uint32Array( 4 ) );
		this.behind = kit.uniform( 'behind', new Float32Array( 12 ) );
		this.smooth = kit.sampler( 'smooth', true );
		this.face = kit.texture( 'no face', 'rgba16float', [ 1, 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );

	}

	/** What a beam is asked with. */
	private get beams(): Beams {

		const { sun } = this.shining;
		return ! sun ? this.dark : great( sun ) ? this.moonlight! : this.sunlight!;

	}

	/** The mist, for what the scene draws itself (mist.wgsl). */
	get mist(): Bindings { return this.volume.bindings; }

	/** Where the sun or the moon stands; straight up when there is none. */
	get toward(): Vec { return this.shining.sun?.toward ?? [ 0, 1, 0 ]; }

	/** How high the ground is, for what lands on it (floor.wgsl). */
	get ground(): Bindings { return this.floor.bindings; }

	/** What shines from near by, flames and what glows. */
	private get near(): readonly Near[] { return [ this.lamps, this.glows ]; }

	/** The steps of a picture, for whatever shines from far off or from near by (each is built once: Gpu.ts). */
	private step( which: 'shade' | 'unlit' | 'shafts' | 'airlit' | { before: Vapour } | { of: Near; which: 'lamplit' | 'haloes' | 'airlamps' | 'celllamps' } | { vapour: Vapour; of?: Near } ): ComputeStep {

		const { kit, beams } = this, make = ( label: string, ...code: string[] ) => kit.compute( label, common + code.join( '\n' ) ), thing = this.sway.code + thingCode;
		if ( which === 'shade' ) return make( 'shade', volumeCode, levelsCode, floorCode, mistCode, walkCode, beams.code, skyCode, glossCode, probesCode, thing, shade );
		if ( which === 'unlit' ) return make( 'unlit', volumeCode, mistCode, glossCode, thing, unlit );
		if ( which === 'shafts' ) return make( 'shafts', volumeCode, levelsCode, mistCode, beams.code, skyCode, probesCode, shafts );
		if ( which === 'airlit' ) return make( 'airlit', volumeCode, levelsCode, mistCode, beams.code, probesCode, speckCode, airlit );
		if ( 'before' in which ) return make( 'casts', volumeCode, levelsCode, mistCode, beams.code, glossCode, thing, which.before.code, casts );
		if ( 'vapour' in which ) return which.of ? make( 'wisps by lamps', volumeCode, levelsCode, floorCode, mistCode, which.of.code, which.vapour.code, wispy, haloes ) : make( 'wisps', volumeCode, levelsCode, floorCode, mistCode, beams.code, probesCode, which.vapour.code, wisps );
		return make( which.which, volumeCode, levelsCode, floorCode, mistCode, which.of.code, ...( which.which === 'lamplit' ? [ glossCode, thing, lamplit ] : which.which === 'airlamps' ? [ speckCode, airlamps ] : which.which === 'celllamps' ? [ fitted, celllamps ] : [ evenly, haloes ] ) );

	}

	/** Works it out round this place from now on, all of it anew: it may be another place, or other things may stand there. */
	stand( middle: Vec ): void {

		this.middle = middle;
		this.moved = true;

	}

	/** Goes on to a place near by, with the camera. What the light knows belongs to the world and stays as it is; what comes in ahead is worked out bit by bit while the pictures go on. */
	follow( middle: Vec ): void { this.middle = middle; }

	shine( shining: Shining ): void {

		const { kit, stuff } = this, { lamps = NONE, glows = NONE, sun, seen } = shining;
		if ( glows !== ( this.shining.glows ?? NONE ) ) {

			this.glows.destroy();
			this.glows = new Glows( kit, glows, this.sway );

		}
		if ( lamps !== ( this.shining.lamps ?? NONE ) ) {

			if ( this.lamps.are( lamps ) ) this.lamps.burn( lamps );
			else {

				this.lamps.destroy();
				this.lamps = new Lamps( kit, stuff, lamps );

			}

		}
		if ( ( seen?.face ?? null ) !== ( this.shining.seen?.face ?? null ) ) {

			this.face.destroy();
			this.face = kit.texture( 'the face of the moon', 'rgba16float', seen?.face ? [ seen.face.size, seen.face.size ] : [ 1, 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
			if ( seen?.face ) kit.device.queue.writeTexture( { texture: this.face }, seen.face.data, { bytesPerRow: seen.face.size * 8 }, [ seen.face.size, seen.face.size ] );

		}
		if ( ! alike( shining, this.shining ) ) this.unsettled = SETTLED;
		const { relief } = this, far = { beyond: levelsOf( BEYOND, TALL, relief, true ), over: OVER };
		if ( sun && great( sun ) ) this.moonlight ??= new Moonlight( kit, stuff, { ...MOON, ...far, levels: levelsOf( [ 6, ...RINGS ], [ 4, TALL, TALL, TALL ], relief ) } );
		else if ( sun ) this.sunlight ??= new Sunlight( kit, stuff, this.floor.bindings, { ...SUN, ...far, low: levelsOf( [ 6, 20, 45 ], [ 4, 6, 8 ], relief ), high: levelsOf( RINGS, TALL, relief ), blend: 0.012, crowns: CROWNS } );
		this.shining = shining;

	}

	/** The levels whose light is to go on so many passes: all of them while what shines has just changed; else the one into which something has come and one more, each in its turn, until all have had enough; and none while nothing changes. */
	private due( came: number | null, passes: number ): readonly number[] {

		// (what glows waxes and wanes all the time)
		if ( this.glows.any ) this.unsettled = SETTLED;
		if ( came !== null || this.asks.some( ( n ) => n > 0 ) ) this.turns = Math.ceil( ALL.length * SETTLED / Math.max( passes, 1 ) );
		if ( this.unsettled > 0 ) {

			this.unsettled -= passes;
			return ALL;

		}
		if ( this.turns <= 0 ) return [];
		this.turns --;
		const own = this.served = ( this.served + 1 ) % ALL.length;
		return came === null || came === own ? [ own ] : [ came, own ];

	}

	/** All there is to do now, in order. `bounces`: how many times light goes on from thing to thing; 0: only
	 * what comes straight from what shines. `afresh`: it starts in the dark; else it goes on from the light there
	 * was, so that a picture that follows the last one needs a bounce or two, and none at all where nothing has
	 * changed. `stirred`: how far the wind has moved the leaves since the last picture, metres. */
	work( { bounces = 6, afresh = true, stirred = 0 }: { bounces?: number; afresh?: boolean; stirred?: number } = {} ): Piece[] {

		const { floor, sunlight, moonlight, skylight, past, volume, lamps, glows, near, middle, shining: { sun, sky, mist = null } } = this, pieces: Piece[] = [], piece = ( name: string, run: () => void ) => pieces.push( { name, run } ), { moved } = this, most = moved ? Infinity : MOST;
		// (without bounces the mist alone passes its own light on)
		const passes = bounces > 0 ? bounces + ( afresh ? 1 : 0 ) : mist ? 6 : 0;
		let which = ALL;
		if ( afresh || moved ) this.unsettled = SETTLED;
		if ( moved ) for ( const maps of [ floor, moonlight, skylight, past ] ) maps?.forget();
		if ( ! sun || great( sun ) ) sunlight?.forget();
		piece( 'ground', () => floor.draw( middle ) );
		if ( sun ) piece( 'sun', () => {

			if ( great( sun ) ) moonlight!.aim( sun, middle, most );
			else sunlight!.aim( sun, middle, afresh ? null : { stirred }, moved ? Infinity : 1 );
			( great( sun ) ? moonlight! : sunlight! ).draw();

		} );
		piece( 'sky', () => {

			skylight.aim( sky, middle, most );
			skylight.draw();
			volume.reached( skylight.holding( middle ) );

		} );
		// the probes ask the sky in more directions than the picture does, a few that lie far apart at a time
		const all = skyDirections( PAST.directions ), turns = PAST.directions / PAST.together, asked = all.map( ( _, i ) => all[ i % PAST.together * turns + Math.floor( i / PAST.together ) ] );
		const askPast = ( map: number, first: number ) => {

			past.aim( asked.slice( first, first + PAST.together ), asked.slice( 0, PAST.together ).map( () => [ 0, 0, 0 ] ), middle, Infinity, map );
			past.draw();
			volume.askSky( past, map, first, PASTS[ map ].serves );

		};
		if ( moved ) {

			piece( 'cells', () => {

				volume.stand( middle );
				volume.fill();
				which = this.due( null, passes );

			} );
			for ( let first = 0; first < asked.length; first += PAST.together ) PASTS.forEach( ( _, map ) => piece( 'sky past', () => askPast( map, first ) ) );
			this.asks.fill( 0 );
			this.next.fill( 0 );

		} else {

			piece( 'cells', () => {

				const came = volume.follow( middle );
				if ( came !== null ) this.asks[ PASTS.findIndex( ( p ) => p.serves.includes( came ) ) ] = asked.length / PAST.together;
				which = this.due( came, passes );

			} );
			piece( 'sky past', () => {

				// (one level of the maps for a picture, each in its turn)
				const { asks, next } = this, map = PASTS.map( ( _, i ) => ( this.asked + 1 + i ) % PASTS.length ).find( ( i ) => asks[ i ] > 0 );
				if ( map === undefined ) return;
				askPast( map, next[ map ] );
				asks[ map ] --;
				next[ map ] = ( next[ map ] + PAST.together ) % asked.length;
				this.asked = map;

			} );

		}
		this.moved = false;
		piece( 'lamps', () => {

			lamps.draw();
			glows.wax();

		} );
		const shares = sharedOut( sky, asked );
		piece( 'light', () => {

			volume.lay( mist, sun );
			volume.seeSky( asked, shares, which );

		} );
		const brightest = Math.max( ...( sun?.light ?? [ 0 ] ).map( ( c ) => c * Math.PI ), ...[ 0, 1, 2 ].map( ( c ) => shares.reduce( ( s, one ) => s + one[ c ], 0 ) ), lamps.brightest, glows.brightest );
		// (as many rays down as up, each opposite one that goes up)
		const up = skylight.toward, bright = sharedOut( sky, up ), rays = up.flatMap( ( d, i ): { toward: Vec; sky: Vec }[] => [ { toward: d, sky: bright[ i ] }, { toward: [ - d[ 0 ], - d[ 1 ], - d[ 2 ] ], sky: [ 0, 0, 0 ] } ] );
		piece( 'light', () => {

			if ( afresh ) volume.darken();
			if ( bounces > 0 || mist ) volume.light( this.beams, skylight.bindings, near, brightest, which );

		} );
		if ( afresh ) piece( 'passes', () => volume.pass( { rays, still: true } ) );
		for ( let i = 0; i < passes; i ++ ) piece( 'passes', () => {

			volume.pass( { rays, still: bounces === 0, which } );
			// (what has just come in has got its first light from round it)
			volume.known();

		} );
		return pieces;

	}

	/** Adds the light of one picture to a sum of four numbers a pixel: red, green, blue, and whether something is there. `first`: starts the sum anew; `turn`: which frame of it this is;
	 * `over`: lays what else is seen over the lit things, before the mist in front of it is. */
	shade( seen: Seen, sum: GpuBuffer, { first = true, turn = 0, glossOnly = false, backdrop = true, over }: { first?: boolean; turn?: number; glossOnly?: boolean; backdrop?: boolean; over?: () => void } = {} ): void {

		const { kit, beams, skylight, volume, near, shining: { mist, sun, seen: behind } } = this, { eye, depth, front, through, facing, kind, glow } = seen, { skyPicture, skyBlend } = skylight.bindings;
		const queue = kit.device.queue, groups = [ Math.ceil( seen.width / 8 ), Math.ceil( seen.height / 8 ) ] as const, things = { eye, depth, front, through, facing, kind, choice: this.choice, glossTable: this.gloss, sum, ...this.sway.bindings };
		const run = ( which: Parameters<Light[ 'step' ]>[ 0 ], bindings: Bindings ) => kit.computing( typeof which === 'string' ? which : 'which' in which ? which.which : 'wisps', ( pass ) => this.step( which ).run( pass, bindings, ...groups ) );
		queue.writeBuffer( this.choice, 0, new Uint32Array( [ first ? 1 : 0, skylight.nearLevels, glossOnly ? 1 : 0, turn ] ) );
		run( 'shade', { ...beams.bindings, ...skylight.bindings, ...volume.bindings, ...volume.cells, ...things } );
		const shines = near.filter( ( n ) => n.any );
		for ( const of of shines ) run( { of, which: 'lamplit' }, { ...volume.bindings, ...volume.cells, ...of.bindings, ...things } );
		if ( glossOnly ) return;
		const toward = sun?.toward ?? [ 0, 1, 0 ], right = unit( cross( toward, [ 0, 1, 1e-9 ] ) ), up = cross( right, toward ), across = behind?.face && sun?.half ? 1 / Math.tan( sun.half ) : 0;
		queue.writeBuffer( this.behind, 0, Float32Array.from( [ ...toward, across, ...right, backdrop ? behind?.sky ?? 1 : 0, ...up, 0 ] ) );
		run( 'unlit', { ...volume.bindings, ...things, glow, behind: this.behind, face: this.face, skyPicture, skyBlend, smooth_: this.smooth } );
		over?.();
		if ( ! mist ) return;
		this.turn( mist, turn );
		run( 'shafts', { ...beams.bindings, ...skylight.bindings, ...volume.bindings, eye, depth, sum, how: this.march } );
		for ( const of of shines ) run( { of, which: 'haloes' }, { ...volume.bindings, ...volume.cells, ...of.bindings, eye, depth, sum, halo: this.halo } );

	}

	/** Takes the sun's light from what lies behind things that none of its maps knows (`before` says what they leave: open.wgsl), in a frame that has just been shaded. */
	casts( before: Vapour, { width, height, eye, depth, front, through, facing, kind }: Seen, frame: GpuBuffer ): void {

		const { kit, beams, volume } = this;
		if ( this.shining.sun ) kit.computing( 'casts', ( pass ) => this.step( { before } ).run( pass, { ...beams.bindings, ...volume.bindings, eye, depth, front, through, facing, kind, choice: this.choice, glossTable: this.gloss, sum: frame, ...this.sway.bindings, ...before.bindings }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );

	}

	/** Lays vapour that drifts over a frame's lit things. */
	wisps( vapour: Vapour, seen: Seen, frame: GpuBuffer, turn: number ): void {

		const { kit, beams, volume, near, shining: { mist } } = this, { eye, depth } = seen, all = { ...volume.bindings, ...volume.cells, ...vapour.bindings, eye, depth, sum: frame }, groups = [ Math.ceil( seen.width / 8 ), Math.ceil( seen.height / 8 ) ] as const;
		if ( ! mist ) return;
		this.turn( mist, turn );
		kit.computing( 'wisps', ( pass ) => this.step( { vapour } ).run( pass, { ...beams.bindings, ...all, how: this.march }, ...groups ) );
		if ( ! vapour.lamplit ) for ( const of of near.filter( ( n ) => n.any ) ) kit.computing( 'wisps by lamps', ( pass ) => this.step( { vapour, of } ).run( pass, { ...of.bindings, ...all, halo: this.halo }, ...groups ) );

	}

	/** Tells the marches through the mist which frame of a picture this is. */
	private turn( mist: Mist, turn: number ): void {

		const { queue } = this.kit.device, turning = Float32Array.from( [ 0, 0, 0, 0, ...turned( mist.ahead ) ] );
		new Uint32Array( turning.buffer )[ 0 ] = turn;
		queue.writeBuffer( this.halo, 0, turning );
		queue.writeBuffer( this.march, 0, new Uint32Array( [ turn, 0, 0, 0 ] ) );

	}

	/** What fires and lamps, and then what glows, send on to the eye from each cell of a block of something thick in the air (celllamps.wgsl): one picture of it for each. Hands back which of the two shine: the other picture is as it was. */
	cells( block: Bindings[ string ], cells: GpuTexture, out: readonly [ lamps: GpuTexture, glows: GpuTexture ], seen: Pick<Seen, 'eye'>, turn: number ): boolean[] {

		const { kit, volume, near } = this, groups = [ cells.width, cells.height, cells.depthOrArrayLayers ].map( ( n ) => Math.ceil( n / 4 ) ) as [ number, number, number ];
		kit.device.queue.writeBuffer( this.airy, 0, Uint32Array.of( turn, 0, 0, 0 ) );
		near.forEach( ( of, i ) => { if ( of.any ) kit.computing( 'celllamps', ( pass ) => this.step( { of, which: 'celllamps' } ).run( pass, { ...volume.bindings, ...volume.cells, ...of.bindings, eye: seen.eye, block, airy: this.airy, cells, out: out[ i ] }, ...groups ) ); } );
		return near.map( ( of ) => of.any );

	}

	/** Lights small things in the air, as `seen` sees them in one frame, by all that lights the mist. */
	air( specks: Specks, seen: Pick<Seen, 'eye'>, turn: number ): void {

		const { kit, beams, volume, near } = this, bindings = { eye: seen.eye, specks: specks.all, airy: this.airy, ...volume.bindings }, groups = Math.ceil( specks.count / 64 );
		kit.device.queue.writeBuffer( this.airy, 0, Uint32Array.of( turn, 0, 0, 0 ) );
		kit.computing( 'airlit', ( pass ) => this.step( 'airlit' ).run( pass, { ...beams.bindings, ...bindings }, groups ) );
		for ( const of of near.filter( ( n ) => n.any ) ) kit.computing( 'airlamps', ( pass ) => this.step( { of, which: 'airlamps' } ).run( pass, { ...volume.cells, ...of.bindings, ...bindings }, groups ) );

	}

	destroy(): void {

		for ( const one of [ this.floor, this.sunlight, this.moonlight, this.skylight, this.past, this.volume, this.lamps, this.glows, this.gloss, this.choice, this.march, this.halo, this.airy, this.behind, this.face ] ) one?.destroy();

	}

}

const great = ( { half = DISC }: Beam ) => half > GREAT;
const NONE: readonly never[] = [];

/** Whether two say the same of what shines, but for what glows by itself. */
function alike( a: Shining, b: Shining ): boolean {

	const said = ( { sun, mist = null, lamps = NONE }: Shining ) => JSON.stringify( [ sun, mist, lamps ] ), above = b.sky.data;
	return ( a.sky.data === above || a.sky.data.length === above.length && a.sky.data.every( ( v, i ) => v === above[ i ] ) ) && ( a.glows ?? NONE ) === ( b.glows ?? NONE ) && said( a ) === said( b );

}

/** How much of a lamp's light the mist turns toward the eye along a ray that passes it, from all angles up to each
 * of 64 steps between a quarter turn before the lamp and one behind it (haloes.wgsl): the light that comes toward
 * the eye goes on, the light from behind the lamp has turned back. */
function turned( ahead: number ): number[] {

	const steps = 64, fine = 32, out = [ 0 ];
	for ( let i = 0; i < steps; i ++ ) {

		let sum = 0;
		for ( let k = 0; k < fine; k ++ ) {

			const angle = ( ( i + ( k + 0.5 ) / fine ) / steps - 0.5 ) * Math.PI;
			sum += ( 1 - ahead ** 2 ) / ( 4 * Math.PI * ( 1 + ahead ** 2 + 2 * ahead * Math.sin( angle ) ) ** 1.5 );

		}
		out.push( out[ i ] + sum * Math.PI / steps / fine );

	}
	return [ ...out, 0, 0, 0 ];

}
