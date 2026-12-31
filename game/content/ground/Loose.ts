// The loose ground: every surface of the island and the stones that lie on them, as one set of numbers for any land, and the
// ground of a land that is made of others.
import type { FloorNumbers, StoneSet, SurfaceNumbers } from '../../../packages/render/ground.ts';
import { groundToned } from '../ColourLaw.ts';
import { SANDS, SHORE_STONES } from './Beach.ts';
import { CULTIVATION_STONES, CULTIVATION_SURFACES } from './cultivation/index.ts';
import { SOILS, SOIL_STONES } from './Soil.ts';
import { PEBBLES, STREAM_STONES } from './Stream.ts';

/** What lies at the foot of a wall is what came off it; a scene may ask for a heap of it anywhere. */
const RUBBLE: readonly StoneSet[] = [
	{ kind: 'limestone-rubble', rock: 'limestone', lies: { foot: [ 0.12, 0.7 ] }, grown: [ 0.45, 0.18, 0.06 ], each: 12, size: [ 0.6, 0.02 ], cover: 0.13, more: 4.8, gather: [ 0.9, 0.55 ], sunk: [ 0.25, 0.7 ], heaped: 0.7, trod: 0.2 },
	{ kind: 'reef-rubble', rock: 'reef', lies: { foot: [ 0.12, 0.7 ] }, grown: [ 0.4, 0.16, 0.06 ], each: 12, size: [ 0.5, 0.02 ], cover: 0.13, more: 4.8, gather: [ 0.8, 0.55 ], sunk: [ 0.26, 0.68 ], heaped: 0.7, trod: 0.2 },
	{ kind: 'cliff-block', rock: 'cliff', lies: { foot: [ 0.2, 0.8 ] }, grown: [ 2.2, 0.9, 0.35 ], each: 8, size: [ 2.4, 0.16 ], cover: 0.16, more: 4.4, gather: [ 3, 0.5 ], sunk: [ 0.2, 0.6 ], heaped: 0.8, trod: 0.1 },
	{ kind: 'limestone-rubble', rock: 'cliff', lies: { foot: [ 0.15, 0.7 ] }, grown: [ 0.18, 0.06 ], each: 12, size: [ 0.2, 0.02 ], cover: 0.09, more: 4.6, gather: [ 0.9, 0.55 ], sunk: [ 0.25, 0.7 ], heaped: 0.6, trod: 0.2 },
	{ kind: 'reef-rubble', rock: 'dry-reef', lies: { foot: [ 0.1, 0.6 ] }, grown: [ 0.16, 0.06 ], each: 12, size: [ 0.24, 0.02 ], cover: 0.08, more: 4.8, gather: [ 0.8, 0.6 ], sunk: [ 0.3, 0.7 ], heaped: 0.5, trod: 0.2 },
];

export const LOOSE_GROUND: FloorNumbers = {
	surfaces: [ PEBBLES, ...SANDS, ...SOILS ].map( groundToned ),
	stones: [ ...RUBBLE, ...STREAM_STONES, ...SHORE_STONES, ...SOIL_STONES ],
	winding: [ [ 2.4, 0.9 ], [ 0.8, 0.35 ], [ 0.27, 0.12 ], [ 0.09, 0.05 ], [ 0.03, 0.022 ] ], mixed: 0.55, strewn: { length: 0.22, high: 0.014, fall: 0.35, least: 0.004 },
	holds: [ 0.75, 1.35 ], deep: 0.6,
	foot: [ 0.18, 0.5 ], wind: 0.4,
	tongues: { broad: 2.6, damp: [ 0.55, 0.16 ] }, drift: [ { up: 1.03, wide: 0.006 }, { up: 2.4, wide: 0.016 } ],
};

const ALL = [ ...LOOSE_GROUND.surfaces, ...CULTIVATION_SURFACES.map( groundToned ) ];
/** The ground of a land that has only these surfaces, and whatever they lie on: each takes its share of what those before it
 * have left, the last one the rest. */
export function groundOf( names: readonly string[] ): FloorNumbers {

	const surfaces: SurfaceNumbers[] = [], add = ( name: string, last: boolean ): void => {

		const known = surfaces.findIndex( ( s ) => s.name === name ), s = ALL.find( ( s ) => s.name === name );
		if ( ! s ) throw new Error( `no surface '${ name }' (${ ALL.map( ( s ) => s.name ).join( ', ' ) })` );
		if ( known >= 0 ) { if ( last ) surfaces.push( ...surfaces.splice( known, 1 ) ); return; }
		if ( s.on ) add( s.on, false );
		surfaces.push( s );

	};
	names.forEach( ( name, i ) => add( name, i === names.length - 1 ) );
	const lies = new Set( surfaces.map( ( s ) => s.name ) );
	return { ...LOOSE_GROUND, surfaces, stones: [ ...LOOSE_GROUND.stones, ...CULTIVATION_STONES ].filter( ( s ) => ! s.on || s.on.some( ( n ) => lies.has( n ) ) ) };

}
