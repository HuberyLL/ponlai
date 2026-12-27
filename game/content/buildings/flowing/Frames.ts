// White and flowing buildings that are all bones: a crown of sixteen ribs with glass hung between, a hall whose ribs go
// on past its roof as wings, balls of cells grown into one another. Each is a skeleton with its numbers: where the drawn
// curves run and what lies on them, never of what.
import type { Point, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Curved, type Skeleton, ballOfCells, beyond, bones, bracedNet, clippedNet, cornered, hoop, meeting, mirroredSurface, oval, turnedBody } from '../../../../packages/render/building.ts';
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

/** A hall over a station: ribs of steel rise from an oval in the ground, lean in to two arches beside a slit of sky, and go on beyond them as two wings that lie out over both sides, longest in the middle. */
export function wings( { long = 107, wide = 35, spine = 29, tips = 37, span = 27, count = 57 } = {} ): Skeleton {

	const L = long / 2, W = wide / 2, n = 13, at = ( k: number ) => - 1 + 2 * k / ( n - 1 ), oval1 = ( s: number ) => Math.sqrt( Math.max( 0, 1 - s * s ) );
	// ( from one end of the hall to the other, and from the ground up; the arch is a crease, where the ribs turn outward and go on as a wing: far out in the middle, short at the ends )
	const line = ( f: ( s: number, o: number ) => Vec ) => Array.from( { length: n }, ( _, k ) => f( at( k ), oval1( at( k ) * 0.985 ) ) ), up = ( o: number ) => 7.5 + ( spine - 7.5 ) * o ** 1.1;
	const arch = line( ( s, o ) => [ L * 0.97 * s, up( o ), 0.7 + 1.9 * o ] ), wing = ( t: number, rise: number ) => line( ( s, o ) => { const l = 5 + ( span - 5 ) * o ** 1.5; return [ L * ( 0.97 + 0.12 * t ) * s, up( o ) + ( tips - spine ) * rise * ( 0.35 + 0.65 * o ), 0.7 + 1.9 * o + l * t ]; } ), half: Curved = {
		of: 'hall', thick: 0.2, bare: true, lines: [
			line( ( s, o ) => [ L * s, - 0.1, 0.6 + W * o ] ), line( ( s, o ) => [ L * 1.005 * s, 3.4 + 4.6 * o, 0.7 + ( W + 0.7 ) * o ] ), line( ( s, o ) => [ L * s, 5.6 + 11.5 * o, 0.7 + ( W - 3 ) * o ] ), line( ( s, o ) => [ L * 0.985 * s, 6.8 + 18 * o, 0.7 + ( W - 9 ) * o ] ), arch, arch,
			wing( 0.25, 0.42 ), wing( 0.6, 0.78 ), wing( 1, 1 ),
		],
		ribs: [ { of: 'rib', way: 'across', count, deep: [ 0.9, 0.95, 1, 1.05, 1.2, 1.3, 1, 0.65, 0.22 ], wide: [ 0.34, 0.3, 0.3, 0.26, 0.2 ], out: [ 0.45 ] } ], nets: [ { of: 'glass', net: { as: 'squares', long: 1.9, tall: 2.6, within: [ 0.02, 0.98, 0.12, 0.485 ] }, out: - 0.3 } ],
		trails: [ { of: 'arch', line: Array.from( { length: 41 }, ( _, k ): Point => [ k / 40, 0.5 ] ) }, { of: 'base', line: Array.from( { length: 41 }, ( _, k ): Point => [ k / 40, 0.05 ] ) } ],
	};
	// ( between the two arches lies the sky: a long lens of glass )
	const lens: Curved = { of: 'lens', thick: 0.1, bare: true, lines: [ arch.map( ( [ x, y, z ] ): Vec => [ x, y + 0.2, z ] ), arch.map( ( [ x, y ] ): Vec => [ x, y + 0.7, 0 ] ), arch.map( ( [ x, y, z ] ): Vec => [ x, y + 0.2, - z ] ) ], nets: [ { of: 'glass', net: { as: 'squares', long: 1.9, tall: 1.4 } } ] };
	return bones( { surfaces: [ half, mirroredSurface( half, 'z' ), lens ], floors: [ slab( 'plaza', oval( [ 0, 0, 0 ], L * 1.3, W * 2.2, 48 ).map( ( [ x, , z ] ): Point => [ x, z ] ), 0.02, 0.2 ) ] } );

}

