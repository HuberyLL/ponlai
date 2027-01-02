// A cooked world on the graphics card, and one picture of it after another.
//
// `draw` takes where the eye is, the hour and the picture's size, and does everything in the order it is needed:
//
//   choose   the tiles, the plants and the sizes of what will be seen, by where the eye is and what hour it is alone
//   near     the light round the eye goes on: what casts shade there, and what one thing sends another ( light/Around.ts );
//            the water round it runs on, with its foam and the ground it wets ( water/Shallows.ts, water/Foams.ts )
//   sun      all of it as the sun sees it ( light/Squares.ts )
//   eye      all of it as the eye does: the ground's depth, what stands near, the grass and the far trees and bushes, the guests and the water are drawn; then
//            the ground and what stands on it are asked what they look like, and the puddles that the rain has left are laid over that ( rain/puddles.wgsl )
//   light    the sea of clouds ( air/Pools.ts ), the haze, the hollows, the light on the land and on the water, and the sky behind and before it
//   upon     what of the guests is seen through: smoke, sparks
//   gather   many pictures into one that is steady, as large as it is shown ( picture/Gathers.ts )
//   late     over that what is too fast to be gathered: the rain that falls ( rain/Rainfall.ts ), and the lights that float over a liquid ( water/Motes.ts )
//   develop  the glow, the exposure and the colours ( air/Sky.ts ), and the eight bits of a screen
//   between  where a page asks for it, one more picture in between the last and this one ( picture/Between.ts )
//
// Whatever is drawn in `eye` hands over the same of each of its pixels, and nothing after it asks what it was: `colours` ( the
// root of its colour, and how rough it is ), `facing` ( which way it faces, how open it lies and how much light comes through:
// frame.wgsl `flat8`, `toldOf` ), `depth`, and in `moves` how far it has gone in the world since the last picture, in metres: 0 where
// it stands still; its fourth number says what it is ( light/faces.wgsl ). What moves and does not say so there leaves a trail when the pictures are gathered.
import { BUFFER, Sizes, TEXTURE, WGSL, type Bindings, type ComputePass, type Encoder, type GpuBuffer, type GpuSampler, type GpuTexture, type GpuView, type Kit } from '../render/detail/index.ts';
import fog from './air/fog.wgsl?raw';
import heaven from './air/heaven.wgsl?raw';
import { Pools, POOLS } from './air/Pools.ts';
import hides from './air/hides.wgsl?raw';
import upon from './air/poolsupon.wgsl?raw';
import { AIR_LIT, Airs } from './air/Airs.ts';
import { Drift } from './air/Drift.ts';
import { ALOFT, type Sky, type Weather } from './air/Sky.ts';
import { Casts } from './guests/Casts.ts';
import { Hides } from './guests/Hides.ts';
import type { Guest, Lit, Moment } from './guests/Guest.ts';
import glowing from './guests/glowing.wgsl?raw';
import held from './guests/held.wgsl?raw';
import coat from './land/coat.wgsl?raw';
import unseen from './land/unseen.wgsl?raw';
import corner from './land/corner.wgsl?raw';
import ground from './land/ground.wgsl?raw';
import land from './land/land.wgsl?raw';
import shadow from './land/shadow.wgsl?raw';
import shares from './land/shares.wgsl?raw';
import ways from './land/ways.wgsl?raw';
import worked from './land/worked.wgsl?raw';
import type { Lived } from './lived/format.ts';
import { waysIn, waysOf } from './lived/Ways.ts';
import { Lawn } from './lawn/Lawn.ts';
import { Rainfall } from './rain/Rainfall.ts';
import rained from './rain/rained.wgsl?raw';
import { type Cooked, MAP, type Tile } from './land/format.ts';
import type { Surfaces } from './land/Surfaces.ts';
import { landOf, RIMS } from '../render/clouds/index.ts';
import type { Lamp } from '../render/light/index.ts';
import common from '../render/light/common.wgsl?raw';
import { LEVELS, type Read, Tiles } from './land/Tiles.ts';
import { Around, GIVES, type Told as Surfaced } from './light/Around.ts';
import hollow from './light/hollow.wgsl?raw';
import faces from './light/faces.wgsl?raw';
import light from './light/light.wgsl?raw';
import casts from './light/casts.wgsl?raw';
import shadows from './light/shadows.wgsl?raw';
import sunken from './light/sunken.wgsl?raw';
import { type Matrix, planesOf, type Vec, viewFrom } from './maths.ts';
import { Between, type Left } from './picture/Between.ts';
import frame from './picture/frame.wgsl?raw';
import { type MakesUpscaler, Mean, Upscaled } from './picture/Gathers.ts';
import { Far } from './things/Far.ts';
import { SQUARES, Squares, SUNS } from './light/Squares.ts';
import sown from './things/sown.wgsl?raw';
import { BEGINS, FETCHED, type Things } from './things/Things.ts';
import { Told } from './Told.ts';
import seas from './water/sea.wgsl?raw';
import { type Tides, Water } from './water/Water.ts';
import { LIQUID, SINKS, UNDER } from './water/Liquids.ts';
import { Motes } from './water/Motes.ts';
import type { Swell } from './water/Swell.ts';
import { GLARED, STEAM } from './water/Glare.ts';
import { DAMP, SHALLOWS, SOAKED } from './water/damp.ts';
import { ALONE, FACETS } from './water/mirrors.ts';
import wet from './water/water.wgsl?raw';

