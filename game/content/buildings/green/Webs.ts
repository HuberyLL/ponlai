// The skins of what was woven, shingled or daubed and has no straight wall: laid over a net of places, a smooth sheet
// through all of them. Round windows are cut from it as far as its mesh allows no corner to be seen, and a bent rod
// goes round each; the pane behind has the same outline.
import { type Laid, type Structure, type BuildingVec as Vec, seedOf } from '../../../../packages/render/building.ts';
import { noise3 } from '../../../../packages/render/data.ts';
import { type Look, coarseOf } from '../Drawn.ts';
import { type Grow, growing, pane, rod } from '../dense/Shapes.ts';
import { type Eye, type Spread, inEye } from './Place.ts';
import { posed, tubed } from './Strands.ts';
import { BANK, BLADE, CELL, DAUB, SHINGLE, TRUNK, WITHY } from './Stuffs.ts';
import { X, Y } from '../Laying.ts';

const less = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], cross = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], unit = ( v: Readonly<Vec> ): Vec => { const l = Math.hypot( ...v ) || 1; return [ v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l ]; }, far = ( a: Readonly<Vec>, b: Readonly<Vec> ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ), tidy = ( v: number, k = 200 ) => Math.round( v * k ) / k;
const PANE: Look = { surface: 'windowpane', skin: { beds: [ [ 0.4, 0.42, 0.4 ] ], band: 40, differ: 0, drift: [ 1, 0 ], mottle: [], grime: { colour: [ 0.3, 0.28, 0.24 ], most: 0, from: 1 }, edge: 0, top: 0, coats: [], roughness: [ 0.03, 0 ] } };

/** A net read anywhere between its places, `i` from row to row and `k` along one, and the way it looks there, outward from `middle` where that is said. */
interface Web { rows: number; places: number; closed: boolean; at: ( i: number, k: number ) => Vec; out: ( i: number, k: number ) => Vec; long: number; tall: number }
function webOf( net: readonly Vec[][] ): Web {

	const rows = net.length - 1, places = net[ 0 ].length - 1, closed = far( net[ 0 ][ 0 ], net[ 0 ][ places ] ) < 0.01 && far( net[ 0 ][ 0 ], net[ 0 ][ places >> 1 ] ) > 0.2 || far( net[ rows >> 1 ][ 0 ], net[ rows >> 1 ][ places ] ) < 0.01;
	const one = ( i: number, k: number ): Readonly<Vec> => net[ Math.max( 0, Math.min( rows, i ) ) ][ closed ? ( k % places + places ) % places : Math.max( 0, Math.min( places, k ) ) ], four = ( t: number ): readonly number[] => [ - 0.5 * t + t * t - 0.5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, 0.5 * t + 2 * t * t - 1.5 * t ** 3, - 0.5 * t * t + 0.5 * t ** 3 ];
	const at = ( i: number, k: number ): Vec => { const a = Math.max( 0, Math.min( rows - 1, Math.floor( i ) ) ), b = closed ? Math.floor( k ) : Math.max( 0, Math.min( places - 1, Math.floor( k ) ) ), f = four( i - a ), g = four( k - b ), v: Vec = [ 0, 0, 0 ]; for ( let p = 0; p < 4; p ++ ) for ( let q = 0; q < 4; q ++ ) { const w = f[ p ] * g[ q ], o = one( a + p - 1, b + q - 1 ); v[ 0 ] += w * o[ 0 ]; v[ 1 ] += w * o[ 1 ]; v[ 2 ] += w * o[ 2 ]; } return v; };
	let long = 0, tall = 0; for ( let k = 0; k < places; k ++ ) long = Math.max( long, ...net.map( ( r ) => far( r[ k ], r[ k + 1 ] ) * places ) ); for ( let i = 0; i < rows; i ++ ) tall += far( net[ i ][ places >> 1 ], net[ i + 1 ][ places >> 1 ] );
	const middle = net.flat().reduce( ( t, p ): Vec => [ t[ 0 ] + p[ 0 ], t[ 1 ] + p[ 1 ], t[ 2 ] + p[ 2 ] ], [ 0, 0, 0 ] ).map( ( v ) => v / ( rows + 1 ) / ( places + 1 ) ) as Vec, raw = ( i: number, k: number ): Vec => unit( cross( less( at( i, k + 0.05 ), at( i, k - 0.05 ) ), less( at( i + 0.05, k ), at( i - 0.05, k ) ) ) ), n0 = raw( rows / 2, places / 2 + 0.3 ), p0 = less( at( rows / 2, places / 2 + 0.3 ), middle ), turn = n0[ 0 ] * p0[ 0 ] + n0[ 1 ] * ( p0[ 1 ] + 1e-3 ) + n0[ 2 ] * p0[ 2 ] < 0 ? - 1 : 1;
	return { rows, places, closed, at, out: ( i, k ) => { const v = raw( i, k ); return [ v[ 0 ] * turn, v[ 1 ] * turn, v[ 2 ] * turn ]; }, long, tall };

}
const lifted = ( w: Web, i: number, k: number, by: number ): Vec => { const p = w.at( i, k ), n = w.out( i, k ); return [ p[ 0 ] + n[ 0 ] * by, p[ 1 ] + n[ 1 ] * by, p[ 2 ] + n[ 2 ] * by ]; };
/** How far within an opening a place lies, about metres. */
const opened = ( w: Web, eyes: readonly Eye[] ) => ( i: number, k: number ): number => eyes.reduce( ( m, e ) => Math.max( m, inEye( e, i, k, w.places, w.closed ) * Math.min( e.high * w.tall / w.rows, e.wide * w.long / w.places ) ), - 1 );

