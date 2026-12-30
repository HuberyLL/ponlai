// The light between things (volume.wgsl): what stands in the cells round the camera, how bright each
// of their sides is, and what the probes among them see.
//
// The order of a solve (Light.ts keeps it): `stand`, `fill` and `askSky` (which directions of the sky are
// seen past the crowns) when something else stands there; then `lay` (the mist), `shine` (what shines) and
// `pass`, part by part of each level, over all of it as many times as light is to go on from thing to
// thing. A part's cells take what comes straight from what shines and what the probes know, send it on,
// and its probes look round anew. So a picture that follows the last one does as few parts as it has time for: the
// others stay as they are, and nothing tells where one ends.
import { TEXTURE, type Bindings, type ComputeStep, type GpuBuffer, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { DISC, type Vec } from './Directions.ts';
import type { Floor } from './Floor.ts';
import { STILL, type Casters, type Maps, type Plane, type Sway } from './Maps.ts';
import type { Beam, Beams } from './Sunlight.ts';
import { Window, type Box } from './Window.ts';
import common from './common.wgsl?raw';
import volume_ from './volume.wgsl?raw';
import soil from './soil.wgsl?raw';
import levels from './levels.wgsl?raw';
import floorCode from './floor.wgsl?raw';
import walk from './walk.wgsl?raw';
import sky from './sky.wgsl?raw';
import probes from './probes.wgsl?raw';
import points from './points.wgsl?raw';
import send from './send.wgsl?raw';
import splat from './splat.wgsl?raw';
import gaps from './gaps.wgsl?raw';
import settle from './settle.wgsl?raw';
import skin from './skin.wgsl?raw';
import skinned from './skinned.wgsl?raw';
import straight from './straight.wgsl?raw';
import bounced from './bounced.wgsl?raw';
import floorlit from './floorlit.wgsl?raw';
import lampthings from './lampthings.wgsl?raw';
import lampfloor from './lampfloor.wgsl?raw';
import glow from './glow.wgsl?raw';
import floorglow from './floorglow.wgsl?raw';
import floorfar from './floorfar.wgsl?raw';
import march from './march.wgsl?raw';
import mistCode from './mist.wgsl?raw';
import misty from './misty.wgsl?raw';
import fog from './fog.wgsl?raw';
import skyopen from './skyopen.wgsl?raw';
import skypast from './skypast.wgsl?raw';
import skytaken from './skytaken.wgsl?raw';

export const CELLS: Vec = [ 128, 64, 128 ];
const PROBES: Vec = [ 64, 32, 64 ];
/** Which levels are half as tall (volume.wgsl). */
const FLAT = 5, FLATS = 3;
/** How wide the finest cells are, metres. Each level's are twice as wide as those of the one within it, and all levels are always there, so that nothing changes when the camera draws near or goes away. */
const CELL = 0.1;
/** How many cells of a level lie before its middle, of one that is half as tall too, by how many at a time it follows the camera, and how far from its ends it is asked, so that the edge where it is goes with the camera and not by steps. */
const UNDER: Vec = [ 64, 16, 64 ], UNDER_FLAT: Vec = [ 64, 12, 64 ], STEP: Vec = [ 8, 4, 8 ], SPARE: Vec = [ 10, 5, 10 ];
const LEVELS = 9, FLOORS = 12, PARTS = 6, TERMS = 9, SET = 8;
const isFlat = ( level: number ) => level >= FLAT && level < FLAT + FLATS;
/** So many cells each way make a block, of which is kept whether anything is in it (levels.wgsl). A level goes on by whole blocks: no less than this in each of `STEP`. */
const BLOCK = 4;
/** How many cells a level has each way. */
const cellsOf = ( level: number ): Vec => isFlat( level ) ? [ CELLS[ 0 ], CELLS[ 1 ] / 2, CELLS[ 2 ] ] : CELLS;
/** So many levels as whole ones, in a store that has one after another. */
const together = ( levels: number ) => levels - Math.min( FLATS, Math.max( 0, levels - FLAT ) ) / 2;
/** A level's parts, which go on one at a time: so many cells each way, and so many parts. */
const PART: Vec = [ 64, 64, 16 ];
export const PARTS_OF_A_LEVEL = CELLS.reduce( ( n, c, a ) => n * c / PART[ a ], 1 );
/** And so many slices to a part, for a picture that has time for no more. */
export const SLICES_OF_A_PART = 4;
/** Numbers to a cell: what is counted of it at a time (splat, skin, send), and its light and its faces packed (volume.wgsl). */
const SENT = 27, COVERS = 19, FACES = 9, LIGHT_WORDS = 4, FACE_WORDS = 2;
/** The most of its cells that light goes on in at a time: a part, or a slab that has just come in (`STEP`). */
const AT_ONCE = Math.max( PART[ 0 ] * PART[ 1 ] * PART[ 2 ], ...STEP.map( ( s, a ) => s * CELLS.reduce( ( n, c, b ) => b === a ? n : n * c, 1 ) ) );
/** And the most fine cells that what stands there is counted in at a time. */
const COUNTED = 2 ** 19;
/** So many pieces of a slab that comes in are filled for a picture: one of a wide level has many, and would hold it up. */
const FILLS = 16;
/** So many directions of the sky are asked at a time, or some times as many, and so many a probe keeps (skyopen.wgsl). */
const OPEN_EACH = 8, OPEN_IN_ALL = 256;
/** How wide the gaps in a crown are that light comes through, metres. */
const GAP = 0.1;
/** The fewest points that stand for a small thing, as long as few of its like share a cell; and the size of the cells from which on they grow fewer, metres. */
const LEAST = 8, SHARED = 0.4;
/** What reaches no farther than this part of a cell is not missed in it. It goes by the cell alone: were it left out of what a cell shows ( `fillIn` ) and not of
 * what sends light there ( `pass` ), next to nothing would shine with all of that light, and hand on more than it gets. */
const MISSED = 1 / 8;

/** Points of one thing, for so many copies of it standing one after another in the list's buffer; `finest`: they are strewn closely enough for cells of this size, metres. */
export interface Strewn { firstPoint: number; points: number; firstRow: number; rows: number; material: number; finest: number }

/** The ground's colour by place, seen from above: a square round the middle of the world, x to the right and z down, `half` its side in metres. The map is asked between its places and between its sizes, and must hand out the colour itself (`rgba8unorm-srgb` does), in all its smaller sizes too, or wide cells pick out single places. Past its edges the ground goes on as it is there. */
export interface SoilMap { readonly map: GpuTexture; readonly half: number }

/** What a volume is filled with: things that cast shade, with points strewn evenly over them. */
export interface Stuff<List extends { instances: GpuBuffer } = { instances: GpuBuffer }> extends Casters<List> {
	/** eight numbers each (points.wgsl `Strewn`), in such an order that any part of a thing's is strewn evenly over it too */
	readonly points: GpuBuffer;
	/** the colour of the ground, which has no points: it is a map of heights (Floor.ts) */
	readonly soil: Vec | SoilMap;
	/** the heights of its lowest and its highest spot */
	readonly floor: readonly [ lo: number, hi: number ];
	/** The points on all that reaches into a box, six half spaces. What reaches no farther than `least` metres from its middle may be left out, but then in every box. */
	strewn( planes: readonly Plane[], least: number ): { instances: GpuBuffer; strewn: Strewn[] };
}

/** What shines from near by, flames (Lamps.ts) or what glows (Glows.ts): `code` answers the questions of lamps.wgsl. */
export interface Near { readonly any: boolean; readonly code: string; readonly bindings: Bindings }

/** An even haze from the ground up to a height (mist.wgsl). */
export interface Mist {
	/** how much of a beam a metre scatters */
	thick: number;
	/** the height it reaches */
	top: number;
	/** how much it scatters forward: 0 evenly, near 1 hardly aside */
	ahead: number;
	/** how far it reaches from the middle of the world, each way along x and z, metres */
	far: number;
}

/** What shines on it. */
export interface Lit {
	/** what the sun and the sky are asked with */
	beams: Beams;
	skies: Bindings;
	/** what shines from near by, two of them */
	near: readonly Near[];
	/** the most any of all brings to a card that faces it */
	brightest: number;
	/** the directions of the sky in the order they were asked (`askSky`), and what each one's piece brings to a card that faces it */
	asked: readonly { toward: Vec; sky: Vec }[];
	/** those the probes look along, and the same of their pieces */
	rays: readonly { toward: Vec; sky: Vec }[];
}

export class Volume {

	/** the first of the terms a probe holds of each part, and the others, told as parts of it (probes.wgsl) */
	private readonly probes: GpuTexture;
	private readonly leans: GpuTexture;
	private readonly levels: GpuBuffer;
	/** the bindings a shader reads the probes with (probes.wgsl) */
	readonly bindings: Bindings;
	/** and those it walks through the cells with (walk.wgsl) */
	readonly cells: Bindings;
	/** where each level stands over the grid of its cells */
	private readonly windows: readonly Window[];
	/** all the levels, the finest first */
	readonly all: readonly number[];
	private middle: Vec = [ 0, 0, 0 ];
	/** how far round the middle the sky's maps hold everything, metres: what lies farther out asks the probes for the sky's light */
	private mapped = 0;
	/** the level into which something has just come */
	private coming: Window | null = null;
	private brightest = 1;
	private lit: Lit | null = null;
	/** the directions of `lit`, as the shaders read them, eight numbers each */
	private pieces: GpuBuffer | null = null;
	private rays: GpuBuffer | null = null;
	private readonly stops: GpuTexture;
	/** which blocks of them hold anything (gaps.wgsl) */
	private readonly gaps: GpuTexture;
	private readonly faces: GpuBuffer;
	private readonly scratch: GpuBuffer;
	/** the fine cells of a piece that is being filled, and which of the level's own have anything in them: nothing is left in either when it is done (settle.wgsl) */
	private readonly cover: GpuBuffer;
	private readonly filled: GpuBuffer;
	/** what is still to be done until the slab that comes in is filled */
	private filling: { level: number; box: Box; left: ( () => void )[] } | null = null;
	private readonly glow: GpuBuffer;
	private readonly skyOpen: GpuBuffer;
	private readonly skyPast: GpuBuffer;
	private readonly sway: Sway;
	private readonly floorStraight: GpuTexture;
	private readonly floorGlow: GpuTexture;
	/** stands for the map of a ground that has one colour */
	private readonly white: GpuTexture;
	private readonly soil: Bindings;
	private readonly steps: Record<'splat' | 'settle' | 'gaps' | 'skin' | 'skinned' | 'bounced' | 'glow' | 'floorglow' | 'floorfar' | 'march' | 'skyopen' | 'skypast' | 'skytaken' | 'fog', ComputeStep>;
	private readonly mist: GpuBuffer;
	private readonly sunMist: GpuTexture;
	private readonly mistGlow: GpuBuffer;
	private misty = false;
	private readonly taps;

	/** `count`: how many levels there are, nine at the most: the first reaches 6.4 metres round the middle, each other twice as far as the one before it. */
	constructor( private readonly kit: Kit, private readonly stuff: Stuff, private readonly floor: Floor, count: number = LEVELS ) {

		if ( ! ( count >= 1 && count <= LEVELS ) ) throw new RangeError( `light: ${ count } levels` );
		this.all = Array.from( { length: count }, ( _, level ) => level );
		this.windows = this.all.map( ( level ) => new Window( CELL * 2 ** level, cellsOf( level ), isFlat( level ) ? UNDER_FLAT : UNDER, STEP ) );
		const cells = CELLS[ 0 ] * CELLS[ 1 ] * CELLS[ 2 ], each = PROBES[ 0 ] * PROBES[ 1 ] * PROBES[ 2 ], usage = TEXTURE.SAMPLED | TEXTURE.STORAGE, whole = together( count );
		const flat = ( label: string, layers: number ) => kit.texture( label, 'rgba16float', [ CELLS[ 0 ], CELLS[ 2 ], layers ], usage | TEXTURE.COPY_DST );
		this.stops = kit.texture( 'cells, what they stop', 'rgba8unorm', [ CELLS[ 0 ] * 2, CELLS[ 1 ] * whole, CELLS[ 2 ] ], usage, '3d' );
		this.gaps = kit.texture( 'blocks of cells, whether anything is there', 'rgba8unorm', [ CELLS[ 0 ] / BLOCK, CELLS[ 1 ] * whole / BLOCK, CELLS[ 2 ] / BLOCK ], usage, '3d' );
		const terms = ( label: string, format: string, many: number ) => kit.texture( label, format, [ ( PROBES[ 0 ] + 2 ) * PARTS, PROBES[ 1 ] * whole + 2 * count, ( PROBES[ 2 ] + 2 ) * many ], usage, '3d' );
		this.probes = terms( 'probes', 'rgba16float', 1 );
		this.leans = terms( 'probes, their other terms', 'rgba8snorm', TERMS - 1 );
		this.levels = kit.uniform( 'volume', new Float32Array( LEVELS * 16 + 4 ) );
		this.faces = kit.buffer( 'cells, the way they face', cells * whole * FACE_WORDS * 4 );
		this.scratch = kit.buffer( 'cells being counted', Math.max( COUNTED * FACES, AT_ONCE * SENT ) * 4 );
		this.cover = kit.buffer( 'fine cells being counted', COUNTED * COVERS * 4 );
		this.filled = kit.buffer( 'cells with anything in them', COUNTED / 8 * 4 );
		this.glow = kit.buffer( 'cells, their light', cells * whole * LIGHT_WORDS * 4 );
		this.skyOpen = kit.buffer( 'probes, the directions they see', each * whole * OPEN_IN_ALL / 4 );
		this.skyPast = kit.buffer( 'some probes, the sky they see', AT_ONCE / 8 * TERMS * 16 );
		this.sway = stuff.sway ?? STILL;
		this.floorStraight = flat( 'the ground, lit straight', LEVELS * 3 );
		this.floorGlow = flat( 'the ground, its light', FLOORS );
		this.white = kit.texture( 'one colour of the ground', 'rgba8unorm', [ 1, 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		kit.device.queue.writeTexture( { texture: this.white }, new Uint8Array( [ 255, 255, 255, 255 ] ), { bytesPerRow: 4 }, [ 1, 1 ] );
		this.soil = { soilMap: 'half' in stuff.soil ? stuff.soil.map : this.white, soilBlend: kit.sampler( 'soil blend', true ) };
		this.taps = kit.sampler( 'probe taps', false );
		this.mist = kit.uniform( 'mist', new Float32Array( 12 ) );
		this.sunMist = kit.texture( 'the sun the mist sees', 'r32float', [ PROBES[ 0 ], PROBES[ 1 ], PROBES[ 2 ] * count ], usage, '3d' );
		this.mistGlow = kit.buffer( 'the light of the mist', each * whole * 8 );
		this.bindings = { volume: this.levels, mist: this.mist, probes: this.probes, leans: this.leans, blend: kit.sampler( 'probes blend', true, 'repeat', 'repeat' ) };
		this.cells = { ...this.floor.bindings, stops: this.stops, gaps: this.gaps, faces: this.faces, glow: this.glow, floorGlow: this.floorGlow, mistGlow: this.mistGlow };
		const step = ( label: string, ...code: string[] ) => kit.compute( label, [ common, volume_, ...code ] );
		this.steps = {
			splat: step( 'splat', points, splat ), settle: step( 'settle', levels, settle ), gaps: step( 'gaps', levels, floorCode, gaps ), skin: step( 'skin', points, skin ), skinned: step( 'skinned', levels, skinned ),
			bounced: step( 'light from things', points, send, levels, probes, bounced ), glow: step( 'glow', levels, glow ), floorglow: step( 'glow of the ground', levels, floorCode, probes, soil, floorglow ), floorfar: step( 'glow of the ground, blended', levels, floorfar ), march: step( 'march', levels, floorCode, mistCode, walk, march ), skyopen: step( 'sky past things', levels, skyopen ), skypast: step( 'the sky probes see', levels, mistCode, skypast ), skytaken: step( 'the sky new probes see', levels, floorCode, skytaken ),
			fog: step( 'the light of the mist', levels, fog ),
		};

	}

	/** Stands the levels round a place on the ground, with nothing in them. */
	stand( middle: Vec ): void {

		this.filling = null;
		for ( const one of this.windows ) one.empty();
		this.goTo( middle );

	}

	/** Goes on after the camera: gives up the cells that it leaves behind and fills a slab of those that lie ahead, where most are missing, some of it with each picture. Hands back the level into which something came, and which of its cells, once all of it is there: it is asked once `known` is said. */
	follow( middle: Vec ): { level: number; box: Box } | null {

		this.goTo( middle );
		if ( ! this.filling ) {

			// (the coarsest first: it lights everything, if only roughly)
			const level = this.windows.map( ( one, i ) => ( { i, lacks: one.lacks } ) ).sort( ( a, b ) => b.lacks - a.lacks || b.i - a.i )[ 0 ].i, box = this.windows[ level ].next();
			if ( ! box ) return null;
			this.filling = { level, box, left: this.fillIn( level, box ) };

		}
		const { level, box, left } = this.filling, one = this.windows[ level ];
		for ( const step of left.splice( 0, FILLS ) ) step();
		if ( left.length ) return null;
		this.filling = null;
		this.coming = one;
		const first = box.from.map( ( f, a ) => ( f - one.low[ a ] ) / 2 ), many = box.to.map( ( t, a ) => ( t - box.from[ a ] ) / 2 );
		this.level( 'the sky new probes see', this.steps.skytaken, 'taken', new Uint32Array( [ level, 0, 0, 0, ...first, 0, ...many, 0 ] ), { ...this.floor.bindings, volume: this.levels, skyOpen: this.skyOpen }, many.map( ( v ) => Math.ceil( v / 4 ) ) as unknown as Vec );
		return { level, box };

	}

	/** Says how far round the middle the sky's maps hold everything. */
	reached( mapped: number ): void {

		this.mapped = mapped;
		this.tell();

	}

	/** What came in last has its light by now: it is asked from here on. */
	known(): void {

		if ( ! this.coming ) return;
		this.coming.take();
		this.coming = null;
		this.tell();

	}

	private goTo( middle: Vec ): void {

		this.middle = middle;
		for ( const one of this.windows ) one.stand( middle );
		this.tell();

	}

	/** Tells the shaders where the levels stand, and where they are to be asked (levels.wgsl). */
	private tell(): void {

		const { middle, mapped } = this, numbers = new Float32Array( LEVELS * 16 + 4 ), whole = new Uint32Array( numbers.buffer );
		this.windows.forEach( ( { low, held, cell, size, under }, level ) => {

			numbers.set( [ ...low.map( ( v ) => v * cell ), cell ], level * 4 );
			whole.set( low.map( ( v, a ) => ( v % size[ a ] + size[ a ] ) % size[ a ] ), ( LEVELS + level ) * 4 );
			const first = middle.map( ( m, a ) => m / cell - under[ a ] );
			numbers.set( held.from.map( ( v, a ) => Math.max( v, first[ a ] + SPARE[ a ] ) - low[ a ] ), ( LEVELS * 2 + level ) * 4 );
			numbers.set( held.to.map( ( v, a ) => Math.min( v, first[ a ] + size[ a ] - SPARE[ a ] ) - low[ a ] ), ( LEVELS * 3 + level ) * 4 );

		} );
		numbers.set( [ middle[ 0 ], middle[ 2 ], mapped, this.all.length ], LEVELS * 16 );
		this.kit.device.queue.writeBuffer( this.levels, 0, numbers );

	}

	/** The points that lie in a level or in another box, whose cells are counted from `at` (points.wgsl), for steps to run over them. A cell twice as wide as those they are strewn for has four times as much surface in it, and one point in four tells as much of it. */
	private gather( level: number, { at, end, cell, ratio = 1 }: { at: Vec; end: Vec; cell: number; /** so many of these cells make one of the level's */ ratio?: number } ): { run( step: ComputeStep, bindings: Bindings ): void; done(): void } {

		const { kit, stuff } = this;
		const planes = [ 0, 1, 2 ].flatMap( ( a ): Plane[] => [ [ + ( a === 0 ), + ( a === 1 ), + ( a === 2 ), - at[ a ] ], [ - ( a === 0 ), - ( a === 1 ), - ( a === 2 ), end[ a ] ] ] );
		const { instances, strewn } = stuff.strewn( planes, MISSED * cell * ratio ), least = Math.max( 1, LEAST * Math.min( 1, SHARED / cell ) ), many = end.map( ( e, a ) => Math.round( ( e - at[ a ] ) / cell ) ), numbers = Float32Array.from( [ ...at, cell, this.brightest, 0, 0, 0, 0, 0, 0, 0 ] );
		// (any part of a thing's points is strewn evenly over it, too)
		const packed = new Uint32Array( Math.max( 1, strewn.length ) * SET );
		let groups = 0;
		strewn.forEach( ( { firstPoint, points: all, firstRow, rows, material, finest }, i ) => {

			const points = Math.min( all, Math.ceil( Math.max( least, all * Math.min( 1, ( finest / cell ) ** 2 ) ) ) );
			packed.set( [ firstPoint, points, firstRow, rows, material, groups, all ], i * SET );
			groups += Math.ceil( points * rows / 256 );

		} );
		const across = Math.min( 65535, groups ), sets = kit.filled( 'sets', packed );
		new Uint32Array( numbers.buffer ).set( [ level, strewn.length, across, ...many, ratio ], 5 );
		const box = kit.uniform( 'box', numbers );
		return {

			run: ( step, bindings ) => { if ( groups > 0 ) kit.computing( step.label, ( pass ) => step.run( pass, { ...bindings, box, sets, points: stuff.points, rows: instances, materials: stuff.materials }, across, Math.ceil( groups / across ) ) ); },
			done: () => { for ( const b of [ sets, box ] ) b.destroy(); },

		};

	}

	/** Runs one step over them. */
	private strew( level: number, step: ComputeStep, bindings: Bindings, box: { at: Vec; end: Vec; cell: number; ratio?: number } ): void {

		const those = this.gather( level, box );
		those.run( step, bindings );
		those.done();

	}

	/** Empties so many of the numbers that are counted in. */
	private clear( numbers: number ): void {

		this.kit.submit( 'clear', ( encoder ) => encoder.clearBuffer( this.scratch, 0, numbers * 4 ) );

	}

	/** Runs a step over a level, `what` of its numbers bound by the name `name`; `size`: cells or probes across, four to a group. */
	private level( label: string, step: ComputeStep, name: string, what: ArrayBufferView, bindings: Bindings, [ x, y, z ]: Vec ): void {

		const own = this.kit.uniform( label, what );
		this.kit.computing( label, ( pass ) => step.run( pass, { ...bindings, [ name ]: own }, x, y, z ) );
		own.destroy();

	}

	/** Puts all that stands there into the cells, anew. */
	fill(): void {

		this.windows.forEach( ( one, level ) => {

			one.empty();
			for ( let box = one.next( true ); box; box = one.next( true ) ) {

				for ( const step of this.fillIn( level, box ) ) step();
				one.take();

			}

		} );
		this.tell();

	}

	/** What is to be done, in this order, to put what stands in some of a level's cells into them; what they held is forgotten. Each costs about the same. */
	private fillIn( level: number, { from, to }: Box ): ( () => void )[] {

		const all: ( () => void )[] = [], { steps, stuff, scratch, cover, filled, levels: volume } = this, { low, cell } = this.windows[ level ], many = to.map( ( t, a ) => t - from[ a ] ), first = from.map( ( f, a ) => f - low[ a ] );
		/** The box in pieces of no more than so many cells, halved where it is longest; each: where it begins in the box, and how many cells it has each way. */
		const pieces = ( most: number, run: ( o: number[], size: number[], at: Vec, end: Vec ) => void ) => {

			const tile = [ ...many ];
			while ( tile[ 0 ] * tile[ 1 ] * tile[ 2 ] > most ) {

				const longest = tile.indexOf( Math.max( ...tile ) );
				tile[ longest ] = Math.ceil( tile[ longest ] / 2 );

			}
			const [ X, Y, Z ] = many.map( ( m, a ) => Math.ceil( m / tile[ a ] ) );
			for ( let i = 0; i < X * Y * Z; i ++ ) {

				const o = [ i % X, Math.floor( i / X ) % Y, Math.floor( i / X / Y ) ].map( ( n, a ) => n * tile[ a ] ), size = many.map( ( m, a ) => Math.min( tile[ a ], m - o[ a ] ) ), at = from.map( ( f, a ) => ( f + o[ a ] ) * cell ) as unknown as Vec;
				run( o, size, at, at.map( ( v, a ) => v + size[ a ] * cell ) as unknown as Vec );

			}

		};
		const which = ( ratio: number, o: number[], size: number[] ) => new Uint32Array( [ level, ratio, 0, 0, ...o.map( ( v, a ) => v + first[ a ] ), 0, ...size, 0 ] ), groups = ( size: number[] ) => size.map( ( v ) => Math.ceil( v / 4 ) ) as unknown as Vec;
		// (so fine that the gaps between leaves are seen, as far as eight to a cell go)
		const ratio = Math.min( 8, Math.max( 2, 2 ** Math.round( Math.log2( cell / GAP ) ) ) );
		pieces( COUNTED / ratio ** 3, ( o, size, at, end ) => all.push( () => {

			if ( at[ 1 ] <= stuff.bounds.hi[ 1 ] && end[ 1 ] >= stuff.floor[ 0 ] - cell ) this.strew( level, steps.splat, { cover, filled }, { at, end, cell: cell / ratio, ratio } );
			this.level( 'settle', steps.settle, 'which', which( ratio, o, size ), { volume, cover, filled, stops: this.stops }, groups( size ) );

		} ) );
		const { size } = this.windows[ level ], block = first.map( ( f, a ) => ( f + ( low[ a ] % size[ a ] + size[ a ] ) % size[ a ] ) / BLOCK ), blocks = many.map( ( m, a ) => Math.ceil( block[ a ] + m / BLOCK ) - Math.floor( block[ a ] ) );
		all.push( () => this.level( 'gaps', steps.gaps, 'asked', new Uint32Array( [ level, 0, 0, 0, ...block.map( Math.floor ), 0, ...blocks, 0 ] ), { ...this.floor.bindings, volume, stops: this.stops, gaps: this.gaps }, groups( blocks ) ) );
		pieces( COUNTED, ( o, size, at, end ) => all.push( () => {

			this.clear( size[ 0 ] * size[ 1 ] * size[ 2 ] * FACES );
			this.strew( level, steps.skin, { sums: scratch }, { at, end, cell } );
			this.level( 'skinned', steps.skinned, 'which', which( 0, o, size ), { volume, sums: scratch, faces: this.faces }, groups( size ) );

		} ) );
		return all;

	}

	/** Lays the mist, or takes it away; `sun`: what shines through it. */
	lay( mist: Mist | null, sun: Beam | null ): void {

		this.misty = mist !== null;
		this.kit.device.queue.writeBuffer( this.mist, 0, Float32Array.from( [ ...( sun?.toward ?? [ 0, 1, 0 ] ), mist?.thick ?? 0, ...( sun?.light ?? [ 0, 0, 0 ] ).map( ( c ) => c * Math.PI ), mist?.top ?? 0, mist?.ahead ?? 0, mist?.far ?? 0, ( mist?.ahead ?? 0 ) * ( 1 + Math.cos( sun?.half ?? DISC ) ) / 2, 0 ] ) );

	}

	/** Says what shines from now on. */
	shine( lit: Lit ): void {

		const { kit } = this, was = this.lit, told = ( label: string, of: Lit[ 'rays' ] ) => kit.filled( label, Float32Array.from( of.flatMap( ( { toward, sky } ) => [ ...toward, 0, ...sky, 0 ] ) ) );
		this.lit = lit;
		this.brightest = lit.brightest;
		if ( lit.asked !== was?.asked ) {

			this.pieces?.destroy();
			this.pieces = told( 'pieces of the sky', lit.asked );

		}
		if ( lit.rays !== was?.rays ) {

			this.rays?.destroy();
			this.rays = told( 'rays', lit.rays );

		}

	}

	/** The probes of some levels ask one level of some directions' maps of the high things whether they see the sky there; `first`: how many directions have been asked before. */
	askSky( maps: Maps, map: number, first: number, which: readonly number[] ): void {

		const { count } = maps.options;
		if ( count % OPEN_EACH > 0 || first + count > OPEN_IN_ALL ) throw new Error( `light: ${ count } directions of the sky after ${ first }` );
		for ( const level of which ) this.level( 'sky past things', this.steps.skyopen, 'ask', new Uint32Array( [ level, count, map, first ] ), { volume: this.levels, taps: this.taps, highMaps: maps.depth, highs: maps.numbers, skyOpen: this.skyOpen }, cellsOf( level ).map( ( c ) => c / 8 ) as unknown as Vec );

	}

	/** Things send nothing any more: a new solve starts. */
	darken(): void {

		const { kit } = this;
		kit.submit( 'darken', ( encoder ) => encoder.clearBuffer( this.glow ) );
		kit.device.queue.writeTexture( { texture: this.floorGlow }, new Uint8Array( CELLS[ 0 ] * CELLS[ 2 ] * FLOORS * 8 ), { bytesPerRow: CELLS[ 0 ] * 8, rowsPerImage: CELLS[ 2 ] }, [ CELLS[ 0 ], CELLS[ 2 ], FLOORS ] );

	}

	/** Which cells of a level its i-th part has, or one slice of that, by their numbers in the world. */
	part( level: number, i: number, slice: number | null = null ): Box {

		const { low, size } = this.windows[ level ], [ x, y ] = CELLS.map( ( c, a ) => c / PART[ a ] ), at = [ i % x, Math.floor( i / x ) % y, Math.floor( i / x / y ) ];
		const from = low.map( ( l, a ) => l + at[ a ] * PART[ a ] ), to = low.map( ( l, a ) => l + Math.min( size[ a ], ( at[ a ] + 1 ) * PART[ a ] ) );
		if ( slice !== null ) to[ 2 ] = ( from[ 2 ] += slice * PART[ 2 ] / SLICES_OF_A_PART ) + PART[ 2 ] / SLICES_OF_A_PART;
		return { from: from as unknown as Vec, to: to as unknown as Vec };

	}

	/** Light goes one step on in some of a level's cells. `alone`: nothing is asked of what other things send, a solve starts; `still`: these things send nothing at all. */
	pass( level: number, { from, to }: Box, { alone = false, still = false }: { alone?: boolean; still?: boolean } = {} ): void {

		const { kit, steps, stuff, floor, floorStraight, floorGlow, scratch, levels: volume } = this, { beams, skies, near } = this.lit!, { low, cell } = this.windows[ level ];
		const first = from.map( ( f, a ) => f - low[ a ] ), many = to.map( ( t, a ) => t - from[ a ] ), numbers = new Float32Array( 12 ), whole = new Uint32Array( numbers.buffer );
		whole.set( [ level, 0, 0, 0, ...first, 0, ...many, 0 ] );
		numbers[ 1 ] = this.brightest;
		const part = kit.uniform( 'some cells', numbers ), lights = { ...this.bindings, ...beams.bindings, ...skies }, make = ( label: string, ...code: string[] ) => kit.compute( label, [ common, volume_, ...code ] );
		const groups = ( each: number, up = true ): Vec => [ Math.ceil( many[ 0 ] / each ), up ? Math.ceil( many[ 1 ] / each ) : Math.ceil( many[ 2 ] / each ), up ? Math.ceil( many[ 2 ] / each ) : 1 ];
		const run = ( label: string, step: ComputeStep, bindings: Bindings, size: Vec ) => kit.computing( label, ( pass ) => step.run( pass, { ...bindings, part }, ...size ) );
		// (built once for each kind of beam: Gpu.ts)
		if ( this.misty ) run( 'the sun the mist sees', make( 'the sun the mist sees', levels, mistCode, STILL.code, beams.code, misty ), { ...lights, sunMist: this.sunMist }, groups( 8 ) );
		this.clear( many[ 0 ] * many[ 1 ] * many[ 2 ] * SENT );
		if ( ! still ) {

			const box = { at: from.map( ( v ) => v * cell ) as unknown as Vec, end: to.map( ( v ) => v * cell ) as unknown as Vec, cell }, given = this.gather( level, box );
			given.run( make( 'light straight on things', points, send, levels, mistCode, STILL.code, beams.code, sky, straight ), { ...lights, sums: scratch } );
			for ( const { any, code, bindings } of near ) if ( any ) given.run( make( 'light from near by on things', levels, floorCode, points, send, this.sway.code, mistCode, code, lampthings ), { ...this.bindings, ...this.cells, ...bindings, ...this.sway.bindings, sums: scratch } );
			if ( ! alone ) given.run( steps.bounced, { ...this.bindings, sums: scratch } );
			given.done();

		}
		run( 'glow', steps.glow, { volume, sums: scratch, glow: this.glow }, groups( 4 ) );
		// (a slab that comes in from above or below brings no ground that was not there)
		if ( many[ 0 ] * many[ 2 ] < CELLS[ 0 ] * CELLS[ 2 ] ) {

			const patch = ( layer: number ): GpuBuffer => {

				const said = Float32Array.from( [ from[ 0 ] * cell, from[ 2 ] * cell, cell, 0, ...( 'half' in stuff.soil ? [ 1, 1, 1 ] : stuff.soil ), 0, 0, 0, 0, 0, 'half' in stuff.soil ? stuff.soil.half : 1, 0, 0, 0 ] );
				new Uint32Array( said.buffer ).set( [ layer ], 3 );
				new Uint32Array( said.buffer ).set( [ level, first[ 0 ], first[ 2 ], many[ 0 ], many[ 2 ] ], 7 );
				return kit.uniform( 'some ground', said );

			}, ground = ( label: string, step: ComputeStep, layer: number, bindings: Bindings ) => {

				const here = patch( layer );
				kit.computing( label, ( pass ) => step.run( pass, { ...bindings, ...this.soil, here }, ...groups( 8, false ) ) );
				here.destroy();

			};
			ground( 'light straight on the ground', make( 'light straight on the ground', levels, mistCode, floorCode, STILL.code, beams.code, sky, soil, floorlit ), level, { ...floor.bindings, ...lights, straight: floorStraight } );
			near.forEach( ( { code, bindings }, i ) => ground( 'light from near by on the ground', make( 'light from near by on the ground', levels, floorCode, mistCode, code, soil, lampfloor ), LEVELS * ( i + 1 ) + level, { ...this.bindings, ...this.cells, ...bindings, straight: floorStraight } ) );
			if ( ! still ) ground( 'glow of the ground', steps.floorglow, level, { ...this.bindings, ...floor.bindings, straight: floorStraight, floorGlow } );
			if ( level === this.all.length - 1 && ! still ) {

				const layers = ( at: number, count: number ) => ( { texture: floorGlow, view: floorGlow.createView( { dimension: '2d-array', baseArrayLayer: at, arrayLayerCount: count } ) } );
				for ( let i = 0; i < FLOORS - LEVELS; i ++ ) this.level( 'glow of the ground, blended', steps.floorfar, 'wide', new Uint32Array( [ i, 2 ** i, 0, 0 ] ), { volume, levelGlow: layers( 0, LEVELS ), farGlow: layers( LEVELS, FLOORS - LEVELS ) }, [ CELLS[ 0 ] / 8, CELLS[ 2 ] / 8, 1 ] );

			}

		}
		run( 'the sky probes see', steps.skypast, { volume, mist: this.mist, pieces: this.pieces!, skyOpen: this.skyOpen, skyPast: this.skyPast }, groups( 8 ) );
		if ( this.misty ) run( 'the light of the mist', steps.fog, { volume, probes: this.probes, sunMist: this.sunMist, mistGlow: this.mistGlow }, groups( 8 ) );
		run( 'march', steps.march, { ...this.cells, volume, mist: this.mist, rays: this.rays!, skyPast: this.skyPast, probes: this.probes, leans: this.leans, sunMist: this.sunMist }, groups( 8 ) );
		part.destroy();

	}

	destroy(): void {

		for ( const one of [ this.probes, this.leans, this.levels, this.stops, this.gaps, this.faces, this.scratch, this.cover, this.filled, this.glow, this.skyOpen, this.skyPast, this.mist, this.sunMist, this.mistGlow, this.floorStraight, this.floorGlow, this.white, this.pieces, this.rays ] ) one?.destroy();

	}

}
