// A body unrolled: how far its skin lies from the line down its middle, row after row along that line and all the way round it.
//
// A snake, a fish, a bird, a lizard, a turtle's neck and a leg are all this: sections round a line. Told so, every one of them
// is a map of the same rows and columns, however its scan was bent ( unroll.mjs makes it so ), and the same place of the map is
// the same place of the animal: the snout, the eye, the corner of the mouth, the nape, the breast, the vent. So a new animal is a
// sum of maps, row by row, laid along a line of its own. The body is the same on both sides, so a map holds half the way round,
// from the back ( column 0 ) to the belly.
//
// Its two ends are rounded: there the rows do not lie across the line but fan out about the line's end, from straight
// ahead ( row 0 ) until they lie across it.
import { add, clamp, cross, mix, size, smooth, squareTo, sub, unit, type Vec } from '../../../packages/render/creature/Vec.ts';
import type { Solid } from './volume.ts';

/** A map's knots, the places that every animal of its sort has, and how many rows lie between them. */
export interface Sort { knots: readonly string[]; rows: readonly number[]; front: number; rear: number }

export const SORTS = {
	/** from the snout to the end of the tail; a bird's ends at its tail's root, a fish's where its fin begins */
	body: { knots: [ 'snout', 'eye', 'gape', 'nape', 'breast', 'waist', 'vent', 'tip' ], rows: [ 48, 40, 40, 72, 72, 72, 136 ], front: 48, rear: 12 },
	/** from where it leaves the body to the tip of its longest toe, or of its flipper */
	limb: { knots: [ 'root', 'knee', 'heel', 'ball', 'end' ], rows: [ 40, 40, 36, 36 ], front: 8, rear: 24 },
	/** a turtle's shell, along the body */
	shell: { knots: [ 'front', 'middle', 'back' ], rows: [ 56, 56 ], front: 64, rear: 64 },
} satisfies Record<string, Sort>;
export type SortName = keyof typeof SORTS;

/** So many columns lie between the back and the belly. */
export const ROUND = 128;
export const COLUMNS = ROUND + 1;

/** The row that each knot lies on, and how many there are in all. */
export function rowsOf( sort: SortName ) {

	const { knots, rows, front, rear } = SORTS[ sort ], at: Record<string, number> = {};
	let row = front;
	knots.forEach( ( k, i ) => { at[ k ] = row; row += rows[ i ] ?? 0; } );
	return { at, first: front, last: row, all: row + rear + 1 };

}

/** Where an eye lies on a map: the row and the column of its middle, how far that is from the line, and the ball's radius. */
export interface Eye { row: number; column: number; out: number; r: number }

export interface Sleeve {
	sort: SortName;
	/** how far each row across the line lies behind the one before it; nought where they fan out */
	step: Float32Array;
	/** how steeply the line rises there towards the front, radians, as the animal stood */
	rise: Float32Array;
	/** how far the skin is from the line, `COLUMNS` a row */
	far: Float32Array;
	eye?: Eye;
	/** the row on the snout's end where the lips of a mouth that stands open begin: what lies before it is the hollow */
	lip?: number;
	/** where its knots lay on the scan: so the parts of one animal are put together again */
	places: Vec[];
	/** how thick its trunk is at its thickest, in the mean, where the map itself does not tell: of a head alone, of a body in a shell */
	thick?: number;
	credit: string;
}

/** A map as a file: how long its header is, the header, and its three arrays. */
export function writeSleeve( { step, rise, far, ...told }: Sleeve ): Uint8Array {

	const text = new TextEncoder().encode( JSON.stringify( told ) ), from = 4 + Math.ceil( text.length / 4 ) * 4, all = [ step, rise, far ], out = new Uint8Array( from + all.reduce( ( s, a ) => s + a.byteLength, 0 ) ).fill( 32, 4, from );
	new DataView( out.buffer ).setUint32( 0, from - 4, true );
	out.set( text, 4 );
	let at = from;
	for ( const a of all ) { out.set( new Uint8Array( a.buffer, a.byteOffset, a.byteLength ), at ); at += a.byteLength; }
	return out;

}