/** A sheet over a net or a part of it. */
function over( g: Grow, look: Look, w: Web, [ i0, i1, k0, k1 ]: readonly [ number, number, number, number ], at: Readonly<Vec>, { thick = 0, off = 0, fine, hole, rough = 0 }: { thick?: number; off?: number; fine: number; hole?: ( i: number, k: number ) => number; rough?: number } ): void {

	const long = w.long * ( k1 - k0 ) / w.places, tall = w.tall * ( i1 - i0 ) / w.rows, row = ( v: number ) => i0 + ( v / tall + 0.5 ) * ( i1 - i0 ), place = ( u: number ) => k0 + ( u / long + 0.5 ) * ( k1 - k0 ), turn = ( () => { const i = ( i0 + i1 ) / 2, k = ( k0 + k1 ) / 2, n = cross( less( w.at( i + 0.05, k ), w.at( i - 0.05, k ) ), less( w.at( i, k + 0.05 ), w.at( i, k - 0.05 ) ) ), o = w.out( i, k ); return n[ 0 ] * o[ 0 ] + n[ 1 ] * o[ 1 ] + n[ 2 ] * o[ 2 ]; } )(), u0 = turn > 0 ? - 1 : 1;
	// ( `pane` looks the way along × across goes; the side one sees must be the outer one )
	const laid: Laid = ( u, v ) => { const i = row( v ), k = place( u0 * u ); let by = off; /* ( told by the place itself, or the next piece of the skin would not meet this one ) */ if ( rough ) { const [ x, y, z ] = w.at( i, k ); by += rough * ( noise3( x / 0.5, y / 0.5, z / 0.5 ) + 0.5 * noise3( x / 0.15, y / 0.15, z / 0.15 + 7 ) ); } return less( lifted( w, i, k, by ), at ); };
	pane( g, look, [ long, tall ], laid, { thick, fine, hole: hole && ( ( u, v ) => hole( row( v ), place( u0 * u ) ) ) } );

}
/** A bent rod round an opening. */
const framed = ( g: Grow, look: Look, w: Web, e: Eye, at: Readonly<Vec>, r: number, off = 0 ): void => { const line: Vec[] = []; for ( let k = 0; k <= 44; k ++ ) { const a = k / 44 * 2 * Math.PI, i = e.row + e.high * Math.cos( a ); if ( i > - 0.2 && i < w.rows + 0.2 ) line.push( less( lifted( w, Math.max( 0, Math.min( w.rows, i ) ), e.place + e.wide * Math.sin( a ), off ), at ) ); } if ( line.length > 3 ) tubed( g, look, line, line.map( () => r ), { sides: 9, step: 0.06, flutes: 0.2, seed: 3 } ); };

