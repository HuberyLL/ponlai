// The field the beasts live on: level in the middle, and gently hilly round it, so that they are seen on the flat
// and on slopes.

/** how high its lowest is over the sea, and how high the hills are ( m ) */
export const LEVEL = 2;
const HILLS = 2.2;
/** where the hills begin, are whole, and end, from the middle ( m ) */
export const LAST = 120;
const FROM = 14, WHOLE = 34;

const ease = ( a: number, b: number, x: number ) => { const t = Math.min( Math.max( ( x - a ) / ( b - a ), 0 ), 1 ); return t * t * ( 3 - 2 * t ); };

/** The height of the ground over the sea at a place ( m ). */
export function heightAt( x: number, z: number ): number {

	const r = Math.hypot( x, z ), hills = 0.5 + 0.25 * Math.sin( x * 0.13 + 0.6 ) + 0.25 * Math.sin( z * 0.11 - x * 0.05 + 2.1 );
	return LEVEL + HILLS * hills * ease( FROM, WHOLE, r ) * ( 1 - ease( LAST - 30, LAST, r ) );

}
