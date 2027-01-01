// A drawing laid on something that is there already: written with a brush, stitched with silk, drawn with gold wire
// that was hammered into a groove and ground flush.
//
// A carving is part of the face it is cut in ( Form.ts ), and only as fine as that is grown. This lies on a face of any
// kind, a sewn bag, a sheet of paper, a gourd, a blade, as strips of its own that follow each stroke, so a thin line
// stays thin however wide the mesh under it.
//
// Stitched, a stroke is filled as an embroiderer fills it: a line that is broad enough with threads across it, side by
// side, a shape with rows of longer ones, a thin line with one thread along it.
import { mulberry32, noise3 } from '../util/noise.ts';
import { type Vec, cross, dot, gauss, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Rgb } from '../ground/Skin.ts';
import { type Point, type Stroke, lineOf } from './Drawing.ts';
import { earsOf } from './Drawn.ts';

export interface Traced {
	surface: string;
	/** its colours: a stroke says by its number which it has ( the first of its `paint` ), and has the first without that */
	colours: readonly Rgb[];
	rough: number;
	/** how high it lies on the face, metres */
	high: number;
	/** metres between two places along a stroke */
	fine: number;
	/** how far its rim wanders, a share of its breadth, and how much its colour thins and gathers, 0 to 1: a brush on paper */
	ragged?: number;
	pools?: number;
	/** laid with threads: how broad one lies, how long one goes before it dives under, metres, and how far from square across a line they run, radians */
	stitched?: { wide: number; most: number; aslant: number };
}

/** Where a place of the drawing comes to lie, and the way out of the face there; null where there is nothing it could lie on: a stroke ends there. */
export type Lies = ( x: number, y: number ) => { p: Vec; out: Vec } | null;

