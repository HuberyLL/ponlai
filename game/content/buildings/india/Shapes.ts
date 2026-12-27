// What the planners of both halves have in common: a storey's courses told in metres, a band along a line, things in
// a row, a stair up a body.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Banding, type Corbel, type Corner, type Skeleton, type StoreyLayer, type Stretch, bones, facing } from '../../../../packages/render/building.ts';

type Course = readonly [ as: 'mass' | 'band', of: string, high: number, more?: Omit<StoreyLayer, 'as' | 'of' | 'high'> ];
/** The courses of one storey by their heights in metres, from below, and how high it is with all of them. */
export function coursed( all: readonly Course[] ): { high: number; layers: StoreyLayer[] } {

	const high = all.reduce( ( t, [ , , h, more ] ) => t + ( more?.beside ? 0 : h ), 0 );
	return { high, layers: all.map( ( [ as, of, h, more ] ) => ( { as, of, high: h / high, ...more } ) ) };

}
/** A band so high along a line at one height, the building to its left as it goes ( seen from above, x right and z toward one ); `closed`: back to its beginning. */
export function along( of: string, line: readonly Corner[], y: number, high: number, closed = false ): Banding {

	const n = line.length;
	return { of, at: 0, size: high, on: line.slice( 0, closed ? n : n - 1 ).map( ( [ x, z ], i ): Stretch => { const [ u, w ] = line[ ( i + 1 ) % n ]; return { from: [ x, y, z ], to: [ u, y, w ], thick: 0, head: [ [ 0, high ] ] }; } ) };

}
/** One thing at each of some places, looking out over a side ( 0 the front, 1 the right, 2 the back, 3 the left ). */
export const put = ( of: string, places: ReadonlyArray<readonly [ x: number, y: number, z: number ]>, side = 0, size = 1 ): Skeleton[ 'corbels' ][ number ] => { const { along: a, out } = facing( side ); return { of, size, places: places.map( ( [ x, y, z ] ): Corbel => ( { at: [ x, y, z ], along: a, out, further: 0 } ) ) }; };
/** Things round a middle, so far from it, each looking outward. `turn`: the first one's place, a share of the space between two; `skip`: those left out. */
export const round = ( of: string, count: number, radius: number, y: number, size = 1, { at: [ x, z ] = [ 0, 0 ], turn = 0, skip }: { at?: Corner; turn?: number; skip?: ( angle: number ) => boolean } = {} ): Skeleton[ 'corbels' ][ number ] => ( { of, size, places: Array.from( { length: count }, ( _, k ): Corbel | null => { const a = ( k + turn ) / count * 2 * Math.PI, s = Math.sin( a ), c = Math.cos( a ); return skip?.( a ) ? null : { at: [ x + radius * s, y, z + radius * c ], along: [ c, 0, - s ], out: [ s, 0, c ], further: 0 }; } ).filter( ( p ) => p !== null ) } );
/** `count` steps of the way from a to b. */
export const spread = ( count: number, a: number, b: number ): number[] => Array.from( { length: count }, ( _, k ) => count === 1 ? ( a + b ) / 2 : a + ( b - a ) * k / ( count - 1 ) );
/** A ring of so many corners, its first side in front; `half`: from its middle to its sides. */
export const ngon = ( n: number, half: number, [ x, z ]: Corner = [ 0, 0 ] ): Corner[] => { const r = half / Math.cos( Math.PI / n ); return Array.from( { length: n }, ( _, k ): Corner => { const a = - Math.PI / n + k / n * 2 * Math.PI; return [ x + r * Math.sin( a ), z + r * Math.cos( a ) ]; } ); };
/** Places on a round line by heights and radii, every so far, as bodies of a few courses each: a dome of real stones. */
export function domeRings( of: string, line: readonly Point[], sides: number, course: number, at: Corner = [ 0, 0 ] ): Skeleton {

	const grounds: Skeleton[ 'grounds' ] = [], y0 = line[ 0 ][ 0 ], y1 = line[ line.length - 1 ][ 0 ], n = Math.max( 1, Math.round( ( y1 - y0 ) / course ) ), radius = ( y: number ) => { let i = 1; while ( i < line.length - 1 && line[ i ][ 0 ] < y ) i ++; const [ [ a, p ], [ b, q ] ] = [ line[ i - 1 ], line[ i ] ]; return p + ( q - p ) * ( y - a ) / ( b - a ); };
	for ( let k = 0; k < n; k ++ ) { const y = y0 + ( y1 - y0 ) * k / n, u = y0 + ( y1 - y0 ) * ( k + 1 ) / n, r = radius( y ); grounds.push( { of, corners: ngon( sides, r, at ), foot: y, high: u - y, in: r - radius( u ) } ); }
	return bones( { grounds } );

}
/** The way from one place to another, seen from above, one metre long. */
export const toward = ( a: Vec, b: Vec ): Vec => { const l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ); return [ ( b[ 0 ] - a[ 0 ] ) / l, 0, ( b[ 2 ] - a[ 2 ] ) / l ]; };
