// Many threads from one place: a tassel under a knot, the hair of a brush, the red horsehair under a spear's head.
//
// They share one line and one outline round it, and each keeps its own place in that from its root to its tip and
// strays from it a little, as the blades of a bundle do ( Bundle.ts ). Only those that lie outside are there; what is
// under them is one dark body, so that nobody looks through. Where it was tied it is drawn in, and the tie goes round it.
import { mulberry32, noise3, smoothstep } from '../util/noise.ts';
import { type Vec, along, cross, gauss, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Rgb } from '../ground/Skin.ts';
import type { Point } from './Drawing.ts';
import { wayOf } from './Pipe.ts';

export interface Tuft {
	/** what its threads are of; the colours they have by chance, and how rough they are */
	surface: string;
	colours: readonly Rgb[];
	rough: number;
	/** how many show, how thick one is, metres, and how much of that it has lost at its tip, 0 to 1 */
	count: number;
	thick: number;
	tapers: number;
	/** how far from the line the outermost lie, metres, at shares of the way along it, from the root on */
	round: readonly Point[];
	/** how high it lies against how broad, 1 round: hair that was laid down on something is flat */
	flat?: number;
	/** where along the line they end, shares of it: one cut across ends at once, hair does not */
	ends: readonly [ number, number ];
	/** how far one strays from its place, a share of the outline there */
	loose: number;
	/** its tips have another colour, as a brush that was dipped: from which share of the line on, and over how much of it that begins */
	dipped?: { colour: Rgb; from: number; fades: number };
	/** cords it was tied with: at which share of the line, how wide and how thick, metres, of what, in which colour */
	tied?: ReadonlyArray<{ at: number; wide: number; thick: number; surface: string; colour: Rgb }>;
	/** the steps of a thread along it */
	rows: number;
}

/** What lies between two of its places, evenly. */
function between( line: readonly Point[], t: number ): number {

	let i = 1;
	while ( i < line.length - 1 && line[ i ][ 0 ] < t ) i ++;
	const [ [ a, p ], [ b, q ] ] = [ line[ i - 1 ], line[ i ] ];
	return mix( p, q, smoothstep( 0, 1, Math.max( 0, Math.min( 1, ( t - a ) / ( b - a || 1 ) ) ) ) );

}

