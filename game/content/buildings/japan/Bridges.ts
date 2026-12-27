// A bridge of timber arches that stand on piers of stone: no post in the water, the road climbing over each arch.
//
// An arch is a few ribs side by side, each a stack of beams that grows thicker toward its feet; every beam is a
// straight piece a few metres long that lies half over the one below, so that all of them together make the curve.
// The road is boards across, with steps where it is steep, and a rail follows it.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type Skeleton, bones, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { rampart } from './Castles.ts';

/** One field of the bridge, from the face of one pier to that of the next: an arch so high in its middle, or a flat bow that stands on posts in the shallow water. */
export interface Field { long: number; rise: number; posts?: number }
/** `wide`: from rail to rail; `ribs`: how many arches lie side by side; `pier`: how long one is along the bridge, how high; `deep`: how thick a rib is in the middle of its arch, `stands`: how much more at its feet. */
export function archedBridge( fields: readonly Field[], { wide = 5, ribs = 5, pier = [ 6, 7.4 ], deep = 0.75, stands = 1.5, rail = 0.95 }: { wide?: number; ribs?: number; pier?: readonly [ number, number ]; deep?: number; stands?: number; rail?: number } = {} ): Skeleton {

	const [ thick, high ] = pier, whole = fields.reduce( ( t, f ) => t + f.long, 0 ) + thick * ( fields.length - 1 ), out = bones(), parts: Skeleton[] = [], road: Vec[] = [];
	let x = - whole / 2;
	fields.forEach( ( { long, rise, posts = 0 }, k ) => {

		const a = x, foot = ( u: number ) => high + ( k || u > long / 2 ? 0 : - 0.9 * ( 1 - 2 * u / long ) ) + ( k === fields.length - 1 && u > long / 2 ? - 0.9 * ( 2 * u / long - 1 ) : 0 ), at = ( u: number ) => foot( u ) + rise * ( 1 - ( 2 * u / long - 1 ) ** 2 ), n = Math.max( 6, 2 * Math.round( long / 3.6 ) ), put = ( u: number, down: number, z: number ): Vec => [ a + u, at( u ) - down, z ];
		// ---- the ribs, thicker toward their feet
		for ( let r = 0; r < ribs; r ++ ) {

			const z = ( r / ( ribs - 1 ) - 0.5 ) * ( wide - 0.5 );
			for ( let i = 0; i < n; i ++ ) {

				const [ p, q ] = [ long * i / n, long * ( i + 1 ) / n ], far = Math.abs( ( p + q ) / long - 1 ), t = posts ? deep * 0.7 : deep + stands * far ** 2.2;
				out.bars.push( { as: 'beam', of: 'rib', from: put( p, 0.22 + t / 2, z ), to: put( q, 0.22 + t / 2, z ), high: t, wide: 0.2 } );

			}

		}
		// ---- braces on the outer ribs: a fan of struts from the feet
		if ( ! posts ) for ( const e of [ - 1, 1 ] ) for ( const s of [ 0, 1 ] ) for ( const u of [ 0.1, 0.17, 0.25, 0.33 ] ) out.bars.push( { as: 'strut', of: 'brace', from: put( s ? long * 0.985 : long * 0.015, 0.22 + deep + stands * 0.8, e * ( wide / 2 - 0.12 ) ), to: put( s ? long * ( 1 - u ) : long * u, 0.3, e * ( wide / 2 - 0.12 ) ), high: 0.14, wide: 0.08 } );
		for ( let i = 1; i < posts; i ++ ) for ( let r = 0; r < 3; r ++ ) out.posts.push( { of: 'pile', foot: [ a + long * i / posts, 0, ( r - 1 ) * ( wide / 2 - 0.4 ) * 1.12 ], head: put( long * i / posts, 0.22 + deep * 0.7, ( r - 1 ) * ( wide / 2 - 0.4 ) ), radius: 0.2, corner: false } );
		for ( let i = 0; i <= n; i ++ ) road.push( put( long * i / n, 0, 0 ) );
		x += long;
		if ( k < fields.length - 1 ) {

			// ---- a pier with a point to the stream before and behind
			const c = x + thick / 2, h = thick / 2 - 0.5, s = wide / 2 + 0.7, top: Corner[] = [ [ c - h, s ], [ c, s + h * 1.1 ], [ c + h, s ], [ c + h, - s ], [ c, - s - h * 1.1 ], [ c - h, - s ] ];
			parts.push( rampart( top, high - 0.25, { out: 0.9, bend: 1.3 } ) );
			x += thick;

		}

	} );
	for ( let i = 0; i + 1 < road.length; i ++ ) out.flights.push( { of: 'road', from: road[ i ], to: road[ i + 1 ], wide, count: 1, open: true, ramp: true } );
	for ( const e of [ 1, - 1 ] ) { const line = road.map( ( [ u, y ] ): Vec => [ u, y, e * ( wide / 2 - 0.1 ) ] ); out.rails.push( { as: 'rail', line: e > 0 ? line : line.reverse(), high: rail } ); }
	return together( out, ...parts );

}
