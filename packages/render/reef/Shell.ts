// Shells large enough to stand in a sea floor: a giant clam agape with its patterned flesh between
// its valves, a scallop's fan half sunk in the sand.
//
// A valve is a surface that grew at its rim: folds run out over it from the hinge, wider the further
// out, and every rim it had is still on it as a ring.
import { mulberry32, noise3, smoothstep } from '../util/noise.ts';
import { type Vec, gauss, mix } from '../vegetation/grown/Axis.ts';
import { gridNormals } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { Colony } from './Colony.ts';
import { type Dress, dress } from './Dress.ts';
import { Hull } from './Hull.ts';
import { windings } from './Pattern.ts';

export interface Scallop {
	form: 'scallop';
	surface: string;
	/** across, metres; how far it bulges, as a share of that; how thick its rim is, metres */
	wide: Span;
	bulge: number;
	thick: number;
	/** its ribs: how many, how high, as a share of its width, and how unevenly they lie, as a share of the room one takes */
	ribs: { count: number; high: number; uneven: number };
	/** how much of its rim has broken out, 0 to 1 */
	chipped: number;
	/** the rims it had: how many, and how high each stands over the next, metres */
	rings: { count: number; high: number };
	/** how far it leans back from upright, radians, and how much of it is in the sand, as a share of its height */
	lean: Span;
	sunk: number;
	dress?: Dress[];
}

/** A grid of points as a hull, its columns side by side, wound so that it faces the way the columns' direction crosses the rows'. */
function gridHull( points: readonly Vec[], rows: number, columns: number, age: readonly number[], light: readonly number[] ): Hull {

	const position = new Float32Array( points.length * 3 ), index = new Uint32Array( rows * columns * 6 ), m = columns + 1;
	points.forEach( ( p, i ) => position.set( p, i * 3 ) );
	for ( let i = 0, o = 0; i < rows; i ++ ) for ( let j = 0; j < columns; j ++ ) {

		const a = i * m + j;
		for ( const v of [ a, a + 1, a + m + 1, a, a + m + 1, a + m ] ) index[ o ++ ] = v;

	}
	return new Hull( position, index, Float32Array.from( age ), Float32Array.from( light ) );

}

