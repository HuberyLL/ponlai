// The face of a part that has no grain: brick, tile, stone, dried earth, lime, iron.
//
// A shape says how far outside it a point lies, where a point of its face lay before the part was bent,
// and how much of that place is a break. The mesh is a net drawn over it (Net.ts), and all that a face
// has is worked out once a point: on what the maker finished lie the marks of the tool, the mould or
// the hand (Marks.ts), on a break the roughness of what broke; over both the cracks, the sand it was
// dusted with, the straw in it. How a face is worn and what colour it takes from that are the ground's
// own rules for a stone (ground/Relief.ts, ground/Skin.ts), so a wall and the rock it was broken from
// are of one kind.
//
// The colours are in the mesh: a vertex's `tone` is what the dry part reflects, linear, and how rough
// it is; its `uv` how low it lies against the face round it (0.5 even, 1 deep in a hollow, 0 on an edge)
// and how much of a break it is.
import { mulberry32, noise3, smoothstep } from '../util/noise.ts';
import { chance } from '../ground/Mass.ts';
import { type ReliefNumbers, relief } from '../ground/Relief.ts';
import type { Spot } from '../ground/Rock.ts';
import { type Rgb, type SkinNumbers, skinOf } from '../ground/Skin.ts';
import { type Vec, cross, gauss, mix, squareTo, unit } from '../vegetation/grown/Axis.ts';
import type { GrownMesh, SurfaceMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { type Mark, type Side, markAt } from './Marks.ts';
import { type Body, lookOf, netOf, sunkIn } from './Net.ts';

/** What a solid part is made of and how it was finished. */
export interface Face {
	/** the name of its surface */
	surface: string;
	/** what its faces look like apart from the marks, and what a break looks like */
	face: ReliefNumbers;
	torn: ReliefNumbers;
	marks: readonly Mark[];
	/** the cracks of drying, of the fire or of a blow: the size of the pieces between them, how wide and how deep the widest are, metres, and how much of the part has any, 0 to 1 */
	cracks?: { size: number; wide: number; deep: number; share: number };
	/** coarse sand the clay was dusted with: how far apart its grains are, how large one is, metres, their colour, and how much of the part has any */
	grit?: { every: number; size: number; colour: Rgb; share: number };
	/** chopped straw in the earth: stalks on a square metre of its face, how long and how wide one is, metres, and their colours */
	straw?: { per: number; long: Span; wide: Span; colours: readonly Rgb[] };
	skin: SkinNumbers;
	/** what the fire did: the colour it burnt to where it was hottest, how much of the parts is that dark, and how often its neighbours in the kiln have kept a piece of a side from it, both 0 to 1 */
	burnt?: { colour: Rgb; share: number; shaded: number };
	/** the colour of a fresh break, and how much of it is left, 0 to 1 */
	fresh: { colour: Rgb; share: number };
	/** metres between two points of its mesh */
	fine: number;
}

export interface Shape {
	body: Body;
	/** the box it lies in */
	low: Vec;
	high: Vec;
	/** half its size as it lay before it was bent: its marks lie on the six sides of that */
	half: Vec;
	/** Fills `to` with where a point of its face lay then ( 0 to 2 ), the way the face looked there ( 3 to 5 ), and how much of a break ( 6 ) and how worn ( 7 ) it is, both 0 to 1. */
	at: ( x: number, y: number, z: number, look: Readonly<Vec>, to: Float64Array ) => void;
}

/** the faces, by the axis they look along: which marks each bears, and which way its `u` and `v` run */
const LOOKS: ReadonlyArray<{ axis: 0 | 1 | 2; side: ( up: number ) => Side; u: 0 | 1 | 2; v: 0 | 1 | 2 }> = [
	{ axis: 0, side: () => 'ends', u: 2, v: 1 }, { axis: 1, side: ( up ) => up > 0 ? 'top' : 'under', u: 0, v: 2 }, { axis: 2, side: () => 'sides', u: 0, v: 1 },
];

const key = ( i: number, j: number, k: number, seed: number ): number => Math.imul( i, 73856093 ) ^ Math.imul( j, 19349663 ) ^ Math.imul( k, 83492791 ) ^ seed;

/** How much of a crack a place lies in, 0 to 1: they run between scattered points, along the borders of what is nearest to each, and stand open only here and there. */
function cracked( n: NonNullable<Face[ 'cracks' ]>, x: number, y: number, z: number, own: number, seed: number, fine: number ): number {

	const here = smoothstep( - 0.05, 0.3, noise3( x / n.size / 1.7 + own, y / n.size / 1.7, z / n.size / 1.7 ) + 1.2 * n.share - 0.6 );
	if ( here <= 0 ) return 0;
	// (bent at every size, or it would be drawn with a ruler)
	const w = 0.2 * n.size, bend = ( o: number ) => w * ( noise3( x / w / 1.7 + o, y / w / 1.7, z / w / 1.7 + own ) + 0.42 * noise3( x / w * 1.7, y / w * 1.7 + o, z / w * 1.7 + own ) + 0.2 * noise3( x / w * 4.6 + own, y / w * 4.6, z / w * 4.6 + o ) );
	const X = ( x + bend( 0 ) ) / n.size + own, Y = ( y + bend( 7.3 ) ) / n.size, Z = ( z + bend( 13.9 ) ) / n.size, I = Math.floor( X ), J = Math.floor( Y ), K = Math.floor( Z );
	let a = Infinity, b = Infinity, mine = 0, other = 0;
	for ( let k = K - 1; k <= K + 1; k ++ ) for ( let j = J - 1; j <= J + 1; j ++ ) for ( let i = I - 1; i <= I + 1; i ++ ) {

		const h = key( i, j, k, seed ), d = Math.hypot( i + chance( h, 1 ) - X, j + chance( h, 2 ) - Y, k + chance( h, 3 ) - Z );
		if ( d < a ) {

			b = a;
			other = mine;
			a = d;
			mine = h;

		} else if ( d < b ) {

			b = d;
			other = h;

		}

	}
	// (not every border has parted, and one that has is wide in one place and shut in the next)
	const pair = chance( mine ^ other, 4 );
	if ( pair > 0.62 ) return 0;
	const wide = here * n.wide * ( 0.15 + 0.95 * ( pair / 0.62 ) ** 3 ) * Math.max( 0, 0.75 + 1.1 * noise3( x / 0.011, y / 0.011, z / 0.011 + own ) ), off = 0.5 * ( b - a ) * n.size;
	return Math.max( 0, 1 - off / ( 0.5 * wide + 0.6 * fine ) ) * Math.min( 1, wide / ( 0.8 * fine ) );

}

/** A grain of sand stuck to the face at a place: how high it stands, 0 to 1. */
function sanded( n: NonNullable<Face[ 'grit' ]>, x: number, y: number, z: number, own: number, seed: number ): number {

	const here = noise3( x / 0.035 + own, y / 0.035 + 3, z / 0.035 ) + 0.5 * noise3( x / 0.011, y / 0.011 + own, z / 0.011 ) + 1.3 * n.share - 0.75;
	if ( here <= 0 ) return 0;
	const X = x / n.every, Y = y / n.every, Z = z / n.every, I = Math.floor( X ), J = Math.floor( Y ), K = Math.floor( Z ), thick = Math.min( 0.95, 3 * here );
	let up = 0;
	for ( let k = K - 1; k <= K + 1; k ++ ) for ( let j = J - 1; j <= J + 1; j ++ ) for ( let i = I - 1; i <= I + 1; i ++ ) {

		const h = key( i, j, k, seed );
		if ( chance( h, 4 ) > thick ) continue;
		const r = n.size / 2 / n.every * ( 0.55 + 0.9 * chance( h, 5 ) ** 2 ), d = Math.hypot( i + chance( h, 1 ) - X, j + chance( h, 2 ) - Y, k + chance( h, 3 ) - Z ) / r;
		if ( d < 1 ) up = Math.max( up, Math.sqrt( 1 - d * d ) );

	}
	return up;

}

/** How far the fire has burnt a place: more at one end than at the other, and less where another part leant against it, with the straight edges of that one. */
function kilned( n: Face, half: Vec, seed: number ): ( at: Float64Array ) => number {

	const { burnt } = n;
	if ( ! burnt ) return () => 0;
	const rng = mulberry32( seed + 4001 ), way = unit( [ gauss( rng ), gauss( rng ), gauss( rng ) ] ), all = 1.5 * ( burnt.share - 0.5 ) + 0.5 * gauss( rng ), own = rng() * 100, reach = Math.hypot( ...half );
	const kept = LOOKS.flatMap( ( look ) => [ 1, - 1 ].flatMap( ( up ) => Array.from( { length: rng() < burnt.shaded ? 1 + Math.floor( rng() * 2 ) : 0 }, () => ( { axis: look.axis, up, u: look.u, v: look.v, at: ( 2 * rng() - 1 ) * half[ look.u ], wide: ( 0.25 + 0.5 * rng() ) * half[ look.u ], lean: 0.6 * gauss( rng ), by: rng() < 0.5 ? - 0.75 : 0.6 } ) ) ) );
	return ( at ) => {

		const [ x, y, z ] = at;
		let h = all + 0.45 * ( way[ 0 ] * x + way[ 1 ] * y + way[ 2 ] * z ) / reach + 0.5 * noise3( x / 0.07 + own, y / 0.07, z / 0.07 ) + 0.2 * noise3( x / 0.018, y / 0.018 + own, z / 0.018 );
		for ( const k of kept ) if ( at[ 3 + k.axis ] * k.up > 0.6 ) h += k.by * smoothstep( 0.0025, - 0.0025, Math.abs( at[ k.u ] - k.at - k.lean * at[ k.v ] ) - k.wide + 0.002 * noise3( x / 0.012, y / 0.012 + own, z / 0.012 ) );
		return smoothstep( - 0.25, 0.85, h );

	};

}

/** Round a stalk of straw that was trodden flat, across and up, as shares of its half width. */
const STALK = [ [ - 1, 0 ], [ 0, 0.4 ], [ 1, 0 ], [ 0, - 0.4 ] ] as const;

/** Stalks of straw in the face. A stalk is stiff and straight: where the face is uneven it goes under and comes out again, and here and there an end stands off. The hand that smoothed the top pressed them in there; on the sides they lie bare, in tufts. */
function strawed( out: SurfaceMesh, n: NonNullable<Face[ 'straw' ]>, points: Float64Array, looks: Float64Array, half: Vec, area: number, own: number, seed: number ): void {

	const rng = mulberry32( seed + 91 ), count = points.length / 3;
	for ( let s = Math.round( n.per * area ); s > 0; s -- ) {

		const c = 3 * Math.floor( rng() * count ), at: Vec = [ points[ c ], points[ c + 1 ], points[ c + 2 ] ], up: Vec = [ looks[ c ], looks[ c + 1 ], looks[ c + 2 ] ], here = noise3( at[ 0 ] / 0.05 + own, at[ 1 ] / 0.05, at[ 2 ] / 0.05 ) + 0.5 * noise3( at[ 0 ] / 0.02, at[ 1 ] / 0.02 + own, at[ 2 ] / 0.02 );
		if ( here < 0.55 * rng() - 0.3 + 0.55 * smoothstep( 0.4, 0.9, Math.abs( up[ 1 ] ) ) ) continue;
		// (trodden and pressed flat: more of them lie level than stand)
		const way = unit( squareTo( [ gauss( rng ), 0.45 * gauss( rng ), gauss( rng ) ], up ) ), side = unit( cross( way, up ) ), grown = mix( n.long[ 0 ], n.long[ 1 ], rng() ** 1.7 );
		// (the mould or the spade cut it off at the brick's edge, or a little beyond: so far it goes either way)
		const beyond = 0.002 + 0.016 * rng() ** 4, reach = ( e: number ) => Math.min( grown / 2, ...way.map( ( w, c ) => w === 0 ? 1 : ( half[ c ] + beyond - Math.sign( w ) * e * at[ c ] ) / Math.abs( w ) ) ), after = reach( 1 ), before = reach( - 1 ), long = before + after, mid = ( after - before ) / 2;
		if ( long < n.long[ 0 ] / 2 ) continue;
		const wide = mix( n.wide[ 0 ], n.wide[ 1 ], rng() ** 1.4 ) / 2, colour = n.colours[ Math.floor( rng() * n.colours.length ) ], light = 0.65 + 0.6 * rng(), steps = Math.max( 3, Math.round( long / 0.006 ) );
		const deep = 0.0022 * ( rng() - 0.62 ), lean = rng() < 0.045 ? 0.06 + 0.26 * rng() : 0.03 * gauss( rng ), bow = 0.03 * long * gauss( rng ), roll = 0.5 * gauss( rng ), first = out.count, m = STALK.length;
		for ( let i = 0; i <= steps; i ++ ) {

			const t = i / steps - 0.5, w = wide * ( 0.75 + 0.25 * Math.min( 1, 8 * ( 0.5 - Math.abs( t ) ) ) ), h = deep + lean * t * long, a = bow * ( 4 * t * t - 0.33 );
			for ( const [ x, y ] of STALK ) {

				const across = a + x * w * Math.cos( roll ), high = h + x * w * Math.sin( roll ) + y * w, k = light * ( x === 0 ? 1.08 : 0.85 ) * ( 0.92 + 0.16 * rng() );
				out.vertex( at.map( ( v, e ) => v + way[ e ] * ( mid + t * long ) + side[ e ] * across + up[ e ] * high ) as Vec, unit( up.map( ( v, e ) => 2 * y * v + 0.6 * x * side[ e ] ) as Vec ), 0.45, 0, [ colour[ 0 ] * k, colour[ 1 ] * k, colour[ 2 ] * k, 0.55 ], 0, 0, 0 );

			}

		}
		for ( let i = 0; i < steps; i ++ ) for ( let j = 0; j < m; j ++ ) {

			const a = first + i * m + j, b = first + i * m + ( j + 1 ) % m;
			out.index.push( a, b, b + m, a, b + m, a + m );

		}
		const last = first + steps * m;
		out.index.push( first, first + 2, first + 1, first, first + 3, first + 2, last, last + 1, last + 2, last, last + 2, last + 3 );

	}

}

export function growSolid( mesh: GrownMesh, n: Face, shape: Shape, seed: number ): void {

	const { half } = shape, own = chance( seed, 77 ) * 200, { points, normals, faces } = netOf( shape.body, shape.low, shape.high, n.fine ), count = points.length / 3, at = new Float64Array( 8 ), hot = kilned( n, half, seed );
	const torn = new Float32Array( count ), split = new Float32Array( count ), sand = new Float32Array( count ), heat = new Float32Array( count ), moved = new Float64Array( points.length );
	for ( let p = 0; p < count; p ++ ) {

		shape.at( points[ p * 3 ], points[ p * 3 + 1 ], points[ p * 3 + 2 ], [ normals[ p * 3 ], normals[ p * 3 + 1 ], normals[ p * 3 + 2 ] ], at );
		const [ a, b, c, nx, ny, nz, cut, worn ] = at;
		let d = 0;
		if ( cut < 1 ) {

			d += ( 1 - cut ) * relief( n.face, seed, a, b, c, b, n.fine, 0.5 * worn );
			const w = [ nx ** 6, ny ** 6, nz ** 6 ], sum = w[ 0 ] + w[ 1 ] + w[ 2 ];
			for ( const look of LOOKS ) {

				const share = w[ look.axis ] / sum;
				if ( share < 0.02 ) continue;
				const up = at[ 3 + look.axis ], side = look.side( up ), which = look.axis * 2 + ( up > 0 ? 1 : 0 );
				n.marks.forEach( ( m, k ) => { if ( m.on.includes( side ) ) d += ( 1 - cut ) * share * markAt( m, at[ look.u ], at[ look.v ], half[ look.u ], half[ look.v ], seed + 101 * which + 1009 * k ); } );

			}

		}
		if ( cut > 0 ) d += cut * relief( n.torn, seed + 17, a, b, c, b, n.fine, 0 );
		if ( n.cracks ) d -= n.cracks.deep * ( split[ p ] = cracked( n.cracks, a, b, c, own, seed + 31, n.fine ) );
		if ( n.grit && cut < 0.5 ) d += 0.55 * n.grit.size * ( sand[ p ] = sanded( n.grit, a, b, c, own, seed + 57 ) );
		heat[ p ] = hot( at ) * ( 1 - 0.8 * cut );
		torn[ p ] = cut;
		for ( let k = 0; k < 3; k ++ ) moved[ p * 3 + k ] = points[ p * 3 + k ] + d * normals[ p * 3 + k ];

	}
	const look = lookOf( moved, faces ), near = sunkIn( moved, look, Math.max( 0.004, 3.5 * n.fine ) ), wide = sunkIn( moved, look, Math.max( 0.016, 10 * n.fine ) ), skin = skinOf( n.skin, seed ), it = new Float64Array( 6 ), { fresh } = n, plain = n.skin.beds.reduce( ( t, c ) => t + ( c[ 0 ] + c[ 1 ] + c[ 2 ] ) / 3, 0 ) / n.skin.beds.length;
	const spot: Spot = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, hollow: [ 0, 0, 0 ], across: 0, block: Math.floor( chance( seed, 5 ) * 1e9 ), piece: Math.floor( chance( seed, 6 ) * 1e9 ), worn: 0, crack: 0, wet: 0, cell: n.fine }, out = mesh.surface( n.surface ), first = out.count;
	for ( let p = 0; p < count; p ++ ) {

		const P: Vec = [ moved[ p * 3 ], moved[ p * 3 + 1 ], moved[ p * 3 + 2 ] ], N: Vec = [ look[ p * 3 ], look[ p * 3 + 1 ], look[ p * 3 + 2 ] ];
		[ spot.x, spot.y, spot.z ] = P;
		[ spot.nx, spot.ny, spot.nz ] = [ normals[ p * 3 ], normals[ p * 3 + 1 ], normals[ p * 3 + 2 ] ];
		spot.hollow[ 0 ] = 1.6 * near[ p ];
		spot.hollow[ 1 ] = 1.4 * wide[ p ];
		spot.worn = smoothstep( 0.05, 0.4, - spot.hollow[ 1 ] );
		spot.crack = Math.min( 1, 1.3 * split[ p ] );
		skin( spot, it );
		const shade = 0.75 + 0.5 * ( it[ 0 ] + it[ 1 ] + it[ 2 ] ) / ( 3 * plain );
		if ( n.burnt ) for ( let k = 0; k < 3; k ++ ) it[ k ] = mix( it[ k ], n.burnt.colour[ k ] * shade, heat[ p ] );
		if ( n.grit ) for ( let k = 0; k < 3; k ++ ) it[ k ] = mix( it[ k ], n.grit.colour[ k ], smoothstep( 0.1, 0.5, sand[ p ] ) );
		const f = fresh.share * torn[ p ] * ( 1 - 0.8 * Math.max( 0, spot.hollow[ 0 ] ) ) * ( 0.75 + 0.5 * noise3( P[ 0 ] / 0.012, P[ 1 ] / 0.012, P[ 2 ] / 0.012 + own ) );
		out.vertex( P, N, Math.max( 0, Math.min( 1, 0.5 + 0.5 * ( 0.7 * spot.hollow[ 0 ] + 0.6 * spot.hollow[ 1 ] ) ) ), torn[ p ], [ mix( it[ 0 ], fresh.colour[ 0 ], f ), mix( it[ 1 ], fresh.colour[ 1 ], f ), mix( it[ 2 ], fresh.colour[ 2 ], f ), it[ 3 ] ], 0, 0, 0 );

	}
	// (each piece is parted along the shorter of its two ways across, so that an edge runs along the triangles)
	let area = 0;
	for ( let f = 0; f < faces.length; f += 4 ) {

		const [ a, b, c, d ] = faces.subarray( f, f + 4 ), long = ( i: number, j: number ) => ( moved[ i * 3 ] - moved[ j * 3 ] ) ** 2 + ( moved[ i * 3 + 1 ] - moved[ j * 3 + 1 ] ) ** 2 + ( moved[ i * 3 + 2 ] - moved[ j * 3 + 2 ] ) ** 2, o = first, u = long( a, c ), v = long( b, d );
		if ( u <= v ) out.index.push( o + a, o + b, o + c, o + a, o + c, o + d );
		else out.index.push( o + a, o + b, o + d, o + b, o + c, o + d );
		area += 0.5 * Math.sqrt( u * v );

	}
	if ( n.straw ) strawed( out, n.straw, moved, look, half, area, own, seed );

}
