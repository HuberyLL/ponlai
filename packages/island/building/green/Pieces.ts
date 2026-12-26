// Walls and roofs of what was cut in the meadow and in the palm swamp: sods set aslant in herringbone, the mat of roots
// and dead grass that covers a farm, leaves of the sago palm folded over a lath and laid row over row; and the turned
// bars of stone in the windows of a temple. Each is a rule for pieces ( Skins.ts, `cast` ), so that any wall and any roof
// can be covered with it.
import type { Point } from '../../../render/building.ts';
import { noise3, smoothstep } from '../../../render/data.ts';
import { type Look, coarseOf } from '../Drawn.ts';
import { Z } from '../Laying.ts';
import { type Cast, castBy } from '../Skins.ts';
import { bar, body, growing, pane, rod } from '../dense/Shapes.ts';
import { LEAF, SOD, THATCH, WITHY } from './Stuffs.ts';

const round = ( a: number, b: number, n = 10 ): Point[] => Array.from( { length: n }, ( _, k ): Point => { const t = ( k + 0.5 ) / n * 2 * Math.PI, c = Math.cos( t ), d = Math.sin( t ); return [ a * Math.sign( c ) * Math.abs( c ) ** 0.7, b * Math.sign( d ) * Math.abs( d ) ** 0.7 ]; } );
castBy( {
	/** two courses of thin sods, one leaning one way and the next the other, a flat strip on each */
	sods: ( s, { thick }, [ w, h ], at, p, cut ) => s.place( s.kind( 'sods', [ w, h, coarseOf( s ) ], cut ? 1 : 6, ( mesh, own ) => {

		const g = growing( mesh, own, 0.024 * Math.sqrt( coarseOf( s ) ) ), rows = Math.max( 1, Math.round( h / 0.3 ) ), c = h / rows, n = Math.max( 1, Math.round( w / 0.078 ) );
		for ( let r = 0; r < rows; r ++ ) {

			const y = - h / 2 + c * ( r + 0.5 ), lean = 0.6 * ( r % 2 ? - 1 : 1 ), len = ( c - 0.036 ) / 2;
			for ( let k = 0; k < n; k ++ ) { const x = - w / 2 + ( k + 0.5 ) * w / n, z = 0.014 * ( g.rng() - 0.5 ) - thick * 0.55; bar( g, SOD, [ x - lean * len, y - 0.012 - len, z ], [ x + lean * len, y - 0.012 + len, z ], round( thick * ( 0.52 + 0.12 * g.rng() ), 0.5 * w / n + 0.004 ), Z, { round: 0 } ); }
			bar( g, SOD, [ - w / 2, y + c / 2 - 0.012, - thick * 0.55 ], [ w / 2, y + c / 2 - 0.012 + 0.012 * ( g.rng() - 0.5 ), - thick * 0.55 ], round( thick * 0.68, 0.02 ), Z, { round: 0 } );

		}

	} ), at, p.along, p.up, { older: 0.3 * s.rng() } ),
	/** roots, earth and last year's grass, one hand thick, its lower edge hanging a little over the row below */
	mat: ( s, { thick }, [ w, h ], at, p, cut ) => s.place( s.kind( 'turf mat', [ w, h, coarseOf( s ) ], cut ? 1 : 5, ( mesh, own ) => {

		const o = own % 193, g = growing( mesh, own, 0.05 * Math.sqrt( coarseOf( s ) ) );
		pane( g, THATCH, [ w + 0.03, h + 0.05 ], ( u, v ) => { const e = Math.min( w / 2 + 0.015 - Math.abs( u ), v + h / 2 + 0.025 ); return [ u, v, - thick * ( 0.12 + 0.9 * ( 1 - smoothstep( 0, 0.05, e ) ) ) + 0.018 * noise3( u / 0.22 + o, v / 0.22, 1 ) + 0.012 * noise3( u / 0.07, v / 0.07 + o, 2 ) ]; }, {} );

	} ), at, p.along, p.up, { older: 0.3 * s.rng() } ),
	/** leaflets of a palm folded over a lath and pinned, side by side; they hang over two rows below */
	atap: ( s, _n: Cast, [ w, h ], at, p, cut ) => s.place( s.kind( 'palm leaves', [ w, h, coarseOf( s ) ], cut ? 2 : 8, ( mesh, own ) => {

		const k = Math.sqrt( coarseOf( s ) ), g = growing( mesh, own, 0.05 ), n = Math.max( 2, Math.round( w / 0.055 ) );
		rod( g, WITHY, [ [ - w / 2, h / 2, - 0.01 ], [ w / 2, h / 2, - 0.01 ] ], 0.009 );
		for ( let i = 0; i < n; i ++ ) { const x = - w / 2 + ( i + 0.5 ) * w / n + 0.012 * ( g.rng() - 0.5 ), long = 2.5 * h * ( 0.8 + 0.35 * g.rng() ), wide = 0.072 + 0.02 * g.rng(), lean = 0.12 * ( g.rng() - 0.5 ), lift = 0.012 * g.rng() + 0.006 * ( i % 2 ), curl = 0.05 * g.rng() ** 3; pane( g, LEAF, [ long, wide ], ( u, v ) => { const t = u / long + 0.5, b = wide * ( t > 0.75 ? Math.sqrt( Math.max( 0.02, 1 - ( ( t - 0.75 ) / 0.25 ) ** 2 ) ) : 1 ); return [ x + v / wide * b + lean * t * long, h / 2 - t * long, 0.006 + lift + 0.010 * ( 1 - Math.abs( 2 * v / wide ) ) + curl * t * t * t - 0.016 * t ]; }, { fine: wide / 2.01, along: 0.07 * k } ); }

	} ), at, p.along, p.up, { older: 0.5 * s.rng() } ),
	/** a bar turned on a lathe, ring over ring, from sill to lintel */
	baluster: ( s, n, [ w, h ], at, p ) => s.place( s.kind( 'baluster', [ w, h, coarseOf( s ) ], 3, ( mesh, own ) => {

		const r = 0.46 * w, g = growing( mesh, own, 0.013 * coarseOf( s ) ), line: Point[] = [ [ 0.02, - h / 2 ], [ r, - h / 2 ], [ r, - h / 2 + 0.05 ] ], rings = Math.max( 3, Math.round( h / 0.2 ) );
		for ( let k = 0; k < rings; k ++ ) { const y = - h / 2 + 0.05 + ( h - 0.1 ) * k / rings, c = ( h - 0.1 ) / rings; line.push( [ 0.72 * r, y + 0.12 * c ], [ 0.8 * r, y + 0.3 * c ], [ 0.98 * r, y + 0.42 * c ], [ 0.98 * r, y + 0.5 * c ], [ 0.8 * r, y + 0.62 * c ], [ 0.72 * r, y + 0.85 * c ], [ 0.92 * r, y + 0.95 * c ] ); }
		line.push( [ r, h / 2 - 0.05 ], [ r, h / 2 ], [ 0.02, h / 2 ] );
		body( g, n.more?.look as Look, line, [ 0, 0, - 0.5 * w ], { wear: { rain: 0.5, dust: 0.3 } } );

	} ), at, p.along, p.up, { older: 0.4 * s.rng() } ),
} );
/** What covers with them, as a skin a wall or a roof takes. */
export const SODS: Cast = { as: 'cast', name: 'sods', rule: 'sods', size: [ 1.15, 0.6 ], thick: 0.1, joint: [ 0, 0 ], from: 'side', shift: 0.45 };
export const TURF: Cast = { as: 'cast', name: 'turf mat', rule: 'mat', size: [ 0.95, 0.5 ], thick: 0.16, joint: [ 0, 0 ], from: 'side', shift: 0.37 };
export const ATAP: Cast = { as: 'cast', name: 'palm leaves', rule: 'atap', size: [ 1.4, 0.13 ], thick: 0.03, joint: [ 0, 0 ], from: 'side', shift: 0.4 };
export const BALUSTERS = ( look: Look ): Cast => ( { as: 'cast', name: 'baluster', rule: 'baluster', size: [ 0.17, 1.4 ], thick: 0.17, joint: [ 0.03, 0 ], from: 'middle', more: { look } } );
