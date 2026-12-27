// A picture of the sea: what stands round it, the twins that the water mirrors, and the water's surface, summed over many passes.
import { TEXTURE, type GpuTexture, type RenderPass } from '../detail/Gpu.ts';
import type { WaterDepths, Shade } from './Depths.ts';
import type { Flying } from './Flying.ts';
import { wide, type SkyOverWater } from './Heaven.ts';
import type { Block, Drawer, Given, Kernels, Work } from './Kernels.ts';
import { Nearest } from './Nearest.ts';
import { into, NEARER, Picture, places } from './Picture.ts';
import type { WaterSheet } from './Sheet.ts';
import type { Vec, WaterView } from './View.ts';
import type { Shares, Waves } from './Waves.ts';

/** A kind of water, told in the primaries of Rec. 2020 (Heaven.ts). */
export interface WaterKind {
	/** what a metre of it takes of a ray, and how soon its own light fills one */
	absorb: Vec;
	fill: Vec;
	/** that light, as a share of what a white card in the open sends back */
	deep: Vec;
	/** colours, a screen's: of water full of bubbles; of a thin layer of foam; of both where the ground is close under them; of foam that lies thick */
	milk?: Vec;
	thin?: Vec;
	over?: Vec;
	white?: Vec;
	/** the light of sand that hangs in it, as `deep` is told */
	silt?: Vec;
	/** how much of the water's own shine lies on it where it is white with the air in it: it is still water; none by default */
	shine?: number;
}

type Set = ( drawer: Drawer, given: Given ) => void;

/** The three ways to see what stands in and round the water: as it stands; its twin under the still level, which is what a mirror shows (mirrored.wgsl); what the still water shows of all that lies in it (sunken.wgsl). */
export type SeenAs = 'standing' | 'twin' | 'sunken';

/** Something in or round the water. It belongs to whoever builds the place; the sea only asks for it to be drawn. */
export interface StandingBy {
	/** what it can be asked for */
	readonly seen: readonly SeenAs[];
	/** how deep it reaches */
	readonly low: number;
	draw( pass: RenderPass, set: Set, how: SeenAs, given: { E: Block; A: Block } ): void;
}

/** How much of each part of the water's light is shown: what it mirrors, what comes through it, the sun's glints, its foam; and whether its surface, the drops and the mist in the air are there at all. */
export interface WaterParts { mirrored?: number; through?: number; glints?: number; foam?: number; surface?: boolean; drops?: boolean; mist?: boolean }

export interface Taken {
	view: WaterView;
	heaven: SkyOverWater;
	water: WaterKind;
	waves: Waves;
	/** how much of each tile the grid carries; one below nothing is read for each pixel */
	shares: Shares;
	sheet: WaterSheet;
	/** what lies on it: a field's cover (Foam.ts) or all of a shore's (Surf.ts), by the names that water.wgsl has for them */
	foam?: Given;
	standing?: readonly StandingBy[];
	/** the water in the air */
	flying?: Flying;
	/** the light in the water, and what shades it */
	depths: WaterDepths;
	shade?: Shade;
	/** the still level */
	level?: number;
	passes: number;
	/** facets of the water asked for each pixel in a pass: one does where many passes, or the frames of a game, are added up; two where a still pool mirrors much in few */
	facets: number;
	parts?: WaterParts;
}

/** The least that a mirror's slopes vary: a grid without any waves would have no width of a glint at all. Where the picture reads the finest tile itself, what is left out are the waves too short for any tile: they have about a thirtieth of all the slopes' variance, and in a wind no more than so much, or the glints would grow dull. */
const SMOOTHEST = 1e-8, SHORTEST = 1 / 30, SHORTEST_MOST = 3e-4;
/** What is kept of a spot: twice four numbers. */
const SPOT = 'rgba32uint';
/** Half the width of the sun's disc. */
const SUN = 0.265 * Math.PI / 180;

/** What the water's surface is drawn by, whatever stands round it and whoever draws that. */
export interface Surfaced extends Pick<Taken, 'heaven' | 'water' | 'waves' | 'shares' | 'foam' | 'facets'> {
	parts?: Pick<WaterParts, 'mirrored' | 'through' | 'glints' | 'foam'>;
	/** water.wgsl's `stands` */
	stands: number;
	/** the level of the lowest thing that is seen in it */
	low: number;
}

/** The water's surface, ready to be drawn into a picture. */
export class Surface {

	/** finds the spot of the water that each pixel sees, and lights it */
	private readonly find: Drawer;
	private readonly light: Drawer;
	private spots: GpuTexture | null = null;
	private readonly look: Block;
	private readonly given: Given;
	private tilts: GpuTexture | null = null;
	private readonly waves: Waves;
	private readonly none: readonly GpuTexture[];

