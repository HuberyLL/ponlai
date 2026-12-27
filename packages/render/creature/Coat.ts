// Every hair of a coat, grown from what it is like at each place of the body ( Lie ).
//
// Hair grows on three levels, as it hangs together on a real animal: guides, which follow the skin round
// the body the way the coat flows; locks, which gather to the guides; hairs, which gather to the locks.
import type { Sort } from './Fur.ts';
import { noise3, mulberry32, type Rng } from '../util/noise.ts';
import type { Skin } from './Skin.ts';
import { add, blend, clamp, cross, mix, squareTo, turnAbout, turned, unit, smooth, type Vec } from './Vec.ts';

/** A hair's colours, reflectance from root to tip: at even steps along it, at the shares of its length in `at`, or at the lengths before its tip in `ends`, for a band that is as long on a short hair as on a long one. `wool`: the colours of the under hair among it; `guard`: of the few that stand out over it, at even steps. */
export type Tone = { along: Vec[]; at?: number[]; ends?: number[]; wool?: Vec[]; guard?: Vec[]; vary?: number; lustre?: number };

export interface Growing {
	/** a hair's width at no length, what each unit of length adds, and the most it grows to */
	width: [ number, number, number? ];
	/** how many times over they cover the skin */
	cover: number;
}

/** The coat's numbers at every point of the skin. */
export interface Lie {
	length: Float32Array;
	/** how far the hair stands off the skin at its root, and at its tip, radians */
	lift: Float32Array;
	lie: Float32Array;
	/** how thick it grows, 1 closing over the skin */
	thick: Float32Array;
	/** how firmly the hairs hold together in locks, 0 to 1: up to 0.3 they lean to one another, and from there on they close to wisps that part from the next */
	lock: Float32Array;
	/** how far its own weight bends it */
	droop: Float32Array;
	/** how far it curls up and back by its tip, radians */
	curl: Float32Array;
	/** how far its own weight leads it, 0 to 1: down over the skin that bears it, and straight down from where it hangs free */
	hang: Float32Array;
	/** how far it falls to one side: in the body's middle, to either, by patches */
	aside: Float32Array;
	/** how much more, or less, a hair and the tuft it stands in stray, bow and wave here than their sort says: a loose bib's much, a combed tail's hardly */
	wild: Float32Array;
	/** how stout the hair is here, against the sort's `width`: a soft neck's is fine, and there is the more of it */
	stout: Float32Array;
	/** the way it flows over the skin */
	flow: Float32Array;
	toneNames: string[];
	/** points × tones */
	tones: Float32Array;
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
	/** 1 for an outer hair, 2 for one of the few that stand out over the rest, 0 for wool */
	outer: Uint8Array;
	width: Float32Array;
	/** how much lighter or darker than its tone, in the tone's own `vary`: mostly by patches and locks, less from hair to hair */
	shade: Float32Array;
}

export interface Growth {
	seed: number;
	/** No hair is thinner than this, there are fewer instead: a picture that shows no single hair needs no more. */
	least: number;
	/** No more hairs than about so many: where `least` would ask for more, all that are drawn at it are drawn thicker. */
	most?: number;
	/** only within this of a place, for a picture that shows no more */
	within?: { at: Vec; reach: number };
	/** Within `reach` of a place it may be as thin as `fine`, and from there on it gets thicker with the way, up to `least`: a picture taken from near by, with the rest of the animal behind. */
	near?: { at: Vec; reach: number; fine: number };
	steps?: number;
}

// (kept within what one sees: among a million hairs the odd one would stand out far beyond the rest)
const gauss = ( rng: Rng ) => clamp( Math.sqrt( - 2 * Math.log( 1 - rng() ) ) * Math.cos( 2 * Math.PI * rng() ), - 2.1, 2.1 );
// ( noise in patches so wide, spread about as widely as `gauss` is )
const patchy = ( x: number, y: number, z: number, wide: number, seed: number ) => 3.6 * noise3( x / wide + seed, y / wide + 0.5 * seed, z / wide - seed );

