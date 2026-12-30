// What the hour alone decides: where the sun stands, which lamp lights the world, and how the great moon, the stars and the
// coloured light are shown.
//
// The great moon always stands in one place, under the noon sun, and is always full. By day it is a pale ghost. The sun is the
// world's lamp until the last of its light has left the highest clouds; then the moon is, and its light grows slowly from nothing,
// so nothing jumps where the one hands over to the other.
//
// Ways are degrees from east by north, heights degrees up.
import type { CurtainLook } from './Curtains.ts';
import type { Heaven } from './Beyond.ts';
import { lens, moonBy, moonShines, step } from './Hours.ts';
import { meteorsAt } from './Meteors.ts';
import type { MoonLook } from './Moon.ts';
import { curtainsAt } from './Nights.ts';

export interface Place { way: number; up: number }
export interface Day {
	sun: Place;
	/** what lights the clouds, and how wide it is */
	lamp: Place & { half: number };
	/** all that light the air, that one first */
	lamps: ( Place & { moon: boolean } )[];
	/** what stands beyond the air; `share`: how much of the coloured light lights it */
	heaven: Omit<Heaven, 'moon'> & { moon: Omit<MoonLook, 'way'> & { at: [ number, number ] }; share: number };
	/** how strong the ring round the moon is, and the sun's; whether the sun's own face shows */
	rings: [ number, number, number ];
	/** how far what stands before the moon is held back */
	held: number;
	/** how much light counts as 1 */
	unit: number;
}

const RAD = Math.PI / 180;
/** The latitude of an equinox day whose noon sun stands 52 degrees up. */
const LATITUDE = 38;
/** Where the great moon stands, and how wide it is, degrees. */
export const MOON = { way: - 90, up: 16.5, wide: 30 };
/** Where the last sunlight leaves clouds ten kilometres up. */
const LAST = - 3.3;
/** From this height of the sun down to that one what counts as 1 goes over to what a lens that opens makes of it. Never by a leap: light that is kept from picture to picture (light/Volume.ts) follows a slow change, and would lie in the dark for seconds after a leap. */
const LESS = [ 16, 5 ] as const;
/** The coloured light by its strength: a share of it lights the air. */
const AIR_SHARE = 0.1;

export function sunAt( hour: number ): Place {

	const h = 15 * ( hour - 12 ) * RAD, e = - Math.sin( h ), n = - Math.cos( h ) * Math.sin( LATITUDE * RAD ), u = Math.cos( h ) * Math.cos( LATITUDE * RAD );
	return { way: Math.atan2( n, e ) / RAD, up: Math.asin( u ) / RAD };

}

/** What a night has of its own: the coloured light, and the shooting stars at that moment. */
export interface NightsOwn { curtains: Partial<CurtainLook> | null; meteors: Heaven[ 'meteors' ] }
const starsTurned = ( hour: number ) => ( hour - 19 ) * 15 - 95;
/** The same, by the seed and the scene's clock: `t`, s since the first midnight, 60 to the hour; `least`: how strong the coloured light is at least. */
export const nightAt = ( seed: number, t: number, least = 0 ): NightsOwn => ( { curtains: curtainsAt( seed, t, least ), meteors: meteorsAt( seed, t, starsTurned( t / 60 % 24 ) ) } );

export function dayAt( hour: number, { curtains, meteors }: NightsOwn = { curtains: null, meteors: [] } ): Day {

	const sun = sunAt( hour ), high = sun.up, faint = 2 ** - lens( high ), unit = 2 ** - ( lens( high ) * step( ...LESS, high ) ), lit = high < LAST, moon = { ...MOON, moon: true }, there = { ...sun, moon: false };
	const shown = moonBy( high ), night = step( - 5, - 11, high );
	return {
		sun, unit, lamp: lit ? { way: MOON.way, up: MOON.up, half: MOON.wide / 2 } : { ...sun, half: 0 },
		lamps: lit ? [ moon, ...high > - 15 ? [ there ] : [] ] : [ there, ...high < 6 ? [ moon ] : [] ],
		heaven: {
			faint, share: AIR_SHARE, moon: { at: [ MOON.way, MOON.up ], wide: MOON.wide, ...shown },
			stars: high < - 4.5 ? { hour: starsTurned( hour ), bright: 8 * step( - 4.5, - 12, high ) * faint, milky: 0.007 * step( - 6, - 16, high ) * faint } : undefined,
			meteors: high < - 8 ? meteors : [],
			curtains: curtains && night > 0 ? { ...curtains, strength: ( curtains.strength ?? 1 ) * night } : undefined,
		},
		rings: lit ? [ 1.1 * shown.bright / unit * Math.sqrt( moonShines( high ) ), 0, 0 ] : [ 0, 3.5 / 4 / Math.PI, 1 ], held: lit ? Math.min( ( shown.lamp - 1 ) / 4, 1 ) : 0,
	};

}
