// The light between things (volume.wgsl): what stands in the cells round the camera, how bright each
// of their sides is, and what the probes among them see.
//
// The order of a solve (Light.ts keeps it): `stand`, `fill` and `askSky` (which directions of the sky are
// seen past the crowns) when something else stands there; then `lay` (the mist), `seeSky`, `darken`,
// `light` (what falls straight from the sun, the sky and lamps), a still `pass`, then `pass` as many
// times as light is to go on from thing to thing. Light that follows the last, a moment later, goes on
// from there without `darken`.
import { BUFFER, TEXTURE, type Bindings, type ComputeStep, type GpuBuffer, type GpuTexture, type Kit } from './Gpu.ts';
import { DISC, halfFit, type Vec } from './Directions.ts';
import { Floor } from './Floor.ts';
import { STILL, type Casters, type Maps, type Plane, type Sway } from './Maps.ts';
import type { Beam, Beams } from './Sunlight.ts';
import common from './common.wgsl?raw';
import volume from './volume.wgsl?raw';
import levels from './levels.wgsl?raw';
import floor from './floor.wgsl?raw';
import walk from './walk.wgsl?raw';
import sky from './sky.wgsl?raw';
import probes from './probes.wgsl?raw';
import points from './points.wgsl?raw';
import send from './send.wgsl?raw';
import splat from './splat.wgsl?raw';
import settle from './settle.wgsl?raw';
import skin from './skin.wgsl?raw';
import skinned from './skinned.wgsl?raw';
import straight from './straight.wgsl?raw';
import sent from './sent.wgsl?raw';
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

export const CELLS: Vec = [ 128, 64, 128 ];
const PROBES: Vec = [ 64, 32, 64 ];
const LEVELS = 4, FLOORS = 7, PARTS = 6, TERMS = 9, STRIDE = 256, FIT = halfFit();
/** Numbers to a cell: what is counted of it at a time (splat, skin, straight), and its light and its faces packed (volume.wgsl). */
const COUNTS = 27, LIGHT_WORDS = 7, FACE_WORDS = 3;
/** Directions of the sky a probe keeps in one number (skyopen.wgsl). */
const OPEN_EACH = 8, OPEN = 32;
/** How wide the gaps in a crown are that light comes through, metres. */
const GAP = 0.1;

/** Points of one thing, for so many copies of it standing one after another in the list's buffer. */
export interface Strewn { firstPoint: number; points: number; firstRow: number; rows: number; material: number }

/** What a volume is filled with: things that cast shade, with points strewn evenly over them. */
export interface Stuff<List extends { instances: GpuBuffer } = { instances: GpuBuffer }> extends Casters<List> {
	/** eight numbers each (points.wgsl `Strewn`) */
	readonly points: GpuBuffer;
	/** the colour of the ground, which has no points: it is a map of heights (Floor.ts) */
	readonly soil: Vec;
	/** the heights of its lowest and its highest spot */
	readonly floor: readonly [ lo: number, hi: number ];
	strewn( list: List ): Strewn[];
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

export interface PassOptions {
	/** toward the ray, and what its piece of the sky brings to a card that faces it */
	rays: readonly { toward: Vec; sky: Vec }[];
	/** things send nothing: only the sky arrives */
	still?: boolean;
}

export class Volume {

