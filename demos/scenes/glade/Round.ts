// What an eye by a pool in the wood sees, but the water itself: what stands round it, the same mirrored, which is what the water shows of it, and what lies
// in the water, bent. All three are the wood's own things under its own light.
import { BUFFER, TEXTURE, type GpuBuffer, type GpuTexture } from '../../../packages/render/detail/index.ts';
import type { Light, Mist, Sway, Vapour } from '../../../packages/render/light/index.ts';
import { Nearest, WaterView, type Block, type Breath, type Given, type SkyOverWater, type Kernels, type Work } from '../../../packages/render/sea/index.ts';
import weather from '../wood/weather.wgsl?raw';
import cloudy from '../wood/cloudy.wgsl?raw';
import type { Place, PlaceView } from '../wood/Place.ts';
import { Things } from '../wood/Things.ts';
import bent from './bent.wgsl?raw';
import breathed from './breathed.wgsl?raw';
import { TO_SCREEN, TO_WIDE } from './colours.ts';
import unbent from './unbent.wgsl?raw';

/** How many cells the block of uneven air has a side. */
const BLOCK = 64;

/** One of the pictures: its things, their light, and how much wider it is than the eye's own on each side. */
interface Part { things: Things; lit: GpuBuffer; pad: number }

export class Round {

	/** the picture the eye has, what stands in it lit; the water is laid over that */
	readonly frame: GpuBuffer;
	readonly depth: GpuTexture;
	/** what mirrored.wgsl and sunken.wgsl look things up in */
	readonly mirrored: GpuTexture;
	private readonly near: Nearest;
	readonly sunken: GpuTexture;
	private readonly standing: Part;
	readonly twin: Part;
	readonly inside: Part;
	private readonly unbent: Sway;
	/** what flies before the water's mirror, and nothing at all */
	private readonly flying: GpuTexture;
	private readonly none: GpuTexture;
	/** the air round the falls, and the mist in it */
	private readonly breath: Breath | null;
	private readonly vapour: Vapour | null = null;
	private readonly breathed: GpuBuffer | null = null;
	/** uneven air, a block that goes on without a seam */
	private readonly cloud: GpuTexture | null = null;
	private view: WaterView | null = null;
	/** which of its pictures is being made, for whoever times the steps */
	drawing: '' | 'mirrored: ' | 'sunken: ' = '';

