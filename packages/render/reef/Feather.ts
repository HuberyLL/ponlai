// Arms like feathers: feather stars that hold on to the reef by their claws, sea lilies on their stalks.
//
// An arm is a line of growth with a row of fine side arms to either hand, each leaning toward the
// tip and raised a little over the arm, so that together they are a trough open to the water.
import type { Rng } from '../util/noise.ts';
import { type Bend, type Vec, along, axisAt, cross, gauss, growAxis, mix, unit, vary } from '../vegetation/grown/Axis.ts';
import { type GrownMesh, gridNormals } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { type Arm, addArm } from './Arms.ts';
import { LIKE_SKIN } from './Colony.ts';

export interface Feather {
	/** the surfaces of the arm itself and of its side arms */
	arm: string;
	side: string;
	/** metres: how long, and how thick at the foot and at the tip */
	length: Span;
	thick: readonly [ number, number ];
	bend: Bend;
	/** its side arms: how many pairs, how long the longest are and how thick at the foot, metres; how far they lean to the tip and how high they are raised over the arm, radians; how far they curl */
	pairs: number;
	long: number;
	fine: number;
	open: number;
	raised: number;
	curl: number;
	/** pale bands along the arm: how many, and how much younger they are */
	bands?: { count: number; age: number };
	steps: number;
}

export interface Feathers {
	/** the cup they stand on: its surface, its radius and height, metres */
	body: string;
	radius: number;
	high: number;
	/** how many, and how far they lean out: the innermost and the outermost, radians */
	count: Span;
	out: Span;
	feather: Feather;
	/** what holds it: claws under the cup, or a stalk with joints ( how long, how thick, metres, and how far from one joint to the next ) */
	claws?: Arm & { surface: string; count: number; out: Span };
	stalk?: { surface: string; long: Span; thick: number; joints: number; bend: Bend };
}