/** Shingles in rows from the eave up, each lying over two below it. */
function shingled( s: Structure, w: Web, { but, thick = 0 }: Spread ): void {

	const coarse = coarseOf( s ), level = Math.abs( w.at( w.rows * 0.8, w.places * 0.25 )[ 1 ] - w.at( w.rows * 0.2, w.places * 0.25 )[ 1 ] ) > Math.abs( w.at( w.rows / 2, w.places * 0.4 )[ 1 ] - w.at( w.rows / 2, w.places * 0.1 )[ 1 ] ), N = level ? w.rows : w.places, M = level ? w.places : w.rows, put = ( a: number, b: number ): readonly [ number, number ] => level ? [ a, b ] : [ b, a ], show = 0.135, wide = 0.115;
	// ( how long the way up is, along its middle )
	const run = [ 0 ]; for ( let k = 1; k <= 4 * N; k ++ ) run.push( run[ k - 1 ] + far( w.at( ...put( ( k - 1 ) / 4, M / 2 ) ), w.at( ...put( k / 4, M / 2 ) ) ) );
	const long = run[ 4 * N ], rows = Math.round( long / show );
	for ( let r = 0; r < rows; r ++ ) {

		const d = ( r + 0.5 ) * long / rows; let q = 1; while ( q < 4 * N && run[ q ] < d ) q ++; const a = ( q - 1 + ( d - run[ q - 1 ] ) / ( run[ q ] - run[ q - 1 ] || 1 ) ) / 4;
		let across = 0; for ( let k = 0; k < M; k ++ ) across += far( w.at( ...put( a, k ) ), w.at( ...put( a, k + 1 ) ) );
		const n = Math.max( 3, Math.round( across / wide ) );
		for ( let k = 0; k < n; k ++ ) {

			const b = ( k + 0.5 * ( r % 2 ) + 0.5 + 0.18 * ( s.rng() - 0.5 ) ) / n * M, [ i, j ] = put( a, b );
			if ( j > w.places && ! w.closed || i > w.rows || but?.( Math.min( w.rows - 1, Math.floor( i ) ), Math.floor( ( j + w.places ) % w.places ) ) ) continue;
			const e = 0.06, p = lifted( w, i, j, thick / 2 + 0.012 ), o = w.out( i, j ), t = less( w.at( ...put( Math.min( N, a + e ), b ) ), w.at( ...put( Math.max( 0, a - e ), b ) ) ), up = unit( t[ 1 ] < 0 ? [ - t[ 0 ], - t[ 1 ], - t[ 2 ] ] : t ), lift = 0.055 + 0.05 * s.rng(), y = unit( [ o[ 0 ] + up[ 0 ] * lift, o[ 1 ] + up[ 1 ] * lift, o[ 2 ] + up[ 2 ] * lift ] ), skew = 0.05 * ( s.rng() - 0.5 ), side = cross( up, o );
			s.place( s.kind( 'split shingle', [ tidy( coarse ) ], 14, ( mesh, own ) => {

				const g = growing( mesh, own, 0.03 * coarse ), l = 0.31 + 0.05 * g.rng(), b0 = wide * ( 0.93 + 0.14 * g.rng() ), f = own % 53, cup = 0.006 * ( g.rng() - 0.3 );
				// ( split, not sawn: ridges along it, thin at its head, its tail frayed )
				pane( g, SHINGLE, [ l, b0 ], ( u, v ) => { const k = u / l + 0.5; return [ u - 0.011 * noise3( v / 0.022, f, 1 ) * Math.max( 0, 1 - 6 * k ), 0.004 + cup * ( 4 * v * v / b0 / b0 ) + 0.0014 * noise3( v / 0.007, f, u / 0.3 ), v ]; }, { thick: 0.009, fine: Math.min( 0.012 * coarse, b0 / 5 ), along: 0.05 * coarse } );

			} ), [ p[ 0 ] + up[ 0 ] * 0.08, p[ 1 ] + up[ 1 ] * 0.08, p[ 2 ] + up[ 2 ] * 0.08 ], [ up[ 0 ] + side[ 0 ] * skew, up[ 1 ] + side[ 1 ] * skew, up[ 2 ] + side[ 2 ] * skew ], y, { older: 0.5 * s.rng() } );

		}

	}

}

