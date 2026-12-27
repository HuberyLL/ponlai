// What covers a curved face, a dome or a barrel, besides tiles and sheets: rows of pieces that lie on one
// another, shingles or tufts of straw; a coat that stands out in ribs, in a net or in points, in one colour or
// in several by turns; a net of ropes over it.
//
// All of it asks the vault only for its faces ( plan/Vaults.ts ), each a patch from its foot to its crown, so
// what lies on an onion lies on the keel-shaped roof of a gable as well.
import { type Bundle, type Point, type Structure, type ThinSheet, type MadeVec as Vec, growBundle, growPipe, growSheet, wayOf } from '../../../../packages/render/making.ts';
import { type Vault, vaultOf } from '../../../../packages/render/building.ts';
import { keyed } from '../desert/Fields.ts';
import type { Straw } from '../europe/Coverings.ts';
import { type CoatedTimber, X, Y, from, jog, seenBy, timber } from '../Laying.ts';

/** Pieces in rows, each row on the head of the one below. `piece`: a shingle by its outline, its foot at 0 and x up, or a tuft; `shows`: how much of a row is seen; `wide`: how broad a piece is. */
export interface Rows { as: 'rows'; piece: { as: 'shingle'; of: CoatedTimber; line: readonly Point[]; thick: number } | { as: 'tuft'; of: Bundle; thick: number }; long: number; wide: number; shows: number; variants?: number; loose?: number; net?: Net; /** the lowest rows, each a thick skirt whose cut edge stands out over the next: how many, how much of each is seen, how far it leans, radians */ skirt?: { rows: number; shows: number; lean: number } }
/** Ropes over it both ways, aslant or not. */
export interface Net { look: ThinSheet; thick: number; apart: number; off: number; /** and at the top, where what it lies on is thinner */ top?: number; aslant?: boolean; /** it begins so far up */ from?: number; /** the straw of the roof it lies on: `off` is then over the straw and not over the rafters, less than 0 for a rope that presses into it */ upon?: Straw }
/** What stands out of a coat. `ribs`: so many, that turn round it so often on their way up; `points`: a net of pyramids; `folds`: bands that go up and down; `spears`: long strokes of mud like a V on its head, a blunt finger at the top and two legs that run down past the next two rows, each row over the gaps of the last. */
export interface Relief { as: 'ribs' | 'points' | 'folds' | 'spears'; /** round it */ count: number; /** on its way up: turns of a rib, rows of the others */ up: number; high: number; wide?: number }
/** `looks`: by turns for the ribs, the points, the bands. */
export interface Shaped { as: 'shaped'; looks: readonly ThinSheet[]; relief: Relief; net?: Net }

/** A face with the way over it told in metres. */
interface Over { at: ( u: number, v: number ) => Vec; out: ( u: number, v: number ) => Vec; long: number; share: ( l: number ) => number; row: ( v: number ) => number; round: boolean }
const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], less = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], unit = ( a: Vec ): Vec => { const l = Math.hypot( ...a ) || 1; return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ]; };
function facesOf( vault: Vault ): Over[] {

	const { shells } = vaultOf( vault, { outside: true } ), xs = vault.corners.map( ( c ) => c[ 0 ] ), zs = vault.corners.map( ( c ) => c[ 1 ] ), middle: Vec = [ ( Math.min( ...xs ) + Math.max( ...xs ) ) / 2, vault.spring + 0.2 * vault.rise, ( Math.min( ...zs ) + Math.max( ...zs ) ) / 2 ];
	return shells.map( ( { patch, round = false } ): Over => {

		const N = 160, run = [ 0 ], e = 1e-3, at = ( u: number, v: number ) => patch( round ? ( ( u % 1 ) + 1 ) % 1 : u, Math.max( 0, Math.min( 1, v ) ) );
		for ( let i = 1; i <= N; i ++ ) run.push( run[ i - 1 ] + Math.hypot( ...less( at( 0.5, i / N ), at( 0.5, ( i - 1 ) / N ) ) ) );
		const long = run[ N ], raw = ( u: number, v: number ): Vec => { const w = Math.min( 1 - 2 * e, Math.max( 2 * e, v ) ); return unit( cross( less( at( u, w + e ), at( u, w - e ) ), less( at( round ? u + e : Math.min( 1, u + e ), w ), at( round ? u - e : Math.max( 0, u - e ), w ) ) ) ); };
		// (outward, away from the middle of what it covers, wherever on it one asks)
		const p = at( 0.5, 0.3 ), q = raw( 0.5, 0.3 ), sign = q[ 0 ] * ( p[ 0 ] - middle[ 0 ] ) + q[ 1 ] * ( p[ 1 ] - middle[ 1 ] ) + q[ 2 ] * ( p[ 2 ] - middle[ 2 ] ) < 0 ? - 1 : 1;
		return { at, round, long, out: ( u, v ) => { const n = raw( u, v ); return [ sign * n[ 0 ], sign * n[ 1 ], sign * n[ 2 ] ]; }, share: ( l ) => { let i = 1; while ( i < N && run[ i ] < l ) i ++; return ( i - 1 + Math.max( 0, Math.min( 1, ( l - run[ i - 1 ] ) / Math.max( 1e-9, run[ i ] - run[ i - 1 ] ) ) ) ) / N; }, row: ( v ) => { let t = 0; for ( let i = 0; i < 24; i ++ ) t += Math.hypot( ...less( at( ( i + 1 ) / 24, v ), at( i / 24, v ) ) ); return t; } };

	} );

}

