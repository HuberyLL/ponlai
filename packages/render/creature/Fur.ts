// Fur: how a sort of hair stands, how fine it is and how it holds together, and how it is laid on any body
// from its length at some twenty places that every beast has. How steep a hair stands, how fine it is and
// how firmly it joins its neighbours follow from its length and its sort, so a kind gives only the lengths.
import type { Growing, Lie } from './Coat.ts';
import { besideOf, flowOf, within, type Ground, type Part, type Regions, type Where } from './Regions.ts';
import { add, blend, clamp, dot, mix, smooth, squareTo, times, unit, type Vec } from './Vec.ts';
import { HELD, spread } from './Skin.ts';

/** The places a length is given at, each by its part of the body: how far along it, and how high between belly and back ( Regions.ts ). */
const PLACES = {
	nose: [ 'head', 0.06, 0.9 ], lip: [ 'head', 0.35, 0 ], chin: [ 'head', 0.25, - 1 ], bridge: [ 'head', 0.6, 1 ], face: [ 'head', 0.95, 0.35 ], brow: [ 'head', 1.12, 0.95 ], crown: [ 'head', 1.75, 1 ], cheek: [ 'head', 1.6, 0.1 ], jowl: [ 'head', 1.35, - 0.5 ], jaw: [ 'head', 1, - 0.9 ], throat: [ 'head', 1.8, - 1 ],
	nape: [ 'neck', 0.5, 1 ], ruff: [ 'neck', 0.5, 0 ], bib: [ 'neck', 0.5, - 1 ],
	back: [ 'trunk', 0.4, 1 ], rump: [ 'trunk', 1, 1 ], flank: [ 'trunk', 0.5, 0 ], breast: [ 'trunk', 0.02, - 0.8 ], belly: [ 'trunk', 0.6, - 1 ],
	arm: [ 'fore', 0.22, 0 ], elbow: [ 'fore', 0.46, 0 ], foreleg: [ 'fore', 0.66, 0 ], forefoot: [ 'fore', 0.95, 0 ],
	thigh: [ 'hind', 0.12, 0 ], knee: [ 'hind', 0.36, 0 ], shank: [ 'hind', 0.6, 0 ], hindfoot: [ 'hind', 0.95, 0 ],
	tailRoot: [ 'tail', 0, 0 ], tail: [ 'tail', 0.5, 0 ], tailTip: [ 'tail', 1, 0 ],
	shell: [ 'shell', 0.5, 0 ],
	wing: [ 'wing', 0.2, 1 ], wingTip: [ 'wing', 0.9, 1 ], wingUnder: [ 'wing', 0.4, - 1 ],
	barbel: [ 'barbel', 0.1, 0 ], barbelTip: [ 'barbel', 1, 0 ],
	earRoot: [ 'ear', 0.1, 0 ], ear: [ 'ear', 0.6, 0 ], earTip: [ 'ear', 1, 0 ],
	// ( in the hollow of the ear )
	innerRoot: [ 'ear', 0.1, 1 ], innerEar: [ 'ear', 0.5, 1 ], innerTip: [ 'ear', 1, 1 ],
} as const satisfies Record<string, [ Part, number, number ]>;
export type Place = keyof typeof PLACES;

/** How far a place's say carries, along its part and in height. */
const CARRY: Record<Part, [ number, number ]> = { head: [ 0.17, 0.36 ], ear: [ 0.22, 0.3 ], barbel: [ 0.4, 9 ], neck: [ 1, 0.4 ], trunk: [ 0.3, 0.45 ], fore: [ 0.12, 9 ], hind: [ 0.12, 9 ], tail: [ 0.22, 9 ], wing: [ 0.3, 0.5 ], shell: [ 1, 9 ] };

/** What a place's hair has more or less of than its sort's, by its length: factors. */
export interface More { lift?: number; lock?: number; wild?: number; thick?: number; stout?: number; droop?: number; curl?: number }