/** An eye: over a round hall stands a long shell on two piers. Glass hangs from its edges to an arch, and from the arch to the water a second lid, which may be raised ( `open`, 0 to 1 ): then the hall shows as the ball of the eye, and the pool has its other half. */
export function eye( { long = 110, wide = 55.5, high = 26, ball = 34, open = 1 } = {} ): Skeleton {

	const L = long / 2, n = 15, foot = 0.5, arc = ( x: number, half: number, rise: number ) => { const r = ( half * half + rise * rise ) / 2 / rise; return Math.sqrt( Math.max( 0, r * r - x * x ) ) - r + rise; }, deep = ( x: number, z: number, half = 0.86 * L ) => 1.6 + ( z - 1.6 ) * Math.max( 0, 1 - ( x / half ) ** 2 ) ** 0.62;
	// ( the edge of the shell, the arch, and the lower edge of what hangs from it, each at so far along )
	const eaves = ( x: number ): Vec => [ x, foot + arc( x, 0.93 * L, 22.4 ), deep( x, 11.6, L ) ], arch = ( x: number ): Vec => [ x, foot + arc( x, 0.84 * L, 14.8 ), deep( x, 20.4 ) ], hem = ( x: number ): Vec => [ x, foot + open * arc( x, 0.84 * L, 8.4 ), deep( x, wide / 2 - 0.8 ) ];
	const line = ( half: number, f: ( x: number ) => Vec ) => Array.from( { length: n }, ( _, k ) => f( half * Math.sin( ( k / ( n - 1 ) - 0.5 ) * Math.PI ) ) ), across = ( t: number, bulge: number, x: number ): Vec => { const a = arch( x ), h = hem( x ), k = 4 * t * ( 1 - t ) * bulge * ( a[ 1 ] - foot ) / 15; return [ x, h[ 1 ] + ( a[ 1 ] - h[ 1 ] ) * t, h[ 2 ] + ( a[ 2 ] - h[ 2 ] ) * t + k ]; };
	const shell: Curved = { of: 'shell', thick: [ 0.35, 0.7, 0.9, 0.7, 0.35 ], rims: [ 'first', 'last', 'left', 'right' ], lines: [ [ 0, 1 ], [ 0.62, 0.55 ], [ 1, 0 ], [ 0.62, - 0.55 ], [ 0, - 1 ] ].map( ( [ t, q ] ) => line( 0.985 * L, ( x ) => { const e = eaves( x ), top = foot + arc( x, L, high - foot ); return [ x, Math.max( 0.2, e[ 1 ] + ( top - e[ 1 ] ) * t ), q * e[ 2 ] ]; } ) ) };
	const glass = ( of: string, more: Partial<Curved> ): Curved => ( { of, thick: 0.1, bare: true, lines: [], ...more } ), front: Curved[] = [
		glass( 'high glass', { lines: [ line( 0.64 * L, arch ), line( 0.64 * L, ( x ) => { const a = arch( x ), e = eaves( x ); return [ x, ( a[ 1 ] + e[ 1 ] ) / 2, ( a[ 2 ] + e[ 2 ] ) / 2 + 0.5 ]; } ), line( 0.64 * L, eaves ) ], nets: [ { of: 'high glass', net: { as: 'squares', long: 3.1, tall: 3.3 } } ] } ),
		glass( 'lid', { lines: [ 0, 0.33, 0.67, 1 ].map( ( t ) => line( 0.82 * L, ( x ) => across( t, 2.6, x ) ) ), nets: [ { of: 'lid', net: { as: 'squares', long: 1.5, tall: 1.6 } } ], ribs: [ { of: 'strut', way: 'across', apart: 1.5, row: [ 0.01, 0.99 ], deep: [ 0.3, 0.55, 0.3 ], wide: [ 0.09 ], out: [ 0.25, 0.5, 0.25 ] } ], trails: [ { of: 'arch', line: Array.from( { length: 41 }, ( _, k ): Point => [ k / 40, 1 ] ) }, { of: 'hem', line: Array.from( { length: 41 }, ( _, k ): Point => [ k / 40, 0 ] ) } ] } ),
	];
	// ( a leg from the foot of the arches up to the edge of the shell, and glass between it and the point of the eye )
	const legs = ( side: 1 | - 1 ): Curved[] => { const top = eaves( 0.62 * L )[ 1 ], to = eaves( 0.62 * L )[ 2 ] - 0.4, path = [ [ 0, 1.7 ], [ 0.16, 1 ], [ 0.55, 0.8 ], [ 0.86, 0.95 ], [ 1, 1.7 ] ].map( ( [ t, w ] ) => [ ( 0.83 - 0.21 * t ) * L, ( top + 0.3 ) * t, 3.2 + ( to - 3.2 ) * t, w, 0.65 ] ), ring = ( [ x, y, z, w, d ]: number[] ) => cornered( [ [ 1, 1 ], [ 1, - 1 ], [ - 1, - 1 ], [ - 1, 1 ] ].map( ( [ p, q ] ): Vec => [ side * x + p * w, y, z + q * d ] ) ), ends = side > 0 ? [ 0.67, 0.81, 0.95 ] : [ - 0.95, - 0.81, - 0.67 ]; return [ { of: 'leg', round: true, thick: 0.3, lines: path.map( ring ) }, glass( 'high glass', { lines: [ ends.map( ( e ): Vec => [ e * L, foot, eaves( e * L )[ 2 ] - 0.4 ] ), ends.map( ( e ): Vec => [ e * L, eaves( e * L )[ 1 ], eaves( e * L )[ 2 ] - 0.4 ] ) ], nets: [ { of: 'high glass', net: { as: 'squares', long: 2, tall: 2 } } ] } ) ]; };
	const half = [ ...front, ...legs( 1 ), ...legs( - 1 ) ], shore = ( k: number ): Point[] => Array.from( { length: 48 }, ( _, i ): Point => { const a = i / 48 * 2 * Math.PI, c = Math.cos( a ); return [ ( L + 1 ) * k * Math.sin( a ), ( wide / 2 + 1.2 ) * k * Math.sign( c ) * Math.abs( c ) ** 1.15 ]; } );
	return bones( {
		surfaces: [
			shell, ...half, ...half.map( ( c ) => mirroredSurface( c, 'z' ) ), { of: 'ball', round: true, thick: 0.4, ends: { last: 'level' }, lines: turnedBody( [ [ 0.9, 0 ], [ 0.985, 0.24 ], [ 1, 0.42 ], [ 0.95, 0.74 ], [ 0.79, 1.03 ], [ 0.5, 1.24 ], [ 0.02, 1.34 ] ].map( ( [ r, y ] ): Point => [ r * ball / 2, y * ball / 2 + foot ] ), { n: 24 } ) },
			{ of: 'plinth', round: true, thick: 0.3, lines: cornered( [ [ 1, - 0.3 ], [ 1, foot ], [ 0.97, foot ] ] ).map( ( [ k, y ] ) => shore( k ).map( ( [ x, z ] ): Vec => [ x, y, z ] ) ) },
		],
		floors: [ slab( 'floor', shore( 0.985 ), foot - 0.02, 0.3 ), slab( 'pool', [ [ - 95, 120 ], [ 95, 120 ], [ 95, - 62 ], [ - 95, - 62 ] ], 0.05, 0.2 ) ], rails: [ { as: 'rail', of: 'shore', line: Array.from( { length: 31 }, ( _, k ): Vec => { const x = ( k / 15 - 1 ) * 0.7 * L; return [ x, foot, hem( x )[ 2 ] + 1.1 ]; } ), high: 1 } ],
	} );

}

