// A tower that is made of itself: a plan, a curve and one storey.
//
// The plan is a square ( or an oblong ) whose sides step out again and again toward their middles. Every step of it
// runs up the whole tower as an edge. The tower is a pile of storeys, each the one below made smaller as a whole, its
// height with its breadth, so that a stone, a moulding and a figure are drawn once and laid at every height at another
// size. How fast the storeys shrink is the curve: a straight cone, a bud that swells first, a spire that turns in at
// its head. On a storey's edge stand small towers, and those are the same rule again: the same plan, a curve of their
// own, a handful of courses, cut from one stone ( pileLine ). A mound of terraces, the foot under a bell and the roof
// of a hall in slabs are such piles as well.
//
// Nothing here knows of what a tower is made: a storey is a list of layers and of what stands on it, by name.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import type { Banding } from './Carried.ts';
import type { Corbel } from './Corbels.ts';
import type { Stretch } from './Courses.ts';
import type { Point } from '../../making/Drawing.ts';
import { ringAt } from './Masses.ts';
import type { Corner } from './Roof.ts';
import { type Ground, type Skeleton, bones } from './Skeleton.ts';

/** `half`: from the middle to its corners' sides, metres. `steps`: from so far along the half side on, measured from its middle, the side stands so much further out than at its corner, the outermost step first; on these sides only, if said. A step far inward is a passage. */
export interface SteppedPlan { half: readonly [ x: number, z: number ]; steps?: ReadonlyArray<readonly [ along: number, out: number, sides?: readonly number[] ]> }

/** One edge of such a plan. `step`: 0 at the corners, then inward; `back`: it only joins two steps. */
export interface SteppedEdge { from: Corner; to: Corner; side: 0 | 1 | 2 | 3; step: number; back: boolean }

/** The plan's edges, the front side first and from left to right, then the right one and so on. */
export function steppedEdges( { half: [ hx, hz ], steps: all = [] }: SteppedPlan, size = 1, [ x, z ]: Corner = [ 0, 0 ] ): SteppedEdge[] {

	const out: SteppedEdge[] = [];
	for ( let side = 0; side < 4; side ++ ) {

		// ( a side as one stands before it: along to the right, out toward oneself )
		const [ l, d ] = side % 2 ? [ hz, hx ] : [ hx, hz ], steps = all.filter( ( [ ,, on ] ) => ! on || on.includes( side ) ), a = - side * Math.PI / 2, c = Math.round( Math.cos( a ) ), s = Math.round( Math.sin( a ) ), put = ( u: number, o: number ): Corner => { const X = u * size, Z = ( d + o ) * size; return [ x + X * c - Z * s, z + X * s + Z * c ]; };
		const line: Array<[ u: number, o: number, step: number, back: boolean ]> = [ [ - l, 0, 0, false ] ];
		steps.forEach( ( [ at, by ], k ) => { line.push( [ - at * l, k ? steps[ k - 1 ][ 1 ] : 0, k + 1, true ], [ - at * l, by, k + 1, false ] ); } );
		for ( let k = steps.length - 1; k >= 0; k -- ) line.push( [ steps[ k ][ 0 ] * l, steps[ k ][ 1 ], k + 1, true ], [ steps[ k ][ 0 ] * l, k ? steps[ k - 1 ][ 1 ] : 0, k, false ] );
		line.push( [ l, 0, 0, false ] );
		for ( let i = 0; i + 1 < line.length; i ++ ) out.push( { from: put( line[ i ][ 0 ], line[ i ][ 1 ] ), to: put( line[ i + 1 ][ 0 ], line[ i + 1 ][ 1 ] ), side: side as 0 | 1 | 2 | 3, step: line[ i ][ 2 ], back: line[ i ][ 3 ] } );

	}
	return out;

}
/** Its outline, as a mass has it. */
export const steppedRing = ( plan: SteppedPlan, size = 1, at: Corner = [ 0, 0 ] ): Corner[] => steppedEdges( plan, size, at ).map( ( e ) => e.from );
/** The same drawn for a radius of 1, half its first breadth: the section of a turned part ( Form.ts ). */
export const steppedSection = ( plan: SteppedPlan ): Point[] => steppedRing( plan, 1 / plan.half[ 0 ] ).map( ( [ x, z ] ): Point => [ x, z ] );