export function growTraced( mesh: GrownMesh, n: Traced, strokes: readonly Stroke[], lies: Lies, seed: number ): void {

	const rng = mulberry32( seed ), own = rng() * 90, skin = mesh.surface( n.surface ), { ragged = 0, pools = 0, stitched } = n;
	/** A strip along places of the drawing, so broad at each. `round`: it is a thread, and its two rims look aside. */
	const strip = ( whole: ReadonlyArray<readonly [ number, number, number ]>, colour: Rgb, over: number, round: number, light = 1, bow = 0 ) => {

		const found = whole.map( ( [ x, y ] ) => lies( x, y ) ), gap = found.indexOf( null );
		if ( gap >= 0 ) { if ( gap > 1 ) strip( whole.slice( 0, gap ), colour, over, round, light, bow ); if ( gap < whole.length - 2 ) strip( whole.slice( gap + 1 ), colour, over, round, light, bow ); return; }
		const line = whole, at = found as Array<{ p: Vec; out: Vec }>, first = skin.count, last = line.length - 1, rims: Array<Vec | null> = [ null, null ];
		line.forEach( ( [ x, y, w ], i ) => {

			const a = at[ Math.max( 0, i - 1 ) ].p, b = at[ Math.min( last, i + 1 ) ].p, { p, out } = at[ i ], on = unit( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] ), up = squareTo( out, on ), side = cross( on, up ), high = n.high + over + bow * Math.sin( Math.PI * i / last ), gathers = pools ? 1 - pools * ( 0.5 + 0.8 * noise3( x / 0.004 + own, y / 0.004, 2.2 ) ) : 1, k = light * gathers;
			for ( const e of [ - 1, 1 ] ) {

				// (in a bend tighter than it is broad the inner rim waits until the outer one has come round)
				const half = w * ( 1 + ( ragged ? ragged * noise3( x / 0.0011 + own, y / 0.0011, 5 * e ) : 0 ) ), look = round ? unit( [ 0, 1, 2 ].map( ( c ) => up[ c ] + e * round * side[ c ] ) as Vec ) : up;
				const rim = [ 0, 1, 2 ].map( ( c ) => p[ c ] + side[ c ] * e * half + up[ c ] * high ) as Vec, was = rims[ e > 0 ? 1 : 0 ], stays = was && ( rim[ 0 ] - was[ 0 ] ) * on[ 0 ] + ( rim[ 1 ] - was[ 1 ] ) * on[ 1 ] + ( rim[ 2 ] - was[ 2 ] ) * on[ 2 ] <= 0;
				if ( ! stays ) rims[ e > 0 ? 1 : 0 ] = rim;
				skin.vertex( stays ? was : rim, look, 0.5, 0, [ colour[ 0 ] * k, colour[ 1 ] * k, colour[ 2 ] * k, n.rough ], 0, 0, 0 );

			}

		} );
		// (`side` is the right hand of who walks along it with the face under his feet)
		for ( let i = 0; i < last; i ++ ) { const a = first + 2 * i, b = a + 1, c = a + 2, d = a + 3; skin.index.push( a, b, d, a, d, c ); }

	};
	const thread = ( a: Point, b: Point, colour: Rgb ) => {

		const { wide } = stitched!, l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), rows = Math.max( 2, Math.ceil( l / n.fine ) );
		strip( Array.from( { length: rows + 1 }, ( _, i ) => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * i / rows, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * i / rows, 0.56 * wide * ( i === 0 || i === rows ? 0.7 : 1 ) ] as const ), colour, 0.00002 * rng(), 0.75, vary( rng, 0.07 ), Math.min( 0.35 * wide, 0.12 * l ) );

	};
	/** Threads side by side across a line, each as long as that is broad there. */
	const satin = ( line: ReadonlyArray<readonly [ number, number, number ]>, colour: Rgb ) => {

		const run = [ 0 ];
		for ( let i = 1; i < line.length; i ++ ) run.push( run[ i - 1 ] + Math.hypot( line[ i ][ 0 ] - line[ i - 1 ][ 0 ], line[ i ][ 1 ] - line[ i - 1 ][ 1 ] ) );
		const long = run[ run.length - 1 ];
		for ( let at = 0.5 * stitched!.wide, i = 1; at < long; at += stitched!.wide ) {

			while ( i < line.length - 1 && run[ i ] < at ) i ++;
			const f = ( at - run[ i - 1 ] ) / ( run[ i ] - run[ i - 1 ] || 1 ), a = line[ i - 1 ], b = line[ i ], x = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * f, y = a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * f, w = Math.max( 0.5 * stitched!.wide, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * f ) * ( 1 + 0.04 * gauss( rng ) ), way = Math.atan2( b[ 1 ] - a[ 1 ], b[ 0 ] - a[ 0 ] ) + Math.PI / 2 - stitched!.aslant, c = w * Math.cos( way ), d = w * Math.sin( way );
			thread( [ x - c, y - d ], [ x + c, y + d ], colour );

		}

	};
	strokes.forEach( ( stroke, s ) => {

		// (what is drawn later lies over what is there)
		const line = lineOf( stroke, n.fine / 1.6 ), colour = n.colours[ stroke.paint?.[ 0 ][ 0 ] ?? 0 ], over = ( s % 16 ) * 0.000004;
		if ( stroke.filled ) {

			const rim = line.slice( 0, - 1 ).map( ( [ x, y ] ): Point => [ x, y ] ), open = rim.filter( ( p, i ) => { const q = rim[ ( i + 1 ) % rim.length ]; return Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ] ) > 1e-7; } );
			if ( ! stitched ) {

				const ears = earsOf( open ), first = skin.count, at = open.map( ( [ x, y ] ) => lies( x, y ) ).filter( ( q ) => q !== null );
				if ( at.length < open.length ) return;
				at.forEach( ( { p, out } ) => skin.vertex( [ 0, 1, 2 ].map( ( c ) => p[ c ] + out[ c ] * ( n.high + over ) ) as Vec, out, 0.5, 0, [ ...colour, n.rough ] as [ number, number, number, number ], 0, 0, 0 ) );
				for ( let i = 0; i < ears.length; i += 3 ) { const [ a, b, c ] = [ ears[ i ], ears[ i + 1 ], ears[ i + 2 ] ], q = ( k: number ) => at[ k ].p, u = [ 0, 1, 2 ].map( ( e ) => q( b )[ e ] - q( a )[ e ] ) as Vec, v = [ 0, 1, 2 ].map( ( e ) => q( c )[ e ] - q( a )[ e ] ) as Vec; if ( dot( cross( u, v ), at[ a ].out ) > 0 ) skin.index.push( first + a, first + b, first + c ); else skin.index.push( first + a, first + c, first + b ); }
				return;

			}
			// rows of threads, each row broken where a thread would be too long, and no two rows at the same places
			const { wide, most, aslant } = stitched, c = Math.cos( aslant ), d = Math.sin( aslant ), turned = open.map( ( [ x, y ] ): Point => [ x * c + y * d, y * c - x * d ] ), low = Math.min( ...turned.map( ( p ) => p[ 1 ] ) ), high = Math.max( ...turned.map( ( p ) => p[ 1 ] ) ), back = ( x: number, y: number ): Point => [ x * c - y * d, x * d + y * c ];
			for ( let y = low + 0.5 * wide, row = 0; y < high; y += wide, row ++ ) {

				const met: number[] = [];
				turned.forEach( ( a, i ) => { const b = turned[ ( i + 1 ) % turned.length ]; if ( a[ 1 ] > y !== b[ 1 ] > y ) met.push( a[ 0 ] + ( y - a[ 1 ] ) / ( b[ 1 ] - a[ 1 ] ) * ( b[ 0 ] - a[ 0 ] ) ); } );
				met.sort( ( a, b ) => a - b );
				for ( let e = 0; e + 1 < met.length; e += 2 ) {

					let from = met[ e ] - 0.3 * wide;
					const to = met[ e + 1 ] + 0.3 * wide;
					if ( to - from < 0.6 * wide ) continue;
					for ( let k = ( row % 3 + 1 ) / 3 * most; from < to; k = most * ( 0.85 + 0.3 * rng() ) ) { const end = to - from < 1.35 * k ? to : from + k; thread( back( from, y ), back( end, y ), colour ); from = end; }

				}

			}
			return;

		}
		if ( stitched && Math.max( ...line.map( ( q ) => q[ 2 ] ) ) > 0.8 * stitched.wide ) {

			// across the line, a thread's breadth further on each time; a line with corners piece by piece, each as far as the next is broad
			if ( stroke.straight && line.length > 2 ) {

				for ( let i = 0; i + 1 < line.length; i ++ ) { const [ ax, ay, aw ] = line[ i ], [ bx, by, bw ] = line[ i + 1 ], l = Math.hypot( bx - ax, by - ay ) || 1, a = i ? aw / l : 0, b = i + 2 < line.length ? bw / l : 0; satin( [ [ ax - a * ( bx - ax ), ay - a * ( by - ay ), aw ], [ bx + b * ( bx - ax ), by + b * ( by - ay ), bw ] ], colour ); }
				return;

			}
			satin( line, colour );
			return;

		}
		if ( stitched ) { strip( line.map( ( [ x, y ] ) => [ x, y, 0.6 * stitched.wide ] as const ), colour, over, 0.75, 1 ); return; }
		if ( stroke.straight ) {

			// (each piece by itself, a little into the next: a corner cut with a chisel)
			for ( let i = 0; i + 1 < line.length; i ++ ) {

				const [ ax, ay, aw ] = line[ i ], [ bx, by, bw ] = line[ i + 1 ], l = Math.hypot( bx - ax, by - ay );
				if ( l < 1e-7 ) continue;
				const ex = ( bx - ax ) / l, ey = ( by - ay ) / l, a = i ? aw : 0, b = i + 2 < line.length ? bw : 0, count = Math.max( 1, Math.ceil( l / ( 3 * n.fine ) ) );
				strip( Array.from( { length: count + 1 }, ( _, k ) => { const f = k / count, d = - a + ( l + a + b ) * f; return [ ax + ex * d, ay + ey * d, aw + ( bw - aw ) * f ] as const; } ), colour, over + ( i % 2 ) * 0.000002, 0 );

			}
			return;

		}
		// (its two ends are round)
		const cap = ( [ x, y, w ]: readonly [ number, number, number ], [ X, Y ]: readonly [ number, number, number ] ) => { const l = Math.hypot( X - x, Y - y ) || 1, ex = ( x - X ) / l * w, ey = ( y - Y ) / l * w; return [ [ x + ex, y + ey, 0.12 * w ], [ x + 0.8 * ex, y + 0.8 * ey, 0.6 * w ], [ x + 0.4 * ex, y + 0.4 * ey, 0.92 * w ] ] as const; }, z = line.length - 1;
		strip( [ ...cap( line[ 0 ], line[ 1 ] ), ...line, ...[ ...cap( line[ z ], line[ z - 1 ] ) ].reverse() ], colour, over, 0 );

	} );

}
