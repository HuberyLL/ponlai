// The interface's own words, by where they stand: `word( 'page.bag' )`. What things, places and people
// are called is the game's, and comes with them.
import words from './words.json' with { type: 'json' };

type Tree = { readonly [ name: string ]: string | Tree };

/** Without one of its own it is called `otherwise`; a word asked for that is not there is a mistake. */
export function word( path: string, otherwise?: string ): string {

	let at: string | Tree | undefined = words as Tree;
	for ( const name of path.split( '.' ) ) at = typeof at === 'object' ? at[ name ] : undefined;
	if ( typeof at === 'string' ) return at;
	if ( otherwise === undefined ) throw new Error( `game/interface/words.json has no ${ path }` );
	return otherwise;

}

/** Every character the interface itself may write: its words, what stands between and before figures, and what is on a key. */
export const written = JSON.stringify( words ) + '　−×' + String.fromCharCode( ...Array.from( { length: 95 }, ( _, i ) => 32 + i ) );
