// A seam's thread: it goes in at one hole and comes out at the next, lies on the face between them, and pulls that in.
import { mulberry32, noise3 } from '../util/noise.ts';
import { type Vec, cross, gauss, mix, unit } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Rgb } from '../ground/Skin.ts';
import { evenly } from './Rope.ts';
import { touched } from './Touch.ts';

export interface Stitches {
	/** what the thread is of, its colour, and how thick it is, metres */
	thread: string;
	colour: Rgb;
	thick: number;
	/** from one hole to the next, metres, and how much of that the thread lies outside: all of it where it was sewn from both sides, as a saddler does, half where it runs in and out */
	every: number;
	shows: number;
	/** how far off its line one hole is, how much one stitch is pulled in, metres */
	stray: number;
	sinks: number;
}

/** Sews along a line that lies on a face, with the way out of that at each of its places. `on`: the surfaces of the mesh that are pulled in. Give the mesh as it is before anything else is sewn or laid on it. */
export function growStitches( mesh: GrownMesh, n: Stitches, points: readonly Vec[], out: readonly Vec[], on: readonly string[], seed: number ): void {

	const rng = mulberry32( seed ), fine = 0.0006, line = evenly( points, fine ), last = line.length - 1, step = Math.hypot( ...[ 0, 1, 2 ].map( ( a ) => line[ 1 ][ a ] - line[ 0 ][ a ] ) ) || fine, EACH = Math.max( 2, Math.round( n.every / step ) );
	const look = ( i: number ): Vec => { const u = i / last * ( out.length - 1 ), k = Math.min( out.length - 2, Math.floor( u ) ), t = u - k; return unit( [ 0, 1, 2 ].map( ( a ) => mix( out[ k ][ a ], out[ k + 1 ][ a ], t ) ) as Vec ); };
	const holes: Vec[] = [], ups: Vec[] = [], sides: Vec[] = [];
	for ( let i = 0; i <= last; i += EACH ) {

		const up = look( i ), a = line[ Math.max( 0, i - 2 ) ], b = line[ Math.min( last, i + 2 ) ], side = unit( cross( up, unit( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] ) ) ), off = n.stray * gauss( rng );
		holes.push( [ 0, 1, 2 ].map( ( e ) => line[ i ][ e ] + side[ e ] * off ) as Vec );
		ups.push( up );
		sides.push( side );

	}
	// the face is drawn in along the thread, and most at the holes
	const R = 3.2 * n.thick, cell = R, near = new Map<string, number[]>(), key = ( p: ArrayLike<number> ) => [ 0, 1, 2 ].map( ( a ) => Math.floor( p[ a ] / cell ) ).join(), put = ( p: Vec, hole: number ) => { const k = key( p ), c = near.get( k ) ?? []; c.push( p[ 0 ], p[ 1 ], p[ 2 ], hole ); near.set( k, c ); };
	for ( let i = 0; i <= last; i ++ ) put( line[ i ], 0 );
	for ( const h of holes ) put( h, 1 );
	for ( const name of on ) touched( mesh, name, ( p ) => {

		let d = Infinity, h = Infinity;
		const X = Math.floor( p.x / cell ), Y = Math.floor( p.y / cell ), Z = Math.floor( p.z / cell );
		for ( let i = - 1; i <= 1; i ++ ) for ( let j = - 1; j <= 1; j ++ ) for ( let k = - 1; k <= 1; k ++ ) {

			const c = near.get( `${ X + i },${ Y + j },${ Z + k }` );
			if ( c ) for ( let q = 0; q < c.length; q += 4 ) { const l = ( p.x - c[ q ] ) ** 2 + ( p.y - c[ q + 1 ] ) ** 2 + ( p.z - c[ q + 2 ] ) ** 2; if ( c[ q + 3 ] ) h = Math.min( h, l ); else d = Math.min( d, l ); }

		}
		if ( d === Infinity && h === Infinity ) return;
		const w = 1.1 * n.thick, along = Math.exp( - d / ( 2 * w * w ) ), hole = Math.exp( - h / ( 1.3 * w * w ) );
		p.lift -= n.sinks * ( 0.6 * along + 0.8 * hole );
		const dark = 1 - 0.22 * along - 0.45 * hole;
		p.r *= dark;
		p.g *= dark;
		p.b *= dark;

	} );
	const skin = mesh.surface( n.thread ), ROWS = 9, COLUMNS = 8, r = n.thick / 2;
	for ( let k = 0; k + 1 < holes.length; k ++ ) {

		if ( n.shows < 0.75 && k % 2 ) continue;
		const first = skin.count, a = holes[ k ], b = holes[ k + 1 ], up = unit( [ 0, 1, 2 ].map( ( e ) => ups[ k ][ e ] + ups[ k + 1 ][ e ] ) as Vec ), t = unit( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] ), side = unit( cross( up, t ) ), over = unit( cross( t, side ) ), own = rng() * 50, light = 0.9 + 0.2 * rng(), aslant = 0.25 * n.thick * gauss( rng );
		// (what lies between the holes is on the face, not on the straight line from one to the other)
		const at = line[ Math.min( last, Math.round( ( k + 0.5 ) * EACH ) ) ], bulge = Math.max( 0, [ 0, 1, 2 ].reduce( ( s, e ) => s + ( at[ e ] - ( a[ e ] + b[ e ] ) / 2 ) * over[ e ], 0 ) );
		for ( let i = 0; i <= ROWS; i ++ ) {

			const f = i / ROWS, g = 0.06 + 0.88 * f, h = Math.sin( Math.PI * f ), rise = - 0.55 * n.sinks + ( 0.75 * r + 0.55 * n.sinks ) * Math.min( 1, 1.5 * h ) + bulge * h - 0.9 * r * ( 1 - Math.min( 1, 3 * h ) ), slope = Math.cos( Math.PI * f );
			for ( let j = 0; j <= COLUMNS; j ++ ) {

				const w = j / COLUMNS * 2 * Math.PI, c = Math.cos( w ), d = Math.sin( w ), twist = 1 + 0.13 * Math.cos( 2 * w - 9 * f * n.every / n.thick * 0.5 ), normal = unit( [ 0, 1, 2 ].map( ( e ) => c * side[ e ] + d * over[ e ] - 0.5 * slope * d * t[ e ] ) as Vec ), shade = light * ( 0.8 + 0.2 * twist + 0.12 * noise3( f * 5 + own, c, d ) );
				skin.vertex( [ 0, 1, 2 ].map( ( e ) => mix( a[ e ], b[ e ], g ) + over[ e ] * rise + side[ e ] * ( r * twist * c + aslant * slope ) + over[ e ] * r * twist * d ) as Vec, normal, 0.5, 0, [ n.colour[ 0 ] * shade, n.colour[ 1 ] * shade, n.colour[ 2 ] * shade, 0.72 ], 0, 0, 0 );

			}

		}
		skin.grid( first, ROWS, COLUMNS );

	}

}
