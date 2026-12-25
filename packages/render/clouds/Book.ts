// The book of grown clouds on the graphics card, as bricks.wgsl reads it.
//
// A page is one moment of one cloud's life. It is written down in three sizes of cell, and a cloud
// takes the coarsest that still shows all the eye can see of it at its distance. A page comes onto the
// card when a cloud asks for it and goes when its place is needed and none has asked for longest.
import { TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import type { Library, Life } from './Roster.ts';

/** A page in one size of cell, where its file keeps it. */
export interface PageFile { lo: number[]; cell: number; tall: number; n: number[]; many: number[]; at: number; bricks: number; /** how many times as much is written down as there is, 1 if not told */ gain?: number }
interface LivesFile { kind: string; lives: { name: string; k: number; t: number[]; pages: Record<string, PageFile[]> }[] }
/** A run with one cloud, or with a sheet that repeats sideways; `after`: what stands in the same place a moment later. */
interface WholeFile { kind: 'whole' | 'sheet'; t: number[]; pages: Record<string, PageFile[]>; after?: Record<string, PageFile[]> }
export interface BookFile { low: number; high: number; runs: Record<string, LivesFile | WholeFile> }
/** Reads a part of a run's file for one size of cell. */
export type ReadBook = ( file: string, from: number, size: number ) => Promise<ArrayBuffer>;

export interface PageKey { run: string; /** which life of the run, none if it has one cloud */ life?: number; t: number; after?: boolean; size: number }
interface Page { slot: number; file: PageFile; bricks: number[]; at: number; words: number; asked: number; ready: boolean }

const BRICK = 16;
export const SIZES = 3;
/** Whole numbers of 16 bits that say which brick, and how many pages at most. */
const WORDS = 1 << 22, PAGES = 8192, PAGE_BYTES = 64;
/** Pages on their way at the same time: a browser refuses thousands. */
const AT_ONCE = 48;

const isLives = ( run: LivesFile | WholeFile ): run is LivesFile => 'lives' in run;
const nameOf = ( { run, life, t, after, size }: PageKey ) => `${ run } ${ life ?? '-' } ${ t }${ after ? '+' : '' } ${ size }`;

export class Book {

	/** the kinds of clouds with all their lives, and by its own name each that is the only one of its run */
	readonly library: Library;
	readonly bindings: Bindings;
	private readonly block: GpuTexture;
	private readonly words: GpuBuffer;
	private readonly numbers: GpuBuffer;
	private readonly lives = new Map<string, LivesFile[ 'lives' ][ number ]>();
	private readonly pages = new Map<string, Page>();
	private readonly slots: number[] = [];
	private readonly free: number[] = [];
	private readonly room: number;
	// the stretches of `words` that no page has: where each begins and how long it is
	private gaps: [ number, number ][] = [ [ 0, WORDS ] ];
	private turn = 0;

	/** `size`: the block of bricks, in cells a side. */
	constructor( private readonly kit: Kit, private readonly file: BookFile, private readonly read: ReadBook, size: readonly [ number, number, number ] = [ 1024, 512, 512 ] ) {

		const kinds = new Map<string, Life[]>();
		for ( const run of Object.keys( file.runs ).sort() ) {

			const one = file.runs[ run ];
			if ( ! isLives( one ) ) {

				if ( one.kind === 'whole' ) kinds.set( run, [ { run, t: one.t } ] );
				continue;

			}
			for ( const life of one.lives ) {

				this.lives.set( `${ run } ${ life.k }`, life );
				if ( ! kinds.has( one.kind ) ) kinds.set( one.kind, [] );
				kinds.get( one.kind )!.push( { run, k: life.k, t: life.t } );

			}

		}
		this.library = kinds;
		this.block = kit.texture( 'clouds, bricks', 'r8unorm', size, TEXTURE.SAMPLED | TEXTURE.COPY_DST, '3d' );
		this.words = kit.buffer( 'clouds, which brick', WORDS * 2 );
		this.numbers = kit.buffer( 'clouds, pages', PAGES * PAGE_BYTES );
		this.bindings = { block: this.block, book: this.words, pages: this.numbers };
		// (the first brick stands for none)
		for ( let k = size[ 0 ] * size[ 1 ] * size[ 2 ] / BRICK ** 3 - 1; k > 0; k -- ) if ( k < 65536 ) this.free.push( k );
		this.room = this.free.length;
		for ( let k = PAGES - 1; k >= 0; k -- ) this.slots.push( k );

	}

	/** A run's moments, for one with a single cloud or a sheet. */
	moments( run: string ): readonly number[] {

		const one = this.file.runs[ run ];
		return isLives( one ) ? [] : one.t;

	}

	/** The page as it is written down, in one size of cell. */
	written( { run, life, t, after, size }: PageKey ): PageFile | null {

		const one = this.file.runs[ run ], all = isLives( one ) ? this.lives.get( `${ run } ${ life }` )?.pages : after ? one.after : one.pages;
		return all?.[ t ]?.[ size ] ?? null;

	}

	/** Whether there is room for these pages all at once, with a share of it to `spare`. */
	fits( keys: Iterable<PageKey>, spare = 0 ): boolean {

		const once = new Set<string>();
		let bricks = 0, words = 0;
		for ( const key of keys ) {

			const name = nameOf( key ), file = once.has( name ) ? null : this.written( key );
			once.add( name );
			if ( ! file ) continue;
			const many = file.many[ 0 ] * file.many[ 1 ] * file.many[ 2 ];
			bricks += file.bricks;
			words += many + many % 2;

		}
		// ( the places in `words` are never quite without gaps )
		return bricks <= this.room * ( 1 - spare ) && words < WORDS * 0.9 * ( 1 - spare ) && once.size < PAGES * ( 1 - spare );

	}

	/** The page's number on the card, or - 1 while it is on its way or where there is none. */
	ask( key: PageKey ): number {

		const name = nameOf( key ), page = this.pages.get( name );
		if ( page ) {

			page.asked = this.turn;
			return page.ready ? page.slot : - 1;

		}
		void this.bring( key, name );
		return - 1;

	}

	/** Brings pages in, and waits for them. */
	async bringAll( keys: Iterable<PageKey> ): Promise<void> {

		const once = new Map<string, PageKey>();
		for ( const key of keys ) once.set( nameOf( key ), key );
		// those that are here already must not make room for the others
		for ( const name of once.keys() ) if ( this.pages.has( name ) ) this.pages.get( name )!.asked = this.turn;
		const missing = [ ...once ].filter( ( [ name ] ) => ! this.pages.get( name )?.ready )[ Symbol.iterator ]();
		await Promise.all( Array.from( { length: AT_ONCE }, async () => {

			for ( const [ name, key ] of missing ) await this.bring( key, name );

		} ) );

	}

	/** Pages asked for since the last time count as in use now. */
	next(): void {

		this.turn ++;

	}

	get used(): { pages: number; bricks: number; free: number } {

		return { pages: this.pages.size, bricks: [ ...this.pages.values() ].reduce( ( sum, p ) => sum + p.bricks.length, 0 ), free: this.free.length };

	}

	private async bring( key: PageKey, name: string ): Promise<void> {

		const file = this.written( key );
		if ( ! file || this.pages.has( name ) ) return;
		const many = file.many[ 0 ] * file.many[ 1 ] * file.many[ 2 ], words = many + many % 2, page: Page = { slot: - 1, file, bricks: [], at: 0, words, asked: this.turn, ready: false };
		this.pages.set( name, page );
		const data = await this.read( `${ key.run }.${ key.size }.bin`, file.at, words * 2 + file.bricks * BRICK ** 3 );
		this.make( file.bricks, words );
		page.slot = this.slots.pop()!;
		page.bricks = this.free.splice( this.free.length - file.bricks, file.bricks );
		page.at = this.take( words );
		this.write( page, data );
		page.ready = true;

	}

	private write( { file, bricks, at, slot, words }: Page, data: ArrayBuffer ): void {

		const { queue } = this.kit.device, { width, height } = this.block, across = width / BRICK, down = height / BRICK;
		queue.writeBuffer( this.words, at * 2, Uint16Array.from( new Uint16Array( data, 0, words ), ( k ) => k === 0 ? 0 : bricks[ k - 1 ] ) );
		const cells = new Uint8Array( data, words * 2 );
		bricks.forEach( ( k, i ) => queue.writeTexture( { texture: this.block, origin: [ k % across * BRICK, Math.floor( k / across ) % down * BRICK, Math.floor( k / ( across * down ) ) * BRICK ] }, cells, { offset: i * BRICK ** 3, bytesPerRow: BRICK, rowsPerImage: BRICK }, [ BRICK, BRICK, BRICK ] ) );
		const numbers = new ArrayBuffer( PAGE_BYTES ), f = new Float32Array( numbers ), u = new Uint32Array( numbers );
		f.set( [ ...file.lo, file.cell ], 0 );
		u.set( [ ...file.n, at ], 4 );
		u.set( file.many, 8 );
		f[ 11 ] = file.tall;
		f[ 12 ] = file.gain ?? 1;
		queue.writeBuffer( this.numbers, slot * PAGE_BYTES, numbers );

	}

	/** Makes room: what none has asked for longest goes first; what is asked for now stays. */
	private make( bricks: number, words: number ): void {

		const room = () => this.free.length >= bricks && this.slots.length > 0 && this.gaps.some( ( [ , long ] ) => long >= words );
		if ( room() ) return;
		for ( const [ name, page ] of [ ...this.pages ].filter( ( [ , p ] ) => p.ready && p.asked < this.turn ).sort( ( [ , a ], [ , b ] ) => a.asked - b.asked ) ) {

			this.pages.delete( name );
			this.free.push( ...page.bricks );
			this.slots.push( page.slot );
			this.give( page.at, page.words );
			if ( room() ) return;

		}
		throw new Error( `clouds: the book has no room for ${ bricks } bricks more: ${ JSON.stringify( this.used ) }` );

	}

	private take( words: number ): number {

		const gap = this.gaps.find( ( [ , long ] ) => long >= words )!, at = gap[ 0 ];
		gap[ 0 ] += words;
		gap[ 1 ] -= words;
		if ( gap[ 1 ] === 0 ) this.gaps = this.gaps.filter( ( g ) => g !== gap );
		return at;

	}

	private give( at: number, words: number ): void {

		const all = [ ...this.gaps, [ at, words ] as [ number, number ] ].sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
		this.gaps = [];
		for ( const gap of all ) {

			const last = this.gaps.at( - 1 );
			if ( last && last[ 0 ] + last[ 1 ] === gap[ 0 ] ) last[ 1 ] += gap[ 1 ];
			else this.gaps.push( gap );

		}

	}

	destroy(): void {

		for ( const one of [ this.block, this.words, this.numbers ] ) one.destroy();

	}

}