/** One arm from its foot the way `toward`, its open side the way `face`. */
export function addFeather( mesh: GrownMesh, f: Feather, foot: Readonly<Vec>, toward: Readonly<Vec>, face: Readonly<Vec>, size: number, light: number, own: number, reach: number, rng: Rng ): void {

	const long = mix( f.length[ 0 ], f.length[ 1 ], rng() ) * size, axis = growAxis( foot, toward, face, long, f.steps, f.bend, rng ), arm = mesh.surface( f.arm ), side = mesh.surface( f.side ), first = arm.count, round = 7, phase = rng(), n = rng() * 6.283;
	const younger = ( u: number ) => f.bands ? - f.bands.age * Math.max( 0, Math.min( 1, 0.5 + 2.5 * Math.sin( 6.283 * f.bands.count * u + n ) ) ) : 0, thick = ( u: number ) => mix( f.thick[ 0 ], f.thick[ 1 ], u ** 0.75 ) * size;
	for ( let i = 0; i <= f.steps + 1; i ++ ) {

		const k = Math.min( i, f.steps ), u = k / f.steps, m = cross( axis.t[ k ], axis.n[ k ] ), r = i > f.steps ? 0 : thick( u ) * ( i % 2 ? 1.08 : 0.94 );
		for ( let j = 0; j <= round; j ++ ) {

			const a = ( j % round ) / round * 6.283185, way = unit( [ axis.n[ k ][ 0 ] * Math.cos( a ) + m[ 0 ] * Math.sin( a ), axis.n[ k ][ 1 ] * Math.cos( a ) + m[ 1 ] * Math.sin( a ), axis.n[ k ][ 2 ] * Math.cos( a ) + m[ 2 ] * Math.sin( a ) ] );
			arm.vertex( along( along( axis.p[ k ], way, r ), axis.t[ k ], i > f.steps ? thick( 1 ) * 2 : 0 ), way, j / round, u, [ Math.max( 0, LIKE_SKIN + mix( 0.12, - 0.15, u ) + younger( u ) ), light, 0, own ], reach + u * long, u, phase );

		}

	}
	arm.grid( first, f.steps + 1, round );
	const parts = 5, sides = 3;
	for ( let i = 0; i < f.pairs * 2; i ++ ) {

		const hand = i % 2 ? 1 : - 1, u = Math.max( 0, Math.min( 0.995, ( Math.floor( i / 2 ) + 0.5 + 0.25 * hand + 0.15 * gauss( rng ) ) / f.pairs ) ), { p, t, n: up } = axisAt( axis, u ), m = cross( t, up );
		// (short by the cup, longest at a third of the way, dwindling at the tip)
		const l = f.long * size * Math.min( 1, 0.35 + 3 * u ) * ( 1 - u ** 3.2 * 0.85 ) * vary( rng, 0.09 ), open = f.open + 0.1 * gauss( rng ), raised = f.raised + 0.12 * gauss( rng );
		let way = unit( [ 0, 1, 2 ].map( ( k ) => hand * m[ k ] * Math.cos( open ) * Math.cos( raised ) + t[ k ] * Math.sin( open ) + up[ k ] * Math.cos( open ) * Math.sin( raised ) ) as Vec ), q = along( p, way, thick( u ) * 0.7 );
		const start = side.count, r = f.fine * size * ( 1 - 0.4 * u );
		for ( let k = 0; k <= parts; k ++ ) {

			const v = k / parts, a = cross( way, up ), b = cross( way, a ), w = k === parts ? 0.12 : 1 - 0.5 * v;
			for ( let j = 0; j <= sides; j ++ ) {

				const g = ( j % sides ) / sides * 6.283185, out = unit( [ a[ 0 ] * Math.cos( g ) + b[ 0 ] * Math.sin( g ), a[ 1 ] * Math.cos( g ) + b[ 1 ] * Math.sin( g ), a[ 2 ] * Math.cos( g ) + b[ 2 ] * Math.sin( g ) ] );
				side.vertex( along( q, out, r * w ), out, j / sides, v, [ Math.max( 0, LIKE_SKIN + 0.12 - 0.44 * v ** 2.2 - 0.08 * u + younger( u ) ), light * mix( 0.82, 1.08, v ), 0, own ], reach + u * long + v * l, Math.min( 1, u + 0.25 * v ), phase );

			}
			// (it bends on toward the tip and up)
			way = unit( [ way[ 0 ] + f.curl / parts * ( 0.7 * t[ 0 ] + 0.5 * up[ 0 ] ) + 0.05 * gauss( rng ), way[ 1 ] + f.curl / parts * ( 0.7 * t[ 1 ] + 0.5 * up[ 1 ] ) + 0.05 * gauss( rng ), way[ 2 ] + f.curl / parts * ( 0.7 * t[ 2 ] + 0.5 * up[ 2 ] ) + 0.05 * gauss( rng ) ] );
			q = along( q, way, l / parts );

		}
		side.grid( start, parts, sides );

	}

}

