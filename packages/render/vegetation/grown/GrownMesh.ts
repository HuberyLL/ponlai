// The mesh a grown plant is written into: one list of triangles for each of its surfaces.
//
// A vertex carries what every surface reads the same way:
// - `tone`: its age (0 just unfolded, 0.5 full grown, 0.75 old, 1 dead: the surface's colours are a
//   ramp over it), its lightness as a factor, its warmth (-1 to 1), and a number of its blade's own
//   (0 to 1) that picks where the surface's mottling is read;
// - `sway`: how far along the plant it hangs from the root (m), how loose it is on its own blade
//   (0 the foot, 1 the tip), and its branch's phase (0 to 1), for the wind.
import { Growing, float32Of } from '../../util/Growing.ts';
import { type Vec, cross, unit } from './Axis.ts';
import type { Source } from './Joined.ts';

/** Age, lightness, warmth, the blade's own number. */
export type Tone = [ number, number, number, number ];
/** Reach from the root (m), looseness, phase. */
export type Sway = [ number, number, number ];

export class SurfaceMesh {

	readonly position = new Growing();
	readonly normal = new Growing();
	readonly uv = new Growing();
	readonly tone = new Growing();
	readonly sway = new Growing();
	readonly index = new Growing();

	get count(): number {

		return this.position.length / 3;

	}

	vertex( p: Readonly<Vec>, n: Readonly<Vec>, u: number, v: number, tone: Readonly<Tone>, reach: number, loose: number, phase: number ): void {

		this.position.push( p[ 0 ], p[ 1 ], p[ 2 ] );
		this.normal.push( n[ 0 ], n[ 1 ], n[ 2 ] );
		this.uv.push( u, v );
		this.tone.push( tone[ 0 ], tone[ 1 ], tone[ 2 ], tone[ 3 ] );
		this.sway.push( reach, loose, phase );

	}

	/** Two triangles for each cell of a grid of `rows + 1` by `columns + 1` vertices starting at
	 * `first`, wound to face the way the columns' direction crosses the rows'. `shown`: how much of
	 * each vertex shows; a cell none of whose corners do is left out. */
	grid( first: number, rows: number, columns: number, shown?: ArrayLike<number> ): void {

		const m = columns + 1;
		for ( let i = 0; i < rows; i ++ ) for ( let j = 0; j < columns; j ++ ) {

			const k = i * m + j, a = first + k, b = a + 1, c = a + m, d = c + 1;
			if ( shown && shown[ k ] + shown[ k + 1 ] + shown[ k + m ] + shown[ k + m + 1 ] === 0 ) continue;
			this.index.push( a, b, d, a, d, c );

		}

	}

}

/** A surface's arrays, as a geometry, Blender or a worker's message takes them. */
export interface SurfaceArrays { position: Float32Array; normal: Float32Array; uv: Float32Array; tone: Float32Array; sway: Float32Array; index: Uint32Array }

/** the numbers a place takes in `Repeats.placed` */
export const PLACE = 12;

/** What stands in a plant many times over: each kind is written once, grown along x with y up, and
 * where one stands takes twelve numbers: the place, its x and its y axis (both as long as its size),
 * its kind, its reach from the root (metres, for the wind) and its lightness as a factor. */
export class Repeats {

	readonly kinds: GrownMesh[] = [];
	readonly placed = new Growing();
	private readonly known = new Map<object, Map<number, number>>();

	/** One more kind; returns its number. */
	add( kind: GrownMesh ): number {

		return this.kinds.push( kind ) - 1;

	}

	/** The number of the `which`-th kind of `of`, grown the first time it is asked for. */
	kind( of: object, which: number, grow: ( kind: GrownMesh ) => void ): number {

		let list = this.known.get( of );
		if ( ! list ) this.known.set( of, list = new Map() );
		let k = list.get( which );
		if ( k === undefined ) {

			const kind = new GrownMesh();
			grow( kind );
			list.set( which, k = this.add( kind ) );

		}
		return k;

	}

	place( at: Readonly<Vec>, x: Readonly<Vec>, y: Readonly<Vec>, size: number, kind: number, reach: number, lightness: number ): void {

		this.placed.push( at[ 0 ], at[ 1 ], at[ 2 ], x[ 0 ] * size, x[ 1 ] * size, x[ 2 ] * size, y[ 0 ] * size, y[ 1 ] * size, y[ 2 ] * size, kind, reach, lightness );

	}

}

