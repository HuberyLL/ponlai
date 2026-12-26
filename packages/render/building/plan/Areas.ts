// Areas with straight edges and with holes in them: a floor, a flat roof, the side of a wall with its windows.
//
// What covers an area comes in lines or in pieces. Joists, boards and battens are lines, clipped where the area
// ends; slabs, panels, tiles and sheets are oblongs set out from one side, cut where they meet an edge, the way
// the one who lays them cuts them. An area may have any outline. One whose edges all run along or across the
// way it is laid comes out as oblongs alone; along any other edge a piece is told how far it may reach.
export type Spot = readonly [ number, number ];
/** Its outline and what is left out of it, each a ring of corners. */
export interface Area { corners: readonly Spot[]; holes: ReadonlyArray<readonly Spot[]> }
/** Left, right, foot, head. */
export type Oblong = readonly [ a0: number, a1: number, b0: number, b1: number ];

const rings = ( { corners, holes }: Area ) => [ corners, ...holes ];
export const boundsOf = ( { corners }: Pick<Area, 'corners'> ): Oblong => { const a = corners.map( ( c ) => c[ 0 ] ), b = corners.map( ( c ) => c[ 1 ] ); return [ Math.min( ...a ), Math.max( ...a ), Math.min( ...b ), Math.max( ...b ) ]; };
/** An area seen along another way: `u` becomes its first axis, and what is square to that its second. */
export const turnedTo = ( { corners, holes }: Area, [ x, z ]: Spot ): Area => { const at = ( [ a, b ]: Spot ): Spot => [ a * x + b * z, b * x - a * z ]; return { corners: corners.map( at ), holes: holes.map( ( h ) => h.map( at ) ) }; };

/** How far within an area a place lies, metres; less than 0 outside it or in a hole. */
export function within( area: Area, a: number, b: number ): number {

	let far = Infinity, inside = false;
	for ( const ring of rings( area ) ) ring.forEach( ( p, i ) => {

		const q = ring[ ( i + 1 ) % ring.length ], u = q[ 0 ] - p[ 0 ], v = q[ 1 ] - p[ 1 ], t = Math.max( 0, Math.min( 1, ( ( a - p[ 0 ] ) * u + ( b - p[ 1 ] ) * v ) / Math.max( 1e-12, u * u + v * v ) ) );
		far = Math.min( far, Math.hypot( p[ 0 ] + u * t - a, p[ 1 ] + v * t - b ) );
		if ( p[ 1 ] > b !== q[ 1 ] > b && a < u * ( b - p[ 1 ] ) / v + p[ 0 ] ) inside = ! inside;

	} );
	return inside ? far : - far;

}

/** What a line along the first axis covers of an area at a height `b`: from where to where. */
export function crossingsAt( area: Area, b: number ): Array<[ number, number ]> {

	const cuts: number[] = [];
	for ( const ring of rings( area ) ) ring.forEach( ( p, i ) => { const q = ring[ ( i + 1 ) % ring.length ]; if ( p[ 1 ] > b !== q[ 1 ] > b ) cuts.push( p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * ( b - p[ 1 ] ) / ( q[ 1 ] - p[ 1 ] ) ); } );
	cuts.sort( ( p, q ) => p - q );
	return Array.from( { length: cuts.length >> 1 }, ( _, k ): [ number, number ] => [ cuts[ 2 * k ], cuts[ 2 * k + 1 ] ] ).filter( ( [ p, q ] ) => q - p > 1e-4 );

}
/** Lines along the first axis over the whole area, `broad` wide each and `apart` from middle to middle, spread evenly from side to side: a line is as long as all of its breadth lies within. `end`: whether the first and the last lie in the edge. */
export function linesOver( area: Area, apart: number, broad: number, end = true ): Array<{ b: number; from: number; to: number }> {

	const [ , , low, high ] = boundsOf( area ), room = high - low - ( end ? broad : 0 ), n = Math.max( 1, Math.ceil( room / apart - 1e-6 ) ), out: Array<{ b: number; from: number; to: number }> = [];
	for ( let k = 0; k < n + ( end ? 1 : 0 ); k ++ ) {

		const b = end ? low + broad / 2 + room * k / n : low + room * ( k + 0.5 ) / n, e = 0.49 * broad, [ one, two ] = [ crossingsAt( area, b - e ), crossingsAt( area, b + e ) ];
		for ( const [ p, q ] of one ) for ( const [ r, s ] of two ) if ( Math.min( q, s ) - Math.max( p, r ) > 0.02 ) out.push( { b, from: Math.max( p, r ), to: Math.min( q, s ) } );

	}
	return out;

}

