// White and flowing buildings that are all bones: a crown of sixteen ribs with glass hung between, a hall whose ribs go
// on past its roof as wings, balls of cells grown into one another. Each is a skeleton with its numbers: where the drawn
// curves run and what lies on them, never of what.
import { type Curved, type Point, type Skeleton, type Vec, ballOfCells, beyond, bones, bracedNet, clippedNet, cornered, mirrored, oval, turnedBody } from '../../../render/building.ts';
import { disc, slab } from './Shapes.ts';


/** Sixteen ribs that lean on one another in a ring half way up and part again as a crown, 40 m high and 70 m across, with glass hung between them. It stands in water. */
export function crown( { ribs = 16, high = 40, across = 70, waist = 27, narrow = 8.4 } = {} ): Skeleton {

	// ( a hyperbola: the line a rib's outer edge takes from the water to its point )
	const R = across / 2, c = waist / Math.sqrt( ( R * R - narrow * narrow ) / narrow / narrow ), at = ( y: number ) => narrow * Math.sqrt( 1 + ( ( y - waist ) / c ) ** 2 ), top = ( y: number ) => y > waist ? narrow + 5.2 * ( ( y - waist ) / ( high - waist ) ) ** 1.7 : at( y ), heights = [ 0, 2.5, 5.5, 9, 13, 17, 20.5, 24, 27, 30.5, 34, 37, high ], side = heights.map( ( y ): Point => [ top( y ), y ] );
	const glassAt = ( y: number, off: number ) => top( y ) - off, skin = ( from: number, to: number, off: number, of: string, sag: number ): Curved => { const ys = Array.from( { length: 7 }, ( _, k ) => from + ( to - from ) * k / 6 ); return { of, round: true, thick: 0.1, bare: true, lines: ys.map( ( y, k ) => { const r = glassAt( y, off ); return Array.from( { length: 4 * ribs }, ( _, i ): Vec => { const a = ( i / 4 ) / ribs * 2 * Math.PI, q = r - sag * Math.sin( Math.PI * k / 6 ) * Math.sin( Math.PI * ( ( i / 4 ) % 1 ) ) ** 2; return [ q * Math.sin( a ), y, q * Math.cos( a ) ]; } ); } ) }; };
	return bones( {
		surfaces: [
			{ of: 'ribs', lines: turnedBody( side, { n: 32 } ), round: true, thick: 0.1, bare: true, ribs: [ { of: 'rib', way: 'across', count: ribs, deep: [ 0.7, 1.1, 1.7, 2.4, 3, 3.2, 2.6, 1.7, 0.5 ], wide: [ 0.85, 1.35, 1.8, 2.25, 2.75, 3.35, 3.75, 2.5, 0.35 ] } ] },
			{ ...skin( 0.35, 24.6, 1.2, 'glass', 1.1 ), nets: [ { of: 'glass', net: { as: 'six', long: 1.45, tall: 1.3 } } ], ribs: [ { of: 'spine', way: 'across', count: 3 * ribs, deep: [ 0.3 ], wide: [ 0.12 ], out: [ - 0.1 ] } ] },
			{ ...skin( 28.5, 34, 1.6, 'glass', 0 ), nets: [ { of: 'high glass', net: { as: 'squares', long: 1, tall: 1.8 } } ] },
			{ of: 'ring', round: true, thick: 0.2, lines: turnedBody( cornered( [ [ 7.6, 34 ], [ 9.5, 34 ], [ 9.55, 34.55 ], [ 9.2, 34.55 ], [ 9.2, 34.3 ], [ 0.02, 34.4 ] ] as Point[] ), { n: 32 } ) },
			{ of: 'kerb', round: true, thick: 0.2, lines: turnedBody( cornered( [ [ R + 11, - 0.1 ], [ R + 11, 0.45 ], [ R + 10.3, 0.45 ], [ R + 10.3, - 0.1 ] ] as Point[] ), { n: 32 } ) },
			{ of: 'kerb', round: true, thick: 0.2, lines: turnedBody( cornered( [ [ R - 0.9, - 0.1 ], [ R - 0.9, 0.35 ], [ R - 1.8, 0.35 ] ] as Point[] ), { n: 32 } ) },
		],
		floors: [ slab( 'pool', disc( R + 10.4, 64 ), 0.12, 0.1 ), slab( 'floor', disc( R - 2, 64 ), 0.2, 0.3 ) ],
		posts: [ { of: 'mast', foot: [ 0, 34.3, 0 ], head: [ 0, 46, 0 ], radius: 0.14, corner: false } ], bars: [ { as: 'beam', of: 'mast', from: [ - 2.6, 43.4, 0 ], to: [ 2.6, 43.4, 0 ], high: 0.22, wide: 0.22 } ],
	} );

}

