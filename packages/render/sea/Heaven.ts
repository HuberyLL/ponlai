// The light over the sea: the sky with its veil of cloud and the low air, laid out on a map that the water mirrors, the light it
// throws on a small piece of ground by the way it faces, and the sun.
//
// All light is told in the primaries of Rec. 2020. What a few metres of water let through is a purer blue-green than a screen's
// three colours can mix: told in them its red is below nothing.
import { TEXTURE, type GpuSampler, type GpuTexture } from '../detail/Gpu.ts';
import { level, pyramid, type Block, type Kernels } from './Kernels.ts';
import type { Vec } from './View.ts';

const TO_WIDE = [ [ 0.6274040, 0.3292820, 0.0433136 ], [ 0.0690970, 0.9195400, 0.0113612 ], [ 0.0163916, 0.0880132, 0.8955950 ] ] as const;
const FROM_WIDE = [ [ 1.6604910, - 0.5876411, - 0.0728499 ], [ - 0.1245505, 1.1328999, - 0.0083494 ], [ - 0.0181508, - 0.1005789, 1.1187297 ] ] as const;
const times = ( m: readonly Vec[], c: Vec ): Vec => [ 0, 1, 2 ].map( ( i ) => m[ i ][ 0 ] * c[ 0 ] + m[ i ][ 1 ] * c[ 1 ] + m[ i ][ 2 ] * c[ 2 ] ) as unknown as Vec;
/** From a screen's primaries to the wide ones, and back. */
export const wide = ( c: Vec ): Vec => times( TO_WIDE, c );
export const narrow = ( c: Vec ): Vec => times( FROM_WIDE, c );

/** The air between the eye and a thing; colours are a screen's. */
export interface AirKind {
	/** how far it lets one see blue things, metres */
	far: number;
	colour: Vec;
	/** how high over the horizon it reaches, as the sine of a height; `edge`: over how much of it its top fades, without it the air thins out all the way up */
	height: number;
	edge?: number;
	/** how much of the low sky it hides */
	hides: number;
	/** what it gives more towards the sun, and how tightly that lies round it */
	glow?: Vec;
	tight?: number;
	/** how soon it fills with each colour */
	fills?: Vec;
	/** a thin high cloud before the sky: how much of it that hides, and its own light */
	veil?: readonly [ share: number, light: Vec ];
}

/** A sky without its sun, the upper half of all directions: across it the way round, down it the height from the zenith. */
export interface Photo { width: number; height: number; texels: Uint16Array<ArrayBuffer> }

export interface HeavenKind {
	photo: Photo;
	/** where across the photograph its sun stood, as a share of the way round */
	at: number;
	/** the sun's height and its way, radians; its light across its own way and the sky's on level ground, a screen's colours */
	height: number;
	way: number;
	sun: Vec;
	sky: Vec;
	air: AirKind;
}

/** A map's cells: across it the way round, up it the root of the height. */
const MAP = [ 4096, 1024 ] as const, LEVELS = 9, FOLDED = 64;

export class SkyOverWater {

	/** the sky as the sea mirrors it (heavens.wgsl); how bright a facing is (lit.wgsl) */
	readonly map: GpuTexture;
	readonly bright: GpuTexture;
	readonly photo: GpuTexture;
	readonly smooth: GpuSampler;
	/** towards the sun; its light and the sky's on level ground; what a white card in the open sends back */
	readonly toward: Vec;
	readonly sun: Vec;
	readonly sky: Vec;
	readonly white: Vec;
	/** the numbers of sky.wgsl and air.wgsl */
	readonly numbers: Block;
	readonly air: Block;

	constructor( private readonly kernels: Kernels, kind: HeavenKind ) {

		const { kit } = kernels, { photo, height, way, air } = kind;
		this.toward = [ Math.cos( height ) * Math.cos( way ), Math.cos( height ) * Math.sin( way ), Math.sin( height ) ];
		this.sun = wide( kind.sun );
		this.sky = wide( kind.sky );
		this.white = [ 0, 1, 2 ].map( ( i ) => ( this.sun[ i ] * Math.sin( height ) + this.sky[ i ] ) / Math.PI ) as unknown as Vec;
		this.photo = kit.texture( 'sky photograph', 'rgba16float', [ photo.width, photo.height ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		kit.device.queue.writeTexture( { texture: this.photo }, photo.texels, { bytesPerRow: photo.width * 8 }, [ photo.width, photo.height ] );
		this.map = pyramid( kit, 'sky map', 'rgba16float', MAP, TEXTURE.SAMPLED | TEXTURE.STORAGE, LEVELS );
		this.bright = kit.texture( 'light by facing', 'rgba16float', [ 2 * FOLDED, FOLDED ], TEXTURE.SAMPLED | TEXTURE.STORAGE );
		this.smooth = kit.sampler( 'sky', true, 'repeat' );
		const [ share, light ] = air.veil ?? [ 0, [ 0, 0, 0 ] ];
		this.numbers = {
			photo_to_wide: [ 0, 1, 2 ].flatMap( ( c ) => [ TO_WIDE[ 0 ][ c ], TO_WIDE[ 1 ][ c ], TO_WIDE[ 2 ][ c ], 0 ] ).concat( 0, 0, 0, 1 ),
			veil: [ ...wide( light ), share ], turn: 2 * Math.PI * ( 0.5 - kind.at ) - way, low: air.height, edge: air.edge ?? 0, hides: air.hides,
		};
		this.air = { sun: [ ...this.toward, air.tight ?? 14 ], light: [ ...wide( air.colour ), air.far ], glow: [ ...wide( air.glow ?? [ 0, 0, 0 ] ), 0 ], fills: [ ...( air.fills ?? [ 0.5, 0.76, 1 ] ), 0 ] };

	}

	/** Lays the sky out. `deep`: the water's own light, which comes up from the still sea all round. */
	bake( deep: Vec ): this {

		const { kernels, map, photo, smooth: smooth_round, numbers: S, air: A } = this, work = kernels.work( 'lay out the sky' );
		work.run( kernels.kernel( 'sky.wgsl', 'bake' ), { S, A, photo, smooth_round, into: level( map, 0, '2d' ) }, MAP[ 0 ] / 8, MAP[ 1 ] / 8 );
		for ( let l = 1; l < LEVELS; l ++ ) work.run( kernels.kernel( 'sky.wgsl', 'halve' ), { large: level( map, l - 1, '2d' ), into: level( map, l, '2d' ) }, ( MAP[ 0 ] >> l ) / 8, ( MAP[ 1 ] >> l ) / 8 );
		work.run( kernels.kernel( 'bright.wgsl' ), { B: { deep: [ ...deep, 0 ] }, sky: map, smooth_round, into: this.bright }, 2 * FOLDED / 8, FOLDED / 8 ).go();
		return this;

	}

	destroy(): void {

		for ( const thing of [ this.map, this.bright, this.photo ] ) thing.destroy();

	}

}