/** Balls of six-sided cells grown into one another like bubbles against a hill: tubes round every cell, a second net under them, and in each cell a cushion of foil as clear as glass. */
export function bubbles( balls: ReadonlyArray<readonly [ x: number, y: number, z: number, radius: number, count: number ]> = [ [ - 66, 2, 6, 33, 5 ], [ - 14, 6, 0, 49, 7 ], [ 50, 4, - 4, 39, 6 ], [ 96, 2, 2, 26, 4 ] ], { deep = 1.7, back = - 26 } = {} ): Skeleton {

	const nets: Skeleton[ 'nets' ] = [];
	balls.forEach( ( [ x, y, z, r, count ], k ) => {

		// ( two balls meet in a circle, and that lies in a plane )
		const planes = balls.flatMap( ( [ a, b, c, q ], i ) => { const m = i === k ? undefined : meeting( [ x, y, z, r ], [ a, b, c, q ] ); return m ? [ beyond( m.at, [ - m.way[ 0 ], - m.way[ 1 ], - m.way[ 2 ] ] ) ] : []; } ), net = clippedNet( ballOfCells( [ x, y, z ], r, count, 0.4 * k ), [ beyond( [ 0, 0.5, 0 ], [ 0, 1, 0 ] ), beyond( [ 0, 0, back ], [ 0, 0, 1 ] ), ...planes ] ), { under, braces } = bracedNet( net, deep );
		nets.push( { of: 'cells', ...net }, { of: 'under', ...under }, { of: 'braces', ...braces } );

	} );
	// ( and over that circle goes an arch, from which both of them hang )
	const arches = balls.slice( 1 ).flatMap( ( [ a, b, c, q ], i ): Curved[] => { const [ x, y, z, r ] = balls[ i ], m = meeting( [ x, y, z, r ], [ a, b, c, q ] ); return m ? [ { of: 'arch', thick: 0.1, lines: hoop( m, [ [ - 1.1, - 0.5 ], [ - 0.95, 0.5 ], [ - 0.45, 0.95 ], [ 0.45, 0.95 ], [ 0.95, 0.5 ], [ 1.1, - 0.5 ] ], 0.2 ) } ] : []; } );
	return bones( { nets, surfaces: [ ...arches, { of: 'foot', thick: 0.3, lines: cornered( [ [ 0.4, - 0.3 ], [ 0.4, 0.55 ], [ - 0.9, 0.55 ] ] as Point[] ).map( ( [ o, y ] ) => shoreOf( balls, o, y, back ) ) } ] } );

}
/** Where balls stand in the ground, from left to right along their front, `out` metres before them. */
function shoreOf( balls: ReadonlyArray<readonly [ number, number, number, number, number ]>, out: number, y: number, back: number ): Vec[] {

	const cut = balls.map( ( [ x, h, z, r ] ) => [ x, z, Math.sqrt( r * r - ( 0.5 - h ) ** 2 ) ] as const ), line: Vec[] = [];
	// ( where one ball gives way to the next the line has a corner )
	cut.forEach( ( [ x, z, r ], i ) => { const from = line.length, left = i ? - 1.4 : - 2.36, right = i < cut.length - 1 ? 1.4 : 2.36; for ( let k = 0; k <= 60; k ++ ) { const a = left + ( right - left ) * k / 60, px = x + r * Math.sin( a ), pz = z + r * Math.cos( a ); if ( pz < back || cut.some( ( [ u, w, q ] ) => Math.hypot( px - u, pz - w ) < q - 0.01 ) ) continue; line.push( [ x + ( r + out ) * Math.sin( a ), y, z + ( r + out ) * Math.cos( a ) ] ); } if ( line.length > from ) { line.splice( from, 0, line[ from ] ); line.push( line[ line.length - 1 ] ); } } );
	return line;

}