/** One, standing along x. */
export function addFeathers( mesh: GrownMesh, t: Feathers, rng: Rng ): void {

	const own = rng(), light = vary( rng, 0.07 ), count = Math.round( mix( t.count[ 0 ], t.count[ 1 ], rng() ) ), spin = rng() * 6.283, body = mesh.surface( t.body );
	let at: Vec = [ 0, 0, 0 ], up: Vec = [ 1, 0, 0 ], reach = 0;
	if ( t.stalk ) {

		// a column of small drums, a wider one at every joint
		const { stalk } = t, long = mix( stalk.long[ 0 ], stalk.long[ 1 ], rng() ), steps = Math.round( long / stalk.joints ) * 4, axis = growAxis( [ - 0.04, 0, 0 ], [ 1, 0.08 * gauss( rng ), 0.08 * gauss( rng ) ], [ 0, 1, 0 ], long + 0.04, steps, stalk.bend, rng ), out = mesh.surface( stalk.surface ), first = out.count, round = 12;
		const points: Vec[] = [];
		for ( let i = 0; i <= steps; i ++ ) {

			const m = cross( axis.t[ i ], axis.n[ i ] ), r = stalk.thick * ( 1.25 - 0.35 * i / steps ) * [ 1.22, 1, 0.94, 1 ][ i % 4 ];
			for ( let j = 0; j <= round; j ++ ) {

				const a = ( j % round ) / round * 6.283185;
				points.push( [ 0, 1, 2 ].map( ( k ) => axis.p[ i ][ k ] + r * ( axis.n[ i ][ k ] * Math.cos( a ) + m[ k ] * Math.sin( a ) ) ) as Vec );

			}

		}
		const normals = gridNormals( points, steps, round, true );
		points.forEach( ( p, k ) => {

			const i = Math.floor( k / ( round + 1 ) );
			out.vertex( p, normals[ k ], ( k % ( round + 1 ) ) / round, i / steps, [ LIKE_SKIN + 0.2 * ( 1 - i / steps ) - ( i % 4 === 0 ? 0.12 : 0 ), light, 0, own ], long * i / steps, 0.4 * i / steps, 0 );

		} );
		out.grid( first, steps, round );
		at = axis.p[ steps ];
		up = axis.t[ steps ];
		reach = long;

	}
	const y = unit( cross( up, [ 0.1, 0.3, 1 ] ) ), z = cross( up, y ), around = ( w: number ): Vec => [ 0, 1, 2 ].map( ( k ) => y[ k ] * Math.cos( w ) + z[ k ] * Math.sin( w ) ) as Vec;
	// the cup, five-sided and round-shouldered
	const cup: Vec[] = [], rows = 9, sides = 30;
	for ( let i = 0; i <= rows; i ++ ) for ( let j = 0; j <= sides; j ++ ) {

		const u = i / rows, w = ( j % sides ) / sides * 6.283185, r = t.radius * Math.sin( Math.min( 1, u * 1.25 + 0.12 ) * 1.75 ) * ( 1 + 0.07 * Math.cos( 5 * w ) ) * ( i === rows ? 0 : u > 0.85 ? 0.8 : 1 );
		cup.push( along( along( at, up, ( u - 0.15 ) * t.high ), around( w ), r ) );

	}
	const first = body.count, normals = gridNormals( cup, rows, sides, true );
	cup.forEach( ( p, k ) => body.vertex( p, normals[ k ], 0, 0, [ LIKE_SKIN + 0.1, light, 0, own ], reach, 0, 0 ) );
	body.grid( first, rows, sides );
	for ( let k = 0; k < count; k ++ ) {

		// (by turns an inner and an outer one)
		const w = spin + ( k + 0.18 * gauss( rng ) ) / count * 6.283185, q = [ 0.95, 0.35, 0.7, 0.1 ][ k % 4 ], lean = mix( t.out[ 0 ], t.out[ 1 ], q ) + 0.1 * gauss( rng ), away = around( w ), toward = unit( [ 0, 1, 2 ].map( ( i ) => up[ i ] * Math.cos( lean ) + away[ i ] * Math.sin( lean ) ) as Vec );
		addFeather( mesh, t.feather, along( along( at, up, t.high * 0.72 ), away, t.radius * 0.75 ), toward, unit( [ 0, 1, 2 ].map( ( i ) => up[ i ] * Math.sin( lean ) - away[ i ] * Math.cos( lean ) ) as Vec ), vary( rng, 0.1 ), light * vary( rng, 0.05 ), own, reach, rng );

	}
	if ( ! t.claws ) return;
	const { claws: c } = t;
	for ( let k = 0; k < c.count; k ++ ) {

		const w = ( k + 0.25 * gauss( rng ) ) / c.count * 6.283185, lean = mix( c.out[ 0 ], c.out[ 1 ], rng() ), away = around( w );
		addArm( mesh.surface( c.surface ), c, along( along( at, up, 0.05 * t.high ), away, t.radius * 0.7 ), unit( [ 0, 1, 2 ].map( ( i ) => up[ i ] * Math.cos( lean ) + away[ i ] * Math.sin( lean ) ) as Vec ), away, vary( rng, 0.12 ), 7, 6, light, own, 0, rng );

	}

}