export function growScallop( t: Scallop, seed: number ): Colony {

	const colony = new Colony(), rng = mulberry32( seed ), own = rng(), n = own * 60, wide = mix( t.wide[ 0 ], t.wide[ 1 ], rng() ), lean = mix( t.lean[ 0 ], t.lean[ 1 ], rng() ), roll = 0.2 * gauss( rng ), half = 1.08, rows = 90, columns = t.ribs.count * 10, r = wide / 2;
	const place = ( [ x, y, z ]: Readonly<Vec> ): Vec => {

		// (rolled about its own axis, leaned back, sunk)
		const a = x * Math.cos( roll ) - z * Math.sin( roll ), b = x * Math.sin( roll ) + z * Math.cos( roll );
		return [ b, a * Math.cos( lean ) + y * Math.sin( lean ) - t.sunk * wide, y * Math.cos( lean ) - a * Math.sin( lean ) ];

	};
	/** the outer side at a share of the way from the hinge to the rim, and an angle: up, out, across; and how high on a rib it lies, 0 to 1 */
	const outer = ( q: number, a: number ): { p: Vec; rib: number; ring: number } => {

		const f = a / half, count = t.ribs.count / 2, rib = Math.abs( Math.cos( Math.PI * ( count * ( f + 1 ) + t.ribs.uneven * ( noise3( f * count * 0.6 + n, 0, 0 ) + 0.25 * noise3( f * count + n, q * 6, 0 ) ) ) ) ) ** 0.7;
		const R = 2 * r * Math.cos( a ) * ( 1 + 0.05 * ( rib - 0.5 ) * smoothstep( 0.7, 1, q ) ) * ( 1 + 0.03 * noise3( a * 5 + n, 0, 0 ) - 0.12 * t.chipped * smoothstep( 0.25, 0.6, noise3( a * 7, n, 3 ) + 0.3 * noise3( a * 31 + n, 0, 0 ) ) );
		const arch = q < 0.45 ? 1 - ( 1 - q / 0.45 ) ** 2 : 1 - 0.78 * ( ( q - 0.45 ) / 0.55 ) ** 2, grown = q ** 1.35 * t.rings.count + 0.35 * noise3( a * 3 + n, q * 5, 0 ) - 0.1 * rib, ring = grown - Math.floor( grown );
		return { p: [ q * R * Math.cos( a ), t.bulge * wide * arch * ( 1 - 0.8 * f * f ) + t.ribs.high * wide * q ** 0.8 * ( rib - 0.5 ) + t.rings.high * ring * ( 0.4 + 0.6 * q ), q * R * Math.sin( a ) ], rib, ring };

	};
	const points: Vec[] = [], age: number[] = [], light: number[] = [];
	// (up the outside, round the rim, down the inside)
	for ( let i = 0; i <= 2 * rows + 2; i ++ ) for ( let j = 0; j <= columns; j ++ ) {

		const back = i > rows, q = Math.min( 1, Math.max( 0.004, ( back ? 2 * rows + 2 - i : i ) / rows ) ), a = ( 2 * j / columns - 1 ) * half, { p, rib, ring } = outer( q, a ), thin = t.thick * ( back ? i === rows + 1 ? 0.6 : 1 : 0 );
		points.push( place( [ p[ 0 ] - ( back ? 0.0015 : 0 ), p[ 1 ] - thin, p[ 2 ] ] ) );
		const worn = noise3( p[ 0 ] * 14 + n, p[ 1 ] * 14, p[ 2 ] * 14 ) + 0.5 * noise3( p[ 0 ] * 40, p[ 1 ] * 40, p[ 2 ] * 40 + n );
		age.push( back ? 0.12 : Math.max( 0.02, 0.7 - 0.42 * rib - 0.14 * q ** 4 + 0.2 * smoothstep( 0.22, 0.02, ring ) + 0.12 * worn + 0.4 * smoothstep( 0.4, 0, q ) + 0.4 * smoothstep( 0.18, 0.42, worn ) ) );
		light.push( back ? 0.9 : 0.9 + 0.12 * rib );

	}
	const hull = gridHull( points, 2 * rows + 2, columns, age, light );
	hull.write( colony.mesh.surface( t.surface ), { own } );
	for ( const hand of [ 1, - 1 ] ) {

		// its ears, one to either side of the hinge
		const ear: Vec[] = [], ages: number[] = [], m = 14;
		for ( let i = 0; i <= m; i ++ ) for ( let j = 0; j <= m; j ++ ) {

			const s = j / m, v = i / m, z = s * 0.23 * wide, x = ( 1 - v ) * z * 0.56;
			ear.push( place( [ x - 0.004, 0.012 * wide * ( 1 + Math.cos( 9 * v ) * 0.4 ) * ( 1 - s * 0.6 ) + 0.02 * wide * ( 1 - s ), hand * z * ( 1 + 0.04 * Math.sin( 7 * v ) ) ] ) );
			ages.push( 0.6 + 0.12 * Math.cos( 9 * v ) );

		}
		const flap = gridHull( hand > 0 ? ear : ear.map( ( _, k ) => ear[ Math.floor( k / ( m + 1 ) ) * ( m + 1 ) + m - k % ( m + 1 ) ] ), m, m, ages, ages.map( () => 0.95 ) );
		flap.write( colony.mesh.surface( t.surface ), { own } );

	}
	for ( const d of t.dress ?? [] ) dress( colony, hull, null, d, own, rng );
	return colony;

}

export interface Clam {
	form: 'clam';
	shell: string;
	flesh: string;
	/** from end to end, metres; its height, and how far each valve bulges, as shares of that */
	long: Span;
	high: number;
	bulge: number;
	/** its folds: how many, how far the two rims swing from side to side with them and up and down, and how far it gapes: shares of its length */
	folds: number;
	wavy: number;
	teeth: number;
	gape: number;
	/** the scales that stand on its folds: how many one above another, and how far out, as a share of its length */
	scales: { count: number; high: number };
	/** the flesh: how far it hangs out over the rims and how its edge is ruffled, shares of its length; how far it is from one line of its pattern to the next, metres */
	out: number;
	ruffles: { count: number; high: number };
	wave: number;
	sunk: number;
	dress?: Dress[];
}

