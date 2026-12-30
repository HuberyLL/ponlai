// What a land has of its own in the sky over it. The sky is worked out from what the air is made of, so a land whose air is of another make has another sky at every hour,
// and with it other clouds, another distance, other water and other shadows: nothing of it is painted on.
import type { Air } from '../clouds/Air.ts';

type Colour = NonNullable<Air[ 'turns' ]>;
export interface OwnSky {
	/** what its clean air turns away and what its sun sends ( clouds/Air.ts ) */
	turns: Colour;
	sun: Colour;
	/** how many times as much haze and ozone there is as elsewhere: ozone makes a dusk blue */
	haze: number;
	ozone: number;
	/** how strong the coloured light of its nights is at least ( Nights.ts ) */
	drapes: number;
	/** how many times as wide the sun's face is shown as it is: what it lights stays as it was */
	face: number;
}
/** That of every land that has none. */
export const EARTHLY: OwnSky = { turns: [ 1, 1, 1 ], sun: [ 1, 1, 1 ], haze: 1, ozone: 1, drapes: 0, face: 1 };

/** Between several, each by its share, all together 1: what multiplies goes by its ratio. */
export function owning( of: readonly ( readonly [ OwnSky, number ] )[] ): OwnSky {

	const mean = ( one: ( own: OwnSky ) => number ): number => Math.exp( of.reduce( ( sum, [ own, share ] ) => sum + share * Math.log( one( own ) ), 0 ) ), colour = ( name: 'turns' | 'sun' ): Colour => [ mean( ( o ) => o[ name ][ 0 ] ), mean( ( o ) => o[ name ][ 1 ] ), mean( ( o ) => o[ name ][ 2 ] ) ];
	return { turns: colour( 'turns' ), sun: colour( 'sun' ), haze: mean( ( o ) => o.haze ), ozone: mean( ( o ) => o.ozone ), drapes: of.reduce( ( sum, [ { drapes }, share ] ) => sum + share * drapes, 0 ), face: mean( ( o ) => o.face ) };

}

/** An air that holds what the weather brings, over such a land. */
export function airOver( air: Air, own?: OwnSky ): Air {

	return own ? { ...air, turns: own.turns, sun: own.sun, haze: air.haze * own.haze, ozone: air.ozone * own.ozone } : air;

}
