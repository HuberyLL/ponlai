// The small weeds of a reef: ruffled brown fans, chains of green discs, feathers of the tiny animals
// that look like ferns. Each stands along x and is set out many times.
import { type Rng, noise3 } from '../util/noise.ts';
import { type Vec, along, cross, gauss, growAxis, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import { type GrownMesh, gridNormals } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { LIKE_SKIN } from './Colony.ts';

/** Fans that grow from one foot, each a thin sheet with a wavy rim and bands across it. */
export interface Fans {
	surface: string;
	count: Span;
	/** metres: from the foot to the rim */
	reach: Span;
	/** how far round a fan runs, radians, and how far it leans out from its foot's axis */
	sector: Span;
	lean: Span;
	/** how strongly it is cupped, how many waves its rim has and how high they are, as a share of its reach */
	cupped: number;
	waves: { count: number; high: number };
	/** paler bands across it: how many, and how much younger they are */
	bands: { count: number; age: number };
	rows: number;
	columns: number;
}

export function addFans( mesh: GrownMesh, t: Fans, rng: Rng ): void {

	const out = mesh.surface( t.surface ), count = Math.round( mix( t.count[ 0 ], t.count[ 1 ], rng() ) ), spin = rng() * 6.283;
	for ( let f = 0; f < count; f ++ ) {

		const a = spin + f * 2.39996 + 0.4 * gauss( rng ), side: Vec = [ 0, Math.cos( a ), Math.sin( a ) ], lean = mix( t.lean[ 0 ], t.lean[ 1 ], ( f + 0.5 ) / count ) + 0.12 * gauss( rng ), reach = mix( t.reach[ 0 ], t.reach[ 1 ], rng() ), sector = mix( t.sector[ 0 ], t.sector[ 1 ], rng() ), n = rng() * 40, own = rng(), light = vary( rng, 0.1 );
		// (the way it runs out, across it, and off its upper side)
		const u = unit( [ Math.cos( lean ), side[ 1 ] * Math.sin( lean ), side[ 2 ] * Math.sin( lean ) ] ), v = unit( [ 0.15 * gauss( rng ), - side[ 2 ], side[ 1 ] ] ), w = unit( cross( v, u ) ), foot: Vec = [ - 0.06 * reach, side[ 1 ] * 0.1 * reach, side[ 2 ] * 0.1 * reach ], points: Vec[] = [];
		for ( let i = 0; i <= t.rows; i ++ ) for ( let j = 0; j <= t.columns; j ++ ) {

			const k = i / t.rows, q = ( j / t.columns - 0.5 ) * sector, r = reach * k * ( 1 + 0.16 * noise3( q * 2.2 + n, 0, 0 ) - 0.12 * ( 2 * q / sector ) ** 4 ), wave = t.waves.high * reach * k ** 1.7 * ( Math.sin( t.waves.count * q + n ) + 0.5 * Math.sin( 2.3 * t.waves.count * q + 2 * n ) );
			const h = wave - t.cupped * reach * ( k * k * 0.5 + 0.35 * k * Math.sin( q ) ** 2 );
			points.push( along( along( along( foot, u, r * Math.cos( q ) ), v, r * Math.sin( q ) ), w, h ) );

		}
		const normals = gridNormals( points, t.rows, t.columns ), first = out.count;
		points.forEach( ( p, k ) => {

			const i = Math.floor( k / ( t.columns + 1 ) ), u = i / t.rows, band = Math.max( 0, Math.sin( 6.283 * t.bands.count * u + 0.6 * noise3( ( k % ( t.columns + 1 ) ) * 0.4, n, 0 ) ) ) ** 3;
			out.vertex( p, normals[ k ], ( k % ( t.columns + 1 ) ) / t.columns, u, [ LIKE_SKIN + 0.2 * ( 1 - u ) - 0.3 * u ** 6 - t.bands.age * band * u, light * mix( 0.7, 1.05, u ), 0, own ], u * reach, u, own );

		} );
		out.grid( first, t.rows, t.columns );

	}

}

/** Stalks of flat green discs, one growing from the rim of another. */
export interface Chain {
	surface: string;
	/** how many stalks rise from the foot, and how many discs one has */
	stalks: Span;
	discs: Span;
	/** metres: a disc's width; its height and its thickness against that */
	width: number;
	tall: number;
	thick: number;
	/** how often a disc bears two, and how far the next one turns from it, radians */
	forks: number;
	turn: number;
	lean: number;
	sides: number;
}

export function addChain( mesh: GrownMesh, t: Chain, rng: Rng ): void {

	const out = mesh.surface( t.surface ), section: readonly ( readonly [ number, number ] )[] = [ [ 0, 1 ], [ 0.62, 0.98 ], [ 0.93, 0.55 ], [ 1, 0 ] ];
	const disc = ( foot: Vec, up: Vec, face: Vec, left: number, u: number ) => {

		const w = t.width * vary( rng, 0.16 ) * ( 0.75 + 0.35 * u ), h = w * t.tall, side = cross( up, face ), middle = along( foot, up, h * 0.5 ), own = rng(), light = vary( rng, 0.1 );
		for ( const s of [ 1, - 1 ] ) {

			// (each side a shallow dome, from its middle out to the rim)
			const first = out.count, rows = section.length - 1, points: Vec[] = [], rim: number[] = [];
			for ( let i = 0; i <= rows; i ++ ) for ( let j = 0; j <= t.sides; j ++ ) {

				const [ r, d ] = section[ i ], a = ( j % t.sides ) / t.sides * 6.283 * s, lobed = 1 + 0.1 * Math.cos( 3 * a ) * r;
				points.push( along( along( along( middle, side, r * lobed * w * 0.5 * Math.sin( a ) ), up, r * h * 0.5 * Math.cos( a ) ), face, s * d * w * t.thick * 0.5 ) );
				rim.push( r );

			}
			const normals = gridNormals( points, rows, t.sides, true );
			points.forEach( ( p, k ) => out.vertex( p, normals[ k ], 0, 0, [ LIKE_SKIN + 0.12 - 0.35 * u - 0.12 * rim[ k ] ** 6, light, 0, own ], foot[ 0 ], u, own ) );
			out.grid( first, rows, t.sides );

		}
		if ( left <= 0 ) return;
		const top = along( foot, up, h * 0.93 ), many = rng() < t.forks ? 2 : 1;
		for ( let k = 0; k < many; k ++ ) {

			const tip = many === 2 ? ( k ? 0.62 : - 0.62 ) : 0, next = unit( along( along( along( up, side, tip + t.turn * gauss( rng ) ), face, 0.8 * t.turn * gauss( rng ) ), [ 1, 0, 0 ], 0.12 ) );
			disc( top, next, squareTo( along( face, side, 0.5 * gauss( rng ) ), next ), left - 1, u + ( 1 - u ) / ( left + 1 ) );

		}

	};
	const stalks = Math.round( mix( t.stalks[ 0 ], t.stalks[ 1 ], rng() ) );
	for ( let i = 0; i < stalks; i ++ ) {

		const a = i * 2.39996 + rng(), q = Math.sqrt( ( i + 0.5 ) / stalks ), lean = t.lean * q, d = unit( [ Math.cos( lean ), Math.cos( a ) * Math.sin( lean ), Math.sin( a ) * Math.sin( lean ) ] );
		disc( [ - 0.1 * t.width, 0.5 * t.width * q * Math.cos( a ), 0.5 * t.width * q * Math.sin( a ) ], d, squareTo( [ gauss( rng ), gauss( rng ), gauss( rng ) ], d ), Math.round( mix( t.discs[ 0 ], t.discs[ 1 ], rng() ) ), 0 );

	}

}

/** Feathers: a stem with two rows of fine branches in one plane. */
export interface Plumes {
	surface: string;
	count: Span;
	/** metres: the stem's length and its thickness; its branches' length as a share of the stem's, and from one to the next */
	long: Span;
	thick: number;
	branch: number;
	room: number;
	lean: number;
	bend: number;
}

export function addPlumes( mesh: GrownMesh, t: Plumes, rng: Rng ): void {

	const out = mesh.surface( t.surface ), count = Math.round( mix( t.count[ 0 ], t.count[ 1 ], rng() ) );
	const thread = ( points: readonly Vec[], face: Readonly<Vec>, r0: number, r1: number, u0: number, u1: number, light: number, own: number ) => {

		const first = out.count, steps = points.length - 1;
		points.forEach( ( p, i ) => {

			const u = i / steps, d = unit( along( points[ Math.min( steps, i + 1 ) ], points[ Math.max( 0, i - 1 ) ], - 1 ) ), n = squareTo( face, d ), b = cross( d, n ), r = mix( r0, r1, u ), at = mix( u0, u1, u );
			for ( let j = 0; j <= 3; j ++ ) {

				const a = ( j % 3 ) / 3 * 6.283, q: Vec = [ n[ 0 ] * Math.cos( a ) + b[ 0 ] * Math.sin( a ), n[ 1 ] * Math.cos( a ) + b[ 1 ] * Math.sin( a ), n[ 2 ] * Math.cos( a ) + b[ 2 ] * Math.sin( a ) ];
				out.vertex( along( p, q, r ), q, j / 3, u, [ LIKE_SKIN + 0.2 - 0.45 * at, light, 0, own ], p[ 0 ], at, own );

			}

		} );
		out.grid( first, steps, 3 );

	};
	for ( let i = 0; i < count; i ++ ) {

		const a = i * 2.39996 + rng() * 2, q = Math.sqrt( ( i + 0.3 ) / count ), lean = t.lean * q, long = mix( t.long[ 0 ], t.long[ 1 ], rng() ), axis = growAxis( [ - 0.02 * long, 0.03 * long * Math.cos( a ), 0.03 * long * Math.sin( a ) ], [ Math.cos( lean ), Math.cos( a ) * Math.sin( lean ), Math.sin( a ) * Math.sin( lean ) ], [ gauss( rng ), gauss( rng ), gauss( rng ) ], long, 9, { arc: t.bend, wander: 0.15 }, rng ), own = rng(), light = vary( rng, 0.1 );
		thread( axis.p, axis.n[ 0 ], t.thick / 2, t.thick / 4, 0, 1, light, own );
		const rows = Math.floor( long * 0.86 / t.room );
		for ( let k = 0; k < rows; k ++ ) for ( const s of [ 1, - 1 ] ) {

			const u = 0.14 + 0.86 * ( k + 0.5 * ( s > 0 ? 1 : 0 ) ) / rows, at = Math.min( 8.999, u * 9 ), j = Math.floor( at ), p = along( axis.p[ j ], along( axis.p[ j + 1 ], axis.p[ j ], - 1 ), at - j ), d = axis.t[ j ], side = cross( d, axis.n[ j ] ), far = long * t.branch * Math.sin( Math.PI * Math.min( 1, u * 0.9 + 0.12 ) ) ** 0.7 * vary( rng, 0.08 );
			const w1 = unit( along( [ d[ 0 ] * 0.55, d[ 1 ] * 0.55, d[ 2 ] * 0.55 ], side, s ) ), w2 = unit( along( [ d[ 0 ] * 0.95, d[ 1 ] * 0.95, d[ 2 ] * 0.95 ], side, s ) ), m = along( p, w1, far * 0.5 );
			thread( [ p, m, along( along( m, w2, far * 0.5 ), axis.n[ j ], 0.08 * far ) ], axis.n[ j ], t.thick * 0.3, t.thick * 0.14, u * 0.7, 0.6 + 0.4 * u, light, own );

		}

	}

}
