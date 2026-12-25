// Many of one kind side by side on one foot: a bunch of tubes, plates one over another, a bed of
// anemones. No two are alike, so each is grown on its own.
//
// Their foot is a low mound of old skeleton or rock with the down on it. They stand on it as close as
// they will, those at its edge leaning out.
import { mulberry32, noise3 } from '../util/noise.ts';
import { type Vec, along, gauss, mix, squareTo, unit } from '../vegetation/grown/Axis.ts';
import { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { Colony, addPart } from './Colony.ts';
import { type Dress, dress } from './Dress.ts';
import { Field } from './Field.ts';
import { type Small, addSmall } from './Small.ts';

export interface Cluster {
	form: 'cluster';
	member: Small;
	/** how close they stand, metres at size 1, and how many there are at most */
	room: number;
	count: number;
	size: Span;
	/** how much smaller those at its edge are, 0 to 1 */
	fades: number;
	/** how far those at its edge lean out, radians, and how loosely each stands */
	splay: number;
	loose: number;
	/** what they stand on: its surface, radius and height, metres, its lumps and the age of its skin */
	mound: { surface: string; radius: Span; height: number; cell: number; lumps: { over: number; high: number }; age: number };
	dress?: Dress[];
}

export function growCluster( t: Cluster, seed: number ): Colony {

	const colony = new Colony(), rng = mulberry32( seed ), own = rng(), n = own * 70, { mound: m } = t, R = mix( m.radius[ 0 ], m.radius[ 1 ], rng() ), H = m.height, sunk = 0.4 * R + 0.01, field = new Field( m.cell, m.cell * 0.8 );
	field.body( [ - R * 1.4, - sunk * 1.1, - R * 1.4 ], [ R * 1.4, H * 1.4 + 0.01, R * 1.4 ], ( x, y, z ) => {

		const wide = R * ( 1 + 0.35 * noise3( x / R * 0.9 + n, 0, z / R * 0.9 ) ), a = Math.hypot( x, z ) / wide, down = y > 0 ? H : sunk, b = y / down, k = Math.hypot( a, b ), g = Math.hypot( a / wide, b / down ) || 1e-6;
		return k * ( k - 1 ) / g + m.lumps.high * noise3( x / m.lumps.over, y / m.lumps.over + n, z / m.lumps.over );

	}, m.lumps.high );
	const hull = field.hull().smooth( 1 ), { position: p, normals } = hull;
	for ( let i = 0; i < hull.count; i ++ ) {

		hull.age[ i ] = Math.max( 0, m.age + 0.06 * noise3( p[ i * 3 ] * 40, p[ i * 3 + 1 ] * 40, p[ i * 3 + 2 ] * 40 + n ) );
		hull.light[ i ] = 1 + 0.12 * noise3( p[ i * 3 ] * 26 + n, p[ i * 3 + 1 ] * 26, p[ i * 3 + 2 ] * 26 );

	}
	hull.write( colony.mesh.surface( m.surface ), { own } );
	for ( const d of t.dress ?? [] ) dress( colony, hull, null, d, own, rng );
	/** how large one that stands at a point grows */
	const grows = ( i: number ) => 1 - t.fades * Math.min( 1, Math.hypot( p[ i * 3 ], p[ i * 3 + 2 ] ) / R ) ** 2, least = t.room * t.size[ 0 ] * ( 1 - t.fades );
	let left = t.count;
	for ( const s of hull.strew( rng, least, ( i ) => normals[ i * 3 + 1 ] > 0.12 ? t.room * ( t.size[ 0 ] + t.size[ 1 ] ) / 2 * grows( i ) : 0, 14 ) ) {

		if ( left -- <= 0 ) break;
		const q = Math.min( 1, Math.hypot( s.p[ 0 ], s.p[ 2 ] ) / R ), a = Math.atan2( s.p[ 2 ], s.p[ 0 ] ), lean = t.splay * q, x: Vec = unit( [ Math.sin( lean ) * Math.cos( a ) + t.loose * gauss( rng ), Math.cos( lean ), Math.sin( lean ) * Math.sin( a ) + t.loose * gauss( rng ) ] ), one = new GrownMesh();
		addSmall( one, t.member, rng );
		addPart( colony.mesh, one, along( s.p, x, - 0.004 ), x, squareTo( [ gauss( rng ), gauss( rng ), gauss( rng ) ], x ), mix( t.size[ 0 ], t.size[ 1 ], rng() ** 1.2 ) * grows( s.at ) );

	}
	return colony;

}