/** What is left of an oblong when others are cut out of it: whole strips beside them, and what stands under and over each. */
export function lessBy( [ a0, a1, b0, b1 ]: Oblong, cuts: readonly Oblong[], least = 0.004 ): Oblong[] {

	const met = cuts.find( ( [ p, q, r, s ] ) => Math.min( a1, q ) - Math.max( a0, p ) > 1e-6 && Math.min( b1, s ) - Math.max( b0, r ) > 1e-6 );
	if ( a1 - a0 < least || b1 - b0 < least ) return [];
	if ( ! met ) return [ [ a0, a1, b0, b1 ] ];
	const [ p, q, r, s ] = met, left = Math.max( a0, p ), right = Math.min( a1, q ), rest = cuts.filter( ( c ) => c !== met );
	return ( [ [ a0, left, b0, b1 ], [ right, a1, b0, b1 ], [ left, right, b0, Math.max( b0, r ) ], [ left, right, Math.min( b1, s ), b1 ] ] as Oblong[] ).flatMap( ( o ) => lessBy( o, rest, least ) );

}
/** An area as the fewest oblongs side by side, if all its edges run along or across; null if one does not. */
export function oblongsOf( area: Area ): Oblong[] | null {

	const e = 1e-3;
	for ( const ring of rings( area ) ) for ( let i = 0; i < ring.length; i ++ ) { const p = ring[ i ], q = ring[ ( i + 1 ) % ring.length ]; if ( Math.abs( p[ 0 ] - q[ 0 ] ) > e && Math.abs( p[ 1 ] - q[ 1 ] ) > e ) return null; }
	// (strips between the heights at which its plan changes, and those of one breadth over one another joined)
	const levels = [ ...new Set( rings( area ).flat().map( ( p ) => Math.round( p[ 1 ] * 1e4 ) / 1e4 ) ) ].sort( ( p, q ) => p - q ), out: Array<[ number, number, number, number ]> = [];
	for ( let k = 1; k < levels.length; k ++ ) for ( const [ p, q ] of crossingsAt( area, ( levels[ k - 1 ] + levels[ k ] ) / 2 ) ) {

		const under = out.find( ( o ) => Math.abs( o[ 0 ] - p ) < e && Math.abs( o[ 1 ] - q ) < e && Math.abs( o[ 3 ] - levels[ k - 1 ] ) < e );
		if ( under ) under[ 3 ] = levels[ k ]; else out.push( [ p, q, levels[ k - 1 ], levels[ k ] ] );

	}
	return out;

}