	constructor( private readonly kernels: Kernels, { heaven, water, waves, shares, foam: strewn = {}, facets, parts: { mirrored = 1, through = 1, glints = 1, foam = 1 } = {}, stands, low }: Surfaced ) {

		const rippled = shares.some( ( s ) => s < 0 ), slopes = waves.steepness.reduce( ( sum, s, t ) => sum + s * shares[ t ] ** 2, 0 ), nothing = this.none = [ 1, 2 ].map( ( layers ) => kernels.kit.texture( 'nothing', 'rgba16float', [ 1, 1, layers ], TEXTURE.SAMPLED ) );
		this.waves = waves;
		this.find = kernels.drawer( 'spots.wgsl', { targets: [ { format: SPOT }, { format: SPOT } ], depth: NEARER } );
		this.light = kernels.drawer( 'water.wgsl', { vertex: 'whole', targets: [ { format: 'rgba16float' } ], depth: { ...NEARER, depthWriteEnabled: false, depthCompare: 'always' } } );
		this.look = {
			toward: [ ...heaven.toward, SUN ], sunlight: [ ...heaven.sun, rippled ? Math.min( SHORTEST * slopes, SHORTEST_MOST ) : SMOOTHEST ], absorb: [ ...water.absorb, heaven.sky[ 1 ] / ( Math.PI * heaven.white[ 1 ] ) ], fill: [ ...water.fill, low ], deep: [ ...lightOf( water, heaven ), 0 ],
			milk: [ ...wide( water.milk ?? [ 0.05, 0.3, 0.36 ] ), 0 ], thin: [ ...wide( water.thin ?? [ 0.43, 0.68, 0.78 ] ), 0 ], over: [ ...wide( water.over ?? [ 0.46, 0.49, 0.59 ] ), 0 ], white: [ ...wide( water.white ?? [ 0.86, 0.88, 0.89 ] ), water.shine ?? 0 ],
			parts: [ mirrored, through, glints, foam ], facets, stands, slopes,
		};
		this.given = {
			A: heaven.air, S: waves.sea( shares ), T: { field: new Array( 16 ).fill( 0 ), n: [ 1, 1 ], fields: 0, levels: 1 }, cover: nothing[ 1 ], R: { rings: [ 0, 0, 0, 0 ], hung: [ 0, 0, 0, 0 ], sand: [ 0, 0, 0, 0 ] }, rings: nothing[ 0 ], silt: nothing[ 0 ], ...strewn,
			lost: waves.lost, again: waves.again, sky: heaven.map, bright: heaven.bright, smooth_round: heaven.smooth,
		};

	}

	/** Finds the spots of the water that are seen before what `depth` knows of already, as large as the picture. Then `draw`. `seen`: the camera and the picture of what lies in the water. */
	spot( work: Work, sheet: WaterSheet, seen: Given, depth: GpuTexture ): void {

		const { width, height } = depth, { look: { sunlight, stands } } = this;
		if ( this.spots?.width !== width || this.spots.height !== height ) {

			this.spots?.destroy();
			this.spots = this.kernels.kit.texture( 'spots of the water', SPOT, [ width, height, 2 ], TEXTURE.TARGET | TEXTURE.SAMPLED );

		}
		const { spots } = this;
		this.tilts = this.waves.tilts( work );
		work.draw( {
			colorAttachments: [ 0, 1 ].map( ( baseArrayLayer ) => ( { view: spots.createView( { dimension: '2d', baseArrayLayer, arrayLayerCount: 1 } ), loadOp: 'clear', storeOp: 'store', clearValue: [ 0, 0, 0, 0 ] } ) ),
			depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'load', depthStoreOp: 'store' },
		}, ( pass, set ) => sheet.draw( pass, set, this.find, { E: seen.E, sunken: seen.sunken, sunken_far: seen.sunken_far, G: { least: ( sunlight as number[] )[ 3 ], overhangs: ( Number( stands ) & 16 ) > 0 ? 1 : 0 } } ), 'find the water' );

	}

	/** Lights them. `seen`: the camera, the pictures of what stands round the water and of what lies in it, and the light in it (WaterDepths.given). */
	draw( pass: RenderPass, set: Set, turn: number, seen: Given ): void {

		if ( ! this.spots || ! this.tilts ) throw new Error( 'sea: the water is lit where it has been found: first `spot`' );
		set( this.light, { ...this.given, ...seen, spots: this.spots, tilts: this.tilts, L: { ...this.look, pass_now: turn } } );
		pass.draw( 3 );

	}

	destroy(): void {

		for ( const thing of [ ...this.none, this.spots ] ) thing?.destroy();

	}

}

export const lightOf = ( water: WaterKind, heaven: SkyOverWater ): Vec => [ 0, 1, 2 ].map( ( i ) => water.deep[ i ] * heaven.white[ i ] ) as unknown as Vec;

export class Sea {

	private readonly rooms = new Map<string, readonly GpuTexture[]>();
	private readonly nears = new Map<string, Nearest>();

	constructor( private readonly kernels: Kernels ) {}

