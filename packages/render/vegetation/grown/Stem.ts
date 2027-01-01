// A round part along a line: a stem, a midrib, a petiole, a vine, a root or a trunk.
//
// `u` runs round it (as many whole turns of the surface's tile as its girth holds) and `v` along it
// in the same measure, so a bark keeps its size from the trunk to a limb. A `shape` changes the
// radius round and along it: a groove, ring scars, the flutes of a foot. A line that ends thick has
// broken off: its end is closed, ragged at the edge, a little hollow and older than the stem. One
// that has grown together with others lies on the skin they share (Fused.ts).
import { smoothstep } from '../../util/noise.ts';
import { type Axis, type Vec, along, axisAt, cross, mix } from './Axis.ts';
import type { Fused } from './Fused.ts';
import { type SurfaceMesh, type Tone, gridNormals } from './GrownMesh.ts';
import { tiled, tiledCells } from './Tiled.ts';

/** an end thinner than this needs no closing, metres */
const THICK_END = 0.0025;
/** how far the splinters of a broken end stand out, as a share of its radius */
const SPLINTERS = 0.7;

export interface StemLook {
	/** by the place along it, 0 to 1 */
	tone: ( u: number ) => Readonly<Tone>;
	/** the radius's factor at an angle (0 on its face) and a place along it */
	shape?: ( angle: number, u: number ) => number;
	/** how much older it is there than its tone says: the dirt in a gap, one scale against the next */
	stain?: ( angle: number, u: number ) => number;
	/** the side of the surface's square tile, metres (0.1) */
	tile?: number;
	/** rows along it (its line's steps) */
	rows?: number;
	/** the place along it, 0 to 1, of the row that this share of them comes before: they stand closer where there is more to show (evenly) */
	spaced?: ( share: number ) => number;
	/** the skin it shares with what it has grown together with, and its number there */
	fused?: { skin: Fused; body: number };
	/** what stands on its skin at an angle and a place along it, metres: scales, cords. `own`: how much the skin there is its own, 1 all of it, 0.5 on the middle between it and what it has grown together with */
	relief?: ( angle: number, u: number, own: number ) => number;
	/** broken off at its foot as well */
	loose?: boolean;
	/** how deep a broken end is rotted out, as a share of its radius */
	hollow?: number;
	/** metres from the plant's root to its foot */
	reach: number;
	phase: number;
}

/** The cords of old wood: round ridges with sharp creases between them, running along it and into one another. */
export interface Cords {
	/** round it */
	count: number;
	/** a share of the radius */
	depth: number;
	/** how far one runs before it joins the next, metres */
	run: number;
	/** how far knots, splits and lost bark break them, 0 to 1 */
	broken?: number;
	/** how far they wind round it, radians in a metre: an old cypress is wrung like a wet cloth */
	wrung?: number;
}

/** The radius's factor for `cords` at an angle and a distance along it, metres. */
export function corded( cords: Cords, seed: number ): ( angle: number, s: number ) => number {

	const { count, depth, run, broken = 0, wrung = 0 } = cords, cell: [ number, number, number ] = [ 0, 0, 0 ];
	return ( angle, s ) => {

		const x = ( angle + wrung * s ) / ( 2 * Math.PI ) * count, y = s / run, w = 0.5 * tiled( x, y * 0.7, count, seed + 3 );
		const a = Math.abs( tiled( x + w, y, count, seed ) ), b = Math.abs( tiled( 2 * x + w, 2.3 * y, 2 * count, seed + 1 ) ), c = Math.abs( tiled( 5 * x, 4.1 * y, 5 * count, seed + 2 ) );
		let k = 1.7 * a ** 0.7 + 0.7 * b ** 0.8 + 0.22 * c - 0.85;
		if ( broken > 0 ) {

			// plates of bark standing over the wood where they have not come off, and knots
			// (their cells must close round the stem: each goes round it a whole number of times)
			const plates = Math.max( 2, Math.round( 1.5 * count ) ), knots = Math.max( 1, Math.round( 0.5 * count ) );
			tiledCells( x / count * plates + 1.2 * w, 2.2 * y + 0.8 * w, plates, 64, seed + 7, cell );
			k += broken * ( 0.9 * ( cell[ 2 ] - 0.5 ) * Math.min( 1, ( cell[ 1 ] - cell[ 0 ] ) * 7 ) + 0.5 * tiled( 7 * x, 9 * y, 7 * count, seed + 8 ) );
			tiledCells( x / count * knots, 0.8 * y, knots, 32, seed + 9, cell );
			if ( cell[ 2 ] > 0.62 ) k += broken * 1.5 * Math.exp( - ( ( cell[ 0 ] / 0.17 ) ** 2 ) );

		}
		return 1 + depth * k;

	};

}

