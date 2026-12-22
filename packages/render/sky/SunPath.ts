// The sun's path through the day: its elevation at an hour, and the hour of an elevation.
//
// An equinox day's path, tilted NOON_ELEVATION degrees from the horizon (DayCycle.ts, which turns it
// into directions, says why that tilt). It imports nothing, so what simulates by the sun without
// drawing (tools/island/verify-sea-life.mjs, the crabs' day) reads the sun the page shows and loads
// neither the day cycle nor its tunables. DayCycle.ts hands these names on.

const TAU = 2 * Math.PI;
const DEG = 180 / Math.PI;
/** The sun's elevation at noon (degrees): its path is tilted this far from the horizon. */
export const NOON_ELEVATION = 52;
const INCLINATION = NOON_ELEVATION / DEG;
export const SIN_INCLINATION = Math.sin( INCLINATION );
export const COS_INCLINATION = Math.cos( INCLINATION );
/** The sun's elevation (degrees) at `hour` on its path. */
export function sunElevationAt( hour: number ): number {

	return Math.asin( SIN_INCLINATION * Math.cos( ( hour - 12 ) / 24 * TAU ) ) * DEG;

}
// the hour angle (hours from noon, 0 to 12) at which the sun stands at `elevation` (degrees)
function hoursFromNoon( elevation: number ): number {

	if ( ! Number.isFinite( elevation ) ) throw new RangeError( 'elevation must be finite' );
	if ( Math.abs( elevation ) > NOON_ELEVATION ) throw new RangeError( `elevation must lie within ${ NOON_ELEVATION } degrees of the horizon` );
	const c = Math.max( - 1, Math.min( 1, Math.sin( elevation / DEG ) / SIN_INCLINATION ) );
	return Math.acos( c ) / TAU * 24;

}
/** The hour (0 to 12) at which the morning sun stands at `elevation` (degrees): the inverse of
 * `sunElevationAt` before noon. */
export function morningHour( elevation: number ): number {

	return 12 - hoursFromNoon( elevation );

}
/** The hour (12 to 24) at which the evening sun stands at `elevation` (degrees): the inverse of
 * `sunElevationAt` after noon. */
export function eveningHour( elevation: number ): number {

	return 12 + hoursFromNoon( elevation );

}