export function readSleeve( file: Uint8Array ): Sleeve {

	const b = file.buffer.slice( file.byteOffset, file.byteOffset + file.byteLength ) as ArrayBuffer, from = 4 + new DataView( b ).getUint32( 0, true ), told = JSON.parse( new TextDecoder().decode( new Uint8Array( b, 4, from - 4 ) ) ) as Omit<Sleeve, 'step' | 'rise' | 'far'>, { all } = rowsOf( told.sort );
	return { ...told, step: new Float32Array( b, from, all ), rise: new Float32Array( b, from + all * 4, all ), far: new Float32Array( b, from + all * 8, all * COLUMNS ) };

}

/** A map's line laid out: for every row its middle on the line, which way the line goes on to the rear there, and which way its column 0 lies. */
export interface Line { at: Vec[]; back: Vec[]; up: Vec[] }

/** Laid in the body's middle, from its place `from` at the knot `on`, each row's line rising by `rise` ( radians, towards the front ). */
export function laid( { sort, step }: Pick<Sleeve, 'sort' | 'step'>, rise: ArrayLike<number>, on: string, from: Vec ): Line {

	const { at: rows, all } = rowsOf( sort ), P: Vec[] = [ [ 0, 0, 0 ] ], back: Vec[] = [], up: Vec[] = [];
	for ( let r = 0; r < all; r ++ ) { const a = rise[ r ]; back.push( [ 0, - Math.sin( a ), - Math.cos( a ) ] ); up.push( [ 0, Math.cos( a ), - Math.sin( a ) ] ); }
	for ( let r = 1; r < all; r ++ ) P.push( add( P[ r - 1 ], unit( add( back[ r - 1 ], back[ r ] ) ), step[ r ] ) );
	const by = sub( from, P[ rows[ on ] ] );
	return { at: P.map( ( p ) => add( p, by ) ), back, up };

}

/** Laid through the places of its knots, bending between them; `front`: which way its column 0 looks, there where the line is not that way itself. */
export function through( sort: SortName, places: readonly Vec[], front: Vec ): Line & { step: Float32Array } {

	const { at: rows, all, first, last } = rowsOf( sort ), knots = SORTS[ sort ].knots.map( ( k ) => rows[ k ] ), at: Vec[] = [];
	for ( let r = 0; r < all; r ++ ) { const q = clamp( r, first, last ); let k = 0; while ( k < knots.length - 2 && q > knots[ k + 1 ] ) k ++; const t = ( q - knots[ k ] ) / ( knots[ k + 1 ] - knots[ k ] ); at.push( [ 0, 1, 2 ].map( ( c ) => mix( places[ k ][ c ], places[ k + 1 ][ c ], t ) ) as Vec ); }
	// ( a joint is no corner: its bend is spread over the rows about it )
	for ( let turn = 0; turn < 30; turn ++ ) { const was = at.slice(); for ( let r = first + 1; r < last; r ++ ) at[ r ] = [ 0, 1, 2 ].map( ( c ) => was[ r ][ c ] / 2 + ( was[ r - 1 ][ c ] + was[ r + 1 ][ c ] ) / 4 ) as Vec; }
	const back: Vec[] = [], up: Vec[] = [], step = new Float32Array( all );
	let u = front;
	for ( let r = 0; r < all; r ++ ) { const t = unit( sub( at[ clamp( r + 2, first + 1, last ) ], at[ clamp( r - 2, first, last - 1 ) ] ) ); u = squareTo( u, t ); back.push( t ); up.push( u ); if ( r > first && r <= last ) step[ r ] = size( sub( at[ r ], at[ r - 1 ] ) ); }
	return { at, back, up, step };

}

/** How far from straight ahead a row's way out leans, radians: a quarter turn where it lies across the line. */
export function leanOf( sort: SortName, row: number ) {

	const { first, last } = rowsOf( sort ), { rear } = SORTS[ sort ];
	return row < first ? Math.PI / 2 * row / first : row > last ? Math.PI / 2 * ( 1 + ( row - last ) / rear ) : Math.PI / 2;

}

