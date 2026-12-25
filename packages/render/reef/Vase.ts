// A hollow body of revolution that grows on rock: a sponge's cup, tube or urn, a coral's tall ringed
// tube. It has a wall with an outer and an inner side, a lip between them, and ribs or rings down it.
import { type Rng, noise3 } from '../util/noise.ts';
import { type Vec, along, cross, gauss, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import { GrownMesh, gridNormals } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { type Arm, addArm } from './Arms.ts';
import { LIKE_SKIN, addPart } from './Colony.ts';

export interface Vase {
	surface: string;
	/** metres, from the foot to the lip */
	high: Span;
	/** its outline from the foot up: how far up ( 0 to 1 ) and how wide there, as a share of its height */
	outline: readonly ( readonly [ number, number ] )[];
	/** how thick its wall is under the lip, and how deep its hollow, as shares of its lip's radius and of its height */
	wall: number;
	deep: number;
	/** ribs that run up it, and rings round it: how many, and how high, as a share of its width */
	ribs?: { count: number; high: number };
	rings?: { count: number; high: number };
	/** points that stand in rows up its ribs: how many one above another, and how high, as a share of its width */
	points?: { count: number; high: number };
	/** knobs and dents: how many round it, and how high, as a share of its width */
	uneven: { count: number; high: number };
	/** how far it leans and bends, radians */
	bend: number;
	rows: number;
	sides: number;
	/** arms round its mouth: how many in a ring and how many rings, and how far out they lean, radians */
	crown?: Arm & { surface: string; count: number; rings: number; out: Span };
	/** a second mouth: how far up its side, how large against the first, and how far it leans out, radians */
	spout?: { up: number; size: number; lean: number };
	/** how much younger its lip is than its side, how much older its hollow, and how much darker the hollow's floor */
	lip: number;
	hollow: number;
	dark: number;
}

function smooth( list: readonly ( readonly [ number, number ] )[], u: number ): number {

	let i = 0;
	while ( i < list.length - 2 && u > list[ i + 1 ][ 0 ] ) i ++;
	const a = list[ i ], b = list[ i + 1 ], t = Math.max( 0, Math.min( 1, ( u - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] ) ) );
	return mix( a[ 1 ], b[ 1 ], t * t * ( 3 - 2 * t ) );

}

