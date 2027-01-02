// The light round the eye: what the sun or the moon, the sky and the things among each other give all that stands within some
// hundred metres ( render/light/ ), as it goes with the eye over the world. What lies farther off has a simpler one ( light.wgsl ), and
// from one to the other it goes over little by little.
//
// This says to that light what stands there: things as they rest, the ground as it is drawn, what the clouds hold back, and how
// bright the sky is. That is worked out on the card and read back now and then: it changes as slowly as clouds go.
import { PLACE, TEXTURE, WGSL, type Bindings, type Crowd, type Detail, type GpuBuffer, type GpuTexture, type Kit, type RenderPass } from '../../render/detail/index.ts';
import { ByDetail, cross, Light, middleOf, unit, type FineMap, type Lamp, type LampSide, type Mist, type Panorama, type Piece, type Plane, type Reader, type SeenFrame, type SoilMap, type Stands, type Strewn, type Stuff, type Sway, type Veil, type Vec, type Which } from '../../render/light/index.ts';
import { RIMS } from '../../render/clouds/index.ts';
import common from '../../render/light/common.wgsl?raw';
import probes from '../../render/light/probes.wgsl?raw';
import fresnel from '../../render/sea/fresnel.wgsl?raw';
import type { Past } from '../air/Airs.ts';
import { ALOFT, type Sky } from '../air/Sky.ts';
import corner from '../land/corner.wgsl?raw';
import type { Tiles } from '../land/Tiles.ts';
import { CELL } from '../things/format.ts';
import type { Things } from '../things/Things.ts';
import { shows, type View } from '../maths.ts';
import frame from '../picture/frame.wgsl?raw';
import { GLARED, type Glare } from '../water/Glare.ts';
import { SINKS, UNDER } from '../water/Liquids.ts';
import { MIRRORS } from '../water/mirrors.ts';
import { SOAKED } from '../water/damp.ts';
import above from './above.wgsl?raw';
import beams from './beams.wgsl?raw';
import breeze from './breeze.wgsl?raw';
import faces from './faces.wgsl?raw';
import glows from './glows.wgsl?raw';
import lampwater from './lampwater.wgsl?raw';
import landlamp from './landlamp.wgsl?raw';
import landmap from './landmap.wgsl?raw';
import meter from './meter.wgsl?raw';
import past from './past.wgsl?raw';
import shown from './shown.wgsl?raw';
import veil from './veil.wgsl?raw';

/** What the light knows of the things' surfaces ( tools/world/strew.mjs ): points strewn over them, which of them are whose, and what each material is on the whole. */
export interface Told {
	points: ArrayBuffer | GpuBuffer;
	/** what the ground throws back, seen from above ( tools/world/soil.mjs ): sRGB in four bytes a place, `side` places each way, and behind them half as many and so on down to one */
	soil: { colours: ArrayBuffer; side: number; half: number; levels: number };
	sets: readonly { thing: number; material: number; firstPoint: number; points: number; finest: number; /** round what they lie, in the thing's own room */ ball: readonly [ number, number, number, number ] }[];
	kinds: readonly Which[ number ][];
	materials: readonly { front: Vec; gloss: number; through: Vec; matt: number; shine: number; kind: number; waxy: number; sheen: number }[];
}
/** What of a picture this reads ( faces.wgsl, shown.wgsl ), and where it leaves the light of each pixel. */
export interface Pictured { readonly width: number; readonly height: number; depth: GpuTexture; front: GpuTexture; colours: GpuTexture; facing: GpuTexture; moves: GpuTexture; rests: GpuTexture; /** ( sunken.wgsl ) */ sunken: GpuTexture; /** ( shown.wgsl ) */ bodies: GpuBuffer; hidden: GpuTexture; near: GpuBuffer; /** how much of the lamp's light gets to the water's face ( beams.wgsl ) */ watered: GpuTexture; /** the water's face, and what stands where it mirrors ( water/mirrors.wgsl ) */ faces: GpuTexture; met: GpuTexture }

