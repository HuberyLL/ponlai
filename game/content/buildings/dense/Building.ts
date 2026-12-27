// Puts up a place of the crowded city: its houses under their coats, what was built on to them, what runs along their
// walls, the things and the signs, and, by the hour and the weather, lamps in its rooms and water on its ground.
import { type Bearing, type StructureBuild as Build, type Structure, type MadeVec as Vec, growPipe, touched, wayOf } from '../../../../packages/render/making.ts';
import { type Facade, type Skeleton, boundsOf, within } from '../../../../packages/render/building.ts';
import { noise3 } from '../../../../packages/render/data.ts';
import { coarseOf, keyOf, strip } from '../Drawn.ts';
import { Y } from '../Laying.ts';
import { ledIn } from '../Led.ts';
import { weathered } from '../Wear.ts';
import { built } from '../city/Building.ts';
import type { Slung } from './Added.ts';
import type { Place } from './Houses.ts';
import type { DenseKit } from './Lists.ts';
import { type Grow, box, growing, pane } from './Shapes.ts';
import { shoneAlong, signed } from './Signs.ts';
import { boxLight, lampLight } from './Stuffs.ts';
import { stood } from './Things.ts';

/** `lit`: at which share of the windows a lamp burns, 0 by day; `wet`: how much water stands on the ground, 0 to 1. */
export interface Hour { lit?: number; wet?: number }

/** Whatever opens onto the street from the ground up is a shop, unless the skeleton calls it something else. */
const asShops = ( house: Skeleton ): Skeleton => ( { ...house, fronts: house.fronts.map( ( f ) => f.of === undefined && f.from[ 1 ] < 0.5 && f.up[ f.up.length - 1 ] > 2.2 ? { ...f, of: 'shop' } : f ) } );
/** A cable or a rod between two places, as it hangs. */
function hung( s: Structure, { of, from, to, sag, radius }: Slung, kit: DenseKit ): void {

	const { look, wear } = kit.slung[ of ] ?? kit.slung.other, tidy = ( v: number ) => Math.round( v * 50 ) / 50, d: Vec = [ tidy( to[ 0 ] - from[ 0 ] ), tidy( to[ 1 ] - from[ 1 ] ), tidy( to[ 2 ] - from[ 2 ] ) ], flat = Math.hypot( d[ 0 ], d[ 2 ] ), long = Math.hypot( ...d ), low = tidy( sag );
	if ( long < 0.02 ) return;
	const along: Vec = flat > 0.01 ? [ d[ 0 ] / flat, 0, d[ 2 ] / flat ] : [ 1, 0, 0 ], n = low > 0.02 ? 12 : 2;
	s.place( s.kind( `slung ${ of }`, [ tidy( flat ), d[ 1 ], low, radius, keyOf( look ), coarseOf( s ) ], 1, ( mesh, own ) => {

		const sides = radius > 0.012 ? 8 : 5, n1 = strip( look, [], wear, 0, { fine: 2 * Math.PI * radius / sides, along: Math.max( 0.03, long / ( n * 2 ) ) } );
		growPipe( mesh, n1.look, wayOf( Array.from( { length: n + 1 }, ( _, k ): Vec => { const t = k / n; return [ flat * t, d[ 1 ] * t - 4 * low * t * ( 1 - t ), 0 ]; } ) ), radius, own );
		if ( wear ) touched( mesh, look.surface, ( p ) => weathered( p, wear, own % 97 ) );

	} ), from, along, Y );

}

/** What burns in a room: a tube or a round shade under its ceiling, warm or cold; in a few only what a screen gives. */
const LIGHTS = [ [ 1, 0.62, 0.3 ], [ 1, 0.7, 0.4 ], [ 1, 0.8, 0.56 ], [ 0.8, 0.95, 0.9 ], [ 0.25, 0.45, 1 ] ] as const;
const roomLight = ( g: Grow, sort: number ): void => { if ( sort === 4 ) box( g, boxLight( LIGHTS[ 4 ] ), [ 0.8, 0.45, 0.02 ], [ 0, - 1.2, 0 ] ); else if ( sort === 3 ) box( g, lampLight( LIGHTS[ 3 ] ), [ 1.1, 0.03, 0.03 ], [ 0, - 0.06, 0 ] ); else box( g, lampLight( LIGHTS[ sort ] ), [ 0.22, 0.06, 0.22 ], [ 0, - 0.12, 0 ] ); };
function lamps( s: Structure, house: Skeleton, kit: DenseKit, by: string | undefined, lit: number ): void {

	const rooms = kit.coats[ by ?? 'other' ]?.rooms ?? kit.coats.other?.rooms, dark = new Set( [ 'hood', 'hatch', 'tank', 'closed' ] );
	const one = ( f: Facade, u: number, up: number, deep: number, sort: number ): void => { const l = Math.hypot( f.to[ 0 ] - f.from[ 0 ], f.to[ 2 ] - f.from[ 2 ] ), along: Vec = [ ( f.to[ 0 ] - f.from[ 0 ] ) / l, 0, ( f.to[ 2 ] - f.from[ 2 ] ) / l ]; s.place( s.kind( 'room light', [ sort ], 1, ( mesh, own ) => roomLight( growing( mesh, own, 0.05 ), sort ) ), [ f.from[ 0 ] + along[ 0 ] * u * l - f.out[ 0 ] * deep, f.from[ 1 ] + up, f.from[ 2 ] + along[ 2 ] * u * l - f.out[ 2 ] * deep ], along, Y ); };
	for ( const f of house.fronts ) {

		const lot = s.rng(), high = f.up[ f.up.length - 1 ], wide = Math.hypot( f.to[ 0 ] - f.from[ 0 ], f.to[ 2 ] - f.from[ 2 ] ), sort = Math.floor( s.rng() * 4.25 ), name = f.of ?? 'other';
		if ( dark.has( name ) || rooms?.[ name ] === null || Math.abs( f.out[ 1 ] ) > 0.3 || wide < 0.4 ) continue;
		if ( name === 'shop' ) { if ( lot < 0.6 + 0.4 * lit ) for ( let k = 0, n = Math.max( 1, Math.round( wide / 1.6 ) ); k < n; k ++ ) { one( f, ( k + 0.5 ) / n, high + 0.02, 0.9, 3 ); one( f, ( k + 0.5 ) / n, high + 0.02, 2.6, sort % 3 ); } } else if ( name === 'curtain' || name === 'tower' ) { if ( lot < 1.2 * lit ) for ( let u = 1.6; u < wide; u += 3.2 ) for ( const y of f.up.filter( ( v, i ) => i && v > 2.2 && i % 2 === 0 ) ) if ( s.rng() < 1.3 * lit ) one( f, u / wide, y - 0.25, 1.4, 3 ); } else if ( lot < lit ) one( f, 0.5, high + 0.02, name === 'added' ? 0.5 : 1.1, sort );

	}

}

