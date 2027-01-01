// Finds the file of a motion-capture take, and downloads it where it is not there yet.
//
// A module of the tools that read takes (build-library.mjs); where each source is published is
// tools/motion/library.json, "sources".
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { unzip } from './things.mjs';

async function download( url, file ) {

	const answer = await fetch( url );
	if ( ! answer.ok ) throw Object.assign( new Error( `${ url }: ${ answer.status }; downloaded by hand, it goes to ${ file }` ), { exit: 2 } );
	mkdirSync( dirname( file ), { recursive: true } );
	writeFileSync( `${ file }.part`, Buffer.from( await answer.arrayBuffer() ) );
	renameSync( `${ file }.part`, file );

}

/** A take's file in the folder `takes`, or what was tracked beside it (`kind`: a source's `things` or `meta`). A source that
 * is published as one `archive` is unpacked from `archive.zip` in its folder, as far as its takes are wanted (`named( source )`: a set of them). */
export const takesOf = ( sources, takes, named ) => async ( source, take, kind = 'url' ) => {

	const file = join( takes, source, `${ take }${ { url: '.bvh', things: '.objects.npz', meta: '.meta.json' }[ kind ] }` ), { archive, made } = sources[ source ];
	if ( existsSync( file ) ) return file;
	if ( made ) throw Object.assign( new Error( `no ${ file }: it is made by ${ made } (tools/motion/README.md)` ), { exit: 2 } );
	if ( archive ) {

		const zip = join( takes, source, 'archive.zip' );
		if ( ! existsSync( zip ) ) {

			console.log( `downloading ${ source }` );
			await download( archive, zip );

		}
		const wanted = named( source );
		for ( const [ name, content ] of unzip( readFileSync( zip ), ( n ) => n.endsWith( '.bvh' ) && wanted.has( basename( n, '.bvh' ) ) ) ) writeFileSync( join( takes, source, basename( name ) ), content() );
		if ( ! existsSync( file ) ) throw Object.assign( new Error( `${ archive } holds no ${ take }` ), { exit: 2 } );

	} else {

		console.log( `downloading ${ source } ${ take }${ kind === 'url' ? '' : `'s ${ kind }` }` );
		await download( sources[ source ][ kind ].replace( '{take}', take ).replace( '{subject}', take.split( '_' )[ 0 ].padStart( 3, '0' ) ), file );

	}
	return file;

};
