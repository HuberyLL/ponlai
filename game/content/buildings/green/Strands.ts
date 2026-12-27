// What goes from place to place on a green building and is round: the ribs of a steel tree, canes bent into an arch, the
// roots of a fig over a wall, the stems of what climbs, bowls and onion domes, a chain the rain runs down.
//
// Lines that are the same but for where they stand are grown once ( `posed` ). The stems of ivy are thousands and thin as
// a pencil: they are grown together by the cell of the wall they lie on, so that a wall nobody sees costs nothing.
import { type Point, type Structure, type MadeVec as Vec, bentAt, growCulm, growMolten, growPipe, limp, seedOf, wayOf } from '../../../../packages/render/making.ts';
import type { CreptStrand } from '../../../../packages/render/building.ts';
import { mulberry32, noise3 } from '../../../../packages/render/data.ts';
import { type Look, type Member, coarseOf, drawn, drawnAlong, oblong, strip } from '../Drawn.ts';
import { X, Y } from '../Laying.ts';
import { BAMBOOS, straight } from '../china/Bamboos.ts';
import { type Grow, body, growing } from '../dense/Shapes.ts';
import { BOULDER, CABLE, FIBRE, GILT, GLAZED, MOSSY_ROOT, ROOT, SILVER_ROOT, SPRAYED, STEM, TRUNK, WITHY } from './Stuffs.ts';

const less = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], far = ( a: Readonly<Vec>, b: Readonly<Vec> ) => Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ), tidy = ( v: number, k = 200 ) => Math.round( v * k ) / k;
/** Places as they are from the first of them, turned about the upright so that the farthest lies along x: two that differ only in where they stand are the same. */
export function posed( line: readonly Vec[] ): { at: Vec; along: Vec; own: Vec[]; key: number } {

	const at = line[ 0 ], most = line.reduce( ( m, p ) => Math.hypot( p[ 0 ] - at[ 0 ], p[ 2 ] - at[ 2 ] ) > Math.hypot( m[ 0 ] - at[ 0 ], m[ 2 ] - at[ 2 ] ) ? p : m, at ), l = Math.hypot( most[ 0 ] - at[ 0 ], most[ 2 ] - at[ 2 ] ), along: Vec = l > 0.02 ? [ ( most[ 0 ] - at[ 0 ] ) / l, 0, ( most[ 2 ] - at[ 2 ] ) / l ] : X;
	const own = line.map( ( p ): Vec => { const [ x, y, z ] = less( p, at ); return [ x * along[ 0 ] + z * along[ 2 ], y, z * along[ 0 ] - x * along[ 2 ] ]; } );
	return { at, along, own, key: seedOf( own.map( ( p ) => p.map( ( v ) => tidy( v ) ).join( ',' ) ).join( ';' ) ) };

}
/** A smooth tube through some places, its radius said at each; `flutes`: how deep the furrows of its wood are, a share. */
export function tubed( g: Grow, look: Look, line: readonly Vec[], radius: readonly number[], { sides = 9, step = 0.12, flutes = 0, seed = 1 }: { sides?: number; step?: number; flutes?: number; seed?: number } = {} ): void {

	const run = [ 0 ]; line.forEach( ( p, i ) => { if ( i ) run.push( run[ i - 1 ] + far( p, line[ i - 1 ] ) ); } );
	const most = Math.max( ...radius ), long = run[ run.length - 1 ], at = ( s: number ) => { let i = 1; while ( i < run.length - 1 && run[ i ] < s ) i ++; const t = Math.max( 0, Math.min( 1, ( s - run[ i - 1 ] ) / ( run[ i ] - run[ i - 1 ] || 1 ) ) ); return radius[ i - 1 ] + ( radius[ i ] - radius[ i - 1 ] ) * t; };
	if ( long < 0.01 ) return;
	growPipe( g.mesh, strip( look, [], undefined, 0, { fine: 2 * Math.PI * most / sides, along: Math.min( step, long / 2 ) } ).look, wayOf( line.length > 2 ? limp( line, 4 ) : [ line[ 0 ], line[ 0 ].map( ( v, e ) => ( v + line[ 1 ][ e ] ) / 2 ) as Vec, line[ 1 ] ] ), most, g.own + seed, flutes ? ( s, a ) => { const r = at( s ), w = Math.min( 1, r / 0.03 ); return r * ( 1 + flutes * w * ( 0.7 * noise3( 1.6 * Math.cos( a ) + seed, 1.6 * Math.sin( a ), s / ( 9 * most ) ) + 0.5 * noise3( 4 * Math.cos( a ), 4 * Math.sin( a ) + seed, s / ( 4 * most ) ) ) ); } : at );

}

