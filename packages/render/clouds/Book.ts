// The book of grown clouds on the graphics card, as bricks.wgsl reads it.
//
// A page is one moment of one cloud's life. It is written down in three sizes of cell, and a cloud
// takes the coarsest that still shows all the eye can see of it at its distance. A page comes onto the
// card when a cloud asks for it and goes when its place is needed and none has asked for longest.
import { TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { BookIndex, PAGES, WORDS, nameOf, type BookFile, type PageFile, type PageKey } from './BookIndex.ts';
import { BRICK, wordsOf } from './pages.ts';

/** Brings a page from the file of its run and size of cell, `unpacked` (pages.ts). */
export type ReadBook = ( file: string, page: PageFile ) => Promise<ArrayBuffer>;

/** `comes`: when it is here. */
interface Page { slot: number; file: PageFile; bricks: number[]; at: number; words: number; asked: number; ready: boolean; comes: Promise<void> }

const PAGE_BYTES = 64;
/** Pages on their way at the same time: a browser refuses thousands. */
const AT_ONCE = 48;
/** Bricks that go onto the card at one go: a large page has two thousand, which would hold up a frame. */
const PART = 256;

export class Book extends BookIndex {

	readonly bindings: Bindings;
	private readonly block: GpuTexture;
	private readonly words: GpuBuffer;
	private readonly numbers: GpuBuffer;
	private readonly pages = new Map<string, Page>();
	private readonly slots: number[] = [];
	private readonly free: number[] = [];
	// the stretches of `words` that no page has: where each begins and how long it is
	private gaps: [ number, number ][] = [ [ 0, WORDS ] ];
	private turn = 0;

	/** `size`: the block of bricks, in cells a side. */
	constructor( private readonly kit: Kit, file: BookFile, private readonly read: ReadBook, size: readonly [ number, number, number ] = [ 1024, 512, 512 ] ) {

		// (the first brick stands for none)
		super( file, Math.min( size[ 0 ] * size[ 1 ] * size[ 2 ] / BRICK ** 3, 65536 ) - 1 );
		this.block = kit.texture( 'clouds, bricks', 'r8unorm', size, TEXTURE.SAMPLED | TEXTURE.COPY_DST, '3d' );
		this.words = kit.buffer( 'clouds, which brick', WORDS * 2 );
		this.numbers = kit.buffer( 'clouds, pages', PAGES * PAGE_BYTES );
		this.bindings = { block: this.block, book: this.words, pages: this.numbers };
		for ( let k = this.room; k > 0; k -- ) this.free.push( k );
		for ( let k = PAGES - 1; k >= 0; k -- ) this.slots.push( k );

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

		// ( a sky that has gone meanwhile goes on asking for the rest of its pages: they count as asked for when it began )
		const once = new Map<string, PageKey>(), { turn } = this;
		for ( const key of keys ) once.set( nameOf( key ), key );
		// those that are here already must not make room for the others
		for ( const name of once.keys() ) if ( this.pages.has( name ) ) this.pages.get( name )!.asked = this.turn;
		const missing = [ ...once ].filter( ( [ name ] ) => ! this.pages.get( name )?.ready )[ Symbol.iterator ]();
		await Promise.all( Array.from( { length: AT_ONCE }, async () => {

			for ( const [ name, key ] of missing ) await this.bring( key, name, turn );

		} ) );

	}

	/** Pages asked for since the last time count as in use now. */
	next(): void {

		this.turn ++;

	}

	get used(): { pages: number; bricks: number; free: number } {

		return { pages: this.pages.size, bricks: [ ...this.pages.values() ].reduce( ( sum, p ) => sum + p.bricks.length, 0 ), free: this.free.length };

	}

	/** Brings a page in, or waits for one that is on its way. */
	private bring( key: PageKey, name: string, turn = this.turn ): Promise<void> {

		const file = this.written( key ), known = this.pages.get( name );
		if ( known || ! file ) return known?.comes ?? Promise.resolve();
		const page: Page = { slot: - 1, file, bricks: [], at: 0, words: wordsOf( file ), asked: turn, ready: false, comes: Promise.resolve() };
		this.pages.set( name, page );
		return page.comes = this.place( page, this.read( `${ key.run }.${ key.size }.bin`, file ) );

	}

	/** Finds room for a page and lays it onto the card. */
	private async place( page: Page, comes: Promise<ArrayBuffer> ): Promise<void> {

		const data = await comes, { file, words } = page;
		while ( ! this.make( file.bricks, words ) ) {

			// ( one that nobody asks for any more may just be laid down: it goes when all of it is there )
			const laid = [ ...this.pages.values() ].filter( ( p ) => p.slot >= 0 && ! p.ready && p.asked < this.turn );
			if ( laid.length === 0 ) throw new Error( `clouds: the book has no room for ${ file.bricks } bricks more: ${ JSON.stringify( this.used ) }` );
			await Promise.race( laid.map( ( p ) => p.comes ) );

		}
		page.slot = this.slots.pop()!;
		page.bricks = this.free.splice( this.free.length - file.bricks, file.bricks );
		page.at = this.take( words );
		for ( let from = 0; from < file.bricks; from += PART ) {

			if ( from > 0 ) await new Promise( ( done ) => { setTimeout( done ); } );
			this.lay( page, data, from );

		}
		this.write( page, data );
		page.ready = true;

	}

	/** Lays some of a page's bricks into the block, from one on. */
	private lay( { bricks, words }: Page, data: ArrayBuffer, from: number ): void {

		const { width, height } = this.block, across = width / BRICK, down = height / BRICK, cells = new Uint8Array( data, words * 2 );
		bricks.slice( from, from + PART ).forEach( ( k, i ) => {

			const origin = [ k % across, Math.floor( k / across ) % down, Math.floor( k / ( across * down ) ) ].map( ( n ) => n * BRICK );
			this.kit.device.queue.writeTexture( { texture: this.block, origin }, cells, { offset: ( from + i ) * BRICK ** 3, bytesPerRow: BRICK, rowsPerImage: BRICK }, [ BRICK, BRICK, BRICK ] );

		} );

	}

	/** Writes down where they are, and the numbers of the page. */
	private write( { file, bricks, at, slot, words }: Page, data: ArrayBuffer ): void {

		const { queue } = this.kit.device;
		queue.writeBuffer( this.words, at * 2, Uint16Array.from( new Uint16Array( data, 0, words ), ( k ) => k === 0 ? 0 : bricks[ k - 1 ] ) );
		const numbers = new ArrayBuffer( PAGE_BYTES ), f = new Float32Array( numbers ), u = new Uint32Array( numbers );
		f.set( [ ...file.lo, file.cell ], 0 );
		u.set( [ ...file.n, at ], 4 );
		u.set( file.many, 8 );
		f[ 11 ] = file.tall;
		f[ 12 ] = file.gain ?? 1;
		f[ 13 ] = file.most / f[ 12 ];
		queue.writeBuffer( this.numbers, slot * PAGE_BYTES, numbers );

	}

	/** Makes room: what none has asked for longest goes first; what is asked for now stays. Tells whether there is enough. */
	private make( bricks: number, words: number ): boolean {

		const room = () => this.free.length >= bricks && this.slots.length > 0 && this.gaps.some( ( [ , long ] ) => long >= words );
		if ( room() ) return true;
		for ( const [ name, page ] of [ ...this.pages ].filter( ( [ , p ] ) => p.ready && p.asked < this.turn ).sort( ( [ , a ], [ , b ] ) => a.asked - b.asked ) ) {

			this.pages.delete( name );
			this.free.push( ...page.bricks );
			this.slots.push( page.slot );
			this.give( page.at, page.words );
			if ( room() ) return true;

		}
		return false;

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
