// The saves of one world in a store: its pieces, the lists that say which of them make it up, and the log of what happened since.
//
//   pieces/<name>             a piece, named by what it says; worlds that have it in common share it
//   worlds/<world>/save-<n>   a save: the list of the world's pieces at one moment
//   worlds/<world>/log-<k>    the changes since, one a line; a new file begins with each save and each opening
//   worlds/<world>/mark-<label>.<k>   a save that is kept until it is taken away: a moment to go back to
//
// A save is written after its pieces, and what it takes the place of is removed after it. So at any moment there is a whole save, and
// from it and the logs that follow comes the last change that was logged.
import { type Change, type Id, readChange } from './change.ts';
import { bytesOf, lineOf, linesOf, nameOf, pack, pieceText, readPiece, unpack } from './piece.ts';
import type { Store } from './store.ts';
import type { Piece } from './Table.ts';

/** What a save says. Its `form` is that of these files and not of the facts in them. */
export interface Save {
	readonly form: 1;
	/** the last change it holds */
	readonly n: number;
	/** the first log that holds later ones */
	readonly log: number;
	/** each piece's root, and the name it is kept by */
	readonly pieces: ReadonlyMap<Id, string>;
}

const FORM = 1;
const pieceFile = ( name: string ): string => `pieces/${ name.slice( 0, 2 ) }/${ name }`;
const numberOf = ( file: string ): number => Number( /(\d+)$/.exec( file )![ 1 ] );
const saveBytes = ( { n, log, pieces }: Save ) => bytesOf( lineOf( JSON.stringify( [ FORM, n, log, [ ...pieces ] ] ) ) );

function readSave( bytes: Uint8Array | null ): Save | null {

	const line = bytes && linesOf( bytes ).lines[ 0 ];
	if ( ! line ) return null;
	const [ form, n, log, pieces ] = JSON.parse( line ) as [ number, number, number, [ Id, string ][] ];
	if ( form !== FORM ) throw new Error( `this save is of the form ${ form }, written by a later version` );
	return { form, n, log, pieces: new Map( pieces ) };

}

export class Saves {

	private readonly store: Store;
	private readonly at: string;
	/** the pieces that a save on the store names */
	private known = new Set<string>();
	private last = 0;

	constructor( store: Store, world: string ) {

		if ( ! /^[a-z0-9][a-z0-9-]*$/.test( world ) ) throw new Error( `'${ world }' is no name for a world: small letters, digits and '-'` );
		this.store = store;
		this.at = `worlds/${ world }/`;

	}

	/** The files whose names begin so, by the numbers they end in. */
	private async files( begins: string ): Promise<string[]> {

		return ( await this.store.list( this.at + begins ) ).sort( ( a, b ) => numberOf( a ) - numberOf( b ) );

	}

	async exist(): Promise<boolean> { return ( await this.newest() ) !== null; }

	/** The newest save that is whole. */
	async newest(): Promise<Save | null> {

		for ( const file of ( await this.files( 'save-' ) ).reverse() ) {

			this.last = Math.max( this.last, numberOf( file ) );
			const save = readSave( await this.store.read( file ) );
			if ( ! save ) continue;
			this.known = new Set( save.pieces.values() );
			return save;

		}
		return null;

	}

	/** The changes that were logged after a save, in order, and the number of the first log nobody has written to. `lost`: some are there that do not follow on the last. */
	async since( { n, log }: Save, each: ( change: Change ) => Promise<void> ): Promise<{ next: number; lost: boolean }> {

		let next = log, lost = false;
		for ( const file of await this.files( 'log-' ) ) {

			next = Math.max( next, numberOf( file ) + 1 );
			if ( numberOf( file ) < log ) continue;
			for ( const line of linesOf( ( await this.store.read( file ) )! ).lines ) {

				const change = readChange( line );
				// ( written twice: a log that failed was written again to the next )
				if ( change.n <= n ) continue;
				if ( change.n !== n + 1 ) { lost = true; break; }
				await each( change );
				n = change.n;

			}

		}
		return { next, lost };

	}

	log( k: number, lines: readonly string[] ): Promise<void> { return this.store.append( `${ this.at }log-${ k }`, bytesOf( lines.map( lineOf ).join( '' ) ) ); }

