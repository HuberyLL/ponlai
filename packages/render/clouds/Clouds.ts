// The clouds on the graphics card: their light in nets of cells, and the look through their own shapes.
//
// `set` takes what is up. `light` sets it into the nets (fill.wgsl) and finds what of the lamp comes
// through to every cell; `follow` finds the light inside the clouds, a few paths more each time it is
// called (glow.wgsl); `look` makes a picture of them (look.wgsl). A stroke of lightning is a light of its
// own beside that (`strike`), so that it may flicker while nothing else is worked out anew. All light is
// in the units that the clear sky was given.
import { BUFFER, TEXTURE, type Bindings, type ComputePass, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import type { Book } from './Book.ts';
import type { PageKey } from './BookIndex.ts';
import type { ClearSky } from './ClearSky.ts';
import { ACROSS, BLOCK, FIRST, HIGH, MORE, NETS, RAINS, STRAYS, STRETCHES, blocksOf, looksOf, netsRound, type Above, type Net, type Round, type Span, type View } from './Lists.ts';
import type { Up } from './Roster.ts';
import { shader } from './shaders.ts';
import { heightsOf } from './Slices.ts';
import { eddiesOf, turnsOf, type Turns } from './Tables.ts';

type V2 = readonly [ number, number ];
export type V3 = readonly [ number, number, number ];
/** A moment of a life in the book, whatever its size. */
export type Moment = Omit<PageKey, 'size'>;
/** A cloud set down in the sky. Angles are radians. */
export interface Cloud extends Omit<Up, 'life' | 'page' | 'rise' | 'loose' | 'who'> {
	page: Moment;
	/** the moment after, which tells where it gains and where it gives way */
	next: Moment | null;
	/** how far towards the next */
	mix: number;
	/** how far its edge counts as growing where no moment after tells */
	firm: number;
	/** how far even an edge that grows gives way, 0 to 1 */
	loose?: number;
	/** m that its eddies have risen by now */
	rise?: number;
}
/** A sheet over the whole sky; what its numbers are is told in shape.wgsl. */
export interface Sheet {
	page: Moment;
	turn: number; shift: V2; base: number; wide: number; tall: number; sharp: number; swing: number; patch: number; piece: number; rough: number; eddy: number; seed: number; long: number;
	torn: number; crisp: number; ebb: number; rim: number; steep: number; faint: number; fine: number; foot: number; front: V2;
	/** which air it goes with: 0 the one that carries the clouds, 1 the rows', 2 the ice's */
	air?: 0 | 1 | 2;
	/** m that its damp has gone along it, and that its eddies have risen, by themselves */
	slip?: V2; rise?: number;
	/** m: round which place it thins out by its `ebb`; the origin, if none is told */
	mid?: V2;
	/** how unevenly it ends there; `STRAYS`, if it is not told */
	strays?: number;
	/** by which share of its height it heaps up there at most; 0, if it is not told */
	heaps?: number;
	/** g/m3 more than the page has, at sixteen times */
	soon: readonly number[];
}
/** Rain under a cloud (shower.wgsl). */
export interface Shower { at: V2; lean: V2; base: number; wide: number; thick: number; seed: number; uneven: number; /** it goes along with the eye, but not its shafts */ stays?: boolean }

/** A stroke of lightning: 24 places along it, m, each with the share of the piece after it, and all of the light that it sends one way. */
export interface Flash { bolt: readonly ( readonly number[] )[]; light: V3 }
/** What lights the clouds. */
export interface CloudLight {
	/** where the lamp stands */
	way: V3;
	/** half its breadth, radians, if it is wide */
	half?: number;
	eye: V3;
	/** the share of its light that the sea sends back */
	ground: V3;
	/** 1/m for a gram of cloud in a cubic metre */
	thick?: number;
	/** under a closed sky the light in the clear air is followed as well, up to so many metres; `share`, from 0 to 1: how closed it is */
	under?: { high: number; share: number };
	/** weathers stand side by side: a storm may stand between a place and a low lamp, and yet far from being over it */
	beside?: boolean;
	/** how much of the light comes from all round and not from the lamp, as in the dusk: then it is even over a stretch of cloud, and grains share what they know */
	even?: number;
}

/** A shower as wide as this, m, falls everywhere. */
export const BROAD = 9000;
const WORDS = { cloud: 24, sheet: 50, shower: 10, light: 124, look: 24, net: 8 };
const CELLS = ACROSS * ACROSS * HIGH * NETS, GRAINS = [ ACROSS / 2, ACROSS / 2, HIGH / 2 * NETS ];
const BLOCKS = ( ACROSS / BLOCK ) ** 2 * ( HIGH / BLOCK ) * NETS;
/** A cell of a page as a share of the distance, below which finer ones show nothing more. */
const SEEN = 0.002;
/** How often the light is turned at most on a path that has to find its way out of the clouds, and on one that may end in what is known by then. */
const TURNS_OUT = 600, TURNS_IN = 32;
/** Texels a side of the part of a picture that is looked at in one go, whole tiles of the lists. */
const PART = 64;
/** The card is given to others after about so many ms. */
const TURN = 40;
/** m round a stroke of lightning within which the clouds are lit by it. */
const STRUCK = 9000;
/** How often its light is turned at most: what comes after is faint and even. */
const TURNS_STRUCK = 100;
/** A crowded sky told coarser goes back to finer only when so much of the book would still be free: or it would go to and fro. */
const SPARE = 0.15;
/** A part of a list of blocks may begin at every so many: a binding begins at a multiple of 256 bytes. */
const ALIGNED = 16;

/** How the open sky is counted: so many rows of parts; and m, how far the near round goes and the ring beyond it. */
const ROWS = ACROSS / 16, OPEN = [ 9000, 35000 ];

/** Light found inside the clouds, for every grain of the nets, and what has been told of it so far: from how many paths, in how many passes. */
interface Glow { texture: GpuTexture; sum: GpuBuffer; was: GpuBuffer | null; known: number; passes: number }

/** How open the sky is: what comes down through the clouds of a light that stands overhead, 1 under a clear sky (open.wgsl). It is counted row by row: all at once, or a row in every frame. */
export class Openness {

	private readonly parts: GpuBuffer;
	private readonly numbers: GpuBuffer;
	private row = 0;

	constructor( private readonly kit: Kit, private readonly constants: Record<string, number> = {} ) {

		this.parts = kit.buffer( 'clouds, open', ROWS * ROWS * 16 );
		this.numbers = kit.buffer( 'clouds, open', 16, BUFFER.UNIFORM | BUFFER.COPY_DST );

	}

	/** Counts so many rows anew, on from the last ones. */
	count( pass: ComputePass, cells: Bindings, rows = ROWS, thick = 0.1 ): void {

		const { kit, parts, numbers: R } = this, numbers = new ArrayBuffer( 16 );
		new Float32Array( numbers ).set( [ ...OPEN, thick ] );
		new Uint32Array( numbers )[ 3 ] = this.row;
		kit.device.queue.writeBuffer( R, 0, numbers );
		kit.compute( 'clouds, open', shader( 'open.wgsl' ), 'open_sky', this.constants ).run( pass, { ...cells, R, parts }, ROWS, rows );
		this.row = ( this.row + rows ) % ROWS;

	}

	async told(): Promise<number> {

		const p = new Float32Array( await this.kit.read( this.parts ) ), [ near, n, far, m ] = [ 0, 1, 2, 3 ].map( ( c ) => p.reduce( ( s, v, i ) => i % 4 === c ? s + v : s, 0 ) );
		return Math.max( near / Math.max( n, 1 ), 0.5 * far / Math.max( m, 1 ) );

	}

	destroy(): void {

		[ this.parts, this.numbers ].forEach( ( one ) => one.destroy() );

	}

}

/** One picture with so `much` of another's light added. The caller lets it go. */
export function added( kit: Kit, one: GpuTexture, other: GpuTexture, much: number ): GpuTexture {

	const { width, height } = one, numbers = new Uint32Array( [ width, height, 0, 0 ] ), out = kit.texture( 'clouds, added', 'rgba16float', [ width, height ], TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC );
	new Float32Array( numbers.buffer )[ 2 ] = much;
	const D = kit.uniform( 'clouds, add', numbers );
	kit.computing( 'clouds, add', ( pass ) => kit.compute( 'clouds, add', shader( 'develop.wgsl' ), 'add' ).run( pass, { D, one, other, light_out: out }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) ) );
	D.destroy();
	return out;

}