/** the numbers of a thing's place, three rows of four */
const ROWS = 12;
/** what stands farther than this from a lamp or from what is lit throws no shade there, metres, unless it is so large that it reaches there ( Things.ts `lots` ) */
const TALL = 45;
/** the picture of the sky that is read back, texels, and after how many seconds it is asked anew */
const WIDE = 256, HIGH = 128, EVERY = 0.6;
/** how far round the eye the light is asked that the lens goes by, metres, and at how many places ( meter.wgsl ) */
const METERED = 16, PLACES = 64;
/** at how many places it is looked up whether land or the sea lies under it; and from how high over them they count less and less, metres: from there on most of what is seen is sky, haze and cloud */
const UNDERS = 32, HIGH_UP = [ 150, 450 ] as const;
/** how far round the eye the clouds' shade is told, metres, and on how many texels each way */
const VEIL = 1024, VEILS = 128;
/** how many pieces of a light that starts anew are worked out in one picture, and in how many pictures it then comes in */
const PIECES = 12, COMES = 12;
/** the ground, grass and far trees, as faces.wgsl counts them: kind ( common.wgsl ), how much is glossy, how strongly */
const GROUND = 16 + 8 + 64, BLADE = 1 + ( 10 << 8 ), FAR = 35, SHINE = 0.59;
/** so many materials the things may have ( settle.wgsl ), and so many more the guests; faces.wgsl, light.wgsl and land/coat.wgsl count with them. What holds these numbers tells whole ones apart up to 2048 */
const MATERIALS = 1536, OTHERS = 32, PUDDLED = 3 + MATERIALS + OTHERS;
/** the fog's cells ( World.ts ): how many before the eye, how many of them may lie near enough, how fine they begin and how far they go, metres ( air/aloft.wgsl ) */
const FOG = [ 160, 90 ] as const, FOGS = 56, FOG_FINE = 12, FOG_FAR = 12000;
/** so much must a mist scatter, a metre, that the light of a fire in it is seen: clear air does a tenth of that */
const SHOWS = 5e-4;
/** from here on this light gives way to that of what lies far off, and to here, metres ( light.wgsl ) */
export const GIVES = [ 280, 390 ] as const;
/** where nothing at all is seen nearer than this, metres, it lights nothing that is seen ( who flies fast comes that much nearer before he is told of ), and goes on with one picture in so many */
const BEYOND = 600, IDLES = 6;
/** And so it does for who flies faster than the first, metres a second, until he is slower than the second: he is through all that it reaches in a second,
 * before it has heard how bright the sky is over there and has handed that on. What is near is lit as what lies farther off is, and looks the same. */
const HASTY = [ 400, 320 ] as const;

/** the level of the ground's colours that is kept for who asks for one; and what is under plants */
const EARTH = 3, EARTHY: Vec = [ 0.175, 0.12, 0.074 ];

const READER: Reader = { faces: SINKS + faces, shown: UNDER + SOAKED + shown };

export class Around implements Stuff, Stands {

	/** ( the detail system draws all there is: nothing comes copy by copy ) */
	readonly layout = [ { arrayStride: 60, stepMode: 'instance', attributes: [ [ 0, 0, 'float32x3' ], [ 1, 12, 'float32x3' ], [ 2, 0, 'float32x4' ], [ 3, 16, 'float32x4' ], [ 4, 32, 'float32x4' ], [ 5, 48, 'uint32' ] ].map( ( [ shaderLocation, offset, format ] ) => ( { shaderLocation, offset, format } ) ) } ];
	readonly materials: GpuBuffer;
	readonly kinds: GpuBuffer;
	readonly points: GpuBuffer;
	readonly soil: SoilMap;
	/** the same colours, some metres to each, for who asks for one ( `earthAt` ) */
	private readonly earth: { side: number; colours: Uint8Array };
	readonly floor: readonly [ number, number ];
	readonly bounds: { lo: Vec; hi: Vec };
	readonly sway: Sway;
	readonly veil: Veil;
	readonly detail: Detail;
	readonly fine: ByDetail;
	/** how much of the lamp's light gets to the fog's near cells ( beams.wgsl ) */
	readonly airs: GpuTexture;
	/** and what fires and lamps send toward the eye from each of them ( glows.wgsl ): there once any has burned in a mist that shows it; and whether that is so in this picture */
	private glows: GpuTexture | null = null;
	private glow = false;
	/** whether `watered` has been told of anything: not where the water is too far off for the light round the eye */
	beamed = false;
	/** the fires and lamps that burn near by; another list only when another one burns ( render/light/Lamps.ts ) */
	lamps: readonly Lamp[] = [];
	/** what smoke, sparks and the like ask what hangs in the air ( render/light/Light.ts `wisps` ); null: they are not asked for. The world has a haze of its own ( air/fog.wgsl ), so this is next to none */
	mist: Mist | null = null;
	private readonly light: Light;
	private readonly asks: GpuBuffer;
	private readonly gives: GpuBuffer;
	private readonly comes_: GpuBuffer;
	/** which points each thing has */
	private readonly sets: Told[ 'sets' ][];
	private readonly eye: GpuBuffer;
	private readonly eyes = new Float32Array( 36 );
	private readonly whats: GpuBuffer;
	/** what each number that a pixel may have means ( faces.wgsl ), and how many of the guests' are taken */
	private readonly of = new Float32Array( ( PUDDLED + 1 ) * 4 );
	private others = 0;
	/** the picture that was shaded last, for what is laid over it */
	private seen: SeenFrame | null = null;
	private readonly asked: GpuBuffer;
	private readonly veiling: GpuBuffer;
	private readonly veils: GpuTexture;
	private readonly panorama: GpuBuffer;
	/** what the card told last of the sky and of the lamp; null: nothing yet since the eye leapt */
	private heard: { sky: Panorama; lamp: Vec } | null = null;
	private asking = false;
	private since = 0;
	/** what light there is round the eye, as the card told it last, four numbers a place ( meter.wgsl ), and how much of what is seen from there is land near by, not water or what lies far below; null: nothing yet since the eye leapt */
	measured: { met: Float32Array; land: number } | null = null;
	private meeting = false;
	private readonly meters: GpuBuffer;
	private readonly metered: GpuBuffer;
	/** which leap this is: what was asked before it is not worth hearing */
	private leaps = 0;
	/** what is still to be done of a light that has just started */
	private left: Piece[] = [];
	/** how much of it is shown yet, 0 to 1 */
	private comes = 0;
	/** how much of it is shown, 0 to 1: nothing while it is at rest, for then nobody works out the light of a pixel; and for how many pictures it has been */
	shown = 0;
	private rested = 0;
	/** where the eye was in the last picture, and whether it is too fast for this light */
	private was: Vec | null = null;
	private hasty = false;
	private starts = true;
	private crowd: Crowd = { count: 0, places: new Float32Array( PLACE * 1024 ) };
	private words = new Uint32Array( this.crowd.places.buffer );
	private rows: GpuBuffer;
	private numbers = new Float32Array( ROWS * 4096 );
	private readonly here: { places: Float32Array; at: number; size: number }[][];

