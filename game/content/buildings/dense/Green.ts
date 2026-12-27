// What people in a crowded city keep in pots: blades that stand up, blades that hang over, round leaves on stalks, a
// small bush, a creeper that hangs down, and the vegetables in a box of foam. Every leaf is one strip a few cells
// long, bent and folded along its middle; a street has a thousand of them and none is looked at for itself.
import type { Colour, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { type Grow, body, rod } from './Shapes.ts';
import { EARTH, leaf } from './Stuffs.ts';

const DARK: Colour = [ 0.03, 0.095, 0.022 ], MID: Colour = [ 0.055, 0.15, 0.03 ], PALE: Colour = [ 0.13, 0.24, 0.05 ], GREY: Colour = [ 0.075, 0.14, 0.075 ], STALK = leaf( [ 0.09, 0.12, 0.04 ] );
/** One leaf from its foot: the way it sets out, how long and how broad, how far it hangs over ( 1: its tip points at the ground ), how broad where along it. */
function grown( g: Grow, c: Colour, at: Readonly<Vec>, [ x, y, z ]: Readonly<Vec>, long: number, wide: number, hangs: number, shape: ( t: number ) => number, fold = 0.25 ): void {

	const m = g.mesh.surface( 'leafage' ), n = Math.max( 3, Math.min( 7, Math.round( long / ( 1.6 * g.cell ) ) ) ), k = 0.8 + 0.45 * g.rng(), gone = g.rng() < 0.06, tone: [ number, number, number, number ] = gone ? [ 0.2, 0.13, 0.04, 0.8 ] : [ c[ 0 ] * k, c[ 1 ] * k, c[ 2 ] * k, 0.42 ], l0 = Math.hypot( x, z ) || 1, side: Vec = [ - z / l0, 0, x / l0 ], first = m.count;
	let p: Vec = [ ...at ], up = Math.atan2( y, l0 );
	for ( let i = 0; i <= n; i ++ ) {

		const t = i / n, w = wide / 2 * shape( t ), way: Vec = [ x / l0 * Math.cos( up ), Math.sin( up ), z / l0 * Math.cos( up ) ], out: Vec = [ - x / l0 * Math.sin( up ), Math.cos( up ), - z / l0 * Math.sin( up ) ], dim = 0.75 + 0.35 * t;
		for ( const e of [ - 1, 0, 1 ] ) m.vertex( [ p[ 0 ] + e * w * side[ 0 ] + Math.abs( e ) * w * fold * out[ 0 ], p[ 1 ] + Math.abs( e ) * w * fold * out[ 1 ], p[ 2 ] + e * w * side[ 2 ] + Math.abs( e ) * w * fold * out[ 2 ] ], [ out[ 0 ] - e * fold * side[ 0 ], out[ 1 ], out[ 2 ] - e * fold * side[ 2 ] ], 0.5, 0, [ tone[ 0 ] * dim * ( e ? 1 : 1.25 ), tone[ 1 ] * dim * ( e ? 1 : 1.15 ), tone[ 2 ] * dim, tone[ 3 ] ], 0, 0, 0 );
		p = [ p[ 0 ] + way[ 0 ] * long / n, p[ 1 ] + way[ 1 ] * long / n, p[ 2 ] + way[ 2 ] * long / n ];
		up = Math.max( - 1.5, up - hangs * 2.2 / n * ( 0.4 + 1.2 * t ) );

	}
	m.grid( first, n, 2 );

}
const BLADE = ( t: number ) => Math.min( 1, 0.45 + 2.2 * t ) * ( 1 - t ** 4 ), OVAL = ( t: number ) => Math.sin( Math.PI * Math.min( 0.985, 0.06 + 0.93 * t ) ) ** 0.7, LONG = ( t: number ) => Math.sin( Math.PI * ( 0.08 + 0.9 * t ) );
type Plant = ( g: Grow, at: Readonly<Vec>, high: number, wide: number ) => void;
const around = ( g: Grow, k: number, n: number ) => ( k / n + 0.3 * g.rng() ) * 2 * Math.PI;
export const PLANTS: readonly Plant[] = [
	// blades that stand
	( g, at, high, wide ) => { for ( let k = 0, n = 9; k < n; k ++ ) { const a = around( g, k, n ), r = 0.12 * wide * g.rng(), h = high * ( 0.6 + 0.45 * g.rng() ); grown( g, k % 3 ? GREY : PALE, [ at[ 0 ] + r * Math.cos( a ), at[ 1 ], at[ 2 ] + r * Math.sin( a ) ], [ 0.16 * Math.cos( a ), 1, 0.16 * Math.sin( a ) ], h, 0.05 + 0.02 * g.rng(), 0.05, BLADE, 0.35 ); } },
	// blades that hang over, in a fountain
	( g, at, high, wide ) => { for ( let k = 0, n = 26; k < n; k ++ ) { const a = around( g, k, n ) * 3, e = 0.7 + 1.6 * g.rng(); grown( g, k % 2 ? MID : PALE, at, [ Math.cos( a ), e, Math.sin( a ) ], ( 0.6 * high + 0.55 * wide ) * ( 0.7 + 0.5 * g.rng() ), 0.022, 0.75, LONG, 0.3 ); } },
	// round leaves on stalks
	( g, at, high, wide ) => { for ( let k = 0, n = 16; k < n; k ++ ) { const a = around( g, k, n ) * 2, r = 0.6 * wide * g.rng() ** 0.6, tip: Vec = [ at[ 0 ] + r * Math.cos( a ), at[ 1 ] + high * ( 0.45 + 0.55 * g.rng() ), at[ 2 ] + r * Math.sin( a ) ]; rod( g, STALK, [ [ ...at ], [ ( at[ 0 ] + tip[ 0 ] ) / 2 - 0.1 * r * Math.cos( a ), 0.45 * at[ 1 ] + 0.55 * tip[ 1 ], ( at[ 2 ] + tip[ 2 ] ) / 2 - 0.1 * r * Math.sin( a ) ], tip ], 0.0035 ); grown( g, k % 3 ? DARK : MID, tip, [ Math.cos( a ), 0.35, Math.sin( a ) ], 0.09 + 0.07 * g.rng(), 0.1 + 0.05 * g.rng(), 0.35, OVAL, 0.15 ); } },
	// a small bush
	( g, at, high, wide ) => { rod( g, STALK, [ [ ...at ], [ at[ 0 ] + 0.02, at[ 1 ] + 0.25 * high, at[ 2 ] ], [ at[ 0 ], at[ 1 ] + 0.55 * high, at[ 2 ] ] ], 0.008 ); for ( let k = 0, n = 70; k < n; k ++ ) { const a = 6.2832 * g.rng(), y = 2 * g.rng() - 1, r = Math.sqrt( 1 - y * y ), far = 0.55 + 0.45 * g.rng(); grown( g, k % 4 ? DARK : MID, [ at[ 0 ] + 0.55 * wide * far * r * Math.cos( a ), at[ 1 ] + high * ( 0.62 + 0.36 * far * y ), at[ 2 ] + 0.55 * wide * far * r * Math.sin( a ) ], [ r * Math.cos( a ), 0.4 + 0.6 * y, r * Math.sin( a ) ], 0.055 + 0.03 * g.rng(), 0.034, 0.4, OVAL, 0.2 ); } },
	// a creeper over the rim
	( g, at, high, wide ) => { for ( let k = 0, n = 9; k < n; k ++ ) { const a = around( g, k, n ), r = 0.55 * wide, fall = high * ( 0.5 + 0.9 * g.rng() ), at2 = ( t: number ): Vec => [ at[ 0 ] + r * Math.min( 1, 2.4 * t ) * Math.cos( a ), at[ 1 ] + 0.05 * Math.sin( Math.min( 1, 2.4 * t ) * Math.PI ) - fall * Math.max( 0, t - 0.4 ) / 0.6, at[ 2 ] + r * Math.min( 1, 2.4 * t ) * Math.sin( a ) ]; rod( g, STALK, [ 0, 0.2, 0.4, 0.7, 1 ].map( at2 ), 0.0025 ); for ( let i = 1; i < 11; i ++ ) { const b = 6.2832 * g.rng(); grown( g, i % 3 ? MID : PALE, at2( i / 10 ), [ Math.cos( b ), 0.3, Math.sin( b ) ], 0.05 + 0.03 * g.rng(), 0.05, 0.5, OVAL, 0.12 ); } } },
];
/** Rows of what one eats: broad leaves close to the earth. */
export const cabbage: Plant = ( g, at, high, wide ) => { for ( let k = 0, n = 12; k < n; k ++ ) { const a = around( g, k, n ), e = 0.4 + 1.3 * ( k / n ); grown( g, k % 2 ? PALE : MID, at, [ Math.cos( a ), e, Math.sin( a ) ], ( 0.5 * high + 0.4 * wide ) * ( 0.6 + 0.5 * g.rng() ), 0.07 + 0.05 * g.rng(), 0.3, OVAL, 0.3 ); } };
/** What they stand in, a finger below the rim. */
export const earth = ( g: Grow, r: number, at: Readonly<Vec>, ring?: Parameters<typeof body>[ 4 ] ): void => body( g, EARTH, [ [ r, 0 ], [ 0.5 * r, 0.006 ], [ 0.02, 0.008 ] ], at, ring );