/** One leaf that drinks the sun: a blade light comes through, dark cells on it between its veins. */
function sunleaved( s: Structure, { net }: Spread ): void {

	const flat = net.flat(), { at, along, own, key } = posed( [ net[ 0 ][ net[ 0 ].length >> 1 ], ...flat ] ), m = net[ 0 ].length, local = webOf( net.map( ( _, i ) => own.slice( 1 + i * m, 1 + ( i + 1 ) * m ) ) ), coarse = coarseOf( s ), O: Vec = [ 0, 0, 0 ];
	s.place( s.kind( 'sun leaf', [ key, tidy( coarse ) ], 1, ( mesh, seed ) => {

		const g = growing( mesh, seed, 0.03 ), w = local, R = w.rows, P = w.places, mid = P / 2, up = w.out( R / 2, mid )[ 1 ] < 0 ? - 1 : 1;
		over( g, BLADE, w, [ 0, R, 0, P ], O, { thick: 0.004, fine: 0.035 * coarse } );
		tubed( g, TRUNK, Array.from( { length: 9 }, ( _, i ) => lifted( w, R * i / 8, mid, - 0.012 * up ) ), Array.from( { length: 9 }, ( _, i ) => 0.017 - 0.0013 * i ), { sides: 7, step: 0.06 } );
		for ( let i = 0; i < 13; i ++ ) for ( const e of [ - 1, 1 ] ) for ( let q = 0; q < 3; q ++ ) { const a0 = R * ( 0.09 + 0.066 * i ), a1 = a0 + R * 0.057, b0 = mid + e * mid * ( 0.07 + 0.28 * q ), b1 = b0 + e * mid * 0.255, corner = [ [ a0, b0 ], [ a0 + 0.35 * R * 0.057, b1 ], [ a1 + 0.35 * R * 0.057, b1 ], [ a1, b0 ] ] as const; if ( a1 > R * 0.97 ) continue; pane( g, CELL, [ 1, 1 ], ( u, v ) => { const x = 0.5 + u, y = 0.5 + v, [ A, B, C, D ] = corner, f = ( n: 0 | 1 ) => ( A[ n ] * ( 1 - x ) + B[ n ] * x ) * ( 1 - y ) + ( D[ n ] * ( 1 - x ) + C[ n ] * x ) * y; return lifted( w, Math.min( R, f( 0 ) ), f( 1 ), 0.006 * up ); }, { fine: 0.34, thick: 0.002 } ); }
		for ( const e of [ - 1, 1 ] ) tubed( g, TRUNK, Array.from( { length: 12 }, ( _, i ) => lifted( w, R * i / 11, mid + e * mid, 0 ) ), Array.from( { length: 12 }, () => 0.006 ), { sides: 5, step: 0.07 } );

	} ), at, along, Y, { older: 0.2 * s.rng() } );

}

