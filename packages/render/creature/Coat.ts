// A creature's coat, hair by hair: how long it is, how it lies and which colours it bears at every
// place of the body, and every hair grown from that.
//
// The kind gives a few dozen places ( Place ); between them everything passes over evenly. Hair grows on
// three levels, as it hangs together on a real animal: guides, which follow the skin round the body
// the way the coat flows; locks, which gather to the guides; hairs, which gather to the locks.
import { nearestOn, type Body } from './Creature.ts';
import { noise3, mulberry32, type Rng } from '../util/noise.ts';
import { HELD, spread, type Skin } from './Skin.ts';
import { nearest, solidsOf, type Volume } from './Volume.ts';
import { clamp, cross, mix, smooth, squareTo, sub, turned, unit, type Vec } from './Vec.ts';

/** The coat at one place. What a place leaves out is taken from the places round it. */
export interface Place {
	at: Vec;
	in?: string;
	/** how far its say carries */
	reach: number;
	/** only on skin that follows these bones */
	of?: string[];
	/** only on skin that looks this way */
	facing?: Vec;
	length: number;
	/** degrees the hair stands off the skin at its root, and at its tip */
	lift: number;
	lie?: number;
	/** the way it flows, or along the bone */
	flow: Vec | 'along';
	/** the share of hairs of each tone */
	tones: Record<string, number>;
	/** how thick it grows, 1 closing over the skin */
	thick?: number;
	/** how firmly the hairs hold together in locks, 0 to 1: up to 0.3 they lean to one another, and from there on they close to wisps that part from the next */
	lock?: number;
	/** how far its own weight bends it */
	droop?: number;
	/** how much more, or less, a hair strays, bows and waves here than the coat's `stray`, `arc` and `wave` say: a face's little, a loose bib's much */
	wild?: number;
	/** how stout the hair is here, against the coat's `width`: a soft neck's is fine, and there is the more of it */
	stout?: number;
}

/** A hair's colours, reflectance from root to tip: at even steps along it, at the shares of its length in `at`, or at the lengths before its tip in `ends`, for a band that is as long on a short hair as on a long one. `wool`: the colours of the under hair among it. */
export type Tone = { along: Vec[]; at?: number[]; ends?: number[]; wool?: Vec[]; vary?: number };

/** A marking: hair within these volumes bears another tone, or none grows. */
export interface Mark { tones: Record<string, number>; on: Volume[]; soft: number; ragged?: number; grain?: number; of?: string[]; share?: number }

export interface CoatNumbers {
	places: Place[];
	tones: Record<string, Tone>;
	marks: Mark[];
	/** where no hair grows */
	bare: Volume[];
	/** The long outer hairs. Only so much of each is seen as the ones over it leave: with a cover of ten, a tenth. `many`: no fewer than these to a square of skin, however long they are. */
	outer: Growing & { many?: number };
	/** the wool under them: a bed no eye sees through, `long` of the outer hair's length */
	wool: Growing & { long: number };
	/** how far the tip of a lock, and of a hair in it, strays from its neighbours' way, in shares of its length: a sleek coat's little, a winter coat's much */
	stray: [ number, number ];
	/** how far a long hair bows to one side on its way, in shares of its length: no two bow alike, so that they cross */
	arc?: number;
	/** how a hair waves: the length of a wave, and how far it swings */
	wave?: [ number, number ];
	/** The hairs that meet in one point: how far such tufts stand apart ( in shares of the hair's length, no less and no more than ), and how much of the way to their point the hairs go where `lock` is 1. */
	tuft?: { apart: [ number, number, number ]; grip: number };
	/** What a hair is made of, for the renderer: how much of its light meets the core. */
	fibre?: { core: number };
}

export interface Growing {
	/** a hair's width at no length, what each unit of length adds, and the most it grows to */
	width: [ number, number, number? ];
	/** how many times over they cover the skin */
	cover: number;
}

/** The coat's numbers at every point of the skin. */
export interface Lie {
	length: Float32Array;
	lift: Float32Array;
	lie: Float32Array;
	thick: Float32Array;
	lock: Float32Array;
	droop: Float32Array;
	wild: Float32Array;
	stout: Float32Array;
	flow: Float32Array;
	toneNames: string[];
	/** points × tones */
	tones: Float32Array;
}

