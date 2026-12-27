// What a striker took off a stone: shallow hollows that begin at its rim and run in over one of its broad faces, side by
// side and one over another, with a sharp crest where two of them meet.
//
// A flake comes off along the face it is struck under, so each hollow is laid on the stone as that is: from the place
// of the blow to where the flake ran out, as deep between the two as it was thick. The large ones were struck first,
// and the small ones along the rim cut into them.
import { type Rng } from '../util/noise.ts';
import { type Vec, cross, dot, gauss, mix, squareTo, unit } from '../vegetation/grown/Axis.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import type { Body } from './Net.ts';

export interface Flakes {
	/** how many have come off, and how long one ran, metres, the short ones being the many */
	count: number;
	long: Span;
	/** how wide a scar is and how deep, shares of its length */
	wide: Span;
	deep: Span;
	/** the waves the blow left in it, rings about the place it fell on: how high, metres */
	ripples?: number;
}

/** A hollow: a ball drawn out along three ways of its own. */
interface Scar { c: Vec; ways: readonly [ Vec, Vec, Vec ]; radii: Vec; from: Vec; long: number }

/** Where the blows fell and what each took. `rim`: places on the stone's rim and the way each looks out. */
export function struck( n: Flakes, rim: { at: ArrayLike<number>; way: ArrayLike<number> }, body: Body, low: Readonly<Vec>, high: Readonly<Vec>, rng: Rng ): Scar[] {

	const size = low.map( ( v, a ) => high[ a ] - v ), thin = size.indexOf( Math.min( ...size ) ), count = rim.at.length / 3, out: Scar[] = [];
	if ( count === 0 ) return out;
	for ( let k = 0; k < n.count; k ++ ) {

		const p = 3 * Math.floor( rng() * count ), at: Vec = [ rim.at[ p ], rim.at[ p + 1 ], rim.at[ p + 2 ] ], face: Vec = [ 0, 0, 0 ];
		face[ thin ] = rng() < 0.5 ? 1 : - 1;
		// (never quite square to the rim)
		const side = unit( cross( face, [ rim.way[ p ], rim.way[ p + 1 ], rim.way[ p + 2 ] ] ) ), square = unit( squareTo( [ - rim.way[ p ], - rim.way[ p + 1 ], - rim.way[ p + 2 ] ], face ) ), lean = 0.35 * gauss( rng ), inward = unit( [ 0, 1, 2 ].map( ( a ) => square[ a ] + lean * side[ a ] ) as Vec );
		// (the face as it lies so far in: a flake that would have run over the other side fell short)
		const surface = ( far: number ): Vec | null => {

			const q = [ 0, 1, 2 ].map( ( a ) => at[ a ] + inward[ a ] * far ) as Vec;
			q[ thin ] = ( low[ thin ] + high[ thin ] ) / 2;
			if ( body( ...q ) > 0 ) return null;
			let a = 0, b = size[ thin ];
			for ( let i = 0; i < 18; i ++ ) { const m = ( a + b ) / 2; if ( body( q[ 0 ] + face[ 0 ] * m, q[ 1 ] + face[ 1 ] * m, q[ 2 ] + face[ 2 ] * m ) < 0 ) a = m; else b = m; }
			return [ q[ 0 ] + face[ 0 ] * a, q[ 1 ] + face[ 1 ] * a, q[ 2 ] + face[ 2 ] * a ];

		};
		let long = mix( n.long[ 0 ], n.long[ 1 ], ( 1 - k / n.count ) ** 1.5 * ( 0.6 + 0.4 * rng() ) ), end = surface( long );
		for ( let tries = 0; ! end && tries < 5; tries ++ ) end = surface( long *= 0.7 );
		const start = surface( 0.06 * long ) ?? at;
		if ( ! end ) continue;
		const run: Vec = [ end[ 0 ] - start[ 0 ], end[ 1 ] - start[ 1 ], end[ 2 ] - start[ 2 ] ], l = Math.hypot( ...run ), way = unit( run ), up = unit( squareTo( face, way ) ), deep = l * mix( n.deep[ 0 ], n.deep[ 1 ], rng() ), wide = l * mix( n.wide[ 0 ], n.wide[ 1 ], rng() );
		// (as round as makes it so deep over its length, and across so narrow)
		const r = l * l / ( 8 * deep ), across = Math.sqrt( r * wide * wide / ( 8 * deep ) );
		out.push( { c: [ 0, 1, 2 ].map( ( a ) => ( start[ a ] + end[ a ] ) / 2 + up[ a ] * ( r - deep ) ) as Vec, ways: [ way, unit( cross( up, way ) ), up ], radii: [ r, across, r ], from: start, long: l } );

	}
	return out;

}

/** the side of a cell they are looked up by, metres */
const CELL = 0.01;

/** How far inside the deepest of the scars a place lies, metres, below 0 where there is none. `trusted`: how far off one may be left out of the answer. */
export function scarred( scars: readonly Scar[], ripples: number, low: Readonly<Vec>, high: Readonly<Vec>, trusted: number ): Body {

	const cells = new Map<number, Scar[]>(), key = ( x: number, y: number, z: number ) => ( x + 512 ) * 1048576 + ( y + 512 ) * 1024 + z + 512, cellOf = ( v: number ) => Math.floor( v / CELL );
	const within = ( { c, ways, radii }: Scar, x: number, y: number, z: number ): number => {

		const d: Vec = [ x - c[ 0 ], y - c[ 1 ], z - c[ 2 ] ], q = ways.map( ( w ) => dot( w, d ) ), u = Math.hypot( ...q.map( ( v, a ) => v / radii[ a ] ) ), v = Math.hypot( ...q.map( ( w, a ) => w / radii[ a ] ** 2 ) );
		return v < 1e-9 ? Math.min( ...radii ) : u * ( 1 - u ) / v;

	};
	for ( let x = cellOf( low[ 0 ] ) - 1; x <= cellOf( high[ 0 ] ) + 1; x ++ ) for ( let y = cellOf( low[ 1 ] ) - 1; y <= cellOf( high[ 1 ] ) + 1; y ++ ) for ( let z = cellOf( low[ 2 ] ) - 1; z <= cellOf( high[ 2 ] ) + 1; z ++ ) {

		const near = scars.filter( ( s ) => within( s, ( x + 0.5 ) * CELL, ( y + 0.5 ) * CELL, ( z + 0.5 ) * CELL ) > - trusted - 0.9 * CELL );
		if ( near.length ) cells.set( key( x, y, z ), near );

	}
	return ( x, y, z ) => {

		let d = - Infinity;
		for ( const s of cells.get( key( cellOf( x ), cellOf( y ), cellOf( z ) ) ) ?? [] ) {

			const far = Math.hypot( x - s.from[ 0 ], y - s.from[ 1 ], z - s.from[ 2 ] );
			d = Math.max( d, within( s, x, y, z ) + ripples * Math.sin( 2 * Math.PI * Math.sqrt( far / s.long ) * 5 ) * Math.min( 1, far / s.long * 2 ) );

		}
		return d;

	};

}