/** Grows it along a line, from its root to its tips. `up`: the way it is flat. */
export function growTuft( mesh: GrownMesh, n: Tuft, line: readonly Vec[], seed: number, up: Readonly<Vec> = [ 0, 0, 1 ] ): void {

	const rng = mulberry32( seed ), own = rng() * 90, way = wayOf( line ), { flat = 1 } = n, out = mesh.surface( n.surface ), dip = n.dipped;
	const frame = ( t: number ): { p: Vec; t: Vec; side: Vec; up: Vec } => { const { p, side, up: other } = way.at( t * way.long ), on = unit( cross( side, other ) ), high = squareTo( up, on ); return { p, t: on, up: high, side: unit( cross( high, on ) ) }; };
	const frames = Array.from( { length: 4 * n.rows + 1 }, ( _, k ) => frame( k / ( 4 * n.rows ) ) ), at = ( t: number ) => frames[ Math.max( 0, Math.min( frames.length - 1, Math.round( t * ( frames.length - 1 ) ) ) ) ];
	const coloured = ( c: Rgb, t: number, shade: number ): [ number, number, number, number ] => { const k = dip ? smoothstep( dip.from, dip.from + dip.fades, t ) : 0; return [ shade * mix( c[ 0 ], dip?.colour[ 0 ] ?? 0, k ), shade * mix( c[ 1 ], dip?.colour[ 1 ] ?? 0, k ), shade * mix( c[ 2 ], dip?.colour[ 2 ] ?? 0, k ), n.rough ]; };
	/** A ring of points round the line. */
	const rings = ( to: typeof out, count: number, sides: number, place: ( i: number, a: number ) => { t: number; r: number; lean: number }, colour: ( i: number, a: number ) => [ number, number, number, number ] ) => {

		const first = to.count;
		for ( let i = 0; i <= count; i ++ ) for ( let j = 0; j <= sides; j ++ ) {

			const a = ( j % sides ) / sides * 2 * Math.PI, { t, r, lean } = place( i, a ), f = frame( Math.max( 0, Math.min( 1, t ) ) ), c = Math.cos( a ), s = Math.sin( a ), look = unit( [ 0, 1, 2 ].map( ( e ) => f.side[ e ] * c * flat + f.up[ e ] * s + f.t[ e ] * lean ) as Vec );
			to.vertex( [ 0, 1, 2 ].map( ( e ) => f.p[ e ] + f.side[ e ] * c * r + f.up[ e ] * s * r * flat ) as Vec, look, 0.5, 0, colour( i, a ), 0, 0, 0 );

		}
		to.grid( first, count, sides );

	};
	// ---- what is under them: as far as the shortest reach, and a little less far out
	const body = Math.min( 0.94, n.ends[ 0 ] - 0.04 ), rows = 2 * n.rows, dark = n.colours[ 0 ];
	rings( out, rows, 14, ( i ) => { const t = body * i / rows; return { t, r: i === 0 || i === rows ? 0.00005 : 0.8 * between( n.round, t ), lean: i === 0 ? - 3 : i === rows ? 3 : 0 }; }, ( i ) => coloured( dark, body * i / rows, 0.5 ) );
	// ---- the threads: three sides each
	for ( let k = 0; k < n.count; k ++ ) {

		// (spread evenly, and most of them at the very outside)
		const a = 2.399963 * k + 0.4 * gauss( rng ), deep = 1 - 0.2 * rng() ** 1.5, end = mix( n.ends[ 0 ], n.ends[ 1 ], rng() ), colour = n.colours[ Math.floor( rng() * n.colours.length ) ], light = vary( rng, 0.13 ), r = n.thick / 2 * vary( rng, 0.18 ), first = out.count, o = own + 7.3 * k, points: Vec[] = [];
		for ( let i = 0; i <= n.rows; i ++ ) {

			const t = end * i / n.rows, f = at( t ), stray = n.loose * smoothstep( 0, 0.6, t ), b = a + stray * noise3( 2.2 * t, o, 0.5 ) * 2.4, q = between( n.round, t ) * ( deep + stray * ( 0.8 * noise3( 1.7 * t, o, 5.5 ) + 0.1 ) ), c = q * Math.cos( b ), s = q * Math.sin( b ) * flat;
			points.push( [ 0, 1, 2 ].map( ( e ) => f.p[ e ] + f.side[ e ] * c + f.up[ e ] * s ) as Vec );

		}
		for ( let i = 0; i <= n.rows; i ++ ) {

			const t = end * i / n.rows, f = at( t ), p = points[ i ], u = points[ Math.max( 0, i - 1 ) ], v = points[ Math.min( n.rows, i + 1 ) ], on = unit( [ v[ 0 ] - u[ 0 ], v[ 1 ] - u[ 1 ], v[ 2 ] - u[ 2 ] ] ), away = squareTo( [ p[ 0 ] - f.p[ 0 ] + 1e-6, p[ 1 ] - f.p[ 1 ], p[ 2 ] - f.p[ 2 ] ], on ), side = cross( on, away ), w = r * ( 1 - n.tapers * ( i / n.rows ) ** 1.5 );
			for ( let j = 0; j <= 3; j ++ ) {

				const c = Math.cos( ( j % 3 ) / 3 * 2 * Math.PI ), s = Math.sin( ( j % 3 ) / 3 * 2 * Math.PI ), look = along( [ away[ 0 ] * c, away[ 1 ] * c, away[ 2 ] * c ], side, s );
				out.vertex( along( p, look, w ), look, 0.5, 0, coloured( colour, t, light ), 0, 0, 0 );

			}

		}
		out.grid( first, n.rows, 3 );

	}
	// ---- its ties: a round cord each, wound close
	for ( const { at: t, wide, thick, surface, colour } of n.tied ?? [] ) {

		const turns = Math.max( 1, Math.round( wide / thick ) ), steps = 6 * turns, r = between( n.round, t ), to = mesh.surface( surface );
		rings( to, steps, 20, ( i ) => { const u = i / steps, w = 2 * Math.PI * u * turns; return { t: t + ( u - 0.5 ) * wide / way.long, r: ( i === 0 || i === steps ? 0.7 * r : r + 0.1 * thick ) + 0.5 * thick * Math.sqrt( Math.max( 0, 0.5 - 0.5 * Math.cos( w ) ) ), lean: - 1.1 * Math.cos( w / 2 ) * ( Math.floor( w / 2 / Math.PI + 1e-6 ) % 2 ? - 1 : 1 ) }; }, ( i ) => { const shade = 0.7 + 0.3 * Math.sqrt( 0.5 - 0.5 * Math.cos( 2 * Math.PI * i / steps * turns ) ); return [ colour[ 0 ] * shade, colour[ 1 ] * shade, colour[ 2 ] * shade, n.rough ]; } );

	}

}
