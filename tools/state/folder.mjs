// Keeps worlds in a folder on the disk: the store (packages/state/store.ts) that a program in Node.js opens.
//
// What it says is written is on the disk: each file and the folder that names it are flushed before it says so.
import { mkdir, open, readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';

export class FolderStore {

	constructor( folder ) { this.folder = folder; }

	async read( name ) {

		try { return new Uint8Array( await readFile( this.at( name ) ) ); } catch ( error ) { if ( error.code === 'ENOENT' ) return null; throw error; }

	}
	write( name, bytes ) { return this.put( name, bytes, 'w' ); }
	append( name, bytes ) { return this.put( name, bytes, 'a' ); }
	async remove( name ) { await rm( this.at( name ), { force: true } ); }
	async list( begins ) {

		const files = await readdir( this.folder, { recursive: true, withFileTypes: true } );
		return files.filter( ( f ) => f.isFile() ).map( ( f ) => path.relative( this.folder, path.join( f.parentPath, f.name ) ).split( path.sep ).join( '/' ) ).filter( ( name ) => name.startsWith( begins ) );

	}

	at( name ) { return path.join( this.folder, name ); }
	async put( name, bytes, how ) {

		const file = this.at( name ), folder = path.dirname( file );
		await mkdir( folder, { recursive: true } );
		const handle = await open( file, how );
		try { await handle.writeFile( bytes ); await handle.datasync(); } finally { await handle.close(); }
		const names = await open( folder, 'r' );
		try { await names.sync(); } finally { await names.close(); }

	}

}
