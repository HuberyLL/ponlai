// Two of our own, from what the real ones taught: a house for one family under a sheet that rises out of its lawn, and
// a stop of a railway under one long leaf on stalks. Each is a skeleton with its numbers, never of what.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Curved, type Skeleton, type CurvedSurface as Surface, bones, cornered, curveThrough, outlines, ribbon, surfaceOf, turnedBody } from '../../../../packages/render/building.ts';
import { slab } from './Shapes.ts';

/** How high a surface's under side lies over a place, metres: the first it comes to from above. */
export function heightUnder( s: Surface, x: number, z: number, less = 0 ): number {

	let best = Infinity, u = 0.5, v = 0.5;
	for ( let i = 0; i <= 24; i ++ ) for ( let j = 0; j <= 16; j ++ ) { const p = s.at( i / 24, j / 16 ), d = Math.hypot( p[ 0 ] - x, p[ 2 ] - z ); if ( d < best ) { best = d; u = i / 24; v = j / 16; } }
	for ( let step = 0.02; step > 1e-5; ) { let moved = false; for ( const [ a, b ] of [ [ step, 0 ], [ - step, 0 ], [ 0, step ], [ 0, - step ] ] ) { const U = Math.max( 0, Math.min( 1, u + a ) ), V = Math.max( 0, Math.min( 1, v + b ) ), p = s.at( U, V ), d = Math.hypot( p[ 0 ] - x, p[ 2 ] - z ); if ( d < best ) { best = d; u = U; v = V; moved = true; } } if ( ! moved ) step /= 2; }
	return s.at( u, v, - s.thick( u, v ) - less )[ 1 ];

}
/** A round place in shares, and one with six soft sides. */
const round = ( u: number, v: number, du: number, dv: number, n = 10 ): Point[] => Array.from( { length: n }, ( _, k ): Point => { const a = - k / n * 2 * Math.PI; return [ u + du * Math.cos( a ), v + dv * Math.sin( a ) ]; } ), six = ( u: number, v: number, du: number, dv: number ): Point[] => Array.from( { length: 12 }, ( _, k ): Point => { const a = - k / 12 * 2 * Math.PI + Math.PI / 6, r = k % 2 ? 0.94 : 1; return [ u + r * du * Math.cos( a ), v + r * dv * Math.sin( a ) ]; } );

