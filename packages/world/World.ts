// A cooked world on the graphics card, and one picture of it after another.
//
// `draw` takes where the eye is, the hour and the picture's size, and does everything in the order it is needed:
// chooses the ground, draws it as the sun sees it and as the eye does, puts the light together, and develops it.
import { BUFFER, TEXTURE, WGSL, type ComputePass, type GpuBuffer, type GpuSampler, type GpuTexture, type GpuView, type Kit, type RenderPass } from '../render/detail/index.ts';
import { Air } from './air/Air.ts';
import airy from './air/air.wgsl?raw';
import { Clouds } from './air/Clouds.ts';
import overcast from './air/overcast.wgsl?raw';
import skies from './air/sky.wgsl?raw';
import fog from './air/fog.wgsl?raw';
import corner from './land/corner.wgsl?raw';
import ground from './land/ground.wgsl?raw';
import land from './land/land.wgsl?raw';
import shadow from './land/shadow.wgsl?raw';
import shares from './land/shares.wgsl?raw';
import { Lawn } from './lawn/Lawn.ts';
import { type Cooked, MAP, type Tile } from './land/format.ts';
import type { Surfaces } from './land/Surfaces.ts';
import { type Read, Tiles } from './land/Tiles.ts';
import hollow from './light/hollow.wgsl?raw';
import light from './light/light.wgsl?raw';
import shadows from './light/shadows.wgsl?raw';
import { halton, type Matrix, planesOf, unit, type Vec, viewFrom } from './maths.ts';
import develop from './picture/develop.wgsl?raw';
import frame from './picture/frame.wgsl?raw';
import glare from './picture/glare.wgsl?raw';
import meter from './picture/meter.wgsl?raw';
import steady from './picture/steady.wgsl?raw';
import { Far, STILL } from './things/Far.ts';
import { SQUARES, Squares } from './light/Squares.ts';
import { SUNS, type Things } from './things/Things.ts';
import { Sizes } from './Sizes.ts';
import { Told } from './Told.ts';
import seas from './water/sea.wgsl?raw';
import { type Tides, Water } from './water/Water.ts';
import wet from './water/water.wgsl?raw';

/** the first of the sun's squares that also has the trees that are drawn from their pictures, and the first that has all trees so and nothing whole */
const PICTURES = 1, FAR = 3;
/** how far what is drawn may lie from the finest, pixels */
export const LIMIT = 1;
/** the side of the square of lots that the ground wanders by ( shares.wgsl ) */
const LOTS = 256;
/** how many pictures without any water it takes until its waves stand still */
const DRY = 30;
/** half the sun's width, as a slope */
const SUN_WIDE = 0.00465;

/** Where the eye is and what it sees by. Angles in radians, `angle` in degrees; `hour` is the sun's, 0 to 24. */
export interface Sight { eye: Vec; turn: number; lift: number; angle: number; hour: number; time: number; haze: number; mist: number; /** how much of the sky is cloud, 0 to 1 */ cloud: number; exposure: number }

/** The world seen from above, MAP by MAP places: how high each lies, and how open, wooded, wet and level it is. */
export interface FromAbove { height: Float32Array; above: Uint8Array; /** how the swell reaches the coast ( tools/world/tides.mjs ); null where there is no sea */ tides: Tides | null; rivers: Float32Array }

/** What one picture is drawn into, as large as it is drawn; and what is gathered from many, as large as it is shown. */
interface Drawn { width: number; height: number; colours: GpuTexture; facing: GpuTexture; moves: GpuTexture; depth: GpuTexture; front: GpuTexture; faces: GpuTexture; lit: GpuTexture; wetted: GpuTexture; hollows: GpuTexture[] }
interface Whole { width: number; height: number; steady: GpuTexture[]; shown: GpuTexture; glares: GpuTexture[]; less: GpuTexture[] }

const free = ( of: object ): void => { for ( const t of Object.values( of ).flat() ) if ( typeof t === 'object' && t ) ( t as GpuTexture ).destroy(); };