	constructor( private readonly kit: Kit, private readonly things: Things, private readonly tiles: Tiles, private readonly uniform: GpuBuffer, told: Told, private readonly heights: Float32Array, land: GpuTexture, private readonly size: number, private readonly glare: Glare ) {

		const half = size / 2, low = heights.reduce( ( a, b ) => Math.min( a, b ) ), high = heights.reduce( ( a, b ) => Math.max( a, b ) );
		this.detail = things.detail;
		this.floor = [ low, high ];
		this.bounds = { lo: [ - half, low, - half ], hi: [ half, high + TALL, half ] };
		if ( told.materials.length > MATERIALS ) throw new RangeError( `The things have ${ told.materials.length } materials, ${ MATERIALS } at most.` );
		const materials = new Float32Array( told.materials.length * 12 ), words = new Uint32Array( materials.buffer ), whats = this.of;
		told.materials.forEach( ( m, k ) => {

			materials.set( [ ...m.front, m.gloss, ...m.through, m.matt, m.shine, 0, m.waxy, m.sheen ], k * 12 );
			words[ k * 12 + 9 ] = m.kind;
			whats.set( [ m.kind & 0xffff, m.waxy, m.shine ], ( k + 3 ) * 4 );

		} );
		[ GROUND, BLADE, FAR ].forEach( ( kind, k ) => whats.set( [ kind, 1, SHINE ], k * 4 ) );
		// ( what lies under water mirrors hardly anything )
		whats.set( [ GROUND, 0, 0 ], PUDDLED * 4 );
		this.materials = kit.filled( 'light, materials', materials );
		this.kinds = kit.filled( 'light, kinds', Uint32Array.from( told.materials, ( m ) => m.kind ) );
		this.whats = kit.uniform( 'light, whats', whats );
		this.points = told.points instanceof ArrayBuffer ? kit.filled( 'light, points', new Float32Array( told.points ) ) : told.points;
		const { colours, side, levels } = told.soil, map = kit.texture( 'light, soil', 'rgba8unorm-srgb', [ side, side ], TEXTURE.SAMPLED | TEXTURE.COPY_DST, '2d', levels );
		for ( let level = 0, at = 0; level < levels; level ++ ) {

			const wide = side >> level;
			kit.device.queue.writeTexture( { texture: map, mipLevel: level }, new Uint8Array( colours, at, wide * wide * 4 ), { bytesPerRow: wide * 4 }, [ wide, wide ] );
			at += wide * wide * 4;

		}
		this.soil = { map, half: told.soil.half };
		const wide = side >> EARTH, from = 4 * Array.from( { length: EARTH }, ( _, k ) => ( side >> k ) ** 2 ).reduce( ( a, b ) => a + b, 0 );
		this.earth = { side: wide, colours: new Uint8Array( colours, from, wide * wide * 4 ) };
		this.airs = kit.texture( 'light, airs', 'rgba16float', [ ...FOG, FOGS ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		this.asks = kit.uniform( 'light, asks', new Float32Array( 4 ) );
		this.comes_ = kit.uniform( 'light, comes', new Float32Array( 4 ) );
		this.gives = kit.uniform( 'light, gives', new Float32Array( 4 ) );
		this.sets = told.kinds.map( ( _, thing ) => told.sets.filter( ( s ) => s.thing === thing ) );
		this.here = told.kinds.map( () => [] );
		this.which = told.kinds;
		this.rows = kit.buffer( 'light, rows', this.numbers.byteLength );
		this.eye = kit.uniform( 'light, eye', this.eyes );
		this.asked = kit.uniform( 'light, asked', new Float32Array( 28 ) );
		this.veiling = kit.uniform( 'light, veiling', new Float32Array( 12 ) );
		this.veils = kit.texture( 'light, veils', 'rgba16float', [ VEILS, VEILS ] );
		this.panorama = kit.buffer( 'light, panorama', ( WIDE * HIGH + 1 ) * 16 );
		this.meters = kit.uniform( 'light, meters', new Float32Array( 4 ) );
		this.metered = kit.buffer( 'light, metered', PLACES * 16 );
		this.sway = { code: WGSL.wind + breeze, bindings: { wind: things.wind, breadth: kit.uniform( 'light, breadth', Float32Array.of( half, told.kinds.some( ( kind ) => kind !== 'firm' ) ? 1 : 0, 0, 0 ) ), terrain: land } };
		this.veil = { code: veil, bindings: { veiling: this.veiling, veils: this.veils, softly_: kit.sampler( 'veils', true ) } };
		this.fine = new ByDetail( kit, this );
		this.light = new Light( kit, this );

	}

	private readonly which: Told[ 'kinds' ];

	/** The eye has leapt, or the sky is another one: all of it starts anew. */
	jump(): void {

		this.starts = true;
		this.heard = null;
		this.measured = null;
		this.since = 0;
		this.leaps ++;
		this.left = [];
		this.comes = this.shown = this.rested = 0;
		this.was = null;
		this.hasty = false;

	}

	/** how high the ground lies, about */
	private groundAt( x: number, z: number ): number {

		const { heights, size } = this, side = Math.sqrt( heights.length ), at = [ x, z ].map( ( v ) => Math.min( Math.max( ( v / size + 0.5 ) * side - 0.5, 0 ), side - 1.001 ) ), [ i, j ] = at.map( Math.floor ), [ u, v ] = [ at[ 0 ] - i, at[ 1 ] - j ], k = j * side + i;
		return ( heights[ k ] * ( 1 - u ) + heights[ k + 1 ] * u ) * ( 1 - v ) + ( heights[ k + side ] * ( 1 - u ) + heights[ k + side + 1 ] * u ) * v;

	}

	/** How much of what is seen under a place is land, and not the sea, and how near that lies. */
	private landUnder( [ x, y, z ]: Vec, sea: number ): number {

		const over = Math.max( 1, y - Math.max( sea, this.groundAt( x, z ) ) ), near = Math.min( Math.max( ( HIGH_UP[ 1 ] - over ) / ( HIGH_UP[ 1 ] - HIGH_UP[ 0 ] ), 0 ), 1 );
		if ( near === 0 ) return 0;
		let land = 0;
		for ( let i = 0; i < UNDERS; i ++ ) {

			// ( evenly over all ways down, each as much as it sends to level ground )
			const a = i * 2.399963, u = ( i + 0.5 ) / UNDERS, off = over * Math.sqrt( u / ( 1 - u ) );
			if ( this.groundAt( x + off * Math.cos( a ), z + off * Math.sin( a ) ) > sea ) land ++;

		}
		return near * land / UNDERS;

	}

	/** What the ground is like at a place where it is dug up: its own colour, dry; and where plants hide it, that of the earth they stand in. */
	earthAt( x: number, z: number ): Vec {

		const { earth: { side, colours }, soil: { half } } = this, [ i, j ] = [ x, z ].map( ( v ) => Math.min( Math.max( Math.floor( ( v / half + 1 ) / 2 * side ), 0 ), side - 1 ) ), k = 4 * ( j * side + i ), of = [ 0, 1, 2 ].map( ( c ) => { const v = colours[ k + c ] / 255; return v < 0.04045 ? v / 12.92 : ( ( v + 0.055 ) / 1.055 ) ** 2.4; } ) as unknown as Vec;
		return of[ 0 ] > of[ 1 ] ? of : EARTHY;

	}

	/** Round which place on the ground it is worked out for an eye: a little before one that walks, where it looks for one high above. */
	middle( { eye, toward }: View ): Vec {

		const over = Math.max( 1, eye[ 1 ] - this.groundAt( eye[ 0 ], eye[ 2 ] ) ), off = Math.min( 10 + 2 * over, toward[ 1 ] < - 0.01 ? over / - toward[ 1 ] : Infinity, 300 );
		return middleOf( [ ...eye ], eye.map( ( e, k ) => e + toward[ k ] * off ) as unknown as Vec, ( x, z ) => this.groundAt( x, z ) );

	}

	/**
	 * What a material of a guest is called in a picture ( guests/guest.wgsl `what` ).
	 *
	 * @param kind what it is ( render/light/common.wgsl )
	 * @param glossy what part of it is glossy
	 * @param shine how strongly
	 */
	known( kind: number, glossy: number, shine: number ): number {

		const { of } = this, own = [ kind, glossy, shine ].map( Math.fround );
		let k = 0;
		while ( k < this.others && own.some( ( v, c ) => of[ ( 3 + MATERIALS + k ) * 4 + c ] !== v ) ) k ++;
		if ( k === OTHERS ) throw new Error( `The guests of the world have more than ${ OTHERS } materials.` );
		if ( k === this.others ) {

			this.others ++;
			of.set( own, ( 3 + MATERIALS + k ) * 4 );
			this.kit.device.queue.writeBuffer( this.whats, 0, of );

		}
		return 3 + MATERIALS + k;

	}

	/** The light itself, for the guests, once it is there. */
	get by(): Light | null { return this.comes > 0 ? this.light : null; }

	/** The picture that was shaded last, as the light sees it: with the depth of its solids, or with the water's before them. */
	pictured( before: 'solids' | 'water' ): SeenFrame {

		const { seen } = this;
		return before === 'solids' ? seen! : { ...seen!, depth: seen!.told.fronts as GpuTexture };

	}

	/** Adds what fires and lamps do on the water's face to a picture that is finished but for them, four numbers a pixel. */
	overWater( { width, height, depth, front, faces: skin }: Pick<Pictured, 'width' | 'height' | 'depth' | 'front' | 'faces'>, sum: GpuBuffer ): void {

		this.light.lampwise( 'lamps on water', fresnel + lampwater, 'main', { eye: this.eye, fronts: front, depths: depth, skin, sum }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) );

	}

	/** What the fires of this picture send toward the eye from the fog's near cells; null where that is nothing. */
	get glowing(): GpuTexture | null { return this.glow ? this.glows : null; }

	/** Whether it is all there and shown: until then a tool goes on. */
	get ready(): boolean { return this.comes === 1; }

	/** Goes on with the eye and the sky to the next picture, so many seconds later; `past`: what the air of the place makes of the light on its way down. Draws what maps are due and passes light on, before anything of the picture is drawn. The ground is taken as it is drawn now.
	 * `near`: how near anything is seen that it may light, metres. */
	go( view: View, sky: Sky, sea: number, seconds: number, past: Past, near: number ): void {

		const eye = [ ...view.eye ] as unknown as Vec, fast = this.was && seconds > 0 ? Math.hypot( ...eye.map( ( v, k ) => v - this.was![ k ] ) ) / seconds : 0;
		this.was = eye;
		this.hasty = fast > HASTY[ this.hasty ? 1 : 0 ];
		// ( what is seen near by loses it little by little: only then it may rest )
		this.shown = near > BEYOND && this.comes === 1 ? 0 : this.hasty ? Math.max( 0, this.shown - 1 / COMES ) : Math.min( this.comes, this.shown + 1 / COMES );
		const rests = this.comes === 1 && this.shown === 0;
		this.rested = rests ? this.rested + 1 : 0;
		if ( ! this.asking ) this.since -= seconds;
		if ( this.rested % IDLES ) return;
		const { kit, light, asked, veiling, veils, panorama } = this, middle = this.middle( view ), { way, half } = sky.lamp, toward = [ ...way ] as unknown as Vec;
		const u = unit( cross( [ 0, 1, 1e-6 ], toward ) ), v = cross( toward, u ), wide = ( a: Vec, by: number ): number[] => [ ...a.map( ( c ) => c * by ), 0 ];
		kit.device.queue.writeBuffer( asked, 0, Float32Array.of( ...middle, sea, ...wide( u, VEIL ), ...wide( v, VEIL ), ...past.lamp, 0, ...past.round, 0, ...past.astray, past.turned, ...past.glow, 0 ) );
		kit.device.queue.writeBuffer( veiling, 0, Float32Array.of( ...middle, 0, ...wide( u, 1 / VEIL ), ...wide( v, 1 / VEIL ) ) );
		// ( what a stroke of lightning adds comes at once from the sky itself: light.wgsl `flash` )
		const asks = ! this.asking && ! ( this.heard && sky.flashes ) && this.since <= 0;
		kit.computing( 'light, above', ( pass ) => {

			kit.compute( 'light, veil', [ ALOFT, above ], 'veiled_round', RIMS ).run( pass, { ...sky.lies, asked, veils_out: veils }, VEILS / 8, VEILS / 8 );
			if ( asks ) kit.compute( 'light, round', [ ALOFT, above ], 'sky_round', { ...RIMS, ROUND_WIDE: WIDE, ROUND_HIGH: HIGH } ).run( pass, { ...sky.lies, asked, panorama }, WIDE / 8, HIGH / 8 );

		} );
		if ( asks ) {

			const { leaps } = this;
			this.asking = true;
			this.since = EVERY;
			void kit.read( panorama ).then( ( bytes ) => {

				this.asking = false;
				if ( leaps !== this.leaps ) { this.since = 0; return; }
				const all = new Float32Array( bytes ), o = WIDE * HIGH * 4;
				this.heard = { sky: { width: WIDE, height: HIGH, data: all.subarray( 0, o ) }, lamp: [ all[ o ], all[ o + 1 ], all[ o + 2 ] ] };

			}, () => { this.asking = false; } );

		}
		if ( ! this.heard ) return;
		const { sky: panorama_, lamp } = this.heard;
		// ( what it finds there when it starts it keeps for as long as the eye is near: so it waits until all of that has come )
		if ( this.starts && ! ( this.things.whole && this.tiles.whole ) ) return;
		if ( this.left.length === 0 ) {

			light.shine( { sun: Math.max( ...lamp ) > 0 ? { toward, light: lamp.map( ( c ) => c / Math.PI ) as unknown as Vec, half } : null, sky: panorama_, lamps: this.lamps, mist: this.mist } );
			if ( this.starts ) {

				light.stand( middle );
				this.left = light.work( { bounces: 4, afresh: true } );
				this.starts = false;

			} else {

				light.follow( middle );
				for ( const piece of light.work( { afresh: false, seconds } ) ) piece.run();
				this.comes = Math.min( 1, this.comes + 1 / COMES );

			}

		}
		for ( const piece of this.left.splice( 0, PIECES ) ) piece.run();
		this.meet( eye, sea );

	}

	/** Asks what light there is round the eye; it is told a few pictures later. ( What it hears before all of the light is there counts for nothing, but then its shader is made while the world loads. ) */
	private meet( eye: Vec, sea: number ): void {

		if ( this.meeting ) return;
		const { kit, leaps, ready } = this;
		this.meeting = true;
		kit.device.queue.writeBuffer( this.meters, 0, Float32Array.of( ...eye, METERED ) );
		this.light.asking( 'light, metered', probes + GLARED + meter, 'main', { ...this.glare.lies, eye: this.meters, met: this.metered }, 1, 1 );
		void kit.read( this.metered ).then( ( bytes ) => {

			this.meeting = false;
			if ( ready && leaps === this.leaps ) this.measured = { met: new Float32Array( bytes ), land: this.landUnder( eye, sea ) };

		}, () => { this.meeting = false; } );

	}

	/** Lights what a picture shows near by, into its `near`. `mist`: how much the mist that lies low scatters, a metre; `wet`: it has rained there; `water`: how far off the nearest water in sight is, metres. Hands back how much of it is there yet: whoever needs it waits for that. Of the pixels' light so much is `shown`; the rest is as the far light has it. */
	shade( view: View, [ jx, jy ]: readonly [ number, number ], seen: Pictured, fineness: number, turn: number, mist: number, wet: boolean, water: number ): number {

		const { kit, light, eye, eyes, whats, comes } = this, { width, height, depth, front, colours, facing, moves, rests, sunken, bodies, hidden, near, watered, faces: skin, met } = seen;
		this.glow = this.beamed = false;
		if ( comes === 0 ) return 0;
		eyes.set( view.clip, 0 );
		eyes.set( [ ...view.eye, view.near, ...view.right.map( ( c ) => c * view.wide ), width, ...view.up.map( ( c ) => c * view.half ), height, ...view.toward, - 1e9, 2 * jx, 2 * jy, fineness, wet ? 1 : 0 ], 16 );
		kit.device.queue.writeBuffer( eye, 0, eyes );
		const asked = { eye, asks: this.asks, gives: this.gives };
		kit.device.queue.writeBuffer( this.asks, 0, Float32Array.of( turn, FOG_FINE, FOG_FAR, 0.05 ) );
		kit.device.queue.writeBuffer( this.gives, 0, Float32Array.of( ...GIVES, comes, this.heard ? this.heard.lamp.reduce( ( a, b ) => a + b ) / Math.PI : 0 ) );
		light.asking( 'beams in the air', beams, 'air', { ...asked, airs: this.airs }, FOG[ 0 ] / 4, Math.ceil( FOG[ 1 ] / 4 ), FOGS / 4 );
		if ( mist > SHOWS && this.lamps.length ) {

			this.glows ??= kit.texture( 'light, glows', 'rgba16float', [ ...FOG, FOGS ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
			this.glow = light.lampwise( 'lamps in the air', glows, 'main', { eye, asks: this.asks, glows: this.glows }, FOG[ 0 ] / 4, Math.ceil( FOG[ 1 ] / 4 ), FOGS / 4 );

		}
		this.beamed = water < GIVES[ 1 ];
		if ( this.beamed ) light.asking( 'beams on water', beams, 'face', { ...asked, fronts: front, depths: depth, faces_: watered }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) );
		kit.device.queue.writeBuffer( this.comes_, 0, Float32Array.of( comes, 0, 0, 0 ) );
		light.walking( 'mirrored by water', [ ...MIRRORS.before, past, ...MIRRORS.after ], 'main', { frame: this.uniform, fronts: front, depths: depth, skin, met, comes: this.comes_ }, Math.ceil( width / 16 ), Math.ceil( height / 16 ) );
		this.seen = { width, height, eye, depth, told: { moves, colours, facing, rests, whats, sunken, bodies, hidden, fronts: front, depths: depth }, reader: READER };
		// ( the haze before it is the world's own )
		if ( ! this.rested ) light.shade( this.seen, near, { first: true, turn, alone: true } );
		return comes;

	}

	/** What stands there of some kinds, for a few maps at once ( ByDetail.ts ). */
	standing( which: Which, maps: readonly FineMap[] ): Crowd {

		const { things, crowd, bounds: { lo, hi } } = this, least = Math.min( ...maps.map( ( m ) => m.flat ) ), span = [ Infinity, Infinity, - Infinity, - Infinity ];
		crowd.count = 0;
		// ( a map's column goes on toward the light: over which cells, as far up as anything stands )
		for ( const { planes: [ [ ...right ], left, [ ...upper ], lower ], toward, numbers } of maps ) {

			const range = 1 / Math.hypot( numbers[ 8 ], numbers[ 9 ], numbers[ 10 ] ), far = ( numbers[ 11 ] - 1 ) * range, rise = Math.max( toward[ 1 ], 0.01 );
			for ( const a of [ - right[ 3 ], left[ 3 ] ] ) for ( const b of [ - upper[ 3 ], lower[ 3 ] ] ) {

				const [ x, y, z ] = [ 0, 1, 2 ].map( ( k ) => right[ k ] * a + upper[ k ] * b ), first = Math.max( far, ( lo[ 1 ] - y ) / rise );
				for ( const t of [ first, Math.max( first, ( hi[ 1 ] - y ) / rise ) ] ) {

					const px = x + toward[ 0 ] * t, pz = z + toward[ 2 ] * t;
					span[ 0 ] = Math.min( span[ 0 ], px );
					span[ 1 ] = Math.min( span[ 1 ], pz );
					span[ 2 ] = Math.max( span[ 2 ], px );
					span[ 3 ] = Math.max( span[ 3 ], pz );

				}

			}

		}
		const planes = maps.map( ( m ) => m.planes.flat() );
		for ( const { lot, x, z } of things.lots( span[ 0 ] - TALL, span[ 1 ] - TALL, span[ 2 ] + TALL, span[ 3 ] + TALL ) ) {

			const w = lot.widest;
			if ( w < least ) continue;
			const inside = planes.filter( ( p ) => shows( p, x - w, lot.low - w, z - w, x + CELL + w, lot.high + w, z + CELL + w ) );
			if ( inside.length === 0 ) continue;
			for ( let k = 0; k < lot.count; k ++ ) {

				if ( lot.wides[ k ] < least || ! which.includes( this.which[ lot.which[ k ] ] ) ) continue;
				const o = k * PLACE, r = lot.wides[ k ], { places } = lot, a = places[ o + 3 ], b = places[ o + 7 ], c = places[ o + 11 ];
				if ( inside.some( ( p ) => shows( p, a - r, b - r, c - r, a + r, b + r, c + r ) ) ) this.put( lot.places, lot.words, o );

			}

		}
		return crowd;

	}

	private put( places: Float32Array, words: Uint32Array, from: number ): void {

		const { crowd } = this, o = crowd.count * PLACE;
		if ( o + PLACE > crowd.places.length ) {

			const more = new Float32Array( 2 * crowd.places.length );
			more.set( crowd.places );
			crowd.places = more;
			this.words = new Uint32Array( more.buffer );

		}
		for ( let k = 0; k < PLACE; k ++ ) crowd.places[ o + k ] = places[ from + k ];
		this.words[ o + ROWS ] = words[ from + ROWS ];
		this.words[ o + 15 ] = crowd.count ++;

	}

	/** The ground, into one map. */
	beside( pass: RenderPass, { planes }: FineMap, which: Which, bindings: Bindings ): void {

		if ( ! which.includes( 'ground' ) ) return;
		const { kit, tiles, uniform } = this, { vertices, slots } = tiles;
		kit.render( 'ground, light', [ common, frame, corner, landmap ], { fragment: null, primitive: { cullMode: 'none' }, depth: { format: 'depth16unorm', depthWriteEnabled: true, depthCompare: 'less' } } ).set( pass, { frame: uniform, vertices, slots, ...bindings } );
		tiles.draw( pass, Float32Array.from( planes.flat() ) );

	}

	/** What stands on some sides of a lamp. */
	aside( sides: readonly LampSide[] ): Crowd {

		const { things, crowd } = this, [ { at: [ x0, y0, z0 ] } ] = sides, planes = sides.map( ( s ) => s.planes.flat() );
		crowd.count = 0;
		for ( const { lot, x, z } of things.lots( x0 - TALL, z0 - TALL, x0 + TALL, z0 + TALL ) ) {

			const w = lot.widest;
			if ( ! planes.some( ( p ) => shows( p, x - w, lot.low - w, z - w, x + CELL + w, lot.high + w, z + CELL + w ) ) ) continue;
			for ( let k = 0; k < lot.count; k ++ ) {

				const o = k * PLACE, r = lot.wides[ k ], { places } = lot, a = places[ o + 3 ], b = places[ o + 7 ], c = places[ o + 11 ];
				// ( so small and so far off its shade is not seen )
				if ( r < 0.004 * Math.hypot( a - x0, b - y0, c - z0 ) ) continue;
				if ( planes.some( ( p ) => shows( p, a - r, b - r, c - r, a + r, b + r, c + r ) ) ) this.put( lot.places, lot.words, o );

			}

		}
		return crowd;

	}

	/** The ground, on one of them. */
	besideLamp( pass: RenderPass, { planes }: LampSide, bindings: Bindings ): void {

		const { kit, tiles, uniform } = this, { vertices, slots } = tiles;
		kit.render( 'ground, lamp', [ common, frame, corner, landlamp ], { fragment: null, primitive: { cullMode: 'none' }, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } ).set( pass, { frame: uniform, vertices, slots, ...bindings } );
		tiles.draw( pass, Float32Array.from( planes.flat() ) );

	}

	/** ( for maps nothing is left that the detail system does not draw ) */
	list(): { instances: GpuBuffer } { return { instances: this.rows }; }

	/** The points on what stands in a box ( Volume.ts ). */
	strewn( planes: readonly Plane[], least: number ): { instances: GpuBuffer; strewn: Strewn[] } {

		const { here, sets, things } = this, from = [ 0, 1, 2 ].map( ( a ) => - planes[ 2 * a ][ 3 ] ), to = [ 0, 1, 2 ].map( ( a ) => planes[ 2 * a + 1 ][ 3 ] );
		const apart = ( v: number, a: number ): number => Math.max( from[ a ] - v, 0, v - to[ a ] );
		for ( const of of here ) of.length = 0;
		for ( const { lot, x, z } of things.lots( from[ 0 ] - TALL, from[ 2 ] - TALL, to[ 0 ] + TALL, to[ 2 ] + TALL ) ) {

			const w = lot.widest;
			if ( w < least || x - w > to[ 0 ] || x + CELL + w < from[ 0 ] || z - w > to[ 2 ] || z + CELL + w < from[ 2 ] || lot.low - w > to[ 1 ] || lot.high + w < from[ 1 ] ) continue;
			for ( let k = 0; k < lot.count; k ++ ) {

				const o = k * PLACE, { places } = lot, r = lot.wides[ k ];
				if ( r < least || Math.hypot( apart( places[ o + 3 ], 0 ), apart( places[ o + 7 ], 1 ), apart( places[ o + 11 ], 2 ) ) > r ) continue;
				here[ lot.which[ k ] ].push( { places, at: o, size: Math.hypot( places[ o ], places[ o + 4 ], places[ o + 8 ] ) } );

			}

		}
		const strewn: Strewn[] = [];
		let row = 0;
		here.forEach( ( those, thing ) => {

			if ( those.length === 0 ) return;
			for ( const { material, firstPoint, points, finest, ball: [ bx, by, bz, br ] } of sets[ thing ] ) {

				const firstRow = row;
				for ( const { places: p, at, size } of those ) {

					const mid = ( r: number ): number => p[ at + r * 4 ] * bx + p[ at + r * 4 + 1 ] * by + p[ at + r * 4 + 2 ] * bz + p[ at + r * 4 + 3 ];
					if ( Math.hypot( apart( mid( 0 ), 0 ), apart( mid( 1 ), 1 ), apart( mid( 2 ), 2 ) ) > br * size ) continue;
					if ( ( row + 1 ) * ROWS > this.numbers.length ) { const more = new Float32Array( 2 * this.numbers.length ); more.set( this.numbers ); this.numbers = more; }
					for ( let k = 0; k < ROWS; k ++ ) this.numbers[ row * ROWS + k ] = p[ at + k ];
					row ++;

				}
				if ( row > firstRow ) strewn.push( { firstPoint, points, firstRow, rows: row - firstRow, material, finest } );

			}

		} );
		if ( this.rows.size < this.numbers.byteLength ) {

			this.rows.destroy();
			this.rows = this.kit.buffer( 'light, rows', this.numbers.byteLength );

		}
		if ( row > 0 ) this.kit.device.queue.writeBuffer( this.rows, 0, this.numbers, 0, row * ROWS );
		return { instances: this.rows, strewn };

	}

	draw(): void {}

}
