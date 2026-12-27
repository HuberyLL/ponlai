// The light that what shines in an effect gives to the things round it: a lamp for each event, whose light comes
// from a few spots. To know where they are a few of its grains are flown here too, the same ones and by the same
// law as in the shaders (flight.wgsl, air.wgsl), but for the eddies: a spot stands for many grains.
import type { Vec } from '../light/Directions.ts';
import type { Lamp } from '../light/Lamps.ts';
import type { Happening, Release, Stir } from './Happening.ts';

const SPOTS = 24, ASKED = 192, STEPS = 24, GRAVITY = 9.81, AIR_DENSE = 1.2, AIR_THICK = 1.5e-5, NEVER = 1e9;
const plus = ( a: Vec, b: Vec, k = 1 ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ];
const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const dot = ( a: Vec, b: Vec ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const rising = ( a: number, b: number, x: number ) => {

	const k = Math.min( Math.max( ( x - a ) / ( b - a ), 0 ), 1 );
	return k * k * ( 3 - 2 * k );

};
/** The shaders' own chance numbers (common.wgsl `chances`), so that these are the very grains that are seen. */
function chances( who: readonly number[], n: number ): Vec {

	let [ x, y, z ] = who.map( ( v ) => ( Math.imul( v, 1664525 ) + 1013904223 ) | 0 );
	const stir = () => {

		x = ( x + Math.imul( y, z ) ) | 0;
		y = ( y + Math.imul( z, x ) ) | 0;
		z = ( z + Math.imul( x, y ) ) | 0;

	};
	stir();
	x ^= x >>> 16;
	y ^= y >>> 16;
	z ^= z >>> 16;
	stir();
	return [ x, y, z ].map( ( v, k ) => ( ( v >>> 8 ) / 16777216 + n * [ 0.8191725134, 0.6710436067, 0.5497004779 ][ k ] % 1 ) % 1 ) as unknown as Vec;

}

/** The air one stir moves (air.wgsl `stirredBy`). */
function stirredBy( { wide, push = 0, rise = 0, whirl = 0, lasts, held, after = 0, over = 0 }: Stir, { at, when, until = NEVER, size = 1, toward: up = [ 0, 1, 0 ] }: Happening, p: Vec, time: number ): Vec {

	const root = Math.sqrt( size ), since = time - when - after * root, w = wide * size, long = lasts * root;
	if ( since < 0 ) return [ 0, 0, 0 ];
	const from = plus( at, up, over * size );
	if ( held ) {

		const q = plus( p, from, - 1 ), high = dot( q, up ), aside = plus( q, up, - high ), far = Math.max( Math.hypot( ...aside ), 1e-4 ), broad = w + 0.13 * Math.max( high, 0 ), out: Vec = [ aside[ 0 ] / far, aside[ 1 ] / far, aside[ 2 ] / far ];
		const left = root * rising( 0, long, since ) * Math.exp( - Math.max( time - until, 0 ) / long ), begun = rising( - 0.3 * w, 0.6 * w, high ), within = Math.exp( - ( ( far / broad ) ** 2 ) ), fast = rise * begun * ( w / broad ) ** 0.4;
		const by = plus( plus( [ 0, 0, 0 ], up, fast * within ), out, - 0.13 * fast * Math.min( broad / far, 2 ) * ( 1 - within ) + push * begun * within * far / broad * 2.3 );
		return plus( [ 0, 0, 0 ], plus( by, cross( up, out ), whirl * begun * far / broad * Math.exp( 0.5 - 0.5 * ( far / broad ) ** 2 ) ), left );

	}
	const left = Math.exp( - since / long ), gone = 0.5 * rise * root * long * ( 1 - left ), broad = w + 0.3 * Math.abs( gone ) + 0.35 * Math.abs( push ) * root * long * ( 1 - left );
	const q = plus( plus( p, from, - 1 ), up, - gone ), u: Vec = [ q[ 0 ] / broad, q[ 1 ] / broad, q[ 2 ] / broad ], high = dot( u, up ), aside = plus( u, up, - high );
	const by = plus( plus( plus( plus( [ 0, 0, 0 ], up, rise * ( 1 - dot( aside, aside ) ) ), aside, rise * high ), u, 2.3 * push ), cross( up, aside ), 1.65 * whirl );
	return plus( [ 0, 0, 0 ], by, root * Math.exp( - dot( u, u ) ) * left * w / broad );

}

/** One grain of a release that comes from the event itself, as it is at a second; `n`: which release it is, `back`: as it was so long before, `drift`: how the wind goes. None when it is not there. */
function grainOf( h: Happening, r: Release, n: number, i: number, time: number, drift: Vec, back = 0 ): { at: Vec; age: number; stays: number } | null {

	const { at, when, until = NEVER, seed, size = 1, toward: up = [ 0, 1, 0 ], kind: { stirs = [] } } = h, root = Math.sqrt( size ), own = seed * 64 + n * 4, clan = own + 3;
	const { of: { dense, round = 0, bounces }, sizes, from: { wide = 0, high = 0, off = 0, aside = [ 0, 0 ] } = {}, speed: [ slow, quick ] = [ 0, 0 ], opens = 0, clots = 0, after = 0, lasts = 0, spreads = 0, lives = 5 } = r;
	const begins = when + after * root, ends = Math.min( begins + ( lasts === Infinity ? NEVER : lasts * root ), until ), stays = lives * root, again = ends - begins > stays;
	// (as flight.wgsl `letGo` has it)
	const [ x, y ] = chances( [ i, 1, own ], 0 ), clot = Math.floor( y ** 1.5 * clots ), first = clots > 0 ? ( chances( [ clot, 5, clan ], 0 )[ 0 ] + 0.1 / stays * ( x - 0.5 ) + 1 ) % 1 : x, turn = again ? Math.floor( ( time - begins ) / stays + first ) : 0;
	let more = chances( [ i, 2 + turn, own ], 2 ), last = chances( [ i, 2 + turn, own ], 3 ), fast = slow + ( quick - slow ) * last[ 2 ] ** 2;
	if ( clots > 0 ) {

		const its = chances( [ clot, 6 + turn, clan ], 0 ), strays = [ more[ 0 ] - 0.5, last[ 0 ] - 0.5 ];
		fast = ( slow + ( quick - slow ) * its[ 2 ] ** 2 ) * ( 0.3 + 0.75 * last[ 2 ] );
		more = [ its[ 0 ] + 0.09 * strays[ 0 ], 0.3 + 0.7 * more[ 1 ], more[ 2 ] ];
		last = [ Math.min( Math.max( 0.2 + 0.8 * its[ 1 ] + 0.14 * strays[ 1 ], 0 ), 1 ), its[ 0 ] + 0.09 * strays[ 0 ], 0 ];

	}
	const out = wide * size * Math.sqrt( more[ 1 ] ), angle = 2 * Math.PI * more[ 0 ], born = ( again ? begins + ( turn - first ) * stays : begins + first * Math.max( ends - begins, 0 ) ) + ( spreads > 0 ? out / ( spreads * root ) : 0 ), age = time - born, flies = age - back;
	if ( flies < 0 || age >= stays || born < begins || born > ends + stays ) return null;
	const side: Vec = Math.abs( up[ 1 ] ) > 0.9 ? [ 1, 0, 0 ] : [ 0, 1, 0 ], across = cross( side, up ), length = Math.hypot( ...across ), u = plus( [ 0, 0, 0 ], across, 1 / length ), v = cross( up, u );
	const d = Math.sqrt( sizes[ 0 ] * sizes[ 1 ] ), over = dense / AIR_DENSE - 1, small = 18 * AIR_THICK, large = Math.sqrt( 0.75 * ( 1 - 0.6 * round ) * Math.abs( over ) * GRAVITY * d ** 3 ), light = AIR_DENSE / dense, holds = light * small / d ** 2, grips = light * Math.min( large * ( small + large ) / Math.max( Math.abs( over ) * GRAVITY * d ** 4, 1e-20 ), 3 / d );
	const pull = GRAVITY * Math.abs( 1 - AIR_DENSE / dense ), down = 1 - 2 * opens * last[ 0 ], turned = 2 * Math.PI * last[ 1 ], aslant = Math.sqrt( Math.max( 1 - down * down, 0 ) ) * fast * root;
	let p = plus( plus( plus( at, up, off * size + high * size * ( 2 * more[ 2 ] - 1 ) * Math.sqrt( 1 - more[ 1 ] * 0.999 ) ), u, out * Math.cos( angle ) + aside[ 0 ] * size ), v, out * Math.sin( angle ) + aside[ 1 ] * size );
	let goes = plus( plus( plus( [ 0, 0, 0 ], up, down * fast * root ), u, aslant * Math.cos( turned ) ), v, aslant * Math.sin( turned ) );
	// (light alone weighs nothing, and no air carries it)
	if ( dense <= 0 ) return { at: p, age, stays };
	for ( let s = 0; s < STEPS; s ++ ) {

		const a = stays * ( s / STEPS ) ** 2, long = Math.min( stays * ( ( s + 1 ) / STEPS ) ** 2, flies ) - a;
		if ( long <= 0 ) break;
		const there = plus( p, goes, Math.min( 0.5 * long, 0.5 / Math.max( holds + grips * Math.hypot( ...goes ), 1e-3 ) ) ), wind = stirs.reduce<Vec>( ( by, one ) => plus( by, stirredBy( one, h, there, born + a + 0.5 * long ) ), drift ), past = Math.hypot( ...plus( goes, wind, - 1 ) );
		const slows = Math.min( holds + grips * past, 1e4 ), turns = plus( plus( [ 0, 0, 0 ], plus( goes, wind, - 1 ), - slows ), [ 0, 1, 0 ], - Math.sign( over ) * pull ), k = slows * long, left = Math.exp( - k );
		p = plus( plus( p, goes, long ), turns, k < 0.001 ? long * long / 2 : ( k - 1 + left ) / slows ** 2 );
		goes = plus( goes, turns, k < 0.001 ? long : ( 1 - left ) / slows );
		if ( bounces !== undefined && p[ 1 ] < at[ 1 ] ) return { at: [ p[ 0 ], at[ 1 ], p[ 2 ] ], age, stays };

	}
	return { at: p, age, stays };

}

/** The lamp of one event at a second, `drift`: how the wind goes there, `ground`: how high it is at a place along x and z; none when nothing in it gives light by then. */
export function lampOf( h: Happening, time: number, drift: Vec, ground?: ( x: number, z: number ) => number ): Lamp | null {

	const { size = 1, toward: up = [ 0, 1, 0 ], kind: { lets = [] } } = h, spots: { at: Vec; much: number }[] = [], all: [ number, number, number ] = [ 0, 0, 0 ];
	const add = ( gives: Vec, at: Vec, much: number ) => {

		if ( much <= 0 ) return;
		// (grains are flown over level ground here: none may lie under the one that is there, for it would light nothing)
		const [ x, y, z ] = plus( at, up, 0.06 * size );
		spots.push( { at: [ x, Math.max( y, ground ? ground( x, z ) + 0.1 * size : y ), z ], much: much * Math.max( ...gives ) } );
		gives.forEach( ( g, c ) => ( all[ c ] += g * much ) );

	};
	lets.forEach( ( r, k ) => {

		const { of: { glows }, many = 1, lives = 5, then = [] } = r, lines = then.filter( ( { when, of } ) => when === 'traces' && of.glows?.gives );
		if ( ! glows?.gives && lines.length === 0 ) return;
		// (many are asked, for of a wave only few shine at a time)
		const asked = Math.min( many, ASKED ), along = Math.max( 1, Math.round( ASKED / asked ) );
		for ( let i = 0; i < asked; i ++ ) {

			const nth = Math.floor( ( i + 0.5 ) / asked * many );
			if ( glows?.gives ) {

				const g = grainOf( h, r, k * 11, nth, time, drift );
				if ( g ) add( glows.gives, g.at, Math.exp( glows.fades ? - g.age / glows.fades : 0 ) * rising( 0, Math.min( 0.02 * g.stays, 0.3 ), g.age ) * ( 1 - rising( 0.7, 1, g.age / g.stays ) ) / asked * size ** 3 );

			}
			// (a line gives light from all along it)
			for ( const { of: { glows: own }, lives: long = 5 } of lines ) for ( let p = 0; p < along; p ++ ) {

				const part = ( p + ( i * 0.618 + 0.5 ) % 1 ) / along, back = part * long * Math.sqrt( size ), g = grainOf( h, r, k * 11, nth, time, drift, back );
				if ( g ) add( own!.gives!, g.at, ( 1 - part ) ** 2 * Math.exp( own!.fades ? - back / own!.fades : 0 ) * ( 1 - rising( 0.7, 1, g.age / lives ) ) / asked / along * 3 * size ** 3 );

			}

		}

	} );
	const whole = spots.reduce( ( n, s ) => n + s.much, 0 );
	if ( whole <= 0 ) return null;
	// (always as many spots, so that a lamp stays the same one while it burns: those in turn round the event, or up along it, whose light together makes an even share, and where they lie on the whole)
	const middle = plus( [ 0, 0, 0 ], spots.reduce<Vec>( ( sum, s ) => plus( sum, s.at, s.much ), [ 0, 0, 0 ] ), 1 / whole ), wide = ( a: number ) => spots.reduce( ( sum, s ) => sum + s.much * ( s.at[ a ] - middle[ a ] ) ** 2, 0 ), tall = wide( 1 ) > wide( 0 ) + wide( 2 );
	const way = ( { at }: { at: Vec } ) => tall ? at[ 1 ] : Math.atan2( at[ 2 ] - middle[ 2 ], at[ 0 ] - middle[ 0 ] );
	spots.sort( ( a, b ) => way( a ) - way( b ) );
	const places: { at: Vec; share: number }[] = [];
	let k = 0, left = spots[ 0 ].much;
	for ( let n = 0; n < SPOTS; n ++ ) {

		let need = whole / SPOTS, at: Vec = [ 0, 0, 0 ];
		while ( need > 1e-9 * whole && k < spots.length ) {

			const take = Math.min( need, left );
			at = plus( at, spots[ k ].at, take );
			need -= take;
			left -= take;
			if ( left <= 1e-12 * whole && ++ k < spots.length ) left = spots[ k ].much;

		}
		const took = whole / SPOTS - need;
		places.push( { at: took > 1e-6 * whole ? plus( [ 0, 0, 0 ], at, 1 / took ) : places.at( - 1 )?.at ?? spots[ 0 ].at, share: 1 / SPOTS } );

	}
	return { places, light: all, top: 1, eyes: 3, size: 512 };

}
