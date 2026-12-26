// Which timbers of a building that has lost some still stand: a post on what is under its foot, a beam on what
// is under both its ends, a rafter by its foot and by what its head leans on; whatever hung on one that is gone
// has gone with it.
//
// It begins at the ground and at the tops of the walls and takes in what these bear, then what that bears, until
// nothing more is added. What these rules do not see borne even in the whole building ( the sails of a mill ) is
// left alone: they only say what goes with what is lost.
import type { PieceLine, Vec } from '../../render/building.ts';

/** `long`: it bears and is borne as a timber does, along its length about its middle; the others only hang or lie on such. */
export interface Propped { line: PieceLine; size: Vec; long: boolean; /** how near what it hangs on has to be, metres, and in how many of its four sides */ near?: number; sides?: number; /** it has gone already */ lost?: boolean }

const CELL = 0.4;

/** For each piece whether it still stands. `borne`: whether a place lies on the ground or on a wall, and whether it did when the building was whole. */
export function propped( pieces: readonly Propped[], borne: ( at: Vec, whole: boolean ) => boolean ): boolean[] {

	const once = borneBy( pieces, ( p ) => borne( p, true ), pieces.map( () => false ), pieces.map( () => false ) ), alone = once.map( ( v ) => ! v ), now = borneBy( pieces, ( p ) => borne( p, false ), pieces.map( ( p ) => p.lost === true ), alone );
	return pieces.map( ( p, k ) => ! p.lost && ( alone[ k ] || now[ k ] ) );

}

function borneBy( pieces: readonly Propped[], borne: ( at: Vec ) => boolean, lost: readonly boolean[], alone: readonly boolean[] ): boolean[] {

	interface Beam { a: Vec; d: Vec; l: number; r: number; lean: number; k: number; stands: boolean }
	const beams: Beam[] = [], cells = new Map<number, Beam[]>(), key = ( x: number, y: number, z: number ) => ( Math.floor( x / CELL ) + 512 ) * 1048576 + ( Math.floor( y / CELL ) + 512 ) * 1024 + Math.floor( z / CELL ) + 512;
	pieces.forEach( ( { line: { at, x }, size: [ l, h, w ], long }, k ) => {

		if ( ! long || l <= 0 || lost[ k ] ) return;
		const n = Math.hypot( ...x ), up = x[ 1 ] < 0 ? - 1 : 1, d = x.map( ( v ) => up * v / n ) as Vec, beam: Beam = { a: at.map( ( v, i ) => v - d[ i ] * l / 2 ) as Vec, d, l, r: Math.max( h, w ) / 2, lean: d[ 1 ], k, stands: alone[ k ] }, m = Math.max( 1, Math.ceil( l / ( 0.7 * CELL ) ) ), had = new Set<number>();
		beams.push( beam );
		for ( let i = 0; i <= m; i ++ ) { const c = key( beam.a[ 0 ] + d[ 0 ] * l * i / m, beam.a[ 1 ] + d[ 1 ] * l * i / m, beam.a[ 2 ] + d[ 2 ] * l * i / m ); if ( ! had.has( c ) ) { had.add( c ); const all = cells.get( c ); if ( all ) all.push( beam ); else cells.set( c, [ beam ] ); } }

	} );
	const around = ( [ x, y, z ]: Vec, use: ( b: Beam ) => void ): void => { for ( let i = - 1; i < 2; i ++ ) for ( let j = - 1; j < 2; j ++ ) for ( let k = - 1; k < 2; k ++ ) for ( const b of cells.get( key( x + i * CELL, y + j * CELL, z + k * CELL ) ) ?? [] ) use( b ); };
	/** how far a place is from the skin of a beam */
	const off = ( p: Vec, { a, d, l, r }: Beam ): number => { const u = [ p[ 0 ] - a[ 0 ], p[ 1 ] - a[ 1 ], p[ 2 ] - a[ 2 ] ], t = Math.max( 0, Math.min( l, u[ 0 ] * d[ 0 ] + u[ 1 ] * d[ 1 ] + u[ 2 ] * d[ 2 ] ) ); return Math.hypot( u[ 0 ] - d[ 0 ] * t, u[ 1 ] - d[ 1 ] * t, u[ 2 ] - d[ 2 ] * t ) - r; };
	const held = ( b: Beam, p: Vec, only: boolean ): boolean => { if ( borne( p ) ) return true; let yes = false; around( p, ( o ) => { if ( ! yes && o !== b && ( o.stands || ! only ) && off( p, o ) < b.r + 0.07 ) yes = true; } ); return yes; }, along = ( { a, d, l }: Beam, t: number ): Vec => [ a[ 0 ] + d[ 0 ] * l * t, a[ 1 ] + d[ 1 ] * l * t, a[ 2 ] + d[ 2 ] * l * t ];

	for ( let again = true; again; ) {

		again = false;
		for ( const b of beams ) {

			if ( b.stands ) continue;
			// (one that lies is held at two places far enough from one another; one that stands or leans by its foot)
			if ( b.lean > 0.3 ? held( b, along( b, 0 ), true ) : ( () => { let first = - 1, last = - 1; for ( let i = 0; i <= 8; i ++ ) if ( held( b, along( b, i / 8 ), true ) ) { if ( first < 0 ) first = i; last = i; } return last - first >= 4 && first <= 3 && last >= 5; } )() ) { b.stands = true; again = true; }

		}

	}
	// (and what leans needs something to lean on)
	for ( let again = true; again; ) { again = false; for ( const b of beams ) if ( alone[ b.k ] ) continue; else if ( b.stands && b.lean > 0.3 && b.lean < 0.94 && b.l > 0.7 && ! held( b, along( b, 1 ), true ) ) { b.stands = false; again = true; } else if ( b.stands && b.lean <= 0.3 && ! held( b, along( b, 0 ), true ) && ! held( b, along( b, 0.2 ), true ) && ! held( b, along( b, 1 ), true ) && ! held( b, along( b, 0.8 ), true ) ) { b.stands = false; again = true; } }

	const out: boolean[] = pieces.map( () => true );
	for ( const b of beams ) out[ b.k ] = b.stands;
	pieces.forEach( ( { line: { at, x, y }, size: [ l, h, w ], long, near = 0.15, sides = 1 }, k ) => {

		if ( lost[ k ] || long && l > 0 ) { if ( lost[ k ] ) out[ k ] = false; return; }
		const z: Vec = [ x[ 1 ] * y[ 2 ] - x[ 2 ] * y[ 1 ], x[ 2 ] * y[ 0 ] - x[ 0 ] * y[ 2 ], x[ 0 ] * y[ 1 ] - x[ 1 ] * y[ 0 ] ], across = h > w ? y : z, a = Math.max( h, w ), places: Vec[] = sides < 2 ? [ at ] : [ [ - 0.5, 0 ], [ 0.5, 0 ], [ 0, - 0.5 ], [ 0, 0.5 ] ].map( ( [ u, v ] ) => at.map( ( c, i ) => c + u * l * x[ i ] + v * a * across[ i ] ) as Vec );
		let n = 0;
		for ( const p of places ) { let yes = borne( p ); if ( ! yes ) around( p, ( o ) => { if ( ! yes && o.stands && off( p, o ) < near ) yes = true; } ); if ( yes ) n ++; }
		out[ k ] = n >= sides;

	} );
	return out;

}
