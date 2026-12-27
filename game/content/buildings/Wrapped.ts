// What a body is covered with in pieces, whatever its shape: sheets screwed on with a gap between them, blankets of
// foil or cloth tied down, small tiles, metal pressed into a waffle, bands that a machine has printed one on another.
//
// A piece lies on a patch: something that says for a place on it, metres from its middle, where that lies and which
// way is out. A shell gives patches of a drum, a cone or a ball ( plan/Vessels.ts ), a facet one of a flat side
// ( plan/Outfit.ts ), so one blanket fits all of them. What tells a sheet from a blanket is only how high its face
// stands over the patch from place to place, which is a small function each.
import { type Point, type Structure, type MadeVec as Vec, growSheet, touched } from '../../../packages/render/making.ts';
import type { Facet, Skeleton } from '../../../packages/render/building.ts';
import { mulberry32, noise3, smoothstep } from '../../../packages/render/data.ts';
import { type Look, coarseOf, keyOf, strip } from './Drawn.ts';
import { jog } from './Laying.ts';
import { type Wear, tinted, weathered } from './Wear.ts';

export type WrapForm =
	/** stiff: hardly bent, `bow` metres in its middle */
	| { as: 'sheet'; bow?: number }
	/** soft: tied down every so many metres, so high between, with creases so high */
	| { as: 'blanket'; tie: number; deep: number; crease: number }
	/** waves so far from ridge to ridge and so deep; they run along the axis, or round it */
	| { as: 'ribbed'; pitch: number; deep: number; round?: boolean }
	/** ribs that cross, so far apart, so broad and so high */
	| { as: 'waffle'; cell: number; rib: number; deep: number }
	/** laid by a nozzle in bands so high, each bulging so far */
	| { as: 'printed'; layer: number; deep: number };
export interface Wrap {
	as: 'wrap';
	look: Look;
	wear?: Wear;
	form: WrapForm;
	/** metres between two pieces, and how far a piece's face stands over what it covers */
	gap: number;
	thick: number;
	/** how large a piece is, along and round, where the list knows better than the skeleton */
	size?: readonly [ number, number ];
	/** what shows in the gaps */
	under?: Look;
	/** heads of screws along the edges, so far apart, so wide */
	screws?: { look: Look; apart: number; wide: number };
	/** metres between two points of the mesh near by */
	fine?: number;
	/** another colour in some pieces: how many of them, and how much it tells; newer ones among old */
	odd?: { look: Look; share: number };
	/** dust that has settled on what looks up, and its colour, and dirt that splashes from below, up to so many metres */
	dust?: { colour: readonly [ number, number, number ]; much: number; splash?: number };
}
type Mesh = Parameters<Parameters<Structure[ 'kind' ]>[ 3 ]>[ 0 ];
/** A piece of a surface: how broad and how high, and where a place on it lies, so far from its middle to the right and up, and so far out. */
export interface Patch { wide: number; high: number; at: ( a: number, b: number, out: number ) => Vec; /** how far one may go along it before it has turned by a few degrees */ step?: number }

const cross = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], plus = ( a: Readonly<Vec>, b: Readonly<Vec>, k = 1 ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ], unit = ( a: Readonly<Vec> ): Vec => { const l = Math.hypot( ...a ) || 1; return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ]; }, tidy = ( v: number ) => Math.round( v * 1000 ) / 1000;
/** a crease: a sharp ridge where a wave goes through nothing */
const ridge = ( v: number ) => { const t = Math.max( 0, 1 - 3.2 * Math.abs( v ) ); return t * t; };

