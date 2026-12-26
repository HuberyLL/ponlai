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
import { add, cross, dot, fromRows, halton, type Matrix, planesOf, unit, type Vec, type View, viewFrom } from './maths.ts';
import develop from './picture/develop.wgsl?raw';
import frame from './picture/frame.wgsl?raw';
import glare from './picture/glare.wgsl?raw';
import meter from './picture/meter.wgsl?raw';
import steady from './picture/steady.wgsl?raw';
import { Far, STILL } from './things/Far.ts';
import { SUNS, type Things } from './things/Things.ts';
import seas from './water/sea.wgsl?raw';
import { type Tides, Water } from './water/Water.ts';
import wet from './water/water.wgsl?raw';

/** Half the width of each of the sun's squares, metres, and when it is drawn anew: in one picture of so many, the so-manieth.
 * One of them and no more in any picture, so that none takes longer than the others. In what passes between two of its
 * turns the wind moves nothing by as much as one of its texels, and the eye goes over a small part of it. */
const SQUARES = [ { half: 11, every: 2, turn: 0 }, { half: 44, every: 4, turn: 1 }, { half: 180, every: 8, turn: 3 }, { half: 760, every: 16, turn: 7 }, { half: 4600, every: 16, turn: 15 } ], TEXELS = SUNS;
/** how far over and under what a square shows something may stand that shades it, metres */
const OVER = 2600;
/** the first of them that also has the trees that are drawn from their pictures, and the first that has all trees so and nothing whole */
const PICTURES = 1, FAR = 3;
/** how far what is drawn may lie from the finest, pixels */
const LIMIT = 1;
/** the side of the square of lots that the ground wanders by ( shares.wgsl ) */
const LOTS = 256;
/** half the sun's width, as a slope */
const SUN_WIDE = 0.00465;

/** Where the eye is and what it sees by. Angles in radians, `angle` in degrees; `hour` is the sun's, 0 to 24. */
export interface Sight { eye: Vec; turn: number; lift: number; angle: number; hour: number; time: number; haze: number; mist: number; /** how much of the sky is cloud, 0 to 1 */ cloud: number; exposure: number }

/** The world seen from above, MAP by MAP places: how high each lies, and how open, wooded, wet and level it is. */
export interface FromAbove { height: Float32Array; above: Uint8Array; /** how the swell reaches the coast ( tools/world/tides.mjs ); null where there is no sea */ tides: Tides | null; rivers: Float32Array }