/** A house for one family. The lawn behind it goes up into its wall and that into its roof, which ends in a rolled edge over the terrace; cells large and small let light into the rooms at the back, a round hole into the middle. */
export function familyHouse(): Skeleton {

	const at = ( z: number, line: ReadonlyArray<readonly [ number, number, number? ]> ) => line.map( ( [ x, y, d = 0 ] ): Vec => [ x, y, z + d ] ), sheet: Curved = {
		of: 'sheet', thick: [ 0.16, 0.34, 0.42, 0.42, 0.34, 0.14, 0.04 ], rims: [ 'first' ], ends: { last: 'level' }, lines: [
			at( 1.6, [ [ - 10.4, - 0.05, - 1.6 ], [ - 9.7, 1.1, - 0.9 ], [ - 7.6, 2.55, - 0.1 ], [ - 4.4, 3.35, 0.5 ], [ - 0.6, 3.65, 0.7 ], [ 3.4, 3.7, 0.4 ], [ 6.9, 3.2, - 0.4 ], [ 9.2, 1.9, - 1.6 ], [ 10.2, - 0.05, - 2.6 ] ] ),
			at( - 0.6, [ [ - 10.7, - 0.05, - 0.8 ], [ - 10, 1.4, - 0.5 ], [ - 7.8, 2.95 ], [ - 4.4, 3.8, 0.2 ], [ - 0.4, 4.15, 0.3 ], [ 3.7, 4.2, 0.1 ], [ 7.2, 3.6, - 0.3 ], [ 9.6, 2.15, - 0.9 ], [ 10.6, - 0.05, - 1.4 ] ] ),
			at( - 3.6, [ [ - 11, - 0.05 ], [ - 10.1, 1.6 ], [ - 7.8, 3.15 ], [ - 4.2, 4.1 ], [ - 0.1, 4.6 ], [ 4, 4.6 ], [ 7.5, 3.85 ], [ 9.9, 2.3 ], [ 11, - 0.05 ] ] ),
			at( - 6.8, [ [ - 10.9, - 0.05 ], [ - 9.8, 1.25 ], [ - 7.4, 2.5 ], [ - 3.9, 3.45 ], [ 0.1, 4.05 ], [ 4, 4.1 ], [ 7.4, 3.4 ], [ 9.7, 1.95 ], [ 10.9, - 0.05 ] ] ),
			at( - 9.8, [ [ - 10.2, - 0.05 ], [ - 9, 0.6 ], [ - 6.7, 1.35 ], [ - 3.5, 2.05 ], [ 0.1, 2.5 ], [ 3.7, 2.55 ], [ 6.8, 2.05 ], [ 8.9, 1.05 ], [ 10.2, - 0.05 ] ] ),
			at( - 12.6, [ [ - 8.8, - 0.05, 0.6 ], [ - 7.7, 0.12, 0.2 ], [ - 5.7, 0.3 ], [ - 2.9, 0.5 ], [ 0.1, 0.62 ], [ 3.2, 0.62 ], [ 5.9, 0.45 ], [ 7.8, 0.2, 0.2 ], [ 8.9, - 0.05, 0.6 ] ] ),
			at( - 14.4, [ [ - 7, - 0.06, 1.2 ], [ - 6.1, - 0.05, 0.7 ], [ - 4.4, - 0.05, 0.3 ], [ - 2.2, - 0.05 ], [ 0.2, - 0.05 ], [ 2.6, - 0.05 ], [ 4.7, - 0.05, 0.3 ], [ 6.3, - 0.05, 0.7 ], [ 7.2, - 0.06, 1.2 ] ] ),
		],
	};
	// ( the cells are largest over the bath and shrink toward the lawn and the roof )
	const cells: Array<{ of: string; line: Point[] }> = [];
	for ( let j = 0; j < 6; j ++ ) for ( let i = 0; i < 9; i ++ ) { const u = 0.56 + 0.043 * ( i + ( j % 2 ) / 2 ), v = 0.44 + 0.062 * j, d = Math.hypot( ( u - 0.72 ) / 0.2, ( v - 0.585 ) / 0.2 ), k = 1 - d * d; if ( k > 0.06 ) cells.push( { of: 'cell', line: six( u, v, 0.0195 * Math.sqrt( k ), 0.033 * Math.sqrt( k ) ) } ); }
	const whole: Curved = { ...sheet, cuts: [ { of: 'eye', line: round( 0.42, 0.3, 0.052, 0.062, 12 ) }, ...cells ], nets: [ { of: 'light', net: { as: 'whole', long: 1, tall: 1 }, out: - 0.12 } ] }, s = surfaceOf( sheet );
	// ( the glass runs in one long bend from the lawn on the left to the lawn on the right )
	const foot = curveThrough( [ [ - 9.4, 0.3, - 1.1 ], [ - 6.4, 0.3, - 1 ], [ - 3.2, 0.3, - 0.4 ], [ 0.4, 0.3, 0 ], [ 3.6, 0.3, - 0.6 ], [ 6.4, 0.3, - 1.8 ], [ 9.2, 0.3, - 2.6 ] ] ), N = 25, low = Array.from( { length: N }, ( _, k ) => foot( k / ( N - 1 ) ) ), high = low.map( ( [ x, , z ] ): Vec => [ x, Math.max( 0.32, heightUnder( s, x, z ) ), z ] ), door = foot( 0.505 ), jamb = foot( 0.575 );
	const glassAt = ( x: number ) => { const k = low.findIndex( ( p ) => p[ 0 ] >= x ); if ( k <= 0 ) return - 99; const [ a, b ] = [ low[ k - 1 ], low[ k ] ]; return a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * ( x - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ); }, [ room ] = outlines( ( x, z ) => Math.min( glassAt( x ) - z, z + 12, 9.7 - Math.abs( x ), 1.5 * ( heightUnder( s, x, z ) - 0.42 ) ), [ - 11, 11, - 13, 2 ], 0.5, 48 );
	const terrace = outlines( ( x, z ) => { const [ a, b ] = [ Math.hypot( ( x + 0.5 ) / 9.6, ( z - 0.4 ) / 4 ), Math.hypot( ( x - 5.6 ) / 4.4, ( z - 3.4 ) / 3.2 ) ]; return 1 + 0.25 * Math.log( Math.exp( - a / 0.25 ) + Math.exp( - b / 0.25 ) ); }, [ - 14, 14, - 8, 10 ], 0.4, 40 )[ 0 ];
	return bones( {
		surfaces: [
			whole, { of: 'glass', lines: [ low, high ], thick: 0.02, bare: true, nets: [ { of: 'glass', net: { as: 'squares', long: 1.4, tall: 5 } } ] },
			// ( in it: a round room for the bath, a bench that grows out of the floor, a worktop )
			{ of: 'bath', round: true, thick: 0.1, lines: turnedBody( [ [ 1.75, 0.3 ], [ 1.75, 2.5 ], [ 1.65, 2.62 ], [ 1.4, 2.66 ], [ 0.02, 2.66 ] ], { at: [ 4.9, 0, - 6 ], n: 20 } ) },
			{ of: 'bench', thick: 0.1, lines: ribbon( [ [ - 7.4, 0.3, - 2.6 ], [ - 6.4, 0.3, - 4.4 ], [ - 4, 0.3, - 5.2 ], [ - 1.6, 0.3, - 4.9 ] ], sinks( [ [ - 0.05, 0 ], [ 0, 0.05 ], [ 0.05, 0.3 ], [ 0.02, 0.42 ], [ - 0.1, 0.45 ], [ - 0.62, 0.43 ], [ - 0.72, 0.5 ], [ - 0.8, 0.86 ], [ - 0.86, 0.9 ], [ - 0.92, 0.86 ], [ - 0.92, 0 ] ] ), 32 ) },
			{ of: 'table', round: true, thick: 0.02, lines: turnedBody( [ [ 0.42, 0.3 ], [ 0.12, 0.42 ], [ 0.08, 0.8 ], [ 0.3, 0.98 ], [ 0.75, 1.02 ], [ 0.78, 1.035 ], [ 0.75, 1.05 ], [ 0.02, 1.05 ] ], { at: [ - 0.2, 0, - 2.6 ], n: 20 } ) },
			{ of: 'lamp', round: true, thick: 0.02, lines: turnedBody( [ [ 0.02, 2.2 ], [ 0.2, 2.21 ], [ 0.27, 2.3 ], [ 0.2, 2.42 ], [ 0.05, 2.5 ], [ 0.012, 2.6 ] ], { at: [ - 0.2, 0, - 2.6 ], n: 16 } ) },
			{ of: 'kitchen', thick: 0.05, lines: ribbon( [ [ - 0.2, 0.3, - 6.6 ], [ 1.1, 0.3, - 6.9 ], [ 2.4, 0.3, - 6.7 ] ], sinks( cornered( [ [ 0.3, 0 ], [ 0.3, 0.9 ], [ - 0.3, 0.9 ], [ - 0.3, 0 ] ] as Point[] ), 14 ), 24 ) },
			{ of: 'terrace', round: true, thick: 0.1, lines: [ [ 1.012, - 0.05 ], [ 1.012, 0.1 ], [ 1.006, 0.17 ], [ 0.995, 0.2 ], [ 0.9, 0.2 ] ].map( ( [ k, y ] ) => terrace.map( ( [ x, z ] ): Vec => [ x * k, y, z * k ] ) ) },
			// ( a pool beside the terrace, and its rim )
			{ of: 'terrace', round: true, thick: 0.1, lines: ( [ [ 1.1, - 0.02 ], [ 1.09, 0.1 ], [ 1.05, 0.13 ], [ 1, 0.1 ], [ 0.99, - 0.3 ] ] as const ).map( ( [ k, y ] ) => pond( k ).map( ( [ x, z ] ): Vec => [ x, y, z ] ) ) },
		],
		floors: [ slab( 'terrace', terrace.map( ( [ x, z ] ): Point => [ 0.985 * x, 0.985 * z ] ), 0.2, 0.15 ), slab( 'inside', room, 0.3, 0.12 ), slab( 'pool', pond( 1 ), 0.02, 0.05 ) ],
		posts: [ door, jamb ].map( ( [ x, y, z ] ) => ( { of: 'jamb', foot: [ x, y, z + 0.02 ] as Vec, head: [ x, y + 2.2, z + 0.02 ] as Vec, radius: 0.05, wide: [ 0.04, 0.09 ] as const, corner: false } ) ),
		bars: [ { as: 'beam', of: 'jamb', from: [ door[ 0 ] - 0.04, 2.5, door[ 2 ] + 0.02 ], to: [ jamb[ 0 ] + 0.04, 2.5, jamb[ 2 ] + 0.02 ], high: 0.08, wide: 0.18 }, { as: 'beam', of: 'pull', from: [ jamb[ 0 ] - 0.16, 1.0, jamb[ 2 ] + 0.09 ], to: [ jamb[ 0 ] - 0.16, 1.6, jamb[ 2 ] + 0.09 ], high: 0.035, wide: 0.035, round: true } ],
	} );

}
/** A section that goes down into the floor where its way begins and ends. */
const sinks = ( section: readonly Point[], sharp = 6 ) => ( t: number ): Point[] => { const k = ( 1 - Math.abs( 2 * t - 1 ) ** sharp ) ** 0.5; return section.map( ( [ x, y ] ) => [ x * ( 0.75 + 0.25 * k ), y * k ] ); };
const pond = ( k: number ): Point[] => Array.from( { length: 28 }, ( _, i ): Point => { const a = i / 28 * 2 * Math.PI; return [ - 5.4 + 3.6 * k * Math.sin( a ), 6 + ( 1.5 + 0.35 * Math.sin( a ) ) * k * Math.cos( a ) ]; } );