export interface Sort {
	/** the length at which a hair is long: what follows goes with how near it comes to that */
	long: number;
	/** degrees the longest hair stands off the skin at its root, and what is left of that at its tip */
	lift: number;
	lie: number;
	/** how firmly the shortest and the longest hold together in locks */
	lock: [ number, number ];
	/** how stout the longest is against the coat's `width`, the shortest being 1; and how far a hair's own weight bends the longest */
	fine: number;
	droop?: number;
	outer: Growing & { many?: number };
	wool: Growing & { long: number };
	stray: [ number, number ];
	/** the few hairs that stand out over the rest: which share of the outer ones, and by how much of their length ( Coat.ts ) */
	guard?: { share?: number; long?: number };
	arc?: number;
	/** it swings to one side and back: over what length, how far, and how much of that a whole lock does together, 0 to 1 */
	wave?: [ number, number, number? ];
	tuft?: { apart: [ number, number, number ]; grip: number };
	/** long hair grows in clumps, each of which curls up and back from a share of its length on, by so many degrees to its tip */
	curl?: { turn: number; from: number };
	/** how unlike the lengths of neighbouring locks are, a share of them */
	uneven?: number;
	/** how far the clumps stand apart that the locks gather into: a share of the length, and the least and the most of it */
	clump?: [ number, number, number ];
	/** into how many points a hair is drawn: a curl needs more than the 8 that do for the rest */
	steps?: number;
	fibre?: { core: number };
}

/** Hair of its own in a strip or a patch: a mane, a beard, the fringe of a belly, a tail's tuft. */
export interface HairTuft {
	where: Where | Where[];
	long: number;
	but?: More;
	/** how far it falls to its own side, away from the body's middle, against going the coat's way */
	aside?: number;
	/** how far it leaves the skin the way its own weight draws it, straight down, whichever way the skin looks: 1 a beard, 0 as the rest of the coat stands */
	hang?: number;
}

export interface Fur {
	sort: Sort;
	tufts?: HairTuft[];
	/** nothing grows but the tufts: what stands between them is scaled, or bare */
	only?: boolean;
	/** the hair's length at each place; what is left out goes by its neighbours */
	long: Partial<Record<Place, number>>;
	but?: Partial<Record<Place, More>>;
	/** how much its weight draws the hair down the sides, against the way it grows */
	sag?: number;
}

const RAD = Math.PI / 180, MORE = [ 'lift', 'lock', 'wild', 'thick', 'stout', 'droop', 'curl' ] as const;

/** What of the head goes with the lower jaw alone, and what never does: by its height alone the lip under the nose would wear the chin's beard. */
const JAWS: Partial<Record<Place, boolean>> = { chin: true, jaw: true, nose: false };

/** How much of each point goes with the lower jaw; none of a body that has no bone for it. */
function jawOf( { skin, bones }: Ground ): Float32Array | null {

	const jaw = bones.names.indexOf( 'jaw' );
	return jaw < 0 ? null : Float32Array.from( { length: skin.position.length / 3 }, ( _, i ) => { let w = 0; for ( let j = i * HELD; j < ( i + 1 ) * HELD; j ++ ) if ( skin.bone[ j ] === jaw ) w += skin.held[ j ]; return smooth( 0.2, 0.7, w ); } );

}

