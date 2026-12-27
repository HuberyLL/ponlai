// What is made once and laid many times: a post cut to its length, a mitred stone, the section of a flight. It is kept
// with what it was made of, so that two pieces of the same sizes are one part.
//
// Two places ask for sizes that differ by less than a hair, and which of them asks first hangs on what was built
// before. So the sizes are rounded before anything is made of them, and `make` gets them rounded: whoever comes first,
// the piece is the same.

/** Keeps pieces by what they are made of, a name and sizes, these to so many steps in a metre ( or in whatever they are ). What else `make` heeds has to stand in the name. */
export const keeping = <T>( steps = 1000 ) => {

	const all = new WeakMap<object, Map<string, T>>();
	return ( of: object, name: string, sizes: readonly number[], make: ( sizes: readonly number[] ) => T ): T => {

		const even = sizes.map( ( v ) => Math.round( v * steps ) / steps ), key = `${ name } ${ even.join( ' ' ) }`;
		let own = all.get( of );
		if ( ! own ) all.set( of, own = new Map() );
		let one = own.get( key );
		if ( one === undefined ) own.set( key, one = make( even ) );
		return one;

	};

};