	readonly probes: GpuTexture;
	readonly levels: GpuBuffer;
	/** the bindings a shader reads the probes with (probes.wgsl) */
	readonly bindings: Bindings;
	/** and those it walks through the cells with (walk.wgsl) */
	readonly cells: Bindings;
	/** how high the ground is (floor.wgsl) */
	readonly ground: Bindings;
	private readonly corners: { at: Vec; cell: number }[] = [];
	private brightest = 1;
	private readonly stops: GpuTexture;
	private readonly faces: GpuBuffer;
	private readonly scratch: GpuBuffer;
	private readonly straight: GpuBuffer;
	private readonly glow: GpuBuffer;
	private readonly skyOpen: GpuBuffer;
	private readonly skyPast: GpuBuffer;
	private readonly sway: Sway;
	private readonly floor: Floor;
	private readonly floorStraight: GpuTexture;
	private readonly floorGlow: GpuTexture;
	private readonly steps: Record<'splat' | 'settle' | 'skin' | 'skinned' | 'sent' | 'bounced' | 'glow' | 'floorglow' | 'floorfar' | 'march' | 'skyopen' | 'skypast' | 'fog', ComputeStep>;
	private readonly fit: GpuBuffer;
	private readonly mist: GpuBuffer;
	private readonly sunMist: GpuTexture;
	private readonly mistGlow: GpuTexture;
	private misty = false;
	private readonly taps;

	constructor( private readonly kit: Kit, private readonly stuff: Stuff ) {

		const cells = CELLS[ 0 ] * CELLS[ 1 ] * CELLS[ 2 ], count = PROBES[ 0 ] * PROBES[ 1 ] * PROBES[ 2 ], usage = TEXTURE.SAMPLED | TEXTURE.STORAGE;
		const flat = ( label: string, layers: number ) => kit.texture( label, 'rgba16float', [ CELLS[ 0 ], CELLS[ 2 ], layers ], usage | TEXTURE.COPY_DST );
		this.stops = kit.texture( 'cells, what they stop', 'rgba16float', [ CELLS[ 0 ], CELLS[ 1 ], CELLS[ 2 ] * LEVELS * 2 ], usage, '3d' );
		this.probes = kit.texture( 'probes', 'rgba16float', [ PROBES[ 0 ] * PARTS, PROBES[ 1 ] * LEVELS, PROBES[ 2 ] * TERMS ], usage, '3d' );
		this.levels = kit.uniform( 'volume', new Float32Array( LEVELS * 4 ) );
		this.faces = kit.buffer( 'cells, the way they face', cells * LEVELS * FACE_WORDS * 4 );
		this.scratch = kit.buffer( 'cells being counted', cells * COUNTS * 4 );
		this.straight = kit.buffer( 'cells, lit straight', cells * LEVELS * LIGHT_WORDS * 4 );
		this.glow = kit.buffer( 'cells, their light', cells * LEVELS * LIGHT_WORDS * 4 );
		this.skyOpen = kit.buffer( 'probes, the directions they see', count * LEVELS * OPEN * 4 );
		this.skyPast = kit.buffer( 'probes, the sky they see', count * LEVELS * TERMS * 16 );
		this.sway = stuff.sway ?? STILL;
		this.floor = new Floor( kit, stuff, 64, stuff.floor[ 1 ] );
		this.floorStraight = flat( 'the ground, lit straight', LEVELS * 3 );
		this.floorGlow = flat( 'the ground, its light', FLOORS );
		this.fit = kit.uniform( 'half fit', new Float32Array( 84 ).map( ( _, i, all ) => i < 81 ? FIT[ i ] : all[ i ] ) );
		this.taps = kit.sampler( 'probe taps', false );
		this.mist = kit.uniform( 'mist', new Float32Array( 12 ) );
		this.sunMist = kit.texture( 'the sun the mist sees', 'r32float', [ PROBES[ 0 ], PROBES[ 1 ], PROBES[ 2 ] * LEVELS ], usage, '3d' );
		this.mistGlow = kit.texture( 'the light of the mist', 'rgba16float', [ PROBES[ 0 ], PROBES[ 1 ], PROBES[ 2 ] * LEVELS ], usage, '3d' );
		this.bindings = { volume: this.levels, mist: this.mist, probes: this.probes, blend: kit.sampler( 'probes blend', true ) };
		this.ground = this.floor.bindings;
		this.cells = { ...this.floor.bindings, stops: this.stops, faces: this.faces, glow: this.glow, floorGlow: this.floorGlow, mistGlow: this.mistGlow };
		const step = ( label: string, ...code: string[] ) => kit.compute( label, common + volume + code.join( '\n' ) );
		this.steps = {
			splat: step( 'splat', points, splat ), settle: step( 'settle', settle ), skin: step( 'skin', points, skin ), skinned: step( 'skinned', skinned ),
			sent: step( 'light things send', sent ),
			bounced: step( 'light from things', points, send, levels, probes, bounced ), glow: step( 'glow', glow ), floorglow: step( 'glow of the ground', levels, floor, probes, floorglow ), floorfar: step( 'glow of the ground, blended', floorfar ), march: step( 'march', levels, floor, mistCode, walk, march ), skyopen: step( 'sky past things', levels, skyopen ), skypast: step( 'the sky probes see', levels, mistCode, skypast ),
			fog: step( 'the light of the mist', fog ),
		};

	}

