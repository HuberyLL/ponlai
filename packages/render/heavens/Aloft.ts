// What stands above the weather's own clouds, and far out: rows of small clouds at the middle height, wisps of ice of several
// kinds, and towers with their anvils, which rise and fall out over the sea and are seen over a hundred kilometres.
//
// Which rows and which wisps there are changes from spell to spell; a weather only says how likely rows are, how thick the ice is
// and how many towers rise. All of it follows from the seed and the time, as the low clouds do (Weathers.ts).
//
// Metres and the clouds' own seconds.
import type { Sheet, Shower } from '../clouds/Clouds.ts';
import { hash, type Library, type Up } from '../clouds/Roster.ts';
import { step } from './Hours.ts';

type V2 = readonly [ number, number ];
/** What a weather has aloft: how likely there are rows, from 0 to 1; how thick the ice is; how likely a place far out has a tower. */
export interface High { rows: number; ice: number; towers: number }
export interface AloftOptions {
	library: Library;
	seed: number;
	/** the weather over the middle of the world at a time, past or to come */
	high( t: number ): High;
	wind: V2;
	/** s/m: a place so far along it has now the weather that comes here so much later */
	front: V2;
}
/** A layer over the whole sky, but for where it is and how damp. */
export type Laid = Omit<Sheet, 'page' | 'shift' | 'front' | 'soon' | 'slip' | 'rise' | 'air' | 'mid' | 'strays' | 'heaps'>;
export const PLAIN: Laid = { base: 0, turn: 0, wide: 1, tall: 1, swing: 0, patch: 9000, piece: 4000, rough: 0.1, eddy: 640, seed: 1, long: 1, crisp: 0, ebb: 0, rim: 20e3, torn: 0, steep: 4, sharp: 1, faint: 1, fine: 0, foot: 0 };
/** The times that a layer's damp is told for: so many of them, s apart, the third of them now (shape.wgsl). */
export const TIMES = 16, SOON = 800;

/** So long there are rows, or wisps, of one kind; and so long one kind takes to go over into the next. */
const SPELL = 7200, OVER = 1500;
/** g/m3: rows as dry as this are none. */
const ABSENT = - 1;
/** The higher the air, the faster it goes, and the more it turns off the wind below, by so many degrees. */
interface Aside { times: number; degrees: number }
const WINDS: Readonly<Record<'rows' | 'ice', Aside>> = { rows: { times: 1.6, degrees: 15 }, ice: { times: 3, degrees: 30 } };
const WISPS = [ 'veil4', 'veil4', 'veil3', 'veil2' ] as const;
/** Towers rise in squares so far apart, m, and in spans so long, s; how long one stands; none comes nearer than `near`; those farther than `far` are told by coarser pages. */
const TOWERS = { side: 60e3, span: 4500, long: 6600, near: 45e3, far: 85e3, reach: 190e3 };
/** The share of its life in which a tower grows; after it, it only melts away. */
const GROWS = 0.75;
/** m/s that eddies rise in a layer, and in a tower. */
const RISES = { layer: 0.35, tower: 1.5 };

const turned = ( [ x, y ]: V2, { times, degrees }: Aside ): [ number, number ] => {

	const a = degrees * Math.PI / 180, c = Math.cos( a ) * times, s = Math.sin( a ) * times;
	return [ c * x - s * y, s * x + c * y ];

};
/** m/s of the air that carries the clouds, of the rows' and of the ice's ( a sheet's `air` ). */
export const windsOf = ( wind: V2 ): readonly [ V2, V2, V2 ] => [ wind, turned( wind, WINDS.rows ), turned( wind, WINDS.ice ) ];
/** How far a spell is on at a time. */
const within = ( t: number, n: number ) => step( 0, OVER, t - n * SPELL ) * ( 1 - step( SPELL, SPELL + OVER, t - n * SPELL ) );