/** How wide each of `count` storeys is and how high one is that is as wide as the plan, so that all of them together are `high` and their outline goes by `curve`: how wide the tower is, a share of its foot, so far up it. */
export function tapered( count: number, high: number, curve: readonly Point[] ): { widths: number[]; high: number } {

	const at = ( t: number ): number => { let i = 1; while ( i < curve.length - 1 && curve[ i ][ 0 ] < t ) i ++; const [ [ a, p ], [ b, q ] ] = [ curve[ i - 1 ], curve[ i ] ]; return p + ( q - p ) * Math.max( 0, Math.min( 1, ( t - a ) / Math.max( 1e-9, b - a ) ) ); };
	let widths: number[] = Array.from( { length: count }, () => 1 );
	for ( let round = 0; round < 40; round ++ ) { const all = widths.reduce( ( a, b ) => a + b, 0 ); let y = 0; widths = widths.map( ( w ) => { const t = y / all; y += w; return at( t ); } ); }
	widths = widths.map( ( w ) => Math.round( w * 1e4 ) / 1e4 );
	return { widths, high: high / widths.reduce( ( a, b ) => a + b, 0 ) };

}

/** A course of a storey, from below. `high`: its share of the storey. `mass`: a body whose side stands `set` metres behind the plan's outline at its foot and `lean` more at its head; `band`: a moulding drawn one high, or anything else that goes all round. `only`: these steps of the plan; `beside`: what comes after it begins at the same height, as a row of figures before a wall. */
export interface StoreyLayer { as: 'mass' | 'band'; of: string; high: number; set?: number; lean?: number; only?: readonly number[]; beside?: boolean; storeys?: readonly [ from: number, to: number ] }
/** What stands on a storey, again and again. `step`: before which part of the plan ( 0: its corners ); `at`: how high its foot is, a share of the storey; `set`: how far behind the outline, metres; `wide`: what one takes along its part, metres, as many as go into it, or one if not said; `size`: how large, if not as it is drawn; `sides`: on these alone; `storeys`: from which to which. */
export interface StoreyPiece { of: string; step: number; at: number; set?: number; wide?: number; size?: number; storeys?: readonly [ from: number, to: number ]; sides?: readonly number[] }
export interface Pile { plan: SteppedPlan; at?: Corner; foot: number; widths: readonly number[]; high: number; layers: readonly StoreyLayer[]; pieces?: readonly StoreyPiece[] }

const WAYS = [ [ 1, 0, 0 ], [ 0, 0, - 1 ], [ - 1, 0, 0 ], [ 0, 0, 1 ] ] as const satisfies readonly Vec[];
/** The way along a side of a plan as one stands before it, and the way out of it. */
export const facing = ( side: number ): { along: Vec; out: Vec } => { const along = WAYS[ side % 4 ]; return { along: [ ...along ], out: [ - along[ 2 ], 0, along[ 0 ] ] }; };
const within = ( k: number, storeys?: readonly [ number, number ] ) => ! storeys || k >= storeys[ 0 ] && k <= storeys[ 1 ];