/** A hall over a station: ribs of steel rise from an oval in the ground, lean in to two arches beside a slit of sky, and go on out over both sides as wings. */
export function wings( { long = 107, wide = 35, spine = 29, tips = 49, count = 57 } = {} ): Skeleton {

	const L = long / 2, W = wide / 2, n = 13, at = ( k: number ) => - 1 + 2 * k / ( n - 1 ), oval1 = ( s: number ) => Math.sqrt( Math.max( 0, 1 - s * s ) );
	// ( from one end of the hall to the other, and from the ground up; the arch is a crease where the ribs turn outward )
	const line = ( f: ( s: number, o: number ) => Vec ) => Array.from( { length: n }, ( _, k ) => f( at( k ), oval1( at( k ) * 0.985 ) ) );
	const arch = line( ( s, o ) => [ L * 0.97 * s, 7.5 + ( spine - 7.5 ) * o ** 1.1, 0.7 + 1.7 * o ] ), half: Curved = {
		of: 'hall', thick: 0.2, bare: true, lines: [
			line( ( s, o ) => [ L * s, - 0.1, 0.6 + W * o ] ), line( ( s, o ) => [ L * 1.005 * s, 3.4 + 4.6 * o, 0.7 + ( W + 0.7 ) * o ] ), line( ( s, o ) => [ L * s, 5.6 + 11.5 * o, 0.7 + ( W - 3 ) * o ] ), line( ( s, o ) => [ L * 0.985 * s, 6.8 + 18 * o, 0.7 + ( W - 9 ) * o ] ), arch, arch,
			line( ( s, o ) => [ L * 1.0 * s, 8.6 + ( spine + 4.4 - 8.6 ) * o, 1.6 + 7.4 * o ] ), line( ( s, o ) => [ L * 1.05 * s, 9.6 + ( spine + 11 - 9.6 ) * o, 2.2 + 17 * o ] ), line( ( s, o ) => [ L * 1.12 * s, 10.4 + ( tips - 10.4 ) * o, 2.6 + 28.5 * o ] ),
		],
		ribs: [ { of: 'rib', way: 'across', count, deep: [ 0.9, 0.95, 1, 1.05, 1.15, 1.2, 1, 0.7, 0.28 ], wide: [ 0.34, 0.3, 0.3, 0.26, 0.2 ], out: [ 0.45 ] } ], nets: [ { of: 'glass', net: { as: 'squares', long: 1.9, tall: 2.6, within: [ 0.02, 0.98, 0.12, 0.485 ] }, out: - 0.3 } ],
		trails: [ { of: 'arch', line: Array.from( { length: 41 }, ( _, k ): Point => [ k / 40, 0.5 ] ) }, { of: 'base', line: Array.from( { length: 41 }, ( _, k ): Point => [ k / 40, 0.05 ] ) } ],
	};
	return bones( { surfaces: [ half, mirrored( half, 'z' ) ], floors: [ slab( 'plaza', oval( [ 0, 0, 0 ], L * 1.3, W * 2.2, 48 ).map( ( [ x, , z ] ): Point => [ x, z ] ), 0.02, 0.2 ) ] } );

}