/** Rows of pieces over a vault, seen from outside. */
export function rowsLaid( s: Structure, name: string, { piece, long, wide, shows: plain, variants = 5, loose = 1, net, skirt }: Rows, vault: Vault ): void {

	const flat = Math.asin( Math.min( 0.6, 1.6 * piece.thick / long * Math.min( 2, long / plain ) / 2 ) ), hangs = ( k: number ) => skirt && k < skirt.rows ? skirt.shows : plain;
	for ( const face of facesOf( vault ) ) for ( let l = 0, k = 0; l < face.long - 0.1 * plain; l += hangs( k ), k ++ ) {

		const shows = hangs( k ), lean = flat + ( skirt && k < skirt.rows ? skirt.lean : 0 );

		// (the last ones at a point stand together there)
		const v = face.share( l ), across = face.row( v ), n = Math.max( face.round ? 6 : 1, Math.round( across / wide ) ), size = Math.min( 1, across / n / wide );
		for ( let i = 0; i < n; i ++ ) {

			const u = ( i + ( k % 2 ? 0.5 : 0 ) + ( face.round ? 0 : 0.25 ) ) / n + jog( s, 0.06 * loose / n );
			if ( ! face.round && ( u < 0 || u > 1 ) ) continue;
			const p = face.at( u, v ), out = face.out( u, v ), up = unit( less( face.at( u, Math.min( 1, v + 0.01 ) ), face.at( u, Math.max( 0, Math.min( 1, v + 0.01 ) - 0.01 ) ) ) ), turn = jog( s, 0.03 * loose ), c = Math.cos( lean ), d = Math.sin( lean ), side = cross( out, up ), head: Vec = [ 0, 1, 2 ].map( ( e ) => c * up[ e ] - d * out[ e ] + turn * side[ e ] ) as Vec, left: Vec = [ - side[ 0 ], - side[ 1 ], - side[ 2 ] ], older = jog( s, 0.16 );
			if ( piece.as === 'shingle' ) s.place( timber( s, name, { ...piece.of, size: [ long, piece.thick, wide ], form: { kind: 'sawn', line: [ ...piece.line ], thick: piece.thick } }, variants ), from( p, out, piece.thick * 0.7 + d * long * 0.5 ), head, left, { size, older } );
			// (a tuft hangs from its butts, which are under the next two rows)
			else s.place( s.kind( 'tuft', [ long ], variants, ( mesh, seed ) => growBundle( mesh, piece.of, seed ), piece.of ), from( from( p, up, c * long - 0.5 * shows ), out, 0.4 * piece.thick ), [ - head[ 0 ] + 0.03 * jog( s, 1 ), - head[ 1 ], - head[ 2 ] ], out, { step: k, older } );

		}

	}
	if ( net ) netted( s, `${ name } net`, net, vault );

}

