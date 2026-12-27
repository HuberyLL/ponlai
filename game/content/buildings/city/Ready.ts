// Things that were made to stand by themselves, put up again anywhere on a building: a machine for cooling with its
// brackets, a meter's box, a louvre, an awning, a sign. Each was grown in front of a piece of wall of its own; that
// is left out, and what is left goes where the building wants it.
import type { StructureBuild as Build, Structure, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { CITY_PLASTICS, CITY_PLASTIC_SAMPLES } from './Plastics.ts';
import { CITY_UNITS, CITY_UNIT_SAMPLES } from './Units.ts';

interface Kept { draw: ( build: Build, seed: number, wide: number, coarse: number ) => void; without: readonly string[] }
const COARSENED = [ 'fine', 'along' ];
/** How thin a solid is that is a plain box or sawn from a plate, metres. */
const thinOf = ( form: unknown ): number => { const { size, thick } = ( form ?? {} ) as { size?: unknown; thick?: unknown }; return Array.isArray( size ) ? Math.min( ...size as number[] ) : typeof thick === 'number' ? thick : Infinity; };
/** The same numbers with every cell so many times as wide, but never so wide that a thin plate falls through the net. */
const coarser = <T>( n: T, k: number ): T => {

	if ( k === 1 || typeof n !== 'object' || n === null ) return n;
	if ( Array.isArray( n ) ) return n.map( ( v ) => coarser( v as unknown, k ) ) as T;
	const most = 0.4 * thinOf( ( n as { form?: unknown } ).form ), wider = ( v: number ) => Math.max( v, Math.min( v * k, most ) );
	return Object.fromEntries( Object.entries( n ).map( ( [ name, v ] ) => [ name, ! COARSENED.includes( name ) ? coarser( v as unknown, k ) : typeof v === 'number' ? wider( v ) : Array.isArray( v ) ? ( v as number[] ).map( wider ) : v ] ) ) as T;

};
const TOLD = new Map<string, unknown>(), once = <T>( name: string, of: () => T ): T => { if ( ! TOLD.has( name ) ) TOLD.set( name, of() ); return TOLD.get( name ) as T; };
const from = <N>( name: string, numbers: N, of: Readonly<Record<string, Sample<N>>>, without: readonly string[], sized?: ( n: N, wide: number ) => N ): Kept => ( { draw: ( build, seed, wide, coarse ) => of[ name ]( build, once( `${ name } ${ sized ? wide : '' } ${ coarse }`, () => { const n = coarser( numbers, coarse ); return sized ? sized( n, wide ) : n; } ), seed ), without } );
const FEET = [ 'bracket -1', 'bracket 1', 'anchor' ], TAILS = [ 'pipes', 'putty', 'hose', 'cable' ];

/** Their 0 lies on the wall, in the middle of the thing; its y in the comments, metres. */
export const READY = {
	/** 0.09 to 0.99, 0.84 wide, 0.42 deep; on the roof it stands on its own feet, 0.39 to 0.99 */
	cooler: from( 'airconditioner', CITY_UNITS, CITY_UNIT_SAMPLES, [ 'wall' ] ),
	roofcooler: from( 'airconditioner', CITY_UNITS, CITY_UNIT_SAMPLES, [ 'wall', ...FEET, ...TAILS ] ),
	/** 0.07 to 1.19, 0.5 wide */
	meter: from( 'meterbox', CITY_UNITS, CITY_UNIT_SAMPLES, [ 'wall' ] ),
	/** 0.3 to 0.98, 0.76 wide */
	louvre: from( 'louvre', CITY_UNITS, CITY_UNIT_SAMPLES, [ 'wall' ] ),
	/** 1.3 to 1.95, as wide as is wanted */
	awning: from( 'awning', CITY_PLASTICS, CITY_PLASTIC_SAMPLES, [ 'wall' ], ( n, wide ) => ( { ...n, awning: { ...n.awning, wide } } ) ),
	/** 0.3 to 0.95, 1.1 wide */
	sign: from( 'neon', CITY_UNITS, CITY_UNIT_SAMPLES, [ 'wall' ] ),
} as const satisfies Record<string, Kept>;
export type ReadyName = keyof typeof READY;

/** Puts one up: its 0 at a place, its x along, its y up. `which` of how many that differ. */
export function readied( s: Structure, name: ReadyName, at: Readonly<Vec>, along: Readonly<Vec>, up: Readonly<Vec>, { seeds = 2, wide = 1, size = 1 } = {} ): void {

	const { draw, without } = READY[ name ], which = 1 + Math.floor( s.rng() * seeds ), out: Vec = [ along[ 1 ] * up[ 2 ] - along[ 2 ] * up[ 1 ], along[ 2 ] * up[ 0 ] - along[ 0 ] * up[ 2 ], along[ 0 ] * up[ 1 ] - along[ 1 ] * up[ 0 ] ], coarse = Math.max( 1, ( s.bearing.coarse ?? 1 ) ), broad = Math.round( wide * 20 ) / 20;
	const turned = ( [ a, b, c ]: Readonly<Vec> ): Vec => [ 0, 1, 2 ].map( ( e ) => along[ e ] * a + up[ e ] * b + out[ e ] * c ) as Vec;
	// ( what it asks of a structure, given on to ours: its parts have the thing's name before their own )
	const hand = {
		bearing: s.bearing, rng: s.rng,
		kind: ( part: string, form: ReadonlyArray<number | string>, variants: number, grow: Parameters<Structure[ 'kind' ]>[ 3 ], of?: object ) => without.includes( part ) ? - 1 : s.kind( `${ name } ${ part }`, [ which, broad, coarse, ...form ], variants, grow, of ),
		about: ( kind: number ) => s.about( kind ),
		place: ( kind: number, p: Readonly<Vec>, x: Readonly<Vec>, y: Readonly<Vec>, more: { size?: number; older?: number; step?: number } = {} ) => { if ( kind < 0 ) return; const q = turned( p ); s.place( kind, [ at[ 0 ] + q[ 0 ] * size, at[ 1 ] + q[ 1 ] * size, at[ 2 ] + q[ 2 ] * size ], turned( x ), turned( y ), { ...more, size: size * ( more.size ?? 1 ) } ); },
	};
	draw( { structure: () => hand, lines: [], stock: undefined } as unknown as Build, which, broad, coarse );

}