/** A stop of a railway: one leaf 88 m long on five stalks over a platform between two tracks, parted by lenses of glass, its ribs no two alike, light in its joints. */
export function leafStop( { long = 88, wide = 21, stalks = 5, train = true } = {} ): Skeleton {

	const L = long / 2, W = wide / 2, n = 17, deck = 0.95, at = ( k: number ) => - 1 + 2 * k / ( n - 1 ), breadth = ( s: number ) => W * ( 0.42 + 0.58 * Math.sqrt( Math.max( 0, 1 - Math.abs( s ) ** 3.2 ) ) ), swell = ( s: number ) => 0.55 * Math.sin( 2.3 * s + 0.5 ) + 0.5 * s * s * s, spots = Array.from( { length: stalks }, ( _, k ) => - 1 + ( 2 * k + 1 ) / stalks );
	const row = ( z: number, y: ( s: number ) => number, push = 0 ) => Array.from( { length: n }, ( _, k ): Vec => { const s = at( k ); return [ L * s * ( 1 + push * ( 1 - Math.abs( z ) ) ), y( s ), z * breadth( s ) ]; } ), lift = ( s: number ) => 1.1 * Math.max( 0, Math.abs( s ) - 0.7 ) / 0.3;
	const leaf: Curved = {
		of: 'leaf', thick: [ 0.05, 0.28, 0.5, 0.62, 0.5, 0.28, 0.05 ], rims: [ 'first', 'last', 'left', 'right' ], lines: [
			row( 1, ( s ) => 7.7 + swell( s ) + lift( s ) ), row( 0.72, ( s ) => 6.95 + 0.7 * swell( s ) + lift( s ), 0.01 ), row( 0.36, ( s ) => 6.05 + 0.3 * swell( s ) + lift( s ), 0.025 ), row( 0, ( s ) => 5.72 + lift( s ), 0.035 ), row( - 0.36, ( s ) => 6.05 + 0.3 * swell( s ) + lift( s ), 0.025 ), row( - 0.72, ( s ) => 6.95 + 0.7 * swell( s ) + lift( s ), 0.01 ), row( - 1, ( s ) => 7.7 + swell( s ) + lift( s ) ),
		],
		cuts: Array.from( { length: stalks - 1 }, ( _, k ) => ( { of: 'lens', line: round( ( k + 1 ) / stalks, 0.5, 0.058, 0.115, 12 ) } ) ),
		ribs: [ { of: 'rib', way: 'across', apart: 1.45, short: 0.14, row: [ 0.03, 0.97 ], run: [ 0.03, 0.97 ], deep: [ 0.04, 0.24, 0.34, 0.3, 0.34, 0.24, 0.04 ], wide: [ 0.05, 0.09, 0.12, 0.09, 0.05 ], out: [ - 0.05, - 0.28, - 0.5, - 0.62, - 0.5, - 0.28, - 0.05 ], grows: [ 0.7, 1.25, 0.8, 1.3, 0.75, 1.2, 0.8, 1.3, 0.7 ] } ],
		trails: [ ...Array.from( { length: stalks - 1 }, ( _, k ) => ( { of: 'ring', line: round( ( k + 1 ) / stalks, 0.5, 0.0595, 0.122, 12 ), closed: true, out: - 0.5 } ) ), ...[ 0.3, 0.7 ].map( ( v ) => ( { of: 'light', line: Array.from( { length: 33 }, ( _, k ): Point => [ 0.03 + 0.94 * k / 32, v ] ), out: - 0.46 } ) ) ],
	}, s = surfaceOf( leaf ), bare: Curved = { of: 'lens', lines: leaf.lines, thick: 0.1, bare: true, nets: Array.from( { length: stalks - 1 }, ( _, k ) => ( { of: 'lens', net: { as: 'triangles' as const, long: 1.05, tall: 0.95, within: [ ( k + 1 ) / stalks - 0.06, ( k + 1 ) / stalks + 0.06, 0.38, 0.62 ] as const }, out: 0.03 } ) ) };
	const platform: Point[] = [ ...Array.from( { length: 13 }, ( _, k ): Point => [ - L - 3 + ( 2 * L + 6 ) * k / 12, 4.4 ] ), ...Array.from( { length: 13 }, ( _, k ): Point => [ L + 3 - ( 2 * L + 6 ) * k / 12, - 4.4 ] ) ], track = ( z: number ): Curved[] => [ - 0.75, 0.75 ].map( ( d ) => ( { of: 'rail', thick: 0.05, lines: cornered( [ [ - 80, z + d + 0.035, - 0.02 ], [ 80, z + d + 0.035, 0.15 ], [ 0, z + d - 0.035, 0.15 ], [ 0, z + d - 0.035, - 0.02 ] ] as Array<[ number, number, number ]> ).map( ( [ , q, y ] ) => [ - 80, 0, 80 ].map( ( x ): Vec => [ x, y, q ] ) ) } ) );
	return bones( {
		surfaces: [
			leaf, bare, ...spots.map( ( q ): Curved => { const x = L * q, y = heightUnder( s, x, 0 ) + 0.02; return { of: 'stalk', round: true, thick: 0.2, ends: { first: 'upright', last: 'level' }, lines: turnedBody( [ [ 0.52, deck ], [ 0.46, deck + 0.9 ], [ 0.42, deck + 1.9 ], [ 0.5, deck + 2.9 ], [ 0.82, deck + 3.7 ], [ 1.55, y - 0.2 ], [ 2.9, y ] ], { at: [ x, 0, 0 ], n: 20 } ) }; } ),
			// ( round each stalk but the outer ones goes a bench )
			...spots.slice( 1, - 1 ).map( ( q ): Curved => ( { of: 'seat', round: true, thick: 0.05, lines: turnedBody( [ [ 0.62, deck ], [ 0.7, deck + 0.3 ], [ 1.1, deck + 0.4 ], [ 1.18, deck + 0.44 ], [ 1.1, deck + 0.47 ], [ 0.62, deck + 0.45 ], [ 0.5, deck + 0.5 ] ], { at: [ L * q, 0, 0 ], n: 20 } ) } ) ),
			...track( 6.6 ), ...track( - 6.6 ), ...train ? carriages( 6.6 ) : [],
		],
		floors: [ slab( 'platform', platform, deck, 0.95 ), slab( 'mark', [ [ - L, 3.72 ], [ L, 3.72 ], [ L, 3.42 ], [ - L, 3.42 ] ], deck + 0.006, 0.02 ), slab( 'mark', [ [ - L, - 3.42 ], [ L, - 3.42 ], [ L, - 3.72 ], [ - L, - 3.72 ] ], deck + 0.006, 0.02 ), slab( 'bed', [ [ - 80, 4.6 ], [ - 80, 9.6 ], [ 80, 9.6 ], [ 80, 4.6 ] ], - 0.02, 0.1 ), slab( 'bed', [ [ - 80, - 9.6 ], [ - 80, - 4.6 ], [ 80, - 4.6 ], [ 80, - 9.6 ] ], - 0.02, 0.1 ) ],
		bars: [ 6.6, - 6.6 ].flatMap( ( z ) => Array.from( { length: 216 }, ( _, k ) => ( { as: 'beam' as const, of: 'sleeper', from: [ - 78 + 0.72 * k, 0, z - 1.25 ] as Vec, to: [ - 78 + 0.72 * k, 0, z + 1.25 ] as Vec, high: 0.12, wide: 0.24 } ) ) ),
		flights: [ { from: [ - L - 7.4, 0, 0 ], to: [ - L - 3, deck, 0 ], wide: 4, count: 6, open: false, ramp: true } ],
	} );

}
/** A train that stands at the platform: a tube with a round nose, a dark band of glass along it, doors every few metres. */
function carriages( z: number ): Curved[] {

	const half = 1.42, foot = 0.35, high = 3.55, ring = ( x: number, k: number, y0: number, y1: number ) => Array.from( { length: 24 }, ( _, i ): Vec => { const a = i / 24 * 2 * Math.PI, p = 2 / 4.2, c = Math.cos( a ), q = Math.sin( a ), m = ( y0 + y1 ) / 2, h = ( y1 - y0 ) / 2; return [ x, m + h * Math.sign( c ) * Math.abs( c ) ** p, z + k * half * Math.sign( q ) * Math.abs( q ) ** p ]; } );
	const from = - 30, to = 60, cars = 4, each = ( to - from ) / cars;
	return Array.from( { length: cars }, ( _, c ): Curved => {

		const a = from + each * c, b = a + each - 0.5, nose = c === 0, lines = nose ? [ [ - 0.02, 0.05, 1.15, 1.3 ], [ 0.12, 0.42, 0.75, 1.9 ], [ 0.7, 0.72, 0.5, 2.55 ], [ 1.9, 0.92, foot, 3.15 ], [ 3.8, 1, foot, 3.48 ], [ 6.5, 1, foot, high ] ].map( ( [ x, k, y0, y1 ] ) => ring( a + x, k, y0, y1 ) ) : [ ring( a, 1, foot, high ), ring( a + 2, 1, foot, high ) ];
		lines.push( ring( ( a + b ) / 2 + 2, 1, foot, high ), ring( b, 1, foot, high ) );
		const s = surfaceOf( { lines, round: true, thick: 0.1 } ), v = ( x: number ) => { let best = 0, near = Infinity; for ( let k = 0; k <= 400; k ++ ) { const d = Math.abs( s.at( 0, k / 400 )[ 0 ] - x ); if ( d < near ) { near = d; best = k / 400; } } return best; }, band = ( u0: number, u1: number, x0: number, x1: number ): Point[] => { const [ v0, v1 ] = [ v( x0 ), v( x1 ) ], r = 0.32, [ e, f ] = [ r / s.long, r / s.wide ], turn = ( x: number, y: number, from: number ): Point[] => Array.from( { length: 5 }, ( _, k ) => { const g = from - k / 4 * Math.PI / 2; return [ x + e * Math.cos( g ), y + f * Math.sin( g ) ]; } ); return [ ...turn( u1 - e, v1 - f, Math.PI / 2 ), ...turn( u1 - e, v0 + f, 0 ), ...turn( u0 + e, v0 + f, - Math.PI / 2 ), ...turn( u0 + e, v1 - f, - Math.PI ) ]; };
		const start = a + ( nose ? 3 : 0.8 ), end = b - 0.8, sides = [ [ 0.16, 0.255 ], [ 0.745, 0.84 ] ] as const;
		return { of: 'train', lines, round: true, thick: 0.08, cuts: sides.map( ( [ u0, u1 ] ) => ( { of: 'window', line: band( u0, u1, start, end ), sharp: true } ) ), nets: sides.map( ( [ u0, u1 ] ) => ( { of: 'train window', net: { as: 'squares', long: 0.9, tall: 1.9, within: [ u0 + 0.0008, u1 - 0.0008, v( start ) + 0.0006, v( end ) - 0.0006 ] as const }, out: - 0.03, fills: true } ) ), trails: [ 0.3, 0.7 ].flatMap( ( q ) => [ - 0.65, 0.65 ].flatMap( ( d ) => sides.map( ( [ u0 ] ) => { const x = v( start + ( end - start ) * q + d ), low = u0 < 0.5 ? [ 0.12, 0.36 ] : [ 0.64, 0.88 ]; return { of: 'joint', line: Array.from( { length: 9 }, ( _, k ): Point => [ low[ 0 ] + ( low[ 1 ] - low[ 0 ] ) * k / 8, x ] ) }; } ) ) ) };

	} );

}