	/** Stands the levels round a place on the ground; `cell`: the size of the finest cells, metres. */
	stand( middle: Vec, cell: number ): void {

		this.corners.length = 0;
		for ( let level = 0; level < LEVELS; level ++ ) {

			// (moved by whole probes only, so that nothing changes while the camera glides)
			const size = cell * 2 ** level, down: Vec = [ CELLS[ 0 ] / 2, CELLS[ 1 ] / 8, CELLS[ 2 ] / 2 ];
			this.corners.push( { cell: size, at: middle.map( ( m, a ) => ( Math.floor( m / ( 2 * size ) + 0.5 ) * 2 - down[ a ] ) * size ) as unknown as Vec } );

		}
		this.kit.device.queue.writeBuffer( this.levels, 0, Float32Array.from( this.corners.flatMap( ( c ) => [ ...c.at, c.cell ] ) ) );
		this.floor.draw( middle );

	}

	/** Runs a step over all points that lie in a level, or in a box of as many finer cells within it (points.wgsl). */
	private strew( label: string, level: number, step: ComputeStep, bindings: Bindings, { at, cell } = this.corners[ level ] ): void {

		const { kit, stuff } = this, hi = at.map( ( a, i ) => a + CELLS[ i ] * cell );
		const planes = [ 0, 1, 2 ].flatMap( ( a ): Plane[] => [ [ + ( a === 0 ), + ( a === 1 ), + ( a === 2 ), - at[ a ] ], [ - ( a === 0 ), - ( a === 1 ), - ( a === 2 ), hi[ a ] ] ] );
		const list = stuff.list( label, planes, [ 'low', 'high' ] ), sets = stuff.strewn( list ), numbers = Float32Array.from( [ ...at, cell, this.brightest, 0, 0, 0 ] );
		new Uint32Array( numbers.buffer )[ 5 ] = level;
		const box = kit.uniform( 'box', numbers );
		const packed = new Uint32Array( Math.max( 1, sets.length ) * STRIDE / 4 ), across = sets.map( ( s ) => Math.min( 65535, Math.ceil( s.points * s.rows / 256 ) ) );
		sets.forEach( ( s, i ) => packed.set( [ s.firstPoint, s.points, s.firstRow, s.rows, s.material, across[ i ] ], i * STRIDE / 4 ) );
		const each = kit.uniform( 'sets', packed );
		kit.computing( label, ( pass ) => sets.forEach( ( s, i ) => {

			step.run( pass, { ...bindings, box, one: { buffer: each, offset: i * STRIDE, size: 32 }, points: stuff.points, rows: list.instances, materials: stuff.materials }, across[ i ], Math.ceil( s.points * s.rows / 256 / across[ i ] ) );

		} ) );
		for ( const b of [ list.instances, each, box ] ) b.destroy();

	}

	private clear(): void {

		this.kit.submit( 'clear', ( encoder ) => encoder.clearBuffer( this.scratch ) );

	}

