// What stands in the book of grown clouds, without the clouds themselves: which there are, in how many moments, and how large each page is. It
// touches no graphics card, so a worker can ask it too.
import type { Library, Life } from './Roster.ts';

/** A page in one size of cell, where its file keeps it: `packed` bytes from `at` on (pages.ts). */
export interface PageFile {
	lo: number[];
	cell: number;
	tall: number;
	n: number[];
	many: number[];
	at: number;
	packed: number;
	bricks: number;
	/** whether its bricks have the layers too that they share with the next ones */
	whole?: boolean;
	/** how many times as much is written down as there is, 1 if not told */
	gain?: number;
	/** g/m3, so written down: the thickest place */
	most: number;
}
interface LivesFile { kind: string; lives: { name: string; k: number; t: number[]; pages: Record<string, PageFile[]> }[] }
/** A run with one cloud, or with a sheet that repeats sideways; `after`: what stands in the same place a moment later. */
interface WholeFile { kind: 'whole' | 'sheet'; t: number[]; pages: Record<string, PageFile[]>; after?: Record<string, PageFile[]> }
export interface BookFile { low: number; high: number; runs: Record<string, LivesFile | WholeFile> }
export interface PageKey { run: string; /** which life of the run, none if it has one cloud */ life?: number; t: number; after?: boolean; size: number }

/** Whole numbers of 16 bits that say which brick, and how many pages at most, in a book on the card. */
export const WORDS = 1 << 22, PAGES = 8192;
export const SIZES = 3;
const isLives = ( run: LivesFile | WholeFile ): run is LivesFile => 'lives' in run;
export const nameOf = ( { run, life, t, after, size }: PageKey ) => `${ run } ${ life ?? '-' } ${ t }${ after ? '+' : '' } ${ size }`;

export class BookIndex {

	/** the kinds of clouds with all their lives, and by its own name each that is the only one of its run */
	readonly library: Library;
	private readonly lives = new Map<string, LivesFile[ 'lives' ][ number ]>();

	/** `room`: bricks that a book on the card holds. */
	constructor( protected readonly file: BookFile, protected readonly room = 65535 ) {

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
	fits( keys: Iterable<PageKey>, spare = 0 ): boolean { return this.share( keys ) <= 1 - spare; }

	/** What share of a book's room these pages take all at once. */
	share( keys: Iterable<PageKey> ): number {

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
		return Math.max( bricks / this.room, words / ( WORDS * 0.9 ), once.size / PAGES );

	}

}