/** How high the face stands at a place of a piece, over its patch. */
function relief( form: WrapForm, w: number, h: number, own: number ): ( a: number, b: number ) => number {

	switch ( form.as ) {

		case 'sheet': { const { bow = 0 } = form; return ( a, b ) => bow * ( 1 - ( 2 * a / w ) ** 2 ) * ( 1 - ( 2 * b / h ) ** 2 ) + 0.0015 * noise3( a / 0.5, b / 0.4, own ); }
		case 'blanket': {

			const { tie, deep, crease } = form, nu = Math.max( 1, Math.round( w / tie ) ), nv = Math.max( 1, Math.round( h / tie ) );
			return ( a, b ) => {

				const edge = Math.min( w / 2 - Math.abs( a ), h / 2 - Math.abs( b ) ), u = ( a / w + 0.5 ) * nu, v = ( b / h + 0.5 ) * nv, du = ( u - Math.round( u ) ) * w / nu, dv = ( v - Math.round( v ) ) * h / nv, held = Math.exp( - ( du * du + dv * dv ) / ( 0.05 * tie * tie ) );
				// ( creases run from tie to tie, and small ones across them )
				const fold = ridge( noise3( a / 0.42 + own, b / 0.3, 1.7 ) ) + 0.55 * ridge( noise3( ( a + b ) / 0.2, ( a - b ) / 0.34 + own, 4.1 ) ) + 0.3 * ridge( noise3( a / 0.09, b / 0.075, own + 2.2 ) );
				return deep * ( 1 - 0.85 * held ) * ( 1 - Math.exp( - edge / 0.05 ) ) + crease * fold * ( 0.35 + 0.65 * smoothstep( 0, 0.06, edge ) ) + 0.4 * deep * noise3( a / 0.6 + own, b / 0.5, 7.7 );

			};

		}
		case 'ribbed': { const { pitch, deep, round = false } = form, n = Math.max( 1, Math.round( ( round ? h : w ) / pitch ) ); return ( a, b ) => deep / 2 * ( 1 - Math.cos( 2 * Math.PI * n * ( round ? b / h + 0.5 : a / w + 0.5 ) ) ); }
		case 'waffle': { const { cell, rib, deep } = form, nu = Math.max( 1, Math.round( w / cell ) ), nv = Math.max( 1, Math.round( h / cell ) ); return ( a, b ) => { const u = ( a / w + 0.5 ) * nu, v = ( b / h + 0.5 ) * nv, d = Math.min( Math.abs( u - Math.round( u ) ) * w / nu, Math.abs( v - Math.round( v ) ) * h / nv ); return deep * smoothstep( 0.75 * rib, 0.35 * rib, d ); }; }
		case 'printed': { const { layer, deep } = form, n = Math.max( 1, Math.round( h / layer ) ); return ( a, b ) => { const t = ( b / h + 0.5 ) * n, k = Math.floor( t ); return deep * ( Math.sqrt( Math.max( 0, 1 - ( 2 * ( t - k ) - 1 ) ** 2 ) ) - 0.6 ) + 0.35 * deep * noise3( a / 0.7, k * 1.3 + own, 0.4 ) + 0.2 * deep * noise3( a / 0.13, b / 0.1, own ); }; }

	}

}
/** How far apart its points must lie to show such a form, along it and across. */
const cellsOf = ( form: WrapForm, fine: number, step: number ): readonly [ number, number ] => form.as === 'sheet' ? [ Math.min( 2.5 * fine, step ), 2.5 * fine ] : form.as === 'blanket' ? [ 0.4 * fine, 0.4 * fine ] : form.as === 'ribbed' ? form.round ? [ Math.min( 2.5 * fine, step ), form.pitch / 6 ] : [ form.pitch / 6, 6 * fine ] : form.as === 'waffle' ? [ Math.max( form.rib * 0.45, Math.min( form.cell / 6, 0.5 * fine ) ), Math.max( form.rib * 0.45, Math.min( form.cell / 6, 0.5 * fine ) ) ] : [ 1.6 * fine, form.layer / 5 ];

