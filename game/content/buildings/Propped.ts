// Which timbers of a building that has lost some still stand: a post on what is under its foot, a beam on what
// is under both its ends, a rafter by its foot and by what its head leans on; whatever hung on one that is gone
// has gone with it.
//
// It begins at the ground and at the tops of the walls and takes in what these bear, then what that bears, until
// nothing more is added. What these rules do not see borne even in the whole building ( the sails of a mill ) is
// left alone but where all about it has gone: they only say what goes with what is lost.
import type { PieceLine, BuildingVec as Vec } from '../../../packages/render/building.ts';

/** `long`: it bears and is borne as a timber does, along its length about its middle; the others only hang or lie on such. */
export interface Propped { line: PieceLine; size: Vec; long: boolean; /** how near what it hangs on has to be, metres, and in how many of its four sides */ near?: number; sides?: number; /** it has gone already */ lost?: boolean }

const CELL = 0.4;

/** For each piece whether it still stands. `borne`: whether a place lies on the ground or on a wall, and whether it did when the building was whole; `bare`: whether all about a place has gone. */
export function propped( pieces: readonly Propped[], borne: ( at: Vec, whole: boolean ) => boolean, bare: ( at: Vec ) => boolean ): boolean[] {

	const once = borneBy( pieces, ( p ) => borne( p, true ), pieces.map( () => false ), pieces.map( () => false ) ), alone = once.map( ( v ) => ! v ), now = borneBy( pieces, ( p ) => borne( p, false ), pieces.map( ( p ) => p.lost === true ), alone );
	return pieces.map( ( p, k ) => ! p.lost && ( alone[ k ] ? ! bare( p.line.at ) : now[ k ] ) );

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
	// (two that stand side by side do not hold each other up)
	const beside = ( b: Beam, o: Beam, p: Vec ) => b.lean > 0.94 && o.lean > 0.94 && Math.hypot( p[ 0 ] - o.a[ 0 ], p[ 2 ] - o.a[ 2 ] ) > 0.8 * o.r;
	const held = ( b: Beam, p: Vec, own: readonly Beam[] = [ b ] ): boolean => { if ( borne( p ) ) return true; let yes = false; around( p, ( o ) => { if ( ! yes && o.stands && ! own.includes( o ) && off( p, o ) < b.r + 0.07 && ! beside( b, o, p ) ) yes = true; } ); return yes; }, along = ( { a, d, l }: Beam, t: number ): Vec => [ a[ 0 ] + d[ 0 ] * l * t, a[ 1 ] + d[ 1 ] * l * t, a[ 2 ] + d[ 2 ] * l * t ];

	// (what lies end to end was one timber, or is spliced as one)
	const next = beams.map( ( b ) => ( b.lean > 0.3 ? undefined : ( () => { let to: Beam | undefined; const e = along( b, 1 ); around( e, ( o ) => { if ( o !== b && Math.hypot( o.a[ 0 ] - e[ 0 ], o.a[ 1 ] - e[ 1 ], o.a[ 2 ] - e[ 2 ] ) < 0.12 && o.d[ 0 ] * b.d[ 0 ] + o.d[ 1 ] * b.d[ 1 ] + o.d[ 2 ] * b.d[ 2 ] > 0.995 ) to = o; } ); return to; } )() ) ), at = new Map( beams.map( ( b, i ) => [ b, i ] ) ), follows = new Set( next ), units: Beam[][] = [], had = new Set<Beam>();
	const chain = ( b: Beam ) => { const all: Beam[] = []; for ( let o: Beam | undefined = b; o && ! had.has( o ); o = next[ at.get( o )! ] ) { had.add( o ); all.push( o ); } if ( all.length ) units.push( all ); };
	for ( const b of beams ) if ( ! follows.has( b ) ) chain( b );
	for ( const b of beams ) chain( b );
	/** how far up its foot what leans may be held: a rafter hangs out over its wall */
	const low = ( b: Beam ) => { for ( let t = 0; t === 0 || b.lean < 0.94 && t < Math.min( 1, Math.max( 0.3, 0.6 / b.l ) ); t += Math.min( 0.3, 0.14 / b.l ) ) if ( held( b, along( b, t ) ) ) return true; return false; };
	for ( let again = true; again; ) {

		again = false;
		for ( const unit of units ) {

			if ( unit.every( ( b ) => b.stands ) ) continue;
			// (one that lies is held at two places far enough from one another; one that stands or leans by its foot)
			const lies = () => { const all = unit.reduce( ( l, b ) => l + b.l, 0 ); let first = 2, last = - 1, from = 0; for ( const b of unit ) { for ( let i = 0; i <= 8; i ++ ) if ( held( b, along( b, i / 8 ), unit ) ) { const t = ( from + b.l * i / 8 ) / all; first = Math.min( first, t ); last = Math.max( last, t ); } from += b.l; } return last - first > 0.49 && first < 0.4 && last > 0.6; };
			if ( unit[ 0 ].lean > 0.3 ? low( unit[ 0 ] ) : lies() ) { for ( const b of unit ) b.stands = true; again = true; }

		}

	}
	// (and what leans needs something to lean on)
	for ( let again = true; again; ) {

		again = false;
		for ( const unit of units ) {

			const b = unit[ 0 ], end = unit[ unit.length - 1 ];
			if ( ! b.stands || unit.some( ( o ) => alone[ o.k ] ) ) continue;
			if ( b.lean > 0.3 ? b.lean < 0.94 && b.l > 0.7 && ! held( b, along( b, 1 ) ) : ! held( b, along( b, 0 ), unit ) && ! held( b, along( b, 0.2 ), unit ) && ! held( end, along( end, 1 ), unit ) && ! held( end, along( end, 0.8 ), unit ) ) { for ( const o of unit ) o.stands = false; again = true; }

		}

	}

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
