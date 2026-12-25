// The shapes of parts without a grain that were moulded, dressed or broken: a brick, a tile, a dressed
// block, a slab, a stone as it came from the rock, a lump of dried earth.
//
// All of them are flat faces that meet in worn edges, short of what they have lost since. The faces are
// planes, a little out of square, or as many as the breaking left; between two of them the edge is
// rounded, here more and there less, and ragged at the size of its grains. The whole is bowed and
// twisted a little, as clay warps in the kiln, and a hollow tile is a flat one bent over a former that is
// thinner at one end, so that the next one fits into it. Chips are shallow scoops along an edge or off a
// corner; some parts have lost a whole end.
//
// It lies along x, its top toward y, its middle at 0; a bent one has its back toward y.
import { mulberry32, noise3, smax, smoothstep, type Rng } from '../util/noise.ts';
import { type Vec, cross, gauss, mix, unit, vary } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { type Body, trusted } from './Net.ts';
import { type Face, growSolid } from './Solid.ts';

export interface Block extends Face {
	/** along x, up and across, metres, and how much one of them differs from the next, a share */
	size: Vec;
	differ: number;
	/** how far its faces lean out of square, radians; how far it is bowed over its length, metres; how far it is twisted from end to end, radians */
	askew: number;
	bowed: number;
	twisted: number;
	/** how far an edge is rounded where it is freshest and where it is most worn, metres, and the length over which that changes */
	edge: Span;
	wears: number;
	/** how ragged the edges are: the size of it and how far it goes in and out, metres */
	ragged?: { size: number; high: number };
	/** how many sides it has seen from above, where these are not the four of a block: a slab as it was broken, and how uneven they are, 0 to 1 */
	sides?: { count: number; uneven: number };
	/** broken from all round: how many faces, and how unevenly far out they lie, 0 to 1 */
	faces?: { count: number; uneven: number };
	/** bent over a former along its length: the radius of its middle, metres, and how much thinner the former is at the far end, a share */
	bent?: { radius: number; narrows: number };
	/** its far end cut round: the radius, metres */
	round?: number;
	/** holes for pegs and nails: where each is, along and across from the middle, and their radius, metres */
	holes?: { at: readonly ( readonly [ number, number ] )[]; radius: number };
	/** what its edges have lost: chips on a metre of edge, how deep one goes, metres, the small ones being the many, and how many times as long as deep; the share of its corners that are gone, and how deep; the share of the parts that have lost an end */
	chips: { per: number; deep: Span; long: Span; corners: number; corner: Span; broken?: number };
}

interface Plane { x: number; y: number; z: number; far: number }
/** a ball that takes a scoop out of the edge, ragged by `rag` in waves of `wave` metres */
interface Chip { x: number; y: number; z: number; r: number; rag: number; wave: number; own: number }

/** the chips are looked up by cells of this size, metres */
const CELL = 0.012;

/** The box that what lies inside all the planes fills: from corner to corner, each where three of them meet. */
function boxOf( planes: readonly Plane[] ): [ Vec, Vec ] {

	const low: Vec = [ Infinity, Infinity, Infinity ], high: Vec = [ - Infinity, - Infinity, - Infinity ], n = planes.length;
	for ( let i = 0; i < n; i ++ ) for ( let j = i + 1; j < n; j ++ ) for ( let k = j + 1; k < n; k ++ ) {

		const [ a, b, c ] = [ planes[ i ], planes[ j ], planes[ k ] ], bc = cross( [ b.x, b.y, b.z ], [ c.x, c.y, c.z ] ), ca = cross( [ c.x, c.y, c.z ], [ a.x, a.y, a.z ] ), ab = cross( [ a.x, a.y, a.z ], [ b.x, b.y, b.z ] ), d = a.x * bc[ 0 ] + a.y * bc[ 1 ] + a.z * bc[ 2 ];
		if ( Math.abs( d ) < 1e-3 ) continue;
		const at = bc.map( ( v, q ) => ( a.far * v + b.far * ca[ q ] + c.far * ab[ q ] ) / d );
		if ( planes.some( ( p ) => p.x * at[ 0 ] + p.y * at[ 1 ] + p.z * at[ 2 ] > p.far + 1e-6 ) ) continue;
		for ( let q = 0; q < 3; q ++ ) {

			low[ q ] = Math.min( low[ q ], at[ q ] );
			high[ q ] = Math.max( high[ q ], at[ q ] );

		}

	}
	return [ low, high ];

}

