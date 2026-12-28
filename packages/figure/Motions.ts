import { MotionChoice, readLibrary } from '../motion/index.ts';
import { fetchAsset } from '../render/index.ts';
import type { Sex } from './Ages.ts';

// What the figures move by: the library of motion of each sex.
//
// The library is people's captured motion (tools/motion/README.md; CREDITS.md): a man's or a woman's
// own, and work both share. It is read once, however many move by it. Each sex has a further
// set, and both share one of feats, of the ways seldom asked for: they load where they are named.

const SHARED = 'work';
const SETS: Readonly<Record<Sex, string>> = { male: 'man', female: 'woman' };
const FURTHER: Readonly<Record<Sex, readonly string[]>> = { male: [ 'man.more', 'feats', 'manners', 'blows', 'bouts', 'weapons', 'dances' ], female: [ 'woman.more', 'feats', 'manners', 'blows', 'bouts', 'weapons', 'dances' ] };
const file = ( set: string ) => fetchAsset( `characters/motions/${ set }.motion` ).then( ( answer ) => {

	if ( ! answer.ok ) throw new Error( `characters/motions/${ set }.motion: ${ answer.status }` );
	return answer.arrayBuffer();

} );

const loaded = new Map<string, Promise<MotionChoice>>();

/** Which of the ways seldom asked for are loaded too: none, those of the sex's own further set (running is one), or all there are. They are many times as much to read as the rest. */
export type Further = 'none' | 'own' | 'all';

/** The moments a figure of a sex moves by. */
export function loadMotions( sex: Sex, further: Further = 'none' ): Promise<MotionChoice> {

	const sets = [ SETS[ sex ], SHARED, ...FURTHER[ sex ].slice( 0, further === 'none' ? 0 : further === 'own' ? 1 : undefined ) ], key = sets.join();
	let motions = loaded.get( key );
	if ( ! motions ) {

		loaded.set( key, motions = Promise.all( sets.map( file ) ).then( readLibrary ).then( ( library ) => new MotionChoice( library ) ) );
		// a load that failed is tried again by the next figure, not kept as every figure's failure
		motions.catch( () => loaded.delete( key ) );

	}
	return motions;

}
