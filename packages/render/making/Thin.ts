// Fewer triangles for a grown piece, the surface where it was.
//
// A piece is grown on an even net, as close as its finest grain asks, and most of it is flatter than
// that: a planed board needs one corner where the net has thirty. Here corners go as long as the surface
// moves by no more than a share of the net's own cell, and what the corners carry ( the way they face, the
// colour, how worn ) counts as well as their place: a stain on a flat wall stays. The corners that are
// left lie where they were grown and carry what they carried.
//
// What is drawn far away is thinned further by packages/render/detail/, from what is left here. The simplifier
// is a program of three.js's, so this stands beside making.ts and not in it: that one loads without three.
import { simplifier } from '../detail/Meshopt.ts';
import type { SurfaceArrays } from '../vegetation/grown/GrownMesh.ts';

/** How far the surface may move, as a share of the cells it was grown in, and never further than so many metres: a cloth is grown in wide cells, and its scalloped hem would come out in corners. */
export const THINNED = 1 / 8;
/** The same for what is held in a hand and seen from an arm's length or nearer: with the other one the edge of a groove is ragged. */
export const THINNED_HELD = 1 / 16;
const FURTHEST = 0.0006;
/** A turn of 1 / TURN, or a tone or a wear of 1 / TONE, counts as much as a move as far as that. ( The
 * simplifier takes an error for the mean over all a corner stood for, and a stain is small in that: so these
 * are far stricter than what an eye would tell. With a tenth of TONE stains blur and a lacquer's cloudiness is
 * gone, for hardly fewer triangles. ) */
const TURN = 100, TONE = 2000, CARRIED = 9;
/** So much for how old the tree was, which wood carries across its sheet ( Timbered, Material.ts ): one unit of it is all the sheet's years, and an error of one year is a fold in the grain of whatever is bent or shaped. For other materials that place in the array holds a wear, and as strict as this it would cost three times the triangles. */
const YEARS = 40000;
/** The most of a surface's area that thinning may turn over. Where it would be more the surface may move half as far, TRIES times in all, and then it stays as it was grown: a hair has three sides, and with one corner less it is inside out. */
const TURNED = 0.001, TRIES = 3;

/** The simplifier's program has to be there before the first piece is thinned. */
export const thinReady = simplifier.ready;

/** `share`: see THINNED, 0 leaves it as it is; `wood`: whether it is solid wood. */
export function thinned( { position, normal, uv, tone, sway, index }: SurfaceArrays, share = THINNED, wood = false ): SurfaceArrays {

	const n = position.length / 3, all = { position, normal, uv, tone, sway };
	if ( ! share || index.length < 3 * 64 ) return { ...all, index };
	const cell = cellOf( position, index ), far = Math.min( share * cell, FURTHEST ), size = simplifier.getScale( position, 3 ), carried = new Float32Array( n * CARRIED );
	if ( ! ( far > 0 && size > 0 ) ) return { ...all, index };
	for ( let i = 0; i < n; i ++ ) {

		for ( let k = 0; k < 3; k ++ ) carried[ i * CARRIED + k ] = normal[ i * 3 + k ];
		for ( let k = 0; k < 4; k ++ ) carried[ i * CARRIED + 3 + k ] = tone[ i * 4 + k ];
		for ( let k = 0; k < 2; k ++ ) carried[ i * CARRIED + 7 + k ] = uv[ i * 2 + k ];

	}
	const simpler = ( by: number ) => {

		// ( it takes weights against the size of what it is given )
		const weight = by / size, turn = TURN * weight, shade = TONE * weight, across = ( wood ? YEARS : TONE ) * weight;
		return simplifier.simplifyWithAttributes( index, position, 3, carried, CARRIED, [ turn, turn, turn, shade, shade, shade, shade, across, shade ], null, 0, by, [ 'ErrorAbsolute' ] )[ 0 ];

	};
	const most = turnedIn( { position, normal, index } ) + TURNED;
	let left = simpler( far );
	for ( let k = 1; k <= TRIES && turnedIn( { position, normal, index: left } ) > most; k ++ ) left = k < TRIES ? simpler( far / 2 ** k ) : index;
	if ( left.length === 0 || left.length === index.length ) return { ...all, index };

	const to = new Uint32Array( n ).fill( n ), was: number[] = [], out = new Uint32Array( left.length );
	for ( let i = 0; i < left.length; i ++ ) {

		const v = left[ i ];
		if ( to[ v ] === n ) to[ v ] = was.push( v ) - 1;
		out[ i ] = to[ v ];

	}
	const kept = ( of: Float32Array, wide: number ) => {

		const own = new Float32Array( was.length * wide );
		for ( let i = 0; i < was.length; i ++ ) for ( let k = 0; k < wide; k ++ ) own[ i * wide + k ] = of[ was[ i ] * wide + k ];
		return own;

	};
	return { position: kept( position, 3 ), normal: kept( normal, 3 ), uv: kept( uv, 2 ), tone: kept( tone, 4 ), sway: kept( sway, 3 ), index: out };

}

/** The share of a surface's area whose triangles agree with none of their three normals: these were wound the wrong way round, a renderer lights them from inside, and they come out black. (By area: where a sheet is cut to a rim there are always slivers folded over, many by number and too small to be seen.) */
export function turnedIn( { position, normal, index }: Pick<SurfaceArrays, 'position' | 'normal' | 'index'> ): number {

	let all = 0, bad = 0;
	for ( let t = 0; t < index.length; t += 3 ) {

		const a = 3 * index[ t ], b = 3 * index[ t + 1 ], c = 3 * index[ t + 2 ];
		const ex = position[ b ] - position[ a ], ey = position[ b + 1 ] - position[ a + 1 ], ez = position[ b + 2 ] - position[ a + 2 ], fx = position[ c ] - position[ a ], fy = position[ c + 1 ] - position[ a + 1 ], fz = position[ c + 2 ] - position[ a + 2 ];
		const nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx, area = Math.hypot( nx, ny, nz );
		all += area;
		if ( [ a, b, c ].every( ( v ) => nx * normal[ v ] + ny * normal[ v + 1 ] + nz * normal[ v + 2 ] < 0 ) ) bad += area;

	}
	return all && bad / all;

}

/** How long the sides of the cells are that a surface was grown in, by its area. */
function cellOf( p: Float32Array, index: Uint32Array ): number {

	let area = 0;
	for ( let i = 0; i < index.length; i += 3 ) {

		const a = 3 * index[ i ], b = 3 * index[ i + 1 ], c = 3 * index[ i + 2 ];
		const ux = p[ b ] - p[ a ], uy = p[ b + 1 ] - p[ a + 1 ], uz = p[ b + 2 ] - p[ a + 2 ], vx = p[ c ] - p[ a ], vy = p[ c + 1 ] - p[ a + 1 ], vz = p[ c + 2 ] - p[ a + 2 ];
		area += Math.hypot( uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx ) / 2;

	}
	return Math.sqrt( 2 * area / ( index.length / 3 ) );

}
