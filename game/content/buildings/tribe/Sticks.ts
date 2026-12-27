// Round wood as the first builders put it up: a trunk, a pole or a rod from one place to another, straight as it
// grew or bent on purpose. Whatever is laid is kept as a stick, a line and how thick it is, and that is all the ties
// ask for ( Ties.ts ): neither knows what house it stands in.
import { type Cane, type Log, type StandingLog as Standing, type Structure, type BuildingVec as Vec, growCane, growLog } from '../../../../packages/render/building.ts';
import { noise3 } from '../../../../packages/render/data.ts';
import { Y, from, jog, seenBy } from '../Laying.ts';

/** A round thing as it lies: its middle line, its radius, and where its wood really is once it has grown. */
export interface Stick { line: readonly Vec[]; r: number; standing?: Standing }
/** What a stick is of: a stem as it was cut, or a rod green enough to bend. */
export interface Wood { stem: Log; rod: Cane }

const less = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], long = ( v: Readonly<Vec> ) => Math.hypot( v[ 0 ], v[ 1 ], v[ 2 ] ), dot = ( a: Readonly<Vec>, b: Readonly<Vec> ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ], unit = ( v: Readonly<Vec> ): Vec => { const l = long( v ) || 1; return [ v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l ]; }, cross = ( a: Readonly<Vec>, b: Readonly<Vec> ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const step = ( v: number, by: number ) => Math.round( v / by ) * by, tidy = ( v: number ) => Math.round( v * 1000 ) / 1000;
/** Radii go by a step of their own, so that a house asks for a handful and not for hundreds. */
export const thickness = ( r: number, loose = 1 ) => tidy( Math.max( loose * 0.003, step( r, loose * ( r > 0.08 ? 0.01 : r > 0.03 ? 0.005 : r > 0.012 ? 0.002 : 0.001 ) ) ) );
/** How far a line strays from the straight way between its ends. */
const bowOf = ( line: readonly Vec[] ): number => { const a = line[ 0 ], d = unit( less( line[ line.length - 1 ], a ) ); return Math.max( ...line.map( ( p ) => { const v = less( p, a ), t = dot( v, d ); return long( [ v[ 0 ] - d[ 0 ] * t, v[ 1 ] - d[ 1 ] * t, v[ 2 ] - d[ 2 ] * t ] ); } ) ); };

/** Whether all this is seen from as far as a whole village is. */
export const isLoose = ( s: Structure ) => ( s.bearing.coarse ?? 1 ) > 5;
export interface Put { variants?: number; older?: number; /** its upper side, where that matters */ up?: Vec; /** how far it strays from its line, against how it grew */ straight?: number; /** its length goes by this step, metres */ round?: number; /** which end is just where it was asked for: 0 the foot, 1 the head */ held?: number; step?: number }

/** Lays one stick. A line that bends more than its wood would by itself is a rod bent along it. */
export function stuck( s: Structure, name: string, { stem, rod }: Wood, line: readonly Vec[], radius: number, { variants = 3, older = jog( s, 0.14 ), up, straight = 1, round = 0.1, held = 0.5, step: at = 0 }: Put = {} ): Stick {

	// ( `loose`: in a village seen whole one stick does for all that are nearly its like )
	const r = thickness( radius ), a = line[ 0 ], b = line[ line.length - 1 ], d = less( b, a ), l = long( d ), loose = isLoose( s ) ? 3 : 1, by = round * loose, fine = 0.02 * loose;
	if ( l < 0.04 ) return { line, r };
	if ( line.length === 2 || bowOf( line ) < 0.012 * l ) {

		const mean = ( stem.radius[ 0 ] + stem.radius[ 1 ] ) / 2, k = r / mean, length = tidy( Math.max( by, step( l, by ) ) ), seen = seenBy( s, stem ), most = Math.PI * r / 3.5;
		const own: Log = { ...seen, length, crooked: tidy( stem.crooked * straight * Math.min( 1.3, length / stem.length ) ), radius: [ tidy( stem.radius[ 0 ] * k ), tidy( stem.radius[ 1 ] * k ) ], knots: { ...seen.knots, radius: [ Math.min( stem.knots.radius[ 0 ], 0.35 * r ), Math.min( stem.knots.radius[ 1 ], 0.6 * r ) ] }, fine: [ Math.min( seen.fine[ 0 ], most ), seen.fine[ 1 ] ] };
		const kind = s.kind( name, [ length, r ], variants, ( mesh, seed ) => growLog( mesh, own, seed ), own ), y = up ?? sideways( s, d ), foot = from( a, d, ( l - length ) * held / l );
		s.place( kind, foot, d, y, { older, step: at } );
		// ( nothing is known of its wood where it is only counted )
		const grown = s.about<Standing[ 'grown' ] | null>( kind );
		return { line: [ a, b ], r, standing: grown ? { at: foot, way: unit( d ), up: y, length, grown } : undefined };

	}
	// ( its own shape, along x from its first end, bent toward y: rods bent alike are one kind )
	const x = unit( d ), far = line.reduce( ( m, p ) => { const v = less( p, a ), t = dot( v, x ), o: Vec = [ v[ 0 ] - x[ 0 ] * t, v[ 1 ] - x[ 1 ] * t, v[ 2 ] - x[ 2 ] * t ]; return long( o ) > long( m ) ? o : m; }, [ 0, 0, 0 ] as Vec ), y = unit( far ), z = cross( x, y ), every = Math.max( 1, Math.floor( line.length / 14 ) );
	const own = line.filter( ( _, i ) => i % every === 0 || i === line.length - 1 ).map( ( p ): Vec => { const v = less( p, a ); return [ step( dot( v, x ), fine ), step( dot( v, y ), fine ), step( dot( v, z ), fine ) ]; } ), n = seenBy( s, rod );
	const key = own.flat().reduce( ( h, v ) => ( h * 31 + Math.round( v * 50 ) ) % 1000003, 7 );
	s.place( s.kind( name, [ key, own.length, r ], variants, ( mesh, seed ) => {

		const stray = 0.35 * r + 0.004;
		growCane( mesh, { ...n, columns: r < 0.02 ? Math.min( n.columns, 7 ) : n.columns }, own.map( ( p, i ): Vec => [ p[ 0 ], p[ 1 ] + stray * noise3( i * 0.7, seed % 89, 1.3 ), p[ 2 ] + 2 * stray * noise3( i * 0.6, seed % 97, 7.7 ) ] ), r, seed );

	}, { ...n, line: own } ), a, x, y, { older, step: at } );
	return { line, r };

}
/** Some way square to a stick: its bends lie every which way. */
function sideways( s: Structure, d: Readonly<Vec> ): Vec {

	const t = unit( d ), a = Math.abs( t[ 1 ] ) > 0.9 ? [ 1, 0, 0 ] as Vec : Y, u = unit( cross( t, a ) ), v = cross( t, u ), w = 2 * Math.PI * s.rng();
	return [ 0, 1, 2 ].map( ( k ) => u[ k ] * Math.cos( w ) + v[ k ] * Math.sin( w ) ) as Vec;

}