/** Grows one piece on a patch. `upward`: how a way of the part goes up or down where it will stand, for dust and rain. */
export function growWrap( mesh: Mesh, kit: Wrap, p: Patch, own: number, coarse: number, upward: Readonly<Vec> = [ 0, 1, 0 ] ): void {

	const { form, wear, gap, thick, screws, fine = 0.05, odd, dust } = kit, w = p.wide - gap, h = p.high - gap, lots = mulberry32( own ), seed = lots() * 90, look = odd && lots() < odd.share ? odd.look : kit.look, face = relief( form, w, h, seed ), soft = form.as === 'blanket', e = Math.min( soft ? 0.02 : 0.006, 0.1 * w, 0.1 * h ), [ cu, cv ] = cellsOf( form, fine * coarse, ( p.step ?? 1e3 ) * Math.max( 1, coarse ** 0.5 ) );
	if ( w < 0.01 || h < 0.01 ) return;
	// ( what is bent has cells enough to go round )
	const nu = Math.max( p.step ? 8 : 4, Math.round( w / cu ) ), nv = Math.max( 4, Math.round( h / cv ) ), du = w / nu, dv = h / nv, sheet = strip( look, [], undefined, 0, { fine: dv, along: du } ).look, first = mesh.surface( look.surface ).count;
	// ( the points next to an edge lie close by it, so that the edge is sharp however large the cells are; the others share what is left evenly, or the next cell would cut across the round of a drum )
	const near = ( t: number, long: number, d: number ) => { const from = t + long / 2, to = long / 2 - t, one = ( s: number ) => s <= d ? s / d * e : e + ( s - d ) * ( long / 2 - e ) / ( long / 2 - d ); return d < e ? t : from < to ? one( from ) - long / 2 : long / 2 - one( to ); };
	growSheet( mesh, { ...sheet, waves: [] }, [ w, h ], ( u, v ) => { const a = near( - u, w, du ), b = near( v, h, dv ), rim = Math.abs( u ) > w / 2 - 0.4 * du || Math.abs( v ) > h / 2 - 0.4 * dv; return p.at( a, b, rim ? 0 : thick + face( a, b ) ); }, own );
	const up = ( q: { nx: number; ny: number; nz: number } ) => q.nx * upward[ 0 ] + q.ny * upward[ 1 ] + q.nz * upward[ 2 ];
	if ( wear ) touched( mesh, look.surface, ( q ) => weathered( q, wear, own % 97, up( q ) ), first );
	if ( dust ) touched( mesh, look.surface, ( q ) => { const k = dust.much * Math.max( smoothstep( - 0.1, 0.9, up( q ) ), 0.25 ) * ( 0.75 + 0.5 * noise3( q.x / 0.5, q.y / 0.4, q.z / 0.5 + seed ) ); tinted( q, dust.colour as [ number, number, number ], Math.max( 0, Math.min( 0.95, k ) ), 0.95 ); }, first );
	if ( screws && coarse < 3.2 ) {

		const { apart, wide } = screws, head = strip( screws.look, [], undefined, 0, { fine: wide / 2, along: wide / 2 } ).look, one = ( a: number, b: number ) => growSheet( mesh, { ...head, waves: [] }, [ wide, wide ], ( u, v ) => p.at( a - u, b + v, thick + face( a, b ) + ( Math.max( Math.abs( u ), Math.abs( v ) ) < 0.3 * wide ? 0.003 : 0.0004 ) ), own + 7 ), m = Math.max( 2, Math.round( w / apart / Math.max( 1, coarse / 1.6 ) ) ), n = Math.max( 2, Math.round( h / apart / Math.max( 1, coarse / 1.6 ) ) ), in_ = 0.02 + wide;
		for ( let i = 0; i <= m; i ++ ) for ( const s of [ - 1, 1 ] ) one( ( i / m - 0.5 ) * ( w - 2 * in_ ), s * ( h / 2 - in_ ) );
		for ( let i = 1; i < n; i ++ ) for ( const s of [ - 1, 1 ] ) one( s * ( w / 2 - in_ ), ( i / n - 0.5 ) * ( h - 2 * in_ ) );

	}

}

