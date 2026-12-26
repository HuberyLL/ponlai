// The colours of a coat, of scales and of bare skin: which tones are borne where, given in layers, each over the ones before it.
// A layer is a stretch of the body told in the body's own terms ( Regions.ts ), so a white belly or a black
// stocking is one line for whatever beast has it.
import { scrollsOn, spotsOn, stripesOn, type Scrolls, type Spots, type Stripes } from './Markings.ts';
import { within, type Ground, type Where } from './Regions.ts';
import { mix } from './Vec.ts';

export interface Layer {
	/** the share of its hairs, or of its scales, of each tone; on bare skin they are blended */
	tones: Record<string, number>;
	/** the whole body, if left out */
	where?: Where | Where[];
	/** how much of what was there it covers, 0 to 1 */
	share?: number;
	/** there only in stripes, in scrolls, or in spots; and what the spots that are rings hold */
	stripes?: Stripes;
	scrolls?: Scrolls;
	spots?: Spots;
	inside?: { tones: Record<string, number>; share: number };
}

/** The shares of the tones at every point: points × tones. */
export function painted( ground: Ground, tones: Record<string, unknown>, layers: Layer[] ): { names: string[]; shares: Float32Array } {

	const names = [ ...new Set( layers.flatMap( ( l ) => [ ...Object.keys( l.tones ), ...Object.keys( l.inside?.tones ?? {} ) ] ) ) ], T = names.length, n = ground.skin.position.length / 3, shares = new Float32Array( n * T );
	for ( const name of names ) if ( ! tones[ name ] ) throw new Error( `no tone '${ name }'` );
	layers.forEach( ( layer, seed ) => {

		const parts = ( tones: Record<string, number> ) => { const all = Object.values( tones ).reduce( ( a, b ) => a + b, 0 ); return names.map( ( t ) => ( tones[ t ] ?? 0 ) / all ); }, on = within( ground, layer.where, seed ), share = layer.share ?? 1, chance = 31 + Math.round( 7 * seed ), { stripes, scrolls, spots, inside } = layer;
		const over = ( own: number[], much: ( i: number ) => number ) => { for ( let i = 0; i < n; i ++ ) if ( on[ i ] > 0 ) { const k = on[ i ] * much( i ); for ( let t = 0; t < T; t ++ ) shares[ i * T + t ] = mix( shares[ i * T + t ], own[ t ], k ); } };
		const marks = stripes ? { on: stripesOn( ground.skin, ground.regions.share, stripes, chance ), hole: null } : scrolls ? { on: scrollsOn( ground.skin, ground.regions.share, scrolls, chance, ground.marks ), hole: null } : spots ? spotsOn( ground.skin, ground.regions.share, spots, chance ) : null;
		if ( inside && marks?.hole ) { const { hole } = marks; over( parts( inside.tones ), ( i ) => hole[ i ] * inside.share ); }
		over( parts( layer.tones ), marks ? ( i ) => marks.on[ i ] * share : () => share );

	} );
	return { names, shares };

}
