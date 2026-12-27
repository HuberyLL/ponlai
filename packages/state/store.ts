// Where worlds are kept: files by name, and as little asked of them as a power cut leaves true.
//
// Nothing here relies on a file being replaced at once or not at all. What is written has a new name each time, or is added at the end of
// a file, and tells by itself whether it is whole (piece.ts). So any storage will do: a folder, a browser's, a server's.

export interface Store {
	/** null: there is none of that name */
	read( name: string ): Promise<Uint8Array<ArrayBuffer> | null>;
	/** Once this has come back, the file is there whatever happens; before that, it may be there in part. */
	write( name: string, bytes: Uint8Array<ArrayBuffer> ): Promise<void>;
	/** Adds at the end; the same holds for what is added. */
	append( name: string, bytes: Uint8Array<ArrayBuffer> ): Promise<void>;
	remove( name: string ): Promise<void>;
	/** The names that begin so. */
	list( begins: string ): Promise<string[]>;
}

/** Keeps them in memory, for a try and for the checks. */
export class MemoryStore implements Store {

	readonly files = new Map<string, Uint8Array<ArrayBuffer>>();

	async read( name: string ) { return this.files.get( name ) ?? null; }
	async write( name: string, bytes: Uint8Array<ArrayBuffer> ) { this.files.set( name, bytes ); }
	async append( name: string, bytes: Uint8Array<ArrayBuffer> ) {

		const before = this.files.get( name ), all = new Uint8Array( ( before?.length ?? 0 ) + bytes.length );
		if ( before ) all.set( before );
		all.set( bytes, before?.length ?? 0 );
		this.files.set( name, all );

	}
	async remove( name: string ) { this.files.delete( name ); }
	async list( begins: string ) { return [ ...this.files.keys() ].filter( ( name ) => name.startsWith( begins ) ); }

}