	/** Runs a step over a level, `what` of its numbers bound by the name `name`; `size`: cells or probes across, four to a group. */
	private level( label: string, step: ComputeStep, name: string, what: ArrayBufferView, bindings: Bindings, [ x, y, z ]: Vec ): void {

		const own = this.kit.uniform( label, what );
		this.kit.computing( label, ( pass ) => step.run( pass, { ...bindings, [ name ]: own }, x, y, z ) );
		own.destroy();

	}

	/** What the ground's steps are told of a level (floorlit.wgsl `Patch`); `layer`: where a map of it is laid. */
	private patch( level: number, layer = level ): Float32Array {

		const { at, cell } = this.corners[ level ], numbers = Float32Array.from( [ ...at, cell, ...this.stuff.soil, 0 ] );
		new Uint32Array( numbers.buffer )[ 7 ] = layer;
		return numbers;

	}

	/** Puts what stands there into the cells. */
	fill(): void {

		const { steps, stuff } = this;
		this.corners.forEach( ( { at, cell }, level ) => {

			// (so fine that the gaps between leaves are seen, as far as eight to a cell go)
			const ratio = Math.min( 8, Math.max( 2, 2 ** Math.round( Math.log2( cell / GAP ) ) ) ), fine = cell / ratio;
			for ( let part = 0; part < ratio ** 3; part ++ ) {

				const o: Vec = [ part % ratio, Math.floor( part / ratio ) % ratio, Math.floor( part / ratio ** 2 ) ], corner = at.map( ( a, i ) => a + o[ i ] * CELLS[ i ] * fine ) as unknown as Vec;
				if ( corner[ 1 ] > stuff.bounds.hi[ 1 ] || corner[ 1 ] + CELLS[ 1 ] * fine < stuff.floor[ 0 ] - cell ) continue;
				this.clear();
				this.strew( 'splat', level, steps.splat, { cover: this.scratch }, { at: corner, cell: fine } );
				this.level( 'settle', steps.settle, 'which', new Uint32Array( [ level, ratio, 0, 0, ...o, 0 ] ), { cover: this.scratch, stops: this.stops }, CELLS.map( ( c ) => c / ratio / 4 ) as unknown as Vec );

			}
			this.clear();
			this.strew( 'skin', level, steps.skin, { sums: this.scratch } );
			this.level( 'skinned', steps.skinned, 'level', new Uint32Array( [ level, 0, 0, 0 ] ), { sums: this.scratch, faces: this.faces }, CELLS.map( ( c ) => c / 4 ) as unknown as Vec );

		} );

	}

	/** A level's number and the brightest light, as sent.wgsl and glow.wgsl read them. */
	private which( level: number ): Uint32Array {

		const which = new Uint32Array( [ level, 0, 0, 0 ] );
		new Float32Array( which.buffer )[ 1 ] = this.brightest;
		return which;

	}

	/** Lays the mist, or takes it away; `sun`: what shines through it. */
	lay( mist: Mist | null, sun: Beam | null ): void {

		this.misty = mist !== null;
		this.kit.device.queue.writeBuffer( this.mist, 0, Float32Array.from( [ ...( sun?.toward ?? [ 0, 1, 0 ] ), mist?.thick ?? 0, ...( sun?.light ?? [ 0, 0, 0 ] ).map( ( c ) => c * Math.PI ), mist?.top ?? 0, mist?.ahead ?? 0, mist?.far ?? 0, ( mist?.ahead ?? 0 ) * ( 1 + Math.cos( sun?.half ?? DISC ) ) / 2, 0 ] ) );

	}