const DEG = Math.PI / 180;

export function lieOf( body: Body, coat: CoatNumbers ): Lie {

	const { skin, bones, frames, kind } = body, P = skin.position, N = skin.normal, n = P.length / 3, toneNames = Object.keys( coat.tones ), T = toneNames.length;
	const along = bones.names.map( ( _, i ) => unit( sub( bones.to[ i ], bones.from[ i ] ) ) );
	// (how much a point follows the bones that something is meant for)
	const bonesOf = ( of: string[] | undefined ) => of && bones.names.map( ( b ) => of.some( ( o ) => b === o || b.startsWith( o + '.' ) || ( o.endsWith( '*' ) && b.startsWith( o.slice( 0, - 1 ) ) ) ) );
	const share = ( on: boolean[], i: number ) => { let b = 0; for ( let k = i * HELD; k < ( i + 1 ) * HELD; k ++ ) if ( on[ skin.bone[ k ] ] ) b += skin.held[ k ]; return b; };
	const places = coat.places.map( ( p ) => {

		const f = p.in ? frames[ p.in ] : null, way = ( v: Vec ) => f ? turned( f.turn, v ) : v;
		return { ...p, at: f ? ( [ 0, 1, 2 ].map( ( i ) => f.at[ i ] + turned( f.turn, p.at )[ i ] ) as Vec ) : p.at, flow: p.flow === 'along' ? null : unit( way( p.flow ) ), facing: p.facing && unit( way( p.facing ) ), on: bonesOf( p.of ), tone: toneNames.map( ( t ) => p.tones[ t ] ?? 0 ) };

	} );
	// (a place is meant on the skin, wherever this body has it: it goes to the nearest point of its bones' skin that looks its way)
	for ( const p of places ) {

		const { on, facing: f } = p, i = nearestOn( skin, p.at, 2 * p.reach, ( q ) => ! skin.bare[ q ] && ! ( f && N[ q * 3 ] * f[ 0 ] + N[ q * 3 + 1 ] * f[ 1 ] + N[ q * 3 + 2 ] * f[ 2 ] < 0.3 ) && ! ( on && share( on, q ) < 0.5 ) );
		if ( i >= 0 ) p.at = [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ];

	}
	for ( const p of coat.places ) for ( const t of Object.keys( p.tones ) ) if ( ! toneNames.includes( t ) ) throw new Error( `no tone '${ t }' in the coat of ${ kind.name }` );
	const W = 11 + T;
	let all: Float32Array = new Float32Array( n * W );
	for ( let i = 0; i < n; i ++ ) {

		const px = P[ i * 3 ], s = px < 0 ? - 1 : 1, x = Math.abs( px ), y = P[ i * 3 + 1 ], z = P[ i * 3 + 2 ], nx = N[ i * 3 ] * s, ny = N[ i * 3 + 1 ], nz = N[ i * 3 + 2 ], o = i * W;
		let sum = 0;
		for ( const p of places ) {

			const d2 = ( ( x - p.at[ 0 ] ) ** 2 + ( y - p.at[ 1 ] ) ** 2 + ( z - p.at[ 2 ] ) ** 2 ) / ( p.reach * p.reach );
			let w = Math.exp( - 0.5 * Math.min( d2, 60 ) ) + 1e-14 / ( 1 + d2 );
			if ( p.facing ) w *= smooth( - 0.25, 0.35, nx * p.facing[ 0 ] + ny * p.facing[ 1 ] + nz * p.facing[ 2 ] ) + 1e-6;
			if ( p.on ) w *= share( p.on, i ) ** 2 + 1e-6;
			sum += w;
			all[ o ] += w * p.length; all[ o + 1 ] += w * p.lift; all[ o + 2 ] += w * ( p.lie ?? p.lift * 0.4 ); all[ o + 3 ] += w * ( p.thick ?? 1 ); all[ o + 4 ] += w * ( p.lock ?? 0.6 ); all[ o + 5 ] += w * ( p.droop ?? 0 ); all[ o + 9 ] += w * ( p.wild ?? 1 ); all[ o + 10 ] += w * ( p.stout ?? 1 );
			let f = p.flow;
			if ( ! f ) {

				const a: Vec = [ 0, 0, 0 ];
				for ( let k = i * HELD; k < ( i + 1 ) * HELD; k ++ ) for ( let c = 0; c < 3; c ++ ) a[ c ] += skin.held[ k ] * along[ skin.bone[ k ] ][ c ];
				f = unit( [ a[ 0 ] * s, a[ 1 ], a[ 2 ] ] );

			}
			all[ o + 6 ] += w * f[ 0 ] * s; all[ o + 7 ] += w * f[ 1 ]; all[ o + 8 ] += w * f[ 2 ];
			for ( let t = 0; t < T; t ++ ) all[ o + 11 + t ] += w * p.tone[ t ];

		}
		for ( let k = 0; k < W; k ++ ) all[ o + k ] /= sum;

	}
	all = spread( skin, all, W, 6 );

	// the markings, each over the ones before it, then what stays bare
	for ( const mark of coat.marks ) {

		const on = solidsOf( mark.on, frames ), tone = toneNames.map( ( t ) => mark.tones[ t ] ?? 0 ), grain = mark.grain ?? 8, ragged = mark.ragged ?? 0, only = bonesOf( mark.of );
		for ( let i = 0; i < n; i ++ ) {

			const x = P[ i * 3 ], y = P[ i * 3 + 1 ], z = P[ i * 3 + 2 ];
			const d = nearest( on, Math.abs( x ), y, z ) + ragged * ( noise3( x / grain, y / grain, z / grain ) + 0.5 * noise3( 2.3 * x / grain, 2.3 * y / grain, 2.3 * z / grain ) );
			let k = smooth( mark.soft, - mark.soft, d ) * ( mark.share ?? 1 );
			if ( only && k > 0 ) k *= smooth( 0.3, 0.7, share( only, i ) );
			if ( k > 0 ) for ( let t = 0; t < T; t ++ ) all[ i * W + 11 + t ] = mix( all[ i * W + 11 + t ], tone[ t ], k );

		}

	}
	const bare = solidsOf( coat.bare, frames );
	const out: Lie = { length: new Float32Array( n ), lift: new Float32Array( n ), lie: new Float32Array( n ), thick: new Float32Array( n ), lock: new Float32Array( n ), droop: new Float32Array( n ), wild: new Float32Array( n ), stout: new Float32Array( n ), flow: new Float32Array( n * 3 ), toneNames, tones: new Float32Array( n * T ) };
	for ( let i = 0; i < n; i ++ ) {

		const o = i * W, x = Math.abs( P[ i * 3 ] ), y = P[ i * 3 + 1 ], z = P[ i * 3 + 2 ];
		const thick = skin.bare[ i ] ? 0 : all[ o + 3 ] * smooth( - 0.3, 0.5, nearest( bare, x, y, z ) );
		out.length[ i ] = all[ o ]; out.lift[ i ] = all[ o + 1 ] * DEG; out.lie[ i ] = all[ o + 2 ] * DEG; out.thick[ i ] = thick; out.lock[ i ] = all[ o + 4 ]; out.droop[ i ] = all[ o + 5 ]; out.wild[ i ] = all[ o + 9 ]; out.stout[ i ] = all[ o + 10 ];
		const f = squareTo( [ all[ o + 6 ], all[ o + 7 ], all[ o + 8 ] ], [ N[ i * 3 ], N[ i * 3 + 1 ], N[ i * 3 + 2 ] ] );
		out.flow.set( f, i * 3 );
		for ( let t = 0; t < T; t ++ ) out.tones[ i * T + t ] = all[ o + 11 + t ];

	}
	return out;

}

