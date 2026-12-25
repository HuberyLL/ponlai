// Fur: how a sort of hair stands, how fine it is and how it holds together, and how it is laid on any body
// from its length at some twenty places that every beast has. How steep a hair stands, how fine it is and
// how firmly it joins its neighbours follow from its length and its sort, so a kind gives only the lengths.
import type { Growing, Lie } from './Coat.ts';
import { besideOf, flowOf, type Ground, type Part, type Regions } from './Regions.ts';
import { clamp, mix, smooth, squareTo, type Vec } from './Vec.ts';
import { spread } from './Skin.ts';

/** The places a length is given at, each by its part of the body: how far along it, and how high between belly and back ( Regions.ts ). */
const PLACES = {
	nose: [ 'head', 0.06, 0.9 ], lip: [ 'head', 0.35, 0 ], chin: [ 'head', 0.25, - 1 ], bridge: [ 'head', 0.6, 1 ], face: [ 'head', 0.95, 0.35 ], brow: [ 'head', 1.12, 0.95 ], crown: [ 'head', 1.75, 1 ], cheek: [ 'head', 1.6, 0.1 ], jaw: [ 'head', 1, - 0.9 ], throat: [ 'head', 1.8, - 1 ],
	nape: [ 'neck', 0.5, 1 ], ruff: [ 'neck', 0.5, 0 ], bib: [ 'neck', 0.5, - 1 ],
	back: [ 'trunk', 0.4, 1 ], rump: [ 'trunk', 1, 1 ], flank: [ 'trunk', 0.5, 0 ], breast: [ 'trunk', 0.02, - 0.8 ], belly: [ 'trunk', 0.6, - 1 ],
	arm: [ 'fore', 0.22, 0 ], elbow: [ 'fore', 0.46, 0 ], foreleg: [ 'fore', 0.66, 0 ], forefoot: [ 'fore', 0.95, 0 ],
	thigh: [ 'hind', 0.12, 0 ], knee: [ 'hind', 0.36, 0 ], shank: [ 'hind', 0.6, 0 ], hindfoot: [ 'hind', 0.95, 0 ],
	tailRoot: [ 'tail', 0, 0 ], tail: [ 'tail', 0.5, 0 ], tailTip: [ 'tail', 1, 0 ],
	earRoot: [ 'ear', 0.1, 0 ], ear: [ 'ear', 0.6, 0 ], earTip: [ 'ear', 1, 0 ],
	// ( in the hollow of the ear )
	innerRoot: [ 'ear', 0.1, 1 ], innerEar: [ 'ear', 0.5, 1 ], innerTip: [ 'ear', 1, 1 ],
} as const satisfies Record<string, [ Part, number, number ]>;
export type Place = keyof typeof PLACES;

/** How far a place's say carries, along its part and in height. */
const CARRY: Record<Part, [ number, number ]> = { head: [ 0.24, 0.42 ], ear: [ 0.22, 0.3 ], neck: [ 1, 0.4 ], trunk: [ 0.3, 0.45 ], fore: [ 0.12, 9 ], hind: [ 0.12, 9 ], tail: [ 0.22, 9 ] };

/** What a place's hair has more or less of than its sort's, by its length: factors. */
export interface More { lift?: number; lock?: number; wild?: number; thick?: number; stout?: number; droop?: number }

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
	arc?: number;
	wave?: [ number, number ];
	tuft?: { apart: [ number, number, number ]; grip: number };
	fibre?: { core: number };
}

export interface Fur {
	sort: Sort;
	/** the hair's length at each place; what is left out goes by its neighbours */
	long: Partial<Record<Place, number>>;
	but?: Partial<Record<Place, More>>;
	/** how much its weight draws the hair down the sides, against the way it grows */
	sag?: number;
}

const RAD = Math.PI / 180, MORE = [ 'lift', 'lock', 'wild', 'thick', 'stout', 'droop' ] as const;

/** Every place's share at each point, and what follows of it. */
function among( { skin, regions }: { skin: Ground['skin']; regions: Regions }, places: Place[], i: number, out: Float64Array ) {

	let all = 0;
	for ( let k = 0; k < places.length; k ++ ) {

		const [ part, along, high ] = PLACES[ places[ k ] ], share = regions.share[ part ][ i ];
		out[ k ] = 0;
		if ( share < 1e-3 ) continue;
		const [ a, h ] = CARRY[ part ], x = ( regions.along[ part ][ i ] - along ) / a, y = ( ( part === 'ear' ? skin.inner[ i ] : skin.high[ i ] ) - high ) / h;
		out[ k ] = Math.exp( - 0.5 * Math.min( 60, x * x + y * y ) ) + 1e-12;

	}
	// ( within a part they add up to its share )
	for ( const part of Object.keys( CARRY ) as Part[] ) {

		let sum = 0;
		for ( let k = 0; k < places.length; k ++ ) if ( PLACES[ places[ k ] ][ 0 ] === part ) sum += out[ k ];
		if ( sum > 0 ) for ( let k = 0; k < places.length; k ++ ) if ( PLACES[ places[ k ] ][ 0 ] === part ) { out[ k ] *= regions.share[ part ][ i ] / sum; all += out[ k ]; }

	}
	return all;

}