/** how far what is drawn may lie from the finest, pixels: always the same, however long the card takes. Only where the lists of what is drawn are fuller than FULL would something be left out: there it is more, at most AT_ALL, until they are emptier than NEARLY */
const LIMIT = 2, FULL = 0.92, NEARLY = 0.75, AT_ALL = 6;
/** the side of the square of lots that the ground wanders by ( shares.wgsl ) */
const LOTS = 256;
/** So many numbers of each of the squares there are, and none of those there might be. */
const inAll = ( of: number[], each: number ): number[] => [ ...of, ...new Array<number>( SQUARES * each - of.length ).fill( 0 ) ];
/** where in the frame's numbers those of the rain begin, bytes ( picture/frame.wgsl `rain` ) */
const RAINS = 4 * ( 16 * 4 + 4 * 8 + 20 * SQUARES + 8 + LEVELS );
/** which way the wind blows over the ground */
const BLOWS = [ 0.86, 0.51 ] as const;
/** how fast a fresh breeze is where beasts and people stand, metres a second */
const BREEZE = 3.2;
/** and how hard, 1 a fresh breeze: rain comes with a stronger one, a downpour with a storm */
const gale = ( hard: number ): number => 1 + 0.2 * hard + 1.1 * hard ** 3;
/** how far the wind takes the rain aside for each metre that it falls */
const LEANS = 0.24;
/** from how far under the height where snow stays all the year on it snows, and from where on it no longer rains, metres; how bright an ember is shown, 1 as white */
const SNOWS = [ 900, 350 ] as const, EMBERS = 5;
/** so much water over the sea's floor leaves nothing of it to be seen from over it, metres ( air/hides.wgsl ) */
const DARK_UNDER = 80;
/** how many pictures without any water it takes until its waves stand still */
const DRY = 30;
/** the lamps of a world without guests: always the same list, for another one is looked through ( render/light/Lamps.ts ) */
const NO_LAMPS: readonly Lamp[] = [];
/** how brightly the ends of feathers glow under the moon, over how they do in the sun ( guests/glowing.wgsl ): the eye is wider open then */
const EMBERS_BY_NIGHT = 0.3;

/** Where the eye is and what it sees by. Angles in radians, `angle` in degrees; `hour` is the one that the sky begins with, 0 to 24, `time` the second it is; `mist`: how much the mist that lies low scatters, a metre; `still`: the clouds stand, and the hour; `lean`: how far the eye is laid over to its left. */
export interface Sight extends Weather { eye: Vec; turn: number; lift: number; angle: number; time: number; mist: number; still?: boolean; lean?: number; /** how many seconds may go by at most from one picture to the next: a page that was hidden does not leap */ leaps?: number }

/** The world seen from above, MAP by MAP places: how high each lies, and how open, wooded, wet and dry or cold it is. */
export interface FromAbove { height: Float32Array; above: Uint8Array; /** how the swell reaches the coast ( tools/world/tides.mjs ); null where there is no sea */ tides: Tides | null; rivers: Float32Array; /** whose air lies where ( land/format.ts `airs` ) */ airs?: Uint8Array; /** what the small plants look like from afar ( tools/world/cover.mjs ), COVER by COVER places; none where there are none */ cover?: Uint8Array; /** which liquid lies where ( land/format.ts `waters` ) */ waters?: Uint8Array; /** what people have made of it ( lived/format.ts ); null or none: nothing */ lived?: Lived | null }

/** What one picture is drawn into, as large as it is drawn; and what is gathered from many, as large as it is shown. `past`: what the last picture left for the one in between, where one is wanted: the two are drawn into in turns. */
interface Drawn { width: number; height: number; colours: GpuTexture; facing: GpuTexture; moves: GpuTexture; rests: GpuTexture; bodies: GpuBuffer | null; near: GpuBuffer; watered: GpuTexture; met: GpuTexture; depth: GpuTexture; front: GpuTexture; faces: GpuTexture; lit: GpuTexture; laid: GpuTexture; wetted: GpuTexture; hollows: GpuTexture[]; past: { front: GpuTexture; moves: GpuTexture } | null }
interface Whole { width: number; height: number; gathered: GpuTexture; shown: GpuTexture; past: GpuTexture | null }

const free = ( of: object ): void => { for ( const t of Object.values( of ).flat() as unknown[] ) if ( typeof t === 'object' && t ) { if ( 'destroy' in t ) ( t as GpuTexture | GpuBuffer ).destroy(); else free( t ); } };

export class OpenWorld {

	fine = LIMIT;
	readonly tiles: Tiles;
	readonly cooked: Cooked;
	/** for whoever asks the map for the shade of a wood: no crowns are over a place where the woods stand on the map alone */
	private readonly shaded: { CROWNS: number };
	/** what the ground's shader is told when it is built: whether its woods are painted from afar and trees sown round the eye, and whether there are ways and fields */
	private readonly coated: { CROWNED: number; SOWN: number; WORKED: number };
	private readonly kit: Kit;
	readonly sky: Sky;
	private readonly frame: GpuBuffer;
	private readonly smoothly: GpuSampler;
	private readonly repeating: GpuSampler;
	/** what sharesAt reads ( shares.wgsl ), and where ways and fields lie ( ways.wgsl ) */
	private readonly bare: { maps: GpuTexture; smoothly: GpuSampler; lottery: GpuTexture; rolling: GpuSampler; worked: GpuBuffer; shapes: GpuBuffer };
	private readonly against: GpuSampler;
	private readonly sunMaps: GpuTexture;
	private readonly sunViews: GpuView[];
	private readonly fog: GpuTexture[];
	private readonly none: GpuTexture;
	private readonly nobody: GpuBuffer;
	private readonly hides: Hides;
	/** what is asked where nothing was laid over the picture */
	private readonly bareLaid: GpuTexture;
	private readonly maps: GpuTexture;
	/** how deep in the wood each place is, and how high it lies: known of all of it, wherever the eye is */
	readonly from: FromAbove;
	private readonly heights: GpuTexture;
	readonly things: Things;
	private readonly fars: readonly Far[];
	/** what the small plants look like from afar */
	private readonly covers: GpuTexture;
	readonly lawn: Lawn;
	/** the light round the eye; null: all of it is lit as what lies far off */
	readonly around: Around | null;
	private readonly nearer: GpuBuffer;
	private readonly embers: GpuBuffer;
	private readonly water: Water;
	/** what is no part of the cooked world and is drawn with it: people, effects, rain ( guests/Guest.ts ). Whoever puts one there takes it away again */
	readonly guests: Guest[] = [];
	private readonly casts: Casts;
	private readonly rain: Rainfall;
	private readonly pools: Pools;
	private readonly airs: Airs;
	private readonly drift: Drift;
	private readonly motes: Motes;
	readonly told: Told;
	private readonly surfaces: Surfaces;
	private readonly squares: Squares;
	private whole: Whole | null = null;
	private readonly drawns = new Sizes<Drawn>( free );
	/** the last picture's hollows, in whatever size that was */
	private hollowed: GpuTexture | null = null;
	private count = 0;
	private readonly upscaled: Upscaled;
	/** what the upscaler is measured against ( Gathers.ts ) */
	readonly mean: Mean;
	/** for a tool: the pictures are gathered into their plain mean, not by the upscaler */
	plain = false;
	/** How far from the last picture to the new one a third lies that is made in between with each `draw`, as a part of the way; 0: none is */
	halfway = 0;
	/** that picture; null where there is none: the first after a leap has nothing before it */
	between: GpuTexture | null = null;
	private readonly betweens: Between;
	private last: { still: Matrix; shift: [ number, number ]; time: number; look: Sight; back: Matrix; gone: number; drawn: Drawn } | null = null;

