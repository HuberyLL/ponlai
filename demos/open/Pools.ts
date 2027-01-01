// A row of pools on the small land, each of another liquid ( packages/world/water/Liquids.ts ): it stands on a terrace, falls over its edge and stands again, so
// one picture shows a liquid lying, running and falling. `world.html?world=pools&land=lava,milk`; without `land` the first five there are.
import { POURED } from '../../packages/world/data.ts';
import { LIQUIDS, type Plain } from '../../packages/world/index.ts';

/** how far apart the pools' middles are, metres: whole texels of the map of liquids ( POURED to the land's side ), for one ends where the next begins */
const APART = 64;
/** how high the terrace lies over the ground before it, and where its edge is: from here to there it goes down, metres south of the middle */
const TERRACE = 8, EDGE = [ - 11, - 8 ] as const;
/** of the pool on the terrace and of that at its foot: how far south its middle lies, how wide it is from that, and how deep, metres */
const POOLS = [ [ - 34, 17, 3.2 ], [ 14, 20, 3.6 ] ] as const;
/** how far the water lies under its rim, metres, and half as wide as the stream between them */
const UNDER = 0.4, STREAM = 2.6;
/** how high all of it lies over the small land, whose sea it is not to touch, metres */
const OVER = 5;
const MOST = 5;

const smooth = ( a: number, b: number, v: number ): number => { const t = Math.min( Math.max( ( v - a ) / ( b - a ), 0 ), 1 ); return t * t * ( 3 - 2 * t ); };

export function pools( asked: string | null, size: number ): Plain {

	const names = ( asked?.split( ',' ) ?? Object.keys( LIQUIDS ) ).slice( 0, MOST ), ground = 2, level = ground + OVER, first = - ( names.length - 1 ) / 2, middle = ( k: number ): number => ( Math.round( first ) + k ) * APART + APART / 2;
	const plotOf = ( x: number ): number => Math.min( Math.max( Math.floor( x / APART ) - Math.round( first ), 0 ), names.length - 1 );
	const high = ( x: number, z: number ): number => {

		const k = plotOf( x ), u = x - middle( k ), ragged = ( 1.6 * Math.sin( 0.31 * x + 2 * k ) + 0.8 * Math.sin( 0.83 * x + 0.4 * z ) ) * smooth( 4, 12, Math.abs( u ) ), end = Math.max( Math.abs( x - ( middle( 0 ) + middle( names.length - 1 ) ) / 2 ) - names.length * APART / 2, 0 );
		const up = ( 1 - smooth( EDGE[ 0 ] + ragged, EDGE[ 1 ] + ragged, z ) ) * smooth( - 100, - 70, z ) * ( 1 - smooth( 0, 40, end ) );
		let own = ground + OVER * ( 1 - smooth( 190, 245, Math.hypot( x, z ) ) ) + TERRACE * up + 0.25 * Math.sin( 0.21 * x + 0.13 * z ) * Math.sin( 0.17 * z - 0.09 * x );
		// ( the stream has cut its bed through the edge )
		own -= 0.9 * ( 1 - smooth( 0.5 * STREAM, 1.5 * STREAM, Math.abs( u + 0.8 * Math.sin( 0.3 * z ) ) ) ) * smooth( - 26, - 20, z ) * ( 1 - smooth( - 9, - 5, z ) );
		for ( const [ south, wide, deep ] of POOLS ) {

			const a = Math.atan2( z - south, u ), r = Math.hypot( u, z - south ) / ( wide * ( 1 + 0.1 * Math.sin( 3 * a + k ) + 0.05 * Math.sin( 7 * a + 2 * k ) ) );
			own -= deep * ( 1 - smooth( 0.35, 1.12, r ) );

		}
		return own;

	};
	const rivers = names.flatMap( ( _, k ) => {

		const x = middle( k ), top = level + TERRACE - UNDER, foot = level - UNDER, at = ( z: number, y: number, half: number ): number[] => [ x, y, z, half ];
		return [
			...POOLS.flatMap( ( [ south, wide ], q ) => { const y = q ? foot : top; return [ x, y, south, wide + 4, x + 1, y, south, wide + 4 ]; } ),
			...at( - 20, top - 0.02, STREAM ), ...at( EDGE[ 0 ], top - 0.15, STREAM ), ...at( EDGE[ 0 ], top - 0.15, STREAM ), ...at( EDGE[ 1 ] + 0.5, foot + 0.1, STREAM ), ...at( EDGE[ 1 ] + 0.5, foot + 0.1, STREAM ), ...at( - 2, foot + 0.02, STREAM ),
		];

	} );
	const cell = size / POURED, lie = Uint8Array.from( { length: names.length * POURED * POURED }, ( _, k ) => plotOf( ( ( k % POURED ) + 0.5 ) * cell - size / 2 ) === Math.floor( k / ( POURED * POURED ) ) ? 255 : 0 );
	return { level: ground, reach: 250, high, rivers: Float32Array.from( rivers ), waters: { sea: [], land: names, lie } };

}