const STEEL = SPRAYED( [ 0.23, 0.075, 0.1 ] ), GREY_STEEL = SPRAYED( [ 0.2, 0.2, 0.2 ] ), COPPER = SPRAYED( [ 0.32, 0.14, 0.075 ] ), PLY = [ 0, 1, 2, 3, 4 ].map( ( k ) => SPRAYED( [ 0.5 + 0.05 * Math.sin( 5 * k ), 0.33 + 0.035 * Math.sin( 5 * k ), 0.17 + 0.02 * Math.sin( 5 * k ) ] ) );
/** What is one even tube from end to end. */
const TUBES: Readonly<Record<string, { look: Look; sides: number; step: number; flutes?: number }>> = {
	rib: { look: STEEL, sides: 10, step: 0.35 }, ring: { look: STEEL, sides: 8, step: 0.35 }, cable: { look: CABLE, sides: 6, step: 1 }, rod: { look: GREY_STEEL, sides: 10, step: 0.12 },
	root: { look: ROOT, sides: 12, step: 0.1, flutes: 0.34 }, 'mossy root': { look: MOSSY_ROOT, sides: 11, step: 0.1, flutes: 0.38 }, trunk: { look: TRUNK, sides: 14, step: 0.09, flutes: 0.3 }, pole: { look: TRUNK, sides: 11, step: 0.12, flutes: 0.12 }, withy: { look: WITHY, sides: 6, step: 0.07, flutes: 0.1 },
};
/** Bodies turned round an upright: a dome of leaf gold, columns of glazed clay, the head of a column that opens into a bowl. */
const TURNED: Readonly<Record<string, Look>> = { gilt: GILT, 'glazed blue': GLAZED( [ 0.03, 0.09, 0.32 ] ), 'glazed red': GLAZED( [ 0.34, 0.045, 0.03 ] ), bowl: FIBRE.white };
const BANDS = [ [ 0.04, 0.1, 0.26 ], [ 0.62, 0.6, 0.55 ], [ 0.05, 0.12, 0.3 ], [ 0.34, 0.06, 0.04 ], [ 0.07, 0.07, 0.08 ] ].map( ( c, i ) => ( { member: [ strip( GLAZED( c as unknown as Vec ), oblong( - 0.02, 0.022, - 0.055, 0.055 ), undefined, 0.006 ) ] as Member, share: [ 0.45, 0.2, 0.2, 0.05, 0.1 ][ i ] } ) );

