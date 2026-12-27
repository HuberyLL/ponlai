// The worker of Slicer.ts: works out one slice of time after the other.
import { BookIndex } from '../clouds/BookIndex.ts';
import { sliceOf, type End, type Slice } from '../clouds/Slices.ts';
import type { Ask, Begin } from './Slicer.ts';
import { skiesBy } from './Told.ts';

let make: ( ( ask: Ask ) => Slice ) | null = null;

function begin( { told, file, long, finest }: Begin ): ( ask: Ask ) => Slice {

	const index = new BookIndex( file ), skies = skiesBy( told, index.library ), ends = new Map<number, End>();
	const end = ( n: number ): End => {

		let one = ends.get( n );
		if ( ! one ) {

			const t = told.own + n * long, { sheets, showers } = skies.layers( t );
			ends.set( n, one = { t, up: skies.up( t ), sheets, showers } );

		}
		return one;

	};
	return ( { k, seen } ) => {

		const slice = sliceOf( end( k ), end( k + 1 ), { written: ( key ) => index.written( key ), fits: ( keys, spare ) => index.fits( keys, spare ), wind: told.wind, finest }, seen );
		for ( const n of ends.keys() ) if ( n <= k ) ends.delete( n );
		return slice;

	};

}

self.onmessage = ( { data }: MessageEvent<Begin | Ask> ) => {

	if ( 'told' in data ) {

		make = begin( data );
		return;

	}
	const slice = make!( data );
	self.postMessage( { k: data.k, slice }, { transfer: [ slice.begins.buffer, slice.ends.buffer, slice.lists.buffer, slice.placed.how.buffer, slice.placed.busy.buffer, slice.which.buffer ] } );

};