/** Every place's share at each point, and what follows of it. */
function among( { skin, regions }: { skin: Ground['skin']; regions: Regions }, places: Place[], i: number, out: Float64Array, jaw: Float32Array | null = null ) {

	let all = 0;
	for ( let k = 0; k < places.length; k ++ ) {

		const [ part, along, high ] = PLACES[ places[ k ] ], share = regions.share[ part ][ i ];
		out[ k ] = 0;
		if ( share < 1e-3 ) continue;
		const [ a, h ] = CARRY[ part ], x = ( regions.along[ part ][ i ] - along ) / a, y = ( ( part === 'ear' ? skin.inner[ i ] : skin.high[ i ] ) - high ) / h;
		out[ k ] = Math.exp( - 0.5 * Math.min( 60, x * x + y * y ) ) * ( jaw && places[ k ] in JAWS ? JAWS[ places[ k ] ] ? jaw[ i ] : 1 - jaw[ i ] : 1 ) + 1e-12;

	}
	// ( within a part they add up to its share )
	for ( const part of Object.keys( CARRY ) as Part[] ) {

		let sum = 0;
		for ( let k = 0; k < places.length; k ++ ) if ( PLACES[ places[ k ] ][ 0 ] === part ) sum += out[ k ];
		if ( sum > 0 ) for ( let k = 0; k < places.length; k ++ ) if ( PLACES[ places[ k ] ][ 0 ] === part ) { out[ k ] *= regions.share[ part ][ i ] / sum; all += out[ k ]; }

	}
	return all;

}

/** A size given at some places, at every point of the skin: where nothing is said it goes by its neighbours. */
export function sizesAt( { skin, regions }: Ground, given: Partial<Record<Place, number>> ): Float32Array {

	const places = Object.keys( given ) as Place[], long = places.map( ( p ) => Math.log( given[ p ]! ) ), mean = long.reduce( ( a, b ) => a + b, 0 ) / long.length, w = new Float64Array( places.length ), out = new Float32Array( skin.position.length / 3 );
	for ( let i = 0; i < out.length; i ++ ) {

		const sum = among( { skin, regions }, places, i, w );
		let L = sum ? 0 : mean;
		for ( let k = 0; k < places.length; k ++ ) if ( sum ) L += w[ k ] / sum * long[ k ];
		out[ i ] = Math.exp( L );

	}
	return spread( skin, out, 1, 6 );

}

