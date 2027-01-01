// All the light of one place: the sun or a moon, the sky, fires and lamps, things that glow, the mist, and
// what things send one another.
//
// `stand` says round which place it is worked out, `shine` what shines. `work` hands back what is then
// to be done as named pieces in their order, to be run at once or spread over frames, and `shade` adds
// the light of one picture to a sum. Whatever the weather and the hour, the pieces and their numbers
// are the same: only what shines differs.
import type { Bindings, ComputeStep, GpuBuffer, GpuTexture, Kit } from '../detail/Gpu.ts';
import { TEXTURE } from '../detail/Gpu.ts';
import { Rota, roundsIn } from '../detail/Rota.ts';
import { DISC, cross, skyDirections, unit, type Vec } from './Directions.ts';
import { glossTable } from './Gloss.ts';
import { Floor } from './Floor.ts';
import { Glows, type SmallLight } from './Glows.ts';
import { Lamps, type Lamp } from './Lamps.ts';
import { Maps, STILL, levelsOf, type Sway } from './Maps.ts';
import { Moonlight } from './Moonlight.ts';
import { sharedOut, type Panorama } from './Sky.ts';
import { Skylight } from './Skylight.ts';
import { Sunlight, type Beam, type Beams } from './Sunlight.ts';
import { PARTS_OF_A_LEVEL, SLICES_OF_A_PART, Volume, type Mist, type Near, type Stuff } from './Volume.ts';
import type { Box } from './Window.ts';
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
import facesCode from './faces.wgsl?raw';
import shownCode from './shown.wgsl?raw';
import bodiesCode from './bodies.wgsl?raw';
import bodysends from './bodysends.wgsl?raw';
import thingCode from './thing.wgsl?raw';
import lentCode from './lent.wgsl?raw';
import glances from './glances.wgsl?raw';
import shade from './shade.wgsl?raw';
import sunned from './sunned.wgsl?raw';
import sunkept from './sunkept.wgsl?raw';
import lamplit from './lamplit.wgsl?raw';
import skylent from './skylent.wgsl?raw';
import lamplent from './lamplent.wgsl?raw';
import halolent from './halolent.wgsl?raw';
import slices from './slices.wgsl?raw';
import shafts from './shafts.wgsl?raw';
import hazed from './hazed.wgsl?raw';
import veil from './veil.wgsl?raw';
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
import glimpse from './glimpse.wgsl?raw';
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
	glows?: readonly SmallLight[];
	mist?: Mist | null;
}

/** One picture as the scene wrote it down, without any light: how large it is, the eye that sees it, how deep each pixel lies, and what else its `reader` reads. */
export interface Seen { readonly width: number; readonly height: number; readonly eye: GpuBuffer; readonly depth: GpuTexture; readonly told: Bindings; readonly reader?: Reader }

/** How what a picture shows is read: files with the functions of faces.wgsl and shown.wgsl, which stand in for them where a scene keeps something else than `front`, `through`, `facing` and `kind`. They bind in group 0: 3 to 6, and from 24 on. */
export interface Reader { readonly faces: string; readonly shown: string; /** whether anything in it glows of itself, or the sky behind it is to be drawn */ readonly unlit?: boolean }
const READER: Reader = { faces: facesCode, shown: shownCode, unlit: true };

/** Vapour that drifts, low mist or smoke: how thick it is where (vapour.wgsl says what is asked), and what that code is asked with. It may ask how high the ground is (floor.wgsl). */
export interface Vapour { code: string; bindings: Bindings; /** its code says itself what fires and lamps send through it (`cells`) */ lamplit?: boolean; /** its frames are shown one by one, not the mean of many: no grain (wisps.wgsl `SHAKES`) */ smooth?: boolean }

/** What is worked out on the way to a picture: what its pixels lend one another (lent.wgsl), and the cells of the mist before the eye (slices.wgsl). */
interface Between { lent: GpuTexture; told: GpuTexture; shares: GpuTexture; /** how much of the sun each sees (sunned.wgsl) */ sunned: GpuTexture; columns: GpuTexture; /** a quarter as many as there are pixels */ halo: GpuTexture }

export interface Piece { name: string; run(): void }

/** Directions over the sun's disc; over a great moon's; over the sky, as each place in the picture asks them, and as the
 * probes do, so many at a time; and texels across their maps.
 * `coarse`: so many texels may what is drawn into those lie from the finest there is: a probe takes many of them together. `most`: so many of them are drawn for a picture at the most. */
const SUN = { directions: 16, size: 1024, fallen: 2048 }, MOON = { directions: 64, size: 512 }, SKY = { directions: 64, size: 512 }, PAST = { directions: 256, size: 1024, together: 8, coarse: 6, most: 3 };
/** How far round the middle each level of the maps goes with which the probes ask the sky, metres, how high over it, and which levels' probes ask it: all they stand among is in it. `round`: over so many
 * metres of the camera's way all its directions are asked anew. Till its turn comes, what has just come in sees the sky that a level round it saw there: only the finer half of what tells one place from the next is wanting. */