/** Lines standing on the skin, each of `K` points: root first. */
export interface Strands {
	count: number;
	steps: number;
	point: Float32Array;
	/** the triangle each stands on, and where in it */
	triangle: Uint32Array;
	corner: Float32Array;
	length: Float32Array;
}
export interface Hairs extends Strands {
	tone: Uint8Array;
	/** 1 for a long outer hair */
	outer: Uint8Array;
	width: Float32Array;
	/** how much lighter or darker than its tone, in the tone's own `vary`: hairs of a lock go together */
	shade: Float32Array;
}

export interface Growth {
	seed: number;
	/** No hair is thinner than this, there are fewer instead: a picture that shows no single hair needs no more. */
	least: number;
	/** only within this of a place, for a picture that shows no more */
	within?: { at: Vec; reach: number };
	steps?: number;
}

// (kept within what one sees: among a million hairs the odd one would stand out far beyond the rest)
const gauss = ( rng: Rng ) => clamp( Math.sqrt( - 2 * Math.log( 1 - rng() ) ) * Math.cos( 2 * Math.PI * rng() ), - 2.1, 2.1 );

/** The places a count of strands stands at: a triangle and a point in it, as many to an area as `density` says. */
function scatter( skin: Skin, density: Float32Array, rng: Rng, within: Growth['within'] ) {

	const I = skin.index, P = skin.position, triangle: number[] = [], corner: number[] = [];
	let left = 0;
	for ( let t = 0; t < I.length; t += 3 ) {

		const a = I[ t ] * 3, b = I[ t + 1 ] * 3, c = I[ t + 2 ] * 3, d = ( density[ a / 3 ] + density[ b / 3 ] + density[ c / 3 ] ) / 3;
		if ( d <= 0 || within && Math.hypot( P[ a ] - within.at[ 0 ], P[ a + 1 ] - within.at[ 1 ], P[ a + 2 ] - within.at[ 2 ] ) > within.reach ) continue;
		const ux = P[ b ] - P[ a ], uy = P[ b + 1 ] - P[ a + 1 ], uz = P[ b + 2 ] - P[ a + 2 ], vx = P[ c ] - P[ a ], vy = P[ c + 1 ] - P[ a + 1 ], vz = P[ c + 2 ] - P[ a + 2 ];
		left += d * 0.5 * Math.hypot( uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx );
		while ( left > 0 ) {

			if ( rng() < left ) {

				let p = rng(), q = rng();
				if ( p + q > 1 ) { p = 1 - p; q = 1 - q; }
				triangle.push( t / 3 );
				corner.push( 1 - p - q, p );

			}
			left -= 1;

		}
		left = Math.max( 0, left );

	}
	return { triangle, corner };

}