/** How pieces are set out over an area. */
export interface Setting {
	/** a piece, and the joints beside it and over it */
	size: Spot;
	joint: Spot;
	/** where a joint lies: at the left edge and the foot, or so that what is cut at both ends is alike; how much further each row goes than the one under it, a share of a piece */
	from?: 'side' | 'middle';
	shift?: number;
	/** pieces give way a little so that whole ones fill it: no cuts but at openings */
	fits?: boolean;
}
export interface Piece { at: Oblong; whole: boolean; col: number; row: number }
/** Sets out pieces over an area whose holes are oblongs. A piece an opening takes a corner of comes out as the two or three it is cut to. */
export function setOut( area: Area, { size: [ w, h ], joint: [ jw, jh ], from = 'side', shift = 0, fits = false }: Setting ): Piece[] {

	const [ a0, a1, b0, b1 ] = boundsOf( area ), [ long, high ] = [ a1 - a0, b1 - b0 ], out: Piece[] = [], solid = oblongsOf( area ), cuts = area.holes.map( ( ring ) => boundsOf( { corners: ring } ) );
	const pitch = ( all: number, one: number, joint: number ) => fits ? ( all + joint ) / Math.max( 1, Math.round( ( all + joint ) / ( one + joint ) ) ) : one + joint, pw = pitch( long, w, jw ), ph = pitch( high, h, jh );
	// (from the middle: a row begins and ends with pieces cut alike, neither of them a splinter)
	const start = ( all: number, one: number, joint: number ) => { const n = Math.floor( ( all + joint ) / one + 1e-6 ), left = all + joint - n * one; return from === 'side' || fits || left < 0.02 ? 0 : ( left < 0.5 * one && n > 1 ? left + one : left ) / 2 - one; };
	const sa = start( long, pw, jw ), sb = start( high, ph, jh ), e = 1e-3;
	for ( let row = 0, b = b0 + sb; b < b1 - e; row ++, b += ph ) for ( let col = 0, a = a0 + sa - ( ( shift * row ) % 1 ) * pw; a < a1 - e; col ++, a += pw ) {

		const box: Oblong = [ Math.max( a, a0 ), Math.min( a + pw - jw, a1 ), Math.max( b, b0 ), Math.min( b + ph - jh, b1 ) ];
		if ( box[ 1 ] - box[ 0 ] < 0.004 || box[ 3 ] - box[ 2 ] < 0.004 ) continue;
		const parts = solid && area.corners.length > 4 ? solid.flatMap( ( [ p, q, r, s ] ) => { const o: Oblong = [ Math.max( box[ 0 ], p ), Math.min( box[ 1 ], q ), Math.max( box[ 2 ], r ), Math.min( box[ 3 ], s ) ]; return o[ 1 ] - o[ 0 ] > 0.004 && o[ 3 ] - o[ 2 ] > 0.004 ? [ o ] : []; } ) : lessBy( box, cuts );
		for ( const at of parts ) if ( solid || within( area, ( at[ 0 ] + at[ 1 ] ) / 2, ( at[ 2 ] + at[ 3 ] ) / 2 ) > - 0.2 * Math.min( w, h ) ) out.push( { at, col, row, whole: Math.abs( at[ 1 ] - at[ 0 ] - pw + jw ) < e && Math.abs( at[ 3 ] - at[ 2 ] - ph + jh ) < e } );

	}
	return unsplintered( out, [ w, h ], [ jw, jh ] );

}

/** Nobody cuts a splinter: the piece beside it, or the one under or over it, is left that much larger. */
function unsplintered( pieces: Piece[], [ w, h ]: Spot, [ jw, jh ]: Spot ): Piece[] {

	const thin = [ Math.min( 0.18 * w, 0.045 ), Math.min( 0.18 * h, 0.045 ) ], e = 2e-3, near = ( a: number, b: number ) => Math.abs( a - b ) < e, gone = new Set<Piece>(), rows = new Map<number, Piece[]>();
	for ( const p of pieces ) rows.set( p.row, [ ...rows.get( p.row ) ?? [], p ] );
	for ( const p of pieces ) {

		const { at: [ a0, a1, b0, b1 ], row } = p, k = a1 - a0 < thin[ 0 ] ? 0 : b1 - b0 < thin[ 1 ] ? 1 : null;
		if ( k === null ) continue;
		const beside = k ? [ ...rows.get( row - 1 ) ?? [], ...rows.get( row + 1 ) ?? [], ...rows.get( row )! ] : rows.get( row )!;
		const other = beside.find( ( q ) => q !== p && ! gone.has( q ) && ( k ? near( q.at[ 0 ], a0 ) && near( q.at[ 1 ], a1 ) && ( near( q.at[ 3 ] + jh, b0 ) || near( b1 + jh, q.at[ 2 ] ) ) : near( q.at[ 2 ], b0 ) && near( q.at[ 3 ], b1 ) && ( near( q.at[ 1 ] + jw, a0 ) || near( a1 + jw, q.at[ 0 ] ) ) ) );
		if ( ! other ) continue;
		other.at = [ Math.min( a0, other.at[ 0 ] ), Math.max( a1, other.at[ 1 ] ), Math.min( b0, other.at[ 2 ] ), Math.max( b1, other.at[ 3 ] ) ];
		other.whole = false;
		gone.add( p );

	}
	return gone.size ? pieces.filter( ( p ) => ! gone.has( p ) ) : pieces;

}
