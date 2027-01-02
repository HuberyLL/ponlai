// What the air holds.

export interface Air {
	/** 1/km that haze turns away at sea level, at 550 nm: .012 very clear, .035 fair, .1 hazy */
	haze: number;
	/** how much more of the blue */
	slope: number;
	/** km in which it falls to a third */
	low: number;
	/** the haze's mean cosine */
	lean: number;
	/** the share that it takes, of what it turns */
	eaten: number;
	/** 1/km of the thin haze high up */
	dust: number;
	/** Dobson units */
	ozone: number;
	/** how much of the light the ground sends back */
	ground: number;
	/** how much of red, green and blue the clean air itself turns away, the Earth's being 1 each ( left out: that ). It makes the sky, and all that is far, and what is left of the sun when it is low: an air
	 * that turns green away most has a green sky, and a sun that goes down purple. */
	turns?: Colour;
	/** what the sun sends of them, its own being 1 each */
	sun?: Colour;
}
type Colour = readonly [ number, number, number ];
export const PLAIN_AIR: Air = { haze: 0.035, slope: 0.9, low: 1.2, lean: 0.76, eaten: 0.04, dust: 0.002, ozone: 300, ground: 0.06 };

/** A colour told at a wavelength, nm: it goes evenly from blue to green to red. */
export function atWave( [ r, g, b ]: Colour, w: number ): number {

	const [ from, to, t ] = w < 540 ? [ b, g, ( w - 450 ) / 90 ] : [ g, r, ( w - 540 ) / 75 ];
	return from * ( to / from ) ** Math.min( Math.max( t, 0 ), 1 );

}
/** 1/km that the clean air turns away at sea level, at a wavelength. */
export function thinAt( w: number, { turns }: Pick<Air, 'turns'> ): number { return 1.24062e-3 * ( w * 1e-3 ) ** - 4 * ( turns ? atWave( turns, w ) : 1 ); }
