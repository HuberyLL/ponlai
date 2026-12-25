// Stretches of sea floor to try the reef on: the shape of the rock and the lie of the sand, nothing
// else. What grows there, and where, is the generator's.
const { noise3 } = await import( new URL( '../../../packages/render/util/noise.ts', import.meta.url ).pathname );

/** A body of round masses grown into one another; each: its middle, its half axes, how far it is turned about the upright. */
function masses( list, blend = 0.09 ) {

	const all = list.map( ( [ at, half, turn = 0 ] ) => ( { at, half, c: Math.cos( turn ), s: Math.sin( turn ) } ) );
	return ( x, y, z ) => {

		let sum = 0;
		for ( const { at, half, c, s } of all ) {

			const dx = x - at[ 0 ], dy = y - at[ 1 ], dz = z - at[ 2 ], a = ( dx * c + dz * s ) / half[ 0 ], b = dy / half[ 1 ], d = ( dz * c - dx * s ) / half[ 2 ];
			const k = Math.sqrt( a * a + b * b + d * d ), g = Math.hypot( a / half[ 0 ], b / half[ 1 ], d / half[ 2 ] ) || 1e-6;
			sum += Math.exp( - Math.max( - 20 * blend, k < 0.3 ? - Math.min( ...half ) * ( 1 - k ) : k * ( k - 1 ) / g ) / blend );

		}
		return - blend * Math.log( sum + 1e-12 );

	};

}

const patch = masses( [
	[ [ - 0.4, 0.05, - 0.7 ], [ 1.2, 0.66, 0.62 ], 0.1 ], [ [ - 1.35, 0.25, - 0.95 ], [ 0.75, 0.82, 0.6 ], - 0.3 ], [ [ 0.75, 0, - 0.75 ], [ 0.62, 0.44, 0.45 ], 0.4 ],
	[ [ - 0.35, 0.5, - 0.2 ], [ 0.5, 0.11, 0.36 ], 0.2 ], [ [ 0.98, 0, 0.3 ], [ 0.24, 0.2, 0.2 ], 0.5 ],
] );

// (a wall with a roof over its left half, a shelf on its right, and a root as thick as a man that comes down beside it)
const wall = masses( [
	[ [ - 0.3, 0.9, - 1.25 ], [ 1.75, 1.75, 0.8 ] ], [ [ - 0.85, 1.75, - 0.5 ], [ 0.95, 0.34, 0.78 ], 0.15 ], [ [ 0.62, 0.95, - 0.5 ], [ 0.55, 0.13, 0.36 ], - 0.2 ], [ [ - 0.2, 0, - 0.55 ], [ 1.45, 0.3, 0.42 ] ], [ [ 0.35, 1.55, - 0.75 ], [ 0.6, 0.24, 0.4 ], 0.3 ],
	[ [ 1.5, 1.1, - 0.15 ], [ 0.17, 2.3, 0.17 ], 0.4 ], [ [ 1.62, 0.1, - 0.2 ], [ 0.3, 0.34, 0.28 ] ],
], 0.07 );

// (a low stone to stand one coral on)
const stage = masses( [ [ [ 0, - 0.06, 0 ], [ 0.42, 0.17, 0.36 ], 0.3 ], [ [ 0.24, - 0.05, 0.14 ], [ 0.2, 0.12, 0.17 ] ] ], 0.05 );

const block = masses( [ [ [ 0, 0.3, - 0.5 ], [ 0.62, 0.56, 0.44 ] ], [ [ - 0.12, 0.66, - 0.14 ], [ 0.42, 0.12, 0.34 ], 0.15 ], [ [ 0.3, 0.04, 0 ], [ 0.24, 0.14, 0.2 ] ] ], 0.05 );

/** The water where a place says nothing of it: three metres of it, running away from who looks. */
export const WATER = { flow: [ 0.45, 0, - 0.893 ], level: 3 };

export const PLACES = {
	/** a low stone on sand, for one coral at a time */
	stage: { form: { low: [ - 0.65, - 0.3, - 0.6 ], high: [ 0.65, 0.4, 0.6 ], distance: stage }, ground: { low: [ - 1.6, - 1.6 ], high: [ 1.6, 1.6 ], height: ( x, z ) => 0.03 * noise3( x * 0.7, 8.2, z * 0.7 ), rock: stage }, bare: true, clear: [ { at: [ 0, 0.14, 0 ], round: 0.24 } ] },
	/** a piece of wall under a ledge, to try the rock's cover on */
	block: {
		form: { low: [ - 0.6, - 0.25, - 0.5 ], high: [ 0.6, 0.85, 0.4 ], distance: block, seen: ( x, y, z ) => z > - 0.36 }, bare: true,
		ground: { low: [ - 0.9, - 0.5 ], high: [ 0.9, 1.1 ], height: ( x, z ) => 0.03 * noise3( x * 0.7, 3.2, z * 0.7 ), rock: block },
	},
	/** what covers a wall: a roof, a shelf, holes, a root */
	wall: {
		form: { low: [ - 1.85, - 0.4, - 1.0 ], high: [ 2.0, 2.3, 0.5 ], distance: wall, seen: ( x, y, z ) => z > - 0.86 && y < 2.2 && x > - 1.75 },
		ground: { low: [ - 2.2, - 0.9 ], high: [ 2.2, 1.9 ], height: ( x, z ) => 0.04 * noise3( x * 0.5, 5.2, z * 0.5 ) - 0.02 * z, rock: wall },
	},
	/** the first look: an outcrop three metres wide with a ledge, a boulder before it, sand to the right */
	patch: {
		form: { low: [ - 2.3, - 0.55, - 1.75 ], high: [ 1.65, 1.35, 0.75 ], distance: patch },
		ground: { low: [ - 2.6, - 2.2 ], high: [ 2.6, 2.2 ], height: ( x, z ) => 0.05 * noise3( x * 0.5, 2.2, z * 0.5 ) - 0.04 * x + 0.03 * z, rock: patch },
	},
};