type ShellOf = Extract<Skeleton[ 'vessels' ][ number ], { as: 'shell' }>;
/** The line of a shell in lengths that go on without a corner. */
function runsOf( { line, soft = 0.1 }: ShellOf ): Point[][] {

	const runs: Point[][] = [ [ line[ 0 ] ] ];
	for ( let i = 1; i < line.length; i ++ ) {

		runs[ runs.length - 1 ].push( line[ i ] );
		if ( i + 1 === line.length ) break;
		const [ a, b, c ] = [ line[ i - 1 ], line[ i ], line[ i + 1 ] ], t = Math.abs( Math.atan2( c[ 1 ] - b[ 1 ], c[ 0 ] - b[ 0 ] ) - Math.atan2( b[ 1 ] - a[ 1 ], b[ 0 ] - a[ 0 ] ) );
		if ( Math.min( t, 2 * Math.PI - t ) > soft ) runs.push( [ b ] );

	}
	return runs;

}
/** Covers a shell. */
export function wrappedShell( s: Structure, vessel: ShellOf, kit: Wrap ): void {

	const { at, axis, course, plate } = vessel, [ long, broad ] = kit.size ?? [ course, plate ], coarse = coarseOf( s ), side = unit( Math.abs( axis[ 1 ] ) > 0.9 ? cross( [ 0, 0, 1 ], axis ) : cross( axis, [ 0, 1, 0 ] ) ), third = cross( side, axis );
	let odd = 0;
	for ( const run of runsOf( vessel ) ) {

		const far = [ 0 ];
		for ( let i = 1; i < run.length; i ++ ) far.push( far[ i - 1 ] + Math.hypot( run[ i ][ 0 ] - run[ i - 1 ][ 0 ], run[ i ][ 1 ] - run[ i - 1 ][ 1 ] ) );
		const all = far[ far.length - 1 ], n = Math.max( 1, Math.round( all / long ) ), on = ( t: number ): Point => { let i = 1; while ( i < far.length - 1 && far[ i ] < t ) i ++; const u = ( t - far[ i - 1 ] ) / ( far[ i ] - far[ i - 1 ] || 1 ); return [ run[ i - 1 ][ 0 ] + ( run[ i ][ 0 ] - run[ i - 1 ][ 0 ] ) * u, run[ i - 1 ][ 1 ] + ( run[ i ][ 1 ] - run[ i - 1 ][ 1 ] ) * u ]; };
		if ( all < 0.02 ) continue;
		for ( let c = 0; c < n; c ++ ) {

			const t0 = all * c / n, t1 = all * ( c + 1 ) / n, [ x0 ] = on( ( t0 + t1 ) / 2 ), widest = Math.max( ...[ 0, 0.25, 0.5, 0.75, 1 ].map( ( k ) => on( t0 + ( t1 - t0 ) * k )[ 1 ] ) ), m = Math.max( widest < 0.3 ? 1 : 3, Math.round( 2 * Math.PI * widest / broad ) ), high = t1 - t0, shape = [ 0, 0.25, 0.5, 0.75, 1 ].flatMap( ( k ) => { const q = on( t0 + ( t1 - t0 ) * k ); return [ q[ 0 ] - x0, q[ 1 ] ]; } ).map( tidy ), turned = odd ++ % 2 && kit.form.as !== 'printed' ? 0.5 : 0, lies = Math.abs( axis[ 1 ] ) < 0.5;
			const patch: Patch = { wide: 2 * Math.PI * widest / m, high, step: 0.11 * widest, at: ( a, b, o ) => {

				const t = Math.max( 0, Math.min( all, ( t0 + t1 ) / 2 + b ) ), [ x, r ] = on( t ), [ p, q ] = [ on( Math.max( 0, t - 0.01 ) ), on( Math.min( all, t + 0.01 ) ) ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) || 1, g = a / widest, R = r + o * ( q[ 0 ] - p[ 0 ] ) / l;
				return [ R * Math.sin( g ), x - x0 - o * ( q[ 1 ] - p[ 1 ] ) / l, R * Math.cos( g ) ];

			} }, places = Array.from( { length: m }, ( _, k ) => { const a = ( k + turned ) * 2 * Math.PI / m, z = [ 0, 1, 2 ].map( ( e ) => side[ e ] * Math.sin( a ) + third[ e ] * Math.cos( a ) ) as Vec; return { z, x: cross( axis, z ) }; } );
			for ( const { x, z } of places ) {

				// ( where rain and dust fall on it depends on which side it is of a drum that lies: told in three steps )
				const face = lies && ( kit.dust || kit.wear ) ? Math.round( z[ 1 ] * 1.5 ) : 0, up: Vec = lies ? [ 0, 0, face ? Math.sign( face ) : 0 ] : [ 0, Math.sign( axis[ 1 ] ) || 1, 0 ];
				// ( what shows in the gaps lies as far in as a coarse piece cuts across the round of the body )
				s.place( s.kind( `wrap ${ kit.form.as }`, [ ...shape, m, face, keyOf( kit ), coarse ], kit.form.as === 'blanket' ? 5 : 3, ( mesh, own ) => { growWrap( mesh, kit, patch, own, coarse, up ); if ( kit.under ) growWrap( mesh, { ...kit, look: kit.under, form: { as: 'sheet' }, gap: 0, thick: - 0.004 - Math.min( 0.15 * widest * coarse ** 0.5, patch.wide / 6 ) ** 2 / 7 / widest, screws: undefined, odd: undefined, dust: undefined, fine: 0.3 }, patch, own + 1, 1 ); } ), plus( at, axis, x0 ), x, axis, { older: jog( s, 0.12 ) } );

			}

		}

	}

}
/** Covers a side with four corners, in as many pieces as go into it. Where they do not lie in a plane it is bent evenly between them. */
export function wrappedFacet( s: Structure, { corners }: Facet, kit: Wrap ): void {

	const [ p, q, r, t ] = corners, coarse = coarseOf( s ), wide = Math.max( Math.hypot( ...plus( q, p, - 1 ) ), Math.hypot( ...plus( r, t, - 1 ) ) ), high = Math.max( Math.hypot( ...plus( t, p, - 1 ) ), Math.hypot( ...plus( r, q, - 1 ) ) ), [ long, broad ] = kit.size ?? [ high, wide ], nu = Math.max( 1, Math.round( wide / broad ) ), nv = Math.max( 1, Math.round( high / long ) ), on = ( u: number, v: number ): Vec => plus( plus( [ 0, 0, 0 ], plus( plus( [ 0, 0, 0 ], p, 1 - u ), q, u ), 1 - v ), plus( plus( [ 0, 0, 0 ], t, 1 - u ), r, u ), v );
	if ( wide < 0.03 || high < 0.03 ) return;
	const along = Math.hypot( ...plus( q, p, - 1 ) ) > 0.05 ? plus( q, p, - 1 ) : plus( r, t, - 1 ), out = unit( cross( along, plus( plus( t, p, - 1 ), plus( r, q, - 1 ) ) ) ), x = unit( along ), y = cross( out, x );
	for ( let j = 0; j < nv; j ++ ) for ( let i = 0; i < nu; i ++ ) {

		const four = [ on( i / nu, j / nv ), on( ( i + 1 ) / nu, j / nv ), on( ( i + 1 ) / nu, ( j + 1 ) / nv ), on( i / nu, ( j + 1 ) / nv ) ], mid = four.reduce( ( a, b ): Vec => plus( a, b, 0.25 ), [ 0, 0, 0 ] as Vec ), own4 = four.map( ( c ) => { const d = plus( c, mid, - 1 ); return [ x, y, out ].map( ( e ) => tidy( d[ 0 ] * e[ 0 ] + d[ 1 ] * e[ 1 ] + d[ 2 ] * e[ 2 ] ) ) as Vec; } ), off = ( i: number, k: number ) => Math.hypot( ...plus( own4[ k ], own4[ i ], - 1 ) ), w = Math.max( off( 0, 1 ), off( 3, 2 ) ), h = Math.max( off( 0, 3 ), off( 1, 2 ) ), up: Vec = [ x[ 1 ], y[ 1 ], out[ 1 ] ].map( ( v ) => Math.round( v * 2 ) / 2 ) as Vec;
		const patch: Patch = { wide: w, high: h, at: ( a, b, o ) => { const u = a / w + 0.5, v = b / h + 0.5, e = ( k: 0 | 1 | 2 ) => ( own4[ 0 ][ k ] * ( 1 - u ) + own4[ 1 ][ k ] * u ) * ( 1 - v ) + ( own4[ 3 ][ k ] * ( 1 - u ) + own4[ 2 ][ k ] * u ) * v; return [ e( 0 ), e( 1 ), e( 2 ) + o ]; } };
		s.place( s.kind( `side ${ kit.form.as }`, [ ...own4.flat(), ...up, keyOf( kit ), coarse ], kit.form.as === 'blanket' ? 4 : 2, ( mesh, own ) => { growWrap( mesh, kit, patch, own, coarse, up ); if ( kit.under ) growWrap( mesh, { ...kit, look: kit.under, form: { as: 'sheet' }, gap: 0, thick: - 0.004, screws: undefined, odd: undefined, dust: undefined, fine: 0.4 }, patch, own + 1, 1 ); } ), mid, x, y, { older: jog( s, 0.12 ) } );

	}

}