/** How the fur lies at every point of the skin. `tones`: which it bears there ( Paint.ts ). */
export function layFur( ground: Ground, fur: Fur, { names, shares }: { names: string[]; shares: Float32Array } ): Lie {

	const { skin, eyes, parts } = ground, { sort } = fur, P = skin.position, N = skin.normal, n = P.length / 3, places = Object.keys( fur.long ) as Place[], w = new Float64Array( places.length ), W = 8;
	const more = places.map( ( p ) => MORE.map( ( m ) => fur.but?.[ p ]?.[ m ] ?? 1 ) ), long = places.map( ( p ) => Math.log( fur.long[ p ]! ) );
	// ( towards a bare part it grows short; towards an eye still shorter )
	const bald = parts.map( ( name, k ) => k && name !== 'mouth' && name !== 'lid' ? besideOf( skin, k, 1.2 * sort.long ) : null );
	let all: Float32Array = new Float32Array( n * W );
	for ( let i = 0; i < n; i ++ ) {

		const sum = among( ground, places, i, w ) || 1, o = i * W;
		let L = 0;
		for ( let k = 0; k < places.length; k ++ ) if ( w[ k ] ) { L += w[ k ] / sum * long[ k ]; for ( let m = 0; m < MORE.length; m ++ ) all[ o + 1 + m ] += w[ k ] / sum * more[ k ][ m ]; }
		L = Math.exp( L );
		for ( const e of eyes ) { const d = Math.hypot( Math.abs( P[ i * 3 ] ) - e.at[ 0 ], P[ i * 3 + 1 ] - e.at[ 1 ], P[ i * 3 + 2 ] - e.at[ 2 ] ) / e.radius - 1.16; L = Math.min( L, sort.long * ( 0.07 + 0.42 * Math.max( 0, d ) ) + L * smooth( 0.5, 2.2, d ) ); }
		for ( const far of bald ) if ( far ) L = Math.min( L, sort.long * 0.11 + 0.7 * far[ i ] + L * smooth( 0.4 * sort.long, sort.long, far[ i ] ) );
		all[ o ] = L;

	}
	all = spread( skin, all, W, 6 );
	const flow = flowOf( ground, fur.sag ?? 0.5 ), make = () => new Float32Array( n );
	const out: Lie = { length: make(), lift: make(), lie: make(), thick: make(), lock: make(), droop: make(), wild: make(), stout: make(), flow: new Float32Array( n * 3 ), toneNames: names, tones: shares };
	for ( let i = 0; i < n; i ++ ) {

		const o = i * W, L = all[ o ], near = 1 - Math.exp( - L / sort.long ), full = smooth( 0.8, 3, L / sort.long ), [ lift, lock, wild, thick, stout, droop ] = all.subarray( o + 1, o + 7 );
		out.length[ i ] = L;
		out.lift[ i ] = sort.lift * near * lift * RAD;
		out.lie[ i ] = sort.lift * sort.lie * near * ( 1 + 2.2 * Math.max( 0, lift - 1 ) ) * RAD;
		out.lock[ i ] = clamp( mix( sort.lock[ 0 ], sort.lock[ 1 ], near ) * lock, 0, 1 );
		out.wild[ i ] = mix( 0.8, 1, near ) * wild;
		out.stout[ i ] = mix( 1, sort.fine, full ) * stout;
		out.droop[ i ] = ( sort.droop ?? 0 ) * full * droop;
		out.thick[ i ] = ( 1 - smooth( 0.35, 0.65, skin.bare[ i ] ) ) * mix( 1.3, 1, smooth( 0, 0.5, L / sort.long ) ) * thick;
		out.flow.set( squareTo( [ flow[ i * 3 ], flow[ i * 3 + 1 ], flow[ i * 3 + 2 ] ], [ N[ i * 3 ], N[ i * 3 + 1 ], N[ i * 3 + 2 ] ] as Vec ), i * 3 );

	}
	return out;

}

/** A winter coat: long and thick, standing off the body over deep wool. A fox's, a snow leopard's, a squirrel's. */
export const PLUSH: Sort = {
	long: 14, lift: 61, lie: 0.4, lock: [ 0.06, 0.32 ], fine: 0.55,
	outer: { width: [ 0.045, 0.0085, 0.13 ], cover: 2.1, many: 1.3 }, wool: { width: [ 0.045, 0.002, 0.07 ], cover: 5, long: 0.7 },
	stray: [ 0.12, 0.06 ], arc: 0.02, tuft: { apart: [ 0.13, 1.1, 3.6 ], grip: 0.5 }, fibre: { core: 0.45 },
};
