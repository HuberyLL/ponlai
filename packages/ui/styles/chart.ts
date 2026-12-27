// What a brush adds to a map: the land itself is drawn from its survey (Survey.ts, ui.wgsl `terrain`),
// and over it run the water and the ways, laid once from the land, in units of their own: all of the
// land is LONG of them wide.
import { brush, smoothstep, through, type Point, type Stroke } from '../Brush.ts';
import { kept } from '../Pen.ts';
import type { Land } from '../Say.ts';

const LONG = 1200;
export type Pigment = 'ink' | 'water';
/** One touch of the brush: where it lies, of what colour and how strong, and its middle on the land, metres. */
export interface Touch { stroke: Stroke; x: number; y: number; of: Pigment; strong: number; at: readonly [ number, number ] }
/** `unit`: how many metres one of its units is long. */
export interface Chart { touches: readonly Touch[]; unit: number }

const charts = new WeakMap<Land, Chart>();
export function chart( land: Land ): Chart {

	let c = charts.get( land );
	if ( ! c ) charts.set( land, c = drawn( land ) );
	return c;

}

function drawn( land: Land ): Chart {

	const unit = land.wide / LONG, touches: Touch[] = [];
	const lay = ( stroke: Stroke, x: number, y: number, of: Pigment, strong: number, m: Point = { x, y } ) => { touches.push( { stroke, x, y, of, strong, at: [ m.x * unit, m.y * unit ] } ); };
	for ( const [ i, s ] of ( land.streams ?? [] ).entries() ) {

		// (as far as the sea)
		const all = through( s.map( ( v ) => v / unit ), 4 ), sea = all.findIndex( ( p ) => land.ground( p.x * unit, p.y * unit ) < 0 ), line = sea < 0 ? all : all.slice( 0, sea + 2 );
		for ( let k = 0; k < line.length - 4; k += 26 ) lay( brush( line.slice( k, k + 28 ), 2.4 + 3.2 * k / line.length, 'bough', 51 + i * 5 + k ), 0, 0, 'water', 0.9, line[ Math.min( line.length - 1, k + 13 ) ] );

	}
	for ( const p of land.paths ?? [] ) {

		const line = through( p.map( ( v ) => v / unit ), 1 );
		for ( let i = 6; i < line.length - 6; i += 8 ) lay( kept( `step ${ i % 5 }`, () => brush( through( [ - 1.4, 0, 1.4, ( i % 5 - 2 ) * 0.12 ] ), 2.7, 'pool', 3 + i % 5 * 7 ) ), line[ i ].x, line[ i ].y, 'ink', 0.8 );

	}
	return { touches, unit };

}

/** A short touch that way, one of a line of them. */
export function dab( angle: number, long: number, width: number ): Stroke {

	const d = Math.round( angle * 12 / Math.PI ), a = d * Math.PI / 12, c = Math.cos( a ) * long / 2, s = Math.sin( a ) * long / 2;
	return kept( `dab ${ d } ${ long } ${ width }`, () => brush( through( [ - c, - s, 0, 0, c, s ] ), width, 'leaf', 7 + ( d + 24 ) % 24 ) );

}

/** How strongly a touch is drawn where the player knows the land so well. */
export const known = ( land: Land, at: readonly [ number, number ] ): number => land.known ? smoothstep( 0.05, 0.6, land.known( at[ 0 ], at[ 1 ] ) ) : 1;