/** The layers aloft. `still`: their eddies do not rise. */
export function layersAloft( { seed, high, wind, front }: AloftOptions, t: number, still = false ): Sheet[] {

	const out: Sheet[] = [], moves = front[ 0 ] !== 0 || front[ 1 ] !== 0, times = Array.from( { length: TIMES }, ( _, k ) => moves ? t + SOON * ( k - 2 ) : t ), common = { front: [ front[ 0 ], front[ 1 ] ] as [ number, number ], rise: still ? 0 : RISES.layer * t };
	for ( let n = Math.floor( ( times[ 0 ] - OVER ) / SPELL ); n <= Math.floor( times[ TIMES - 1 ] / SPELL ); n ++ ) {

		const u = hash( n, 17, seed ), v = hash( n, 18, seed ), damp = - 0.2 + 0.16 * v[ 0 ], drift = turned( wind, WINDS.rows );
		const soon = times.map( ( at ) => ABSENT + ( damp - ABSENT ) * within( at, n ) * step( 0, 0.15, high( at ).rows - u[ 0 ] ) );
		if ( Math.max( ...soon ) > ABSENT + 0.1 ) out.push( {
			...PLAIN, ...common, air: 1, page: { run: v[ 1 ] < 0.5 ? 'rows3' : 'rows4', t: 1800 }, base: 3600 + 1200 * v[ 2 ], swing: 0.34, patch: 9000 + 4000 * u[ 1 ], long: 1.6, rough: 0.3, eddy: 320, torn: 0.14,
			wide: 1.6 + 0.3 * u[ 2 ], turn: 2 * Math.PI * u[ 2 ], faint: 0.35 + 0.4 * u[ 1 ], seed: 40 + ( n & 63 ) + 100 * seed, shift: [ drift[ 0 ] * t, drift[ 1 ] * t ], soon,
		} );

	}
	const { ice } = high( t );
	for ( let n = Math.floor( ( t - OVER ) / SPELL ); n <= Math.floor( t / SPELL ); n ++ ) {

		const u = hash( n, 19, seed ), v = hash( n, 20, seed ), faint = ice * ( 0.6 + 0.8 * u[ 0 ] ) * within( t, n ), drift = turned( wind, WINDS.ice );
		if ( faint > 0.001 ) out.push( {
			...PLAIN, ...common, air: 2, page: { run: WISPS[ Math.floor( u[ 1 ] * WISPS.length ) ], t: 0 }, base: 7400 + 900 * v[ 0 ], piece: 11000, rough: 0.02, wide: 1 + 0.5 * v[ 1 ], turn: 2 * Math.PI * v[ 2 ], faint,
			seed: 60 + ( n & 63 ) + 100 * seed, shift: [ drift[ 0 ] * t, drift[ 1 ] * t ], soon: times.map( () => 0 ),
		} );

	}
	return out;

}

/** The towers that stand at a time, with the rain under those that are grown; `lean`: how far it stays behind for each metre it falls. */
export function towersAt( { library, seed, high, wind, front }: AloftOptions, t: number, lean: [ number, number ], still = false ): { towers: Up[]; showers: Shower[] } {

	const { side, span, long, near, far, reach } = TOWERS, x0 = - wind[ 0 ] * t, y0 = - wind[ 1 ] * t, key = 11 * 100003 + seed * 7, towers: Up[] = [], showers: Shower[] = [];
	for ( let slot = Math.floor( ( t - long * 1.2 ) / span ); slot <= Math.floor( t / span ); slot ++ ) for ( let j = Math.floor( ( y0 - reach ) / side ); j * side < y0 + reach; j ++ ) for ( let i = Math.floor( ( x0 - reach ) / side ); i * side < x0 + reach; i ++ ) {

		const u = hash( i, j, slot * 4 + key ), v = hash( i, j, slot * 4 + 1 + key ), w = hash( i, j, slot * 4 + 2 + key ), born = ( slot + u[ 1 ] ) * span, lasts = long * ( 0.8 + 0.4 * u[ 2 ] ), age = ( t - born ) / lasts;
		if ( age <= 0 || age >= 1 ) continue;
		// ( the weather that a tower rises in is that of its prime, there )
		const x = ( i + v[ 0 ] ) * side, y = ( j + v[ 1 ] ) * side, prime = born + 0.5 * lasts, at = ( s: number ) => [ x + wind[ 0 ] * s, y + wind[ 1 ] * s ] as const, [ px, py ] = at( prime );
		if ( u[ 0 ] >= high( prime + px * front[ 0 ] + py * front[ 1 ] ).towers ) continue;
		const closest = Math.min( ...[ 0, 0.25, 0.5, 0.75, 1 ].map( ( s ) => Math.hypot( ...at( born + s * lasts ) ) ) ), life = library.get( closest < far ? 'head1' : 'head0' )?.[ 0 ], [ ex, ey ] = at( t ), seen = 1 - step( 0.88 * reach, reach, Math.hypot( ex, ey ) );
		if ( closest < near || ! life || seen <= 0 ) continue;
		const grown = Math.min( age / GROWS, 1 ), old = step( GROWS, 1, age ), size = 0.75 + 0.35 * v[ 2 ];
		towers.push( {
			life, page: still ? Math.round( grown * ( life.t.length - 1 ) ) : grown * ( life.t.length - 1 ), at: [ ex, ey, 0 ], turn: ( 40 * w[ 0 ] - 20 ) * Math.PI / 180, flip: w[ 1 ] < 0.5 ? 1 : - 1, wide: size, tall: size, half: 9000 * size, who: `${ slot } ${ i } ${ j }`,
			wet: - 0.6 * ( 1 - step( 0, 0.06, age ) + old ), rough: 0.12, knob: 0.06, crisp: 0.12 * ( 1 - old ), torn: 0.12 + 0.2 * old, loose: old, faint: seen * ( 1 - 0.8 * old ), seed: Math.floor( w[ 2 ] * 9000 ), eddy: 640, rise: still ? 0 : RISES.tower * ( t - born ),
		} );
		const rains = seen * step( 0.45, 0.65, age ) * ( 1 - step( 0.8, 0.97, age ) );
		if ( rains > 0.01 ) showers.push( { at: [ ex, ey ], lean, base: 700, wide: 7000 * size, thick: 0.03 * rains, seed: Math.floor( w[ 2 ] * 9000 ) + 5, uneven: 1.5 } );

	}
	return { towers, showers };

}