/** An eye: a long low shell over a round hall as a lid, slats and glass from its edge down to the water, and the hall inside as its ball. The pool shows the other half. */
export function eye( { long = 110, wide = 55.5, high = 26, ball = 24 } = {} ): Skeleton {

	const L = long / 2, W = wide / 2, n = 13, at = ( k: number ) => Math.sin( ( k / ( n - 1 ) - 0.5 ) * Math.PI * 0.97 ), o = ( s: number, p = 2 ) => Math.max( 0, 1 - Math.abs( s ) ** p ) ** ( 1 / p ), line = ( f: ( s: number ) => Vec ) => Array.from( { length: n }, ( _, k ) => f( at( k ) ) );
	// ( from the edge of the lid over its back to the other edge; the edge hangs over the glass and is highest in the middle )
	const over = ( q: number, y: number, s: number ): Vec => [ L * s, 2.2 + ( y - 2.2 ) * o( s, 1.8 ), q * W * ( 0.06 + 0.94 * o( s ) ) ], lid: Curved = { of: 'lid', thick: [ 0.12, 0.5, 0.7, 0.9, 0.7, 0.5, 0.12 ], rims: [ 'first', 'last', 'left', 'right' ], lines: [ [ 0.66, 14.6 ], [ 0.5, 19.6 ], [ 0.27, 24 ], [ 0, high ], [ - 0.27, 24 ], [ - 0.5, 19.6 ], [ - 0.66, 14.6 ] ].map( ( [ q, y ] ) => line( ( s ) => over( q, y, s ) ) ) };
	const lash: Curved = {
		of: 'lash', thick: 0.1, bare: true, lines: [ [ 0.93, 0.35, 0 ], [ 0.9, 0.5, 0.36 ], [ 0.79, 0, 0.72 ], [ 0.635, 0, 1 ] ].map( ( [ q, , t ] ) => line( ( s ): Vec => { const top = over( 0.635, 14.3, s ); return [ L * 0.985 * s, 0.5 + ( top[ 1 ] - 0.5 ) * t, q * W * ( 0.06 + 0.94 * o( s ) ) ]; } ) ),
		ribs: [ { of: 'slat', way: 'across', apart: 1.35, row: [ 0.02, 0.98 ], deep: [ 0.5, 0.75, 0.6, 0.35 ], wide: [ 0.13 ], out: [ 0.3, 0.42, 0.34, 0.1 ] } ], nets: [ { of: 'glass', net: { as: 'squares', long: 1.35, tall: 1.9, within: [ 0.02, 0.98, 0, 1 ] }, out: - 0.12 } ],
		trails: [ 0.02, 0.5 ].map( ( v ) => ( { of: 'rail', line: Array.from( { length: 41 }, ( _, k ): Point => [ 0.02 + 0.96 * k / 40, v ] ), out: 0.3 } ) ),
	};
	// ( each corner of the eye stands on a pier that runs out to a point )
	const pier = ( side: 1 | - 1 ): Curved => ( { of: 'pier', round: true, thick: 0.4, lines: [ [ 0, 5.4, 3.4 ], [ 1.6, 4.7, 2.7 ], [ 3.2, 3.2, 1.7 ], [ 4.6, 0.6, 0.4 ] ].map( ( [ y, rx, rz ] ) => oval( [ side * ( L - 2.4 + 0.5 * y ), y - 0.1, 0 ], rx, rz, 16 ) ) } );
	const shore = ( k: number ): Point[] => oval( [ 0, 0, 0 ], L * k + 1.4, W * 0.98 + 1.6, 48 ).map( ( [ x, , z ] ): Point => [ x, z ] );
	return bones( {
		surfaces: [ lid, lash, mirrored( lash, 'z' ), pier( 1 ), pier( - 1 ), { of: 'ball', round: true, thick: 0.4, ends: { last: 'level' }, lines: turnedBody( [ [ 0.86, 0.3 ], [ 0.97, 0.5 ], [ 1, 0.68 ], [ 0.93, 1.03 ], [ 0.77, 1.32 ], [ 0.5, 1.55 ], [ 0.02, 1.68 ] ].map( ( [ r, y ] ): Point => [ r * ball / 2, ( y - 0.3 ) * ball / 2 + 0.5 ] ), { n: 24 } ) }, { of: 'plinth', round: true, thick: 0.3, lines: [ [ 0, - 0.3 ], [ 0, 0.5 ], [ 0, 0.5 ], [ - 0.03, 0.5 ] ].map( ( [ d, y ] ) => shore( 0.99 + d ).map( ( [ x, z ] ): Vec => [ x, y, z ] ) ) } ],
		floors: [ slab( 'floor', shore( 0.98 ), 0.48, 0.3 ), slab( 'pool', [ [ - 95, 62 ], [ 95, 62 ], [ 95, - 62 ], [ - 95, - 62 ] ], 0.05, 0.2 ) ],
	} );

}

