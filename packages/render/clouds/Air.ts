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
}
export const PLAIN_AIR: Air = { haze: 0.035, slope: 0.9, low: 1.2, lean: 0.76, eaten: 0.04, dust: 0.002, ozone: 300, ground: 0.06 };