/** The bodies, the bands and the places of such a pile. */
export function piled( { plan, at = [ 0, 0 ], foot, widths, high, layers, pieces = [] }: Pile ): Skeleton {

	const grounds: Ground[] = [], bands: Banding[] = [], corbels: Skeleton[ 'corbels' ] = [];
	let y = foot;
	widths.forEach( ( w, k ) => {

		const edges = steppedEdges( plan, w, at ), ring = edges.map( ( e ) => e.from ), n = ring.length;
		let up = y;
		for ( const { as, of, high: share, set = 0, lean = 0, only, beside, storeys } of layers ) {

			const h = share * high * w;
			if ( within( k, storeys ) ) {

				const inner = set ? ringAt( { corners: ring, foot: 0, high: 1, in: set * w }, 1 ) : ring;
				if ( as === 'mass' ) grounds.push( { of, corners: inner, foot: up, high: h, in: lean * w } );
				else for ( const on of only ? edges.flatMap( ( e, i ) => only.includes( e.step ) && ! e.back ? [ [ i ] ] : [] ) : [ edges.map( ( _, i ) => i ) ] ) bands.push( { of, at: 0, size: h, on: on.map( ( i ): Stretch => { const p = inner[ i ], q = inner[ ( i + 1 ) % n ]; return { from: [ p[ 0 ], up, p[ 1 ] ], to: [ q[ 0 ], up, q[ 1 ] ], thick: 0, head: [ [ 0, h ] ] }; } ) } );

			}
			if ( ! beside ) up += h;

		}
		for ( const { of, step, at: share, set = 0, wide, size = 1, storeys, sides } of pieces ) {

			if ( ! within( k, storeys ) ) continue;
			const places: Corbel[] = [];
			for ( const e of edges ) {

				if ( e.back || e.step !== step || sides && ! sides.includes( e.side ) ) continue;
				const { along, out } = facing( e.side ), l = Math.hypot( e.to[ 0 ] - e.from[ 0 ], e.to[ 1 ] - e.from[ 1 ] ), m = wide ? Math.max( 1, Math.round( l / w / wide ) ) : 1;
				for ( let i = 0; i < m; i ++ ) { const t = ( i + 0.5 ) / m; places.push( { at: [ e.from[ 0 ] + ( e.to[ 0 ] - e.from[ 0 ] ) * t - out[ 0 ] * set * w, y + share * high * w, e.from[ 1 ] + ( e.to[ 1 ] - e.from[ 1 ] ) * t - out[ 2 ] * set * w ], along, out, further: 0 } ); }

			}
			if ( places.length ) corbels.push( { of, places, size: size * w } );

		}
		y += high * w;

	} );
	return bones( { grounds, bands, corbels } );

}
/** How high such a pile is. */
export const pileHigh = ( { widths, high }: Pick<Pile, 'widths' | 'high'> ): number => high * widths.reduce( ( a, b ) => a + b, 0 );

/** The line of a whole pile as a turned part has it: places up it with their radii. `storey`: the line of one, from 0 to 1 up it with how far it stands out there, metres, both as at the foot. */
export function pileLine( { widths, high, half }: { widths: readonly number[]; high: number; half: number }, storey: readonly Point[] ): Point[] {

	let y = 0;
	return widths.flatMap( ( w ) => { const foot = y; y += high * w; return storey.map( ( [ t, out ] ): Point => [ foot + t * high * w, Math.max( 0, ( half + out ) * w ) ] ); } );

}

/** One thing on all four sides of a middle, and mirrored if it stands beside the middle of a side: so far along the side, so far out from the middle. `turned`: it looks out over the corner. */
export function fourfold( of: string, [ across, out ]: Point, y: number, size = 1, { at: [ x, z ] = [ 0, 0 ], turned = false, sides = [ 0, 1, 2, 3 ] }: { at?: Corner; turned?: boolean; sides?: readonly number[] } = {} ): Skeleton[ 'corbels' ][ number ] {

	const c = Math.SQRT1_2;
	return { of, size, places: sides.flatMap( ( side ) => { const { along: a, out: o } = facing( side ); return ( Math.abs( across ) < 1e-6 ? [ 0 ] : turned ? [ 1 ] : [ - 1, 1 ] ).map( ( e ): Corbel => { const along: Vec = turned ? [ ( a[ 0 ] - o[ 0 ] ) * c, 0, ( a[ 2 ] - o[ 2 ] ) * c ] : a, away: Vec = turned ? [ ( a[ 0 ] + o[ 0 ] ) * c, 0, ( a[ 2 ] + o[ 2 ] ) * c ] : o; return { at: [ x + a[ 0 ] * across * e + o[ 0 ] * out, y, z + a[ 2 ] * across * e + o[ 2 ] * out ], along, out: away, further: 0 }; } ); } ) };

}