/** How the fur lies at every point of the skin. `tones`: which it bears there ( Paint.ts ). */
export function layFur( ground: Ground, fur: Fur, { names, shares }: { names: string[]; shares: Float32Array } ): Lie {

	const { skin, eyes, parts } = ground, { sort } = fur, P = skin.position, N = skin.normal, n = P.length / 3, places = Object.keys( fur.long ) as Place[], w = new Float64Array( places.length ), W = 1 + MORE.length;
	const more = places.map( ( p ) => MORE.map( ( m ) => fur.but?.[ p ]?.[ m ] ?? 1 ) ), long = places.map( ( p ) => Math.log( fur.long[ p ]! ) );
	// ( towards a bare part it grows short; towards an eye still shorter )
	const bald = parts.map( ( name, k ) => k && ! [ 'mouth', 'lid', 'gum', 'tongue' ].includes( name ) ? besideOf( skin, k, 1.2 * sort.long ) : null );
	const jaw = jawOf( ground );
	let all: Float32Array = new Float32Array( n * W );
	for ( let i = 0; i < n; i ++ ) {

		const sum = among( ground, places, i, w, jaw ) || 1, o = i * W;
		let L = 0;
		for ( let k = 0; k < places.length; k ++ ) if ( w[ k ] ) { L += w[ k ] / sum * long[ k ]; for ( let m = 0; m < MORE.length; m ++ ) all[ o + 1 + m ] += w[ k ] / sum * more[ k ][ m ]; }
		L = Math.exp( L );
		for ( const e of eyes ) { const d = Math.hypot( Math.abs( P[ i * 3 ] ) - e.at[ 0 ], P[ i * 3 + 1 ] - e.at[ 1 ], P[ i * 3 + 2 ] - e.at[ 2 ] ) / e.radius - 1.16; L = Math.min( L, sort.long * ( 0.07 + 0.42 * Math.max( 0, d ) ) + L * smooth( 0.5, 2.2, d ) ); }
		for ( const far of bald ) if ( far ) L = Math.min( L, sort.long * 0.11 + 0.7 * far[ i ] + L * smooth( 0.4 * sort.long, sort.long, far[ i ] ) );
		all[ o ] = L;

	}
	all = spread( skin, all, W, 6 );
	const flow = flowOf( ground, fur.sag ?? 0.5 ), grown = new Float32Array( n ).fill( fur.only ? 0 : 1 ), hung = new Float32Array( n ), falls = new Float32Array( n );
	fur.tufts?.forEach( ( { where, long: own, but, aside = 0, hang = 0 }, seed ) => {

		const on = within( ground, where, seed + 40 );
		for ( let i = 0; i < n; i ++ ) {

			const w = on[ i ], o = i * W;
			if ( w < 1e-3 ) continue;
			// ( shorter towards its edge, where it passes into what stands round it )
			all[ o ] = grown[ i ] ? Math.exp( mix( Math.log( all[ o ] ), Math.log( own ), w ) ) : own * mix( 0.35, 1, w );
			MORE.forEach( ( m, k ) => { all[ o + 1 + k ] = mix( all[ o + 1 + k ], but?.[ m ] ?? 1, w ); } );
			grown[ i ] = Math.max( grown[ i ], w );
			flow[ i * 3 ] += w * aside * Math.sign( P[ i * 3 ] );
			hung[ i ] = mix( hung[ i ], hang, w );
			falls[ i ] = mix( falls[ i ], aside, w );

		}

	} );
	const make = () => new Float32Array( n );
	const out: Lie = { length: make(), lift: make(), lie: make(), thick: make(), lock: make(), droop: make(), wild: make(), stout: make(), curl: make(), hang: hung, aside: falls, flow: new Float32Array( n * 3 ), toneNames: names, tones: shares };
	for ( let i = 0; i < n; i ++ ) {

		const o = i * W, L = all[ o ], near = 1 - Math.exp( - L / sort.long ), full = smooth( 0.8, 3, L / sort.long ), [ lift, lock, wild, thick, stout, droop, curl ] = all.subarray( o + 1, o + W );
		out.length[ i ] = L;
		out.lift[ i ] = sort.lift * near * lift * RAD;
		out.lie[ i ] = sort.lift * sort.lie * near * ( 1 + 2.2 * Math.max( 0, lift - 1 ) ) * RAD;
		out.lock[ i ] = clamp( mix( sort.lock[ 0 ], sort.lock[ 1 ], near ) * lock, 0, 1 );
		out.wild[ i ] = mix( 0.8, 1, near ) * wild;
		out.stout[ i ] = mix( 1, sort.fine, full ) * stout;
		out.droop[ i ] = ( sort.droop ?? 0 ) * full * droop;
		out.curl[ i ] = ( sort.curl?.turn ?? 0 ) * smooth( 0.35, 1.2, L / sort.long ) * curl * RAD;
		out.thick[ i ] = ( 1 - smooth( 0.35, 0.65, skin.bare[ i ] ) ) * mix( 1.3, 1, smooth( 0, 0.5, L / sort.long ) ) * thick * grown[ i ];
		const nn: Vec = [ N[ i * 3 ], N[ i * 3 + 1 ], N[ i * 3 + 2 ] ];
		let way = squareTo( [ flow[ i * 3 ], flow[ i * 3 + 1 ], flow[ i * 3 + 2 ] ], nn );
		if ( hung[ i ] > 0.01 ) {

			const d = unit( blend( add( times( way, Math.cos( out.lift[ i ] ) ), nn, Math.sin( out.lift[ i ] ) ), [ 0, - 1, 0 ], hung[ i ] ) );
			way = squareTo( add( d, way, 0.05 ), nn );
			out.lift[ i ] = Math.asin( clamp( dot( d, nn ), 0.12, 0.98 ) );
			out.lie[ i ] = mix( out.lie[ i ], out.lift[ i ], hung[ i ] );

		}
		out.flow.set( way, i * 3 );

	}
	return out;

}

