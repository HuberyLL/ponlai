// Draws a chart from above as a shaded relief, to judge a level before anything is meshed.
import { writeFileSync } from 'node:fs';
import { encodePng } from '../kit/png.mjs';

export function shade( file, chart, heights, { streams = 0, scale = 1, sea = null, marks = null } = {} ) {

	const { w, h, cell } = chart, W = Math.floor( w * scale ), H = Math.floor( h * scale ), data = new Uint8Array( W * H * 3 );
	let lo = Infinity, hi = - Infinity;
	for ( const v of heights ) if ( Number.isFinite( v ) ) { lo = Math.min( lo, v ); hi = Math.max( hi, v ); }
	for ( let y = 0; y < H; y ++ ) for ( let x = 0; x < W; x ++ ) {

		const i = Math.min( w - 2, Math.max( 1, Math.floor( x / scale ) ) ), j = Math.min( h - 2, Math.max( 1, Math.floor( y / scale ) ) ), k = j * w + i;
		const dx = ( heights[ k + 1 ] - heights[ k - 1 ] ) / ( 2 * cell ), dz = ( heights[ k + w ] - heights[ k - w ] ) / ( 2 * cell ), l = Math.sqrt( 1 + dx * dx + dz * dz );
		const sun = Math.max( 0, ( 0.55 * dx + 0.45 * dz + 0.7 ) / l ), t = ( heights[ k ] - lo ) / ( hi - lo || 1 );
		const v = 30 + 175 * sun;
		let r = v * ( 0.45 + 0.6 * t ), g = v * ( 0.6 + 0.42 * t ), b = v * ( 0.85 - 0.05 * t );
		if ( sea !== null && heights[ k ] <= sea ) { r = 60; g = 80; b = 100; }
		if ( streams && chart.flow[ k ] >= streams && ( sea === null || heights[ k ] > sea ) ) { r = 40; g = 110; b = 200; }
		if ( marks ) { const m = marks( k ); if ( m ) { r = 0.5 * r + 0.5 * m[ 0 ]; g = 0.5 * g + 0.5 * m[ 1 ]; b = 0.5 * b + 0.5 * m[ 2 ]; } }
		const o = ( y * W + x ) * 3;
		data[ o ] = Math.min( 255, r ); data[ o + 1 ] = Math.min( 255, g ); data[ o + 2 ] = Math.min( 255, b );

	}
	writeFileSync( file, encodePng( { width: W, height: H, data } ) );

}
