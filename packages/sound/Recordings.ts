// The recordings of a game: each is fetched when it is first wanted, and measured.
import { weighs, type Recording } from './Recording.ts';
import { takeOf, type Sounds } from './Sound.ts';

/** What of Web Audio's buffers this reads. */
interface Buffer { readonly numberOfChannels: number; readonly sampleRate: number; getChannelData( k: number ): Float32Array }

export class Recordings {

	/** those that could not be had: their sounds are silent */
	readonly missing: string[] = [];
	private readonly there = new Map<string, Recording>();
	private readonly asked = new Map<string, Promise<void>>();

	private readonly sounds: Sounds;
	private readonly fetches: ( take: string ) => Promise<ArrayBuffer>;
	private readonly decode: ( file: ArrayBuffer ) => Promise<Buffer>;

	/** `fetches`: a recording's file, by its name; `decode`: into what the speakers play. */
	constructor( sounds: Sounds, fetches: ( take: string ) => Promise<ArrayBuffer>, decode: ( file: ArrayBuffer ) => Promise<Buffer> ) {

		this.sounds = sounds;
		this.fetches = fetches;
		this.decode = decode;

	}

	/** One that has come; null: it has not, but has been asked for. */
	readonly known = ( take: string ): Recording | null => {

		const got = this.there.get( take );
		if ( ! got ) void this.ask( take );
		return got ?? null;

	};

	/** Brings all of some sounds, one after the other: what is played once has to be there before it is wanted. What is wanted meanwhile comes first. */
	async bring( names: readonly string[] ): Promise<void> {

		for ( const name of names ) await Promise.all( Array.from( { length: this.sounds[ name ].takes }, ( _, k ) => this.ask( takeOf( name, k ) ) ) );

	}

	private ask( take: string ): Promise<void> {

		let coming = this.asked.get( take );
		if ( ! coming ) this.asked.set( take, coming = this.gets( take ).catch( () => { this.missing.push( take ); } ) );
		return coming;

	}

	private async gets( take: string ): Promise<void> {

		const sounds = await this.decode( await this.fetches( take ) ), on = weighs( Array.from( { length: sounds.numberOfChannels }, ( _, k ) => sounds.getChannelData( k ) ), sounds.sampleRate );
		for ( ;; ) {

			const { done, value } = on.next();
			if ( done ) { this.there.set( take, { sounds, ...value } ); return; }
			// ( pictures go on meanwhile )
			await new Promise( ( goes ) => { setTimeout( goes ); } );

		}

	}

}
