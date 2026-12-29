// A round column with a dragon or a serpent wound about it. The body stands half out of the column and leaves it here and
// there; clouds lie between its turns. Any height, any thickness, so many turns, the head above or below.
//
// All in metres, y upward from the ground, the head toward + z.
import { mulberry32, smoothstep } from '../../util/noise.ts';
import { type Vec, cross, unit } from '../../vegetation/grown/Axis.ts';
import type { Carving, Form, Placed } from '../../making/Form.ts';
import type { Station } from '../../making/Lofted.ts';
import { laid } from '../../making/Drawing.ts';
import { cloud, petal } from '../../making/Motifs.ts';
import { bankOf, cloudOf, lockOf, toward } from './Clouds.ts';
import { type BeastHead, beastHead, pawOf } from './Guardians.ts';
import { sized } from './Rounded.ts';

export interface Coils {
	/** the column between its base and its capital: how thick, how high, metres */
	radius: number;
	high: number;
	turns?: number;
	head?: 'up' | 'down';
	as?: 'dragon' | 'serpent';
	/** how stout its body is against what there is room for */
	stout?: number;
	/** so many clouds to a turn */
	clouds?: number;
	/** what it stands on: a round of lotus leaves on a square, a bank of stone clouds, nothing; what it bears: a dish on leaves, a square block, nothing */
	foot?: 'lotus' | 'clouds' | 'none';
	crown?: 'dish' | 'block' | 'none';
	looks?: BeastHead;
	seed?: number;
}
export interface Coiled { column: Placed[]; beast: Placed[]; /** half the thickness of its body */ stout: number; high: number }

const UPRIGHT: Vec = [ 0, 0, Math.PI / 2 ];
/** Many small parts asked as one: a place far from all of them asks none. */
export const grouped = ( of: readonly Placed[], each = 6, soft = 0 ): Placed[] => Array.from( { length: Math.ceil( of.length / each ) }, ( _, k ) => ( { form: { kind: 'joined', of: of.slice( k * each, ( k + 1 ) * each ), soft } as Form, soft } ) );
const plus = ( p: Vec, ...of: ReadonlyArray<readonly [ number, Vec ]> ): Vec => of.reduce( ( [ x, y, z ], [ k, v ] ): Vec => [ x + k * v[ 0 ], y + k * v[ 1 ], z + k * v[ 2 ] ], p );

/** A round of leaves about a drum: `up` they open upward. Its lower end lies at y = `at`. */
const leaves = ( at: number, tall: number, r: readonly [ below: number, middle: number, above: number ], count: number, up: boolean ): Placed => {

	const most = Math.max( ...r ), half = Math.PI * most / count * 0.96, [ a, b ] = up ? [ - 0.46 * tall, 0.42 * tall ] : [ 0.46 * tall, - 0.42 * tall ];
	return { form: { kind: 'turned', line: [ [ - tall / 2, 0 ], [ - tall / 2, r[ 0 ] ], [ - tall / 2, r[ 0 ] ], [ - 0.12 * tall, r[ 1 ] ], [ tall / 2, r[ 2 ] ], [ tall / 2, r[ 2 ] ], [ tall / 2, 0 ] ] }, at: [ 0, at + tall / 2, 0 ], turn: UPRIGHT, soft: 0.02 * tall, carved: [ { on: 'round', times: count, step: tall / 90, of: [
		{ line: petal( a, b, half, 0.55, 0.6 ), filled: true, high: 0.085 * most, over: 0.32 * half, swell: 'round', lift: 0.5 }, { line: petal( a, 0.8 * b, 0.62 * half, 0.55, 0.6 ), filled: true, high: 0.02 * most, over: 0.12 * half, swell: 'flat', cut: true },
	] } ] };

};

/** Clouds cut flat into the shaft, in rows from its foot to its head, every other one going the other way. */
function drift( R: number, H: number, rng: () => number ): Carving[] {

	const tall = 0.62 * R, rows = Math.round( H / tall ), times = 4, wide = 2 * Math.PI * R / times;
	return Array.from( { length: rows }, ( _, k ): Carving => ( { on: 'round', times, step: R / 90, of: laid( cloud( 0.1, 0.055, 1.0 ), { at: [ ( 0.5 * ( k % 2 ) - 0.25 + 0.2 * ( rng() - 0.5 ) ) * wide, - H / 2 + ( k + 0.5 ) * H / rows ], size: 0.72 * R * ( 0.9 + 0.25 * rng() ), flip: k % 2 > 0 } ) } ) );

}

