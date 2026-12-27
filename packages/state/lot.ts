// A number between 0 and 1 drawn from words: the same for the same words, on every machine and in any order.
//
// A rule draws from the world's seed, whom it is about, when, and what for. So no state of a generator has to be saved, and what
// happens to one does not change the luck of another.

export function lot( ...words: readonly ( string | number )[] ): number {

	let a = 0xdeadbeef, b = 0x41c6ce57;
	for ( const word of words ) {

		const text = `${ word }\n`;
		for ( let i = 0; i < text.length; i ++ ) {

			const c = text.charCodeAt( i );
			a = Math.imul( a ^ c, 2654435761 );
			b = Math.imul( b ^ c, 1597334677 );

		}

	}
	a = Math.imul( a ^ ( a >>> 16 ), 2246822507 ) ^ Math.imul( b ^ ( b >>> 13 ), 3266489909 );
	b = Math.imul( b ^ ( b >>> 16 ), 2246822507 ) ^ Math.imul( a ^ ( a >>> 13 ), 3266489909 );
	return ( ( b >>> 0 ) * 2097152 + ( ( a >>> 0 ) >>> 11 ) ) / 9007199254740992;

}