	constructor( kit: Kit, cooked: Cooked, list: readonly Tile[], read: Read, from: FromAbove, surfaces: Surfaces, things: Things, green: readonly number[], sky: Sky, swell: Swell, upscaler: MakesUpscaler, surfaced: Surfaced | null ) {

		this.kit = kit;
		this.surfaces = surfaces;
		this.cooked = cooked;
		this.shaded = { CROWNS: cooked.crowned && things.none ? 0 : 1 };
		this.coated = { CROWNED: cooked.crowned ? 1 : 0, SOWN: things.pictured[ 0 ].sown.reach ? 1 : 0, ...waysIn( from.lived ?? null ) };
		this.tiles = new Tiles( kit, list, cooked.size, read );
		this.sky = sky;
		sky.over( cooked.high - ( cooked.sea ?? 0 ), landOf( from.height, MAP, cooked.size, cooked.sea ?? 0 ) );
		this.upscaled = new Upscaled( kit, upscaler );
		this.mean = new Mean( kit );
		this.betweens = new Between( kit );
		this.frame = kit.buffer( 'frame', RAINS + 4 * 8, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.smoothly = kit.sampler( 'smoothly', true );
		this.repeating = kit.sampler( 'repeating', true, 'repeat', 'repeat', 8 );
		this.against = kit.device.createSampler( { label: 'against', compare: 'greater', magFilter: 'linear', minFilter: 'linear' } );
		this.squares = new Squares( SUNS, cooked.size, cooked.high );
		this.sunMaps = kit.texture( 'sun maps', 'depth32float', [ SUNS, SUNS, this.squares.sizes.length ], TEXTURE.SAMPLED | TEXTURE.TARGET );
		this.sunViews = Array.from( this.squares.sizes, ( _, k ) => this.sunMaps.createView( { dimension: '2d', baseArrayLayer: k, arrayLayerCount: 1 } ) );
		this.none = kit.texture( 'no light', 'rgba16float', [ 1, 1, 1 ], TEXTURE.SAMPLED, '3d' );
		this.nobody = kit.buffer( 'nobody', 16 );
		this.hides = new Hides( kit );
		this.bareLaid = kit.texture( 'nothing laid', 'r32float', [ 1, 1 ], TEXTURE.SAMPLED );
		this.fog = [ 0, 1, 2 ].map( ( k ) => kit.texture( `fog ${ k }`, 'rgba16float', [ 160, 90, 96 ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' ) );
		this.from = from;
		( { maps: this.maps, heights: this.heights } = this.fromAbove( from, cooked.climate ) );
		const { cover = new Uint8Array( 4 ) } = from, places = Math.sqrt( cover.length / 4 );
		this.covers = kit.texture( 'covers', 'rgba8unorm-srgb', [ places, places ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		kit.device.queue.writeTexture( { texture: this.covers }, cover, { bytesPerRow: places * 4 }, [ places, places, 1 ] );
		this.things = things;
		this.fars = things.pictured.filter( ( { kinds } ) => kinds.length ).map( ( how ) => new Far( kit, things, how ) );
		const lottery = kit.texture( 'lottery', 'r8unorm', [ LOTS, LOTS ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		kit.device.queue.writeTexture( { texture: lottery }, Uint8Array.from( { length: LOTS * LOTS }, ( _, k ) => { let h = Math.imul( k + 1, 0x9e3779b1 ); h = Math.imul( h ^ h >>> 15, 0x85ebca77 ); h = Math.imul( h ^ h >>> 13, 0xc2b2ae3d ); return ( h ^ h >>> 16 ) & 255; } ), { bytesPerRow: LOTS }, [ LOTS, LOTS, 1 ] );
		this.bare = { maps: this.maps, smoothly: this.smoothly, lottery, rolling: kit.sampler( 'rolling', true, 'repeat', 'repeat' ), ...waysOf( kit, from.lived ?? null ) };
		this.lawn = new Lawn( kit, green, this.bare, waysIn( from.lived ?? null ) );
		this.water = new Water( kit, swell, things, { tides: from.tides, heights: this.heights, height: from.height, tiles: list, highs: this.lawn.highs, rivers: from.rivers, level: cooked.sea ?? - 1e4, side: cooked.size, liquids: from.waters && cooked.waters && { ...cooked.waters, lie: from.waters } } );
		this.around = surfaced && new Around( kit, things, this.tiles, this.frame, surfaced, from.height, this.heights, cooked.size, this.water.glare );
		this.casts = new Casts( kit );
		this.rain = new Rainfall( kit, this.around, [ BLOWS[ 0 ] * LEANS, BLOWS[ 1 ] * LEANS ] );
		this.pools = new Pools( kit, this.heights, from.height, cooked.size, cooked.sea ?? 0 );
		this.airs = new Airs( kit, cooked.airs ?? [], from.airs ?? new Uint8Array( 0 ), this.heights, from.height, cooked.size, cooked.sea ?? 0 );
		if ( this.airs.some ) sky.apart( this.airs.climes );
		this.drift = new Drift( kit );
		this.motes = new Motes( kit, this.water );
		this.nearer = kit.uniform( 'nearer', new Float32Array( 4 ) );
		this.embers = kit.uniform( 'embers', new Float32Array( 4 ) );
		this.told = new Told( kit, things.lists );
		this.told.heard = ( { full } ) => { this.fine = full > FULL ? Math.min( AT_ALL, this.fine * Math.min( 1.3, Math.sqrt( full / NEARLY ) ) ) : full < NEARLY ? Math.max( LIMIT, this.fine * 0.995 ) : this.fine; };

	}

	/** Whether all is there that the last picture asked for: the ground, what stands on it, and what is drawn with it. */
	get settled(): boolean { return this.tiles.settled && ! this.things.missing && this.guests.every( ( guest ) => guest.ready ?? true ); }

	/** What is told of the world from above ( tools/world/plant.mjs ), and how high it lies. */
	private fromAbove( { height, above }: FromAbove, climate = false ): { maps: GpuTexture; heights: GpuTexture } {

		// ( a world that does not tell of it is neither dry nor cold anywhere )
		const told = climate ? above : above.map( ( v, k ) => k % 4 === 3 ? 128 : v ), { kit } = this, usage = TEXTURE.SAMPLED | TEXTURE.COPY_DST, heights = kit.texture( 'heights', 'r32float', [ MAP, MAP ], usage ), maps = kit.texture( 'above', 'rgba8unorm', [ MAP, MAP ], usage );
		kit.device.queue.writeTexture( { texture: heights }, height, { bytesPerRow: MAP * 4 }, [ MAP, MAP, 1 ] );
		kit.device.queue.writeTexture( { texture: maps }, told, { bytesPerRow: MAP * 4 }, [ MAP, MAP, 1 ] );
		return { maps, heights };

	}

	/** `width`, `height`: what is drawn; `wide`, `high`: the finished picture. */
	private sized( width: number, height: number, wide: number, high: number ): Drawn & { whole: Whole; drawn: Drawn } {

		const { kit } = this, own = TEXTURE.SAMPLED | TEXTURE.STORAGE, texture = ( name: string, format: string, k = 1, usage: number = own, w = width, h = height ): GpuTexture => kit.texture( name, format, [ Math.max( 1, Math.ceil( w / k ) ), Math.max( 1, Math.ceil( h / k ) ) ], usage ), large = ( name: string, format: string, usage = own ): GpuTexture => texture( name, format, 1, usage, wide, high );
		if ( this.whole?.width !== wide || this.whole.height !== high ) {

			this.drawns.clear();
			if ( this.whole ) free( this.whole );
			this.hollowed = null;
			this.last = null;
			this.whole = {
				width: wide, height: high, gathered: large( 'gathered', 'rgba16float', own | TEXTURE.TARGET ), shown: large( 'shown', 'rgba8unorm', own | TEXTURE.COPY_SRC ), past: null,
			};

		}
		const target = own | TEXTURE.TARGET, front = (): GpuTexture => texture( 'front', 'depth32float', 1, TEXTURE.SAMPLED | TEXTURE.TARGET | TEXTURE.COPY_DST ), moves = (): GpuTexture => texture( 'moves', 'rgba16float', 1, target ), drawn = this.drawns.take( width, height, () => ( {
			width, height, colours: texture( 'colours', 'rgba8unorm', 1, target ), facing: texture( 'facing', 'rgba16float', 1, target ), moves: moves(), rests: texture( 'rests', 'rgba16uint', 1, target ), bodies: null, near: kit.buffer( 'near', this.around ? width * height * 16 : 16 ), watered: texture( 'watered', 'rgba16float', 1, target ), met: texture( 'met', 'rgba16float', 2 ), depth: texture( 'depth', 'depth32float', 1, TEXTURE.SAMPLED | TEXTURE.TARGET | TEXTURE.COPY_SRC ),
			front: front(), faces: texture( 'faces', 'rgba16float', 1, TEXTURE.SAMPLED | TEXTURE.TARGET ), wetted: texture( 'wetted', 'rgba16float', 1, target ), lit: texture( 'lit', 'rgba16float', 1, target ), laid: texture( 'laid', 'r32float' ), hollows: [ 0, 1 ].map( ( k ) => texture( `hollows ${ k }`, 'rgba16float', 2 ) ), past: null,
		} ) );
		// ( hair alone has so much to tell )
		if ( this.guests.some( ( guest ) => guest.comb ) ) drawn.bodies ??= kit.buffer( 'bodies', width * height * 16 );
		const { whole } = this;
		if ( this.halfway > 0 ) {

			[ whole.shown, whole.past ] = [ whole.past ?? large( 'shown', 'rgba8unorm', own | TEXTURE.COPY_SRC ), whole.shown ];
			const past = drawn.past ?? { front: front(), moves: moves() };
			drawn.past = { front: drawn.front, moves: drawn.moves };
			Object.assign( drawn, past );

		}
		return { ...drawn, whole, drawn };

	}

	/** Whether the light round the eye is all there, and the water there moves as it does. */
	get lit(): boolean { return ( this.around?.ready ?? true ) && this.water.shallows.ready; }

	/** All that was gathered from the last pictures is forgotten; `light`: and the light and the water round the eye, as when the eye leaps. */
	jump( light = true ): void {

		this.last = null;
		this.between = null;
		this.upscaled.jump();
		this.mean.jump();
		this.tiles.jump();
		this.things.jump();
		this.sky.jump();
		if ( ! light ) return;
		this.around?.jump();
		this.rain.roofs.forget();
		this.water.shallows.jump();

	}

	/** Whether all is there for `draw` that takes a while to make: the sky of that hour and weather. What is not is brought on, a little with each asking. */
	ready( look: Sight, wide: number, high: number, scale = 1 ): boolean {

		const width = Math.round( wide * scale ), height = Math.round( high * scale );
		return this.sky.ready( look, viewFrom( look.eye, look.turn, look.lift, look.angle, width, height, undefined, undefined, look.lean ), this.cooked.sea ?? 0, [ width, height ], this.airs.skyAt( look.eye ) );

	}

	/** One picture of this size, drawn at `scale` of it and gathered to the whole from one to the next. It is left in what `shown` gives. */
	draw( look: Sight, wide: number, high: number, scale = 1 ): { quads: number } {

		const { kit, sky, frame: uniform, smoothly } = this, width = Math.round( wide * scale ), height = Math.round( high * scale ), t = this.sized( width, height, wide, high ), n = this.count ++, still = viewFrom( look.eye, look.turn, look.lift, look.angle, width, height, undefined, undefined, look.lean ), last = this.last, gone = last ? Math.min( look.leaps ?? 0.1, Math.max( 0, look.time - last.time ) ) : 0, sea = this.cooked.sea ?? 0, floor = ( this.cooked.sea ?? - Infinity ) - DARK_UNDER;
		const gathers = this.plain ? this.mean : this.upscaled, shift = gathers.begin( { width, height }, { width: wide, height: high }, { angle: look.angle, near: still.near }, gone ), view = viewFrom( look.eye, look.turn, look.lift, look.angle, width, height, shift, undefined, look.lean );
		this.told.begin();
		sky.go( look.still ? 0 : gone, still, sea, this.airs.some ? this.airs.wets : undefined, this.airs.skyAt( look.eye ) );
		const { way: sun, half: sunWide } = sky.lamp, here = this.airs.here( look.eye, look.time, sun[ 1 ], sky.raised, sky.gain );
		sky.adapt( this.around?.measured ?? null, here, gone );
		const falls = sky.rains, blows = gale( falls.hard ), snows = ! this.airs.some ? 0 : Math.min( Math.max( ( look.eye[ 1 ] - ( this.cooked.snow ?? 1e6 ) + SNOWS[ 0 ] ) / ( SNOWS[ 0 ] - SNOWS[ 1 ] ), here.snows ), 1 ), some = here.rains * ( 1 - snows ), rains = some === 1 ? falls : { hard: falls.hard * some, wet: falls.wet * some, drips: falls.drips * some };
		this.drift.go( { ...here.drifts, snow: Math.min( here.drifts.snow + Math.sqrt( falls.hard * here.rains ) * snows, 1 ) }, this.tiles.highAt( look.eye[ 0 ], look.eye[ 2 ] ) ?? sea, EMBERS / sky.gain, here.motes );
		this.water.liquids.go( sky.outside );
		this.motes.go( this.water.liquids.floats( look.eye, sky.moonlit ), sky.gain );
		this.tiles.choose( look.eye );
		this.things.gather( look.eye, view.focal );
		const turns = this.squares.turn( still, sun, this.tiles.turn + this.things.woods, n, ! last ), { shown: squares } = this.squares;
		const numbers = [
			...view.clip, ...view.back, ...still.clip, ...( last?.still ?? still.clip ), ...look.eye, look.time, ...sun, sunWide, this.cooked.crowned ? this.things.pictured[ 0 ].sown.reach : 0, 0, 0, sky.gain, width, height, 1 / width, 1 / height, ...shift, ...( last?.shift ?? shift ),
			view.near, view.focal, n, this.cooked.sea ?? - 1e4, this.cooked.size / 2, this.cooked.snow ?? 1e6, squares.length, last ? 1 : 0, ...BLOWS, blows, look.mist, ...inAll( squares.flatMap( ( s ) => [ ...s.matrix ] ), 16 ), ...inAll( squares.flatMap( ( s ) => [ 2 * this.squares.sizes[ s.k ].half, s.deep, 1 / SUNS, 0 ] ), 4 ), last?.time ?? look.time, this.mean.count, sky.lift, falls.hard * here.rains, wide, high, 1 / wide, 1 / high, ...this.tiles.reaches,
		];
		kit.device.queue.writeBuffer( uniform, 0, Float32Array.from( numbers ) );
		this.last = { still: still.clip, shift, time: look.time, look: { ...look, eye: [ ...look.eye ] }, back: view.back, gone, drawn: t.drawn };
		const { vertices, slots } = this.tiles, lies = { frame: uniform, vertices, slots, ...this.surfaces, ...this.bare, repeating: this.repeating, ...this.water.lies, roofs: this.rain.roofs.heights };
		let quads = 0;
		const { things, fars, lawn, water } = this, name = ( k: number ): string => `sun ${ k }`;
		// ( nothing stirs in what the light keeps: what the wind has moved is asked for where it would rest )
		things.blow( BLOWS, 0, look.time, look.eye, view.focal );
		kit.device.queue.writeBuffer( uniform, RAINS, Float32Array.from( this.rain.go( rains, this.around?.middle( still ) ?? look.eye, things.whole && this.tiles.whole ) ) );
		// ( the light that the guests give is told before it is asked for )
		const { around } = this, moment: Moment = { time: look.time, step: gone, turn: n, view, still, frame: uniform, roofs: lies.roofs, light: around?.by ?? null, toward: sun, sea, wind: [ BLOWS[ 0 ] * BREEZE * blows, 0, BLOWS[ 1 ] * BREEZE * blows ], moonlit: sky.moonlit };
		for ( const guest of this.guests ) guest.find?.( moment );
		const guests = this.guests.filter( ( guest ) => ! guest.idle ), lamps = this.guests.flatMap( ( guest ) => guest.lamps?.( moment ) ?? [] );
		if ( around ) around.lamps = lamps.length ? lamps : NO_LAMPS;
		around?.go( still, sky, sea, look.still ? 0 : gone, here.past, guests.length ? 0 : this.told.near );
		if ( guests.length ) this.casts.draw( guests, moment, sunWide );
		if ( turns.length ) kit.submit( 'sun', ( encoder ) => {

			for ( const { k, matrix, planes } of turns ) {

				// ( the shadow of a bush is smaller than what the widest of those maps tells )
				const casts = k === 0 ? fars : fars.filter( ( { how } ) => how.name === 'trees' );
				for ( const far of casts ) far.find( encoder, name( k ), matrix, still, true, things.bare );
				const pass = encoder.beginRenderPass( { label: 'ground', colorAttachments: [], depthStencilAttachment: { view: this.sunViews[ k ], depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } } );
				kit.render( 'ground, sun', [ frame, corner, shadow ], { fragment: null, constants: { SQUARE: k }, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater', depthBias: - 1, depthBiasSlopeScale: - 1.5 } } ).set( pass, lies );
				this.tiles.draw( pass, planes, floor );
				for ( const far of casts ) far.draw( pass, name( k ), uniform, smoothly, k, true );
				pass.end();

			}

		} );
		things.blow( BLOWS, blows, look.time, look.eye, view.focal );
		// ( where none has been seen for a while its waves need not move; that they do again comes a few pictures late )
		if ( ! last || this.told.dry < DRY || ! water.shallows.ready ) {

			water.move( look.eye, look.time, last ? Math.max( 0, look.time - last.time ) : 0, this.told.nearest * height / high / view.focal, this.told.inland < DRY );
			water.shallows.go( look.eye, look.time, last ? Math.max( 0, look.time - last.time ) : 0, this.tiles.settled && things.whole && ! things.coming, this.told.nearest );

		} else water.rest();
		for ( const guest of guests ) guest.pick?.();
		// what hid the land and the water in the last picture
		const had = { ...sky.had, ...this.pools.had };
		kit.submit( 'eye', ( encoder ) => {

			lawn.lay( encoder, look.eye, this.tiles, { frame: uniform, vertices, slots } );
			// ( the ground first tells only where it lies and what it is: how that looks is worked out last, where nothing stands before it. Two pictures that the water fills later hold it so long )
			const deep = { view: t.depth.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' }, inside = planesOf( still.clip ), under = encoder.beginRenderPass( { label: 'ground', colorAttachments: [ t.watered, t.wetted ].map( ( c ) => ( { view: c.createView(), clearValue: [ 0, 0, 0, 0 ], loadOp: 'clear', storeOp: 'store' } ) ), depthStencilAttachment: deep } );
			kit.render( 'ground', [ frame, corner, land ], { targets: [ { format: 'rgba16float' }, { format: 'rgba16float' } ], primitive: { cullMode: 'back', frontFace: 'ccw' }, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } ).set( under, lies );
			quads = this.tiles.draw( under, inside, look.eye[ 1 ] > sea + 10 ? floor : - Infinity, look.eye );
			under.end();
			things.draw( encoder, view, t.depth, this.fine );
			// ( grass and far plants come after the things: of most of them nothing is seen behind those, and what is hidden is not even asked where its corners are )
			const { ids, before } = things.drawn;
			for ( const far of fars ) far.find( encoder, 'eye', still.clip, still, false, before );
			lawn.sow( encoder, uniform, still, before );
			const over = encoder.beginRenderPass( {
				label: 'grass, far trees', colorAttachments: [ ...[ t.colours, t.facing, t.moves ].map( ( c ) => ( { view: c.createView(), clearValue: [ 0, 0, 0, 0 ], loadOp: 'clear', storeOp: 'store' } ) ), { view: ids.createView(), loadOp: 'load', storeOp: 'store' } ],
				depthStencilAttachment: { ...deep, depthLoadOp: 'load' },
			} );
			lawn.draw( over, uniform, lies.roofs );
			for ( const far of fars ) far.draw( over, 'eye', uniform, smoothly );
			over.end();
			const solid = guests.filter( ( guest ) => guest.stand ), load = ( c: GpuTexture ): object => ( { view: c.createView(), loadOp: 'load', storeOp: 'store' } ), stood = { view: t.depth.createView(), depthLoadOp: 'load', depthStoreOp: 'store' };
			if ( solid.length ) {

				const among = encoder.beginRenderPass( { label: 'guests', colorAttachments: [ t.colours, t.facing, t.moves, t.rests, ids ].map( load ), depthStencilAttachment: stood } );
				for ( const guest of solid ) guest.stand!( among, moment );
				among.end();

			}
			encoder.copyTextureToTexture( { texture: t.depth }, { texture: t.front }, [ width, height, 1 ] );
			water.near( lawn.nears );
			water.draw( encoder, view.clip, look.eye, uniform, { ...had, smoothly }, t.faces, t.moves, t.front, this.told.water, { all: this.told.dry >= DRY, sea: this.told.inland >= DRY } );
			// ( all that is only asked comes after all that is drawn: between one and the other the card waits until the whole of the first is done, and each such wait is longer than most of what is drawn here )
			const asking = encoder.beginComputePass( { label: 'ground, things' } );
			kit.compute( 'ground, coat', [ frame, shares, ways, DAMP, rained, ground, worked, sown, hides, unseen, coat ], 'main', { ...this.coated, FETCHED: FETCHED[ 2 ], BEGINS } ).run( asking, { ...lies, ...had, ...things.pictured[ 0 ].sown.lies, covers: this.covers, ids, depths: t.depth, fronts: t.front, lying: t.watered, whats: t.wetted, colours: t.colours, facing: t.facing, moves: t.moves }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) );
			things.settle( asking, uniform, t, { ...water.lies, roofs: lies.roofs } );
			if ( t.bodies ) for ( const guest of solid ) guest.comb?.( asking, { ...t, ids, bodies: t.bodies } );
			asking.end();
			// ( what lies on the ground can only follow once that has told of itself )
			this.rain.stands( encoder, uniform, t );
			const marks = guests.filter( ( guest ) => guest.marks );
			if ( marks.length ) {

				const over = encoder.beginRenderPass( { label: 'marks', colorAttachments: [ load( t.colours ) ], depthStencilAttachment: stood } );
				for ( const guest of marks ) guest.marks!( over, moment, ids );
				over.end();

			}

		} );
		sky.looks( t.front, view.near );
		kit.computing( 'sunken', ( pass ) => kit.compute( 'sunken', [ frame, SINKS, UNDER, LIQUID, ...SHALLOWS, sunken ] ).run( pass, { ...water.lies, frame: uniform, smoothly, depths: t.depth, fronts: t.front, faces: t.faces, sunken: t.wetted, nearest: this.told.nears }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );
		const round = this.around?.shade( still, shift, { ...t, sunken: t.wetted, bodies: t.bodies ?? this.nobody, hidden: this.hides.draw( guests, look.eye, uniform, t ) }, wide / width, n, look.mist, this.rain.wets, this.told.nearest ) ?? 0;
		kit.device.queue.writeBuffer( this.nearer, 0, Float32Array.of( this.around?.shown ?? 0, ...GIVES, sky.flashes ? 1 : 0 ) );
		// ( without the light round the eye nothing of theirs can be lit but what stands )
		const lay = round > 0 && guests.length > 0, lit = ( before: 'solids' | 'water' ): Lit => ( { ...moment, light: around!.by!, seen: around!.pictured( before ), sum: t.near, maps: this.casts.maps } );
		if ( lay ) {

			const solids = lit( 'solids' );
			this.casts.shade( solids );
			for ( const guest of guests ) guest.shade?.( solids );
			if ( guests.some( ( guest ) => guest.glows ) ) {

				kit.device.queue.writeBuffer( this.embers, 0, Float32Array.of( 1 + ( EMBERS_BY_NIGHT - 1 ) * sky.moonlit, 0, 0, 0 ) );
				kit.computing( 'what glows', ( pass ) => kit.compute( 'what glows', [ common, SINKS, faces, glowing ] ).run( pass, { ...solids.seen.told, eye: solids.seen.eye, depth: solids.seen.depth, sum: solids.sum, embers: this.embers }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );

			}

		}
		if ( round === 0 ) kit.computing( 'mirrored alone', ( pass ) => kit.compute( 'mirrored alone', ALONE, 'main' ).run( pass, { frame: uniform, fronts: t.front, depths: t.depth, skin: t.faces, met: t.met }, Math.ceil( width / 16 ), Math.ceil( height / 16 ) ) );
		const beyond = sky.beyondIt( view, shift, [ width, height ], t.front );
		// ( several passes in one; where they are timed, one for each )
		const passes = ( encoder: Encoder, label: string, fill: ( within: <T>( label: string, go: ( pass: ComputePass ) => T ) => T, run: ( name: string, code: Parameters<Kit[ 'compute' ]>[ 1 ], bindings: Bindings, x: number, y: number, z?: number, entry?: string, constants?: Record<string, number> ) => void ) => void ): void => {

			const all = kit.watch ? null : encoder.beginComputePass( { label } ), within = <T>( label: string, go: ( pass: ComputePass ) => T ): T => {

				if ( all ) return go( all );
				const pass = encoder.beginComputePass( { label } ), got = go( pass );
				pass.end();
				return got;

			};
			fill( within, ( name, code, bindings, x, y, z = 1, entry = 'main', constants = {} ) => within( name, ( pass ) => kit.compute( name, code, entry, constants ).run( pass, { frame: uniform, smoothly, sunMaps: this.sunMaps, against: this.against, ...sky.lies, ...this.pools.lies, ...this.airs.lies, ...bindings }, x, y, z ) ) );
			all?.end();

		}, [ was, now ] = n % 2 ? [ 1, 0 ] : [ 0, 1 ];
		kit.submit( 'light', ( encoder ) => passes( encoder, 'light', ( within, run ) => {

			const aloft = [ ALOFT, frame, AIR_LIT, POOLS, shadows ], whole = [ Math.ceil( width / 8 ), Math.ceil( height / 8 ) ] as const, half = [ Math.ceil( t.hollows[ 0 ].width / 8 ), Math.ceil( t.hollows[ 0 ].height / 8 ) ] as const, hollows = t.hollows[ now ] === this.hollowed ? t.hollows[ was ] : t.hollows[ now ];
			within( 'pools, lay', ( pass ) => this.pools.lay( pass, uniform, look.time, sky.pooled, this.airs.lies ) );
			water.glare.go( look.eye, uniform );
			run( 'fog fill', [ ...aloft, STEAM, fog ], { ...water.glare.lies, last: this.fog[ was ], cells: this.fog[ now ], maps: this.maps, grounds: water.lies.grounds, airs: this.around?.airs ?? this.none }, 40, 23, 24, 'fill', { ...RIMS, ...this.shaded } );
			this.airs.look( ( name, code, bindings, x, y, z, entry ) => run( name, code, bindings, x, y, z, entry, RIMS ), aloft, this.fog[ now ], this.pools.grain );
			run( 'fog gather', [ ...aloft, STEAM, fog ], { ...water.glare.lies, patterns: water.lies.patterns, again: water.lies.again, last: this.fog[ now ], cells: this.fog[ 2 ], glows: this.around?.glowing ?? this.none, mists: water.falls.mists }, 20, 12, 1, 'gather', RIMS );
			const pools = this.pools.look( ( name, code, bindings, x, y, z, entry ) => run( name, code, bindings, x, y, z, entry, RIMS ), aloft, t.front, this.fog[ 2 ], n );
			run( 'hollow', [ frame, hollow ], { depths: t.depth, facing: t.facing, last: this.hollowed ?? t.hollows[ hollows === t.hollows[ 0 ] ? 1 : 0 ], hollows, near: t.near, nearer: this.nearer }, ...half );
			this.hollowed = hollows;
			run( 'light', [ ...aloft, hides, upon, UNDER, GLARED, seas, SOAKED, WGSL.spread, this.casts.maps.code, casts, light ], { ...water.lies, ...this.casts.maps.bindings, ...pools, moves: t.moves, fronts: t.front, colours: t.colours, facing: t.facing, depths: t.depth, lit: t.lit, hollows, fog: this.fog[ 2 ], maps: this.maps, near: t.near, nearer: this.nearer, sunken: t.wetted, skins: things.skins }, ...whole, 1, 'main', { ...RIMS, ...this.shaded } );
			run( 'water', [ ...aloft, hides, upon, LIQUID, ...FACETS, ...SHALLOWS, wet ], { ...water.lies, ...pools, met: t.met, lit: t.lit, depths: t.depth, fronts: t.front, faces: t.faces, wetted: t.wetted, watered: this.around?.beamed ? t.watered : this.bareLaid, fog: this.fog[ 2 ] }, ...whole, 1, 'main', RIMS );
			// ( how free sun and moon stand: every other picture is enough for their halos )
			if ( ! last || n % 2 === 0 ) run( 'free', [ ...aloft, hides, upon, heaven ], { free_out: sky.lies.free }, 1, 1, 1, 'stand_free', RIMS );
			run( 'heaven', [ ...aloft, hides, upon, heaven ], { fronts: t.front, depths: t.depth, before: t.wetted, after: t.lit, fog: this.fog[ 2 ], ...pools, ...beyond }, ...whole, 1, 'main', RIMS );
			within( 'level', ( pass ) => sky.level( pass ) );

		} ) );
		const thin = lay ? guests.filter( ( guest ) => guest.upon ) : [];
		if ( thin.length ) {

			const whole = [ Math.ceil( width / 8 ), Math.ceil( height / 8 ) ] as const, front = lit( 'water' );
			kit.computing( 'upon, take', ( pass ) => kit.compute( 'upon, take', [ frame, held ], 'take' ).run( pass, { frame: uniform, sum: t.near, lit: t.lit }, ...whole ) );
			if ( lamps.length && this.told.dry < DRY ) around!.overWater( t, t.near );
			for ( const guest of thin ) guest.upon!( front );
			kit.computing( 'upon, covers', ( pass ) => kit.compute( 'upon, covers', [ frame, held ], 'covers' ).run( pass, { frame: uniform, sum: t.near, lit: t.lit, fresh: t.laid }, ...whole ) );
			kit.computing( 'upon, give', ( pass ) => kit.compute( 'upon, give', [ frame, held ], 'give' ).run( pass, { frame: uniform, sum: t.near, laid: t.lit }, ...whole ) );

		}
		// ( from here on the picture is as large as it is shown )
		gathers.run( { frame: uniform, lit: t.lit, depths: t.front, moves: t.moves, laid: thin.length ? t.laid : this.bareLaid }, t.whole.gathered );
		const late = round > 0 ? [ ...guests, ...( this.rain.falls ? [ this.rain ] : [] ), ...( this.motes.some ? [ this.motes ] : [] ), ...( this.drift.some ? [ this.drift ] : [] ) ].filter( ( guest ) => guest.late ) : [];
		const draws = late.flatMap( ( guest ) => guest.late!( lit( 'water' ), t.whole.gathered ) ?? [] );
		if ( draws.length ) kit.submit( 'late', ( encoder ) => {

			const pass = encoder.beginRenderPass( { label: 'specks', colorAttachments: [ { view: t.whole.gathered.createView(), loadOp: 'load', storeOp: 'store' } ] } );
			for ( const draw of draws ) draw( pass );
			pass.end();

		} );
		sky.measure();
		const follows = this.halfway > 0 && last?.drawn === t.drawn;
		// ( where neither the eye nor the clock has gone on there is nothing in between, but this picture itself )
		const stands = follows && gone === 0 && still.clip.every( ( v, k ) => v === last.still[ k ] ), pair = follows && ! stands;
		sky.show( t.whole.gathered, { shown: t.whole.shown, turn: n, pass: pair ? {} : this.told.last } );
		this.between = pair ? this.inBetween( { ...t.drawn, shown: t.whole.shown }, { ...t.drawn.past!, shown: t.whole.past! }, last, look, still.near, gone ) : stands ? t.whole.shown : null;
		kit.submit( 'told', ( encoder ) => this.told.take( encoder ) );
		this.told.ask();
		return { quads };

	}

	/** The picture between the last one and this ( picture/Between.ts ), as the eye would have seen it on its way from there to here. */
	private inBetween( newer: Left, older: Left, last: NonNullable<OpenWorld[ 'last' ]>, look: Sight, near: number, gone: number ): GpuTexture {

		const { halfway: share } = this, { width, height } = newer.front, from = last.look, mid = ( a: number, b: number ): number => a + ( b - a ) * share, round = look.turn - from.turn - 2 * Math.PI * Math.round( ( look.turn - from.turn ) / ( 2 * Math.PI ) );
		const at = viewFrom( from.eye.map( ( v, k ) => mid( v, look.eye[ k ] ) ) as Vec, from.turn + round * share, mid( from.lift, look.lift ), mid( from.angle, look.angle ), width, height, undefined, undefined, mid( from.lean ?? 0, look.lean ?? 0 ) );
		return this.betweens.make( this.frame, older, newer, { mid: at.clip, back: last.back, near, share, goesOn: last.gone > 0 ? Math.min( 3, gone / last.gone ) : 0 }, this.told.last );

	}

	/** The finished picture. */
	get shown(): GpuTexture {

		if ( ! this.whole ) throw new Error( 'world: nothing has been drawn' );
		return this.whole.shown;

	}

}
