// The plates of a turtle's shell. They lie on every shell in the same order, five along its back, four on either flank and
// twelve round its rim, with six pairs on its floor; so they are drawn on whatever form a shell has from its outline alone.
// What a point of the shell is told is how far it lies from the nearest seam and which way from its plate's middle: the lines
// a plate grew by run beside its seams, year after year, and its rays out from its middle, and both stay sharp however coarse the skin is.
import type { Ground } from './Regions.ts';
import { add, clamp, cross, dot, mix, size, squareTo, sub, unit, type Vec } from './Vec.ts';

export interface ShellLook {
	/** a plate's colour in its middle, which is its oldest part, and at its edge; the seams' */
	middle: Vec;
	edge: Vec;
	seam: Vec;
	/** the same of its floor, where that is another */
	under?: { middle: Vec; edge: Vec };
	/** so many lines it grew by lie between a plate's middle and its seams, and how high they stand, 1 as a rule */
	lines: number;
	deep?: number;
	/** how broad a seam is, in the kind's unit */
	broad?: number;
	/** rays from a plate's middle: about so many, of this colour, over such a share of it */
	rays?: { many: number; colour: Vec; share: number };
	/** how rough it is, and how unlike two places of it are in colour */
	rough: number;
	cloud?: number;
}

export interface Shelled {
	/** how far each point is from the nearest seam, in the kind's unit; and what share of the way from its plate's middle to there */
	seam: Float32Array;
	out: Float32Array;
	/** the way from its plate's middle, as a pair, turned by chance from plate to plate */
	ray: Float32Array;
	/** 1 on the floor */
	under: Float32Array;
	/** a number of its plate's own, 0 to 1 */
	plate: Float32Array;
}

/** Where the seams across the back and across the flanks lie, along the shell from its front, and how broad the back's plates are there. */
const BACK = [ 0.19, 0.37, 0.57, 0.77 ], FLANK = [ 0.28, 0.47, 0.67 ], FLOOR = [ 0.15, 0.31, 0.5, 0.68, 0.85 ], RIM = 12, NARROW = 0.25, WIDE = 0.35;