/** Any skin of a place. */
export function spread( s: Structure, skin: Spread ): void {

	const { of, net, thick = 0.02, eyes = [] } = skin, coarse = coarseOf( s ), k = Math.sqrt( coarse );
	if ( of === 'sunleaf' ) { sunleaved( s, skin ); return; }
	const w = webOf( net );
	if ( of === 'shingle' ) { shingled( s, w, skin ); return; }
	const at = net[ 0 ][ 0 ], key = [ seedOf( net.flat().map( ( p ) => less( p, at ).map( ( v ) => tidy( v ) ).join( ',' ) ).join( ';' ) + JSON.stringify( eyes ) ), tidy( coarse ) ], hole = opened( w, eyes );
	if ( of === 'glass' ) { eyes.forEach( ( e, i ) => s.place( s.kind( 'round pane', [ ...key, i ], 1, ( mesh, own ) => over( growing( mesh, own, 0.05 ), PANE, w, [ Math.max( 0, e.row - e.high * 1.08 ), Math.min( w.rows, e.row + e.high * 1.08 ), e.place - e.wide * 1.08, e.place + e.wide * 1.08 ], at, { thick: 0.008, fine: 0.045, hole: ( a, b ) => - hole( a, b ) - 0.01 } ) ), at, X, Y ) ); return; }
	// ( in pieces as wide as a door, so that what is out of sight is not laid; the grown rods round the openings go with the first )
	const parts = Math.max( 1, Math.round( w.long / 3 ) ), step = w.places / parts;
	for ( let p = 0; p < parts; p ++ ) s.place( s.kind( of, [ ...key, p ], 1, ( mesh, own ) => {

		const g = growing( mesh, own, 0.05 ), k0 = p * step, k1 = ( p + 1 ) * step, lap = parts > 1 && ( w.closed || p < parts - 1 ) ? 0.06 * w.places / w.long : 0;
		if ( of === 'bank' ) { over( g, BANK, w, [ 0, w.rows, k0, k1 + lap ], at, { fine: 0.13 * k, rough: 0.16 } ); return; }
		if ( of === 'plaster' ) { over( g, DAUB, w, [ 0, w.rows, k0, k1 + lap ], at, { thick, off: p % 2 ? - 0.003 : 0, fine: 0.05 * k, hole, rough: 0.012 } ); return; }
		// ( stakes, rods woven between them, and behind both a coat of clay the draught does not come through )
		over( g, DAUB, w, [ 0, w.rows, k0, k1 ], at, { thick: 0.02, off: - thick * 0.42, fine: 0.09 * k, hole } );
		const stakes = Math.max( 3, Math.round( w.long / parts / 0.27 ) ), rows = Math.round( w.tall / 0.034 );
		for ( let q = 0; q < stakes; q ++ ) { const b = k0 + q * step / stakes; let line: Vec[] = []; const put = () => { if ( line.length > 2 ) rod( g, WITHY, line, 0.0125 ); line = []; }; for ( let i = 0; i <= 26; i ++ ) { const a = w.rows * i / 26; if ( hole( a, b ) > 0 ) put(); else line.push( less( lifted( w, a, b, 0 ), at ) ); } put(); }
		for ( let r = 0; r < rows; r ++ ) { const a0 = ( r + 0.5 ) / rows * w.rows, side = r % 2 ? 1 : - 1, radius = 0.0095 + 0.004 * g.rng(); let line: Vec[] = []; const put = () => { if ( line.length > 2 ) tubed( g, WITHY, line, line.map( () => radius ), { sides: 5, step: 0.075 * k, seed: r } ); line = []; }; for ( let i = 0; i <= 4 * stakes; i ++ ) { const b = k0 + i * step / stakes / 4, a = a0 + 0.12 * w.rows / rows * noise3( b, r, 5 ); if ( hole( a, b ) > 0 ) put(); else line.push( less( lifted( w, a, b, side * 0.017 * Math.cos( Math.PI * i / 4 ) ), at ) ); } put(); }

	} ), at, X, Y, { older: 0.2 * s.rng() } );
	eyes.forEach( ( e, i ) => s.place( s.kind( 'window ring', [ ...key, i ], 1, ( mesh, own ) => { const g = growing( mesh, own, 0.05 ); framed( g, of === 'plaster' ? TRUNK : WITHY, w, e, at, of === 'plaster' ? 0.075 : 0.045, 0.01 ); if ( of !== 'plaster' ) framed( g, WITHY, w, e, at, 0.02, 0.055 ); } ), at, X, Y ) );

}
