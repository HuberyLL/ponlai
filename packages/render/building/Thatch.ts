// A thatched slope: poles up the roof, laths across them, and grass hung on the laths from the eave
// up, each course over the one below.
//
// A tuft hangs by its butts and lies on those beneath it, so it is less steep than the roof, by as
// much as the thatch is thick; what one sees of it is only the last hand's breadth of its tips, and
// where they end is a step down to the course below. At the eave every course that reaches so far is
// cut off along one line, and there the whole thickness shows, grass end by grass end. The laths give
// between the poles, and the grass with them.
//
// The method asks for the eave's line, the way up and how far it goes. It places a few dozen tufts
// some hundreds of times.
import { noise3 } from '../util/noise.ts';
import { type Vec, along, cross, gauss, squareTo, turn, unit, vary } from '../vegetation/grown/Axis.ts';
import type { Structure } from '../making/Build.ts';
import { type Bundle, growBundle } from '../making/Bundle.ts';
import { type Lashing, type Standing, between, crossingOf, evenLog, tieCrossing } from '../making/Lashing.ts';
import { type Grown, type Log, growLog } from '../making/Log.ts';

export interface Thatch {
	/** the poles that run up the slope and how far apart they stand, metres */
	pole: Log;
	poles: number;
	/** the laths across them, and how far apart: a course of grass hangs on every one */
	lath: Log;
	laths: number;
	tie: Lashing;
	/** a tuft of grass, and how far apart two of them hang on a lath */
	tuft: Bundle;
	apart: number;
	/** the thin rod that presses each course down, tied through it to the poles, and how far below the lath it lies, metres */
	rod: Log;
	pressed: number;
	/** how thick the whole comes to lie, metres */
	thick: number;
	/** how far the grass reaches out over the lowest lath */
	reach: number;
	/** how far the laths give between two poles, and how uneven the whole lies, metres */
	sag: number;
	uneven: number;
	/** how far two tufts of a course differ in where they hang, metres, in their direction, radians, and in age */
	strays: number;
	askew: number;
	aged: number;
	/** how many different tufts there are of each length that was cut at the eave; of those left whole there are four times as many */
	variants: number;
}

export interface Slope {
	/** the two ends of the eave's line, at the height of the poles' middle */
	eave: readonly [ Vec, Vec ];
	/** the way up the slope */
	up: Vec;
	/** how far up the poles go, and how far up the grass, metres */
	length: number;
	covered?: number;
}

/** The lengths tufts are cut to at the eave go by this step, metres. */
const CUTS = 0.04;