/** Balls of six-sided cells grown into one another like bubbles against a hill: tubes round every cell, a second net under them, and in each cell a cushion of foil as clear as glass. */
export function bubbles( balls: ReadonlyArray<readonly [ x: number, y: number, z: number, radius: number, count: number ]> = [ [ - 66, 2, 6, 33, 5 ], [ - 14, 6, 0, 49, 7 ], [ 50, 4, - 4, 39, 6 ], [ 96, 2, 2, 26, 4 ] ], { deep = 1.7, back = - 26 } = {} ): Skeleton {

	const nets: Skeleton[ 'nets' ] = [];
	balls.forEach( ( [ x, y, z, r, count ], k ) => {

		// ( two balls meet in a circle, and that lies in a plane )
		const planes = balls.flatMap( ( [ a, b, c, q ], i ) => { const d: Vec = [ a - x, b - y, c - z ], l = Math.hypot( ...d ); if ( i === k || l >= r + q ) return []; const t = ( l * l + r * r - q * q ) / 2 / l; return [ beyond( [ x + d[ 0 ] / l * t, y + d[ 1 ] / l * t, z + d[ 2 ] / l * t ], [ - d[ 0 ], - d[ 1 ], - d[ 2 ] ] ) ]; } ), net = clippedNet( ballOfCells( [ x, y, z ], r, count, 0.4 * k ), [ beyond( [ 0, 0.5, 0 ], [ 0, 1, 0 ] ), beyond( [ 0, 0, back ], [ 0, 0, 1 ] ), ...planes ] ), { under, braces } = bracedNet( net, deep );
		nets.push( { of: 'cells', ...net }, { of: 'under', ...under }, { of: 'braces', ...braces } );

	} );
	return bones( { nets, surfaces: [ { of: 'foot', thick: 0.3, lines: cornered( [ [ 0.4, - 0.3 ], [ 0.4, 0.55 ], [ - 0.9, 0.55 ] ] as Point[] ).map( ( [ o, y ] ) => shoreOf( balls, o, y, back ) ) } ] } );

}
/** Where balls stand in the ground, from left to right along their front, `out` metres before them. */
function shoreOf( balls: ReadonlyArray<readonly [ number, number, number, number, number ]>, out: number, y: number, back: number ): Vec[] {

	const cut = balls.map( ( [ x, h, z, r ] ) => [ x, z, Math.sqrt( r * r - ( 0.5 - h ) ** 2 ) ] as const ), line: Vec[] = [];
	// ( where one ball gives way to the next the line has a corner )
	cut.forEach( ( [ x, z, r ], i ) => { const from = line.length, left = i ? - 1.4 : - 2.36, right = i < cut.length - 1 ? 1.4 : 2.36; for ( let k = 0; k <= 60; k ++ ) { const a = left + ( right - left ) * k / 60, px = x + r * Math.sin( a ), pz = z + r * Math.cos( a ); if ( pz < back || cut.some( ( [ u, w, q ] ) => Math.hypot( px - u, pz - w ) < q - 0.01 ) ) continue; line.push( [ x + ( r + out ) * Math.sin( a ), y, z + ( r + out ) * Math.cos( a ) ] ); } if ( line.length > from ) { line.splice( from, 0, line[ from ] ); line.push( line[ line.length - 1 ] ); } } );
	return line;

}