interface Targets { width: number; height: number; colours: GpuTexture; facing: GpuTexture; moves: GpuTexture; depth: GpuTexture; front: GpuTexture; faces: GpuTexture; lit: GpuTexture; wetted: GpuTexture; steady: GpuTexture[]; hollows: GpuTexture[]; shown: GpuTexture; glares: GpuTexture[]; less: GpuTexture[] }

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
	private readonly surfaces: Surfaces;
	private readonly squares: { matrix: Matrix; deep: number; sun: Vec }[] = [];
	private targets: Targets | null = null;
	private count = 0;
	private last: { still: Matrix; shift: [ number, number ]; time: number } | null = null;

	constructor( kit: Kit, cooked: Cooked, list: readonly Tile[], read: Read, from: FromAbove, surfaces: Surfaces, things: Things, green: readonly number[] ) {

		this.kit = kit;
		this.surfaces = surfaces;
		this.cooked = cooked;
		this.tiles = new Tiles( kit, list, cooked.size, read );
		this.air = new Air( kit );
		this.clouds = new Clouds( kit );
		this.frame = kit.buffer( 'frame', 4 * ( 16 * 4 + 4 * 8 + 16 * SQUARES.length + 4 * SQUARES.length + 4 ), BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.meter = kit.buffer( 'meter', 16 );
		this.smoothly = kit.sampler( 'smoothly', true );
		this.repeating = kit.sampler( 'repeating', true, 'repeat', 'repeat', 8 );
		this.against = kit.device.createSampler( { label: 'against', compare: 'greater', magFilter: 'linear', minFilter: 'linear' } );
		this.sunMaps = kit.texture( 'sun maps', 'depth32float', [ TEXELS, TEXELS, SQUARES.length ], TEXTURE.SAMPLED | TEXTURE.TARGET );
		this.sunViews = SQUARES.map( ( _, k ) => this.sunMaps.createView( { dimension: '2d', baseArrayLayer: k, arrayLayerCount: 1 } ) );
		this.fog = [ 0, 1, 2 ].map( ( k ) => kit.texture( `fog ${ k }`, 'rgba16float', [ 160, 90, 96 ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' ) );
		( { maps: this.maps, heights: this.heights } = this.fromAbove( from ) );
		this.things = things;
		this.far = new Far( kit, things );
		const lottery = kit.texture( 'lottery', 'r8unorm', [ LOTS, LOTS ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		kit.device.queue.writeTexture( { texture: lottery }, Uint8Array.from( { length: LOTS * LOTS }, ( _, k ) => { let h = Math.imul( k + 1, 0x9e3779b1 ); h = Math.imul( h ^ h >>> 15, 0x85ebca77 ); h = Math.imul( h ^ h >>> 13, 0xc2b2ae3d ); return ( h ^ h >>> 16 ) & 255; } ), { bytesPerRow: LOTS }, [ LOTS, LOTS, 1 ] );
		this.bare = { maps: this.maps, smoothly: this.smoothly, lottery, rolling: kit.sampler( 'rolling', true, 'repeat', 'repeat' ) };
		this.lawn = new Lawn( kit, green, this.bare );
		this.water = new Water( kit, from.tides, this.heights, this.lawn.highs, from.rivers, cooked.sea ?? - 1e4 );

	}

	/** What is told of the world from above ( tools/world/plant.mjs ), and how high it lies. */
	private fromAbove( { height, above }: FromAbove ): { maps: GpuTexture; heights: GpuTexture } {

		const { kit } = this, usage = TEXTURE.SAMPLED | TEXTURE.COPY_DST, heights = kit.texture( 'heights', 'r32float', [ MAP, MAP ], usage ), maps = kit.texture( 'above', 'rgba8unorm', [ MAP, MAP ], usage );
		kit.device.queue.writeTexture( { texture: heights }, height, { bytesPerRow: MAP * 4 }, [ MAP, MAP, 1 ] );
		kit.device.queue.writeTexture( { texture: maps }, above, { bytesPerRow: MAP * 4 }, [ MAP, MAP, 1 ] );
		return { maps, heights };

	}

	/** `width`, `height`: what is drawn; `whole`: the finished picture. */
	private sized( width: number, height: number, whole: readonly [ number, number ] ): Targets {

		if ( this.targets?.width === width && this.targets.height === height && this.targets.shown.width === whole[ 0 ] && this.targets.shown.height === whole[ 1 ] ) return this.targets;
		if ( this.targets ) for ( const t of Object.values( this.targets ).flat() ) if ( typeof t === 'object' ) ( t as GpuTexture ).destroy();
		const { kit } = this, own = TEXTURE.SAMPLED | TEXTURE.STORAGE, texture = ( name: string, format: string, k = 1, usage: number = own, [ w, h ]: readonly [ number, number ] = [ width, height ] ): GpuTexture => kit.texture( name, format, [ Math.max( 1, Math.ceil( w / k ) ), Math.max( 1, Math.ceil( h / k ) ) ], usage );
		const steps = [ 2, 4, 8, 16, 32, 64 ];
		this.last = null;
		this.targets = {
			width, height, colours: texture( 'colours', 'rgba8unorm', 1, own | TEXTURE.TARGET ), facing: texture( 'facing', 'rgba16float', 1, own | TEXTURE.TARGET ), moves: texture( 'moves', 'rgba16float', 1, own | TEXTURE.TARGET ), depth: texture( 'depth', 'depth32float', 1, TEXTURE.SAMPLED | TEXTURE.TARGET | TEXTURE.COPY_SRC ),
			front: texture( 'front', 'depth32float', 1, TEXTURE.SAMPLED | TEXTURE.TARGET | TEXTURE.COPY_DST ), faces: texture( 'faces', 'rgba16float', 1, own | TEXTURE.TARGET ), wetted: texture( 'wetted', 'rgba16float' ),
			lit: texture( 'lit', 'rgba16float', 1, own | TEXTURE.TARGET ), steady: [ 0, 1 ].map( ( k ) => texture( `steady ${ k }`, 'rgba16float', 1, own, whole ) ), hollows: [ 0, 1 ].map( ( k ) => texture( `hollows ${ k }`, 'rgba16float', 2 ) ),
			shown: texture( 'shown', 'rgba8unorm', 1, own | TEXTURE.COPY_SRC, whole ), less: steps.map( ( k ) => texture( `less ${ k }`, 'rgba16float', k, own, whole ) ), glares: steps.slice( 0, - 1 ).map( ( k ) => texture( `glare ${ k }`, 'rgba16float', k, own, whole ) ),
		};
		return this.targets;

	}

	/** The square that the sun looks at the world through: it moves by whole texels, so that edges of shadows stand still. */
	private square( k: number, view: View, sun: Vec ): Matrix {

		const { half } = SQUARES[ k ], whole = k === SQUARES.length - 1, ahead = whole ? [ 0, 0, 0 ] as Vec : add( view.eye, view.toward, half * 0.62 );
		const right = unit( cross( [ 0, 0, 1 ], sun ) ), up = cross( sun, right ), texel = 2 * half / TEXELS, snap = ( v: Vec ): number => Math.round( dot( v, ahead ) / texel ) * texel, deep = 2 * ( half + OVER );
		const row = ( v: Vec, at: number, size: number, more = 0 ): number[] => [ v[ 0 ] / size, v[ 1 ] / size, v[ 2 ] / size, - at / size + more ];
		return fromRows( [ row( right, snap( right ), half ), row( up, snap( up ), half ), row( sun, dot( sun, ahead ), deep, 0.5 ), [ 0, 0, 0, 1 ] ] );

	}

	/** How bright the last picture was as a whole is forgotten, and all that was gathered. */
	jump(): void {

		this.last = null;
		this.things.jump();
		this.clouds.jump();

	}

	/** One picture of this size, drawn at `scale` of it and gathered to the whole from one to the next. It is left in what `shown` gives. */
	draw( look: Sight, wide: number, high: number, scale = 1 ): { quads: number } {

		const { kit, air, clouds, frame: uniform, smoothly } = this, width = Math.round( wide * scale ), height = Math.round( high * scale ), t = this.sized( width, height, [ wide, high ] ), n = this.count ++, sun = sunAt( look.hour ), turns = Math.max( 16, Math.ceil( 12 / scale ** 2 ) ), shift: [ number, number ] = [ halton( n % turns + 1, 2 ) - 0.5, halton( n % turns + 1, 3 ) - 0.5 ].map( ( v, i ) => v / [ width, height ][ i ] ) as [ number, number ];
		const view = viewFrom( look.eye, look.turn, look.lift, look.angle, width, height, shift ), still = viewFrom( look.eye, look.turn, look.lift, look.angle, width, height ), last = this.last;
		this.tiles.choose( look.eye, view.focal, 1.1, planesOf( still.clip ) );
		this.things.gather( look.eye, view.focal );
		this.things.blow( [ 0.86, 0.51 ], 1, look.time, look.eye, view.focal );
		const drawn = SQUARES.map( ( _, k ) => k ).filter( ( k ) => ! last || ! this.squares[ k ] || n % SQUARES[ k ].every === SQUARES[ k ].turn );
		for ( const k of drawn ) this.squares[ k ] = { matrix: this.square( k, view, sun ), deep: 2 * ( SQUARES[ k ].half + OVER ), sun };
		const numbers = [
			...view.clip, ...view.back, ...still.clip, ...( last?.still ?? still.clip ), ...look.eye, look.time, ...sun, SUN_WIDE, 20, 19.4, 18.4, look.exposure, width, height, 1 / width, 1 / height, ...shift, ...( last?.shift ?? shift ),
			view.near, view.focal, n, this.cooked.sea ?? - 1e4, this.cooked.size / 2, look.haze, look.cloud, last ? 1 : 0, 0.86, 0.51, 1, look.mist, ...this.squares.flatMap( ( s ) => [ ...s.matrix ] ), ...this.squares.flatMap( ( s, k ) => [ 2 * SQUARES[ k ].half, s.deep, 1 / TEXELS, last?.time ?? look.time ] ), wide, high, 1 / wide, 1 / high,
		];
		kit.device.queue.writeBuffer( uniform, 0, Float32Array.from( numbers ) );
		kit.device.queue.writeBuffer( this.meter, 4, Float32Array.of( last ? Math.min( 0.1, Math.max( 0, look.time - last.time ) ) : 1 ) );
		this.last = { still: still.clip, shift, time: look.time };
		const { vertices, slots } = this.tiles, lies = { frame: uniform, vertices, slots, ...this.surfaces, ...this.bare, repeating: this.repeating };
		let quads = 0;

		const { things, far, lawn, water } = this, name = ( k: number ): string => `sun ${ k }`;
		kit.submit( 'sun', ( encoder ) => {

			for ( const k of drawn ) if ( k >= PICTURES ) far.find( encoder, name( k ), this.squares[ k ].matrix, still, k >= FAR );
			for ( const k of drawn ) {

				const pass = encoder.beginRenderPass( { label: 'ground', colorAttachments: [], depthStencilAttachment: { view: this.sunViews[ k ], depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } } );
				kit.render( 'ground, sun', frame + corner + shadow, { fragment: null, constants: { SQUARE: k }, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater', depthBias: - 1, depthBiasSlopeScale: - 1.5 } } ).set( pass, lies );
				this.tiles.draw( pass, planesOf( this.squares[ k ].matrix ) );
				if ( k >= PICTURES ) far.draw( pass, name( k ), uniform, smoothly, k, k >= FAR );
				pass.end();

			}
			things.shade( encoder, drawn.filter( ( k ) => k < FAR ).map( ( k ) => ( { matrix: this.squares[ k ].matrix, texel: 2 * SQUARES[ k ].half / TEXELS, view: this.sunViews[ k ] } ) ), sun, still, this.fine );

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
			const waves = encoder.beginComputePass( { label: 'waves' } );
			water.move( waves, look.time, last ? Math.max( 0, look.time - last.time ) : 0, lawn.nears );
			waves.end();
			water.draw( encoder, uniform, t.faces, t.front );

		} );
		kit.submit( 'light', ( encoder ) => {

			air.take( encoder, uniform, smoothly, look.haze );
			// ( one pass for all; where they are timed, one for each )
			const all = kit.watch ? null : encoder.beginComputePass( { label: 'light' } ), within = <T>( label: string, go: ( pass: ComputePass ) => T ): T => {

				if ( all ) return go( all );
				const pass = encoder.beginComputePass( { label } ), got = go( pass );
				pass.end();
				return got;

			}, run = ( name: string, code: string, bindings: Parameters<ReturnType<Kit[ 'compute' ]>[ 'run' ]>[ 1 ], x: number, y: number, z = 1, entry = 'main' ): void => within( name, ( pass ) => kit.compute( name, code, entry ).run( pass, { frame: uniform, smoothly, sunMaps: this.sunMaps, against: this.against, overcast: clouds.shade, dome: clouds.dome, ...bindings }, x, y, z ) );
			const [ was, now ] = n % 2 ? [ 1, 0 ] : [ 0, 1 ], whole = [ Math.ceil( width / 8 ), Math.ceil( height / 8 ) ] as const, half = [ Math.ceil( t.hollows[ 0 ].width / 8 ), Math.ceil( t.hollows[ 0 ].height / 8 ) ] as const;
			const heavens = { frame: uniform, smoothly, around: air.around, through: air.through, sky: air.sky, depths: t.front };
			within( 'clouds cover', ( pass ) => clouds.cover( pass, heavens ) );
			run( 'fog fill', frame + airy + overcast + shadows + fog, { through: air.through, last: this.fog[ was ], around: clouds.around, cells: this.fog[ now ], many: air.through, maps: this.maps, grounds: water.lies.grounds }, 40, 23, 24, 'fill' );
			run( 'fog gather', frame + airy + overcast + shadows + fog, { through: air.through, last: this.fog[ now ], around: clouds.around, cells: this.fog[ 2 ], many: air.through }, 20, 12, 1, 'gather' );
			run( 'hollow', frame + hollow, { depths: t.depth, facing: t.facing, last: t.hollows[ was ], hollows: t.hollows[ now ] }, ...half );
			const seen = within( 'clouds', ( pass ) => clouds.view( pass, heavens ) );
			run( 'light', frame + airy + overcast + skies + shadows + seas + WGSL.spread + light, { ...water.lies, clouds: seen, fronts: t.front, colours: t.colours, facing: t.facing, depths: t.depth, through: air.through, sky: air.sky, around: clouds.around, lit: t.lit, hollows: t.hollows[ now ], fog: this.fog[ 2 ], maps: this.maps }, ...whole );
			run( 'water', frame + airy + overcast + skies + shadows + wet, { lit: t.lit, depths: t.depth, fronts: t.front, faces: t.faces, sky: air.sky, around: clouds.around, wetted: t.wetted, fog: this.fog[ 2 ] }, ...whole );
			run( 'steady', frame + steady, { lit: t.wetted, depths: t.front, moves: t.moves, last: t.steady[ was ], steady: t.steady[ now ] }, Math.ceil( wide / 8 ), Math.ceil( high / 8 ) );
			// ( only the way up adds two pictures: the way down is given one it does not read )
			t.less.forEach( ( to, k ) => run( 'smaller', glare, { source: k ? t.less[ k - 1 ] : t.steady[ now ], more: t.colours, to }, Math.ceil( to.width / 8 ), Math.ceil( to.height / 8 ), 1, 'smaller' ) );
			for ( let k = t.glares.length - 1; k >= 0; k -- ) run( 'larger', glare, { source: k === t.glares.length - 1 ? t.less[ k + 1 ] : t.glares[ k + 1 ], more: t.less[ k ], to: t.glares[ k ] }, Math.ceil( t.glares[ k ].width / 8 ), Math.ceil( t.glares[ k ].height / 8 ), 1, 'larger' );
			run( 'meter', frame + meter, { small: t.less[ t.less.length - 1 ], meter: this.meter, around: clouds.around, maps: this.maps, grounds: water.lies.grounds }, 1, 1 );
			run( 'develop', frame + develop, { steady: t.steady[ now ], glare: t.glares[ 0 ], meter: this.meter, shown: t.shown }, Math.ceil( wide / 8 ), Math.ceil( high / 8 ) );
			all?.end();

		} );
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

		if ( ! this.targets ) throw new Error( 'world: nothing has been drawn' );
		return this.targets.shown;

	}

}