/** A coat with something raised in it. */
export function shapedLaid( s: Structure, name: string, { looks, relief: { as, count, up, high, wide = 0.08 }, net }: Shaped, vault: Vault ): void {

	const tri = ( x: number ) => 1 - 2 * Math.abs( x - Math.floor( x ) - 0.5 );
	facesOf( vault ).forEach( ( { at, out, long, share, row, round }, f ) => {

		const whole = row( share( 0.25 * long ) ), rows = new Map<number, number>(), rowAt = ( l: number ) => { const k = Math.round( 24 * l / long ); let r = rows.get( k ); if ( r === undefined ) rows.set( k, r = row( share( k / 24 * long ) ) ); return r; };
		/** how far it stands out there, which of the looks it has, and how far that place is from the next one, metres */
		const told = ( u: number, l: number ): readonly [ number, number, number ] => {

			const t = l / long, w = rowAt( l ) / count;
			if ( as === 'ribs' ) { const p = count * u + up * count * t; return [ high * Math.sqrt( tri( p ) ), Math.floor( p ), tri( p ) / 2 * w ]; }
			if ( as === 'folds' ) { const p = up * t + 0.42 * tri( count * u ); return [ high * Math.sqrt( tri( p ) ), Math.floor( p ), tri( p ) / 2 * long / up * 0.8 ]; }
			if ( as === 'points' ) { const p = count * u + up * t, q = count * u - up * t, m = Math.min( tri( p ), tri( q ) ); return [ high * m, Math.floor( p ) + Math.floor( q ), m / 2 * Math.min( w, long / up ) ]; }
			// (of the rows whose legs come by here the highest stroke is seen)
			const h = long / up, first = Math.floor( l / h );
			let most = 0;
			for ( let k = first; k < Math.min( up, first + 3 ); k ++ ) {

				const down = ( ( k + 1 ) * h - l ) / ( 2.3 * h ), x = Math.abs( ( ( count * u + ( k % 2 ? 0.5 : 0 ) ) % 1 + 1 ) % 1 - 0.5 ) * w, a = 0.31 * w * down, e = Math.max( 0, 1 - Math.max( 0, Math.abs( x - a ) - 0.1 * wide ) / ( 0.62 * wide ) ), head = Math.min( 1, down * 2.3 * h / ( 0.5 * wide ) );
				if ( down > 0 && down < 1 ) most = Math.max( most, e * e * ( 3 - 2 * e ) * Math.sqrt( head ) * ( 1 - 0.5 * down ) );

			}
			return [ high * most * Math.min( 1, Math.max( 0.25, ( 1.02 - t ) * 5 ) ), 0, 1 ];

		};
		looks.forEach( ( look, k ) => {

			const n = seenBy( s, look ), fine = Math.min( n.fine, as === 'spears' ? 0.33 * wide : whole / count / 9 ), hole = looks.length > 1 ? ( u: number, v: number ) => { const [ , which, far ] = told( u / whole + 0.5, long / 2 - v ); return ( ( which % looks.length ) + looks.length ) % looks.length === k ? - far : far; } : undefined;
			s.place( s.kind( `${ name } ${ f } ${ k }`, [ keyed( [ { ...vault, of: '' }, as, count, up, high ] ) ], 1, ( mesh, seed ) => growSheet( mesh, { ...n, unshut: true, fine, along: undefined }, [ whole, long ], ( a, b ) => { const u = a / whole + 0.5, l = long / 2 - b, v = share( l ), p = at( round ? u : u, v ), q = out( u, v ), h = told( u, l )[ 0 ] * Math.min( 1, 8 * ( 1 - l / long ) ); return [ p[ 0 ] + q[ 0 ] * h, p[ 1 ] + q[ 1 ] * h, p[ 2 ] + q[ 2 ] * h ]; }, seed, hole ), look ), [ 0, 0, 0 ], X, Y );

		} );

	} );
	if ( net ) netted( s, `${ name } net`, net, vault );

}

/** A net of ropes over a vault. */
export function netted( s: Structure, name: string, { look, thick, apart, off, aslant = true, from: foot = 0 }: Net, vault: Vault ): void {

	facesOf( vault ).forEach( ( { at, out, long, share, row }, f ) => {

		const n = Math.max( 4, Math.round( row( 0 ) / apart ) ), lines: Vec[][] = [], on = ( u: number, l: number ): Vec => { const v = share( l ); return from( at( u, v ), out( u, v ), off + 0.4 * thick ); }, m = 26;
		if ( aslant ) for ( const e of [ - 1, 1 ] ) for ( let i = 0; i < n; i ++ ) lines.push( Array.from( { length: m + 1 }, ( _, k ) => on( i / n + e * 0.32 * k / m, 0.97 * long * k / m ) ) );
		else { for ( let i = 0; i < n; i ++ ) lines.push( Array.from( { length: m + 1 }, ( _, k ) => on( i / n, foot + ( 0.97 * long - foot ) * k / m ) ) ); for ( let l = foot || apart / 2; l < 0.96 * long; l += apart ) lines.push( Array.from( { length: 49 }, ( _, k ) => on( k / 48, l ) ) ); }
		piped( s, `${ name } ${ f }`, look, lines, thick / 2 );

	} );

}

/** Round things along lines, all in one part: a net, a lattice, a hoop. */
export function piped( s: Structure, name: string, look: ThinSheet, lines: ReadonlyArray<readonly Vec[]>, r: number ): void {

	if ( ! lines.length ) return;
	const k = s.bearing.coarse ?? 1, fine = Math.min( look.fine * k, r * 1.05 ), along = Math.max( fine, Math.min( 0.3, ( look.along ?? 0.05 ) * k ) );
	s.place( s.kind( name, [ keyed( [ lines, r ] ) ], 1, ( mesh, seed ) => lines.forEach( ( line, i ) => growPipe( mesh, { ...look, unshut: true, fine, along }, wayOf( line ), r, seed + i ) ), look ), [ 0, 0, 0 ], X, Y );

}