/** Where the sun stands at an hour: it rises in the east, x, passes the south, z, and goes far down at night. */
export function sunAt( hour: number ): Vec {

	const a = ( hour - 12 ) / 12 * Math.PI, high = 62 * Math.PI / 180;
	return unit( [ - Math.sin( a ), Math.cos( a ) * Math.sin( high ), Math.cos( a ) * Math.cos( high ) ] );

}

export class OpenWorld {

	/** how far what is drawn may lie from the finest, pixels */
	fine = LIMIT;
	readonly tiles: Tiles;
	readonly cooked: Cooked;
	private readonly kit: Kit;
	private readonly air: Air;
	private readonly clouds: Clouds;
	private readonly frame: GpuBuffer;
	private readonly meter: GpuBuffer;
	private readonly smoothly: GpuSampler;
	private readonly repeating: GpuSampler;
	/** what sharesAt reads ( shares.wgsl ) */
	private readonly bare: { maps: GpuTexture; smoothly: GpuSampler; lottery: GpuTexture; rolling: GpuSampler };
	private readonly against: GpuSampler;
	private readonly sunMaps: GpuTexture;
	private readonly sunViews: GpuView[];
	private readonly fog: GpuTexture[];
	private readonly maps: GpuTexture;
	private readonly heights: GpuTexture;
	readonly things: Things;
	private readonly far: Far;
	readonly lawn: Lawn;
	private readonly water: Water;
	readonly told: Told;
	private readonly surfaces: Surfaces;
	private readonly squares = new Squares( SUNS );
	private whole: Whole | null = null;
	private readonly drawns = new Sizes<Drawn>( free );
	/** the last picture's hollows, in whatever size that was */
	private hollowed: GpuTexture | null = null;
	private count = 0;
	private last: { still: Matrix; shift: [ number, number ]; time: number } | null = null;