/** The planes of a stone broken from all round, or of a slab broken round its rim, brought to the size it was to have: as they were set they meet in corners far beyond it. */
function drawnIn( planes: Plane[], half: Readonly<Vec> ): Plane[] {

	const [ low, high ] = boxOf( planes ), by = half.map( ( h, q ) => 2 * h / ( high[ q ] - low[ q ] ) ), mid = low.map( ( v, q ) => ( v + high[ q ] ) / 2 );
	return planes.map( ( p ) => {

		const x = p.x / by[ 0 ], y = p.y / by[ 1 ], z = p.z / by[ 2 ], l = Math.hypot( x, y, z );
		return { x: x / l, y: y / l, z: z / l, far: ( p.far - p.x * mid[ 0 ] - p.y * mid[ 1 ] - p.z * mid[ 2 ] ) / l };

	} );

}

function planesOf( n: Block, half: Vec, rng: Rng ): Plane[] {

	const out: Plane[] = [], add = ( x: number, y: number, z: number, far: number ) => { const [ a, b, c ] = unit( [ x, y, z ] ); out.push( { x: a, y: b, z: c, far } ); }, lean = () => n.askew * gauss( rng );
	if ( n.faces ) {

		// (even over the round, each then turned a little by chance)
		const start = rng() * 6.283, { count, uneven } = n.faces;
		for ( let i = 0; i < count; i ++ ) {

			const h = 1 - 2 * ( i + 0.5 ) / count, a = start + i * 2.39996 + 1.1 * rng(), r = Math.sqrt( 1 - h * h ), [ x, y, z ] = unit( [ r * Math.cos( a ), h + 0.3 * ( rng() - 0.5 ), r * Math.sin( a ) ] );
			add( x, y, z, Math.hypot( x * half[ 0 ], y * half[ 1 ], z * half[ 2 ] ) * ( 1 - uneven * rng() ) );

		}
		for ( const s of [ 1, - 1 ] ) add( lean(), s, lean(), half[ 1 ] );
		return drawnIn( out, half );

	}
	for ( const s of [ 1, - 1 ] ) add( lean(), s, lean(), half[ 1 ] );
	if ( n.sides ) {

		const { count, uneven } = n.sides, start = rng() * 6.283;
		for ( let i = 0; i < count; i ++ ) {

			const a = start + ( i + uneven * ( rng() - 0.5 ) ) / count * 6.283, x = Math.cos( a ), z = Math.sin( a );
			// (as far out as the block it fills has its side there, or nearer)
			add( x, 2 * lean(), z, Math.min( half[ 0 ] / Math.max( 0.2, Math.abs( x ) ), half[ 2 ] / Math.max( 0.2, Math.abs( z ) ), Math.hypot( x * half[ 0 ], z * half[ 2 ] ) ) * ( 1 - 0.3 * uneven * rng() ) );

		}
		return drawnIn( out, half );

	}
	for ( const s of [ 1, - 1 ] ) {

		if ( s < 0 || ! n.round ) add( s, lean(), lean(), half[ 0 ] );
		add( lean(), lean(), s, half[ 2 ] );

	}
	return out;

}

/** The scoops out of its edges and corners. */
function chipsOf( n: Block, half: Vec, rng: Rng ): Chip[] {

	const out: Chip[] = [], { per, deep, long, corners, corner } = n.chips, scoop = ( at: Vec, way: Vec, d: number, wide: number ) => {

		// (a ball that takes `d` off the edge and is `wide` across there)
		const r = Math.max( d, ( wide * wide / 4 + d * d ) / ( 2 * d ) ), k = r - d;
		out.push( { x: at[ 0 ] + way[ 0 ] * k, y: at[ 1 ] + way[ 1 ] * k, z: at[ 2 ] + way[ 2 ] * k, r, rag: 0.34 * d, wave: Math.max( 0.004, 0.3 * wide ), own: rng() * 100 } );

	};
	for ( let axis = 0; axis < 3; axis ++ ) for ( const s of [ 1, - 1 ] ) for ( const t of [ 1, - 1 ] ) {

		const a = ( axis + 1 ) % 3, b = ( axis + 2 ) % 3;
		for ( let left = 2 * half[ axis ] * per * vary( rng, 0.4 ); left > rng(); left -- ) {

			// (most of it comes off one of the two faces, the other keeps its line)
			const d = mix( deep[ 0 ], deep[ 1 ], rng() ** 4 ), at: Vec = [ 0, 0, 0 ], way: Vec = [ 0, 0, 0 ], tilt = rng() < 0.5 ? 0.2 + 0.25 * rng() : 0.55 + 0.25 * rng();
			at[ axis ] = ( 2 * rng() - 1 ) * half[ axis ];
			at[ a ] = s * half[ a ];
			at[ b ] = t * half[ b ];
			way[ a ] = s * tilt;
			way[ b ] = t * ( 1 - tilt );
			way[ axis ] = 0.25 * gauss( rng );
			scoop( at, unit( way ), d, d * mix( long[ 0 ], long[ 1 ], rng() ) );

		}

	}
	for ( const x of [ 1, - 1 ] ) for ( const y of [ 1, - 1 ] ) for ( const z of [ 1, - 1 ] ) if ( rng() < corners ) {

		const d = mix( corner[ 0 ], corner[ 1 ], rng() ** 2 );
		scoop( [ x * half[ 0 ], y * half[ 1 ], z * half[ 2 ] ], unit( [ x * ( 0.3 + rng() ), y * ( 0.3 + rng() ), z * ( 0.3 + rng() ) ] ), d, d * mix( 3, 6, rng() ) );

	}
	return out;

}

