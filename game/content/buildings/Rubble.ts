// Stones as they come from a field or a quarry, one for any place a wall has for one.
//
// A wall says how long and how high the place is, or what outline an arch leaves of it. The stone fills
// that as a mason would have it: its corners knocked off, each by itself, its face broken here and there,
// its colour one of the field's. Which way it came out is its seed's; the same place has several.
import type { Carved, Colour, Placed, Point } from '../../../packages/render/building.ts';
import { mulberry32 } from '../../../packages/render/data.ts';

export interface Rough {
	stone: Omit<Carved, 'form'>;
	/** the kinds of stone the field has, each with the colours of its beds; one named twice is twice as common */
	colours: readonly ( readonly Colour[] )[];
	/** how much of a corner is gone at most, a share of the stone along it and up it; how round what is left of it is, metres */
	knocked: readonly [ number, number ];
	round: number;
	/** how many flat breaks its face has at most, and how far these lean, radians */
	breaks: number;
	leans: readonly [ number, number ];
	/** how a stone for an outline is made if it is not one with breaks in its face: a flint is struck, not broken */
	made?: ( line: readonly Point[], deep: number, rng: () => number ) => Carved;
}

/** An outline with its corners rounded: each becomes three points. */
function rounded( line: readonly Point[], r: number ): Point[] {

	return line.flatMap( ( b, i ): Point[] => {

		const a = line[ ( i + line.length - 1 ) % line.length ], c = line[ ( i + 1 ) % line.length ], p = Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ), q = Math.hypot( c[ 0 ] - b[ 0 ], c[ 1 ] - b[ 1 ] ), k = Math.min( r, 0.42 * p, 0.42 * q );
		if ( k < 0.001 ) return [ b ];
		const u: Point = [ b[ 0 ] + ( a[ 0 ] - b[ 0 ] ) * k / p, b[ 1 ] + ( a[ 1 ] - b[ 1 ] ) * k / p ], v: Point = [ b[ 0 ] + ( c[ 0 ] - b[ 0 ] ) * k / q, b[ 1 ] + ( c[ 1 ] - b[ 1 ] ) * k / q ];
		return [ u, [ ( u[ 0 ] + v[ 0 ] ) / 4 + b[ 0 ] / 2, ( u[ 1 ] + v[ 1 ] ) / 4 + b[ 1 ] / 2 ], v ];

	} );

}

/** One rough stone for an outline about its middle, `deep` into the wall, its face toward + z. */
export function roughStone( n: Rough, line: readonly Point[], deep: number, seed: number ): Carved {

	const rng = mulberry32( seed ), xs = line.map( ( p ) => p[ 0 ] ), ys = line.map( ( p ) => p[ 1 ] ), cx = ( Math.min( ...xs ) + Math.max( ...xs ) ) / 2, cy = ( Math.min( ...ys ) + Math.max( ...ys ) ) / 2, w = ( Math.max( ...xs ) - Math.min( ...xs ) ) / 2, h = ( Math.max( ...ys ) - Math.min( ...ys ) ) / 2;
	// (a long side has one more point, that lies a little in)
	const full = line.flatMap( ( p, i ): Point[] => { const q = line[ ( i + 1 ) % line.length ], l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ); if ( l < 0.14 ) return [ p ]; const t = 0.35 + 0.3 * rng(), k = 0.05 * rng() ** 1.5; const m: Point = [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t ]; return [ p, [ m[ 0 ] + ( cx - m[ 0 ] ) * k, m[ 1 ] + ( cy - m[ 1 ] ) * k ] ]; } );
	const cut = full.map( ( [ x, y ] ): Point => [ x + ( cx - x ) * n.knocked[ 0 ] * rng() ** 1.5, y + ( cy - y ) * n.knocked[ 1 ] * rng() ** 1.5 ] ), outline = rounded( cut, Math.min( n.round, 0.6 * h ) );
	if ( n.made ) return n.made( outline, deep, rng );
	const faces = Array.from( { length: Math.floor( n.breaks * rng() + 0.4 ) }, (): Placed => { const a = 6.283 * rng(), lean = n.leans[ 0 ] + ( n.leans[ 1 ] - n.leans[ 0 ] ) * rng(), out: readonly [ number, number, number ] = [ Math.sin( lean ) * Math.cos( a ), Math.sin( lean ) * Math.sin( a ), Math.cos( lean ) ], at = [ cx + 0.75 * w * Math.cos( a ), cy + 0.75 * h * Math.sin( a ), deep / 2 - 0.003 - 0.006 * rng() ], big = 1.2;
		// (a great box whose near side is the break)
		return { form: { kind: 'box', size: [ big, big, big ] }, at: [ at[ 0 ] + out[ 0 ] * big / 2, at[ 1 ] + out[ 1 ] * big / 2, at[ 2 ] + out[ 2 ] * big / 2 ], turn: [ - Math.asin( out[ 1 ] ), Math.atan2( out[ 0 ], out[ 2 ] ), 0 ], less: true, soft: 0.003 }; } );
	return { ...n.stone, skin: { ...n.stone.skin, beds: n.colours[ Math.floor( rng() * n.colours.length ) ] }, form: { kind: 'joined', of: [ { form: { kind: 'sawn', straight: true, thick: deep, line: outline } }, ...faces ] } };

}
