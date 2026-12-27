// What the check of the kernel tells its sample village: a story that is the same however often it is stopped.
//
// The village asks for thoughts outside. Here they are made from the question alone and come some hours later, as a slow model's would,
// so that whoever goes on from a save has to ask again and hears the same.

/** A generator for the check's own luck: where it stops, what it cuts. */
export function luck( seed ) { let s = seed >>> 0; return () => { s = ( s + 0x6d2b79f5 ) >>> 0; let t = s; t = Math.imul( t ^ ( t >>> 15 ), t | 1 ); t ^= t + Math.imul( t ^ ( t >>> 7 ), t | 61 ); return ( ( t ^ ( t >>> 14 ) ) >>> 0 ) / 4294967296; }; }

/** Lets a village live until an hour. After each thing that happens `each` is called; when it gives a village, the story goes on in that one. */
export async function live( village, until, { lot }, each ) {

	for ( ;; ) {

		const asks = village.questions().map( ( q ) => ( { ...q, at: q.since + 4 + 9 * lot( q.who, q.since, 'slow' ) } ) ).sort( ( a, b ) => a.at - b.at || ( a.who < b.who ? - 1 : 1 ) );
		const next = village.next(), ask = asks[ 0 ], t = Math.min( next, ask?.at ?? Infinity );
		if ( t > until ) return village;
		if ( ask && ask.at <= next ) await village.answer( ask.who, ask.since, `thought ${ Math.floor( 1e6 * lot( ask.question ) ) }`, ask.at );
		else await village.run( next );
		village = await each?.( t ) ?? village;

	}

}