/** All the strands of a place. */
export function stranded( s: Structure, strands: readonly CreptStrand[] ): void {

	const coarse = coarseOf( s ), k = Math.sqrt( coarse ), cells = new Map<string, Array<{ line: Vec[]; radius: number[] }>>(), CELL = 2.6;
	strands.forEach( ( { of, line, radius }, n ) => {

		if ( line.length < 2 || of === 'great root' ) return;
		if ( of === 'stem' ) {

			// ( cut where it goes from one cell into the next, one place more on either side so that no gap is seen )
			let from = 0; const cell = ( i: number ) => line[ i ].map( ( v ) => Math.floor( v / CELL ) ).join( ' ' );
			for ( let i = 1; i <= line.length; i ++ ) if ( i === line.length || cell( i ) !== cell( from ) ) { const to = Math.min( line.length, i + 1 ); if ( to - from > 1 ) { const c = cell( from ), has = cells.get( c ), one = { line: line.slice( from, to ), radius: radius.slice( from, to ) }; if ( has ) has.push( one ); else cells.set( c, [ one ] ); } from = i; }
			return;

		}
		if ( of === 'boulder' ) {

			// ( what a stream has rolled: a few round lumps run into one, then worn; the second place says how it lies )
			const [ at, to ] = line, way = less( to, at ), l = Math.hypot( ...way ) || 1;
			s.place( s.kind( 'boulder', [ tidy( coarse ) ], 9, ( mesh, own ) => { const rng = mulberry32( own ), some = Array.from( { length: 5 }, ( _, i ) => { const a = 1.26 * i + rng(), q = 0.25 + 0.2 * rng(), t = a + 1.2 + 0.7 * rng(), l = 0.3 + 0.35 * rng(), p: Vec = [ 1.2 * q * Math.cos( a ), 0.34 * ( rng() - 0.6 ), q * Math.sin( a ) ], r = 0.24 + 0.16 * rng(); return { line: [ p, [ p[ 0 ] + l * Math.cos( t ), p[ 1 ] + 0.2 * ( rng() - 0.5 ), p[ 2 ] + l * Math.sin( t ) ] as Vec ], radius: [ r, ( 0.65 + 0.4 * rng() ) * r ] }; } ); growMolten( mesh, strip( BOULDER, [], undefined, 0, { fine: 0.05 * k } ).look, some, own, { fills: 0.09, furrows: 0.2 } ); } ), at, way.map( ( v ) => v / l ) as Vec, Y, { size: radius[ 0 ], older: 0.3 * s.rng() } );
			return;

		}
		if ( TURNED[ of ] ) { turned( s, of, line, radius ); return; }
		if ( of === 'band' ) { for ( let i = 1; i < line.length; i ++ ) { const l = far( line[ i ], line[ i - 1 ] ), m = Math.max( 1, Math.round( l / 0.13 ) ); for ( let q = 0; q < m; q ++ ) { let lot = s.rng(); const b = BANDS.find( ( o ) => ( lot -= o.share ) < 0 ) ?? BANDS[ 0 ], at = ( t: number ) => line[ i - 1 ].map( ( v, e ) => v + ( line[ i ][ e ] - v ) * t ) as Vec; drawn( s, 'glazed tile', b.member, at( ( q + 0.03 ) / m ), at( ( q + 0.97 ) / m ), [ 0, 0, 1 ], { variants: 2 } ); } } return; }
		if ( of === 'glulam' ) { const r = radius[ 0 ], h = 2 * r / PLY.length; drawnAlong( s, 'glued beam', PLY.map( ( look, i ) => strip( look, oblong( - 0.62 * r, 0.62 * r, - r + i * h + 0.0006, - r + ( i + 1 ) * h - 0.0006 ), { rain: 0.2 }, 0.0015 ) ), line, { most: 6, up: Math.abs( line[ 1 ][ 1 ] - line[ 0 ][ 1 ] ) > 0.9 * far( line[ 0 ], line[ 1 ] ) ? X : Y } ); return; }
		if ( of === 'chain' ) { chained( s, line[ 0 ], line[ line.length - 1 ] ); return; }
		const { at, along, own, key } = posed( line ), thick = radius.map( ( r ) => tidy( r, 1000 ) );
		if ( of === 'culm' ) {

			const smooth = limp( own, 3 ), long = smooth.reduce( ( t, p, i ) => i ? t + far( p, smooth[ i - 1 ] ) : 0, 0 ), r = Math.max( ...thick ), m = { ...straight( BAMBOOS.cured ), wall: 0.12, checks: { ...BAMBOOS.cured.checks, share: 0 }, fine: [ 0.075 * k, Math.max( 0.012, 0.42 * r ) * k ] as const };
			s.place( s.kind( 'bent culm', [ key, r, tidy( coarse ) ], 1, ( mesh, seed ) => growCulm( mesh, m, { long, radius: r, line: smooth }, seed ) ), at, along, Y, { older: 0.25 * s.rng() } );
			return;

		}
		const t = TUBES[ of ]; if ( ! t ) throw new Error( `no strand '${ of }'` );
		s.place( s.kind( of, [ key, Math.max( ...thick ), Math.min( ...thick ), tidy( coarse ), t.flutes ? n % 7 : 0 ], 1, ( mesh, seed ) => tubed( growing( mesh, seed, 0.05 ), t.look, own, thick, { sides: Math.max( 5, Math.round( t.sides * ( Math.max( ...thick ) > 0.12 ? 1.5 : 1 ) / k ) ), step: t.step * k * ( of === 'root' || of === 'trunk' ? Math.max( 0.5, Math.min( 2.2, Math.max( ...thick ) / 0.09 ) ) : 1 ), flutes: t.flutes, seed: 1 + n % 97 } ) ), at, along, Y, { older: 0.2 * s.rng() } );

	} );
	// ( the great roots of one tree are one body; its mesh is as fine as a hand is broad, whatever the stones round it are )
	const great = strands.filter( ( t ) => t.of === 'great root' );
	if ( great.length ) {

		const at = great[ 0 ].line[ 0 ], limbs = great.map( ( { line, radius } ) => ( { line: line.map( ( p ) => less( p, at ) ), radius } ) ), fine = tidy( 0.026 * Math.min( 1.5, k ), 1000 );
		s.place( s.kind( 'great roots', [ seedOf( limbs.map( ( l ) => l.line.map( ( p ) => p.map( ( v ) => tidy( v ) ).join( ',' ) ).join( ';' ) ).join( ' ' ) ), fine ], 1, ( mesh, own ) => growMolten( mesh, strip( SILVER_ROOT, [], undefined, 0, { fine } ).look, limbs, own, { fills: 0.05, furrows: 0.13 } ) ), at, X, Y, { older: 0.2 } );

	}
	for ( const [ cell, all ] of cells ) {

		const at = cell.split( ' ' ).map( ( v ) => ( Number( v ) + 0.5 ) * CELL ) as Vec;
		s.place( s.kind( 'stems', [ cell, tidy( coarse ), seedOf( all.map( ( a ) => a.line[ 0 ].map( ( v ) => tidy( v ) ).join( ',' ) ).join( ';' ) ) ], 1, ( mesh, own ) => { const g = growing( mesh, own, 0.05 ); all.forEach( ( a, i ) => { const r = Math.max( ...a.radius ); tubed( g, STEM, a.line.map( ( p ) => less( p, at ) ), a.radius, { sides: r > 0.015 ? 8 : r > 0.006 ? 6 : 4, step: 0.11 * k, flutes: r > 0.012 ? 0.2 : 0, seed: i } ); } ); } ), at, X, Y );

	}

}