	/** Takes a picture: the light of each pixel, row by row from the top, four numbers to each. */
	async take( { view, heaven, water, waves, shares, sheet, foam, standing = [], flying, depths, shade, level = 0, passes, facets, parts = {} }: Taken ): Promise<Float32Array<ArrayBuffer>> {

		const { kernels } = this, { surface: surfaced = true, drops = true, mist = true } = parts, { width, height } = view, which = ( how: SeenAs ) => standing.filter( ( s ) => s.seen.includes( how ) ), round = which( 'twin' ), inside = which( 'sunken' ), pad = round.length > 0 ? Math.ceil( width / 2 ) : 0, A = heaven.air;
		// (waves show a little of what lies beside the picture; a mirror all that stands round it)
		const edge = inside.length > 0 ? Math.ceil( width / 12 ) : 0, [ twinLight, twinDepth ] = this.room( 'twins', width + 2 * pad, height + 2 * pad ), near = this.nearest( round.length > 0 ? twinDepth.width : 1, round.length > 0 ? twinDepth.height : 1 ), [ sunkLight, sunkDepth ] = this.room( 'sunken', width + 2 * edge, height + 2 * edge ), picture = new Picture( kernels, width, height ), backdrop = kernels.drawer( 'sky.wgsl', { vertex: 'all_over', fragment: 'backdrop', targets: [ { format: 'rgba16float' } ], depth: { ...NEARER, depthWriteEnabled: false, depthCompare: 'always' } } );
		const surface = new Surface( kernels, { heaven, water, waves, shares, foam, facets, parts, stands: ( round.length > 0 ? 1 : 0 ) + ( inside.length > 0 ? 2 : 0 ), low: Math.min( level - 1, ...inside.map( ( s ) => s.low ) ) } );
		const light = depths.given( level, shade, mist ? flying?.shading : undefined );
		const twins = kernels.work( 'draw the twins' ).draw( into( [ twinLight ], twinDepth ), ( pass, set ) => round.forEach( ( s ) => s.draw( pass, set, 'twin', { E: view.eye( { pad, level } ), A } ) ) );
		if ( round.length > 0 ) near.take( twins, twinDepth );
		twins.go();
		let turn = 0;
		for ( const shift of places( passes ) ) {

			const work = kernels.work( 'take a picture' ), E = view.eye( { shift, pad, level, turn } );
			if ( inside.length > 0 || turn === 0 ) work.draw( into( [ sunkLight ], sunkDepth ), ( pass, set ) => inside.forEach( ( s ) => s.draw( pass, set, 'sunken', { E: view.eye( { shift, pad: edge, level, turn } ), A } ) ), 'draw what lies in the water' );
			work.draw( picture.target, ( pass, set ) => {

				set( backdrop, { S: heaven.numbers, A, E, photo: heaven.photo, smooth_round: heaven.smooth } );
				pass.draw( 3 );
				which( 'standing' ).forEach( ( s ) => s.draw( pass, set, 'standing', { E, A } ) );

			} );
			if ( surfaced ) surface.spot( work, sheet, { E, sunken: sunkLight, sunken_far: sunkDepth }, picture.depth );
			work.draw( picture.more, ( pass, set ) => {

				if ( surfaced ) surface.draw( pass, set, turn, { E, mirrored: twinLight, mirrored_near: near.map, sunken: sunkLight, sunken_far: sunkDepth, ...light } );
				if ( drops ) flying?.draw( pass, set, { E, A, below: light, turn } );

			}, 'light the water' );
			if ( mist ) flying?.veil( work, picture.light, picture.depth, { E, A, below: light, turn } );
			picture.add( work );
			work.go();
			// (one pass after another: a long queue of them would keep the screen waiting)
			if ( ++ turn % 4 === 0 ) await kernels.kit.device.queue.onSubmittedWorkDone();

		}
		const data = await picture.read();
		picture.destroy();
		surface.destroy();
		return data;

	}

	/** Room for a view of what stands round the water or lies in it: its light, and how far it is. */
	private room( what: string, width: number, height: number ): readonly GpuTexture[] {

		const { kit } = this.kernels, usage = TEXTURE.TARGET | TEXTURE.SAMPLED;
		return this.kept( `${ what } ${ width } ${ height }`, () => [ kit.texture( what, 'rgba16float', [ width, height ], usage ), kit.texture( `${ what } depth`, 'depth32float', [ width, height ], usage ) ] );

	}

	private nearest( width: number, height: number ): Nearest {

		const key = `${ width } ${ height }`;
		if ( ! this.nears.has( key ) ) this.nears.set( key, new Nearest( this.kernels, width, height ) );
		return this.nears.get( key )!;

	}

	private kept( key: string, make: () => readonly GpuTexture[] ): readonly GpuTexture[] {

		if ( ! this.rooms.has( key ) ) this.rooms.set( key, make() );
		return this.rooms.get( key )!;

	}

}
