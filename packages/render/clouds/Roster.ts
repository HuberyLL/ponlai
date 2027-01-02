// Which clouds are up at a moment.
//
// The sky is cells and spans of time that ride on the wind. What a cell bears in a span is drawn from
// its own numbers and from the weather there and then, so any moment of any sky is worked out
// directly, and a cloud once up lives its own life out: a change of weather decides what is born from
// now on, and nothing in the sky jumps.
//
// Metres and the clouds' own seconds; x east, y north, z up.

/** A kind of cloud in a weather: how likely a cell bears one in a span, where the air is as damp as `from` to `to`. */
export type Share = readonly [ many: number, from: number, to: number ];
/** One population of heaped clouds in one weather. */
export interface Weather {
	banks: Share;
	heaps: Share;
	puffs: Share;
	/** how often the tall one of a kind comes, and not its low sister */
	tall: number;
	/** the height of their feet, m */
	base: number;
	/** g/m3 more than they were grown with: they swell or shrink */
	wet: number;
	/** how far eddies carry their edges, as a share of the eddies' own size */
	rough: number;
	/** g/m3 that stand right behind an edge where it grows */
	crisp: number;
	/** the share of them missing far from the middle of the world */
	ebb: number;
	/** how tall they stand, how much of their water is left, how wide they lie: 1 as they were grown */
	flat: number;
	faint: number;
	spread: number;
	/** g/m3: how much stirred air frays an edge that gives way */
	torn: number;
	/** how far even an edge that grows gives way, 0 to 1: at night no warm air pushes it out */
	loose: number;
}
/** One grown cloud with the moments of its life, and where the book keeps each; `k`: which of its run, none if it is the only one. */
export interface Life { readonly run: string; readonly k?: number; readonly t: readonly number[] }
export type Library = ReadonlyMap<string, readonly Life[]>;
/** A cloud in the sky. */
export interface Up {
	life: Life;
	/** the moment of its life, counted in its pages: between two of them the cloud lies between both */
	page: number;
	at: [ number, number, number ];
	/** radians */
	turn: number;
	flip: 1 | - 1;
	wide: number;
	tall: number;
	wet: number;
	rough: number;
	knob: number;
	crisp: number;
	torn: number;
	loose: number;
	faint: number;
	seed: number;
	/** m, the side of the block of eddies that folds it; and how far they have risen by now */
	eddy: number;
	rise: number;
	/** m from its middle to its rim, more or less */
	half: number;
	/** the same thing for all of its life, and for no other cloud */
	who?: unknown;
}

type Kind = 'banks' | 'heaps' | 'puffs';
/** m of a cell; s of a span; s, how long a life is; the low sister. */
const KINDS: Record<Kind, { side: number; span: number; long: number; low: string }> = {
	banks: { side: 6000, span: 1200, long: 3000, low: 'decks' },
	heaps: { side: 2600, span: 900, long: 2300, low: 'swells' },
	puffs: { side: 1000, span: 600, long: 1500, low: 'pats' },
};
/** A place far off has another moment's weather, told in steps of so many seconds. */
const LATE = 150;
/** A grown cloud's foot lies so high in its page, m. */
export const FOOT = 690;
const REACH = 140e3;
/** From this share of the way to the end of its reach on, a roster's clouds thin out. */
const ENDS = 0.88;
/** Cells are looked at so many at a time, along each side. */
const PATCH = 8;
/** g/m3: less than this at its thickest every cloud is in the first moment of its life and in the last. */
const SLIGHT = 0.75;
/** m/s: a cloud's folds go up over its sides, for the air in it rises. */
const RISES = 0.8;

/** Three numbers from 0 to 1: pcg3d, as in common.wgsl. */
export function hash( x: number, y: number, z: number ): [ number, number, number ] {

	const mixed = ( q: number ) => ( Math.imul( q, 1664525 ) + 1013904223 ) >>> 0;
	let a = mixed( x ), b = mixed( y ), c = mixed( z );
	for ( let turn = 0; turn < 2; turn ++ ) {

		a = ( a + Math.imul( b, c ) ) >>> 0;
		b = ( b + Math.imul( c, a ) ) >>> 0;
		c = ( c + Math.imul( a, b ) ) >>> 0;
		if ( turn === 0 ) [ a, b, c ] = [ ( a ^ ( a >>> 16 ) ) >>> 0, ( b ^ ( b >>> 16 ) ) >>> 0, ( c ^ ( c >>> 16 ) ) >>> 0 ];

	}
	return [ ( a >>> 8 ) / 16777216, ( b >>> 8 ) / 16777216, ( c >>> 8 ) / 16777216 ];

}

