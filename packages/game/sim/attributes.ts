import { paceAt } from '../../island/land.ts';
import type { Sex } from '../../island/land.ts';
import { ageOf } from './life.ts';
import { random } from './rng.ts';
import type { Villager } from './types.ts';

// An islander's four attributes: drawn once as the body appears, and scaled by its age.
//
// Strength is for heavy work, dexterity for fine work, constitution for how fast health is lost and
// comes back, athletics for walking and climbing a palm. The body stores each one's peak, which
// never changes; what it is now is worked out from the age in whole years (`attributeNow`), so it
// changes only on a birthday. All numbers here are first values, to be tuned together.

export const ATTRIBUTES = [ 'strength', 'dexterity', 'constitution', 'athletics' ] as const;
export type Attribute = typeof ATTRIBUTES[ number ];
export type Attributes = Record<Attribute, number>;

export const ATTRIBUTE_MAX = 100;
/** an ordinary adult at their peak, on the scale 0 to ATTRIBUTE_MAX */
export const PEAK = 50;
/** one standard deviation of the peaks between people */
const SPREAD = 10;
/** the mean peak by sex */
export const MEANS: Readonly<Record<Sex, Attributes>> = {
	male: { strength: 58, dexterity: 48, constitution: 50, athletics: 54 },
	female: { strength: 43, dexterity: 52, constitution: 50, athletics: 46 },
};

type Keys = readonly ( readonly [ number, number ] )[];
/** an attribute's share of its peak by age (years), piecewise linear: rough present-day curves of
 * grip strength, hand dexterity and fitness. Athletics follows the island's own walking pace by age
 * (characters/Ages.ts `paceAt`), which the figures read too */
const AGEING: Readonly<Record<Exclude<Attribute, 'athletics'>, Keys>> = {
	strength: [ [ 5, 0.25 ], [ 10, 0.4 ], [ 15, 0.75 ], [ 20, 0.95 ], [ 25, 1 ], [ 40, 1 ], [ 50, 0.95 ], [ 60, 0.85 ], [ 70, 0.75 ], [ 80, 0.6 ] ],
	dexterity: [ [ 5, 0.4 ], [ 10, 0.7 ], [ 15, 0.9 ], [ 20, 1 ], [ 50, 1 ], [ 60, 0.95 ], [ 70, 0.85 ], [ 80, 0.75 ] ],
	constitution: [ [ 5, 0.6 ], [ 10, 0.8 ], [ 15, 0.95 ], [ 20, 1 ], [ 40, 1 ], [ 50, 0.95 ], [ 60, 0.88 ], [ 70, 0.78 ], [ 80, 0.65 ] ],
};

function at( keys: Keys, x: number ): number {

	if ( x <= keys[ 0 ][ 0 ] ) return keys[ 0 ][ 1 ];
	for ( let i = 1; i < keys.length; i ++ ) {

		const [ x1, y1 ] = keys[ i ];
		if ( x <= x1 ) {

			const [ x0, y0 ] = keys[ i - 1 ];
			return y0 + ( y1 - y0 ) * ( x - x0 ) / ( x1 - x0 );

		}

	}
	return keys[ keys.length - 1 ][ 1 ];

}

export function ageing( attribute: Attribute, years: number ): number {

	return attribute === 'athletics' ? paceAt( years ) : at( AGEING[ attribute ], years );

}

export function attributeNow( v: Pick<Villager, 'born' | 'attributes'>, attribute: Attribute, tick: number ): number {

	return v.attributes[ attribute ] * ageing( attribute, Math.floor( ageOf( v, tick ) ) );

}

// a generator state from the game's seed and an islander's id (FNV-1a over the id's code units,
// from the seed), apart from the game's own generator, so a draw leaves the game's later draws as
// they were
function streamOf( seed: number, id: string ): { state: number } {

	let h = ( 0x811C9DC5 ^ seed ) >>> 0;
	for ( let i = 0; i < id.length; i ++ ) h = Math.imul( h ^ id.charCodeAt( i ), 0x01000193 ) >>> 0;
	return { state: h };

}

/** The peaks an islander of a sex draws, from the game's seed and its id: a normal deviate as the
 * sum of twelve uniforms less six (exact operations only: maths.ts). */
export function drawAttributes( seed: number, id: string, sex: Sex ): Attributes {

	const stream = streamOf( seed, id ), drawn = {} as Attributes;
	for ( const attribute of ATTRIBUTES ) {

		let z = - 6;
		for ( let i = 0; i < 12; i ++ ) z += random( stream );
		drawn[ attribute ] = Math.min( ATTRIBUTE_MAX, Math.max( 0, Math.round( MEANS[ sex ][ attribute ] + SPREAD * z ) ) );

	}
	return drawn;

}

/** A loaded body's attributes made whole: those the save lacks, as the body would have drawn
 * them. */
export function fillAttributes( saved: unknown, seed: number, v: Pick<Villager, 'id' | 'sex'> ): Attributes {

	const drawn = drawAttributes( seed, v.id, v.sex );
	if ( saved === undefined ) return drawn;
	const held = saved as Attributes;
	for ( const attribute of ATTRIBUTES ) if ( ! Object.hasOwn( held, attribute ) ) held[ attribute ] = drawn[ attribute ];
	return held;

}