/** Strands' roots in boxes, to find those near a point. */
class Roots {

	private readonly box = new Map<number, number[]>();
	private readonly s: Strands;
	private readonly normal: Float32Array;
	private readonly w: number;
	constructor( s: Strands, normal: Float32Array, w: number ) {

		this.s = s; this.normal = normal; this.w = w;
		for ( let i = 0; i < s.count; i ++ ) {

			const o = i * s.steps * 3, k = this.key( Math.floor( s.point[ o ] / w ), Math.floor( s.point[ o + 1 ] / w ), Math.floor( s.point[ o + 2 ] / w ) ), b = this.box.get( k );
			if ( b ) b.push( i ); else this.box.set( k, [ i ] );

		}

	}
	private key( x: number, y: number, z: number ) { return ( x + 1024 ) * 4194304 + ( y + 1024 ) * 2048 + ( z + 1024 ); }
	/** The three nearest whose skin looks much the same way, and how far they are. */
	three( x: number, y: number, z: number, nx: number, ny: number, nz: number, found: Int32Array, far: Float64Array ) {

		const { point, steps } = this.s, w = this.w, X = Math.floor( x / w ), Y = Math.floor( y / w ), Z = Math.floor( z / w );
		found.fill( - 1 ); far.fill( Infinity );
		for ( let r = 1; r <= 3; r ++ ) {

			for ( let i = - r; i <= r; i ++ ) for ( let j = - r; j <= r; j ++ ) for ( let k = - r; k <= r; k ++ ) {

				if ( r > 1 && Math.max( Math.abs( i ), Math.abs( j ), Math.abs( k ) ) < r ) continue;
				const b = this.box.get( this.key( X + i, Y + j, Z + k ) );
				if ( ! b ) continue;
				for ( const q of b ) {

					const o = q * steps * 3, d = ( point[ o ] - x ) ** 2 + ( point[ o + 1 ] - y ) ** 2 + ( point[ o + 2 ] - z ) ** 2;
					if ( d >= far[ 2 ] || this.normal[ q * 3 ] * nx + this.normal[ q * 3 + 1 ] * ny + this.normal[ q * 3 + 2 ] * nz < 0.35 ) continue;
					let at = 2;
					while ( at > 0 && far[ at - 1 ] > d ) { far[ at ] = far[ at - 1 ]; found[ at ] = found[ at - 1 ]; at --; }
					far[ at ] = d; found[ at ] = q;

				}

			}
			if ( found[ 0 ] >= 0 && r > 1 || found[ 2 ] >= 0 ) return;

		}

	}

}