/** The place on the skin at a row and a column of a laid map, both may lie between two. */
export function placeOn( { sort, far }: Pick<Sleeve, 'sort' | 'far'>, { at, back, up }: Line, row: number, column: number, out?: number ): Vec {

	const r = Math.min( at.length - 2, Math.floor( row ) ), f = row - r, c = Math.min( ROUND - 1, Math.floor( column ) ), g = column - c, F = ( a: number, b: number ) => far[ a * COLUMNS + b ], d = out ?? mix( mix( F( r, c ), F( r, c + 1 ), g ), mix( F( r + 1, c ), F( r + 1, c + 1 ), g ), f );
	const mid = ( a: readonly Vec[] ) => add( a[ r ], sub( a[ r + 1 ], a[ r ] ), f ), T = unit( mid( back ) ), U = squareTo( mid( up ), T ), S = cross( T, U ), lean = leanOf( sort, row ), turn = Math.PI * column / ROUND, side = S[ 0 ] < 0 ? - 1 : 1;
	return add( add( add( mid( at ), T, - d * Math.cos( lean ) ), U, d * Math.sin( lean ) * Math.cos( turn ) ), S, side * d * Math.sin( lean ) * Math.sin( turn ) );

}

const PIECE = 12;

/** A laid map as a solid that others may run into ( moulded.mjs ), and which row of it a point lies on. */
export function sleeve( { sort, far }: Pick<Sleeve, 'sort' | 'far'>, { at, back, up }: Line ): Solid & { row: ( x: number, y: number, z: number ) => number } {

	const { first, last, all } = rowsOf( sort ), { front, rear } = SORTS[ sort ], P = new Float64Array( all * 3 ), T = new Float64Array( all * 3 ), U = new Float64Array( all * 3 ), S = new Float64Array( all * 3 ), widest = new Float64Array( all );
	for ( let r = 0; r < all; r ++ ) { const t = unit( back[ r ] ), u = squareTo( up[ r ], t ), s = cross( t, u ), k = s[ 0 ] < 0 ? - 1 : 1; P.set( at[ r ], r * 3 ); T.set( t, r * 3 ); U.set( u, r * 3 ); S.set( [ s[ 0 ] * k, s[ 1 ] * k, s[ 2 ] * k ], r * 3 ); for ( let c = 0; c < COLUMNS; c ++ ) widest[ r ] = Math.max( widest[ r ], far[ r * COLUMNS + c ] ); }
	// pieces of the line, each within a ball
	const balls: { from: number; to: number; at: Vec; r: number }[] = [];
	const ballOf = ( from: number, to: number, a: number, b: number ) => { const m = Math.round( ( a + b ) / 2 ), mid: Vec = [ P[ m * 3 ], P[ m * 3 + 1 ], P[ m * 3 + 2 ] ]; let r = 0; for ( let k = from; k <= to; k ++ ) r = Math.max( r, size( sub( mid, [ P[ k * 3 ], P[ k * 3 + 1 ], P[ k * 3 + 2 ] ] ) ) + widest[ k ] ); balls.push( { from, to, at: mid, r } ); };
	ballOf( 0, first, first, first );
	for ( let r = first; r < last; r += PIECE ) ballOf( r, Math.min( last, r + PIECE ), r, Math.min( last, r + PIECE ) );
	ballOf( last, all - 1, last, last );
	const middle = balls.reduce( ( a, b ) => add( a, b.at, 1 / balls.length ), [ 0, 0, 0 ] as Vec ), reach = Math.max( ...balls.map( ( b ) => size( sub( b.at, middle ) ) + b.r ) );
	/** How far outside the skin, along the way out at a row and the turn about the line there, less where the skin runs aslant to that. */
	const outside = ( row: number, turn: number, d: number, apart: number ) => {

		const r = Math.min( all - 2, Math.floor( row ) ), f = row - r, w = clamp( turn / Math.PI * ROUND, 0, ROUND - 1e-6 ), c = Math.floor( w ), g = w - c, o = r * COLUMNS + c, a = far[ o ], b = far[ o + 1 ], e = far[ o + COLUMNS ], h = far[ o + COLUMNS + 1 ];
		const R = ( a + ( b - a ) * g ) * ( 1 - f ) + ( e + ( h - e ) * g ) * f, round = ( ( b - a ) * ( 1 - f ) + ( h - e ) * f ) * ROUND / Math.PI / Math.max( R, 1e-6 ), along = ( ( e - a ) * ( 1 - g ) + ( h - b ) * g ) / Math.max( apart, 1e-6 );
		return ( d - R ) / Math.sqrt( 1 + round * round + along * along );

	};
	let found = 0;
	const ask = ( x: number, y: number, z: number ) => {

		let best = Infinity, least = Infinity;
		for ( let b = 0; b < balls.length; b ++ ) {

			const { from, to, at: m, r: big } = balls[ b ], off = Math.hypot( x - m[ 0 ], y - m[ 1 ], z - m[ 2 ] ) - big;
			if ( off > best ) continue;
			least = Math.min( least, Math.max( off, 0 ) );
			// ( from so far off the ball stands for what is in it )
			if ( off > 0.2 * big ) continue;
			const end = b === 0 ? 0 : b === balls.length - 1 ? 1 : - 1;
			if ( end >= 0 ) {

				const r = end ? last : first, j = r * 3, dx = x - P[ j ], dy = y - P[ j + 1 ], dz = z - P[ j + 2 ], a = dx * T[ j ] + dy * T[ j + 1 ] + dz * T[ j + 2 ];
				if ( end ? a < 0 : a > 0 ) continue;
				const u = dx * U[ j ] + dy * U[ j + 1 ] + dz * U[ j + 2 ], s = dx * S[ j ] + dy * S[ j + 1 ] + dz * S[ j + 2 ], d = Math.hypot( a, u, s ), lean = Math.atan2( Math.hypot( u, s ), Math.abs( a ) ) / ( Math.PI / 2 ), row = end ? last + ( 1 - lean ) * rear : lean * front, e = outside( clamp( row, 0, all - 1 - 1e-6 ), Math.atan2( Math.abs( s ), u ), d, Math.PI / 2 / ( end ? rear : front ) * Math.max( d, 1e-6 ) );
				if ( e < best ) { best = e; found = row; }
				continue;

			}
			let was = ( x - P[ from * 3 ] ) * T[ from * 3 ] + ( y - P[ from * 3 + 1 ] ) * T[ from * 3 + 1 ] + ( z - P[ from * 3 + 2 ] ) * T[ from * 3 + 2 ];
			for ( let r = from + 1, j = r * 3; r <= to; r ++, j += 3 ) {

				const a = ( x - P[ j ] ) * T[ j ] + ( y - P[ j + 1 ] ) * T[ j + 1 ] + ( z - P[ j + 2 ] ) * T[ j + 2 ];
				if ( was >= 0 && a < 0 ) {

					const f = was / ( was - a ), i = j - 3, o = ( A: Float64Array, c: number ) => A[ i + c ] + ( A[ j + c ] - A[ i + c ] ) * f, dx = x - o( P, 0 ), dy = y - o( P, 1 ), dz = z - o( P, 2 );
					const u = dx * o( U, 0 ) + dy * o( U, 1 ) + dz * o( U, 2 ), s = dx * o( S, 0 ) + dy * o( S, 1 ) + dz * o( S, 2 ), e = outside( r - 1 + f, Math.atan2( Math.abs( s ), u ), Math.hypot( u, s ), Math.hypot( P[ j ] - P[ i ], P[ j + 1 ] - P[ i + 1 ], P[ j + 2 ] - P[ i + 2 ] ) );
					if ( e < best ) { best = e; found = r - 1 + f; }

				}
				was = a;

			}

		}
		return best === Infinity ? least + 1e-3 : best;

	};
	return { middle, reach, at: ask, row: ( x, y, z ) => { found = first; ask( x, y, z ); return found; } };

}

/** How much of each region of a body a row belongs to: they pass into one another about the knots between them. */
export function regionsAlong( sort: SortName, of: Record<string, [ string, string ]>, soft = 10 ): Record<string, Float32Array> {

	const { at, all } = rowsOf( sort ), { knots } = SORTS[ sort ];
	return Object.fromEntries( Object.entries( of ).map( ( [ name, [ a, b ] ] ) => [ name, Float32Array.from( { length: all }, ( _, r ) => ( a === knots[ 0 ] ? 1 : smooth( at[ a ] - soft, at[ a ] + soft, r ) ) * ( b === knots.at( - 1 ) ? 1 : 1 - smooth( at[ b ] - soft, at[ b ] + soft, r ) ) ) ] ) );

}