export function growClam( t: Clam, seed: number ): Colony {

	const colony = new Colony(), rng = mulberry32( seed ), own = rng(), n = own * 60, L = mix( t.long[ 0 ], t.long[ 1 ], rng() ), H = t.high * L, phase = rng() * 6.283, tilt = 0.12 * gauss( rng );
	const place = ( [ x, y, z ]: Readonly<Vec> ): Vec => [ z, x * Math.cos( tilt ) - y * Math.sin( tilt ) - t.sunk * H, y * Math.cos( tilt ) + x * Math.sin( tilt ) ];
	const ends = ( s: number ) => Math.sin( Math.PI * Math.max( 0, Math.min( 1, s ) ) ) ** 0.55, wave = ( s: number ) => Math.sin( 6.283 * t.folds * ( s - 0.5 + 0.02 * noise3( s * 4 + n, 0, 0 ) ) + phase ) * ends( s );
	/** a rim's place at a share of the length: up, and across, for the valve on one side */
	const rim = ( s: number, side: number ): readonly [ number, number ] => [ H * Math.sin( Math.PI * ( 0.06 + 0.88 * s ) ) ** 0.5 + t.teeth * L * side * wave( s ), L * ( side * t.gape / 2 * ends( s ) + t.wavy * wave( s ) ) ];
	for ( const side of [ 1, - 1 ] ) {

		const rows = 84, lip = 5, inside = 14, columns = 300, points: Vec[] = [], age: number[] = [], light: number[] = [], all = rows + lip + inside;
		for ( let i = 0; i <= all; i ++ ) for ( let j = 0; j <= columns; j ++ ) {

			const s = side > 0 ? j / columns : 1 - j / columns, v = i <= rows ? i / rows : i <= rows + lip ? 1 : 1 - 0.3 * ( i - rows - lip ) / inside, [ up, across ] = rim( s, side ), w = side * wave( s );
			const stage = v * t.scales.count + 0.5 * noise3( s * 9 + n, v * 3, side ), step = stage - Math.floor( stage ), crest = Math.max( 0, w ) ** 1.3 * smoothstep( 0.18, 0.5, v ), scale = t.scales.high * L * crest * step ** 2.2 + 0.0045 * L * step * v + 0.002 * L * noise3( s * 60, v * 14 + n, side );
			let y = across * v ** 1.25 + side * ( t.bulge * L * Math.sin( Math.PI * v ** 0.72 ) * ( 0.35 + 0.65 * ends( s ) ) + 0.04 * L * w * Math.sin( Math.PI * v ** 0.8 ) + scale );
			const thick = 0.02 * L;
			let x = up * v ** 0.9;
			if ( i > rows && i <= rows + lip ) {

				const a = Math.PI * ( i - rows ) / lip;
				x += 0.45 * thick * Math.sin( a );
				y -= side * thick * ( 0.5 - 0.5 * Math.cos( a ) );

			} else if ( i > rows + lip ) y = across * v ** 1.25 + side * ( t.bulge * L * Math.sin( Math.PI * v ** 0.72 ) * ( 0.35 + 0.65 * ends( s ) ) * 0.9 - thick );
			points.push( place( [ x, y, L * ( s - 0.5 ) * mix( 0.4, 1, v ** 0.6 ) ] ) );
			const worn = noise3( s * 11 + n, v * 6, side ) + 0.5 * noise3( s * 40, v * 20 + n, side );
			age.push( i > rows + lip ? 0.1 : i > rows ? 0.03 : Math.max( 0.02, 0.86 - 0.62 * smoothstep( 0.15, 0.95, v + 0.2 * worn ) - 0.12 * step ** 3 + 0.1 * ( 1 - Math.min( 1, crest + 0.4 ) ) ) );
			light.push( i > rows ? 1 : 0.92 + 0.1 * step );

		}
		const hull = gridHull( points, all, columns, age, light );
		hull.write( colony.mesh.surface( t.shell ), { own } );
		for ( const d of t.dress ?? [] ) dress( colony, hull, null, d, own, rng );

	}
	// the flesh, in one piece from edge to edge, open where the water goes in and where it comes out
	const rows = 480, columns = 160, points: Vec[] = [], within: number[] = [], edge = 0.56, chimney = 0.73 + 0.03 * gauss( rng );
	for ( let i = 0; i <= rows; i ++ ) for ( let j = 0; j <= columns; j ++ ) {

		const s = mix( 0.035, 0.965, i / rows ), q = 2 * j / columns - 1, side = Math.sign( q ) || 1, a = Math.abs( q ), e = Math.max( 0, ( a - edge ) / ( 1 - edge ) ), k = Math.min( 1, a / edge ), [ upA, acrossA ] = rim( s, 1 ), [ upB, acrossB ] = rim( s, - 1 ), t1 = 0.5 + 0.5 * side * k;
		const end = smoothstep( 0, 0.06, Math.min( s, 1 - s ) - 0.03 ), out = t.out * L * end * ( 1 + 0.35 * noise3( s * 14 + n, side * 3, 0 ) );
		const ruffle = t.ruffles.high * L * e ** 1.3 * end * ( Math.sin( 6.283 * t.ruffles.count * s + 2.2 * noise3( s * 6, n, side ) + side ) + 0.5 * Math.sin( 14.5 * t.ruffles.count * s + n ) );
		let x = mix( upB, upA, t1 ) + 0.012 * L + 0.045 * L * end * ( 1 - k * k ) + 0.006 * L * noise3( s * 26 + n, q * 5, 0 ) - 0.85 * out * e ** 2.2 + 0.022 * L * Math.sin( Math.min( 1, e * 1.6 ) * Math.PI ) + ruffle;
		const y = mix( acrossB, acrossA, t1 ) + side * out * Math.sin( Math.min( 1, e ) * 1.5708 ) * 0.95 + 0.4 * side * ruffle * e, z = L * ( s - 0.5 );
		// (the long slit it breathes in by, its lips puckered; the chimney it breathes out by)
		const open = smoothstep( 0.27, 0.34, s ) * smoothstep( 0.62, 0.54, s ), slit = open * Math.exp( - ( ( q / 0.085 ) ** 2 ) ), d = Math.hypot( ( s - chimney ) * L, q * edge * t.gape * L * 0.8 ) / L, pit = Math.exp( - ( ( d / 0.011 ) ** 2 ) );
		x += - 0.07 * L * slit + 0.016 * L * open * Math.exp( - ( ( ( a - 0.17 ) / 0.07 ) ** 2 ) ) * ( 1 + 0.4 * Math.sin( 190 * s ) ) + 0.05 * L * Math.exp( - ( ( d / 0.024 ) ** 2 ) ) - 0.11 * L * pit;
		points.push( place( [ x, y, z ] ) );
		within.push( Math.min( 1, slit * 1.1 + pit ) );

	}
	// (its pattern finds itself, as a shell's does: bright lines that wind and break over a dark ground, a row of dark eyes along the edge)
	const flesh = colony.mesh.surface( t.flesh ), first = flesh.count, normals = gridNormals( points, rows, columns ), none = points.map( () => 1 ), lines = windings( gridHull( points, rows, columns, none, none ), t.wave, - 0.22, rng, 22 );
	points.forEach( ( p, k ) => {

		const s = Math.floor( k / ( columns + 1 ) ) / rows, q = 2 * ( k % ( columns + 1 ) ) / columns - 1, a = Math.abs( q ), blot = noise3( s * 7 + n, q * 2, 5 ), clear = 0.62 + 0.38 * smoothstep( - 0.35, 0.3, noise3( s * 9, q * 2.6 + n, 2 ) ), rimmed = smoothstep( 0.94, 0.98, a ), eye = Math.exp( - ( ( ( a - 0.9 ) / 0.022 ) ** 2 ) ) * smoothstep( 0.3, 0.75, Math.sin( 6.283 * 62 * s + 2 * noise3( s * 30, n, 0 ) ) );
		flesh.vertex( p, normals[ k ], 0, 0, [ Math.max( 0, Math.min( 0.97, mix( 0.6, mix( 0.6, 0.2, clear ), smoothstep( - 0.45, 0.6, lines[ k ] ) ) + 0.14 * blot - 0.4 * rimmed + 0.35 * eye + 0.5 * within[ k ] ) ), mix( 1, 0.1, within[ k ] ), 1.6 * noise3( s * 4 + n, q * 1.5, 9 ), own ], p[ 1 ], 0.3 * Math.max( 0, a - edge ) / ( 1 - edge ), 0 );

	} );
	flesh.grid( first, rows, columns );
	return colony;

}