/** Every hair of the coat, in the resting body. */
export function growCoat( body: Body, coat: CoatNumbers, lie: Lie, growth: Growth ): Hairs {

	const { skin } = body, P = skin.position, N = skin.normal, I = skin.index, n = P.length / 3, K = growth.steps ?? 8, rng = mulberry32( growth.seed ), T = lie.toneNames.length;
	const at = ( field: Float32Array, t: number, u: number, v: number ) => field[ I[ t * 3 ] ] * u + field[ I[ t * 3 + 1 ] ] * v + field[ I[ t * 3 + 2 ] ] * ( 1 - u - v );
	const vec = ( field: Float32Array, t: number, u: number, v: number, out: Vec ) => { const a = I[ t * 3 ] * 3, b = I[ t * 3 + 1 ] * 3, c = I[ t * 3 + 2 ] * 3, w = 1 - u - v; for ( let k = 0; k < 3; k ++ ) out[ k ] = field[ a + k ] * u + field[ b + k ] * v + field[ c + k ] * w; return out; };
	const roomy = ( share: number, least: number, most: number ) => Float32Array.from( { length: n }, ( _, i ) => lie.thick[ i ] > 0.02 && lie.length[ i ] > 0.3 ? 1 / clamp( lie.length[ i ] * share, least, most ) ** 2 : 0 );
	const strands = ( count: number, spots: { triangle: number[]; corner: number[] } ): Strands => ( { count, steps: K, point: new Float32Array( count * K * 3 ), triangle: Uint32Array.from( spots.triangle ), corner: Float32Array.from( spots.corner ), length: new Float32Array( count ) } );

	// guides: each follows the skin the way the coat flows, standing off it by its lift
	const wideGuide = roomy( 0.15, 1.5, 7 ), margin = growth.within && { at: growth.within.at, reach: growth.within.reach * 1.15 + 20 };
	const gs = scatter( skin, wideGuide, rng, margin ), guides = strands( gs.triangle.length, gs ), guideN = new Float32Array( guides.count * 3 );
	const p: Vec = [ 0, 0, 0 ], q: Vec = [ 0, 0, 0 ];
	const walk = ( v: number, x: number, y: number, z: number ) => {

		let d = ( P[ v * 3 ] - x ) ** 2 + ( P[ v * 3 + 1 ] - y ) ** 2 + ( P[ v * 3 + 2 ] - z ) ** 2;
		for ( let turn = 0; turn < 60; turn ++ ) {

			let next = - 1;
			for ( let k = skin.start[ v ]; k < skin.start[ v + 1 ]; k ++ ) { const o = skin.round[ k ], e = ( P[ o * 3 ] - x ) ** 2 + ( P[ o * 3 + 1 ] - y ) ** 2 + ( P[ o * 3 + 2 ] - z ) ** 2; if ( e < d ) { d = e; next = o; } }
			if ( next < 0 ) return v;
			v = next;

		}
		return v;

	};
	for ( let g = 0; g < guides.count; g ++ ) {

		const t = guides.triangle[ g ], u = guides.corner[ g * 2 ], v = guides.corner[ g * 2 + 1 ];
		vec( P, t, u, v, p ); vec( N, t, u, v, q );
		guideN.set( unit( q ), g * 3 );
		// (tufts stand and lie by turns, and no two point quite the same way: that is what breaks a coat into flakes)
		const L = at( lie.length, t, u, v ), wave = 0.9 / L, loose = Math.min( 0.42, at( lie.lock, t, u, v ) ), swell = 1.5 * loose * noise3( p[ 0 ] * wave, p[ 1 ] * wave, p[ 2 ] * wave ), long = L * ( 1 + 0.04 * gauss( rng ) + 0.1 * swell ), step = long / ( K - 1 );
		const lift = at( lie.lift, t, u, v ) * ( 1 + 0.6 * swell ) + 0.26 * loose * gauss( rng ), low = at( lie.lie, t, u, v ) * ( 1 + 0.6 * swell ), droop = at( lie.droop, t, u, v ), aside = loose * ( 0.42 * gauss( rng ) + 0.5 * noise3( p[ 0 ] * wave + 9, p[ 1 ] * wave, p[ 2 ] * wave ) );
		guides.length[ g ] = long;
		// (a hair goes the way its root sends it and leans only a little with the flow it passes: it bridges a hollow of the skin, it does not fold into it)
		const sent = vec( lie.flow, t, u, v, [ 0, 0, 0 ] );
		let from = I[ t * 3 ], way: Vec | null = null;
		const o = g * K * 3;
		guides.point.set( p, o );
		for ( let i = 1; i < K; i ++ ) {

			from = walk( from, p[ 0 ], p[ 1 ], p[ 2 ] );
			const s = ( i - 0.5 ) / ( K - 1 ), a = mix( lift, low, Math.sqrt( s ) ), nn: Vec = [ N[ from * 3 ], N[ from * 3 + 1 ], N[ from * 3 + 2 ] ], f = squareTo( [ mix( sent[ 0 ], lie.flow[ from * 3 ], 0.3 ), mix( sent[ 1 ], lie.flow[ from * 3 + 1 ], 0.3 ), mix( sent[ 2 ], lie.flow[ from * 3 + 2 ], 0.3 ) ], nn ), side = cross( nn, f );
			const c = Math.cos( a ), e = Math.sin( a );
			let d: Vec = [ 0, 1, 2 ].map( ( k ) => ( f[ k ] * Math.cos( aside ) + side[ k ] * Math.sin( aside ) ) * c + nn[ k ] * e ) as Vec;
			d[ 1 ] -= droop * s;
			d = unit( way ? [ mix( way[ 0 ], d[ 0 ], 0.6 ), mix( way[ 1 ], d[ 1 ], 0.6 ), mix( way[ 2 ], d[ 2 ], 0.6 ) ] : d );
			way = d;
			for ( let k = 0; k < 3; k ++ ) p[ k ] += d[ k ] * step;
			// (never into the skin)
			const h = ( p[ 0 ] - P[ from * 3 ] ) * nn[ 0 ] + ( p[ 1 ] - P[ from * 3 + 1 ] ) * nn[ 1 ] + ( p[ 2 ] - P[ from * 3 + 2 ] ) * nn[ 2 ], least = 0.02 * long * Math.min( 1, i / 2 );
			if ( h < least ) for ( let k = 0; k < 3; k ++ ) p[ k ] += nn[ k ] * ( least - h );
			guides.point.set( p, o + i * 3 );

		}

	}

	// what stands between them: led by the three nearest, gathered to the first of them toward the tip
	const found = new Int32Array( 3 ), far = new Float64Array( 3 );
	const between = ( out: Strands, i: number, led: Strands, roots: Roots, nn: Vec, long: ( led: number ) => number, gather: number, stray: number, frizz: number, waves: number, swing: number ) => {

		const t = out.triangle[ i ], u = out.corner[ i * 2 ], v = out.corner[ i * 2 + 1 ], o = i * K * 3, G = led.point;
		vec( P, t, u, v, p );
		roots.three( p[ 0 ], p[ 1 ], p[ 2 ], nn[ 0 ], nn[ 1 ], nn[ 2 ], found, far );
		if ( found[ 0 ] < 0 ) return false;
		const w = [ 0, 0, 0 ];
		let sum = 0;
		for ( let k = 0; k < 3; k ++ ) if ( found[ k ] >= 0 ) sum += w[ k ] = 1 / ( far[ k ] + 0.1 * far[ 0 ] + 1e-6 );
		const L = long( led.length[ found[ 0 ] ] ), first = found[ 0 ] * K * 3, share = Math.min( 1, L / led.length[ found[ 0 ] ] );
		out.length[ i ] = L;
		const e1 = gauss( rng ) * stray, e2 = gauss( rng ) * stray, e3 = gauss( rng ) * stray * 0.7, f1 = rng() * 6.28, f2 = rng() * 6.28, turns = waves * ( 0.6 + 0.8 * rng() );
		// ( it swings to one side and back, each hair in its own plane; a short one has no room for a whole wave )
		const beats = coat.wave ? 6.28 * L / coat.wave[ 0 ] * ( 0.7 + 0.6 * rng() ) : 0, reach = coat.wave ? swing * coat.wave[ 1 ] * Math.min( 1, L / coat.wave[ 0 ] ) : 0, w0 = rng() * 6.28, w1 = rng() * 6.28, w2 = rng() * 2 - 1, w3 = Math.sqrt( 1 - w2 * w2 );
		for ( let j = 0; j < K; j ++ ) {

			const s = j / ( K - 1 ), at = s * share * ( K - 1 ), a = Math.min( K - 2, Math.floor( at ) ), b = at - a, pull = gather * s ** 1.4, bend = s ** 1.7 * L, curl = frizz * L * Math.sqrt( s ), swung = reach * Math.sin( w0 + s * beats ) * Math.min( 1, 3 * s );
			for ( let k = 0; k < 3; k ++ ) {

				let d = 0;
				for ( let g = 0; g < 3; g ++ ) if ( w[ g ] ) { const q = found[ g ] * K * 3; d += w[ g ] / sum * ( mix( G[ q + a * 3 + k ], G[ q + a * 3 + 3 + k ], b ) - G[ q + k ] ); }
				const own = p[ k ] + d, lead = mix( G[ first + a * 3 + k ], G[ first + a * 3 + 3 + k ], b );
				out.point[ o + j * 3 + k ] = own + ( lead - own ) * pull + bend * ( k === 0 ? e1 : k === 1 ? e2 : e3 ) + ( j ? curl * ( k === 1 ? Math.sin( f1 + s * turns ) : k === 0 ? Math.cos( f2 + s * turns ) : Math.sin( f2 + 1.3 + s * turns ) ) : 0 ) + swung * ( k === 0 ? w3 * Math.cos( w1 ) : k === 1 ? w3 * Math.sin( w1 ) : w2 );

			}

		}
		return true;

	};
	const tuft = coat.tuft ?? { apart: [ 0.036, 0.5, 2.2 ], grip: 0 };
	const ls = scatter( skin, roomy( ...tuft.apart ), rng, margin ), locks = strands( ls.triangle.length, ls ), lockN = new Float32Array( locks.count * 3 ), byGuide = new Roots( guides, guideN, 5 );
	for ( let i = 0; i < locks.count; i ++ ) {

		const t = locks.triangle[ i ], u = locks.corner[ i * 2 ], v = locks.corner[ i * 2 + 1 ], nn = unit( vec( N, t, u, v, q ) );
		lockN.set( nn, i * 3 );
		const own = at( lie.length, t, u, v ), hold = at( lie.lock, t, u, v ), wild = at( lie.wild, t, u, v );
		// (they lean together to the tuft's tip, and end at different depths: the ones before stand out light against the ones behind)
		between( locks, i, guides, byGuide, nn, ( led ) => 0.5 * ( led + own ) * ( 1 + 0.13 * gauss( rng ) ), Math.min( 0.9, 1.7 * hold ), coat.stray[ 0 ] * wild, 0, 0, wild );

	}

	// the hairs: as many as cover the skin, given their length and width. What stands covers less than what lies
	const byLock = new Roots( locks, lockN, 2 ), lockShade = Float32Array.from( { length: locks.count }, () => gauss( rng ) ), lockDraw = Float32Array.from( { length: locks.count }, () => rng() );
	const drawn = ( g: Growing, L: number, stout: number ) => stout * Math.min( g.width[ 2 ] ?? Infinity, g.width[ 0 ] + g.width[ 1 ] * L ), wide = ( g: Growing, L: number, stout: number ) => Math.max( growth.least, drawn( g, L, stout ) );
	const grown = [ { of: coat.outer, long: 1, many: coat.outer.many ?? 0 }, { of: coat.wool, long: coat.wool.long, many: 0 } ].map( ( { of, long, many } ) => scatter( skin, Float32Array.from( { length: n }, ( _, i ) => {

		const L = lie.length[ i ], stout = lie.stout[ i ], flat = Math.max( 0.35, Math.cos( mix( lie.lift[ i ], lie.lie[ i ], 0.6 ) ) );
		return lie.thick[ i ] <= 0.02 || L < 0.3 ? 0 : lie.thick[ i ] * Math.max( of.cover / ( long * L * wide( of, L, stout ) * flat ), many * drawn( of, L, 1 ) / wide( of, L, stout ) );

	} ), rng, growth.within ) );
	const outers = grown[ 0 ].triangle.length, count = outers + grown[ 1 ].triangle.length, spots = { triangle: grown[ 0 ].triangle.concat( grown[ 1 ].triangle ), corner: grown[ 0 ].corner.concat( grown[ 1 ].corner ) };
	const hairs: Hairs = { ...strands( count, spots ), tone: new Uint8Array( count ), outer: new Uint8Array( count ), width: new Float32Array( count ), shade: new Float32Array( count ) };
	for ( let i = 0; i < count; i ++ ) {

		const t = hairs.triangle[ i ], u = hairs.corner[ i * 2 ], v = hairs.corner[ i * 2 + 1 ], nn = unit( vec( N, t, u, v, q ) ), outer = i < outers, own = at( lie.length, t, u, v ), hold = at( lie.lock, t, u, v ), wild = at( lie.wild, t, u, v ), stray = outer && rng() < 0.07;
		// (short hair that holds to no lock lies as even as velvet)
		const bound = Math.min( 1, 4 * hold );
		const ok = between( hairs, i, locks, byLock, nn, ( led ) => outer ? led * ( 1 + ( stray ? 0.14 : 0.1 ) * gauss( rng ) ) : own * coat.wool.long * ( 1 + 0.18 * gauss( rng ) ), stray ? 0.1 * bound : outer ? tuft.grip ? tuft.grip * bound + ( 0.95 - tuft.grip ) * Math.max( 0, hold - 0.3 ) / 0.7 : 0.25 * bound + 0.3 * hold : 0.5 * hold, wild * ( stray ? 0.1 + coat.stray[ 1 ] : outer ? coat.stray[ 1 ] : 0.03 + coat.stray[ 1 ] ), wild * ( outer ? coat.arc ?? 0.02 : 0.016 ), outer ? 3 : 8, wild * 0.6 ), lock = ok ? found[ 0 ] : 0;
		if ( ! ok ) { vec( P, t, u, v, p ); for ( let j = 0; j < K; j ++ ) hairs.point.set( [ p[ 0 ] + nn[ 0 ] * j * own / K, p[ 1 ] + nn[ 1 ] * j * own / K, p[ 2 ] + nn[ 2 ] * j * own / K ], ( i * K + j ) * 3 ); }
		hairs.outer[ i ] = outer ? 1 : 0;
		hairs.width[ i ] = wide( outer ? coat.outer : coat.wool, own, at( lie.stout, t, u, v ) ) * ( 0.85 + 0.3 * rng() );
		hairs.shade[ i ] = 0.5 * bound * lockShade[ lock ] + 0.9 * gauss( rng );
		// (which tone: by its shares there; a lock is mostly of one)
		let draw = rng() < bound ? ( lockDraw[ lock ] + 0.6 * rng() ) % 1 : rng(), tone = 0, sum = 0;
		for ( let k = 0; k < T; k ++ ) sum += at2( lie.tones, T, k, I, t, u, v );
		draw *= sum;
		for ( let k = 0; k < T; k ++ ) { draw -= at2( lie.tones, T, k, I, t, u, v ); if ( draw <= 0 ) { tone = k; break; } }
		hairs.tone[ i ] = tone;

	}
	return hairs;

}

const at2 = ( f: Float32Array, wide: number, k: number, I: Uint32Array, t: number, u: number, v: number ) => f[ I[ t * 3 ] * wide + k ] * u + f[ I[ t * 3 + 1 ] * wide + k ] * v + f[ I[ t * 3 + 2 ] * wide + k ] * ( 1 - u - v );
