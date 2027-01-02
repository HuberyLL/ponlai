// The worker of Slicer.ts: works out one slice of time after the other.
import { BookIndex } from '../clouds/BookIndex.ts';
import { Along } from '../clouds/Along.ts';
import { liesOn } from '../clouds/Land.ts';
import { sliceOf, type End, type Slice } from '../clouds/Slices.ts';
import type { Ask, Begin } from './Slicer.ts';
import { skiesBy } from './Told.ts';

let make: ( ( ask: Ask ) => Slice ) | null = null;

function begin( { told, file, long, finest }: Begin ): ( ask: Ask ) => Slice {

	const index = new BookIndex( file ), skies = skiesBy( told, index.library ), ends = new Map<number, End>(), along = new Along( finest ), lies = liesOn( told.land );
	let before: Slice[ 'pages' ] = [];
	const end = ( n: number ): End => {

		let one = ends.get( n );
		if ( ! one ) {

			const t = told.own + n * long, { sheets, showers } = skies.layers( t );
			ends.set( n, one = { t, up: skies.up( t ), sheets, showers } );

		}
		return one;

	};
	return ( { k, eye, seen } ) => {

		const [ a, b ] = [ end( k ), end( k + 1 ) ], mid = ( a.t + b.t ) / 2, slice = sliceOf( a, b, { book: index, before, eye, nets: along.next( eye, [ told.wind[ 0 ] * mid, told.wind[ 1 ] * mid ] ), lies }, seen );
		before = slice.pages;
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
	self.postMessage( { k: data.k, slice }, { transfer: [ slice.begins.buffer, slice.ends.buffer, slice.lists.buffer, slice.placed.how.buffer, slice.placed.busy.buffer, slice.placed.land.buffer, slice.which.buffer ] } );

};
