// What has been laid as one is moved as one: a house set down in its street, one whose long walls swell. The way
// it is laid knows nothing of it; each piece is asked where it is now when it is put in its place.
import type { Bearing, MadeVec as Vec } from '../../../packages/render/making.ts';
import { type Swelling, swollen } from '../../../packages/render/building.ts';
import { fromFoot, sizeOf } from './Aged.ts';
import { from } from './Laying.ts';

/** Turned about the upright by so many radians, from x toward - z, and then moved. */
export function setDown( bearing: Bearing, by: Readonly<Vec>, turn = 0 ): Bearing {

	const c = Math.cos( turn ), d = Math.sin( turn ), way = ( [ x, y, z ]: Vec ): Vec => [ x * c + z * d, y, z * c - x * d ], { fate } = bearing;
	return { ...bearing, fate: ( line, part ) => { const [ x, y, z ] = way( line.at ), now = { ...line, at: [ x + by[ 0 ], y + by[ 1 ], z + by[ 2 ] ] as Vec, x: way( line.x ), y: way( line.y ) }; return fate ? fate( now, part ) : now; } };

}

/** In a house whose long walls swell. What reaches across it is as much longer as it has to be. */
export function swelled( bearing: Bearing, swells: Swelling ): Bearing {

	const { fate } = bearing, to = ( p: Vec ) => swollen( swells, p );
	return { ...bearing, fate: ( line, part ) => {

		const size = Math.hypot( ...line.x ), long = Math.max( 0.1, sizeOf( part )[ 0 ] * size ), foot = fromFoot( part ), u = line.x.map( ( v ) => v / size ) as Vec, a = to( foot ? line.at : from( line.at, u, - long / 2 ) ), b = to( from( line.at, u, foot ? long : long / 2 ) ), d: Vec = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], l = Math.hypot( ...d ), grown = long > 1.2 ? Math.max( 1, l / long ) : 1;
		const up = to( from( line.at, line.y, 0.05 / size ) ), low = to( line.at ), y = [ 0, 1, 2 ].map( ( k ) => up[ k ] - low[ k ] ) as Vec, k = ( y[ 0 ] * d[ 0 ] + y[ 1 ] * d[ 1 ] + y[ 2 ] * d[ 2 ] ) / ( l * l ), e = [ 0, 1, 2 ].map( ( i ) => y[ i ] - k * d[ i ] ) as Vec, high = Math.hypot( ...e ) || 1;
		const now = { ...line, at: foot ? a : long > 1.2 ? [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ] as Vec : low, x: d.map( ( v ) => v / l * size * grown ) as Vec, y: e.map( ( v ) => v / high * size * grown ) as Vec };
		return fate ? fate( now, part ) : now;

	} };

}
