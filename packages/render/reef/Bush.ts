// A soft bush or a bunch of whips: it parts as a staghorn does ( Thicket.ts ), its branches drawn as
// tubes, with whatever stands along them.
import { mulberry32 } from '../util/noise.ts';
import { type Vec, mix, vary } from '../vegetation/grown/Axis.ts';
import { Colony } from './Colony.ts';
import { type Branching, ageAt, growLines } from './Thicket.ts';
import { type Along, addStrand, setAlong } from './Twigs.ts';

export interface Bush extends Branching {
	form: 'bush';
	surface: string;
	/** metres from a tip over which it is still pale, and the age of its foot */
	pale: number;
	old: number;
	rough: { over: number; share: number };
	set: Along[];
}

export function growBush( t: Bush, seed: number ): Colony {

	const colony = new Colony(), rng = mulberry32( seed ), reach = mix( t.reach[ 0 ], t.reach[ 1 ], rng() ), height = mix( t.height[ 0 ], t.height[ 1 ], rng() ), own = rng(), lines = growLines( t, reach, height, seed, rng ), { tip, grown, over } = t.radius;
	/** how far each branch's foot is from the root, metres */
	const from = lines.map( () => 0 );
	lines.forEach( ( l, k ) => {

		const points: Vec[] = l.points.map( ( p ) => [ ...p ] as Vec ), radii = l.left.map( ( q ) => mix( tip, grown, 1 - Math.exp( - q / over ) ) ), light = vary( rng, 0.07 ), way: number[] = [];
		// (its steps' corners eased; its foot sunk in what it springs from)
		for ( let r = 0; r < 2; r ++ ) for ( let i = 1; i < points.length - 1; i ++ ) points[ i ] = [ 0, 1, 2 ].map( ( c ) => 0.5 * points[ i ][ c ] + 0.25 * ( points[ i - 1 ][ c ] + points[ i + 1 ][ c ] ) ) as Vec;
		if ( l.mother < 0 ) points[ 0 ] = [ 0, 1, 2 ].map( ( c ) => 1.8 * points[ 0 ][ c ] - 0.8 * points[ 1 ][ c ] ) as Vec;
		points.forEach( ( p, i ) => way.push( i === 0 ? l.mother < 0 ? 0 : from[ k ] : way[ i - 1 ] + Math.hypot( p[ 0 ] - points[ i - 1 ][ 0 ], p[ 1 ] - points[ i - 1 ][ 1 ], p[ 2 ] - points[ i - 1 ][ 2 ] ) ) );
		for ( const c of l.children ) from[ c.line ] = way[ c.at ];
		const strand = { points, radii, ages: l.left.map( ( q ) => mix( ageAt( q, t.pale, 1e3, 0 ), t.old, Math.min( 1, q / height ) ** 1.5 ) ), reach: way, light };
		const axis = addStrand( colony, t.surface, strand, height, t.rough, own, own * 70 );
		for ( const s of t.set ) setAlong( colony, s, strand, axis, own, rng );

	} );
	return colony;

}