export function coiled( { radius: R, high: H, turns = 3, head = 'up', as = 'dragon', stout = 1, clouds = 5, foot = 'lotus', crown = 'dish', looks = {}, seed = 1 }: Coils ): Coiled {

	const rng = mulberry32( seed * 6151 + 11 ), odd = ( by: number ) => by * ( 2 * rng() - 1 ), dragon = as === 'dragon', column: Placed[] = [], beast: Placed[] = [], rises = head === 'up', spin = rng() < 0.5 ? 1 : - 1;
	// ---- the column
	const base = foot === 'lotus' ? 1.05 * R : foot === 'clouds' ? 0.25 * R : 0, top = base + H;
	column.push( { form: { kind: 'turned', line: [ [ - H / 2 - 0.1 * R, 0 ], [ - H / 2 - 0.1 * R, R ], [ - H / 2 - 0.1 * R, R ], [ 0, 0.985 * R ], [ H / 2 + 0.1 * R, 0.95 * R ], [ H / 2 + 0.1 * R, 0.95 * R ], [ H / 2 + 0.1 * R, 0 ] ] }, at: [ 0, base + H / 2, 0 ], turn: UPRIGHT, carved: clouds > 0 ? drift( R, H, rng ) : undefined } );
	if ( foot !== 'none' ) column.push( { form: { kind: 'box', size: [ 3.3 * R, 0.34 * R, 3.3 * R ] }, at: [ 0, 0.17 * R, 0 ] } );
	if ( foot === 'lotus' ) column.push( leaves( 0.34 * R, 0.52 * R, [ 1.52 * R, 1.46 * R, 1.16 * R ], 12, false ), { form: { kind: 'turned', straight: true, line: [ [ - 0.12 * R, 0 ], [ - 0.12 * R, 1.16 * R ], [ - 0.07 * R, 1.22 * R ], [ 0, 1.24 * R ], [ 0.07 * R, 1.22 * R ], [ 0.12 * R, 1.14 * R ], [ 0.12 * R, 0 ] ] }, at: [ 0, 0.96 * R, 0 ], turn: UPRIGHT } );
	if ( foot === 'clouds' ) column.push( ...grouped( bankOf( Array.from( { length: 25 }, ( _, k ): Vec => { const a = k / 24 * 2 * Math.PI; return [ 1.08 * R * Math.sin( a ), 0.24 * R, 1.08 * R * Math.cos( a ) ]; } ), { high: 0.95 * R, size: 0.4 * R, seed: seed + 3 } ), 5, 0.02 * R ) );
	if ( crown === 'dish' ) column.push( leaves( top - 0.02 * R, 0.56 * R, [ 1.0 * R, 1.24 * R, 1.62 * R ], 12, true ), { form: { kind: 'turned', straight: true, line: [ [ - 0.13 * R, 0 ], [ - 0.13 * R, 1.6 * R ], [ - 0.08 * R, 1.76 * R ], [ 0, 1.84 * R ], [ 0.1 * R, 1.86 * R ], [ 0.13 * R, 1.8 * R ], [ 0.13 * R, 0 ] ] }, at: [ 0, top + 0.64 * R, 0 ], turn: UPRIGHT } );
	if ( crown === 'block' ) column.push( { form: { kind: 'turned', straight: true, line: [ [ - 0.16 * R, 0 ], [ - 0.16 * R, 1.02 * R ], [ - 0.06 * R, 1.17 * R ], [ 0.06 * R, 1.27 * R ], [ 0.16 * R, 1.3 * R ], [ 0.16 * R, 0 ] ] }, at: [ 0, top + 0.12 * R, 0 ], turn: UPRIGHT }, { form: { kind: 'box', size: [ 2.8 * R, 0.4 * R, 2.8 * R ] }, at: [ 0, top + 0.46 * R, 0 ] } );
	// ---- the beast's way: round and along, a little up and down on it, out from the column and back to it
	const on = ( a: number, y: number, out: number ): Vec => [ ( R + out ) * Math.sin( a ), y, ( R + out ) * Math.cos( a ) ], out_ = ( a: number ): Vec => [ Math.sin( a ), 0, Math.cos( a ) ], round = ( a: number ): Vec => [ spin * Math.cos( a ), 0, - spin * Math.sin( a ) ], UP: Vec = [ 0, 1, 0 ];
	const b = Math.min( 0.5 * R, 0.225 * H / ( turns + 0.9 ) ) * stout, w0 = 6.28 * rng(), w1 = 6.28 * rng(), low = base + 1.5 * b, high = top - ( rises ? 6.5 : 1.4 ) * b, [ y0, y1 ] = rises ? [ low, high ] : [ high, low + 3.4 * b ], END = - spin * ( 0.1 + ( rises ? 3.1 : 3.6 ) * b / ( R + b ) );
	const angle = ( t: number ) => END - spin * 2 * Math.PI * turns * ( 1 - t ), height = ( t: number ) => y0 + ( y1 - y0 ) * t + 0.42 * b * Math.sin( 2.3 * angle( t ) + w0 ) * Math.min( 1, 6 * t * ( 1 - t ) ), away = ( t: number ) => b * ( 0.34 + 0.34 * ( 1 + Math.sin( 1.7 * angle( t ) + w1 ) ) * Math.min( 1, 5 * t ) ), girth = ( t: number ) => b * ( 0.1 + 0.9 * smoothstep( 0, Math.min( 0.4, 0.95 / turns ), t ) ) * ( 1 - 0.26 * smoothstep( 0.72, 1, t ) );
	const steps = Math.ceil( turns * 11 ), way: Array<{ p: Vec; w: number; n: Vec }> = Array.from( { length: steps + 1 }, ( _, k ) => { const t = k / steps; return { p: on( angle( t ), height( t ), away( t ) * girth( t ) / b ), w: girth( t ), n: out_( angle( t ) ) }; } );
	// (the neck leaves the column: up, or down and up again)
	const last = way[ steps ].p, N = out_( END ), neck: Array<readonly [ along: number, up: number, out: number ]> = rises ? [ [ 1.5, 0.75, 0.3 ], [ 2.6, 1.9, 0.75 ], [ 3.1, 3.1, 1.5 ] ] : [ [ 1.5, - 1.1, 0.4 ], [ 2.8, - 1.5, 1.2 ], [ 3.6, - 0.75, 2.0 ] ];
	for ( const [ s, u, o ] of neck ) way.push( { p: plus( on( END + spin * s * b / ( R + b ), last[ 1 ] + u * b, Math.hypot( last[ 0 ], last[ 2 ] ) - R + o * b ), [ 0, N ] ), w: 0.72 * b, n: out_( END + spin * s * b / ( R + b ) ) } );
	const lines = way.map( ( _, k ): Vec => { const p = way[ Math.max( 0, k - 1 ) ].p, q = way[ Math.min( way.length - 1, k + 1 ) ].p; return unit( [ q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ] ); } );
	// (its back is turned outward and a little up, so that the shields of its belly are seen from below)
	const backs = way.map( ( { n }, k ): Vec => { const l = lines[ k ], f = plus( [ 0, 0, 0 ], [ 0.86, n ], [ 0.5, UP ] ), d = f[ 0 ] * l[ 0 ] + f[ 1 ] * l[ 1 ] + f[ 2 ] * l[ 2 ]; return unit( plus( f, [ - d, l ] ) ); } );
	beast.push( { form: { kind: 'lofted', side: way.map( ( _, k ) => unit( cross( lines[ k ], backs[ k ] ) ) ), ends: [ 'round', 'round' ], line: way.map( ( { p, w } ): Station => [ ...p, w, 1.04 * w, 0.94 * w ] ), worked: { scales: [ { count: 17, long: 1.05, high: 0.11 * b, from: 0, to: 0.32, back: true }, { count: 7, long: 0.42, high: 0.09 * b, from: 0.33, to: 0.5, plates: true } ] } }, soft: 0.05 * b } );
	const fins: Placed[] = [];
	for ( let k = 0, s = 0; k < way.length - 1; k ++ ) {

		const p = way[ k ].p, q = way[ k + 1 ].p, long = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ), w = way[ k ].w, step = ( dragon ? 0.56 : 0.5 ) * Math.max( 0.35 * b, w );
		for ( ; s < long; s += step ) { const m = [ 0, 1, 2 ].map( ( e ) => p[ e ] + s / long * ( q[ e ] - p[ e ] ) ) as Vec, f = backs[ k ], l = lines[ k ]; if ( dragon ) fins.push( lockOf( plus( m, [ 0.92 * w, f ] ), plus( [ 0, 0, 0 ], [ 0.8, f ], [ - 0.7, l ] ), plus( [ 0, 0, 0 ], [ - 1, l ], [ 0.2, f ] ), 1.05 * w, 0.11 * w, { flat: 2.7, lines: 0, curl: 0.3 } ) ); }
		s -= long;

	}
	beast.push( ...grouped( fins, 6 ) );
	// ---- its end, its legs, its head
	const feet: Array<readonly [ number, number ]> = [];
	if ( dragon ) {

		for ( let k = - 2; k <= 2; k ++ ) beast.push( lockOf( way[ 1 ].p, plus( [ 0, 0, 0 ], [ - 1, lines[ 0 ] ], [ 0.42 * k, UP ], [ 0.12, way[ 0 ].n ] ), plus( [ 0, 0, 0 ], [ k || 0.5, UP ] ), ( 2.3 - 0.3 * Math.abs( k ) ) * b, 0.34 * b, { lines: 2, curl: 0.4 } ) );
		for ( const t of [ 0.36, 0.8 ] ) for ( const e of [ 1, - 1 ] as const ) {

			const t1 = t + 0.03 * e + odd( 0.015 ), w = girth( t1 ), a = angle( t1 ), y = height( t1 ), o = away( t1 ), to = ( s: number, u: number, d: number ): Vec => on( a + spin * s * w / ( R + b ), y + e * u * w, d ), f = round( a ), n = out_( a ), s = e > 0 ? 1 : 0.8;
			const hip = to( 0, 0.5, o + 0.25 * w ), knee = to( - 1.15, 1.55 * s, o + 0.6 * w ), wrist = to( 0.2, 2.2 * s, 0.3 * w ), side = unit( plus( [ 0, 0, 0 ], [ 0.5, f ], [ 0.8, n ] ) );
			beast.push( { form: { kind: 'joined', soft: 0.12 * w, of: [
				{ form: { kind: 'lofted', side, ends: [ 'round', 'round' ], line: [ [ ...hip, 0.62 * w, 0.68 * w ], [ ...to( - 0.6, 1.05 * s, o + 0.6 * w ), 0.5 * w, 0.54 * w ], [ ...knee, 0.36 * w, 0.38 * w ] ], worked: { scales: [ { count: 11, long: 1, high: 0.05 * w, from: 0, to: 1 } ] } } }, { form: { kind: 'limb', line: [ [ ...knee, 0.35 * w ], [ ...to( - 0.35, 1.95 * s, 0.6 * ( o + 0.5 * w ) ), 0.29 * w ], [ ...wrist, 0.26 * w ] ] } },
			] }, soft: 0.1 * w }, { form: { kind: 'joined', of: pawOf( wrist, plus( [ 0, 0, 0 ], [ 1, f ], [ 0.45 * e, UP ] ), n, 0.98 * w, { toes: 4, spread: 1.9, claws: 1.1 } ), soft: 0.03 * w }, soft: 0.06 * w } );
			for ( const k of [ - 1, 0, 1 ] ) beast.push( lockOf( to( - 0.95, 1.5 * s, o + 0.6 * w ), plus( [ 0, 0, 0 ], [ - 1, f ], [ 0.4 * k + 0.25 * e, UP ], [ 0.25, n ] ), plus( [ 0, 0, 0 ], [ e, UP ], [ 0.2 * k, n ] ), ( 1.35 - 0.2 * Math.abs( k ) ) * w, 0.2 * w, { lines: 1, curl: 0.45 } ) );
			feet.push( [ a, y + e * 1.7 * w ] );

		}

	}
	const tip = way[ way.length - 1 ], ta = END + spin * neck[ 2 ][ 0 ] * b / ( R + b ), size = ( dragon ? 3.7 : 2.8 ) * b, see = unit( plus( [ 0, 0, 0 ], [ rises ? 0.9 : 0.8, out_( ta ) ], [ rises ? 0.3 : 0.5, round( ta ) ], [ rises ? - 0.12 : 0.18, UP ] ) );
	beast.push( { form: { kind: 'joined', of: sized( dragon ? beastHead( { snout: 0.58, open: 0.4, horns: 'stag', mane: 'locks', whiskers: true, ...looks, seed } ) : serpentHead( looks.open ), size, plus( tip.p, [ 0.35 * b, see ], [ 0.25 * b, UP ] ), toward( see, odd( 0.1 ) ) ) }, soft: 0.1 * b } );
	// ---- clouds in what is left between the turns
	const many = Math.round( clouds * turns ), pitch = Math.abs( y1 - y0 ) / turns, room = Math.min( 0.56 * R, 0.3 * pitch );
	for ( let k = 0; k < many; k ++ ) {

		const t = ( k + 0.5 + odd( 0.25 ) ) / many * ( 1 - 0.5 / turns ), a = angle( t ), y = height( t ) + ( rises ? 0.5 : - 0.5 ) * pitch + odd( 0.06 * pitch );
		if ( feet.some( ( [ fa, fy ] ) => Math.abs( fy - y ) < 1.4 * room && Math.cos( fa - a ) > 0.6 ) || y > top - 0.9 * room || y < base + 0.7 * room ) continue;
		const own = room * ( 0.75 + 0.3 * rng() );
		beast.push( { form: { kind: 'joined', of: sized( cloudOf( own, rng, rng() < 0.5 ? 1 : - 1 ), 1, on( a, y, 0.02 * R ), [ 0, a, 0 ] ), soft: 0.02 * own }, soft: 0.03 * own } );

	}
	return { column, beast, stout: b, high: top + ( crown === 'dish' ? 0.77 * R : crown === 'block' ? 0.66 * R : 0 ) };

}