/** One, standing along x. */
export function addVase( mesh: GrownMesh, v: Vase, rng: Rng, size = 1 ): void {

	const out = mesh.surface( v.surface ), first = out.count, high = mix( v.high[ 0 ], v.high[ 1 ], rng() ) * size, inner = Math.max( 3, Math.round( v.rows * v.deep * 0.7 ) ), rows = v.rows + 3 + inner, n = rng() * 60, own = rng(), light = vary( rng, 0.08 );
	const line: { p: Vec; t: Vec; n: Vec }[] = [], side: Vec = squareTo( [ 0, gauss( rng ), gauss( rng ) ], [ 1, 0, 0 ] ), lean = v.bend * gauss( rng ), steps = 16;
	let p: Vec = [ - 0.04 * high, 0, 0 ], t: Vec = unit( along( [ 1, 0, 0 ], side, - 0.5 * lean ) );
	for ( let i = 0; i <= steps; i ++ ) {

		line.push( { p, t, n: squareTo( side, t ) } );
		p = along( p, t, 1.04 * high / steps );
		t = unit( along( t, side, 1.5 * lean / steps ) );

	}
	const points: Vec[] = [], tones: [ number, number ][] = [], ends = v.outline[ v.outline.length - 1 ][ 1 ], wall = v.wall * ends;
	/** where up it a row lies, how far in from its outer side, and how far on the way down its hollow */
	const row = ( i: number ): [ number, number, number ] => i <= v.rows ? [ i / v.rows, 0, 0 ] : i <= v.rows + 3 ? [ 1 + 0.35 * wall * [ 0.7, 1, 0.6 ][ i - v.rows - 1 ], [ 0.2, 0.55, 0.9 ][ i - v.rows - 1 ], 0 ] : [ 1 - v.deep * ( i - v.rows - 3 ) / inner, 1, ( i - v.rows - 3 ) / inner ];
	for ( let i = 0; i <= rows; i ++ ) {

		const [ u, within, down ] = row( i ), at = Math.max( 0, Math.min( steps - 0.001, ( u * high + 0.04 * high ) / ( 1.04 * high ) * steps ) ), k = Math.floor( at ), f = at - k, a = line[ k ], b = line[ k + 1 ], q = along( along( a.p, along( b.p, a.p, - 1 ), f ), a.t, Math.max( 0, u - 1 ) * high ), m = cross( a.t, a.n );
		const wide = Math.max( 0, smooth( v.outline, Math.min( 1, u ) ) - within * wall ) * ( i === rows ? 0 : 1 );
		for ( let j = 0; j <= v.sides; j ++ ) {

			const w = ( j % v.sides ) / v.sides * 6.283, c = Math.cos( w ), s = Math.sin( w ), h = v.uneven.count / 6.283;
			let r = wide * ( 1 + v.uneven.high * ( noise3( c * h + n, s * h, u * h * 1.6 ) + 0.5 * noise3( c * h * 2.3, s * h * 2.3 + n, u * h * 3.5 ) ) );
			if ( v.ribs ) r *= 1 + v.ribs.high * ( within > 0 ? 0.5 : 1 ) * ( Math.abs( Math.cos( w * v.ribs.count / 2 + 0.3 * noise3( u * 3, n, w ) ) ) - 0.5 );
			if ( v.ribs && v.points && within === 0 ) {

				// (each rib's rows at a height of their own)
				const k = Math.round( w * v.ribs.count / 6.283 ) % v.ribs.count, up = 0.5 + 0.5 * Math.cos( 6.283 * ( v.points.count * u + 7.13 * k * k % 1 + 0.5 * noise3( k * 1.7, u * 6, n ) ) );
				r *= 1 + v.points.high * Math.cos( w * v.ribs.count / 2 ) ** 4 * up ** 2.5 * ( 0.7 + 0.6 * noise3( k * 2.3 + n, u * 11, 0 ) );

			}
			if ( v.rings && within === 0 ) r *= 1 + v.rings.high * Math.sin( 6.283 * v.rings.count * u + 0.6 * noise3( c * 1.3 + n, s * 1.3, u * 3 ) );
			points.push( along( along( q, a.n, c * r * high ), m, s * r * high ) );
			const ribbed = v.ribs && within === 0 ? 0.08 * ( 0.5 - Math.abs( Math.cos( w * v.ribs.count / 2 ) ) ) : 0, near = Math.exp( - ( 1 - Math.min( 1, u ) ) / 0.07 );
			tones.push( [ LIKE_SKIN + ribbed + ( down > 0 ? mix( - v.lip, v.hollow, Math.min( 1, down * 3 ) ) : within > 0 ? - v.lip : mix( 0.2 * ( 1 - u ) ** 2, - v.lip, near ) ), light * mix( 1, v.dark, Math.min( 1, down * 1.5 ) ) ] );

		}

	}
	const normals = gridNormals( points, rows, v.sides, true );
	points.forEach( ( q, k ) => out.vertex( q, normals[ k ], ( k % ( v.sides + 1 ) ) / v.sides, Math.floor( k / ( v.sides + 1 ) ) / rows, [ Math.max( 0, tones[ k ][ 0 ] ), tones[ k ][ 1 ], 0, own ], q[ 0 ], Math.max( 0, q[ 0 ] / high ) * 0.25, 0 ) );
	out.grid( first, rows, v.sides );
	if ( v.spout ) {

		const one = new GrownMesh(), { up, size: s, lean: a } = v.spout, { p: at, t: d, n: away } = line[ Math.round( up * steps ) ], x = unit( along( [ d[ 0 ] * Math.cos( a ), d[ 1 ] * Math.cos( a ), d[ 2 ] * Math.cos( a ) ], away, Math.sin( a ) ) );
		addVase( one, { ...v, spout: undefined, high: [ high * s, high * s ], bend: 0.2 }, rng );
		addPart( mesh, one, at, x, squareTo( [ 0, 1, 0 ], x ), 1 );

	}
	if ( ! v.crown ) return;
	const { crown: c } = v, arms = mesh.surface( c.surface ), end = line[ steps - 1 ], m = cross( end.t, end.n ), at = along( end.p, end.t, 0.06 * high );
	for ( let ring = 0; ring < c.rings; ring ++ ) for ( let k = 0; k < c.count; k ++ ) {

		const w = ( k + 0.5 * ring + 0.2 * gauss( rng ) ) / c.count * 6.283, away = unit( along( [ end.n[ 0 ] * Math.cos( w ), end.n[ 1 ] * Math.cos( w ), end.n[ 2 ] * Math.cos( w ) ], m, Math.sin( w ) ) ), r = high * ( ends - wall * ( 0.35 + 0.55 * ring / Math.max( 1, c.rings - 1 ) ) ), lean = mix( c.out[ 1 ], c.out[ 0 ], c.rings > 1 ? ring / ( c.rings - 1 ) : 0.5 ) + 0.12 * gauss( rng );
		addArm( arms, c, along( at, away, r ), unit( along( [ end.t[ 0 ] * Math.cos( lean ), end.t[ 1 ] * Math.cos( lean ), end.t[ 2 ] * Math.cos( lean ) ], away, Math.sin( lean ) ) ), along( end.t, away, - 0.5 ), size * vary( rng, 0.12 ), 6, 8, light * vary( rng, 0.06 ), own, high, rng );

	}

}