	/** The light that falls straight on things and on the ground; `beams` and `skies`: what the sun and the sky are asked with; `near`: what shines from near by, two of them; `brightest`: the most any of all brings to a card that faces it. */
	light( beams: Beams, skies: Bindings, near: readonly Near[], brightest: number ): void {

		const { kit, steps } = this, lights = { ...this.bindings, ...beams.bindings, ...skies }, step = ( label: string, ...code: string[] ) => kit.compute( label, common + volume + code.join( '\n' ) );
		// (built once for each kind of beam: Gpu.ts)
		const straightly = step( 'light straight on things', points, send, this.sway.code, levels, mistCode, beams.code, sky, straight ), flatly = step( 'light straight on the ground', levels, mistCode, floor, beams.code, sky, floorlit ), airily = step( 'the sun the mist sees', levels, mistCode, beams.code, misty );
		const nearly = near.map( ( { any, code, bindings } ) => ( { any, bindings: { ...this.bindings, ...this.cells, ...bindings }, things: step( 'light from near by on things', levels, floor, points, send, this.sway.code, mistCode, code, lampthings ), ground: step( 'light from near by on the ground', levels, floor, mistCode, code, lampfloor ) } ) );
		this.brightest = brightest;
		if ( this.misty ) for ( let level = 0; level < LEVELS; level ++ ) this.level( 'the sun the mist sees', airily, 'which', new Uint32Array( [ level, 0, 0, 0 ] ), { ...lights, sunMist: this.sunMist }, PROBES.map( ( c ) => c / 4 ) as unknown as Vec );
		this.corners.forEach( ( _, level ) => {

			this.clear();
			this.strew( 'light straight on things', level, straightly, { ...lights, ...this.sway.bindings, sums: this.scratch } );
			for ( const { any, things, bindings } of nearly ) if ( any ) this.strew( 'light from near by on things', level, things, { ...bindings, ...this.sway.bindings, sums: this.scratch } );
			this.level( 'light things send', steps.sent, 'which', this.which( level ), { sums: this.scratch, straight: this.straight }, CELLS.map( ( c ) => c / 4 ) as unknown as Vec );
			this.level( 'light straight on the ground', flatly, 'here', this.patch( level ), { ...this.floor.bindings, ...lights, straight: this.floorStraight }, [ CELLS[ 0 ] / 8, CELLS[ 2 ] / 8, 1 ] );
			nearly.forEach( ( { ground, bindings }, i ) => this.level( 'light from near by on the ground', ground, 'here', this.patch( level, LEVELS * ( i + 1 ) + level ), { ...bindings, straight: this.floorStraight }, [ CELLS[ 0 ] / 8, CELLS[ 2 ] / 8, 1 ] ) );

		} );

	}

	/** Every probe asks some directions' maps of the high things whether it sees the sky there; `first`: how many directions have been asked before. */
	askSky( maps: Maps, first: number ): void {

		const { count, reaches } = maps.options;
		if ( count % OPEN_EACH > 0 || first + count > OPEN * OPEN_EACH ) throw new Error( `light: ${ count } directions of the sky after ${ first }` );
		for ( let level = 0; level < LEVELS; level ++ ) this.level( 'sky past things', this.steps.skyopen, 'ask', new Uint32Array( [ level, count, reaches.length, first ] ), { volume: this.levels, taps: this.taps, highMaps: maps.depth, highs: maps.numbers, skyOpen: this.skyOpen }, PROBES.map( ( c ) => c / 4 ) as unknown as Vec );

	}

	/** How bright the sky is that they see: its directions in the order they were asked, and what each one's piece brings to a card that faces it. */
	seeSky( directions: readonly Vec[], shares: readonly Vec[] ): void {

		const pieces = this.kit.filled( 'pieces of the sky', Float32Array.from( directions.flatMap( ( d, i ) => [ ...d, 0, ...shares[ i ], 0 ] ) ) );
		for ( let level = 0; level < LEVELS; level ++ ) this.level( 'the sky probes see', this.steps.skypast, 'how', new Uint32Array( [ level, directions.length, 0, 0 ] ), { volume: this.levels, mist: this.mist, pieces, skyOpen: this.skyOpen, skyPast: this.skyPast }, PROBES.map( ( c ) => c / 4 ) as unknown as Vec );
		pieces.destroy();

	}