/** The plane it broke off at, if it did. */
function breakOf( n: Block, half: Vec, rng: Rng ): ( ( x: number, y: number, z: number ) => number ) | null {

	if ( rng() >= ( n.chips.broken ?? 0 ) ) return null;
	// (across the length for a long part, off one corner for a thin one)
	const s = rng() < 0.5 ? 1 : - 1, [ x, y, z ] = unit( [ s, 0.25 * gauss( rng ), 0.55 * gauss( rng ) ] ), far = half[ 0 ] * mix( 0.05, 0.85, Math.sqrt( rng() ) ), own = rng() * 100, wave = Math.min( 0.05, half[ 2 ] ), high = 0.09 * wave;
	return ( a, b, c ) => x * a + y * b + z * c - far + high * ( noise3( a / wave + own, b / wave, c / wave ) + 0.45 * noise3( a / wave * 3.1, b / wave * 3.1 + own, c / wave * 3.1 ) );

}

export function growBlock( mesh: GrownMesh, n: Block, seed: number ): void {

	const rng = mulberry32( seed ), own = rng() * 200, half = n.size.map( ( s ) => s / 2 * ( 1 + n.differ * Math.max( - 2, Math.min( 2, gauss( rng ) ) ) ) ) as Vec, planes = planesOf( n, half, rng ), chips = chipsOf( n, half, rng ), broken = breakOf( n, half, rng );
	const bow = n.bowed * gauss( rng ), bowed = 0.5 * n.bowed * gauss( rng ), twist = n.twisted * gauss( rng ) / 2, { bent, round, ragged, holes } = n, cells = new Map<number, Chip[]>();
	const cellOf = ( x: number, y: number, z: number ) => ( Math.floor( x / CELL ) + 512 ) * 1048576 + ( Math.floor( y / CELL ) + 512 ) * 1024 + Math.floor( z / CELL ) + 512;
	for ( const c of chips ) {

		// (in every cell from which the net might miss it, and only where it can reach into the block)
		const reach = c.r + c.rag + trusted( n.fine ), low = [ c.x, c.y, c.z ].map( ( v, a ) => Math.max( v - reach, - half[ a ] - CELL ) ), high = [ c.x, c.y, c.z ].map( ( v, a ) => Math.min( v + reach, half[ a ] + CELL ) );
		for ( let x = Math.floor( low[ 0 ] / CELL ); x <= Math.floor( high[ 0 ] / CELL ); x ++ ) for ( let y = Math.floor( low[ 1 ] / CELL ); y <= Math.floor( high[ 1 ] / CELL ); y ++ ) for ( let z = Math.floor( low[ 2 ] / CELL ); z <= Math.floor( high[ 2 ] / CELL ); z ++ ) {

			// (a cell all of which lies outside the ball has none of it)
			if ( Math.hypot( ( x + 0.5 ) * CELL - c.x, ( y + 0.5 ) * CELL - c.y, ( z + 0.5 ) * CELL - c.z ) > reach + 0.87 * CELL ) continue;
			const k = ( x + 512 ) * 1048576 + ( y + 512 ) * 1024 + z + 512, list = cells.get( k );
			if ( list ) list.push( c );
			else cells.set( k, [ c ] );

		}

	}

	/** The place a point had before the part was bent, bowed and twisted, and how far round the former it lay. */
	const q = [ 0, 0, 0, 0 ], flat = ( x: number, y: number, z: number ) => {

		const t = x / half[ 0 ];
		let turned = 0;
		if ( bent ) {

			const R = bent.radius * ( 1 - bent.narrows * t / 2 ), Y = y + R;
			turned = Math.atan2( z, Y );
			y = Math.hypot( Y, z ) - R;
			z = turned * bent.radius;

		}
		const c = Math.cos( twist * t ), s = Math.sin( twist * t );
		q[ 0 ] = x;
		q[ 1 ] = y * c - z * s - bow * ( t * t - 0.4 );
		q[ 2 ] = y * s + z * c - bowed * ( t * t - 0.4 );
		q[ 3 ] = turned;

	};
	const wornAt = ( x: number, y: number, z: number ) => smoothstep( - 0.35, 0.5, noise3( x / n.wears + own, y / n.wears, z / n.wears - own ) );
	const rounded = ( x: number, y: number, z: number ) => {

		const k = 1.7 * mix( n.edge[ 0 ], n.edge[ 1 ], wornAt( x, y, z ) );
		let d = - Infinity, next = - Infinity;
		const meet = ( far: number ) => {

			if ( d === - Infinity ) {

				d = far;
				return;

			}
			next = Math.max( next, Math.min( d, far ) );
			d = smax( d, far, k );

		};
		for ( const p of planes ) meet( p.x * x + p.y * y + p.z * z - p.far );
		if ( round ) meet( Math.hypot( Math.max( 0, x - half[ 0 ] + round ), z ) - round );
		// (where two faces meet, the edge is ragged)
		if ( ragged && d - next < 3 * ragged.size && d > - 0.01 ) d -= ragged.high * smoothstep( 3 * ragged.size, 0, d - next ) * ( noise3( x / ragged.size + own, y / ragged.size, z / ragged.size ) + 0.6 * noise3( x / ragged.size * 2.3, y / ragged.size * 2.3 + own, z / ragged.size * 2.3 ) );
		if ( holes ) for ( const [ a, c ] of holes.at ) d = smax( d, holes.radius - Math.hypot( x - a, z - c ), 0.001 );
		return d;

	};
	const lost = ( x: number, y: number, z: number ) => {

		let d = broken ? broken( x, y, z ) : - Infinity;
		for ( const c of cells.get( cellOf( x, y, z ) ) ?? [] ) {

			const { wave: w, own: o } = c;
			d = Math.max( d, c.r - Math.hypot( x - c.x, y - c.y, z - c.z ) + c.rag * ( noise3( x / w + o, y / w, z / w ) + 0.45 * noise3( x / w * 2.7, y / w * 2.7 + o, z / w * 2.7 ) ) );

		}
		return d;

	};
	const body: Body = ( x, y, z ) => {

		flat( x, y, z );
		const [ a, b, c ] = q;
		return Math.max( rounded( a, b, c ), lost( a, b, c ) );

	};
	const room = 0.004 + 2 * ( Math.abs( bow ) + Math.abs( bowed ) ) + Math.abs( twist ) * Math.max( half[ 1 ], half[ 2 ] ), far = bent ? bent.radius * ( 1 + bent.narrows / 2 ) : 0, wide = bent ? ( far + half[ 1 ] ) * Math.sin( Math.min( Math.PI / 2, half[ 2 ] / bent.radius ) ) : half[ 2 ], down = bent ? Math.min( - half[ 1 ], ( far - half[ 1 ] ) * Math.cos( Math.min( Math.PI, half[ 2 ] / bent.radius ) ) - far ) : - half[ 1 ];
	growSolid( mesh, n, {
		body, half, low: [ - half[ 0 ] - room, down - room, - wide - room ], high: [ half[ 0 ] + room, half[ 1 ] + room, wide + room ],
		at: ( x, y, z, look, to ) => {

			flat( x, y, z );
			const [ a, b, c, turned ] = q, C = Math.cos( turned ), S = Math.sin( turned );
			to[ 0 ] = a;
			to[ 1 ] = b;
			to[ 2 ] = c;
			to[ 3 ] = look[ 0 ];
			to[ 4 ] = look[ 1 ] * C + look[ 2 ] * S;
			to[ 5 ] = look[ 2 ] * C - look[ 1 ] * S;
			to[ 6 ] = smoothstep( - 0.0002, 0.0006, lost( a, b, c ) - rounded( a, b, c ) );
			to[ 7 ] = wornAt( a, b, c );

		},
	}, seed );

}