export function shellOn( { skin, bones, regions }: Ground, bone: string ): Shelled {

	const P = skin.position, N = skin.normal, n = P.length / 3, on: number[] = [], share = regions.share.shell, out: Shelled = { seam: new Float32Array( n ).fill( 1e3 ), out: new Float32Array( n ), ray: new Float32Array( n * 2 ), under: new Float32Array( n ), plate: new Float32Array( n ) };
	for ( let i = 0; i < n; i ++ ) if ( share[ i ] > 0.4 ) on.push( i );
	if ( ! on.length ) throw new Error( 'there is no shell to draw plates on' );
	// its outline from above: how wide it is and how high its rim there, from the front to the rear
	const MANY = 90, wide = new Float64Array( MANY ), rim = new Float64Array( MANY ), front = Math.max( ...[ 'from', 'to' ].map( ( k ) => bones[ k as 'from' | 'to' ][ bones.find( bone ) ][ 2 ] ), on.reduce( ( a, i ) => Math.max( a, P[ i * 3 + 2 ] ), - Infinity ) ), rear = on.reduce( ( a, i ) => Math.min( a, P[ i * 3 + 2 ] ), Infinity ), long = front - rear, shareOf = ( z: number ) => clamp( ( front - z ) / long, 0, 1 );
	for ( const i of on ) { const b = Math.min( MANY - 1, Math.floor( shareOf( P[ i * 3 + 2 ] ) * MANY ) ), x = Math.abs( P[ i * 3 ] ); if ( x > wide[ b ] ) { wide[ b ] = x; rim[ b ] = P[ i * 3 + 1 ]; } }
	for ( let turn = 0; turn < 3; turn ++ ) for ( const a of [ wide, rim ] ) { const was = a.slice(); for ( let b = 1; b < MANY - 1; b ++ ) a[ b ] = ( was[ b - 1 ] + 2 * was[ b ] + was[ b + 1 ] ) / 4; }
	const of = ( a: Float64Array, u: number ) => { const q = clamp( u * MANY - 0.5, 0, MANY - 1.001 ), b = Math.floor( q ); return mix( a[ b ], a[ b + 1 ], q - b ); }, broadest = wide.reduce( ( a, b ) => Math.max( a, b ), 0 ), border = 0.17 * broadest;
	type Flat = [ number, number ];
	const line: Flat[] = [ [ 0, front ], ...Array.from( { length: MANY + 1 }, ( _, b ): Flat => [ of( wide, b / MANY ), front - long * b / MANY ] ), [ 0, rear ] ], gone = [ 0 ];
	for ( let k = 1; k < line.length; k ++ ) gone.push( gone[ k - 1 ] + Math.hypot( line[ k ][ 0 ] - line[ k - 1 ][ 0 ], line[ k ][ 1 ] - line[ k - 1 ][ 1 ] ) );
	const all = gone[ gone.length - 1 ], edgeAt = ( a: number ): Flat => { const s = clamp( a, 0, 1 ) * all; let k = 0; while ( k < gone.length - 2 && gone[ k + 1 ] < s ) k ++; const t = ( s - gone[ k ] ) / ( gone[ k + 1 ] - gone[ k ] || 1 ); return [ mix( line[ k ][ 0 ], line[ k + 1 ][ 0 ], t ), mix( line[ k ][ 1 ], line[ k + 1 ][ 1 ], t ) ]; };
	/** The rim's inner line: so far in from the outline. */
	const inAt = ( a: number, by: number ): Flat => { const [ p, q, m ] = [ edgeAt( a - 0.03 ), edgeAt( a + 0.03 ), edgeAt( a ) ], d = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) || 1, v: Flat = a < 0.02 ? [ 0, - 1 ] : a > 0.98 ? [ 0, 1 ] : [ ( q[ 1 ] - p[ 1 ] ) / d, - ( q[ 0 ] - p[ 0 ] ) / d ]; return [ Math.max( 0, m[ 0 ] + v[ 0 ] * by ), m[ 1 ] + v[ 1 ] * by ]; };
	const nearestOn = ( x: number, z: number ) => { let best = Infinity, at = 0; for ( let k = 0; k < line.length - 1; k ++ ) { const [ ax, az ] = line[ k ], dx = line[ k + 1 ][ 0 ] - ax, dz = line[ k + 1 ][ 1 ] - az, t = clamp( ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz || 1 ), 0, 1 ), d = Math.hypot( x - ax - t * dx, z - az - t * dz ); if ( d < best ) { best = d; at = ( gone[ k ] + t * ( gone[ k + 1 ] - gone[ k ] ) ) / all; } } return { far: best, at }; };
	// the back's plates are broad where the flanks' seams meet them and narrow at their own
	const zigzag = [ [ 0, NARROW ], ...[ ...BACK.map( ( u ) => [ u, NARROW ] ), ...FLANK.map( ( u ) => [ u, WIDE ] ), [ 0.1, 0.9 * WIDE ], [ 0.88, 0.95 * WIDE ] ].sort( ( a, b ) => a[ 0 ] - b[ 0 ] ), [ 1, 0.8 * NARROW ] ], half = ( u: number ) => { let k = 0; while ( k < zigzag.length - 2 && zigzag[ k + 1 ][ 0 ] < u ) k ++; const [ a, p ] = zigzag[ k ], [ b, q ] = zigzag[ k + 1 ]; return broadest * mix( p, q, ( u - a ) / ( b - a ) ); }, zOf = ( u: number ) => front - long * u;
	const inside = ( [ x, z ]: Flat ) => nearestOn( x, z ).far > 0.96 * border;
	const seams: { flat: Flat[]; under: boolean }[] = [], draw = ( from: Flat, to: Flat, under = false, only = ( _: Flat ) => true ) => { const many = Math.max( 2, Math.ceil( Math.hypot( to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ] ) / 1.5 ) ); seams.push( { flat: Array.from( { length: many + 1 }, ( _, k ): Flat => [ mix( from[ 0 ], to[ 0 ], k / many ), mix( from[ 1 ], to[ 1 ], k / many ) ] ).filter( only ), under } ); };
	for ( let k = 0; k < zigzag.length - 1; k ++ ) { const [ a, b ] = [ zigzag[ k ][ 0 ], zigzag[ k + 1 ][ 0 ] ]; draw( [ half( a ), zOf( a ) ], [ half( b ), zOf( b ) ], false, inside ); }
	for ( const u of BACK ) draw( [ 0, zOf( u ) ], [ half( u ), zOf( u ) ], false, inside );
	for ( const u of FLANK ) draw( [ half( u ), zOf( u ) ], [ broadest, zOf( u + 0.12 * ( u - 0.5 ) ) ], false, inside );
	for ( const u of FLOOR ) draw( [ 0, zOf( u ) ], [ broadest, zOf( u ) ], true, inside );
	draw( [ 0, front ], [ 0, rear ], true, inside );
	const cuts = [ 0.036, ...Array.from( { length: RIM - 1 }, ( _, k ) => 0.036 + 0.964 * ( k + 1 ) / RIM ), 1 ];
	for ( const under of [ false, true ] ) { for ( let k = 0; k < 160; k ++ ) draw( inAt( k / 160, border ), inAt( ( k + 1 ) / 160, border ), under ); for ( const a of cuts ) draw( edgeAt( a ), inAt( a, border ), under ); }
	// the seams are laid onto the shell: each of their points takes the height of the skin there
	const top = ( i: number ) => P[ i * 3 + 1 ] > of( rim, shareOf( P[ i * 3 + 2 ] ) ) - 0.01 * broadest && N[ i * 3 + 1 ] > - 0.35 || N[ i * 3 + 1 ] > 0.1, CELL = 6, cells = new Map<number, number[]>(), key = ( x: number, z: number, u: boolean ) => ( Math.floor( x / CELL ) + 4096 ) * 16384 + ( Math.floor( z / CELL ) + 8192 ) * 2 + Number( u );
	for ( const i of on ) { if ( P[ i * 3 ] < 0 ) continue; const u = ! top( i ), k = key( P[ i * 3 ], P[ i * 3 + 2 ], u ); if ( ! cells.has( k ) ) cells.set( k, [] ); cells.get( k )!.push( i ); }
	const heightAt = ( x: number, z: number, u: boolean ) => { let best = Infinity, y = NaN; for ( let r = 1; r < 5 && best === Infinity; r += 1 ) for ( let a = - r; a <= r; a ++ ) for ( let b = - r; b <= r; b ++ ) for ( const i of cells.get( key( x + a * CELL, z + b * CELL, u ) ) ?? [] ) { const d = ( P[ i * 3 ] - x ) ** 2 + ( P[ i * 3 + 2 ] - z ) ** 2; if ( d < best ) { best = d; y = P[ i * 3 + 1 ]; } } return y; };
	const laid = [ false, true ].map( ( u ) => Float64Array.from( seams.filter( ( s ) => s.under === u ).flatMap( ( s ) => s.flat.flatMap( ( [ x, z ] ) => { const y = heightAt( x, z, u ); return Number.isNaN( y ) ? [] : [ x, y, z ]; } ) ) ) );
	const nameOf = ( x: number, z: number, under: boolean, side: number ) => { const u = shareOf( z ), e = nearestOn( x, z ), past = ( cuts: readonly number[], v: number ) => cuts.filter( ( c ) => v > c ).length; return e.far < border ? ( under ? 300 : 100 ) + ( past( cuts, e.at ) || 0 ) * ( e.at < cuts[ 0 ] ? 0 : side * 1 ) : under ? 400 + side * ( 1 + past( FLOOR, u ) ) : x < half( u ) ? 500 + past( BACK, u ) : 200 + side * ( 1 + past( FLANK, u ) ); };
	const plates = new Map<number, { far: number; at: Vec; up: Vec; sum: number }>(), name = new Int32Array( n );
	for ( const i of on ) {

		const x = Math.abs( P[ i * 3 ] ), y = P[ i * 3 + 1 ], z = P[ i * 3 + 2 ], u = ! top( i ), S = laid[ Number( u ) ];
		let d = Infinity;
		for ( let k = 0; k < S.length; k += 3 ) { const q = ( S[ k ] - x ) ** 2 + ( S[ k + 1 ] - y ) ** 2 + ( S[ k + 2 ] - z ) ** 2; if ( q < d ) d = q; }
		d = Math.sqrt( d );
		const id = name[ i ] = nameOf( x, z, u, Math.sign( P[ i * 3 ] ) || 1 ), w = d ** 6, p = plates.get( id ) ?? { far: 0, at: [ 0, 0, 0 ] as Vec, up: [ 0, 0, 0 ] as Vec, sum: 0 };
		out.seam[ i ] = d; out.under[ i ] = Number( u );
		plates.set( id, { far: Math.max( p.far, d ), at: add( p.at, [ P[ i * 3 ], y, z ], w ), up: add( p.up, [ N[ i * 3 ], N[ i * 3 + 1 ], N[ i * 3 + 2 ] ], w ), sum: p.sum + w } );

	}
	for ( const i of on ) {

		const p = plates.get( name[ i ] )!, own = Math.abs( Math.sin( 12.9898 * name[ i ] + 4.1 ) * 43758.5453 ) % 1, up = unit( p.up ), e = squareTo( [ 0, 0, 1 ], up ), f = cross( up, e ), v = sub( [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], [ p.at[ 0 ] / p.sum, p.at[ 1 ] / p.sum, p.at[ 2 ] / p.sum ] ), a = Math.atan2( dot( v, f ), dot( v, e ) );
		out.out[ i ] = size( v ) < 1e-6 ? 0 : clamp( 1 - out.seam[ i ] / Math.max( p.far, 1e-6 ), 0, 1 );
		out.ray[ i * 2 ] = Math.cos( a ); out.ray[ i * 2 + 1 ] = Math.sin( a ); out.plate[ i ] = own;

	}
	return out;

}