const PASTS: readonly { reach: number; tall: number; serves: readonly number[]; round: number }[] = [ { reach: 20, tall: 12, serves: [ 0, 1 ], round: 12 }, { reach: 116, tall: 26, serves: [ 2, 3, 4 ], round: 48 }, { reach: 464, tall: 26, serves: [ 5, 6 ], round: 192 }, { reach: 1856, tall: 26, serves: [ 7, 8 ], round: 768 } ];
/** A camera that goes on by less than so far from one picture to the next stands still, metres. */
const RESTS = 0.004;
/** Those directions of the sky, in the order the probes ask them: each time some that lie far apart. */
const ASKED = ( ( all ) => all.map( ( _, i ) => all[ i % PAST.together * PAST.directions / PAST.together + Math.floor( i / PAST.together ) ] ) )( skyDirections( PAST.directions ) );
/** So many maps go after the camera, the sun and the moon with each picture, whichever lag farthest behind for what they may. */
const MOST = 3;
/** So far may those of the sky and of a great moon lag behind the camera, over how far they reach: they are asked by where a place is, and one that lags tells the same. */
const LAGS = 0.12;
/** And those of the sun, so that less of the finest is wanting at its edge. */
const NEARS = 0.06;
/** After so many rounds light has gone from thing to thing often enough: what another one adds is not seen. */
const SETTLED = 8;
/** By so much of itself what shines may be another than it was, and it still changes gently. */
const LITTLE = 0.05;
/** Which level goes on with a picture, one part of it: the three finest, which lie before the eye, twice as often as the next three and four times as often as the widest, where light changes only as slowly as the sun goes. */
const TURNS = [ 2, 1, 0, 5, 4, 3, 8, 2, 1, 0, 7, 6, 2, 1, 0, 5, 4, 3, 2, 1, 0 ];
/** How high trees stand, and how far round the middle the maps of them reach, metres: a branch's shadow is lost where a texel is as wide as the branch. */
const TALL = 26, RINGS = [ 16, 32, 64 ];
/** And how far the sun's and the moon's go beyond them, one direction each. */
const BEYOND = [ 160, 480, 1440 ];
/** What stands farther than this toward the light from the places a map serves counts as standing there, metres: more than the highest sheet of the dapples is up its beam (Dapples.ts), and so little that a map of a wide land still tells a leaf from the next. */
const OVER = 45;
/** How many pixels wide the cells are in which the mist before the eye is worked out (slices.wgsl), and how many lie one behind the other. */
const CELL = 8, SLICES = 64;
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

	/** made when they are first asked for, and gone when the other takes over: a sunny day has no use for a great moon's maps */
	private sunlight: Sunlight | null = null;
	private moonlight: Moonlight | null = null;
	private readonly dark: Beams;
	private readonly floor: Floor;
	/** how much the land rises and falls, metres */
	private readonly relief: number;
	private readonly skylight: Skylight;
	private readonly past: Maps;
	private readonly pasts: typeof PASTS;
	private readonly volume: Volume;
	private lamps: Lamps;
	private glows: Glows;
	private readonly gloss: GpuBuffer;
	private readonly choice: GpuBuffer;
	private readonly march: GpuBuffer;
	/** for pictures of each size */
	private readonly between = new Map<string, Between>();
	private readonly halo: GpuBuffer;
	private readonly airy: GpuBuffer;
	private readonly behind: GpuBuffer;
	private readonly smooth;
	private face: GpuTexture;
	private readonly sway: Sway;
	private middle: Vec = [ 0, 0, 0 ];
	private moved = true;
	/** for each level of the maps with which the probes ask the sky: how many more times it is to be asked, some directions each time, and which are next; how many directions the camera's way
	 * asks for that have not been drawn; and those that are being drawn: of which level, from which on, and how many are there */
	private readonly asks: number[];
	private readonly next: number[];
	private readonly owed: number[];
	private begun: { map: number; first: number; drawn: number } | null = null;
	/** where the middle was for the last picture */
	private passed: Vec = [ 0, 0, 0 ];
	/** how many parts of the volume yet are to go on, each in its turn, since something has changed, and how many of them soon; which turn was the last; how many parts of each level have had theirs; and the slice of the last one that is next */
	private unsettled = 0;
	private hurried = 0;
	private left: Due | null = null;
	private readonly rota = new Rota();
	private turned = 0;
	private readonly served: number[];
	/** the parts of all levels, and which of them goes on with a picture */
	private readonly parts: number;
	private readonly turns: readonly number[];
	/** the sky's light as the probes ask it, and as they look along their rays; the same until the sky is another */
	private told: { sky: Panorama; asked: { toward: Vec; sky: Vec }[]; rays: { toward: Vec; sky: Vec }[] } | null = null;
	private shining: Shining = { sun: null, sky: { width: 4, height: 2, data: new Float32Array( 32 ) } };

	/** `levels`: how many the light between things has, all nine by default. The last of nine reaches 1638 metres round the middle and each one before it half as far. What lies beyond the last sends no light to anything, and gets what comes to that one's edge: with fewer, the distance is darker unless something else lights it. */
	constructor( private readonly kit: Kit, private readonly stuff: Stuff, { levels }: { levels?: number } = {} ) {

		this.dark = { code: nobeam, bindings: { taps: kit.sampler( 'taps', false ) } };
		const [ lowest, highest ] = stuff.floor, relief = this.relief = highest - lowest;
		this.floor = new Floor( kit, stuff, lowest, highest );
		this.skylight = new Skylight( kit, stuff, { ...SKY, near: levelsOf( [ 8, 22 ], [ 4, TALL ], relief ), wide: levelsOf( RINGS, TALL, relief ), over: OVER, slack: LAGS } );
		this.volume = new Volume( kit, stuff, this.floor, levels );
		const { all } = this.volume;
		this.served = all.map( () => 0 );
		this.parts = all.length * PARTS_OF_A_LEVEL;
		this.turns = TURNS.filter( ( level ) => level < all.length );
		this.pasts = PASTS.map( ( p ) => ( { ...p, serves: p.serves.filter( ( level ) => level < all.length ) } ) ).filter( ( p ) => p.serves.length > 0 );
		this.asks = this.pasts.map( () => 0 );
		this.next = this.pasts.map( () => 0 );
		this.owed = this.pasts.map( () => 0 );
		this.past = new Maps( kit, stuff, { label: 'sky past the high things', size: PAST.size, count: PAST.together, levels: levelsOf( this.pasts.map( ( p ) => p.reach ), this.pasts.map( ( p ) => p.tall ), relief, true ), over: OVER, which: [ 'high', 'ground' ], coarse: PAST.coarse, shared: true } );
		this.sway = stuff.sway ?? STILL;
		this.lamps = new Lamps( kit, stuff, NONE );
		this.glows = new Glows( kit, NONE, this.sway );
		this.gloss = kit.uniform( 'gloss table', glossTable() );
		this.choice = kit.uniform( 'choice', new Uint32Array( 4 ) );
		this.march = kit.uniform( 'march', new Uint32Array( 4 ) );
		this.halo = kit.uniform( 'halo', new Float32Array( 260 ) );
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

	/** The steps of a picture, for whatever shines from far off or from near by (each is built once: Gpu.ts). `beams` and `sway`: others than its own. */
	private step( which: 'glances' | 'shade' | 'sunned' | 'unlit' | 'shafts' | 'hazed' | 'airlit' | { before: Vapour } | { of: Near; which: 'lamplit' | 'haloes' | 'airlamps' | 'celllamps' } | { vapour: Vapour; of?: Near }, { beams = this.beams, sway = this.sway, how = READER }: { beams?: Beams; sway?: Sway; how?: Reader } = {} ): ComputeStep {

		const { kit } = this, make = ( label: string, ...code: string[] ) => kit.compute( label, [ common, ...code ] ), thing = [ sway.code, how.faces, how.shown, bodiesCode, bodysends, thingCode ];
		if ( which === 'shade' ) return make( 'shade', volumeCode, levelsCode, floorCode, mistCode, walkCode, beams.code, skyCode, glossCode, probesCode, ...thing, lentCode, shade );
		if ( which === 'sunned' ) return make( 'sunned', volumeCode, levelsCode, mistCode, beams.code, glossCode, ...thing, sunned );
		if ( which === 'glances' ) return make( 'glances', volumeCode, mistCode, skyCode, glossCode, ...thing, lentCode, glances );
		if ( which === 'unlit' ) return make( 'unlit', volumeCode, mistCode, glossCode, ...thing, unlit );
		if ( which === 'shafts' ) return make( 'shafts', volumeCode, levelsCode, mistCode, this.sway.code, beams.code, skyCode, probesCode, slices, shafts );
		if ( which === 'hazed' ) return make( 'hazed', volumeCode, mistCode, slices, veil, hazed );
		if ( which === 'airlit' ) return make( 'airlit', volumeCode, levelsCode, mistCode, this.sway.code, beams.code, probesCode, speckCode, airlit );
		if ( 'before' in which ) return make( 'casts', volumeCode, levelsCode, mistCode, glossCode, ...thing, beams.code, which.before.code, casts );
		if ( 'vapour' in which ) return which.of ? make( 'wisps by lamps', volumeCode, levelsCode, floorCode, mistCode, which.of.code, which.vapour.code, wispy, lentCode, haloes ) : kit.compute( 'wisps', [ common, volumeCode, levelsCode, floorCode, mistCode, this.sway.code, beams.code, probesCode, which.vapour.code, wisps ], 'main', which.vapour.smooth ? { SHAKES: 0 } : {} );
		return make( which.which, volumeCode, levelsCode, floorCode, mistCode, which.of.code, ...( which.which === 'lamplit' ? [ glossCode, ...thing, lentCode, lamplit ] : which.which === 'airlamps' ? [ speckCode, airlamps ] : which.which === 'celllamps' ? [ fitted, celllamps ] : [ lentCode, evenly, haloes ] ) );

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
		if ( ! alike( shining, this.shining ) ) {

			this.unsettled = SETTLED * this.parts;
			if ( ! gently( shining, this.shining ) ) this.hurried = this.unsettled;

		}
		const { relief } = this, far = { beyond: levelsOf( BEYOND, TALL, relief, true ), over: OVER };
		// (what takes over from the other starts anew all the same, and only one is ever in the sky)
		if ( sun && great( sun ) ) {

			this.sunlight?.destroy();
			this.sunlight = null;

		} else if ( sun ) {

			this.moonlight?.destroy();
			this.moonlight = null;

		}
		if ( sun && great( sun ) ) this.moonlight ??= new Moonlight( kit, stuff, { ...MOON, ...far, slack: LAGS, levels: levelsOf( [ 6, ...RINGS ], [ 4, TALL, TALL, TALL ], relief ) } );
		else if ( sun ) this.sunlight ??= new Sunlight( kit, stuff, this.floor.bindings, { ...SUN, ...far, low: levelsOf( [ 6, 20, 45 ], [ 4, 6, 8 ], relief ), high: levelsOf( RINGS, TALL, relief ), blend: 0.012, crowns: CROWNS, slack: NEARS } );
		this.shining = shining;

	}

	/** The part of a level whose light is to go on now: each has its turn until all have had enough, and none while nothing changes. `whole`: all of it, or else a slice. */
	private due( whole: boolean ): Due | null {

		const { left } = this;
		this.left = null;
		if ( left && ! whole ) {

			if ( left.slice! < SLICES_OF_A_PART - 1 ) this.left = { ...left, slice: left.slice! + 1 };
			return left;

		}
		if ( this.unsettled === 0 ) return null;
		this.turned = ( this.turned + 1 ) % this.turns.length;
		const level = this.turns[ this.turned ], part = this.served[ level ] = ( this.served[ level ] + 1 ) % PARTS_OF_A_LEVEL;
		this.unsettled --;
		this.hurried = Math.max( 0, this.hurried - 1 );
		if ( ! whole ) this.left = { level, part, slice: 1 };
		return { level, part, slice: whole ? null : 0 };

	}

	/** The sky's light as the volume is told of it. */
	private skies( sky: Panorama ): NonNullable<Light[ 'told' ]> {

		if ( this.told?.sky.data === sky.data ) return this.told;
		const up = this.skylight.toward, shares = sharedOut( sky, ASKED ), bright = sharedOut( sky, up );
		// (as many rays down as up, each opposite one that goes up)
		return this.told = { sky, asked: ASKED.map( ( toward, i ) => ( { toward, sky: shares[ i ] } ) ), rays: up.flatMap( ( d, i ): { toward: Vec; sky: Vec }[] => [ { toward: d, sky: bright[ i ] }, { toward: [ - d[ 0 ], - d[ 1 ], - d[ 2 ] ], sky: [ 0, 0, 0 ] } ] ) };

	}

	/** All there is to do now, in order. `afresh`: it starts in the dark, and light goes on from thing to thing `bounces` times;
	 * 0: only what comes straight from what shines. Else it goes on from the light there was, a part at a time:
	 * a picture that follows the last one costs the same whatever has changed, and nothing where nothing has. `seconds`: how long after it this one comes, and so much less there is to do (Rota.ts). */
	work( { bounces = 6, afresh = true, seconds = 0 }: { bounces?: number; afresh?: boolean; seconds?: number } = {} ): Piece[] {

		const { floor, sunlight, moonlight, skylight, past, volume, lamps, glows, middle, shining: { sun, sky, mist = null } } = this, pieces: Piece[] = [], piece = ( name: string, run: () => void ) => pieces.push( { name, run } ), { moved } = this;
		let came: { level: number; box: Box } | null = null;
		if ( moved ) for ( const maps of [ floor, moonlight, skylight, past, lamps ] ) maps?.forget();
		if ( ! sun || great( sun ) ) sunlight?.forget();
		piece( 'ground', () => floor.draw( middle ) );
		const beam = ! sun ? null : great( sun ) ? moonlight! : sunlight!;
		piece( 'maps', () => {

			const lags = [ ...( ! sun ? [] : great( sun ) ? moonlight!.want( sun, middle ) : sunlight!.want( sun, middle, afresh ) ), ...skylight.want( sky, middle ) ].sort( ( a, b ) => b - a );
			const least = moved ? 0 : Math.max( lags[ MOST - 1 ], 1 );
			// (a solve that starts anew has all of the sun's)
			beam?.aim( afresh && beam === sunlight ? 0 : least );
			skylight.aim( least );

		} );
		if ( beam ) piece( 'sun', () => beam.draw() );
		piece( 'sky', () => {

			skylight.draw();
			volume.reached( skylight.holding( middle ) );

		} );
		// the probes ask the sky in more directions than the picture does, some at a time
		const drawPast = ( map: number, first: number, from: number, to: number ) => {

			past.want( ASKED.slice( first, first + PAST.together ), ASKED.slice( 0, PAST.together ).map( () => [ 0, 0, 0 ] ), middle, { only: map, some: [ from, to ] } );
			past.aim();
			past.draw();
			if ( to === PAST.together ) volume.askSky( past, map, first, this.pasts[ map ].serves );

		};
		if ( moved ) {

			piece( 'cells', () => {

				volume.stand( middle );
				volume.fill();

			} );
			for ( let first = 0; first < ASKED.length; first += PAST.together ) this.pasts.forEach( ( _, map ) => piece( 'sky past', () => drawPast( map, first, 0, PAST.together ) ) );
			for ( const all of [ this.asks, this.next, this.owed ] ) all.fill( 0 );
			this.begun = null;

		} else {

			piece( 'cells', () => {

				came = volume.follow( middle );
				if ( came !== null ) this.asks[ this.pasts.findIndex( ( p ) => p.serves.includes( came!.level ) ) ] = ASKED.length / PAST.together;

			} );
			piece( 'sky past', () => {

				// (as many as the way since the last picture asks for, so that they are spread evenly over it; and the rest when the camera stands)
				const { asks, next, owed } = this, { together, directions, most } = PAST, way = Math.hypot( ...middle.map( ( m, i ) => m - this.passed[ i ] ) );
				this.pasts.forEach( ( { round }, map ) => { owed[ map ] = asks[ map ] === 0 ? 0 : way < RESTS ? together : Math.min( owed[ map ] + directions * way / round, directions ); } );
				const all = Math.floor( owed.reduce( ( a, b ) => a + b, 0 ) );
				if ( all === 0 ) return;
				const behind = owed.indexOf( Math.max( ...owed ) ), { map, first, drawn } = this.begun ?? { map: behind, first: next[ behind ], drawn: 0 }, to = Math.min( drawn + Math.min( all, most ), together );
				drawPast( map, first, drawn, to );
				owed[ map ] = Math.max( 0, owed[ map ] - ( to - drawn ) );
				this.begun = to < together ? { map, first, drawn: to } : null;
				if ( to < together ) return;
				asks[ map ] --;
				next[ map ] = ( first + together ) % ASKED.length;
				this.unsettled = Math.max( this.unsettled, 2 * this.parts );

			} );

		}
		piece( 'on', () => { this.passed = middle; } );
		this.moved = false;
		piece( 'lamps', () => {

			lamps.draw();
			glows.wax();

		} );
		piece( 'light', () => {

			const { asked, rays } = this.skies( sky );
			volume.lay( mist, sun );
			volume.shine( { beams: this.beams, skies: skylight.bindings, near: [ lamps.steady, glows ], asked, rays, brightest: Math.max( ...( sun?.light ?? [ 0 ] ).map( ( c ) => c * Math.PI ), ...[ 0, 1, 2 ].map( ( c ) => asked.reduce( ( s, one ) => s + one.sky[ c ], 0 ) ), lamps.brightest, glows.brightest ) } );
			if ( afresh ) volume.darken();

		} );
		if ( afresh || moved ) {

			// (without bounces the mist alone passes its own light on)
			const rounds = bounces > 0 ? bounces + 2 : 6;
			// (the widest cells first: the finer ones' rays end there)
			for ( let k = 0; k < rounds; k ++ ) for ( const level of [ ...volume.all ].reverse() ) piece( 'passes', () => { for ( let n = 0; n < PARTS_OF_A_LEVEL; n ++ ) volume.pass( level, volume.part( level, n ), { alone: k === 0, still: bounces === 0 } ); } );
			this.unsettled = this.hurried = 0;
			this.left = null;

		} else piece( 'passes', () => {

			// what has just come in gets its first light from round it, and is enough for this picture where nothing is in a hurry
			if ( came ) volume.pass( came.level, came.box );
			volume.known();
			// (what glows waxes and wanes all the time)
			if ( glows.any ) this.hurried = this.unsettled = SETTLED * this.parts;
			// a part in a round, and a slice of one while it changes only as the sky does by itself
			const share = roundsIn( seconds ), falls = this.rota.next( share ), calm = this.hurried === 0;
			for ( let i = 0; i < SLICES_OF_A_PART; i ++ ) {

				if ( ! falls( i / SLICES_OF_A_PART ) || ( i > 0 && ( calm || share === 1 ) ) || ( came && calm ) ) continue;
				const due = this.due( ! calm && share === 1 );
				if ( due ) volume.pass( due.level, volume.part( due.level, due.part, due.slice ) );

			}

		} );
		return pieces;

	}

	/** Adds the light of one picture to a sum of four numbers a pixel: red, green, blue, and whether something is there. `first`: starts the sum anew; `turn`: which frame of it this is;
	 * `over`: lays what else is seen over the lit things, before the mist in front of it is; `upon`: over all of it, the mist too, for what hides or bends what lies behind it (`looking`); `alone`: the things and nothing else, neither what glows of itself nor the sky behind them nor mist. `beam`: whether the sun or the moon itself shines on them; `sway`: where things rest that are not where
	 * the picture shows them, for one that is seen bent, as through water. */
	shade( seen: Seen, sum: GpuBuffer, { first = true, turn = 0, glossOnly = false, backdrop = true, over, upon, alone = false, beam = true, sway = this.sway }: { first?: boolean; turn?: number; glossOnly?: boolean; backdrop?: boolean; over?: () => void; upon?: () => void; alone?: boolean; beam?: boolean; sway?: Sway } = {} ): void {

		const { kit, skylight, volume, near, shining: { mist, sun, seen: behind } } = this, beams = beam ? this.beams : this.dark, { eye, depth, told: shown, reader: how = READER } = seen, { skyPicture, skyBlend } = skylight.bindings;
		const queue = kit.device.queue, groups = [ Math.ceil( seen.width / 8 ), Math.ceil( seen.height / 8 ) ] as const, things = { ...shown, eye, depth, choice: this.choice, glossTable: this.gloss, sum, ...sway.bindings };
		const run = ( which: Parameters<Light[ 'step' ]>[ 0 ], bindings: Bindings ) => kit.computing( typeof which === 'string' ? which : 'which' in which ? which.which : 'wisps', ( pass ) => this.step( which, which === 'shade' ? { beams, sway, how } : { sway, how } ).run( pass, bindings, ...groups ) );
		queue.writeBuffer( this.choice, 0, new Uint32Array( [ first ? 1 : 0, skylight.nearLevels, glossOnly ? 1 : 0, turn ] ) );
		const { lent, told, shares } = this.kept( seen );
		run( 'glances', { ...skylight.bindings, ...volume.bindings, ...things, lending: lent } );
		const sees = beams === this.sunlight ? this.sees( seen, beams.bindings, { ...volume.bindings, ...things }, sway, how, groups ) : beams;
		kit.computing( 'shade', ( pass ) => this.step( 'shade', { beams: sees, sway, how } ).run( pass, { ...sees.bindings, ...skylight.bindings, ...volume.bindings, ...volume.cells, ...things, lent, told, shares }, ...groups ) );
		kit.computing( 'skylent', ( pass ) => kit.compute( 'skylent', [ common, how.faces, lentCode, skylent ] ).run( pass, { ...shown, eye, depth, sum, told, shares }, ...groups ) );
		const shines = near.filter( ( n ) => n.any );
		for ( const of of shines ) {

			run( { of, which: 'lamplit' }, { ...volume.bindings, ...volume.cells, ...of.bindings, ...things, told } );
			kit.computing( 'lamplent', ( pass ) => kit.compute( 'lamplent', [ common, how.faces, lentCode, lamplent ] ).run( pass, { ...shown, eye, depth, sum, told }, ...groups ) );

		}
		if ( glossOnly || alone ) return;
		const toward = sun?.toward ?? [ 0, 1, 0 ], right = unit( cross( toward, [ 0, 1, 1e-9 ] ) ), up = cross( right, toward ), across = behind?.face && sun?.half ? 1 / Math.tan( sun.half ) : 0;
		queue.writeBuffer( this.behind, 0, Float32Array.from( [ ...toward, across, ...right, backdrop ? behind?.sky ?? 1 : 0, ...up, 0 ] ) );
		if ( how.unlit ) run( 'unlit', { ...volume.bindings, ...things, behind: this.behind, face: this.face, skyPicture, skyBlend, smooth_: this.smooth } );
		over?.();
		if ( mist ) this.haze( mist, seen, sum, turn, shines );
		upon?.();

	}

	/** How much of the sun each pixel sees, worked out by itself first, and what the rest of its light reads it with. */
	private sees( seen: Seen, beams: Bindings, all: Bindings, sway: Sway, how: Reader, groups: readonly [ number, number ] ): Beams {

		const { sunned } = this.kept( seen ), { sunny, falls } = beams;
		this.kit.computing( 'sunned', ( pass ) => this.step( 'sunned', { sway, how } ).run( pass, { ...all, ...beams, sunned }, ...groups ) );
		return { code: sunkept, bindings: { sunny, falls, sunned } };

	}

	/** The mist's own light before what a picture shows, that of the sun, the sky and of lamps. */
	private haze( mist: Mist, seen: Seen, sum: GpuBuffer, turn: number, shines: readonly Near[] ): void {

		const { kit, skylight, volume } = this, { eye, depth } = seen;
		this.turn( mist, turn );
		const { columns, halo: haloed } = this.kept( seen );
		kit.computing( 'shafts', ( pass ) => this.step( 'shafts' ).run( pass, { ...this.beams.bindings, ...skylight.bindings, ...volume.bindings, ...this.sway.bindings, eye, how: this.march, columns }, Math.ceil( columns.width / 8 ), Math.ceil( columns.height / 8 ) ) );
		kit.computing( 'hazed', ( pass ) => this.step( 'hazed' ).run( pass, { ...volume.bindings, eye, columns, depth, sum, smooth_: this.smooth }, Math.ceil( seen.width / 8 ), Math.ceil( seen.height / 8 ) ) );
		for ( const of of shines ) {

			kit.computing( 'haloes', ( pass ) => this.step( { of, which: 'haloes' } ).run( pass, { ...volume.bindings, ...volume.cells, ...of.bindings, eye, depth, told: haloed, halo: this.halo }, ...quarter( seen ) ) );
			this.halolent( seen, sum );

		}

	}

	/** Takes the sun's light from what lies behind things that none of its maps knows (`before` says what they leave: open.wgsl), in a frame that has just been shaded. */
	casts( before: Vapour, { width, height, eye, depth, told, reader: how }: Seen, frame: GpuBuffer ): void {

		const { kit, beams, volume } = this;
		if ( this.shining.sun ) kit.computing( 'casts', ( pass ) => this.step( { before }, { how } ).run( pass, { ...told, ...beams.bindings, ...volume.bindings, eye, depth, choice: this.choice, glossTable: this.gloss, sum: frame, ...this.sway.bindings, ...before.bindings }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );

	}

	/** Lays vapour that drifts over a frame's lit things. */
	wisps( vapour: Vapour, seen: Seen, frame: GpuBuffer, turn: number ): void {

		const { kit, beams, volume, near, shining: { mist } } = this, { eye, depth } = seen, all = { ...volume.bindings, ...volume.cells, ...vapour.bindings, eye, depth, sum: frame }, groups = [ Math.ceil( seen.width / 8 ), Math.ceil( seen.height / 8 ) ] as const;
		if ( ! mist ) return;
		this.turn( mist, turn );
		kit.computing( 'wisps', ( pass ) => this.step( { vapour } ).run( pass, { ...beams.bindings, ...this.sway.bindings, ...all, how: this.march }, ...groups ) );
		if ( ! vapour.lamplit ) for ( const of of near.filter( ( n ) => n.any ) ) {

			kit.computing( 'wisps by lamps', ( pass ) => this.step( { vapour, of } ).run( pass, { ...of.bindings, ...all, told: this.kept( seen ).halo, halo: this.halo }, ...quarter( seen ) ) );
			this.halolent( seen, frame );

		}

	}

	/** Adds the haloes that were just found to a picture. */
	private halolent( seen: Seen, sum: GpuBuffer ): void {

		const { kit } = this;
		kit.computing( 'halolent', ( pass ) => kit.compute( 'halolent', [ common, lentCode, halolent ] ).run( pass, { depth: seen.depth, sum, told: this.kept( seen ).halo }, Math.ceil( seen.width / 8 ), Math.ceil( seen.height / 8 ) ) );

	}

	/** What is worked out on the way to a picture of this size. */
	private kept( { width, height }: Seen ): Between {

		const { kit } = this, size = `${ width } ${ height }`, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE;
		if ( ! this.between.has( size ) ) this.between.set( size, { lent: kit.texture( 'what pixels see of the sky', 'r32uint', [ width, height ], usage ), told: kit.texture( 'the light that may be let through', 'rgba16float', [ width, height ], usage ), shares: kit.texture( 'how much of the sky is let through', 'r32uint', [ width, height ], usage ), sunned: kit.texture( 'what pixels see of the sun', 'r32float', [ width, height ], usage ), halo: kit.texture( 'the haloes that may be let through', 'rgba16float', [ Math.ceil( width / 2 ), Math.ceil( height / 2 ) ], usage ), columns: kit.texture( 'the mist before the eye', 'rgba16float', [ Math.ceil( width / CELL ), Math.ceil( height / CELL ), SLICES ], usage, '3d' ) } );
		return this.between.get( size )!;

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

	/** Runs a step of the scene's own that asks what comes from the sun or the moon to where (sun.wgsl). It binds in group 0, from 24 on. */
	asking( label: string, code: string, entry: string, bindings: Bindings, ...groups: [ number, number, number? ] ): void {

		const { kit, beams, volume, sway } = this;
		kit.computing( label, ( pass ) => kit.compute( label, [ common, volumeCode, levelsCode, mistCode, sway.code, beams.code, code ], entry ).run( pass, { ...beams.bindings, ...volume.bindings, ...sway.bindings, ...bindings }, ...groups ) );

	}

	/** Runs a step of the scene's own that asks what light fires and lamps send to a place (lamps.wgsl; the step says how far the wind has moved what rests somewhere, `blownAt`). It binds in group 0, from 24 on. Hands back whether any burn: where none does, nothing is run. */
	lampwise( label: string, code: string, entry: string, bindings: Bindings, ...groups: [ number, number, number? ] ): boolean {

		const { kit, volume, lamps } = this;
		if ( lamps.any ) kit.computing( label, ( pass ) => kit.compute( label, [ common, volumeCode, levelsCode, floorCode, mistCode, lamps.code, code ], entry ).run( pass, { ...volume.bindings, ...volume.cells, ...lamps.bindings, ...bindings }, ...groups ) );
		return lamps.any;

	}

	/** Runs a step of the scene's own that asks what light comes to a place along a way (walk.wgsl). It binds in group 0, from 24 on. */
	walking( label: string, code: readonly string[], entry: string, bindings: Bindings, ...groups: [ number, number, number? ] ): void {

		const { kit, volume } = this;
		kit.computing( label, ( pass ) => kit.compute( label, [ common, volumeCode, levelsCode, floorCode, mistCode, walkCode, ...code ], entry ).run( pass, { ...volume.bindings, ...volume.cells, ...bindings }, ...groups ) );

	}

	/** The same for a step that also asks what a place sees round about (glimpse.wgsl), the things there, the ground and the sky, and what the mist does before it in the picture it is seen in (veil.wgsl), once that one is shaded (`upon`). */
	looking( label: string, code: readonly string[], entry: string, seen: Seen, bindings: Bindings, ...groups: [ number, number, number? ] ): void {

		const { kit, beams, volume, sway, floor, skylight } = this;
		kit.computing( label, ( pass ) => kit.compute( label, [ common, volumeCode, levelsCode, floorCode, mistCode, walkCode, sway.code, beams.code, skyCode, glossCode, probesCode, glimpse, slices, veil, ...code ], entry ).run( pass, { ...skylight.bindings, ...beams.bindings, ...volume.bindings, ...volume.cells, ...floor.bindings, ...sway.bindings, glossTable: this.gloss, columns: this.kept( seen ).columns, smooth_: this.smooth, ...bindings }, ...groups ) );

	}

	/** Lights small things in the air, as `seen` sees them in one frame, by all that lights the mist. */
	air( specks: Pick<Specks, 'all' | 'count'>, seen: Pick<Seen, 'eye'>, turn: number ): void {

		const { kit, beams, volume, near } = this, bindings = { eye: seen.eye, specks: specks.all, airy: this.airy, ...volume.bindings }, groups = Math.ceil( specks.count / 64 );
		kit.device.queue.writeBuffer( this.airy, 0, Uint32Array.of( turn, 0, 0, 0 ) );
		kit.computing( 'airlit', ( pass ) => this.step( 'airlit' ).run( pass, { ...beams.bindings, ...this.sway.bindings, ...bindings }, groups ) );
		for ( const of of near.filter( ( n ) => n.any ) ) kit.computing( 'airlamps', ( pass ) => this.step( { of, which: 'airlamps' } ).run( pass, { ...volume.cells, ...of.bindings, ...bindings }, groups ) );

	}

	destroy(): void {

		for ( const one of [ this.floor, this.sunlight, this.moonlight, this.skylight, this.past, this.volume, this.lamps, this.glows, this.gloss, this.choice, this.march, this.halo, this.airy, this.behind, this.face, ...[ ...this.between.values() ].flatMap( ( { lent, told, shares, columns, halo } ) => [ lent, told, shares, columns, halo ] ) ] ) one?.destroy();

	}

}

/** Some of a level's cells, by the part they are in, and which slice of it, if not all. */
interface Due { level: number; part: number; slice: number | null }

/** How many groups of eight by eight ask for one pixel in two by two. */
const quarter = ( { width, height }: Seen ) => [ Math.ceil( width / 16 ), Math.ceil( height / 16 ) ] as const;
const great = ( { half = DISC }: Beam ) => half > GREAT;
const NONE: readonly never[] = [];

/** The lamps but for how they flicker and for those that go about: neither changes what things pass on to one another (Lamps.ts `Lamp`). */
const steady = ( lamps: readonly Lamp[] ): Lamp[] => lamps.filter( ( { goes } ) => ! goes ).map( ( { now, ...lamp } ) => lamp );

/** Whether two say the same of what shines, but for what glows by itself. */
function alike( a: Shining, b: Shining ): boolean {

	const said = ( { sun, mist = null, lamps = NONE }: Shining ) => JSON.stringify( [ sun, mist, steady( lamps ) ] ), above = b.sky.data;
	return ( a.sky.data === above || a.sky.data.length === above.length && a.sky.data.every( ( v, i ) => v === above[ i ] ) ) && ( a.glows ?? NONE ) === ( b.glows ?? NONE ) && said( a ) === said( b );

}

/** Whether what shines has only gone on a little, as the sky does by itself from one asking to the next: nothing was lit or put out. */
function gently( a: Shining, b: Shining ): boolean {

	const said = ( { sun, mist = null, lamps = NONE }: Shining ) => JSON.stringify( [ sun?.half ?? null, mist, steady( lamps ) ] ), near = ( x: ArrayLike<number>, y: ArrayLike<number> ) => {

		let off = 0, all = 0;
		for ( let i = 0; i < x.length; i ++ ) { off += Math.abs( x[ i ] - y[ i ] ); all += Math.abs( y[ i ] ); }
		return off <= LITTLE * all;

	};
	return ( a.glows ?? NONE ) === ( b.glows ?? NONE ) && said( a ) === said( b ) && ( ! a.sun || ! b.sun || near( a.sun.light, b.sun.light ) && near( a.sun.toward, b.sun.toward ) ) && a.sky.data.length === b.sky.data.length && near( a.sky.data, b.sky.data );

}

/** How much of a lamp's light the mist turns toward the eye along a ray that passes it, from all angles up to each
 * of 64 steps between a quarter turn before the lamp and one behind it, and how much more in that step (haloes.wgsl): the
 * light that comes toward the eye goes on, the light from behind the lamp has turned back. */
function turned( ahead: number ): number[] {

	const steps = 64, fine = 32, out: number[] = [];
	let all = 0;
	for ( let i = 0; i < steps; i ++ ) {

		let sum = 0;
		for ( let k = 0; k < fine; k ++ ) {

			const half = ( i + ( k + 0.5 ) / fine ) / steps * 2 - 1, wide = 1 + half * half;
			sum += ( 1 - ahead ** 2 ) / ( 4 * Math.PI * ( 1 + ahead ** 2 + 2 * ahead * 2 * half / wide ) ** 1.5 ) * 2 / wide * 2 / steps / fine;

		}
		out.push( all, sum, 0, 0 );
		all += sum;

	}
	return out;

}