export class Clouds {

	/** g/m3 in every cell of the nets; g/m2 between a cell and the lamp */
	readonly grams: GpuTexture;
	readonly shade: GpuTexture;
	/** how many grains away from a cloud a grain is (apart.wgsl) */
	private readonly apart: GpuTexture;
	/** the light that comes from beyond the air, but for the moon's (lamp.wgsl, `dome_at`) */
	aglow: GpuTexture | null = null;
	/** m, the cells round the eye */
	finest = 25;
	/** how little the grains of light go by their neighbours: the more paths each has, the better it does without them */
	soft = 4;
	private readonly eddies: GpuTexture;
	private readonly smooth: GpuSampler;
	private readonly around: GpuSampler;
	private readonly dark: GpuTexture;
	private readonly cells: GpuBuffer;
	private readonly ways: GpuBuffer;
	private readonly peak: GpuBuffer;
	private readonly own: Glow;
	/** what the last stroke of lightning lights, and where that light has no other beside it */
	private struck: Glow | null = null;
	private readonly unlit: Bindings;
	private bend: ( Turns & { key: string } ) | null = null;
	private above: Above = { spans: [], layers: [], rain: - 1, showers: 0 };
	private shapes: Bindings = {};
	private nets: readonly Net[] = [];
	private net: GpuBuffer | null = null;
	private todo: { buffer: GpuBuffer; blocks: number; list: Uint32Array } | null = null;
	private lit: CloudLight | null = null;
	private seen = SEEN;
	private spent: { destroy(): void }[] = [];