export class GrownMesh {

	readonly surfaces = new Map<string, SurfaceMesh>();
	/** the parts too many to write out one by one: a tree's leafy twigs, the moss on a stem */
	readonly repeats = new Repeats();
	/** the height of the ground the plant stands on. None under what sits on a trunk or a rock, or a part grown by itself and put in its place later */
	ground?: number;
	/** the stem that its great roots and limbs have grown together with, while they are laid */
	source?: Source;

	/** The height a line of that length and thickness lies at where it comes down on the ground, metres; `own` (0 to 1) keeps those that lie across one another apart. */
	floor( length: number, thick: number, own: number ): number | undefined {

		return this.ground === undefined ? undefined : this.ground + thick + Math.min( 0.012, 0.003 + 0.012 * length ) * ( 0.5 + own );

	}

	surface( name: string ): SurfaceMesh {

		let s = this.surfaces.get( name );
		if ( ! s ) this.surfaces.set( name, s = new SurfaceMesh() );
		return s;

	}

	/** Takes in another mesh, each point through `place` and each normal through `turnNormal`. */
	take( other: GrownMesh, place: ( p: Vec ) => Vec, turnNormal: ( n: Vec ) => Vec ): void {

		for ( const [ name, s ] of other.surfaces ) {

			const out = this.surface( name ), first = out.count;
			for ( let i = 0; i < s.count; i ++ ) {

				const at = ( list: Growing, size: number, k: number ) => list.get( i * size + k );
				out.vertex(
					place( [ at( s.position, 3, 0 ), at( s.position, 3, 1 ), at( s.position, 3, 2 ) ] ), turnNormal( [ at( s.normal, 3, 0 ), at( s.normal, 3, 1 ), at( s.normal, 3, 2 ) ] ),
					at( s.uv, 2, 0 ), at( s.uv, 2, 1 ), [ at( s.tone, 4, 0 ), at( s.tone, 4, 1 ), at( s.tone, 4, 2 ), at( s.tone, 4, 3 ) ], at( s.sway, 3, 0 ), at( s.sway, 3, 1 ), at( s.sway, 3, 2 ),
				);

			}
			for ( let i = 0; i < s.index.length; i ++ ) out.index.push( first + s.index.get( i ) );

		}

	}

	arrays(): Record<string, SurfaceArrays> {

		const out: Record<string, SurfaceArrays> = {};
		for ( const [ name, s ] of this.surfaces ) {

			const index = new Uint32Array( s.index.length );
			for ( let i = 0; i < index.length; i ++ ) index[ i ] = s.index.get( i );
			out[ name ] = { position: float32Of( s.position ), normal: float32Of( s.normal ), uv: float32Of( s.uv ), tone: float32Of( s.tone ), sway: float32Of( s.sway ), index };

		}
		return out;

	}

}

/** The normals of a grid of points, by the differences of its neighbours. A row that has closed to
 * one point takes its neighbour's. */
export function gridNormals( points: Vec[], rows: number, columns: number, round = false ): Vec[] {

	const m = columns + 1, out: Vec[] = new Array( points.length );
	for ( let i = 0; i <= rows; i ++ ) for ( let j = 0; j <= columns; j ++ ) {

		const a = points[ Math.max( i - 1, 0 ) * m + j ], b = points[ Math.min( i + 1, rows ) * m + j ];
		const c = points[ i * m + ( j > 0 ? j - 1 : round ? columns - 1 : 0 ) ], d = points[ i * m + ( j < columns ? j + 1 : round ? 1 : columns ) ];
		const n = cross( [ d[ 0 ] - c[ 0 ], d[ 1 ] - c[ 1 ], d[ 2 ] - c[ 2 ] ], [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] );
		out[ i * m + j ] = Math.hypot( ...n ) > 1e-14 ? unit( n ) : [ 0, 0, 0 ];

	}
	const flat = ( n: Vec ) => n[ 0 ] === 0 && n[ 1 ] === 0 && n[ 2 ] === 0;
	for ( let j = 0; j <= columns; j ++ ) {

		if ( flat( out[ j ] ) ) out[ j ] = out[ m + j ];
		if ( flat( out[ rows * m + j ] ) ) out[ rows * m + j ] = out[ ( rows - 1 ) * m + j ];

	}
	return out;

}