/** A sheet of water with a rim of its own, thinner than a hair, on a ground that is not quite level. */
function puddles( s: Structure, house: Skeleton, wet: number ): void {

	for ( const f of house.floors ) {

		if ( f.top > 0.25 || f.top < - 0.3 || ! [ 'road', 'yard', 'slabs', 'walk', 'ground' ].includes( f.of ?? 'road' ) || f.of === 'ground' ) continue;
		const [ x0, x1, z0, z1 ] = boundsOf( f ), n = Math.min( 160, Math.round( ( x1 - x0 ) * ( z1 - z0 ) * 0.1 * wet ) );
		for ( let k = 0; k < n; k ++ ) {

			const x = x0 + ( x1 - x0 ) * s.rng(), z = z0 + ( z1 - z0 ) * s.rng(), size = 0.35 + 1.5 * s.rng() ** 2, which = Math.floor( s.rng() * 7 ), a = 6.2832 * s.rng(), tidy = Math.round( size * 4 ) / 4 || 0.25;
			if ( within( f, x, z ) < 0.3 * size ) continue;
			s.place( s.kind( 'puddle', [ tidy, which ], 1, ( mesh, own ) => { const g = growing( mesh, own, 0.04 ); pane( g, { surface: 'water', skin: { beds: [ [ 0.022, 0.021, 0.019 ] ], band: 40, differ: 0, drift: [ 1, 0 ], mottle: [], grime: { colour: [ 0.03, 0.028, 0.024 ], most: 0, from: 1 }, edge: 0, top: 0, coats: [], roughness: [ 0.05, 0 ] } }, [ 2 * tidy, 1.5 * tidy ], ( u, v ) => [ u, 0.0035, - v ], { fine: Math.max( 0.03, tidy / 26 ), hole: ( u, v ) => Math.hypot( u / tidy, v / ( 0.75 * tidy ) ) - 0.62 - 0.34 * noise3( u / ( 0.4 * tidy ), v / ( 0.4 * tidy ), which * 3.7 ) - 0.1 * noise3( u / 0.07, v / 0.07, which ) } ); } ), [ x, f.top, z ], [ Math.cos( a ), 0, Math.sin( a ) ], Y );

		}

	}

}

export function crowded( build: Build, bearing: Bearing, seed: number, { parts, grown }: Place, kit: DenseKit, { lit = 0, wet = 0 }: Hour = {} ): void {

	// ( what is asked for by the hour draws from lots of its own, so that by night every brick stays where it was )
	const own = ( k: number ) => build.structure( bearing, seed * 4096 + 4000 + k ), things = own( 0 ), leads = own( 1 ), signs = own( 2 ), lights = own( 3 ), ground = own( 4 );
	parts.forEach( ( { by, house }, k ) => { const coat = by === undefined ? kit.coats.other : kit.coats[ by ]; if ( coat === undefined ) throw new Error( `no coat called "${ by }"` ); const shops = asShops( house ); if ( coat ) built( build, bearing, seed * 61 + k + 1, shops, coat ); if ( lit ) lamps( lights, shops, kit, by, lit ); if ( wet ) puddles( ground, house, wet ); } );
	built( build, bearing, seed * 61 + 60, grown.bones, kit.added );
	if ( lit ) lamps( lights, grown.bones, { ...kit, coats: { other: kit.added } }, undefined, 0.8 * lit );
	for ( const p of grown.puts ) stood( things, p );
	for ( const l of grown.leads ) ledIn( leads, l, kit.leads );
	for ( const l of grown.slung ) hung( leads, l, kit );
	for ( const n of grown.signs ) signed( signs, n );
	for ( const n of grown.shown ) shoneAlong( signs, n );

}