	constructor( private readonly kit: Kit, private readonly book: Book, private readonly clear: ClearSky ) {

		const cells = TEXTURE.SAMPLED | TEXTURE.COPY_DST;
		this.grams = kit.texture( 'clouds, cells', 'r16float', [ ACROSS, ACROSS, HIGH * NETS ], cells, '3d' );
		this.shade = kit.texture( 'clouds, shade', 'r16float', [ ACROSS, ACROSS, HIGH * NETS ], cells, '3d' );
		this.own = this.glowing( 'clouds, glow' );
		this.unlit = { L: kit.uniform( 'clouds, no lamp', new Float32Array( 17 * 4 ) ), air_light: kit.texture( 'clouds, no light in the air', 'rgba16float', [ 1, 1, 1 ], cells, '3d' ) };
		this.apart = kit.texture( 'clouds, how far apart', 'r32uint', GRAINS, TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		this.dark = kit.texture( 'clouds, no light', 'rgba16float', [ 1, 1 ], cells );
		this.cells = kit.buffer( 'clouds, cells', CELLS * 2 );
		this.ways = kit.buffer( 'clouds, how far apart one way', GRAINS[ 0 ] * GRAINS[ 1 ] * GRAINS[ 2 ] * 4 );
		this.peak = kit.buffer( 'clouds, thickest', BLOCKS * 4 );
		this.smooth = kit.sampler( 'clouds', true, 'repeat' );
		this.around = kit.sampler( 'clouds, around', true, 'repeat', 'repeat' );
		this.eddies = eddiesOf( kit );

	}

	/** Sets down what is up. Its pages come into the book first. */
	async set( clouds: readonly Cloud[], sheets: readonly Sheet[], showers: readonly Shower[] ): Promise<void> {

		const { kit, book } = this, found = ( seen: number ) => {

			const sized = ( page: Moment, wide: number, far: number ): PageKey => {

				let size = 2;
				while ( size > 0 && ( book.written( { ...page, size } )?.cell ?? 0 ) * wide > seen * far ) size --;
				return { ...page, size };

			};
			const up = clouds.flatMap( ( c ) => {

				const page = sized( c.page, c.wide, Math.hypot( ...c.at ) ), file = book.written( page );
				if ( ! file ) return [];
				const next = c.next && book.written( { ...c.next, size: page.size } ) ? { ...c.next, size: page.size } : page;
				return [ { c, page, next, file } ];

			} );
			const over = sheets.map( ( s ) => ( { s, page: sized( s.page, s.wide, s.base ) } ) );
			return { up, over, pages: [ ...up.flatMap( ( { page, next } ) => [ page, next ] ), ...over.map( ( { page } ) => page ) ] };

		};
		// a crowded sky may need more than the book holds: then all of it is a little coarser, and stays so from frame to frame until there is room to spare
		let what = found( this.seen );
		while ( ! book.fits( what.pages ) ) what = found( this.seen *= 1.15 );
		while ( this.seen > SEEN ) {

			const finer = Math.max( this.seen / 1.15, SEEN ), other = found( finer );
			if ( ! book.fits( other.pages, SPARE ) ) break;
			[ this.seen, what ] = [ finer, other ];

		}
		const { up, over, pages } = what;
		book.next();
		await book.bringAll( pages );
		const c = new Float32Array( Math.max( up.length, 1 ) * WORDS.cloud ), cu = new Uint32Array( c.buffer ), s = new Float32Array( Math.max( over.length, 1 ) * WORDS.sheet ), su = new Uint32Array( s.buffer ), r = new Float32Array( Math.max( showers.length, 1 ) * WORDS.shower );
		const spans: Span[] = up.map( ( { c: q, page, next, file }, i ) => {

			c.set( [ ...q.at, 0, Math.cos( q.turn ), Math.sin( q.turn ), q.flip, 0, q.wide, q.tall, q.mix, q.wet, q.rough, q.knob, q.eddy, q.seed, q.crisp, q.torn, q.faint, q.firm, q.rise ?? 0, q.loose ?? 0 ], i * WORDS.cloud );
			cu[ i * WORDS.cloud + 3 ] = book.ask( page );
			cu[ i * WORDS.cloud + 7 ] = book.ask( next );
			const [ x, y, z ] = [ 0, 1, 2 ].map( ( k ) => file.lo[ k ] ), wide = [ 0, 1 ].map( ( k ) => Math.max( Math.abs( file.lo[ k ] ), Math.abs( [ x, y ][ k ] + file.n[ k ] * file.cell ) ) );
			return { entry: i, x: q.at[ 0 ], y: q.at[ 1 ], reach: Math.hypot( ...wide ) * q.wide + 60, low: q.at[ 2 ] + z * q.tall - 60, high: q.at[ 2 ] + ( z + file.n[ 2 ] * file.tall ) * q.tall + 60 };

		} );
		const layers = over.map( ( { s: q, page }, i ) => {

			s.set( [ Math.cos( q.turn ), Math.sin( q.turn ), ...q.shift, q.base, 0, q.wide, q.tall, q.sharp, q.swing, q.patch, q.piece, q.rough, q.eddy, q.seed, q.long, q.torn, q.crisp, q.ebb, q.rim, q.steep, q.faint, q.fine, q.foot, ...q.front, ...q.slip ?? [ 0, 0 ], ...q.mid ?? [ 0, 0 ], q.rise ?? 0, q.strays ?? STRAYS, q.heaps ?? 0, 0, ...q.soon ], i * WORDS.sheet );
			su[ i * WORDS.sheet + 5 ] = book.ask( page );
			return heightsOf( q, book.written( page )! );

		} );
		const broad = showers.filter( ( q ) => q.wide >= BROAD ), top = ( q: Shower ) => q.base + 150;
		[ ...broad, ...showers.filter( ( q ) => q.wide < BROAD ) ].forEach( ( q, i ) => {

			r.set( [ ...q.at, ...q.lean, q.base, q.wide, q.thick, q.seed, q.uneven, q.stays ? 1 : 0 ], i * WORDS.shower );
			// its foot stands aside from where it leaves its cloud
			if ( i >= broad.length ) spans.push( { entry: RAINS + i, x: q.at[ 0 ] + q.lean[ 0 ] * q.base / 2, y: q.at[ 1 ] + q.lean[ 1 ] * q.base / 2, reach: 2 * q.wide + Math.hypot( ...q.lean ) * ( q.base / 2 + 150 ), low: 0, high: top( q ) } );

		} );
		this.above = { spans, layers, rain: Math.max( - 1, ...broad.map( top ) ), showers: broad.length };
		this.let();
		this.shapes = { ...book.bindings, eddies: this.eddies, around: this.around, wraps: this.around, clouds: this.kept( kit.filled( 'clouds, up', c ) ), sheets: this.kept( kit.filled( 'clouds, sheets', s ) ), showers: this.kept( kit.filled( 'clouds, showers', r ) ) };
		this.todo = null;

	}

	/** How many are up, and what of the book they need. */
	get up(): { clouds: number; blocks: number; book: Book[ 'used' ] } {

		return { clouds: this.above.spans.filter( ( s ) => s.entry < RAINS ).length, blocks: this.todo?.blocks ?? 0, book: this.book.used };

	}

	/**
	 * Sets the clouds into the nets round a place, and finds what of the lamp comes through to every cell. The nets ride on the air,
	 * which has `moved` so far, m; so much of the light that was found inside the clouds before still counts: `keep`, from 0 to 1.
	 * `gain`: how much brighter it is in the units of now.
	 */
	async light( lit: CloudLight, round: V2 = [ 0, 0 ], { moved = [ 0, 0 ], keep = 0, gain = 1 }: { moved?: V2; keep?: number; gain?: number } = {} ): Promise<void> {

		const { kit, cells, ways, peak, grams, shade, smooth, around: wraps } = this, half = lit.half ?? 0, key = half.toFixed( 4 );
		if ( this.bend?.key !== key ) {

			this.bend?.texture.destroy();
			this.bend = { key, ...turnsOf( kit, half ) };

		}
		this.lit = lit;
		const before = this.nets;
		this.nets = netsRound( ...round, this.finest, moved );
		this.net = this.kept( kit.uniform( 'clouds, nets', Float32Array.from( this.nets.flatMap( ( n, k ) => [ n.x, n.y, 0, n.cell, n.tall, 0, 0, 0, k + 1, 0, 0, 0 ] ) ) ) );
		const { todo, list, blocks } = blocksOf( this.nets, this.above, lit.under && lit.under.share > 0 ? lit.under.high : - 1 ), buffer = this.kept( kit.filled( 'clouds, blocks', todo.length > 0 ? todo : new Uint32Array( 4 ) ) ), N = this.net;
		const shapes = { ...this.shapes, list: this.kept( kit.filled( 'clouds, in blocks', list.length > 0 ? list : new Uint32Array( 1 ) ) ), N };
		this.todo = { buffer, blocks, list: todo };
		const step = ( name: string, file = 'glow.wgsl' ) => kit.compute( `clouds, ${ name }`, shader( file ), name );
		const laid = ( texture: GpuTexture ) => kit.submit( 'clouds, lay', ( encoder ) => encoder.copyBufferToTexture( { buffer: cells, bytesPerRow: ACROSS * 2, rowsPerImage: ACROSS }, { texture }, [ ACROSS, ACROSS, HIGH * NETS ] ) );
		if ( keep > 0 && before.length > 0 ) {

			this.carry( this.own, before, keep, gain );
			if ( this.struck ) this.carry( this.struck, before, 1, gain );

		} else this.empty( this.own );
		kit.submit( 'clouds, empty', ( encoder ) => encoder.clearBuffer( cells ) );
		await this.inTurns( blocks, 1024, ( at, many ) => kit.computing( 'clouds, fill', ( pass ) => step( 'fill', 'fill.wgsl' ).run( pass, { ...shapes, todo: { buffer, offset: at * 16, size: many * 16 }, cells }, many ) ), ALIGNED );
		laid( grams );
		kit.computing( 'clouds, thickest', ( pass ) => step( 'peaks' ).run( pass, { grams, peak_out: peak }, ACROSS / BLOCK / 4, ACROSS / BLOCK / 4, HIGH / BLOCK * NETS / 4 ) );
		const all = GRAINS.map( ( n ) => n / 4 ) as [ number, number, number ], far = shader( 'apart.wgsl' );
		for ( const [ entry, along, before, after ] of [ [ 'full', 0, ways, cells ], [ 'along', 0, cells, ways ], [ 'along', 1, ways, cells ], [ 'apart', 2, cells, ways ] ] as const ) kit.computing( 'clouds, how far apart', ( pass ) => kit.compute( 'clouds, how far apart', far, entry, { ALONG: along } ).run( pass, { N, grams, smooth_: smooth, before, after, apart_out: this.apart }, ...all ) );
		await this.inTurns( HIGH * NETS / 4, 2, ( at, many ) => kit.computing( 'clouds, hidden', ( pass ) => step( 'hidden' ).run( pass, { N, V: this.numbers( 0, 0, { from: at * 4 } ), wraps, grams, peak, cast_out: cells }, ACROSS / 2 / 4, ACROSS / 8, many ) ) );
		laid( shade );

	}

	/**
	 * Follows more paths from every grain of cloud, `each` at a time, and tells what is known by then. In thick cloud light is turned
	 * hundreds of times before it finds out, so only the first few paths go all the way; the others end in what those found. `out`: all of
	 * them go on till they find out, or till they were turned so often.
	 */
	async follow( times: number, each = 8, out = 0 ): Promise<void> {

		if ( ! this.todo ) throw new Error( 'clouds: nothing lit yet' );
		await this.followed( this.own, this.todo, times, each, undefined, out );

	}

	/**
	 * Finds what the clouds make of a stroke of lightning, and of no other light. `look` then shows it alone, for a picture to add as brightly
	 * as the stroke burns at the time. It lies still in the clouds and rides on with them until the next. `more`: the same stroke again,
	 * so these paths add to what is known of it.
	 */
	async strike( flash: Flash, paths = 64, more = false ): Promise<void> {

		if ( ! this.todo || ! this.lit ) throw new Error( 'clouds: nothing lit yet' );
		const { kit, nets, todo: { list } } = this, mid = [ 0, 1, 2 ].map( ( c ) => flash.bolt.reduce( ( s, p ) => s + p[ c ], 0 ) / flash.bolt.length ), near: number[] = [], glow = this.struck ??= this.glowing( 'clouds, glow of a stroke' );
		for ( let n = 0; n < list.length; n += 4 ) {

			const which = list[ n ], net = nets[ which >>> 24 & 7 ], wide = net.cell * BLOCK, tall = net.tall * BLOCK, off = [ net.x + ( ( which & 255 ) + 0.5 ) * wide, net.y + ( ( which >>> 8 & 255 ) + 0.5 ) * wide, ( ( which >>> 16 & 255 ) + 0.5 ) * tall ].map( ( v, c ) => v - mid[ c ] );
			if ( Math.hypot( ...off ) < STRUCK + wide ) near.push( ...list.subarray( n, n + 4 ) );

		}
		if ( ! more ) this.empty( glow );
		if ( near.length > 0 ) await this.followed( glow, { buffer: this.kept( kit.filled( 'clouds, blocks round a stroke', Uint32Array.from( near ) ) ), blocks: near.length / 4 }, Math.ceil( paths / 8 ), 8, flash );

	}

	private async followed( glow: Glow, { buffer, blocks }: { buffer: GpuBuffer; blocks: number }, times: number, each: number, flash?: Flash, out = 0 ): Promise<void> {

		const { kit, clear, smooth, around: wraps, grams, shade, peak, dark, net: N, bend } = this;
		if ( ! N || ! bend ) throw new Error( 'clouds: nothing lit yet' );
		const step = kit.compute( 'clouds, follow', shader( 'glow.wgsl' ), 'follow', flash ? { ALONE: 1 } : {} );
		for ( let n = 0; n < times; n ++ ) {

			const V = this.numbers( glow.passes ++, each, { ends: glow.known > 0 && out === 0, known: glow.known, flash, out } );
			glow.known += each;
			await this.inTurns( blocks, 512, ( at, many ) => kit.computing( 'clouds, follow', ( pass ) => step.run( pass, { N, V, L: clear.lamps, bend: bend.texture, shade, world: clear.world, aglow: this.aglow ?? dark, smooth_: smooth, wraps, todo: { buffer, offset: at * 16, size: many * 16 }, grams, glow: glow.texture, air_light: clear.light, air_left: clear.left, peak, sum: glow.sum }, many ) ), ALIGNED );
			this.settle( glow, out > 0 ? { SPECK: 1e9 } : {} );

		}

	}

	private glowing( label: string ): Glow {

		return { texture: this.kit.texture( label, 'rgba16float', GRAINS, TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' ), sum: this.kit.buffer( `${ label }, of all paths`, GRAINS[ 0 ] * GRAINS[ 1 ] * GRAINS[ 2 ] * 16 ), was: null, known: 0, passes: 0 };

	}

	private empty( glow: Glow ): void {

		this.kit.submit( 'clouds, empty', ( encoder ) => encoder.clearBuffer( glow.sum ) );
		glow.passes = glow.known = 0;
		// under a closed sky even the first paths ask what light is known: another sky's must not be found there
		this.settle( glow );

	}

	/** Takes what was found over to where the nets are now. `before`: where they were. */
	private carry( glow: Glow, before: readonly Net[], keep: number, gain: number ): void {

		const { kit } = this, C = new Int32Array( 32 );
		glow.was ??= kit.buffer( 'clouds, light of the grains before', glow.sum.size );
		[ glow.sum, glow.was ] = [ glow.was, glow.sum ];
		this.nets.forEach( ( { i, j }, k ) => C.set( [ ( i - before[ k ].i ) * BLOCK / 2, ( j - before[ k ].j ) * BLOCK / 2, before[ k ].i * BLOCK / 2 - ACROSS / 4, before[ k ].j * BLOCK / 2 - ACROSS / 4 ], k * 4 ) );
		new Float32Array( C.buffer ).set( [ keep, gain ], 28 );
		kit.computing( 'clouds, carry', ( pass ) => kit.compute( 'clouds, carry', shader( 'glow.wgsl' ), 'carry' ).run( pass, { N: this.net!, C: this.kept( kit.uniform( 'clouds, carried', C ) ), was: glow.was!, sum: glow.sum }, GRAINS[ 0 ] / 4, GRAINS[ 1 ] / 4, GRAINS[ 2 ] / 4 ) );
		glow.known *= keep;
		this.settle( glow );

	}

	/** Makes the light inside the clouds of what all paths found. */
	private settle( glow: Glow, constants: Record<string, number> = {} ): void {

		// ( a stroke burns for too short a time to follow many paths, and its light is that of a lamp )
		const { kit, net: N, shade, around: wraps } = this, { sum, texture, known } = glow, { under, even = 0 } = this.lit!;
		const H = this.kept( kit.uniform( 'clouds, sharing', new Float32Array( glow === this.struck ? [ 1, 0, 0, 0 ] : [ this.soft, under?.share ?? 0, even, 0 ] ) ) );
		kit.computing( 'clouds, settle', ( pass ) => kit.compute( 'clouds, settle', shader( 'glow.wgsl' ), 'settle', constants ).run( pass, { N: N!, V: this.numbers( 0, 0, { known } ), H, shade, wraps, sum, glow_out: texture }, GRAINS[ 0 ] / 4, GRAINS[ 1 ] / 4, GRAINS[ 2 ] / 4 ) );

	}

	/**
	 * How open the sky is, from 0 to 1: what is left of a light that falls straight down, within nine kilometres of the middle of the
	 * nets; or half of that beyond, if it is more: at the edge of a closed sky the eye already lives by the clear part.
	 */
	async open(): Promise<number> {

		if ( ! this.net ) throw new Error( 'clouds: nothing lit yet' );
		const one = new Openness( this.kit );
		this.kit.computing( 'clouds, open', ( pass ) => one.count( pass, this.cloud, ROWS, this.lit?.thick ) );
		const open = await one.told();
		one.destroy();
		return open;

	}

	/** What a shader needs to ask what of the lamp comes through to a place (lamp.wgsl), and where rain falls. */
	get lamp(): Bindings {

		return { showers: this.shapes.showers, N: this.net!, V: this.numbers( 0, 1 ), L: this.clear.lamps, bend: this.bend!.texture, shade: this.shade, glow: this.own.texture, air_light: this.clear.light, air_left: this.clear.left, world: this.clear.world, aglow: this.aglow ?? this.dark, smooth_: this.smooth, wraps: this.around };

	}

	/** The cells of the nets, for whatever looks through them by itself (nets.wgsl). */
	get cloud(): Bindings {

		return { N: this.net!, grams: this.grams, wraps: this.around };

	}

	/** One picture with so `much` of another's light added. The caller lets it go. */
	add( one: GpuTexture, other: GpuTexture, much: number ): GpuTexture {

		return added( this.kit, one, other, much );

	}

	/** A film's light and distances as textures. */
	develop( film: GpuBuffer, [ wide, high ]: V2 ): { light: GpuTexture; far: GpuTexture } {

		const { kit } = this, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC, light = kit.texture( 'clouds, picture', 'rgba16float', [ wide, high ], usage ), far = kit.texture( 'clouds, distances', 'rgba16float', [ wide, high ], usage );
		kit.computing( 'clouds, develop', ( pass ) => kit.compute( 'clouds, develop', shader( 'develop.wgsl' ), 'develop' ).run( pass, { D: this.kept( kit.uniform( 'clouds, develop', Uint32Array.of( wide, high, 0, 0 ) ) ), film, light_out: light, far_out: far }, Math.ceil( wide / 8 ), Math.ceil( high / 8 ) ) );
		return { light, far };

	}

	/**
	 * A picture: for every texel its light and what is left of what stands behind; then how far the clouds are times what they hide, what they hide, 0, and how often it was looked at.
	 * `struck`: only the light of the last stroke of lightning, as if it burned at full strength. `from`: other looks than those from another number on.
	 */
	async look( view: View | Round, times: number, { fine = 1, air = this.clear as Pick<ClearSky, 'light' | 'left'>, struck = false, from = 0 } = {} ): Promise<GpuBuffer> {

		const { kit, shapes, smooth, shade, clear, bend, net } = this, glow = ( struck ? this.struck ?? this.own : this.own ).texture, [ wide, high ] = view.size, { list, across } = looksOf( view, this.above );
		if ( ! net || ! bend ) throw new Error( 'clouds: nothing lit yet' );
		const film = kit.buffer( 'clouds, film', wide * high * 32 ), ways = kit.filled( 'clouds, in tiles', list ), spent: GpuBuffer[] = [ ways ], V = this.numbers( 0, 1 ), step = kit.compute( 'clouds, look', shader( 'look.wgsl' ), 'look', struck ? { LAMP: 0 } : {} );
		kit.submit( 'clouds, empty', ( encoder ) => encoder.clearBuffer( film ) );
		const bindings = { ...shapes, list: ways, N: net, V, L: clear.lamps, bend: bend.texture, shade, air_light: air.light, air_left: air.left, smooth_: smooth, glow, grams: this.grams, apart: this.apart, film, ...struck ? this.unlit : {} }, columns = Math.ceil( wide / PART ), parts = columns * Math.ceil( high / PART );
		await this.inTurns( times * parts, 8, ( at, many ) => kit.computing( 'clouds, look', ( pass ) => {

			for ( let i = at; i < at + many; i ++ ) {

				const part = i % parts, K = new Float32Array( WORDS.look ), u = new Uint32Array( K.buffer );
				K.set( 'round' in view ? [ 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1 ] : [ ...view.right, 0, ...view.up, 0, ...view.ahead, 0 ] );
				u.set( [ wide, high, part % columns * PART, Math.floor( part / columns ) * PART, across, 1, from + Math.floor( i / parts ) ], 12 );
				K[ 19 ] = fine;
				u[ 20 ] = STRETCHES;
				K.set( [ FIRST, MORE, 0 ], 21 );
				const numbers = kit.uniform( 'clouds, look', K );
				spent.push( numbers );
				step.run( pass, { ...bindings, K: numbers }, PART / 8, PART / 8 );

			}

		} ) );
		spent.forEach( ( b ) => b.destroy() );
		return film;

	}

	destroy(): void {

		this.let();
		for ( const one of [ this.grams, this.shade, this.apart, this.eddies, this.dark, this.cells, this.ways, this.peak, this.bend?.texture, ...[ this.own, this.struck ].flatMap( ( g ) => [ g?.texture, g?.sum, g?.was ] ) ] ) one?.destroy();

	}

	/** The numbers of lamp.wgsl. */
	private numbers( pass: number, each: number, { from = 0, ends = false, known = 0, flash, out = 0 }: { from?: number; ends?: boolean; known?: number; flash?: Flash; out?: number } = {} ): GpuBuffer {

		const { way, half = 0, eye, ground, thick = 0.1, under } = this.lit!, { wide, mean } = this.bend!, f = new Float32Array( WORDS.light ), u = new Uint32Array( f.buffer );
		f.set( [ ...way, half, ...eye, ends ? 1 : 0, ...ground, known, thick, wide, 1 - mean ] );
		u.set( [ ends ? TURNS_IN : flash ? TURNS_STRUCK : out || TURNS_OUT, pass, each, flash ? flash.bolt.length - 1 : 0, from ], 15 );
		if ( flash ) f.set( [ ...flash.light, 0, ...flash.bolt.flat() ], 20 );
		f[ 23 ] = under?.share ?? 0;
		f[ 120 ] = 1;
		return this.kept( this.kit.uniform( 'clouds, light', f ) );

	}

	/** Does a long work part by part, at first `each` parts at once and then as many as the card does in its turn, always a multiple of `whole`. */
	private async inTurns( many: number, each: number, run: ( at: number, many: number ) => void, whole = 1 ): Promise<void> {

		// eslint-disable-next-line ponlai/scene-clock -- how the work is cut up, which changes nothing that it finds
		const now = () => performance.now();
		for ( let at = 0, n = each; at < many; ) {

			const some = Math.min( Math.max( Math.round( n / whole ), 1 ) * whole, many - at ), t0 = now();
			run( at, some );
			await this.kit.device.queue.onSubmittedWorkDone();
			at += some;
			n = some * Math.min( Math.max( TURN / Math.max( now() - t0, 1 ), 0.25 ), 4 );

		}

	}

	private kept<T extends { destroy(): void }>( one: T ): T {

		this.spent.push( one );
		return one;

	}

	private let(): void {

		this.spent.splice( 0 ).forEach( ( one ) => one.destroy() );

	}

}
