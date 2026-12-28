// What a player chooses of the picture: how many pixels it has, how many of them are drawn, and how
// often one comes.
//
// It holds what any frame has a meaning for, whoever draws it. The world draws a picture at a part of
// its size and the upscaler (upscale/Upscaler.ts) brings it to the whole: a preset is how small a part.
// What each quality costs beyond that is for the frame to say, in a layer of its own beside this one
// (GraphicsOptions.ts `createGraphics`).
import { RESOLUTION_ROWS, choices, option, type QualityLayer } from './GraphicsOptions.ts';

export interface PictureProfile {
	/** the picture's height in device pixels, its width by the view's aspect; 0 for the display's own */
	rows: number;
	/** its size over the size it is drawn at, along each side: 1 is native */
	upscale: number;
	/** a picture on every n-th refresh of the display, or 0 for the pace the page keeps by itself */
	frameDivisor: number;
}

const row = ( upscale: number ): PictureProfile => ( { rows: 0, upscale, frameDivisor: 0 } );

export const PICTURE_GRAPHICS: QualityLayer<PictureProfile> = {
	name: 'picture',
	// (the ratios the upscalers name quality, balanced and performance)
	table: { low: row( 2 ), medium: row( 1.7 ), high: row( 1.5 ), ultra: row( 1 ) },
	parts: {},
	read: { rows: 'page', upscale: 'page', frameDivisor: 'page' },
	options: [
		option( 'resolution', 'display', [ 'rows' ], choices( 'rows', [ ...RESOLUTION_ROWS.map( ( r ) => [ String( r ), r ] as const ), [ 'native', 0 ] ] ), { preset: false } ),
		// (each choice is a rate the display holds evenly: 120, 60, 40 and 30 at 120 Hz)
		option( 'frameRate', 'display', [ 'frameDivisor' ], choices( 'frameDivisor', [ [ 'auto', 0 ], [ '1', 1 ], [ '2', 2 ], [ '3', 3 ], [ '4', 4 ] ] ), { preset: false } ),
		option( 'upscale', 'image', [ 'upscale' ], choices( 'upscale', [ [ 'native', 1 ], [ 'quality', 1.5 ], [ 'balanced', 1.7 ], [ 'performance', 2 ], [ 'ultraPerformance', 3 ] ] ), { preset: true } ),
	],
};