/** How many strands a density comes to over the whole skin. */
function amount( { index: I, position: P }: Skin, density: Float32Array ) {

	let all = 0;
	for ( let t = 0; t < I.length; t += 3 ) {

		const [ a, b, c ] = [ I[ t ] * 3, I[ t + 1 ] * 3, I[ t + 2 ] * 3 ], x = cross( [ P[ b ] - P[ a ], P[ b + 1 ] - P[ a + 1 ], P[ b + 2 ] - P[ a + 2 ] ], [ P[ c ] - P[ a ], P[ c + 1 ] - P[ a + 1 ], P[ c + 2 ] - P[ a + 2 ] ] );
		all += ( density[ a / 3 ] + density[ b / 3 ] + density[ c / 3 ] ) / 6 * Math.hypot( ...x );

	}
	return all;

}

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
	private readonly turns: number;
	/** `w`: a box's breadth, `apart`: as far as two of them stand from each other at the most */
	constructor( s: Strands, normal: Float32Array, w: number, apart = w ) {

		this.s = s; this.normal = normal; this.w = w; this.turns = Math.max( 3, Math.ceil( 1.5 * apart / w ) );
		for ( let i = 0; i < s.count; i ++ ) {

			const o = i * s.steps * 3, k = this.key( Math.floor( s.point[ o ] / w ), Math.floor( s.point[ o + 1 ] / w ), Math.floor( s.point[ o + 2 ] / w ) ), b = this.box.get( k );
			if ( b ) b.push( i ); else this.box.set( k, [ i ] );

		}

	}
	private key( x: number, y: number, z: number ) { return ( x + 1024 ) * 4194304 + ( y + 1024 ) * 2048 + ( z + 1024 ); }
	/** The three nearest whose skin looks much the same way ( `like`: the least its normal may have in common ), and how far they are. */
	three( x: number, y: number, z: number, nx: number, ny: number, nz: number, found: Int32Array, far: Float64Array, like = 0.35 ) {

		const { point, steps } = this.s, w = this.w, X = Math.floor( x / w ), Y = Math.floor( y / w ), Z = Math.floor( z / w );
		found.fill( - 1 ); far.fill( Infinity );
		for ( let r = 1; r <= this.turns; r ++ ) {

			for ( let i = - r; i <= r; i ++ ) for ( let j = - r; j <= r; j ++ ) for ( let k = - r; k <= r; k ++ ) {

				if ( r > 1 && Math.max( Math.abs( i ), Math.abs( j ), Math.abs( k ) ) < r ) continue;
				const b = this.box.get( this.key( X + i, Y + j, Z + k ) );
				if ( ! b ) continue;
				for ( const q of b ) {

					const o = q * steps * 3, d = ( point[ o ] - x ) ** 2 + ( point[ o + 1 ] - y ) ** 2 + ( point[ o + 2 ] - z ) ** 2;
					if ( d >= far[ 2 ] || this.normal[ q * 3 ] * nx + this.normal[ q * 3 + 1 ] * ny + this.normal[ q * 3 + 2 ] * nz < like ) continue;
					let at = 2;
					while ( at > 0 && far[ at - 1 ] > d ) { far[ at ] = far[ at - 1 ]; found[ at ] = found[ at - 1 ]; at --; }
					far[ at ] = d; found[ at ] = q;

				}

			}
			if ( found[ 0 ] >= 0 && r > 1 || found[ 2 ] >= 0 ) return;

		}

	}

}

/** What share of the outer hairs stand out over the rest, and by how much of its length. */
const GUARD = { share: 0.14, long: 0.24 };