	/** Things send nothing any more: a new solve starts. */
	darken(): void {

		const { kit } = this;
		kit.submit( 'darken', ( encoder ) => encoder.clearBuffer( this.glow ) );
		kit.device.queue.writeTexture( { texture: this.floorGlow }, new Uint8Array( CELLS[ 0 ] * CELLS[ 2 ] * FLOORS * 8 ), { bytesPerRow: CELLS[ 0 ] * 8, rowsPerImage: CELLS[ 2 ] }, [ CELLS[ 0 ], CELLS[ 2 ], FLOORS ] );

	}

	/** Things and the ground take what the probes know, and send it on. */
	private spread(): void {

		const { steps, floorGlow } = this;
		for ( let level = 0; level < LEVELS; level ++ ) {

			this.clear();
			this.strew( 'light from things', level, steps.bounced, { ...this.bindings, sums: this.scratch } );
			this.level( 'glow', steps.glow, 'which', this.which( level ), { sums: this.scratch, straight: this.straight, glow: this.glow }, CELLS.map( ( c ) => c / 4 ) as unknown as Vec );
			this.level( 'glow of the ground', steps.floorglow, 'here', this.patch( level ), { ...this.bindings, ...this.floor.bindings, straight: this.floorStraight, floorGlow }, [ CELLS[ 0 ] / 8, CELLS[ 2 ] / 8, 1 ] );

		}
		const layers = ( from: number, count: number ) => ( { texture: floorGlow, view: floorGlow.createView( { dimension: '2d-array', baseArrayLayer: from, arrayLayerCount: count } ) } );
		for ( let i = 0; i < FLOORS - LEVELS; i ++ ) this.level( 'glow of the ground, blended', steps.floorfar, 'wide', new Uint32Array( [ i, 2 ** i, 0, 0 ] ), { levelGlow: layers( 0, LEVELS ), farGlow: layers( LEVELS, FLOORS - LEVELS ) }, [ CELLS[ 0 ] / 8, CELLS[ 2 ] / 8, 1 ] );

	}

	/** Light goes one step on: things take what the probes know, the probes look at them. */
	pass( { rays, still = false }: PassOptions ): void {

		const { kit, steps } = this, list = kit.filled( 'rays', Float32Array.from( rays.flatMap( ( r ) => [ ...r.toward, 0, ...r.sky, 0 ] ) ), BUFFER.STORAGE | BUFFER.COPY_DST );
		if ( ! still ) this.spread();
		if ( this.misty ) for ( let level = 0; level < LEVELS; level ++ ) this.level( 'the light of the mist', steps.fog, 'which', new Uint32Array( [ level, 0, 0, 0 ] ), { probes: this.probes, sunMist: this.sunMist, mistGlow: this.mistGlow }, PROBES.map( ( c ) => c / 4 ) as unknown as Vec );
		for ( let level = 0; level < LEVELS; level ++ ) {

			// (a cell is half as wide as the gap between two rays that far off)
			const data = new Uint32Array( [ level, rays.length, 0, 0 ] );
			new Float32Array( data.buffer )[ 2 ] = 0.5 * Math.sqrt( 4 * Math.PI / rays.length );
			this.level( 'march', steps.march, 'how', data, { ...this.cells, volume: this.levels, mist: this.mist, rays: list, skyPast: this.skyPast, probes: this.probes, sunMist: this.sunMist, fit: this.fit }, PROBES.map( ( c ) => c / 4 ) as unknown as Vec );

		}
		list.destroy();

	}

	destroy(): void {

		for ( const one of [ this.probes, this.levels, this.stops, this.faces, this.scratch, this.straight, this.glow, this.skyOpen, this.skyPast, this.fit, this.mist, this.sunMist, this.mistGlow, this.floor, this.floorStraight, this.floorGlow ] ) one.destroy();

	}

}