/** Writes it. Returns how far its skin lies from its line at a place along it and an angle, for what stands on it. */
export function addStem( out: SurfaceMesh, axis: Axis, radius: ( u: number ) => number, sides: number, look: StemLook ): ( u: number, angle: number ) => number {

	const rows = look.rows ?? axis.steps, first = out.count, points: Vec[] = [], on = Array.from( { length: rows + 1 }, ( _, i ) => look.spaced ? look.spaced( i / rows ) : i / rows );
	const tile = look.tile ?? 0.1, turns = Math.max( 1, Math.round( 2 * Math.PI * radius( 0.1 ) / tile ) );
	let skin = ( u: number, angle: number ) => radius( u ) * ( look.shape ? look.shape( angle, u ) : 1 ), shown: Uint8Array | undefined;
	for ( let i = 0; i <= rows; i ++ ) {

		const u = on[ i ], at = axisAt( axis, u ), side = cross( at.t, at.n ), r = radius( u );
		for ( let j = 0; j <= sides; j ++ ) {

			const a = ( j % sides ) / sides * 2 * Math.PI, k = r * ( look.shape ? look.shape( a, u ) : 1 );
			points.push( along( along( at.p, at.n, k * Math.cos( a ) ), side, k * Math.sin( a ) ) );

		}

	}
	if ( look.fused || look.relief ) {

		const laid = look.fused?.skin.lay( points, rows, sides, ( i ) => axisAt( axis, on[ i ] ).p, look.fused.body ), up = gridNormals( points, rows, sides, true ), far = new Float32Array( points.length ), m = sides + 1;
		for ( let i = 0; i <= rows; i ++ ) {

			const { p } = axisAt( axis, on[ i ] );
			for ( let j = 0; j <= sides; j ++ ) {

				const k = i * m + j, own = laid ? laid.own[ k ] : 1;
				points[ k ] = along( points[ k ], up[ k ], ( look.relief ? look.relief( ( j % sides ) / sides * 2 * Math.PI, on[ i ], own ) * smoothstep( 0, 0.3, own ) : 0 ) );
				far[ k ] = Math.hypot( points[ k ][ 0 ] - p[ 0 ], points[ k ][ 1 ] - p[ 1 ], points[ k ][ 2 ] - p[ 2 ] );

			}

		}
		shown = laid?.shown;
		skin = ( u, angle ) => {

			let i = 0, over = rows;
			while ( over - i > 1 ) {

				const half = ( i + over ) >> 1;
				if ( on[ half ] <= u ) i = half;
				else over = half;

			}
			return far[ i * m + ( ( Math.round( angle / ( 2 * Math.PI ) * sides ) % sides ) + sides ) % sides ];

		};

	}
	const ends = [ ...( radius( 1 ) >= THICK_END ? [ rows ] : [] ), ...( look.loose && radius( 0 ) >= THICK_END ? [ 0 ] : [] ) ];
	for ( const i of ends ) {

		const { t } = axisAt( axis, on[ i ] ), out = i === 0 ? - 1 : 1, seed = Math.floor( look.phase * 1e6 ) + i;
		for ( let j = 0; j <= sides; j ++ ) {

			const a = ( j % sides ) / sides, k = i * ( sides + 1 ) + j;
			points[ k ] = along( points[ k ], t, out * SPLINTERS * radius( on[ i ] ) * Math.max( 0, 0.8 * tiled( a * 3, 0.5, 3, seed ) + 0.6 * Math.abs( tiled( a * 9, 0.5, 9, seed + 1 ) ) ) );

		}

	}
	const normals = gridNormals( points, rows, sides, true );
	for ( let i = 0; i <= rows; i ++ ) {

		const u = on[ i ], tone = look.tone( u );
		for ( let j = 0; j <= sides; j ++ ) {

			const k = i * ( sides + 1 ) + j, old = look.stain ? Math.max( 0, Math.min( 1, tone[ 0 ] + look.stain( ( j % sides ) / sides * 2 * Math.PI, u ) ) ) : tone[ 0 ];
			out.vertex( points[ k ], normals[ k ], j / sides * turns, u * axis.length / tile, [ old, tone[ 1 ], tone[ 2 ], tone[ 3 ] ], look.reach + u * axis.length, 0, look.phase );

		}

	}
	out.grid( first, rows, sides, shown );

	for ( const i of ends ) {

		const cut = out.count, u = on[ i ], end = radius( u ), at = axisAt( axis, u ), tone = look.tone( u ), old: Tone = [ Math.min( 1, tone[ 0 ] + 0.35 ), tone[ 1 ], tone[ 2 ], tone[ 3 ] ], away: Vec = i === 0 ? [ - at.t[ 0 ], - at.t[ 1 ], - at.t[ 2 ] ] : at.t;
		const rot = look.hollow ?? 0, rings: Array<[ number, number ]> = rot ? [ [ 1, 0 ], [ 0.9, 0.05 ], [ 0.78, 0.22 * rot ], [ 0.66, 0.6 * rot ], [ 0.52, rot ], [ 0, 1.1 * rot ] ] : [ [ 1, 0 ], [ 0.8, 0.12 ], [ 0, 0.3 ] ];
		for ( const [ share, deep ] of i === 0 ? rings.reverse() : rings ) for ( let j = 0; j <= sides; j ++ ) {

			const rim = points[ i * ( sides + 1 ) + j ], a = j / sides * 2 * Math.PI;
			const p: Vec = [ mix( at.p[ 0 ], rim[ 0 ], share ), mix( at.p[ 1 ], rim[ 1 ], share ), mix( at.p[ 2 ], rim[ 2 ], share ) ];
			out.vertex( along( p, away, - deep * end ), away, 0.5 + share * end * Math.cos( a ) / tile, 0.5 + share * end * Math.sin( a ) / tile, old, look.reach + u * axis.length, 0, look.phase );

		}
		out.grid( cut, rings.length - 1, sides );

	}
	return skin;

}