/** A summer coat: short and close, with a shine; over a cheek or a throat it stands off a little. A big cat's, a deer's, a horse's. */
export const SLEEK: Sort = {
	long: 9, lift: 38, lie: 0.3, lock: [ 0.05, 0.24 ], fine: 0.7,
	outer: { width: [ 0.036, 0.006, 0.1 ], cover: 2.1, many: 1.3 }, wool: { width: [ 0.034, 0.002, 0.06 ], cover: 3.4, long: 0.62 },
	stray: [ 0.1, 0.05 ], arc: 0.02, wave: [ 110, 6, 0.5 ], tuft: { apart: [ 0.16, 0.9, 3 ], grip: 0.35 }, fibre: { core: 0.42 },
};

/** A winter coat: long and thick, standing off the body over deep wool. A fox's, a snow leopard's, a squirrel's. */
export const PLUSH: Sort = {
	long: 14, lift: 61, lie: 0.4, lock: [ 0.06, 0.32 ], fine: 0.55,
	outer: { width: [ 0.045, 0.0085, 0.13 ], cover: 2.1, many: 1.3 }, wool: { width: [ 0.045, 0.002, 0.07 ], cover: 5, long: 0.7 },
	stray: [ 0.12, 0.06 ], arc: 0.02, tuft: { apart: [ 0.13, 1.1, 3.6 ], grip: 0.5 }, fibre: { core: 0.45 },
};

/** A mane: long strands that rise from a crest and fall by their own weight, in waves. A horse's, a lion's, the tuft of an ox's tail. */
export const MANE: Sort = {
	long: 60, lift: 56, lie: 0.22, lock: [ 0.12, 0.55 ], fine: 0.8, droop: 0.7,
	outer: { width: [ 0.06, 0.006, 0.22 ], cover: 2.4, many: 1.2 }, wool: { width: [ 0.05, 0.003, 0.1 ], cover: 2, long: 0.5 },
	stray: [ 0.1, 0.06 ], arc: 0.02, wave: [ 130, 8 ], uneven: 0.24, tuft: { apart: [ 0.08, 1.4, 13 ], grip: 0.5 }, clump: [ 0.15, 1.5, 18 ], fibre: { core: 0.35 },
};

/** Silk: short hair lies close, long hair hangs in fine wavy strands by its own weight. A white fox's bib and brush, a goat's beard, a long mane. */
export const SILK: Sort = {
	long: 26, lift: 48, lie: 0.32, lock: [ 0.06, 0.4 ], fine: 0.75, droop: 0.22,
	outer: { width: [ 0.045, 0.0085, 0.13 ], cover: 2.1, many: 1.3 }, wool: { width: [ 0.045, 0.002, 0.08 ], cover: 4, long: 0.62 },
	stray: [ 0.1, 0.05 ], arc: 0.02, wave: [ 74, 4.5 ], tuft: { apart: [ 0.1, 1, 3.4 ], grip: 0.45 }, fibre: { core: 0.45 },
};

/** A lion's: the coat short and close, the mane in clumps as broad as a hand that curl up at their ends. The stone lions' curls, in hair. */
export const CURLS: Sort = {
	long: 26, lift: 54, lie: 0.3, lock: [ 0.08, 0.82 ], fine: 0.9, droop: 0.24,
	outer: { width: [ 0.022, 0.0016, 0.07 ], cover: 1.7, many: 1.2 }, wool: { width: [ 0.022, 0.0008, 0.05 ], cover: 1.2, long: 0.55 },
	stray: [ 0.06, 0.02 ], arc: 0.012, wave: [ 90, 6.5, 0.85 ], tuft: { apart: [ 0.085, 1.4, 5 ], grip: 0.72 }, curl: { turn: 150, from: 0.5 }, uneven: 0.2, clump: [ 0.26, 4, 34 ], steps: 12, fibre: { core: 0.4 },
};