function turned( s: Structure, of: string, line: readonly Vec[], radius: readonly number[] ): void {

	const at = line[ 0 ], n = line.length - 1, coarse = coarseOf( s ), own = line.map( ( p, i ): Point => [ tidy( radius[ i ], 1000 ), tidy( p[ 1 ] - at[ 1 ], 1000 ) ] ), look = TURNED[ of ], hollow = of === 'bowl', r = own[ n ][ 0 ], top = own[ n ][ 1 ];
	// ( smooth between the numbers it was told by )
	const smooth: Point[] = []; for ( let i = 0; i < n; i ++ ) for ( let k = 0; k < 5; k ++ ) { const t = k / 5, q = ( j: number ) => own[ Math.max( 0, Math.min( n, j ) ) ], f = ( e: 0 | 1 ) => 0.5 * ( 2 * q( i )[ e ] + ( q( i + 1 )[ e ] - q( i - 1 )[ e ] ) * t + ( 2 * q( i - 1 )[ e ] - 5 * q( i )[ e ] + 4 * q( i + 1 )[ e ] - q( i + 2 )[ e ] ) * t * t + ( 3 * q( i )[ e ] - q( i - 1 )[ e ] - 3 * q( i + 1 )[ e ] + q( i + 2 )[ e ] ) * t ** 3 ); smooth.push( [ Math.max( 0.004, f( 0 ) ), f( 1 ) ] ); }
	smooth.push( own[ n ], ...hollow ? [ [ r - 0.02, top + 0.015 ], [ r - 0.09, top + 0.015 ], [ r - 0.11, top - 0.02 ], [ r * 0.8, top - 0.34 ] ] as Point[] : [] );
	const big = Math.max( ...own.map( ( p ) => p[ 0 ] ) ), sides = Math.round( Math.max( 18, Math.min( 56, 34 * Math.sqrt( big ) ) ) / Math.sqrt( coarse ) );
	s.place( s.kind( `turned ${ of }`, [ seedOf( own.flat().join( ',' ) ), tidy( coarse ) ], 1, ( mesh, seed ) => body( growing( mesh, seed, Math.max( 0.02, big / 14 ) * Math.sqrt( coarse ) ), look, smooth, [ 0, 0, 0 ], { ring: Array.from( { length: sides + 1 }, ( _, k ): Point => [ Math.cos( k / sides * 2 * Math.PI ), Math.sin( k / sides * 2 * Math.PI ) ] ), wear: hollow ? { rain: 0.6, dust: 0.2 } : { rain: 0.15 } } ) ), at, X, Y );

}

/** Cups of copper one under the other on two links: what a roof sheds goes from one into the next and makes no noise. */
function chained( s: Structure, top: Readonly<Vec>, foot: Readonly<Vec> ): void {

	const long = far( top, foot ), n = Math.max( 1, Math.round( long / 0.125 ) ), coarse = coarseOf( s ), way = less( foot, top ).map( ( v ) => v / long ) as Vec;
	for ( let k = 0; k < n; k ++ ) s.place( s.kind( 'rain cup', [ tidy( coarse ) ], 3, ( mesh, own ) => {

		const g = growing( mesh, own, 0.006 * coarse );
		body( g, COPPER, [ [ 0.012, - 0.045 ], [ 0.016, - 0.044 ], [ 0.032, - 0.01 ], [ 0.041, 0.03 ], [ 0.045, 0.034 ], [ 0.043, 0.036 ], [ 0.038, 0.03 ], [ 0.028, - 0.006 ], [ 0.012, - 0.036 ] ], [ 0, 0, 0 ], { wear: { rain: 0.5, dust: 0.3 } } );
		for ( const e of [ - 1, 1 ] ) { const link = bentAt( [ [ e * 0.04, 0.03, 0 ], [ e * 0.022, 0.07, 0 ], [ e * 0.004, 0.084, 0 ] ], 0.01, 3 ); tubed( g, COPPER, link, link.map( () => 0.0018 ), { sides: 5, step: 0.01 } ); }

	} ), [ 0, 1, 2 ].map( ( e ) => top[ e ] + way[ e ] * ( k + 0.5 ) * long / n ) as Vec, [ Math.cos( 1.57 * k ), 0, Math.sin( 1.57 * k ) ], Y );

}