/** Every hair of the coat, in the resting body. */
export function growCoat( skin: Skin, coat: Sort, lie: Lie, growth: Growth ): Hairs {

	const P = skin.position, N = skin.normal, I = skin.index, n = P.length / 3, K = growth.steps ?? coat.steps ?? 8, rng = mulberry32( growth.seed ), T = lie.toneNames.length;
	const at = ( field: Float32Array, t: number, u: number, v: number ) => field[ I[ t * 3 ] ] * u + field[ I[ t * 3 + 1 ] ] * v + field[ I[ t * 3 + 2 ] ] * ( 1 - u - v );
	const vec = ( field: Float32Array, t: number, u: number, v: number, out: Vec ) => { const a = I[ t * 3 ] * 3, b = I[ t * 3 + 1 ] * 3, c = I[ t * 3 + 2 ] * 3, w = 1 - u - v; for ( let k = 0; k < 3; k ++ ) out[ k ] = field[ a + k ] * u + field[ b + k ] * v + field[ c + k ] * w; return out; };
	const roomy = ( share: number, least: number, most: number ) => Float32Array.from( { length: n }, ( _, i ) => lie.thick[ i ] > 0.02 && lie.length[ i ] > 0.3 ? 1 / clamp( lie.length[ i ] * share, least, most ) ** 2 : 0 );
	const strands = ( count: number, spots: { triangle: number[]; corner: number[] } ): Strands => ( { count, steps: K, point: new Float32Array( count * K * 3 ), triangle: Uint32Array.from( spots.triangle ), corner: Float32Array.from( spots.corner ), length: new Float32Array( count ) } );

	// guides: each follows the skin the way the coat flows, standing off it by its lift
	const clump = coat.clump ?? [ 0.15, 1.5, 7 ], wideGuide = roomy( ...clump ), margin = growth.within && { at: growth.within.at, reach: growth.within.reach * 1.15 + 20 };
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
		const L = at( lie.length, t, u, v ), wave = 0.9 / L, loose = Math.min( 0.42, at( lie.lock, t, u, v ) ) * Math.min( 1.2, at( lie.wild, t, u, v ) ), swell = loose * ( 2.6 * noise3( p[ 0 ] * wave, p[ 1 ] * wave, p[ 2 ] * wave ) + 1.8 * noise3( 2.3 * p[ 0 ] * wave + 5, 2.3 * p[ 1 ] * wave, 2.3 * p[ 2 ] * wave ) ), long = L * ( 1 + 0.05 * gauss( rng ) + 0.35 * swell ), step = long / ( K - 1 );
		const lift = at( lie.lift, t, u, v ) * ( 1 + 0.9 * swell ) + 0.26 * loose * gauss( rng ), low = at( lie.lie, t, u, v ) * ( 1 + 0.9 * swell ), droop = at( lie.droop, t, u, v ), hang = at( lie.hang, t, u, v ), curl = at( lie.curl, t, u, v ) * ( 1 + 0.22 * gauss( rng ) ), slant = 0.32 * gauss( rng ), aside = loose * ( 0.42 * gauss( rng ) + 0.9 * noise3( p[ 0 ] * wave + 9, p[ 1 ] * wave, p[ 2 ] * wave ) + 0.6 * noise3( 2.3 * p[ 0 ] * wave + 9, 2.3 * p[ 1 ] * wave, 2.3 * p[ 2 ] * wave ) );
		guides.length[ g ] = long;
		// (a hair goes the way its root sends it and leans only a little with the flow it passes: it bridges a hollow of the skin, it does not fold into it)
		const sent = vec( lie.flow, t, u, v, [ 0, 0, 0 ] ), over = at( lie.aside, t, u, v );
		if ( over > 0.01 && Math.abs( p[ 0 ] ) < 0.05 * L ) { const to = noise3( p[ 0 ] * wave, p[ 1 ] * wave * 2.5 + 5, p[ 2 ] * wave * 2.5 ) + 9 * p[ 0 ] / L > 0 ? 1 : - 1; sent[ 0 ] = to * Math.max( Math.abs( sent[ 0 ] ), 0.7 * over ); }
		let from = I[ t * 3 ], way: Vec | null = null;
		const o = g * K * 3;
		guides.point.set( p, o );
		for ( let i = 1; i < K; i ++ ) {

			from = walk( from, p[ 0 ], p[ 1 ], p[ 2 ] );
			const s = ( i - 0.5 ) / ( K - 1 ), a = mix( lift, low, Math.sqrt( s ) ), nn: Vec = [ N[ from * 3 ], N[ from * 3 + 1 ], N[ from * 3 + 2 ] ], f = squareTo( [ mix( sent[ 0 ], lie.flow[ from * 3 ], 0.3 ), mix( sent[ 1 ], lie.flow[ from * 3 + 1 ], 0.3 ), mix( sent[ 2 ], lie.flow[ from * 3 + 2 ], 0.3 ) ], nn ), side = cross( nn, f );
			const c = Math.cos( a ), e = Math.sin( a );
			let d: Vec = [ 0, 1, 2 ].map( ( k ) => ( f[ k ] * Math.cos( aside ) + side[ k ] * Math.sin( aside ) ) * c + nn[ k ] * e ) as Vec;
			d[ 1 ] -= droop * s;
			// ( the skin bears it only where it lies on it )
			if ( hang > 0.01 ) { const off = ( ( p[ 0 ] - P[ from * 3 ] ) * nn[ 0 ] + ( p[ 1 ] - P[ from * 3 + 1 ] ) * nn[ 1 ] + ( p[ 2 ] - P[ from * 3 + 2 ] ) * nn[ 2 ] ) / long, bears = Math.max( 0, nn[ 1 ] ) * ( 1 - smooth( 0.04, 0.16, off ) ), w = hang * Math.min( 1, 2.5 * s ); d = [ mix( d[ 0 ], nn[ 0 ] * bears, w ), mix( d[ 1 ], nn[ 1 ] * bears - 1, w ), mix( d[ 2 ], nn[ 2 ] * bears, w ) ]; }
			if ( curl > 0.05 ) { const a = curl * clamp( ( s - coat.curl!.from ) / ( 1 - coat.curl!.from ), 0, 1 ) ** 1.15; d = turned( turnAbout( unit( add( side, nn, slant ) ), - a ), unit( d ) ); }
			d = unit( way ? blend( way, d, curl > 0.05 ? 0.85 : 0.6 ) : d );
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
		if ( found[ 0 ] < 0 ) roots.three( p[ 0 ], p[ 1 ], p[ 2 ], nn[ 0 ], nn[ 1 ], nn[ 2 ], found, far, - 2 );
		if ( found[ 0 ] < 0 ) return false;
		const w = [ 0, 0, 0 ];
		let sum = 0;
		for ( let k = 0; k < 3; k ++ ) if ( found[ k ] >= 0 ) sum += w[ k ] = 1 / ( far[ k ] + 0.1 * far[ 0 ] + 1e-6 );
		const L = long( led.length[ found[ 0 ] ] ), first = found[ 0 ] * K * 3, share = Math.min( 1, L / led.length[ found[ 0 ] ] ), past = Math.max( 1, L / led.length[ found[ 0 ] ] );
		out.length[ i ] = L;
		// ( one that is longer than what leads it goes on past its end: cut off there, all of them would end in one line, as felt does )
		const e1 = gauss( rng ) * stray, e2 = gauss( rng ) * stray, e3 = gauss( rng ) * stray * 0.7, f1 = rng() * 6.28, f2 = rng() * 6.28, turns = waves * ( 0.6 + 0.8 * rng() );
		// ( it swings to one side and back, each hair in its own plane; a short one has no room for a whole wave )
		const beats = coat.wave ? 6.28 * L / coat.wave[ 0 ] * ( 0.7 + 0.6 * rng() ) : 0, reach = coat.wave ? swing * coat.wave[ 1 ] * Math.min( 1, L / coat.wave[ 0 ] ) : 0, w0 = rng() * 6.28, w1 = rng() * 6.28, w2 = rng() * 2 - 1, w3 = Math.sqrt( 1 - w2 * w2 );
		for ( let j = 0; j < K; j ++ ) {

			const s = j / ( K - 1 ), at = s * share * ( K - 1 ), a = Math.min( K - 2, Math.floor( at ) ), b = at - a, pull = gather * s ** 1.4, bend = s ** 1.7 * L, curl = frizz * L * Math.sqrt( s ), swung = reach * Math.sin( w0 + s * beats ) * Math.min( 1, 3 * s );
			for ( let k = 0; k < 3; k ++ ) {

				let d = 0;
				for ( let g = 0; g < 3; g ++ ) if ( w[ g ] ) { const q = found[ g ] * K * 3; d += w[ g ] / sum * ( mix( G[ q + a * 3 + k ], G[ q + a * 3 + 3 + k ], b ) - G[ q + k ] ); }
				const own = p[ k ] + past * d, lead = G[ first + k ] + past * ( mix( G[ first + a * 3 + k ], G[ first + a * 3 + 3 + k ], b ) - G[ first + k ] );
				out.point[ o + j * 3 + k ] = own + ( lead - own ) * pull + bend * ( k === 0 ? e1 : k === 1 ? e2 : e3 ) + ( j ? curl * ( k === 1 ? Math.sin( f1 + s * turns ) : k === 0 ? Math.cos( f2 + s * turns ) : Math.sin( f2 + 1.3 + s * turns ) ) : 0 ) + swung * ( k === 0 ? w3 * Math.cos( w1 ) : k === 1 ? w3 * Math.sin( w1 ) : w2 );

			}

		}
		return true;

	};
	const tuft = coat.tuft ?? { apart: [ 0.036, 0.5, 2.2 ], grip: 0 };
	const ls = scatter( skin, roomy( ...tuft.apart ), rng, margin ), locks = strands( ls.triangle.length, ls ), lockN = new Float32Array( locks.count * 3 ), byGuide = new Roots( guides, guideN, Math.max( 5, 0.3 * clump[ 2 ] ), clump[ 2 ] );
	for ( let i = 0; i < locks.count; i ++ ) {

		const t = locks.triangle[ i ], u = locks.corner[ i * 2 ], v = locks.corner[ i * 2 + 1 ], nn = unit( vec( N, t, u, v, q ) );
		lockN.set( nn, i * 3 );
		const own = at( lie.length, t, u, v ), hold = at( lie.lock, t, u, v ), wild = at( lie.wild, t, u, v );
		// (they lean together to the tuft's tip, and end at different depths: the ones before stand out light against the ones behind)
		between( locks, i, guides, byGuide, nn, ( led ) => 0.5 * ( led + own ) * ( 1 + ( coat.uneven ?? 0.13 ) * gauss( rng ) ), Math.min( 0.9, 1.7 * hold ), coat.stray[ 0 ] * wild, 0, 0, wild );

	}

	// the hairs: as many as cover the skin, given their length and width. What stands covers less than what lies
	const byLock = new Roots( locks, lockN, Math.max( 2, 0.4 * tuft.apart[ 2 ] ), tuft.apart[ 2 ] ), lockShade = Float32Array.from( { length: locks.count }, () => gauss( rng ) ), { share: guards, long: over } = { ...GUARD, ...coat.guard };
	const { near, most = Infinity } = growth;
	let thicker = 1;
	const thinnest = ( x: number, y: number, z: number ) => thicker * ( near ? Math.min( growth.least, near.fine * Math.max( 1, Math.hypot( x - near.at[ 0 ], y - near.at[ 1 ], z - near.at[ 2 ] ) / near.reach ) ** 2 ) : growth.least );
	const drawn = ( g: Growing, L: number, stout: number ) => stout * Math.min( g.width[ 2 ] ?? Infinity, g.width[ 0 ] + g.width[ 1 ] * L ), wide = ( g: Growing, L: number, stout: number, least: number ) => Math.max( least, drawn( g, L, stout ) );
	const dense = () => [ { of: coat.outer, long: 1, many: coat.outer.many ?? 0 }, { of: coat.wool, long: coat.wool.long, many: 0 } ].map( ( { of, long, many } ) => Float32Array.from( { length: n }, ( _, i ) => {

		const L = lie.length[ i ], stout = lie.stout[ i ], flat = Math.max( 0.35, Math.cos( mix( lie.lift[ i ], lie.lie[ i ], 0.6 ) ) ), least = thinnest( P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] );
		return lie.thick[ i ] <= 0.02 || L < 0.3 ? 0 : lie.thick[ i ] * Math.max( of.cover / ( long * L * wide( of, L, stout, least ) * flat ), many * drawn( of, L, 1 ) / wide( of, L, stout, least ) );

	} ) );
	let density = dense();
	for ( let turn = 0; turn < 4; turn ++ ) {

		const all = density.reduce( ( sum, d ) => sum + amount( skin, d ), 0 );
		if ( all <= most ) break;
		thicker *= 1.01 * all / most;
		density = dense();

	}
	const grown = density.map( ( d ) => scatter( skin, d, rng, growth.within ) );
	const outers = grown[ 0 ].triangle.length, count = outers + grown[ 1 ].triangle.length, spots = { triangle: grown[ 0 ].triangle.concat( grown[ 1 ].triangle ), corner: grown[ 0 ].corner.concat( grown[ 1 ].corner ) };
	const hairs: Hairs = { ...strands( count, spots ), tone: new Uint8Array( count ), outer: new Uint8Array( count ), width: new Float32Array( count ), shade: new Float32Array( count ) };
	let lost = 0;
	for ( let i = 0; i < count; i ++ ) {

		const t = hairs.triangle[ i ], u = hairs.corner[ i * 2 ], v = hairs.corner[ i * 2 + 1 ], nn = unit( vec( N, t, u, v, q ) ), outer = i < outers, own = at( lie.length, t, u, v ), hold = at( lie.lock, t, u, v ), wild = at( lie.wild, t, u, v ), guard = outer && rng() < guards, stands = guard ? over * smooth( 0.25, 1.1, own / coat.long ) : 0;
		// (short hair that holds to no lock lies as even as velvet)
		const bound = Math.min( 1, 4 * hold );
		const ok = between( hairs, i, locks, byLock, nn, ( led ) => outer ? led * ( 1 - 0.5 * guards + stands + 0.1 * gauss( rng ) ) : own * coat.wool.long * ( 1 + 0.18 * gauss( rng ) ), guard ? 0.45 * tuft.grip * bound : outer ? tuft.grip ? tuft.grip * bound + ( 0.95 - tuft.grip ) * Math.max( 0, hold - 0.3 ) / 0.7 : 0.25 * bound + 0.3 * hold : 0.5 * hold, wild * ( guard ? 0.02 + coat.stray[ 1 ] : outer ? coat.stray[ 1 ] : 0.03 + coat.stray[ 1 ] ), wild * ( outer ? coat.arc ?? 0.02 : 0.016 ), outer ? 3 : 8, wild * 0.6 * ( 1 - ( coat.wave?.[ 2 ] ?? 0 ) ) ), lock = ok ? found[ 0 ] : 0;
		// ( one that no lock stands near would stand up like a spike: it is left out )
		if ( ! ok ) { vec( P, t, u, v, p ); for ( let j = 0; j < K; j ++ ) hairs.point.set( p, ( i * K + j ) * 3 ); lost ++; }
		hairs.outer[ i ] = guard ? 2 : outer ? 1 : 0;
		vec( P, t, u, v, p );
		hairs.width[ i ] = wide( outer ? coat.outer : coat.wool, own, at( lie.stout, t, u, v ), thinnest( p[ 0 ], p[ 1 ], p[ 2 ] ) ) * ( 0.85 + 0.3 * rng() );
		// ( seen from any way off, a coat is light and dark by patches and locks: from hair to hair alone it would look like wire )
		const patch = patchy( p[ 0 ], p[ 1 ], p[ 2 ], Math.max( 14, 1.1 * own ), 3 );
		hairs.shade[ i ] = 0.3 * gauss( rng ) + 0.35 * bound * lockShade[ lock ] + ( 0.2 + 0.25 * bound ) * patch + 0.3 * patchy( p[ 0 ], p[ 1 ], p[ 2 ], 90, 11 );
		// ( which tone: by its shares there, hairs of a lock mostly of one; short hair, which has no locks, of all of them evenly, or a face would look soiled )
		const loose = smooth( 0.5, 1.5, own / coat.long ), ofLock = 0.6 * bound * loose, ofPatch = 0.35 * loose, drawnBy = ( 0.7 * gauss( rng ) + ofLock * lockShade[ lock ] + ofPatch * patch ) / Math.hypot( 0.7, ofLock, ofPatch );
		let draw = 1 / ( 1 + Math.exp( - 1.7 * drawnBy ) ), tone = 0, sum = 0;
		for ( let k = 0; k < T; k ++ ) sum += at2( lie.tones, T, k, I, t, u, v );
		draw *= sum;
		for ( let k = 0; k < T; k ++ ) { draw -= at2( lie.tones, T, k, I, t, u, v ); if ( draw <= 0 ) { tone = k; break; } }
		hairs.tone[ i ] = tone;

	}
	if ( lost > 0.002 * count ) throw new Error( `${ lost } of ${ count } hairs have no lock near them: the tufts stand further apart than they are looked for` );
	return hairs;

}

const at2 = ( f: Float32Array, wide: number, k: number, I: Uint32Array, t: number, u: number, v: number ) => f[ I[ t * 3 ] * wide + k ] * u + f[ I[ t * 3 + 1 ] * wide + k ] * v + f[ I[ t * 3 + 2 ] * wide + k ] * ( 1 - u - v );