	async piece( name: string ): Promise<Piece> {

		const bytes = await this.store.read( pieceFile( name ) );
		if ( ! bytes ) throw new Error( `the piece ${ name } is missing` );
		const text = await unpack( bytes ).catch( () => '' );
		if ( await nameOf( text ) !== name ) throw new Error( `the piece ${ name } is damaged` );
		return readPiece( text );

	}

	/** Writes a save: the pieces that changed ( null: gone ) upon those of the one before. */
	async write( { n, log, before, changed, label }: { n: number; log: number; before: Save | null; changed: readonly ( readonly [ Id, Piece | null ] )[]; label?: string } ): Promise<Save> {

		const pieces = new Map( before?.pieces );
		for ( const [ root, piece ] of changed ) {

			if ( ! piece ) { pieces.delete( root ); continue; }
			const text = pieceText( piece ), name = await nameOf( text );
			// ( only what a whole save names is sure to be whole itself )
			if ( ! this.known.has( name ) ) await this.store.write( pieceFile( name ), await pack( text ) );
			pieces.set( root, name );

		}
		const save: Save = { form: FORM, n, log, pieces };
		if ( label !== undefined ) await this.mark( label, save );
		await this.store.write( `${ this.at }save-${ ++ this.last }`, saveBytes( save ) );
		for ( const name of pieces.values() ) this.known.add( name );
		return save;

	}

	/** Keeps a save until it is taken away. */
	async mark( label: string, save: Save ): Promise<void> {

		if ( ! /^[a-z0-9-]+$/.test( label ) ) throw new Error( `'${ label }' is no label: small letters, digits and '-'` );
		const before = await this.files( `mark-${ label }.` );
		await this.store.write( `${ this.at }mark-${ label }.${ before.length ? numberOf( before.at( - 1 )! ) + 1 : 1 }`, saveBytes( save ) );
		for ( const file of before ) await this.store.remove( file );

	}

	async marks(): Promise<string[]> { return [ ...new Set( ( await this.files( 'mark-' ) ).map( ( file ) => /mark-(.*)\.\d+$/.exec( file )![ 1 ] ) ) ].sort(); }

	async marked( label: string ): Promise<Save | null> {

		for ( const file of ( await this.files( `mark-${ label }.` ) ).reverse() ) { const save = readSave( await this.store.read( file ) ); if ( save ) return save; }
		return null;

	}

	async unmark( label: string ): Promise<void> { for ( const file of await this.files( `mark-${ label }.` ) ) await this.store.remove( file ); }

	/** Removes the saves but the newest few, the logs that come before those, and the pieces that no save or mark of any world names any more. */
	async tidy( keep: number ): Promise<void> {

		const files = ( await this.files( 'save-' ) ).reverse();
		let kept = 0, log = Infinity;
		for ( const file of files ) {

			const save = kept < keep ? readSave( await this.store.read( file ) ) : null;
			if ( save ) { kept ++; log = Math.min( log, save.log ); } else await this.store.remove( file );

		}
		for ( const file of await this.files( 'log-' ) ) if ( numberOf( file ) < log ) await this.store.remove( file );

		const named = new Set<string>();
		for ( const file of await this.store.list( 'worlds/' ) ) {

			if ( ! /\/(save-|mark-)[^/]*$/.test( file ) ) continue;
			for ( const name of readSave( await this.store.read( file ) )?.pieces.values() ?? [] ) named.add( pieceFile( name ) );

		}
		for ( const file of await this.store.list( 'pieces/' ) ) if ( ! named.has( file ) ) await this.store.remove( file );
		this.known = new Set( [ ...this.known ].filter( ( name ) => named.has( pieceFile( name ) ) ) );

	}

	/** Takes some pieces out of every mark, as if they had never been. */
	async strike( roots: readonly Id[] ): Promise<void> {

		for ( const label of await this.marks() ) {

			const save = await this.marked( label );
			if ( ! save || ! roots.some( ( root ) => save.pieces.has( root ) ) ) continue;
			await this.mark( label, { ...save, pieces: new Map( [ ...save.pieces ].filter( ( [ root ] ) => ! roots.includes( root ) ) ) } );

		}

	}

}