export function thatch( s: Structure, roof: Thatch, { eave: [ a, b ], up, length, covered = length }: Slope ): void {

	const { rng } = s, x = unit( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] ), wide = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ), v = squareTo( up, x ), over = cross( x, v ), n: Vec = over[ 1 ] < 0 ? [ - over[ 0 ], - over[ 1 ], - over[ 2 ] ] : over;
	/** a place on the slope: along the eave, up from it, and out from the poles' middle */
	const at = ( u: number, w: number, h: number ): Vec => along( along( along( a, x, u ), v, w ), n, h ), flipped = ( d: Vec ): Vec => [ - d[ 0 ], - d[ 1 ], - d[ 2 ] ];
	const own = rng() * 100, R = roof.pole.radius[ 0 ], r = roof.lath.radius[ 0 ], bays = Math.max( 1, Math.round( wide / roof.poles ) ), bay = wide / bays, down = flipped( v );

	/** puts up one of the logs the rest hangs on: its crooked way lies in the slope */
	const lay = ( part: string, log: Log, long: number, foot: Vec, way: Vec, step: number ): Standing => {

		const kind = s.kind( part, [ long ], 6, ( mesh, seed ) => growLog( mesh, { ...log, length: long }, seed ) );
		s.place( kind, foot, way, n, { step } );
		return { at: foot, way, up: n, length: long, grown: s.about<Grown>( kind ) };

	};

	// the poles, thick end up or down as they came to hand
	const poles = Array.from( { length: bays + 1 }, ( _, i ) => {

		const flip = rng() < 0.5;
		return lay( 'pole', roof.pole, length, at( i * bay + 0.012 * gauss( rng ), ( flip ? length : 0 ) + 0.03 * gauss( rng ), 0 ), unit( along( flip ? down : v, x, 0.008 * gauss( rng ) ) ), 0 );

	} );
	// the laths, tied to every pole
	const rows = Math.floor( ( length - roof.reach ) / roof.laths ), beyond = 0.12;
	for ( let k = 0; k <= rows; k ++ ) {

		const w = roof.reach + k * roof.laths + 0.006 * gauss( rng ), flip = rng() < 0.5, lath = lay( 'lath', roof.lath, wide + 2 * beyond, at( flip ? wide + beyond : - beyond, w, R + r ), flip ? flipped( x ) : x, 1 );
		for ( const pole of poles ) {

			const [ p, q ] = crossingOf( pole, lath ), knot = s.kind( 'tie', [ R, r ], 5, ( mesh, seed ) => tieCrossing( mesh, roof.tie, [ evenLog( [ - 0.4, - R, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ], 0.8, R ), evenLog( [ 0, r, - 0.4 ], [ 0, 0, 1 ], [ 0, 1, 0 ], 0.8, r ) ], R, r, [ 0, 0, 1 ], seed ) );
			s.place( knot, between( p, q, R / ( R + r ) ), rng() < 0.5 ? v : down, n, { step: 1 } );

		}

	}

	// the grass, course by course; every tuft leans on those under it
	const whole = roof.tuft.length[ 1 ], lean = Math.asin( Math.min( 0.6, roof.thick / whole ) ), out = unit( along( [ down[ 0 ] * Math.cos( lean ), down[ 1 ] * Math.cos( lean ), down[ 2 ] * Math.cos( lean ) ], n, Math.sin( lean ) ) ), face = squareTo( n, out );
	const count = Math.max( 1, Math.round( wide / roof.apart ) );
	const courses = Math.floor( ( covered - roof.reach ) / roof.laths + 1e-6 );
	for ( let k = 0; k <= courses; k ++ ) for ( let i = 0; i <= count; i ++ ) {

		// (each course begins half a tuft further on, and nobody lays them quite straight)
		const u = ( i + ( k % 2 ? 0.5 : 0 ) + 0.18 * gauss( rng ) ) * wide / count, hung = roof.reach + k * roof.laths + roof.strays * ( 0.6 * gauss( rng ) + 1.6 * noise3( u * 2.3, k * 0.7, own ) ), left = hung / Math.cos( lean );
		if ( u > wide + 0.4 * roof.apart ) continue;
		// (what is longer than the way to the eave was cut off there. The stock holds only so many lengths: the tuft hangs a little higher or lower, where nobody sees it, and still ends near the eave's line)
		const cut = left < whole ? Math.max( CUTS, Math.round( left / CUTS ) * CUTS ) : undefined, w = cut === undefined ? hung : hung + 0.75 * ( cut - left ) * Math.cos( lean );
		const sag = - roof.sag * 0.5 * ( 1 - Math.cos( 2 * Math.PI * u / bay ) ) * vary( rng, 0.1 ) + roof.uneven * ( noise3( u * 1.7, w * 1.4, own + 7 ) + 0.4 * noise3( u * 6, w * 3, own + 17 ) ), h = R + 2 * r + 0.006 + sag;
		const hangs = roof.tuft.hangs * ( cut === undefined ? 1 : cut / whole );
		const kind = s.kind( 'tuft', cut === undefined ? [] : [ cut ], cut === undefined ? 4 * roof.variants : roof.variants, ( mesh, seed ) => growBundle( mesh, { ...roof.tuft, hangs, ...( cut === undefined ? {} : { cut } ) }, seed ) );
		const way = unit( along( turn( out, n, roof.askew * ( 0.8 * gauss( rng ) + 1.2 * noise3( u * 3, w * 3, own + 27 ) ) ), n, 0.018 * gauss( rng ) ) );
		s.place( kind, at( u, w, h ), way, turn( face, out, 0.12 * gauss( rng ) ), { step: 2 + k, older: roof.aged * ( 0.7 * gauss( rng ) + 1.5 * noise3( u * 1.4, w * 1.1, own + 37 ) ), size: vary( rng, cut === undefined ? 0.03 : 0.008 ) } );

	}

	// the rods over them; the next course presses each but the last down into the grass and hides it
	const thin = roof.rod.radius[ 0 ], lies = 2 * roof.tuft.held[ 1 ] + 0.35 * thin;
	for ( let k = 0; k <= courses; k ++ ) {

		const w = roof.reach + k * roof.laths - roof.pressed + 0.01 * gauss( rng ), h = R + 2 * r + lies + roof.pressed * Math.tan( lean ) - ( k < courses ? 0.02 : 0 ), flip = rng() < 0.5;
		if ( w < 0.05 ) continue;
		const rod = lay( 'rod', roof.rod, wide + 0.1, at( flip ? wide + 0.05 : - 0.05, w, h ), flip ? flipped( x ) : x, 2 + k );
		for ( const pole of poles ) {

			const [ , q ] = crossingOf( pole, rod ), knot = s.kind( 'rod-tie', [ R, thin ], 4, ( mesh, seed ) => tieCrossing( mesh, roof.tie, [ evenLog( [ - 0.4, - 0.6 * R, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ], 0.8, 0.6 * R ), evenLog( [ 0, thin, - 0.4 ], [ 0, 0, 1 ], [ 0, 1, 0 ], 0.8, thin ) ], 0.6 * R, thin, [ 0, 0, 1 ], seed ) );
			s.place( knot, along( q, n, - thin ), rng() < 0.5 ? v : down, n, { step: 2 + k } );

		}

	}

}
