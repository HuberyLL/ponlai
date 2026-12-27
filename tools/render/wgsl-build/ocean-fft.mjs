// tools/render/wgsl-build.mjs's entry for the ocean's FFT (packages/render/ocean/OceanFFT.ts): the
// kernels of a frame in their order (the evolution, the row and column transforms, the fields'
// level 0 and each level of their mip chains), then the spectrum's kernel, which runs when the sea
// state changes.

import { OceanFFT } from '../../../packages/render/ocean/OceanFFT.ts';
import { NEUTRAL_LOOK } from '../../../packages/render/look/NeutralLook.ts';

export default function ( { renderer } ) {

	const fft = new OceanFFT( renderer, { windSpeed: 5, windDirection: 0, distantSwell: NEUTRAL_LOOK.sea.swell } );
	const names = [ 'evolve', 'rows', 'columns', 'fields', ...Array.from( { length: 8 }, ( _, l ) => `mip-${ l + 1 }` ) ];
	const kernels = fft.passes.shared;
	if ( kernels.length !== names.length ) throw new Error( `the FFT's frame is ${ kernels.length } kernels, the entry names ${ names.length }` );
	return [ ...kernels.map( ( kernel, i ) => [ names[ i ], kernel ] ), [ 'spectrum', fft.spectrumKernel ] ];

}
