// The words of a world: which facts there are, and what becomes of the old ones when their meaning changes.
//
// A fact is told by a name for good. A new one needs nothing: things that were there before have its value for "nothing written".
// One that means something else than before is another fact, with a name of its own and a conversion that makes it from the old. A
// name that is no longer used is retired and never used again. So an old save is read rightly by whoever has the words of today, and
// `compare` finds the changes that would break it.
//
// A vocabulary is one owner's words: a game's, a mod's, or those that several games share so that people can go from one to another
// (gate.ts). Its name stands before each of its facts' ( `village.gold` ), so two owners never mean different things by one name.
import type { Id } from './change.ts';
import { number, type Shape, table, text, type Told, widens } from './shape.ts';

export interface Fact<T> {
	readonly name: string;
	readonly shape: Shape<T>;
	/** what holds where nothing is written */
	readonly without: T;
}
type Unnamed<T> = Omit<Fact<T>, 'name'>;

/** What a conversion works on: one piece of a world (piece.ts), all of it and nothing else. Names are whole ( `village.gold` ), since the old ones are declared no more. */
export interface Draft {
	/** the thing whose piece it is */
	readonly root: Id;
	/** those of the piece that have the fact, in order */
	having( name: string ): readonly Id[];
	read( id: Id, name: string ): unknown;
	write( id: Id, name: string, value: unknown ): void;
	clear( id: Id, name: string ): void;
	/** a new thing inside one of the piece */
	make( inside: Id ): Id;
}

/** It runs once on every piece written before it, when that is read. */
export interface Conversion { readonly name: string; run( draft: Draft ): void }

export interface Vocabulary {
	readonly name: string;
	readonly facts: Readonly<Record<string, Fact<any>>>;
	/** oldest first; new ones are added at the end, and none is ever taken away */
	readonly conversions: readonly Conversion[];
	/** facts there were: old saves hold them, nobody reads them, and their names stay taken */
	readonly retired: readonly string[];
}

export const fact = <T>( shape: Shape<T>, without: NoInfer<T> ): Unnamed<T> => ( { shape, without: shape.keep( without ) } );

export function vocabulary<F extends Record<string, Unnamed<any>>>( name: string, facts: F, { conversions = [], retired = [] }: Partial<Pick<Vocabulary, 'conversions' | 'retired'>> = {} ) {

	for ( const word of [ name, ...Object.keys( facts ) ] ) if ( ! /^[a-z][A-Za-z0-9]*$/.test( word ) ) throw new Error( `'${ word }' is no name for a vocabulary or a fact` );
	const again = [ ...Object.keys( facts ).filter( ( f ) => retired.includes( f ) ), ...conversions.map( ( c ) => c.name ).filter( ( c, i, all ) => all.indexOf( c ) !== i ) ];
	if ( again.length ) throw new Error( `${ name }: '${ again[ 0 ] }' was used before` );
	return {
		name, conversions, retired,
		facts: Object.fromEntries( Object.entries( facts ).map( ( [ k, f ] ) => [ k, Object.freeze( { name: `${ name }.${ k }`, ...f } ) ] ) ) as unknown as { readonly [ K in keyof F ]: F[ K ] extends Unnamed<infer T> ? Fact<T> : never },
	};

}

/** The kernel's own words, on the thing of a piece and on the world's own. */
export const STATE = vocabulary( 'state', {
	/** of each vocabulary, the last conversion this piece went through */
	done: fact( table( text ), {} ),
	/** how many ids the world has given: none is given twice */
	count: fact( number, 0 ),
} );

/** A vocabulary as it is written down beside the code that declares it: what saves out there may hold. */
export interface Book { name: string; facts: Record<string, Told>; retired: string[]; conversions: string[] }

export const bookOf = ( { name, facts, retired, conversions }: Vocabulary ): Book => ( {
	name,
	facts: Object.fromEntries( Object.keys( facts ).sort().map( ( k ) => [ k, facts[ k ].shape.told ] ) ),
	retired: [ ...retired ].sort(),
	conversions: conversions.map( ( c ) => c.name ),
} );

/** What a vocabulary no longer reads rightly of the saves that hold what the book says; empty: all of it is. What no list can see is
 * a fact that means something else under its old name and in its old shape. */
export function compare( book: Book, now: Vocabulary ): string[] {

	const wrong: string[] = [], today = bookOf( now );
	for ( const [ fact, told ] of Object.entries( book.facts ) ) {

		if ( today.retired.includes( fact ) ) continue;
		if ( ! Object.hasOwn( today.facts, fact ) ) wrong.push( `${ now.name }.${ fact } is gone: retire its name, and write a conversion if something is to be made of it` );
		else if ( ! widens( told, today.facts[ fact ] ) ) wrong.push( `${ now.name }.${ fact } had another shape ( ${ JSON.stringify( told ) } ): give what it is now a new name, retire this one and write a conversion` );

	}
	for ( const fact of book.retired ) if ( ! today.retired.includes( fact ) ) wrong.push( `${ now.name }.${ fact } was retired: its name stays taken` );
	book.conversions.forEach( ( name, i ) => {

		if ( today.conversions[ i ] !== name ) wrong.push( `the conversion '${ name }' of ${ now.name } is not where it was: conversions are only added, at the end` );

	} );
	return wrong;

}
