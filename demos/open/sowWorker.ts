// The worker of Sower.ts: fetches the ground of a patch, and sows it.
import { bytesOf, Lands, opened, readLived, readTiles, SORTS, type Tile } from '../../packages/world/data.ts';
import type { Answer, Ask, Begin } from './Sower.ts';

const here = self as unknown as { onmessage: ( event: MessageEvent<Begin | Ask> ) => void; postMessage( answer: Answer, given?: ArrayBuffer[] ): void };
let lands: Lands, fetched: ( tile: Tile ) => Promise<ArrayBuffer>;

/** A part of a file; one that comes back short is asked for once more, past what the browser has kept. */
async function some( url: string, from: number, bytes: number ): Promise<ArrayBuffer> {

	for ( let k = 0; k < 3; k ++ ) {

		const answer = await fetch( url, { headers: { Range: `bytes=${ from }-${ from + bytes - 1 }` }, cache: k === 0 ? 'default' : 'reload' } ), got = answer.ok ? await answer.arrayBuffer() : null;
		if ( got?.byteLength === bytes ) return got;

	}
	throw new Error( `${ url } does not hold ${ bytes } bytes from ${ from } on` );

}

function begin( { place, size, sea, list, places, seeds, sheets, spirit, lived, things, half, heights }: Begin ): void {

	const tiles = readTiles( new Float64Array( list ) ), small = places && new Float64Array( places ), of = new Map( tiles.map( ( t, k ) => [ t, k ] ) ), coming = new Map<Tile, Promise<ArrayBuffer>>();
	const take = async ( tile: Tile ): Promise<ArrayBuffer> => {

		if ( ! small ) return some( `${ place }tiles.bin`, tile.at, bytesOf( tile ) );
		const k = of.get( tile )!;
		return opened( tile, await new Response( new Blob( [ await some( `${ place }tiles.small`, small[ k * 2 ], small[ k * 2 + 1 ] ) ] ).stream().pipeThrough( new DecompressionStream( 'deflate-raw' ) ) ).arrayBuffer() );

	};
	// ( two patches that wait for the same tile wait for it together )
	fetched = ( tile ) => { let one = coming.get( tile ); if ( ! one ) { coming.set( tile, one = take( tile ) ); void one.finally( () => coming.delete( tile ) ).catch( () => {} ); } return one; };
	lands = new Lands( { size, sea, tiles, sorts: SORTS, seeds, sheets, spirit: spirit && new Uint8Array( spirit ), lived: lived && readLived( lived.told, lived.bytes ), things, half, heights } );

}

here.onmessage = async ( { data } ) => {

	if ( 'place' in data ) { begin( data ); return; }
	const { k, patch, cut } = data;
	try {

		// ( what has come may have been forgotten again while the rest was on its way )
		for ( let lacks = lands.lacks( patch ); lacks.length; lacks = lands.lacks( patch ) ) { const all = await Promise.all( lacks.map( fetched ) ), still = new Set( lands.lacks( patch ) ); lacks.forEach( ( tile, n ) => { if ( still.has( tile ) ) lands.give( tile, all[ n ] ); } ); }
		// eslint-disable-next-line ponlai/scene-clock -- how long it took, told to a tool that asks for it
		const now = (): number => performance.now(), t0 = now(), sown = lands.sow( patch, cut );
		here.postMessage( { k, sown, ms: now() - t0 }, [ sown.words.buffer, sown.cells.buffer, sown.told.buffer ] );

	} catch ( e ) {

		here.postMessage( { k, error: `${ patch.crowd } ${ patch.i } ${ patch.j }: ${ String( e ) }` } );

	}

};