const clamp01 = ( x: number ) => Math.min( Math.max( x, 0 ), 1 );
export const step = ( a: number, b: number, x: number ) => {

	const t = clamp01( ( x - a ) / ( b - a ) );
	return t * t * ( 3 - 2 * t );

};

/** How damp the low air is, 0 to 1, in patches tens of kilometres across: where it is high clouds crowd together. */
function damp( x: number, y: number, seed: number ): number {

	let out = 0;
	for ( const [ k, wide, share ] of [ [ 0, 16000, 0.62 ], [ 1, 6880, 0.38 ] ] ) {

		const u = x / wide + k * 7.3, v = y / wide + k * 3.1, i = Math.floor( u ), j = Math.floor( v ), f = step( 0, 1, u - i ), g = step( 0, 1, v - j );
		const at = ( p: number, q: number ) => hash( i + p, j + q, seed * 31 + 900 + k )[ 0 ];
		out += share * ( ( at( 0, 0 ) * ( 1 - f ) + at( 1, 0 ) * f ) * ( 1 - g ) + ( at( 0, 1 ) * ( 1 - f ) + at( 1, 1 ) * f ) * g );

	}
	return clamp01( ( out - 0.5 ) * 1.6 + 0.5 );

}

/** What a weather is between two others. */
export function mixed( a: Weather, b: Weather, f: number ): Weather {

	const between = ( p: number, q: number ) => p * ( 1 - f ) + q * f;
	const share = ( p: Share, q: Share ): Share => [ between( p[ 0 ], q[ 0 ] ), between( p[ 1 ], q[ 1 ] ), between( p[ 2 ], q[ 2 ] ) ];
	return {
		banks: share( a.banks, b.banks ), heaps: share( a.heaps, b.heaps ), puffs: share( a.puffs, b.puffs ),
		tall: between( a.tall, b.tall ), base: between( a.base, b.base ), wet: between( a.wet, b.wet ), rough: between( a.rough, b.rough ), crisp: between( a.crisp, b.crisp ), ebb: between( a.ebb, b.ebb ),
		flat: between( a.flat, b.flat ), faint: between( a.faint, b.faint ), spread: between( a.spread, b.spread ), torn: between( a.torn, b.torn ), loose: between( a.loose, b.loose ),
	};

}

/** A birth: what is settled for the whole of a cloud's life. */
interface Born { from: number; long: number; x: number; y: number; life: Life; now: Weather; size: number; tall: number; turn: number; high: number; seed: number }

export interface RosterOptions {
	library: Library;
	seed: number;
	/** the weather over the middle of the world at a time; at a place that is told, the one that it has of its own, if it has any ( `apart` ) */
	weather( t: number, at?: readonly [ number, number ] ): Weather;
	/** whether a place has another weather than all else, m */
	apart?( at: readonly [ number, number ] ): boolean;
	/** m/s that the whole sky rides on */
	carried?: readonly [ number, number ];
	/** s/m: weather comes over the sea with the wind, and a place far off has that many seconds later's */
	front?: readonly [ number, number ];
	/** how much of its life ahead the weather lies that a cloud is born for */
	ahead?: number;
	reach?: number;
}

export class Roster {

	// what the cells of a patch bore in a span, once worked out
	private readonly patches = new Map<string, Born[]>();
	private readonly told = new Map<number, Weather>();

	constructor( private readonly options: RosterOptions ) {}

	/** All clouds up at a time within reach of the origin. `still`: each at one of its grown moments, and none between two. */
	at( t: number, still = false ): Up[] {

		const { carried = [ 0, 0 ], reach = REACH } = this.options, out: Up[] = [], used = new Set<string>();
		for ( const [ n, kind ] of ( [ 'banks', 'heaps', 'puffs' ] as const ).entries() ) {

			const { side, span, long } = KINDS[ kind ], wide = side * PATCH, x0 = - carried[ 0 ] * t, y0 = - carried[ 1 ] * t;
			for ( let slot = Math.floor( ( t - long * 1.3 ) / span ); slot <= Math.floor( t / span ); slot ++ ) {

				for ( let j = Math.floor( ( y0 - reach ) / wide ); j * wide < y0 + reach; j ++ ) for ( let i = Math.floor( ( x0 - reach ) / wide ); i * wide < x0 + reach; i ++ ) {

					const far = Math.hypot( ( i + 0.5 ) * wide - x0, ( j + 0.5 ) * wide - y0 ) - wide * 0.75;
					if ( far > reach ) continue;
					const key = `${ n } ${ slot } ${ i } ${ j }`;
					let births = this.patches.get( key );
					if ( ! births ) this.patches.set( key, births = this.bear( kind, n, slot, i, j ) );
					used.add( key );
					for ( const b of births ) {

						const age = ( t - b.from ) / b.long, x = b.x + carried[ 0 ] * t, y = b.y + carried[ 1 ] * t;
						if ( age <= 0 || age >= 1 || Math.hypot( x, y ) >= reach ) continue;
						// ( where they end they thin out, or one that rides off with the wind would be gone at once )
						const up = this.grown( kind, b, age, x, y, still );
						up.faint *= 1 - step( ENDS * reach, reach, Math.hypot( x, y ) );
						out.push( up );

					}

				}

			}

		}
		for ( const key of this.patches.keys() ) if ( ! used.has( key ) ) this.patches.delete( key );
		return out;

	}