	constructor( kit: Kit, cooked: Cooked, list: readonly Tile[], read: Read, from: FromAbove, surfaces: Surfaces, things: Things, green: readonly number[] ) {

		this.kit = kit;
		this.surfaces = surfaces;
		this.cooked = cooked;
		this.tiles = new Tiles( kit, list, cooked.size, read );
		this.air = new Air( kit );
		this.clouds = new Clouds( kit );
		this.frame = kit.buffer( 'frame', 4 * ( 16 * 4 + 4 * 8 + 20 * ( SQUARES.length + 1 ) + 8 ), BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.meter = kit.buffer( 'meter', 16 );
		this.smoothly = kit.sampler( 'smoothly', true );
		this.repeating = kit.sampler( 'repeating', true, 'repeat', 'repeat', 8 );
		this.against = kit.device.createSampler( { label: 'against', compare: 'greater', magFilter: 'linear', minFilter: 'linear' } );
		this.sunMaps = kit.texture( 'sun maps', 'depth32float', [ SUNS, SUNS, SQUARES.length + 1 ], TEXTURE.SAMPLED | TEXTURE.TARGET );
		this.sunViews = Array.from( { length: SQUARES.length + 1 }, ( _, k ) => this.sunMaps.createView( { dimension: '2d', baseArrayLayer: k, arrayLayerCount: 1 } ) );
		this.fog = [ 0, 1, 2 ].map( ( k ) => kit.texture( `fog ${ k }`, 'rgba16float', [ 160, 90, 96 ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' ) );
		( { maps: this.maps, heights: this.heights } = this.fromAbove( from ) );
		this.things = things;
		this.far = new Far( kit, things );
		const lottery = kit.texture( 'lottery', 'r8unorm', [ LOTS, LOTS ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		kit.device.queue.writeTexture( { texture: lottery }, Uint8Array.from( { length: LOTS * LOTS }, ( _, k ) => { let h = Math.imul( k + 1, 0x9e3779b1 ); h = Math.imul( h ^ h >>> 15, 0x85ebca77 ); h = Math.imul( h ^ h >>> 13, 0xc2b2ae3d ); return ( h ^ h >>> 16 ) & 255; } ), { bytesPerRow: LOTS }, [ LOTS, LOTS, 1 ] );
		this.bare = { maps: this.maps, smoothly: this.smoothly, lottery, rolling: kit.sampler( 'rolling', true, 'repeat', 'repeat' ) };
		this.lawn = new Lawn( kit, green, this.bare );
		this.water = new Water( kit, from.tides, this.heights, this.lawn.highs, from.rivers, cooked.sea ?? - 1e4 );
		this.told = new Told( kit, things.lists );

	}

	/** What is told of the world from above ( tools/world/plant.mjs ), and how high it lies. */
	private fromAbove( { height, above }: FromAbove ): { maps: GpuTexture; heights: GpuTexture } {

		const { kit } = this, usage = TEXTURE.SAMPLED | TEXTURE.COPY_DST, heights = kit.texture( 'heights', 'r32float', [ MAP, MAP ], usage ), maps = kit.texture( 'above', 'rgba8unorm', [ MAP, MAP ], usage );
		kit.device.queue.writeTexture( { texture: heights }, height, { bytesPerRow: MAP * 4 }, [ MAP, MAP, 1 ] );
		kit.device.queue.writeTexture( { texture: maps }, above, { bytesPerRow: MAP * 4 }, [ MAP, MAP, 1 ] );
		return { maps, heights };

	}

	/** `width`, `height`: what is drawn; `wide`, `high`: the finished picture. The size that is drawn may be another in each picture: what is gathered stays. */
	private sized( width: number, height: number, wide: number, high: number ): Drawn & Whole {

		const { kit } = this, own = TEXTURE.SAMPLED | TEXTURE.STORAGE, texture = ( name: string, format: string, k = 1, usage: number = own, w = width, h = height ): GpuTexture => kit.texture( name, format, [ Math.max( 1, Math.ceil( w / k ) ), Math.max( 1, Math.ceil( h / k ) ) ], usage );
		if ( this.whole?.width !== wide || this.whole.height !== high ) {

			this.drawns.clear();
			if ( this.whole ) free( this.whole );
			this.hollowed = null;
			const steps = [ 2, 4, 8, 16, 32, 64, 128 ], large = ( name: string, format: string, k = 1, usage = own ): GpuTexture => texture( name, format, k, usage, wide, high );
			this.last = null;
			this.whole = {
				width: wide, height: high, steady: [ 0, 1 ].map( ( k ) => large( `steady ${ k }`, 'rgba16float' ) ), shown: large( 'shown', 'rgba8unorm', 1, own | TEXTURE.COPY_SRC ),
				less: steps.map( ( k ) => large( `less ${ k }`, 'rgba16float', k ) ), glares: steps.slice( 0, - 1 ).map( ( k ) => large( `glare ${ k }`, 'rgba16float', k ) ),
			};

		}
		const target = own | TEXTURE.TARGET, drawn = this.drawns.take( width, height, () => ( {
			width, height, colours: texture( 'colours', 'rgba8unorm', 1, target ), facing: texture( 'facing', 'rgba16float', 1, target ), moves: texture( 'moves', 'rgba16float', 1, target ), depth: texture( 'depth', 'depth32float', 1, TEXTURE.SAMPLED | TEXTURE.TARGET | TEXTURE.COPY_SRC ),
			front: texture( 'front', 'depth32float', 1, TEXTURE.SAMPLED | TEXTURE.TARGET | TEXTURE.COPY_DST ), faces: texture( 'faces', 'rgba16float', 1, target ), wetted: texture( 'wetted', 'rgba16float' ), lit: texture( 'lit', 'rgba16float', 1, target ), hollows: [ 0, 1 ].map( ( k ) => texture( `hollows ${ k }`, 'rgba16float', 2 ) ),
		} ) );
		return { ...this.whole, ...drawn };

	}

	/** How bright the last picture was as a whole is forgotten, and all that was gathered. */
	jump(): void {

		this.last = null;
		this.things.jump();
		this.clouds.jump();

	}

	/** One picture of this size, drawn at `scale` of it and gathered to the whole from one to the next. It is left in what `shown` gives. */
	draw( look: Sight, wide: number, high: number, scale = 1 ): { quads: number } {

		const { kit, air, clouds, frame: uniform, smoothly } = this, width = Math.round( wide * scale ), height = Math.round( high * scale ), t = this.sized( width, height, wide, high ), n = this.count ++, sun = sunAt( look.hour ), turns = Math.max( 16, Math.ceil( 12 / scale ** 2 ) ), shift: [ number, number ] = [ halton( n % turns + 1, 2 ) - 0.5, halton( n % turns + 1, 3 ) - 0.5 ].map( ( v, i ) => v / [ width, height ][ i ] ) as [ number, number ];
		const view = viewFrom( look.eye, look.turn, look.lift, look.angle, width, height, shift ), still = viewFrom( look.eye, look.turn, look.lift, look.angle, width, height ), last = this.last;
		this.tiles.choose( look.eye, view.focal, 1.1, planesOf( still.clip ) );
		this.things.gather( look.eye, view.focal );
		this.things.blow( [ 0.86, 0.51 ], 1, look.time, look.eye, view.focal );
		const pieces = this.squares.turn( still, sun, n, ! last ), sunlit = [ ...this.squares.shown.map( ( square, k ) => ( { half: SQUARES[ k ].half, square } ) ), { half: SQUARES[ pieces[ 0 ].k ].half, square: pieces[ 0 ].square } ];
		const numbers = [
			...view.clip, ...view.back, ...still.clip, ...( last?.still ?? still.clip ), ...look.eye, look.time, ...sun, SUN_WIDE, 20, 19.4, 18.4, look.exposure, width, height, 1 / width, 1 / height, ...shift, ...( last?.shift ?? shift ),
			view.near, view.focal, n, this.cooked.sea ?? - 1e4, this.cooked.size / 2, look.haze, look.cloud, last ? 1 : 0, 0.86, 0.51, 1, look.mist, ...sunlit.flatMap( ( s ) => [ ...s.square.matrix ] ), ...sunlit.flatMap( ( s ) => [ 2 * s.half, s.square.deep, 1 / SUNS, s.square.layer ] ), last?.time ?? look.time, 0, 0, 0, wide, high, 1 / wide, 1 / high,
		];
		kit.device.queue.writeBuffer( uniform, 0, Float32Array.from( numbers ) );
		kit.device.queue.writeBuffer( this.meter, 4, Float32Array.of( last ? Math.min( 0.1, Math.max( 0, look.time - last.time ) ) : 1 ) );
		this.last = { still: still.clip, shift, time: look.time };
		const { vertices, slots } = this.tiles, lies = { frame: uniform, vertices, slots, ...this.surfaces, ...this.bare, repeating: this.repeating };
		let quads = 0;

		const { things, far, lawn, water } = this, name = ( k: number ): string => `sun ${ k }`;
		kit.submit( 'sun', ( encoder ) => {

			air.take( encoder, uniform, smoothly, look.haze, this.told.first );
			for ( const { k, slot, square, first } of pieces ) {

				if ( ! first ) continue;
				if ( k >= PICTURES ) far.find( encoder, name( slot ), square.matrix, still, k >= FAR );
				const pass = encoder.beginRenderPass( { label: 'ground', colorAttachments: [], depthStencilAttachment: { view: this.sunViews[ square.layer ], depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } } );
				kit.render( 'ground, sun', frame + corner + shadow, { fragment: null, constants: { SQUARE: slot }, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater', depthBias: - 1, depthBiasSlopeScale: - 1.5 } } ).set( pass, lies );
				this.tiles.draw( pass, planesOf( square.matrix ) );
				if ( k >= PICTURES ) far.draw( pass, name( slot ), uniform, smoothly, slot, k >= FAR );
				pass.end();

			}
			things.shade( encoder, pieces.filter( ( { k } ) => k < FAR ).map( ( { k, square, planes } ) => ( { matrix: square.matrix, planes, texel: 2 * SQUARES[ k ].half / SUNS, view: this.sunViews[ square.layer ] } ) ), sun, still, this.fine );

		} );
		kit.submit( 'eye', ( encoder ) => {

			far.find( encoder, 'eye', still.clip, still, false, last && things.hiding );
			lawn.lay( encoder, look.eye, this.tiles, { frame: uniform, vertices, slots } );
			lawn.sow( encoder, uniform, still );
			const into = ( label: string, colour: 'none' | 'clear' | 'load' ): RenderPass => encoder.beginRenderPass( {
				label, colorAttachments: colour === 'none' ? [] : [ t.colours, t.facing, t.moves ].map( ( c ) => ( { view: c.createView(), clearValue: [ 0, 0, 0, 0 ], loadOp: colour, storeOp: 'store' } ) ),
				depthStencilAttachment: { view: t.depth.createView(), depthClearValue: 0, depthLoadOp: colour === 'none' ? 'clear' : 'load', depthStoreOp: 'store' },
			} );
			// ( the ground first shows only how deep it lies: what it is like is asked last, where nothing stands before it )
			const under = into( 'ground depth', 'none' ), code = frame + corner + shares + ground + land, inside = planesOf( still.clip ), facing = { cullMode: 'back', frontFace: 'ccw' };
			kit.render( 'ground depth', code, { fragment: null, primitive: facing, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } } ).set( under, lies );
			quads = this.tiles.draw( under, inside, look.eye );
			under.end();
			const green = into( 'grass and far trees', 'clear' );
			far.draw( green, 'eye', uniform, smoothly );
			lawn.draw( green, uniform );
			green.end();
			things.draw( encoder, view, t.depth, this.fine );
			const over = into( 'ground', 'load' );
			kit.render( 'ground', code, { targets: [ { format: 'rgba8unorm' }, { format: 'rgba16float' }, STILL ], primitive: facing, depth: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'equal' } } ).set( over, lies );
			this.tiles.draw( over, inside, look.eye );
			over.end();
			things.settle( encoder, uniform, t.colours, t.facing, t.moves );
			// eslint-disable-next-line ponlai/history-on-graph -- this frame has no graph: its passes stand here in their order
			encoder.copyTextureToTexture( { texture: t.depth }, { texture: t.front }, [ width, height, 1 ] );
			// ( where none has been seen for a while its waves need not move; that they do again comes a few pictures late )
			if ( ! last || this.told.dry < DRY ) {

				const waves = encoder.beginComputePass( { label: 'waves' } );
				water.move( waves, look.time, last ? Math.max( 0, look.time - last.time ) : 0, lawn.nears );
				waves.end();

			}
			water.draw( encoder, uniform, t.faces, t.front, this.told.water, this.told.dry >= DRY );

		} );
		kit.submit( 'light', ( encoder ) => {

			// ( one pass for all; where they are timed, one for each )
			const all = kit.watch ? null : encoder.beginComputePass( { label: 'light', ...this.told.last } ), within = <T>( label: string, go: ( pass: ComputePass ) => T ): T => {

				if ( all ) return go( all );
				const pass = encoder.beginComputePass( { label } ), got = go( pass );
				pass.end();
				return got;

			}, run = ( name: string, code: string, bindings: Parameters<ReturnType<Kit[ 'compute' ]>[ 'run' ]>[ 1 ], x: number, y: number, z = 1, entry = 'main' ): void => within( name, ( pass ) => kit.compute( name, code, entry ).run( pass, { frame: uniform, smoothly, sunMaps: this.sunMaps, against: this.against, overcast: clouds.shade, dome: clouds.dome, ...bindings }, x, y, z ) );
			const [ was, now ] = n % 2 ? [ 1, 0 ] : [ 0, 1 ], whole = [ Math.ceil( width / 8 ), Math.ceil( height / 8 ) ] as const, half = [ Math.ceil( t.hollows[ 0 ].width / 8 ), Math.ceil( t.hollows[ 0 ].height / 8 ) ] as const, hollows = t.hollows[ now ] === this.hollowed ? t.hollows[ was ] : t.hollows[ now ];
			const heavens = { frame: uniform, smoothly, around: air.around, through: air.through, sky: air.sky, depths: t.front };
			within( 'clouds cover', ( pass ) => clouds.cover( pass, heavens, look.eye ) );
			run( 'fog fill', frame + airy + overcast + shadows + fog, { through: air.through, last: this.fog[ was ], around: clouds.around, cells: this.fog[ now ], many: air.through, maps: this.maps, grounds: water.lies.grounds }, 40, 23, 24, 'fill' );
			run( 'fog gather', frame + airy + overcast + shadows + fog, { through: air.through, last: this.fog[ now ], around: clouds.around, cells: this.fog[ 2 ], many: air.through }, 20, 12, 1, 'gather' );
			run( 'hollow', frame + hollow, { depths: t.depth, facing: t.facing, last: this.hollowed ?? t.hollows[ hollows === t.hollows[ 0 ] ? 1 : 0 ], hollows }, ...half );
			this.hollowed = hollows;
			const seen = within( 'clouds', ( pass ) => clouds.view( pass, heavens ) );
			run( 'light', frame + airy + overcast + skies + shadows + seas + WGSL.spread + light, { ...water.lies, clouds: seen, fronts: t.front, colours: t.colours, facing: t.facing, depths: t.depth, through: air.through, sky: air.sky, around: clouds.around, lit: t.lit, hollows, fog: this.fog[ 2 ], maps: this.maps }, ...whole );
			run( 'water', frame + airy + overcast + skies + shadows + wet, { lit: t.lit, depths: t.depth, fronts: t.front, faces: t.faces, sky: air.sky, around: clouds.around, wetted: t.wetted, fog: this.fog[ 2 ] }, ...whole );
			run( 'steady', frame + steady, { lit: t.wetted, depths: t.front, moves: t.moves, last: t.steady[ was ], steady: t.steady[ now ] }, Math.ceil( wide / 8 ), Math.ceil( high / 8 ) );
			// ( only the way up adds two pictures: the way down is given one it does not read )
			t.less.forEach( ( to, k ) => run( 'smaller', glare, { source: k ? t.less[ k - 1 ] : t.steady[ now ], more: t.colours, to }, Math.ceil( to.width / 8 ), Math.ceil( to.height / 8 ), 1, 'smaller' ) );
			for ( let k = t.glares.length - 1; k >= 0; k -- ) run( 'larger', glare, { source: k === t.glares.length - 1 ? t.less[ k + 1 ] : t.glares[ k + 1 ], more: t.less[ k ], to: t.glares[ k ] }, Math.ceil( t.glares[ k ].width / 8 ), Math.ceil( t.glares[ k ].height / 8 ), 1, 'larger' );
			run( 'meter', frame + meter, { small: t.less[ t.less.length - 1 ], meter: this.meter, around: clouds.around, maps: this.maps, grounds: water.lies.grounds }, 1, 1 );
			run( 'develop', frame + develop, { steady: t.steady[ now ], glare: t.glares[ 0 ], meter: this.meter, shown: t.shown }, Math.ceil( wide / 8 ), Math.ceil( high / 8 ) );
			all?.end();
			this.told.take( encoder );

		} );
		this.told.ask();
		return { quads };

	}

	/** What the last picture was multiplied by, and what it would have been by the light alone and by the picture alone. */
	async exposed(): Promise<number[]> {

		const [ by, , light, picture ] = new Float32Array( await this.kit.read( this.meter ) );
		return [ by, light, picture ].map( ( v ) => + v.toFixed( 3 ) );

	}

	/** Which of the two gathered pictures is the last one. */
	get shownIn(): number {

		return ( this.count - 1 ) % 2 ? 0 : 1;

	}

	/** The finished picture. */
	get shown(): GpuTexture {

		if ( ! this.whole ) throw new Error( 'world: nothing has been drawn' );
		return this.whole.shown;

	}

}
