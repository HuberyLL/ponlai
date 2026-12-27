// Which pieces go together: islands into blocks, blocks into groups that are thinned as one.

/** Sorts `items` into boxes of `most` together at most, by halving space again and again; `weight` is what each fills. */
export function packed( items: number[], at: ( item: number, axis: number ) => number, weight: ( item: number ) => number, most: number ): number[][] {

	const out: number[][] = [];
	const split = ( list: number[] ): void => {

		let sum = 0;
		const lo = [ Infinity, Infinity, Infinity ], hi = [ - Infinity, - Infinity, - Infinity ];
		for ( const i of list ) {

			sum += weight( i );
			for ( let k = 0; k < 3; k ++ ) {

				lo[ k ] = Math.min( lo[ k ], at( i, k ) );
				hi[ k ] = Math.max( hi[ k ], at( i, k ) );

			}

		}
		if ( sum <= most || list.length === 1 ) {

			out.push( list );
			return;

		}
		const wide = lo.map( ( l, k ) => hi[ k ] - l ), axis = wide.indexOf( Math.max( ...wide ) ), key = new Map( list.map( ( i ) => [ i, at( i, axis ) ] ) );
		list.sort( ( a, b ) => key.get( a )! - key.get( b )! || a - b );
		// (the first part fills whole boxes)
		const boxes = Math.ceil( sum / most ), want = Math.max( 1, Math.floor( boxes / 2 ) ) * most;
		let n = 0, filled = 0;
		while ( n < list.length - 1 && ( n === 0 || filled + weight( list[ n ] ) <= want ) ) filled += weight( list[ n ++ ] );
		split( list.slice( 0, n ) );
		split( list.slice( n ) );

	};
	if ( items.length > 0 ) split( items.slice() );
	return out;

}

/** Groups of about `size` blocks that share the most corners. `touching` lists for each block the corners at its rim. */
export function joinedGroups( blocks: readonly ArrayLike<number>[], at: ( block: number, axis: number ) => number, size: number ): number[][] {

	const n = blocks.length, owners = new Map<number, number[]>(), shared: Map<number, number>[] = blocks.map( () => new Map() );
	blocks.forEach( ( rim, b ) => {

		for ( let i = 0; i < rim.length; i ++ ) {

			const list = owners.get( rim[ i ] );
			if ( list ) list.push( b );
			else owners.set( rim[ i ], [ b ] );

		}

	} );
	for ( const list of owners.values() ) for ( const a of list ) for ( const b of list ) if ( a !== b ) shared[ a ].set( b, ( shared[ a ].get( b ) ?? 0 ) + 1 );
	const members: ( number[] | null )[] = blocks.map( ( _, i ) => [ i ] );
	// (the smallest group joins the one it shares most of its rim with)
	const queue: number[][] = Array.from( { length: size + 1 }, () => [] );
	for ( let i = n - 1; i >= 0; i -- ) queue[ 1 ].push( i );
	for ( let count = 1; count < size; count ++ ) while ( queue[ count ].length > 0 ) {

		const g = queue[ count ].pop()!, own = members[ g ];
		if ( ! own || own.length !== count ) continue;
		let best = - 1, most = 0;
		for ( const [ o, k ] of shared[ g ] ) {

			const other = members[ o ]!;
			if ( own.length + other.length > size + 2 ) continue;
			const worth = k / Math.sqrt( other.length );
			if ( worth > most || ( worth === most && o < best ) ) {

				most = worth;
				best = o;

			}

		}
		if ( best < 0 ) continue;
		members[ best ]!.push( ...own );
		members[ g ] = null;
		for ( const [ o, k ] of shared[ g ] ) {

			shared[ o ].delete( g );
			if ( o === best ) continue;
			shared[ o ].set( best, ( shared[ o ].get( best ) ?? 0 ) + k );
			shared[ best ].set( o, ( shared[ best ].get( o ) ?? 0 ) + k );

		}
		shared[ g ].clear();
		const now = members[ best ]!.length;
		if ( now < size ) queue[ now ].push( best );

	}
	// what is left small goes with its neighbours in space
	const out: number[][] = [], small: number[] = [];
	for ( const m of members ) if ( m ) {

		if ( m.length * 2 >= size ) out.push( m );
		else small.push( m[ 0 ] );

	}
	// (a group is named by its first member)
	for ( const p of packed( small, at, ( b ) => members[ b ]!.length, size ) ) out.push( p.flatMap( ( b ) => members[ b ]! ) );
	return out;

}