	private weather( t: number ): Weather {

		let w = this.told.get( t );
		if ( ! w ) {

			if ( this.told.size > 4000 ) this.told.clear();
			this.told.set( t, w = this.options.weather( t ) );

		}
		return w;

	}

	private bear( kind: Kind, n: number, slot: number, pi: number, pj: number ): Born[] {

		const { library, seed, carried = [ 0, 0 ], front = [ 0, 0 ], ahead = 0 } = this.options, { side, span, long, low } = KINDS[ kind ], key = n * 100003 + seed * 7, at = ( slot + 0.5 ) * span, out: Born[] = [];
		for ( let j = pj * PATCH; j < ( pj + 1 ) * PATCH; j ++ ) for ( let i = pi * PATCH; i < ( pi + 1 ) * PATCH; i ++ ) {

			const u = hash( i, j, slot * 4 + key ), v = hash( i, j, slot * 4 + 1 + key ), x = ( i + v[ 0 ] ) * side, y = ( j + v[ 1 ] ) * side;
			// where it is when it is born: the weather of that place decides
			const px = x + carried[ 0 ] * at, py = y + carried[ 1 ] * at, when = at + ahead * long + LATE * Math.round( ( px * front[ 0 ] + py * front[ 1 ] ) / LATE ), now = this.options.apart?.( [ px, py ] ) ? this.options.weather( when, [ px, py ] ) : this.weather( when ), [ many, from, to ] = now[ kind ];
			if ( u[ 0 ] >= many || u[ 0 ] >= many * step( from, to, damp( x, y, seed ) ) * ( 1 - now.ebb * step( 5e3, 15e3, Math.hypot( px, py ) ) ) ) continue;
			const w = hash( i, j, slot * 4 + 2 + key ), sister = library.has( low ) && hash( i, j, slot * 4 + 3 + key )[ 0 ] >= now.tall, lives = library.get( sister ? low : kind )!, small = kind === 'puffs';
			// many small ones, few large
			const size = small ? 0.5 + 0.8 * w[ 1 ] ** 1.5 : 0.8 + 0.5 * w[ 1 ] ** 2;
			out.push( { from: ( slot + u[ 1 ] ) * span, long: long * ( 0.75 + 0.5 * u[ 2 ] ), x, y, now, life: lives[ Math.floor( v[ 2 ] * lives.length ) ], size: size * now.spread, tall: ( 0.85 + 0.3 * w[ 2 ] ) * ( small ? size : 1 ) * now.flat, turn: w[ 0 ], high: 40 * ( v[ 2 ] - 0.5 ), seed: w[ 1 ] * 97 } );

		}
		return out;

	}

	private grown( kind: Kind, b: Born, age: number, x: number, y: number, still: boolean ): Up {

		const { now, life } = b, p = age * ( life.t.length - 1 ), page = still ? Math.min( Math.floor( p + 0.5 ), life.t.length - 1 ) : p;
		return {
			life, page, half: KINDS[ kind ].side / 2 * b.size, at: [ x, y, now.base - FOOT * b.tall + b.high ], turn: b.turn * 2 * Math.PI, flip: Math.floor( b.turn * 997 ) % 2 ? 1 : - 1, wide: b.size, tall: b.tall, rough: now.rough, knob: 0.2,
			// it comes out of nothing, first where it is thickest, and goes as it came
			wet: now.wet - ( still ? 0 : ( SLIGHT + now.wet ) * ( 1 - step( 0, 0.07, age ) + step( 0.92, 1, age ) ) ),
			// old clouds lose their firm edges, then their water
			crisp: now.crisp * ( 1 - step( 0.5, 0.9, age ) ), torn: now.torn, loose: now.loose, faint: now.faint * ( 1 - 0.9 * step( 0.55, 1, age ) ), seed: b.seed, eddy: kind === 'puffs' ? 320 : 640, rise: still ? 0 : RISES * age * b.long, who: b,
		};

	}

}
