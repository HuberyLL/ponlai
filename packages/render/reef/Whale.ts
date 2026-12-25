// The skeleton of a great whale with baleen, as bones for a reef to grow over ( Bones.ts ).
//
// It lies on its belly, as it came down. The ribs stand in the sand like the posts of a hall and still
// carry the back; before them the neck comes down to the skull, whose long flat beak rests with its
// tip in the sand, a lower jaw to either side of it; behind them the spine sinks until the sand has
// it. Some ribs have come down or broken off, some vertebrae have rolled away.
//
// Its measures are a blue whale's: the vertebrae, the ribs, the shoulder blade and the flipper after
// Omura, Ichihara and Kasuya, Osteology of pygmy blue whale ( 1970 ), the skull's outline too, with the
// lengths of an adult of the larger kind.
import { type Rng, mulberry32, noise3, smoothstep } from '../util/noise.ts';
import { type Vec, along, cross, gauss, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import { type Bone, type Lying, type Piece, type Pose, type Station, type Stretch, blade, bonesForm, bow, broken, curve, drawn, drum, frame, from, laid, lump, most, posed } from './Bones.ts';

export interface Whale {
	/** from the tip of its jaws to the end of its tail, metres */
	long: number;
	/** the share of its ribs that has come down, and the share of the others that has broken */
	fallen: number;
	broken: number;
	/** how far its vertebrae have slipped out of line, 0 to 1, and how many lie apart from the rest */
	slipped: number;
	strewn: number;
	/** over how much one bone flows into the next where they touch, metres */
	touch: number;
}

const UP: Readonly<Vec> = [ 0, 1, 0 ], SIDES = [ - 1, 1 ] as const;

// Vertebrae by their number from the skull: 7 in the neck, 15 that bear ribs, 14 over the loins, 27 in the tail.
const CHEST = 7, LOINS = 22, TAIL = 36, LAST = 62;
/** Of some of them: the breadth over the side blades, the height to the tip of the spine, the breadth, height and length of the body, metres, in an animal of 18.6 m. */
const SPINE = [
	[ 0, 0.755, 0.414, 0.389, 0.291, 0.112 ], [ 1, 1.065, 0.467, 0.373, 0.209, 0.106 ], [ 2, 0.99, 0.353, 0.345, 0.204, 0.073 ], [ 4, 0.95, 0.41, 0.321, 0.24, 0.085 ], [ 6, 0.958, 0.39, 0.318, 0.245, 0.096 ],
	[ 7, 0.985, 0.542, 0.318, 0.243, 0.107 ], [ 10, 0.97, 0.635, 0.313, 0.242, 0.164 ], [ 13, 1.03, 0.725, 0.316, 0.246, 0.199 ], [ 16, 1.125, 0.78, 0.319, 0.252, 0.227 ], [ 21, 1.21, 0.815, 0.342, 0.252, 0.241 ],
	[ 26, 1.195, 0.88, 0.339, 0.289, 0.262 ], [ 30, 1.13, 0.905, 0.34, 0.302, 0.27 ], [ 35, 0.89, 0.9, 0.356, 0.318, 0.279 ], [ 38, 0.73, 0.825, 0.358, 0.324, 0.272 ], [ 40, 0.655, 0.74, 0.359, 0.327, 0.269 ],
	[ 43, 0.515, 0.56, 0.365, 0.333, 0.267 ], [ 46, 0.38, 0.435, 0.338, 0.321, 0.253 ], [ 49, 0.31, 0.36, 0.291, 0.301, 0.228 ], [ 51, 0.262, 0.306, 0.261, 0.262, 0.153 ], [ 52, 0.23, 0.258, 0.228, 0.216, 0.113 ],
	[ 54, 0.189, 0.189, 0.189, 0.173, 0.085 ], [ 58, 0.102, 0.106, 0.102, 0.1, 0.056 ], [ 62, 0.043, 0.027, 0.043, 0.027, 0.025 ],
] as const;
const column = ( k: number ) => curve( SPINE.map( ( row ) => [ row[ 0 ], row[ k ] ] as const ) ), ACROSS = column( 1 ), TALL = column( 2 ), WIDE = column( 3 ), HIGH = column( 4 ), LONG = column( 5 );
/** the canal of the cord, its breadth and height, metres */
const CANAL = curve( [ [ 0, 0.123 ], [ 7, 0.134 ], [ 9, 0.19 ], [ 13, 0.132 ], [ 16, 0.098 ], [ 21, 0.085 ], [ 36, 0.075 ], [ 41, 0.051 ], [ 46, 0.024 ], [ 50, 0.015 ] ] ), VAULT = curve( [ [ 0, 0.13 ], [ 7, 0.093 ], [ 11, 0.13 ], [ 13, 0.1 ], [ 21, 0.112 ], [ 26, 0.1 ], [ 36, 0.08 ], [ 41, 0.067 ], [ 45, 0.022 ], [ 48, 0.004 ] ] );
/** how far the spines lean back, radians, and how broad their tips are, half and against the body's length */
const LEAN = curve( [ [ 0, 0 ], [ 7, 0.1 ], [ 13, 0.17 ], [ 18, 0.3 ], [ 22, 0.48 ], [ 36, 0.56 ], [ 44, 0.62 ] ] ), TIP = curve( [ [ 0, 0.3 ], [ 7, 0.24 ], [ 9, 0.28 ], [ 13, 0.41 ], [ 17, 0.43 ], [ 21, 0.37 ], [ 36, 0.36 ], [ 44, 0.3 ] ] );
/** how high on the body the side blades stand, against half its height, how far they droop and how far they reach forward, radians */
const FOOT = curve( [ [ 7, 1.3 ], [ 12, 1.05 ], [ 17, 0.75 ], [ 21, 0.25 ], [ 26, 0 ], [ 40, - 0.1 ] ] ), DROOP = curve( [ [ 7, 0.42 ], [ 12, 0.16 ], [ 17, 0.04 ], [ 21, 0.05 ], [ 30, 0.13 ], [ 44, 0.2 ] ] ), SWEEP = curve( [ [ 7, 0.3 ], [ 12, 0.08 ], [ 21, 0 ], [ 36, 0.14 ] ] );
/** how high over the sand its back lies in an animal of 25 m, metres */
const BACK = curve( [ [ 0, 0.95 ], [ 3, 1.2 ], [ 6, 1.5 ], [ 7, 1.64 ], [ 9, 2.05 ], [ 11, 2.36 ], [ 13, 2.42 ], [ 15, 2.32 ], [ 18, 1.95 ], [ 21, 1.5 ], [ 24, 1 ], [ 27, 0.56 ], [ 30, 0.34 ], [ 34, 0.25 ], [ 42, 0.22 ], [ 50, 0.15 ], [ 56, 0.06 ], [ 62, 0.01 ] ] );
/** The ribs of an animal of 22.9 m from the first to the last: end to end, metres, and that against their length along the curve. */
const RIB = curve( [ 1.75, 1.78, 2.13, 2.24, 2.41, 2.39, 2.39, 2.29, 2.24, 2.22, 2.15, 2.07, 1.99, 1.89, 1.79 ].map( ( v, i ) => [ i, v ] as const ) ), BENT = curve( [ [ 0, 0.84 ], [ 1, 0.89 ], [ 3, 0.86 ], [ 5, 0.83 ], [ 8, 0.82 ], [ 11, 0.875 ], [ 14, 0.95 ] ] );

/** A vertebra, its middle at the origin, its axis along x toward the head, its spine up along y; `k` and `l`: how much broader and longer than those measured. `ends`: where its ribs hang. */
function vertebra( i: number, k: number, l: number, rng: Rng ): { bone: Bone; high: number; ends: Vec[] } {

	const wide = WIDE( i ) * k / 2, high = HIGH( i ) * k / 2, half = LONG( i ) * l / 2, across = ACROSS( i ) * k / 2, tall = TALL( i ) * k, cord = CANAL( i ) * k / 2, vault = VAULT( i ) * k, q = k / 1.34, neck = i < CHEST, pieces: Piece[] = [ drum( half, wide, high, neck ? 0.06 : 0.19 ) ], ends: Vec[] = [];
	const some = ( list: number[], by: number ) => list.map( ( v ) => v * by * vary( rng, 0.06 ) ), roof = high + vault;
	// (the arch: a wall to either side of the cord, a round opening left between one vertebra and the next)
	if ( vault > 0.02 ) for ( const s of SIDES ) pieces.push( bow( drawn( [
		{ at: [ 0.1 * half, 0.8 * high, s * ( cord + 0.03 * q ) ], wide: 0.62 * half, thick: 0.034 * q, face: [ 0, 0, s ] },
		{ at: [ 0.08 * half, high + 0.5 * vault, s * ( cord + 0.014 * q ) ], wide: 0.5 * half, thick: 0.025 * q, face: [ 0, 0, s ] },
		{ at: [ 0, roof + 0.02 * q, s * 0.012 ], wide: 0.56 * half, thick: 0.03 * q, face: [ 0, 0, s ] },
	], 4 ) ) );
	// (the spine, a tall thin blade; the sea has taken the tip off some)
	const lean = LEAN( i ) + 0.03 * gauss( rng ), spine = ( tall - 2 * high - 0.6 * vault ) / Math.cos( lean ) * ( rng() < 0.12 ? mix( 0.45, 0.8, rng() ) : 1 ), tip = TIP( i ) * 2 * half;
	if ( spine > 0.05 ) pieces.push( posed( blade( {
		long: spine, half: some( [ 0.62 * half, 0.5 * half, mix( 0.5 * half, tip, 0.45 ), 0.94 * tip, tip ], 1 ), middle: some( [ 0, 0.05 * spine, 0.055 * spine, 0.03 * spine, - 0.03 * spine ], 1 ), thick: some( [ 0.044, 0.027, 0.021, 0.021, 0.034 ], q ), crown: 0.03 * q, bend: 0.03 * gauss( rng ),
	} ), frame( [ 0, high + 0.6 * vault, 0 ], [ Math.cos( lean ), Math.sin( lean ), 0 ], [ - Math.sin( lean ), Math.cos( lean ), 0 ] ) ) );
	// (two small wings that reach forward past the spine before it)
	const wing = smoothstep( 11, 20, i ) * ( 1 - smoothstep( 38, 46, i ) );
	if ( wing > 0.1 ) for ( const s of SIDES ) {

		const way = unit( [ 1, 0.62, 0.3 * s ] );
		pieces.push( posed( blade( { long: ( 0.6 * half + 0.1 * q ) * wing, half: some( [ 0.06, 0.066, 0.036 ], q * wing ), thick: some( [ 0.024, 0.015, 0.012 ], q ), crown: 0.02 } ), frame( [ 0.42 * half, roof - 0.02 * q, s * 0.03 * q ], squareTo( UP, way ), way ) ) );

	}
	for ( const s of SIDES ) {

		if ( neck ) {

			// (in the neck a thin bar above and one below, that meet round an opening)
			const out = across * vary( rng, 0.04 ), plate = ( y: number, z: number, w: number, t: number ): Station => ( { at: [ 0, y, s * z ], wide: w * q, thick: t * q, face: [ 1, 0, 0 ] } );
			pieces.push( bow( drawn( [ plate( 0.75 * high, 0.75 * wide, 0.06, 0.03 ), plate( 1.05 * high, 0.62 * out, 0.036, 0.021 ), plate( 0.4 * high, 0.97 * out, 0.045, 0.024 ), plate( - 0.7 * high, 0.86 * out, 0.052, 0.026 ) ], 9 ), 0.7 ) );
			pieces.push( bow( drawn( [ plate( - 0.5 * high, 0.75 * wide, 0.055, 0.03 ), plate( - 0.9 * high, 0.6 * out, 0.036, 0.022 ), plate( - 0.7 * high, 0.86 * out, 0.045, 0.026 ) ], 6 ), 0.7 ) );
			continue;

		}
		const foot = FOOT( i ) * high, inner = foot > high ? cord + 0.05 * q : 0.72 * wide * Math.sqrt( 1 - Math.min( 0.9, ( foot / high ) ** 2 ) ), droop = DROOP( i ) + 0.04 * gauss( rng ), out = ( across - inner ) / Math.cos( droop ) * vary( rng, 0.03 );
		if ( across < wide + 0.03 ) continue;
		const way = unit( [ Math.sin( SWEEP( i ) ), - Math.sin( droop ), s * Math.cos( droop ) ] ), chest = i < LOINS, at = frame( [ 0.12 * half, foot, s * inner ], squareTo( [ 1, 0, 0 ], way ), way );
		pieces.push( posed( blade( {
			long: out, half: some( chest ? [ 0.6, 0.5, 0.54, mix( 0.6, 0.78, smoothstep( 7, 14, i ) ) ] : [ 0.72, 0.54, 0.56, 0.7, 0.72 ], half ), middle: some( [ 0, 0.02, - 0.01 ], q ), thick: some( chest ? [ 0.06, 0.034, 0.034, 0.052 ] : [ 0.055, 0.029, 0.021, 0.021, 0.027 ], q ), crown: 0.025 * q, bend: 0.02 * gauss( rng ),
		} ), at ) );
		if ( chest ) ends.push( from( at, [ 0, out - 0.02, 0.03 * q ] ) );

	}
	// (where its vessels went in)
	const cuts = neck || i > TAIL + 12 ? [] : SIDES.map( ( s ) => posed( lump( [ 0.021 * q, 0.03 * q, 0.012 * q ] ), frame( [ half * 0.3 * gauss( rng ), - 0.62 * high, s * 0.56 * wide ], [ 1, 0, 0 ], UP ) ) );
	return { bone: { pieces, cuts, blend: 0.016 * q }, high, ends };

}

/** A rib as stations: from where it hangs, its foot the way `down` looks, its bow out toward `out`. */
function rib( n: number, k: number, at: Vec, down: Vec, out: Vec, rng: Rng ): Station[] {

	const straight = RIB( n ) * k * vary( rng, 0.015 ), long = straight / BENT( n ), bend = Math.sqrt( 24 * ( 1 - BENT( n ) ) ) * 1.04, steps = 22, line: [ number, number ][] = [ [ 0, 0 ] ], ways: number[] = [];
	// (bent most near its head)
	const turned = ( u: number ) => - bend * ( 1 - Math.exp( - 1.5 * u ) ) / ( 1 - Math.exp( - 1.5 ) );
	for ( let j = 0; j < steps; j ++ ) {

		const a = turned( ( j + 0.5 ) / steps ), [ x, y ] = line[ j ];
		line.push( [ x + Math.cos( a ) * long / steps, y + Math.sin( a ) * long / steps ] );

	}
	for ( let j = 0; j <= steps; j ++ ) ways.push( turned( j / steps ) );
	// (then turned so that its foot lies the way it should)
	const [ fx, fy ] = line[ steps ], l = Math.hypot( fx, fy ), c = fx / l, s = fy / l, axis = cross( out, down ), t = n / 14;
	const broad = curve( n === 0 ? [ [ 0, 0.05 ], [ 0.2, 0.066 ], [ 0.6, 0.09 ], [ 0.92, 0.115 ], [ 1, 0.1 ] ] : [ [ 0, mix( 0.058, 0.045, t ) ], [ 0.07, mix( 0.045, 0.036, t ) ], [ 0.2, mix( 0.062, 0.043, t ) ], [ 0.6, mix( 0.074, 0.05, t ) ], [ 0.9, mix( 0.07, 0.044, t ) ], [ 1, mix( 0.06, 0.036, t ) ] ] );
	const thick = curve( [ [ 0, mix( 0.05, 0.038, t ) ], [ 0.07, mix( 0.044, 0.032, t ) ], [ 0.2, mix( 0.05, 0.034, t ) ], [ 0.6, mix( 0.038, 0.03, t ) ], [ 1, mix( 0.03, 0.022, t ) ] ] ), q = k / 1.09, twist = 0.25 * gauss( rng );
	return line.map( ( [ x, y ], j ) => {

		const u = j / steps, a = ways[ j ], ow = x * c + y * s, up = y * c - x * s, n0 = - Math.sin( a ), n1 = Math.cos( a ), fd = n0 * c + n1 * s, fo = n1 * c - n0 * s;
		return { at: along( along( at, down, ow ), out, up ), wide: broad( u ) * q, thick: thick( u ) * q, back: thick( u ) * q * 0.72, face: unit( along( along( [ down[ 0 ] * fd, down[ 1 ] * fd, down[ 2 ] * fd ], out, fo ), axis, Math.sin( twist * ( u - 0.4 ) ) ) ) };

	} );

}

/** The skull without its lower jaws, so long from its condyles, at the origin, to the tip of its beak along x. Its measures are shares of that length; `d` counts from the tip. */
function skull( S: number, rng: Rng ): Bone {

	const at = ( x: number, y: number, z: number ): Vec => [ x * S, y * S, z * S ], m = ( list: number[] ) => list.map( ( v ) => v * S ), pieces: Piece[] = [], cuts: Piece[] = [], wild = 40 * rng();
	// (the beak: a roof as broad as a boat over a keel, thin at its edges, that flares over the wings behind)
	const W = curve( [ [ 0, 0.012 ], [ 0.02, 0.024 ], [ 0.042, 0.037 ], [ 0.1, 0.061 ], [ 0.15, 0.077 ], [ 0.27, 0.107 ], [ 0.4, 0.132 ], [ 0.52, 0.147 ], [ 0.64, 0.155 ], [ 0.69, 0.164 ], [ 0.722, 0.195 ], [ 0.742, 0.224 ], [ 0.76, 0.2 ], [ 0.785, 0.12 ], [ 0.82, 0.07 ] ] );
	const C = curve( [ [ 0, 0.168 ], [ 0.1, 0.18 ], [ 0.27, 0.19 ], [ 0.51, 0.203 ], [ 0.64, 0.214 ], [ 0.76, 0.224 ], [ 0.82, 0.222 ] ] ), E = curve( [ [ 0, 0.163 ], [ 0.15, 0.168 ], [ 0.27, 0.168 ], [ 0.51, 0.149 ], [ 0.64, 0.14 ], [ 0.72, 0.142 ], [ 0.76, 0.15 ], [ 0.82, 0.16 ] ] ), K = curve( [ [ 0, 0.158 ], [ 0.14, 0.136 ], [ 0.27, 0.123 ], [ 0.51, 0.095 ], [ 0.64, 0.079 ], [ 0.76, 0.068 ], [ 0.82, 0.05 ] ] );
	const rim = 0.0048 * S, soft = 0.0016 * S;
	const beak: Stretch = {
		at: at( 0.59, 0.14, 0 ), r: 0.5 * S,
		own: ( x, y, z ) => [ x, z, y, y > E( 1 - x / S ) * S ? z : 0.6 * S - z ],
		away: ( x, y, z ) => {

			// (its edge is frayed, most toward the tip)
			const d = 1 - x / S, w = Math.max( 0.004, W( d ) * ( 1 + 0.02 * noise3( d * 14, z > 0 ? wild : wild + 9, 0.5 ) + ( 0.012 + 0.05 * smoothstep( 0.4, 0.05, d ) ) * noise3( d * 70, z > 0 ? wild : wild + 9, 0.5 ) ) ) * S, q = Math.min( 1, Math.abs( z ) / w ), c = C( d ) * S, e = E( d ) * S, k = K( d ) * S, rise = c - e - rim, fall = e - rim - k;
			const above = ( y - e - rim - rise * ( 1 - q ** 1.15 ) ) / Math.hypot( 1, 1.15 * rise / w ), below = ( k + fall * ( 1 - ( 1 - q ) ** 1.6 ) - y ) / Math.hypot( 1, 1.6 * fall / w * ( 1 - q ) ** 0.6 );
			let off = most( above, below, soft );
			for ( const o of [ ( Math.abs( z ) - w ) / Math.hypot( 1, 50 * ( W( d + 0.01 ) - W( d - 0.01 ) ) ), - d * S, ( d - 0.82 ) * S ] ) off = most( off, o, soft );
			return off;

		},
	};
	// (cut into lengths that overlap: each has a smaller ball round it)
	pieces.push( [ 0, 1, 2, 3, 4, 5 ].map( ( k ): Stretch => {

		const from = ( 0.16 + 0.14 * k ) * S, to = from + 0.17 * S, wide = Math.max( ...[ 0, 0.5, 1 ].map( ( q ) => W( 1 - ( from + ( to - from ) * q ) / S ) ) ) * S;
		return { at: [ ( from + to ) / 2, 0.145 * S, 0 ], r: Math.hypot( 0.085 * S, wide * 1.08, 0.09 * S ), own: beak.own, away: ( x, y, z ) => Math.max( beak.away( x, y, z ), from - x, x - to ) };

	} ) );
	for ( const s of SIDES ) {

		const bar = ( x: number, y: number, z: number, wide: number, thick: number ): Station => ( { at: at( x, y, s * z ), wide: wide * S, thick: thick * S, face: UP as Vec } );
		// (the two bars along its middle, a seam outside each and a trough between them that opens into the nose; the small bones behind that)
		pieces.push( bow( drawn( [ bar( 1.012, 0.163, 0.014, 0.008, 0.0035 ), bar( 0.95, 0.172, 0.018, 0.012, 0.007 ), bar( 0.87, 0.181, 0.023, 0.017, 0.009 ), bar( 0.73, 0.188, 0.028, 0.02, 0.0105 ), bar( 0.49, 0.2, 0.031, 0.021, 0.0115 ), bar( 0.34, 0.211, 0.036, 0.021, 0.013 ), bar( 0.26, 0.221, 0.036, 0.018, 0.013 ), bar( 0.21, 0.229, 0.024, 0.013, 0.011 ) ], 21 ), 0.8 ) );
		cuts.push( bow( drawn( [ bar( 0.95, 0.176, 0.0315, 0.0008, 0.004 ), bar( 0.73, 0.191, 0.0485, 0.0011, 0.007 ), bar( 0.49, 0.2, 0.0525, 0.0012, 0.008 ), bar( 0.34, 0.208, 0.0575, 0.0012, 0.008 ), bar( 0.25, 0.22, 0.0545, 0.001, 0.006 ) ], 16 ) ) );
		pieces.push( posed( blade( { long: 0.055 * S, half: m( [ 0.01, 0.011, 0.008 ] ), thick: m( [ 0.012, 0.011, 0.007 ] ) } ), frame( at( 0.195, 0.232, s * 0.0115 ), [ 0, 0, 1 ], [ 1, 0.05, 0 ] ) ) );
		// (the broad dished plate over the eye, thick at its rim, the eye's hollow under that)
		const eye = unit( [ 0.03, - 0.052, 0.19 * s ] );
		pieces.push( posed( blade( { long: 0.196 * S, half: m( [ 0.062, 0.058, 0.05, 0.042, 0.037 ] ), middle: m( [ - 0.01, - 0.004, 0, 0.003, 0 ] ), thick: m( [ 0.024, 0.013, 0.01, 0.012, 0.019 ] ), crown: 0.006 * S, bend: - s * 0.018 * S } ), frame( at( 0.195, 0.168, s * 0.045 ), squareTo( [ 1, 0, 0 ], eye ), eye ) ) );
		cuts.push( posed( lump( m( [ 0.026, 0.026, 0.05 ] ) as Vec ), frame( at( 0.228, 0.088, s * 0.232 ), [ 1, 0, 0 ], UP ) ) );
		// (what carries the lower jaw: an arm that reaches forward toward the eye, and a thick foot that hangs down)
		const arm = unit( [ 0.093, 0.012, 0.15 * s ] );
		pieces.push( posed( blade( { long: 0.176 * S, half: m( [ 0.075, 0.062, 0.05, 0.034, 0.014 ] ), middle: m( [ 0, s * 0.002, 0, s * - 0.008, s * - 0.014 ] ), thick: m( [ 0.034, 0.03, 0.027, 0.02, 0.012 ] ), crown: 0.006 * S } ), frame( at( 0.072, 0.112, s * 0.094 ), squareTo( [ 1, 0, 0 ], arm ), arm ) ) );
		const hang = ( x: number, y: number, z: number, wide: number, thick: number ): Station => ( { at: at( x, y, s * z ), wide: wide * S, thick: thick * S, face: [ 1, 0, 0 ] } );
		pieces.push( bow( drawn( [ hang( 0.075, 0.1, 0.178, 0.05, 0.034 ), hang( 0.045, 0.055, 0.2, 0.042, 0.03 ), hang( 0.016, 0.014, 0.207, 0.034, 0.02 ) ], 5 ), 0.6 ) );
		// (beside the neck)
		pieces.push( posed( lump( m( [ 0.024, 0.042, 0.066 ] ) as Vec ), frame( at( 0.014, 0.112, s * 0.092 ), [ 1, 0, 0 ], UP ) ) );
		pieces.push( posed( lump( m( [ 0.015, 0.027, 0.018 ] ) as Vec ), frame( at( - 0.003, 0.122, s * 0.021 ), [ 1, 0, 0 ], UP ) ) );
		// (ridges under it, from the palate to the two hooks behind)
		pieces.push( bow( drawn( [ bar( 0.4, 0.092, 0.026, 0.02, 0.012 ), bar( 0.24, 0.07, 0.042, 0.03, 0.018 ), bar( 0.13, 0.036, 0.048, 0.018, 0.016 ), bar( 0.1, 0.02, 0.05, 0.01, 0.011 ) ], 8 ), 0.7 ) );
		// (the holes its nerves came through)
		for ( let k = 0; k < 7; k ++ ) {

			const d = 0.4 + 0.31 * ( k + 1.4 * rng() ) / 7, z = mix( 0.42, 0.86, rng() ) * W( d ), y = E( d ) + ( C( d ) - E( d ) ) * ( 1 - ( z / W( d ) ) ** 1.15 ), r = mix( 0.35, 1.1, rng() ** 1.5 );
			cuts.push( posed( lump( m( [ ( 0.006 + 0.006 * rng() ) * r, 0.011 * r, 0.0036 * r ] ) as Vec ), frame( at( 1 - d, y + 0.002, s * z ), unit( [ 1, 0.1, s * ( 0.2 + 0.4 * rng() ) ] ), UP ) ) );

		}

	}
	// (the case of the brain, the shield that slopes up from the neck, the knot where all meet)
	pieces.push( posed( lump( m( [ 0.1, 0.06, 0.112 ] ) as Vec ), frame( at( 0.108, 0.145, 0 ), [ 1, 0, 0 ], UP ) ) );
	pieces.push( posed( blade( { long: 0.222 * S, half: m( [ 0.146, 0.143, 0.124, 0.088, 0.045 ] ), thick: m( [ 0.018, 0.015, 0.013, 0.014, 0.018 ] ), bend: - 0.006 * S, cup: 0.017 * S } ), frame( at( 0.004, 0.148, 0 ), [ 0, 0, 1 ], unit( [ 0.2, 0.086, 0 ] ) ) ) );
	pieces.push( posed( lump( m( [ 0.04, 0.02, 0.052 ] ) as Vec ), frame( at( 0.222, 0.222, 0 ), [ 1, 0, 0 ], UP ) ) );
	const gap = ( x: number, y: number, wide: number, deep: number ): Station => ( { at: at( x, y, 0 ), wide: wide * S, thick: deep * S, face: UP as Vec } );
	cuts.push( bow( drawn( [ gap( 1.03, 0.175, 0.007, 0.02 ), gap( 0.85, 0.195, 0.0075, 0.03 ), gap( 0.6, 0.212, 0.009, 0.035 ), gap( 0.42, 0.224, 0.013, 0.045 ), gap( 0.32, 0.232, 0.022, 0.06 ), gap( 0.265, 0.236, 0.015, 0.035 ) ], 14 ) ) );
	cuts.push( posed( lump( m( [ 0.05, 0.014, 0.011 ] ) as Vec ), frame( at( 0, 0.153, 0 ), [ 1, 0, 0 ], UP ) ) );
	return { pieces, cuts, blend: 0.0034 * S };

}

/** One lower jaw, for a skull so long: its joint at the origin, its tip along x, its bow out toward z. */
function jaw( S: number ): Bone {

	const t = [ 0, 0.05, 0.1, 0.16, 0.25, 0.4, 0.55, 0.7, 0.85, 0.95, 1 ], out = [ 0, 0.17, 0.34, 0.52, 0.75, 0.98, 1, 0.84, 0.5, 0.18, 0 ], high = [ 0.04, 0.035, 0.036, 0.043, 0.041, 0.039, 0.037, 0.035, 0.031, 0.027, 0.018 ], thick = [ 0.03, 0.024, 0.024, 0.026, 0.027, 0.028, 0.027, 0.025, 0.021, 0.017, 0.013 ], back = [ 0.03, 0.02, 0.018, 0.016, 0.016, 0.016, 0.015, 0.014, 0.012, 0.011, 0.01 ], low = [ 0.004, 0, - 0.004, - 0.004, 0, 0.004, 0.004, 0, - 0.004, - 0.002, 0.002 ];
	const place = t.map( ( q, i ): Vec => [ 0.98 * q * S, low[ i ] * S, 0.158 * out[ i ] * S ] ), knots = t.map( ( _, i ): Station => {

		const a = place[ Math.max( 0, i - 1 ) ], b = place[ Math.min( t.length - 1, i + 1 ) ];
		return { at: place[ i ], wide: high[ i ] * S, thick: thick[ i ] * S, back: back[ i ] * S, face: unit( [ a[ 2 ] - b[ 2 ], 0, b[ 0 ] - a[ 0 ] ] ) };

	} );
	// (from one knot to the next in two steps, since they lie at uneven ones)
	const line = knots.flatMap( ( a, i ): Station[] => {

		const b = knots[ i + 1 ];
		if ( ! b ) return [ a ];
		const p = knots[ Math.max( 0, i - 1 ) ], n = knots[ Math.min( knots.length - 1, i + 2 ) ], half = ( f: ( s: Station ) => number ) => ( 9 * ( f( a ) + f( b ) ) - f( p ) - f( n ) ) / 16;
		return [ a, { at: [ 0, 1, 2 ].map( ( k ) => i === 0 || i === knots.length - 2 ? ( a.at[ k ] + b.at[ k ] ) / 2 : half( ( s ) => s.at[ k ] ) ) as Vec, wide: ( a.wide + b.wide ) / 2, thick: ( a.thick + b.thick ) / 2, back: ( a.back! + b.back! ) / 2, face: unit( along( a.face, b.face, 1 ) ) } ];

	} ), hook = unit( [ - 0.35, 1, 0.12 ] ), cuts: Piece[] = [];
	for ( let i = 0; i < 8; i ++ ) {

		// (the holes its nerves came through, that open forward, larger toward the tip)
		const q = 6 + 1.6 * i + 0.7 * Math.sin( 5.3 * i ), a = line[ Math.floor( q ) ], b = line[ Math.floor( q ) + 1 ], u = q % 1, wide = mix( a.wide, b.wide, u ), r = ( 0.55 + 0.07 * i ) * ( 1 + 0.25 * Math.sin( 3.1 * i ) ), way = unit( [ b.at[ 0 ] - a.at[ 0 ], b.at[ 1 ] - a.at[ 1 ] + 0.02 * S, b.at[ 2 ] - a.at[ 2 ] ] );
		cuts.push( posed( lump( [ 0.0075 * S * r, 0.0036 * S * r, 0.011 * S ] ), frame( along( along( along( a.at, [ b.at[ 0 ] - a.at[ 0 ], b.at[ 1 ] - a.at[ 1 ], b.at[ 2 ] - a.at[ 2 ] ], u ), a.face, 0.86 * mix( a.thick, b.thick, u ) ), UP, ( 0.5 + 0.08 * Math.sin( 7.7 * i ) ) * wide ), way, UP ) ) );

	}
	return {
		pieces: [
			bow( line, 0.5 ), posed( lump( [ 0.032 * S, 0.044 * S, 0.035 * S ] ), frame( [ - 0.012 * S, 0.004 * S, 0.004 * S ], [ 1, 0, 0 ], UP ) ),
			posed( blade( { long: 0.062 * S, half: [ 0.042 * S, 0.026 * S, 0.012 * S ], middle: [ 0, - 0.004 * S, - 0.014 * S ], thick: [ 0.014 * S, 0.009 * S, 0.006 * S ] } ), frame( [ 0.17 * S, 0.03 * S, 0.087 * S ], squareTo( [ 1, 0, 0.5 ], hook ), hook ) ),
		],
		cuts, blend: 0.004 * S,
	};

}

/** A shoulder blade and the flipper that hung from it, flat: the joint between them at the origin, the fingers along x, the leading edge toward z. Shares of the skull's length. */
function flipper( S: number, rng: Rng ): { shoulder: Bone; limb: Bone[] } {

	const at = ( x: number, z: number ): Vec => [ x * S, 0, z * S ], flat = ( x: number, z: number, wide: number, thick: number ): Station => ( { at: at( x, z ), wide: wide * S, thick: thick * S, face: UP as Vec } ), bone = ( ...pieces: Piece[] ): Bone => ( { pieces, blend: 0.0025 * S } );
	const down: Pose = { at: at( - 0.024, 0 ), x: [ 0, 0, 1 ], y: [ - 1, 0, 0 ], z: [ 0, 1, 0 ] };
	const shoulder: Bone = { blend: 0.004 * S, pieces: [
		posed( blade( { long: 0.146 * S, half: [ 0.026, 0.036, 0.066, 0.1, 0.126 ].map( ( v ) => v * S ), middle: [ 0, - 0.002, - 0.006, - 0.01, - 0.012 ].map( ( v ) => v * S ), thick: [ 0.017, 0.01, 0.0052, 0.0044, 0.0075 ].map( ( v ) => v * S ), crown: 0.036 * S, bend: 0.012 * S } ), down ),
		posed( blade( { long: 0.078 * S, half: [ 0.014 * S, 0.019 * S, 0.022 * S ], thick: [ 0.008 * S, 0.005 * S, 0.006 * S ] } ), { at: at( - 0.055, 0.03 ), x: unit( [ - 1, 0, - 0.25 ] ), y: unit( [ - 0.25, 0, 1 ] ), z: [ 0, 1, 0 ] } ),
		posed( blade( { long: 0.03 * S, half: [ 0.01 * S, 0.008 * S ], thick: [ 0.007 * S, 0.006 * S ] } ), { at: at( - 0.034, 0.022 ), x: [ - 1, 0, 0 ], y: [ 0, 0, 1 ], z: [ 0, 1, 0 ] } ),
	] };
	const limb = [
		bone( bow( drawn( [ flat( 0.03, 0.002, 0.024, 0.024 ), flat( 0.06, 0, 0.022, 0.018 ), flat( 0.098, 0, 0.028, 0.017 ) ], 5 ), 0.5 ), posed( lump( [ 0.03 * S, 0.028 * S, 0.032 * S ] ), frame( at( 0.018, 0.002 ), [ 1, 0, 0 ], UP ) ) ),
		bone( bow( drawn( [ flat( 0.118, 0.016, 0.018, 0.013 ), flat( 0.19, 0.019, 0.016, 0.0105 ), flat( 0.268, 0.025, 0.021, 0.0095 ) ], 6 ), 0.35 ) ),
		bone( bow( drawn( [ flat( 0.116, - 0.016, 0.014, 0.012 ), flat( 0.18, - 0.017, 0.0105, 0.009 ), flat( 0.262, - 0.021, 0.0155, 0.008 ) ], 6 ), 0.35 ), posed( blade( { long: 0.026 * S, half: [ 0.012 * S, 0.015 * S ], thick: [ 0.008 * S, 0.005 * S ] } ), { at: at( 0.13, - 0.022 ), x: unit( [ 1, 0, - 0.3 ] ), y: unit( [ - 0.3, 0, - 1 ] ), z: [ 0, 1, 0 ] } ) ),
	];
	// (the wrist's pebbles, then four fingers of bones waisted like hourglasses)
	for ( const [ x, z, r ] of [ [ 0.284, 0.028, 0.011 ], [ 0.286, 0.006, 0.01 ], [ 0.282, - 0.016, 0.01 ], [ 0.304, 0.017, 0.009 ], [ 0.303, - 0.005, 0.009 ] ] as const ) limb.push( bone( posed( lump( [ r * S, 0.6 * r * S, r * S ] ), frame( [ ( x + 0.002 * gauss( rng ) ) * S, 0, ( z + 0.002 * gauss( rng ) ) * S ], [ 1, 0, 0 ], UP ) ) ) );
	( [ [ 0.316, 0.041, 0.1, 4 ], [ 0.32, 0.017, 0.02, 7 ], [ 0.319, - 0.006, - 0.05, 6 ], [ 0.306, - 0.031, - 0.16, 3 ] ] as const ).forEach( ( [ x, z, open, joints ] ) => {

		let p: Vec = [ x, 0, z ], a = open * 0.6;
		for ( let j = 0; j < joints; j ++ ) {

			const long = 0.036 * 0.86 ** j, wide = 0.0098 * 0.86 ** j, way: Vec = [ Math.cos( a ), 0, Math.sin( a ) ], q = along( p, way, long ), w = ( by: number, to: number ): Station => flat( mix( p[ 0 ], q[ 0 ], to ), mix( p[ 2 ], q[ 2 ], to ), wide * by, 0.006 * 0.86 ** j * ( 0.6 + 0.4 * by ) );
			limb.push( bone( bow( drawn( [ w( 1, 0 ), w( 0.62, 0.5 ), w( 0.92, 1 ) ], 4 ), 0.4 ) ) );
			p = along( q, way, 0.007 + 0.003 * rng() );
			a += open * 0.18 + 0.05 * gauss( rng );

		}

	} );
	return { shoulder, limb };

}

/** All its bones, the skull's condyles over the origin of the floor and its head along x; the sand lies at height 0. */
function skeleton( t: Whale, rng: Rng ): Bone[] {

	// (the skull is 23.6 % of an adult's length; the vertebrae of the larger kind are longer against their breadth than those measured)
	const k = t.long / 25, S = 0.236 * t.long, breadth = 1.32 * k, length = 1.44 * k, out: Bone[] = [ laid( skull( S, rng ), frame( [ - 0.02 * S, - 0.022 * S, 0 ], unit( [ 1, - 0.115, 0.01 ] ), [ 0, 1, 0.045 ] ) ) ];
	// (either jaw stands on its lower edge, for its bow keeps it from falling over: a little out of its joint, deeper in the sand at one end)
	for ( const [ s, x, z, up, yaw, over ] of [ [ 1, 0.035, 0.235, 0.02, 0.035, 0.07 ], [ - 1, - 0.015, 0.26, 0.012, 0.1, - 0.05 ] ] as const ) {

		const way: Vec = [ Math.cos( yaw ), 0, s * Math.sin( yaw ) ], side: Vec = [ - Math.sin( yaw ), 0, s * Math.cos( yaw ) ], c = Math.cos( over ), q = Math.sin( over );
		out.push( laid( jaw( S ), { at: [ x * S, up * S, s * z * S ], x: way, y: [ side[ 0 ] * q, c, side[ 2 ] * q ], z: [ side[ 0 ] * c, - q, side[ 2 ] * c ] } ) );

	}
	// (the spine: up from the skull to the chest, which the ribs carry, then down to the sand, where it curves to one side)
	const line: { at: Vec; turned: number }[] = [], place: Vec = [ - 0.06 * S, 0, 0 ];
	let turned = 0;
	for ( let i = 0; i <= LAST; i ++ ) {

		const half = LONG( i ) * length / 2, gap = ( i < CHEST ? 0.026 : 0.046 ) * ( i > TAIL + 8 ? 0.6 : 1 ) * k, y = BACK( i ) * k, step = half + gap / 2, was = i ? BACK( i - 1 ) * k : y;
		// (so much further as it climbs, so much less over the floor)
		const level = Math.sqrt( Math.max( 0.2, 1 - ( ( y - was ) / ( 2 * half + gap ) ) ** 2 ) );
		turned += smoothstep( 20, 30, i ) * ( 1 - smoothstep( 46, 56, i ) ) * 0.036 + 0.012 * t.slipped * gauss( rng ) * ( i > LOINS ? 1 : 0.3 );
		place[ 0 ] -= Math.cos( turned ) * step * level;
		place[ 2 ] += Math.sin( turned ) * step * level;
		line.push( { at: [ place[ 0 ], y, place[ 2 ] ], turned } );
		place[ 0 ] -= Math.cos( turned ) * step * level;
		place[ 2 ] += Math.sin( turned ) * step * level;

	}
	line.forEach( ( { at: p, turned }, i ) => {

		const before = line[ Math.max( 0, i - 1 ) ].at, after = line[ Math.min( LAST, i + 1 ) ].at, slip = t.slipped * mix( 0.25, 1, smoothstep( 20, 30, i ) );
		const axis = unit( [ before[ 0 ] - after[ 0 ], before[ 1 ] - after[ 1 ] + 0.05 * slip * gauss( rng ), before[ 2 ] - after[ 2 ] + 0.1 * slip * gauss( rng ) ] ), roll = ( i > LOINS + 4 ? 0.3 : 0.06 ) * slip * gauss( rng ), side: Vec = [ Math.sin( turned ), 0, Math.cos( turned ) ];
		const { bone, ends } = vertebra( i, breadth, length, rng ), at = frame( [ p[ 0 ], p[ 1 ] + 0.02 * slip * gauss( rng ), p[ 2 ] + 0.05 * slip * gauss( rng ) ], axis, along( UP, side, Math.tan( roll ) ) );
		out.push( laid( bone, at ) );
		const n = i - CHEST;
		if ( n < 0 || n > 14 ) return;
		for ( const end of ends ) {

			const head = from( at, end ), s = end[ 2 ] < 0 ? - 1 : 1, down = unit( [ - mix( 0.02, 0.62, smoothstep( 1, 14, n ) ) + 0.04 * gauss( rng ), - 1, s * ( mix( 0.24, 0.13, smoothstep( 0, 4, n ) ) + 0.035 * gauss( rng ) ) ] ), luck = rng(), other = rng();
			if ( luck < t.fallen ) {

				// (come down, it is the same bow on its side)
				const a = 6.283 * rng(), way: Vec = [ Math.cos( a ), 0.01 * gauss( rng ), Math.sin( a ) ], spot: Vec = [ head[ 0 ] + 0.6 * gauss( rng ), 0.05 * k, s * mix( other < 0.4 ? 0.1 : 1.9, other < 0.4 ? 0.7 : 2.6, rng() ) * k ];
				out.push( { pieces: [ bow( rib( n, 1.09 * k, along( spot, way, - 0.5 * RIB( n ) * k ), way, squareTo( [ gauss( rng ), 0.1 * gauss( rng ), gauss( rng ) ], way ), rng ), 0.35 ) ], blend: 0.012 } );

			} else {

				const line = rib( n, 1.09 * k, head, down, squareTo( [ 0, 0, s ], down ), rng ), half = luck > 1 - t.broken * ( 1 - t.fallen );
				const pieces = [ bow( half ? broken( line, 0, mix( 0.35, 0.62, other ) ) : line, half ? 0.3 : 0.35 ) ];
				// (the third and the fourth have a second head, that reaches in to the vertebra's body)
				if ( n === 2 || n === 3 ) pieces.push( bow( [ line[ 2 ], { ...line[ 2 ], at: along( along( line[ 2 ].at, UP, - 0.16 * k ), [ 0, 0, s ], - 0.2 * k ), wide: 0.03 * k, thick: 0.03 * k, back: 0.03 * k } ], 0.6 ) );
				out.push( { pieces, blend: 0.014 } );
				if ( ! half ) continue;
				const way = unit( [ - 1, 0.02, 0.6 * gauss( rng ) ] );
				out.push( { pieces: [ bow( broken( rib( n, 1.09 * k, [ head[ 0 ] - 0.5 * k * rng(), 0.045 * k, head[ 2 ] + s * 0.9 * k ], way, squareTo( [ 0, 0, s ], way ), rng ), 0.45, 1 ), 0.3 ) ], blend: 0.012 } );

			}

		}

	} );
	// (the flippers: one beside the chest as it fell, its shoulder blade above it; of the other the shoulder blade leans on the ribs)
	for ( const s of SIDES ) {

		const { shoulder, limb } = flipper( S, rng ), a = s > 0 ? 2.72 : 2.5, way = unit( [ Math.cos( a ), - 0.02, s * Math.sin( a ) ] ), at: Vec = [ - 1.75 * k, 0.1 * k, s * 2.35 * k ], flat = frame( at, way, UP );
		if ( s < 0 ) flat.z = [ - flat.z[ 0 ], - flat.z[ 1 ], - flat.z[ 2 ] ];
		for ( const b of limb ) out.push( laid( b, { ...flat, at: [ at[ 0 ] + 0.02 * gauss( rng ), at[ 1 ], at[ 2 ] + 0.02 * gauss( rng ) ] } ) );
		if ( s > 0 ) out.push( laid( shoulder, frame( [ at[ 0 ] + 0.25 * k, 0.13 * k, at[ 2 ] - 0.12 * k ], unit( [ - 0.75, - 0.05, 0.62 ] ), [ 0.05, 1, 0.12 ] ) ) );
		else {

			const lean = unit( [ - 0.12, - 1, - 0.42 ] );
			out.push( laid( shoulder, frame( [ - 2.35 * k, 0.12 * k, - 2 * k ], lean, [ 0, 0.42, - 1 ] ) ) );

		}

	}
	// (vertebrae that rolled away, on their sides; and the plates that closed the ends of others, like dishes in the sand)
	for ( let j = 0; j < t.strewn; j ++ ) {

		const i = Math.round( mix( LOINS + 3, TAIL + 14, ( j + rng() ) / t.strewn ) ), { bone, high } = vertebra( i, breadth, length, rng ), by = line[ i ], s = j % 2 ? - 1 : 1, off = mix( 1.3, 2.4, rng() ) * k, a = 6.283 * rng(), lying = unit( [ Math.cos( a ), 0.12, Math.sin( a ) ] );
		out.push( laid( bone, frame( [ by.at[ 0 ] + s * Math.sin( by.turned ) * off, 0.62 * high, by.at[ 2 ] + s * Math.cos( by.turned ) * off ], squareTo( [ Math.cos( a + 1.6 ), 0.35 * gauss( rng ), Math.sin( a + 1.6 ) ], lying ), lying ) ) );

	}
	for ( let j = 0; j < 7; j ++ ) {

		const i = Math.round( mix( 12, 50, rng() ) ), by = line[ i ].at, a = 6.283 * rng(), off = mix( 0.9, 2.3, rng() ) * k;
		out.push( { pieces: [ posed( drum( 0.019 * k, WIDE( i ) * breadth / 2, HIGH( i ) * breadth / 2, 0 ), frame( [ by[ 0 ] + Math.cos( a ) * off, 0.02 * k, by[ 2 ] + Math.sin( a ) * off ], unit( [ 0.16 * gauss( rng ), 1, 0.16 * gauss( rng ) ] ), [ 1, 0, 0 ] ) ) ], blend: 0.01 } );

	}
	return out;

}

/** The skeleton as a form: its neck stands over `at` on the floor, its head turned by `turn` from x toward z. */
export const whaleForm = ( t: Whale, lying: Lying, seed: number ) => bonesForm( skeleton( t, mulberry32( seed ) ), t.touch, lying );