/** A serpent's head, plain and broad, about 0.65 across. */
export function serpentHead( open = 0.25 ): Placed[] {

	const side: Vec = [ - 1, 0, 0 ], ca = Math.cos( open ), sa = Math.sin( open ), jaw = ( y: number, z: number ): Vec => [ 0, - 0.06 + y * ca - ( z + 0.05 ) * sa, - 0.05 + ( z + 0.05 ) * ca + y * sa ], scales = [ { count: 13, long: 1, high: 0.012, from: 0, to: 0.34, back: true } ];
	return [
		{ form: { kind: 'lofted', side, square: 2.3, ends: [ 'round', 'round' ], line: [ [ 0, 0.02, - 0.3, 0.24, 0.17, 0.16 ], [ 0, 0.04, - 0.05, 0.33, 0.18, 0.12 ], [ 0, 0.03, 0.2, 0.26, 0.15, 0.08 ], [ 0, 0.01, 0.45, 0.17, 0.1, 0.065 ], [ 0, 0.0, 0.56, 0.11, 0.06, 0.05 ] ], worked: { scales } }, soft: 0.03 }, { form: { kind: 'lofted', side, square: 2.3, ends: [ 'round', 'round' ], line: [ [ ...jaw( - 0.02, - 0.12 ), 0.29, 0.06, 0.07 ], [ ...jaw( - 0.03, 0.2 ), 0.22, 0.05, 0.06 ], [ ...jaw( - 0.02, 0.5 ), 0.12, 0.035, 0.045 ] ] }, soft: 0.02 },
		{ form: { kind: 'limb', line: [ [ ...jaw( 0.06, 0.1 ), 0.03 ], [ ...jaw( 0.1, 0.5 ), 0.026 ], [ ...jaw( 0.03, 0.74 ), 0.02 ], [ ...jaw( - 0.1, 0.86 ), 0.01 ] ] }, soft: 0.01 },
		...[ 1, - 1 ].flatMap( ( e ): Placed[] => [
			{ form: { kind: 'ball', size: [ 0.13, 0.12, 0.13 ] }, at: [ e * 0.23, 0.12, 0.16 ], soft: 0.008 }, { form: { kind: 'limb', line: [ [ e * 0.1, 0.15, 0.3, 0.02 ], [ e * 0.22, 0.2, 0.17, 0.035 ], [ e * 0.31, 0.15, 0.0, 0.02 ] ] }, soft: 0.02 }, { form: { kind: 'ball', size: [ 0.04, 0.035, 0.05 ] }, at: [ e * 0.06, 0.06, 0.57 ], less: true },
			{ form: { kind: 'limb', line: [ [ e * 0.1, - 0.04, 0.47, 0.026 ], [ e * 0.105, - 0.17, 0.5, 0.005 ] ] }, soft: 0.006 },
		] ),
	];

}
