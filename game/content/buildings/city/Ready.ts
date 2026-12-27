// The things of a modern city that go up on any building of it: a machine for cooling with its brackets, a meter's box,
// a louvre, an awning, a sign. ( how one is put up: ../Ready.ts )
import { type Ready, ready } from '../Ready.ts';
import { CITY_PLASTICS, CITY_PLASTIC_SAMPLES } from './Plastics.ts';
import { CITY_UNITS, CITY_UNIT_SAMPLES } from './Units.ts';

const FEET = [ 'bracket -1', 'bracket 1', 'anchor' ], TAILS = [ 'pipes', 'putty', 'hose', 'cable' ];

/** Their 0 lies on the wall, in the middle of the thing; its y in the comments, metres. */
export const READY = {
	/** 0.09 to 0.99, 0.84 wide, 0.42 deep; on the roof it stands on its own feet, 0.39 to 0.99 */
	cooler: ready( 'cooler', 'airconditioner', CITY_UNITS, CITY_UNIT_SAMPLES, [ 'wall' ] ),
	roofcooler: ready( 'roofcooler', 'airconditioner', CITY_UNITS, CITY_UNIT_SAMPLES, [ 'wall', ...FEET, ...TAILS ] ),
	/** 0.07 to 1.19, 0.5 wide */
	meter: ready( 'meter', 'meterbox', CITY_UNITS, CITY_UNIT_SAMPLES, [ 'wall' ] ),
	/** 0.3 to 0.98, 0.76 wide */
	louvre: ready( 'louvre', 'louvre', CITY_UNITS, CITY_UNIT_SAMPLES, [ 'wall' ] ),
	/** 1.3 to 1.95, as wide as is wanted */
	awning: ready( 'awning', 'awning', CITY_PLASTICS, CITY_PLASTIC_SAMPLES, [ 'wall' ], ( n, wide ) => ( { ...n, awning: { ...n.awning, wide } } ) ),
	/** 0.3 to 0.95, 1.1 wide */
	sign: ready( 'sign', 'neon', CITY_UNITS, CITY_UNIT_SAMPLES, [ 'wall' ] ),
} as const satisfies Record<string, Ready>;
