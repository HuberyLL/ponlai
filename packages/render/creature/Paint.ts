// The colours of a coat, of scales and of bare skin: which tones are borne where, given in layers, each over the ones before it.
// A layer is a stretch of the body told in the body's own terms ( Regions.ts ), so a white belly or a black
// stocking is one line for whatever beast has it.
import { within, type Ground, type Where } from './Regions.ts';
import { mix } from './Vec.ts';

export interface Layer {
	/** the share of its hairs, or of its scales, of each tone; on bare skin they are blended */
	tones: Record<string, number>;
	/** the whole body, if left out */
	where?: Where | Where[];
	/** how much of what was there it covers, 0 to 1 */
	share?: number;
}

/** The shares of the tones at every point: points × tones. */
export function painted( ground: Ground, tones: Record<string, unknown>, layers: Layer[] ): { names: string[]; shares: Float32Array } {

	const names = [ ...new Set( layers.flatMap( ( l ) => Object.keys( l.tones ) ) ) ], T = names.length, n = ground.skin.position.length / 3, shares = new Float32Array( n * T );
	for ( const name of names ) if ( ! tones[ name ] ) throw new Error( `no tone '${ name }'` );
	layers.forEach( ( layer, seed ) => {

		const all = Object.values( layer.tones ).reduce( ( a, b ) => a + b, 0 ), own = names.map( ( t ) => ( layer.tones[ t ] ?? 0 ) / all ), on = within( ground, layer.where, seed ), share = layer.share ?? 1;
		for ( let i = 0; i < n; i ++ ) if ( on[ i ] > 0 ) for ( let t = 0; t < T; t ++ ) shares[ i * T + t ] = mix( shares[ i * T + t ], own[ t ], on[ i ] * share );

	} );
	return { names, shares };

}