	constructor( private readonly kernels: Kernels, private readonly place: Place, private readonly width: number, private readonly height: number, { beside = Math.ceil( width / 6 ), edge = Math.ceil( width / 16 ), breath = null }: { beside?: number; edge?: number; breath?: Breath | null } = {} ) {

		this.breath = breath;

		const { kit } = kernels, part = ( pad: number, how?: string ): Part => {

			const w = width + 2 * pad, h = height + 2 * pad;
			return { things: new Things( kit, place, w, h, how ), lit: kit.buffer( 'lit', w * h * 16, BUFFER.STORAGE | BUFFER.COPY_SRC ), pad };

		}, room = ( label: string, { pad }: Part ) => kit.texture( label, 'rgba16float', [ width + 2 * pad, height + 2 * pad ], TEXTURE.SAMPLED | TEXTURE.STORAGE );
		this.standing = part( 0 );
		this.twin = part( beside );
		this.inside = part( edge, bent );
		this.frame = this.standing.lit;
		this.depth = this.standing.things.depth;
		this.mirrored = room( 'mirrored', this.twin );
		this.near = new Nearest( kernels, this.mirrored.width, this.mirrored.height );
		this.sunken = room( 'sunken', this.inside );
		this.flying = kit.texture( 'flying, mirrored', 'rgba16float', [ width + 2 * beside, height + 2 * beside ], TEXTURE.TARGET | TEXTURE.SAMPLED );
		this.none = kit.texture( 'nothing flies', 'rgba16float', [ width + 2 * edge, height + 2 * edge ], TEXTURE.SAMPLED );
		this.unbent = { code: weather + unbent, bindings: { weather: place.weather.bindings.weather, pools: place.weather.bindings.pools } };
		if ( ! breath ) return;
		const block = breath.kind.torn > 0 ? BLOCK : 4, cloud = this.cloud = kit.texture( 'uneven air', 'rgba8unorm', [ block, block, block ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		kit.computing( 'uneven air', ( pass ) => kit.compute( 'uneven air', cloudy ).run( pass, { out: cloud }, block / 4, block / 4, block / 4 ) );
		this.breathed = kit.uniform( 'the mist by the falls', new Float32Array( 12 ) );
		this.vapour = { code: breathed, bindings: { breathed: this.breathed, breath: breath.mist, moves: breath.moves, cloud, smoothly: kit.sampler( 'smoothly', true ), cloudy: kit.sampler( 'cloudy', true, 'repeat', 'repeat' ) } };

	}

	/** The eye as the water's shaders know it: their up is z, and y goes north. */
	static eyeOf( { eye, target, fov }: PlaceView, width: number, height: number ): WaterView {

		return new WaterView( { at: [ eye[ 0 ], - eye[ 2 ], eye[ 1 ] ], to: [ target[ 0 ], - target[ 2 ], target[ 1 ] ], fov: 2 * Math.atan( Math.tan( fov * Math.PI / 360 ) * width / height ) * 180 / Math.PI }, width, height );

	}

	/** Has the mist round the falls as the air has carried it by now. */
	air(): void {

		if ( ! this.breath || ! this.breathed ) return;
		const { corner, size, time, kind: { torn, lump } } = this.breath;
		this.kernels.kit.device.queue.writeBuffer( this.breathed, 0, Float32Array.from( [ ...corner, torn, ...size, lump, time, 0, 0, 0 ] ) );

	}

	/** `level`: that of the water that mirrors. */
	look( at: PlaceView, level: number ): WaterView {

		const { height, standing, twin, inside } = this, wider = ( { pad }: Part ): number => 2 * Math.atan( Math.tan( at.fov * Math.PI / 360 ) * ( height + 2 * pad ) / height ) * 180 / Math.PI, down = ( [ x, y, z ]: PlaceView[ 'eye' ] ): PlaceView[ 'eye' ] => [ x, 2 * level - y, z ];
		standing.things.look( at );
		// (the same from under the water, on its head: that is the twin of all that stands over it, as the eye itself would see it there)
		twin.things.look( { eye: down( at.eye ), target: down( at.target ), fov: wider( twin ) }, { above: level, head: - 1 } );
		inside.things.look( { ...at, fov: wider( inside ) }, { beneath: this.place.weather.highest } );
		return this.view = Round.eyeOf( at, this.width, height );

	}

	/**
	 * Draws one frame of all three and lights them. `shift`: how far the picture is moved, pixels; `below`: the light in the water (WaterDepths.given); `fly`: draws what flies, for the mirror's picture;
	 * `over`: lays the water over what stands there, before the mist in front of both shines.
	 */
	draw( light: Light, { turn, shift: [ x, y ], heaven, mist, below, level, fly, over }: { turn: number; shift: readonly [ number, number ]; heaven: SkyOverWater; mist: Mist | null; below: Given; level: number; fly?: ( work: Work, into: GpuTexture, depth: GpuTexture, mirror: boolean ) => void; over?: () => void } ): void {

		const { kernels, standing, twin, inside, view, vapour } = this, take = ( part: Part, into: GpuTexture, flying: GpuTexture ) => {

			const w = this.width + 2 * part.pad, h = this.height + 2 * part.pad;
			kernels.work( 'a picture for the water' ).run( kernels.kernel( 'lay.wgsl', 'take' ), { T: { turned: TO_WIDE, size: [ w, h ] }, frame: part.lit, into, flying }, w / 8, h / 8 ).go();

		};
		if ( ! view ) throw new Error( 'glade: there is no eye yet' );
		// (the wood's pictures move up where the water's move down)
		for ( const [ things, name ] of [ [ standing.things, '' ], [ twin.things, 'mirrored: ' ], [ inside.things, 'sunken: ' ] ] as const ) {

			this.drawing = name;
			things.draw( x, - y );

		}
		this.drawing = 'mirrored: ';
		light.shade( twin.things, twin.lit, { turn, over: () => { if ( vapour ) light.wisps( vapour, twin.things, twin.lit, turn ); } } );
		if ( fly ) {

			const work = kernels.work( 'what flies, mirrored' );
			fly( work, this.flying, twin.things.depth, true );
			work.go();

		}
		take( twin, this.mirrored, this.flying );
		const near = kernels.work( 'how near what is mirrored stands' );
		this.near.take( near, twin.things.depth );
		near.go();
		this.drawing = 'sunken: ';
		light.shade( inside.things, inside.lit, { turn, backdrop: false, beam: false, sway: this.unbent, over: () => {

			const { things: { width, height, depth: far, front, facing } } = inside, P: Block = { to_wide: TO_WIDE, to_screen: TO_SCREEN, open: [ ...heaven.sky, 0 ], size: [ width, height ], pad: [ inside.pad, inside.pad ], thick: mist?.thick ?? 0 };
			kernels.work( 'the light in the water' ).run( kernels.kernel( 'bathed.wgsl' ), { P, E: view.eye( { shift: [ x, y ], pad: inside.pad, level, turn } ), lit: inside.lit, far, front, facing, ...below }, width / 8, height / 8 ).go();

		} } );
		take( inside, this.sunken, this.none );
		this.drawing = '';
		light.shade( standing.things, standing.lit, { turn, over: () => {

			over?.();
			if ( vapour ) light.wisps( vapour, standing.things, standing.lit, turn );

		} } );

	}

	/** The pictures by the names that water.wgsl has for them. */
	get seen(): Given {

		return { mirrored: this.mirrored, mirrored_near: this.near.map, sunken: this.sunken, sunken_far: this.inside.things.depth };

	}

	get pad(): number { return this.twin.pad; }

	destroy(): void {

		for ( const { things, lit } of [ this.standing, this.twin, this.inside ] ) {

			things.destroy();
			lit.destroy();

		}
		for ( const picture of [ this.mirrored, this.sunken, this.flying, this.none, this.near ] ) picture.destroy();
		this.breathed?.destroy();
		this.cloud?.destroy();

	}

}
