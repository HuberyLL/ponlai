// The ways and the worked ground of a land as the graphics card finds them, for land/ways.wgsl.
//
// The ground's shader asks at every pixel what lies there, and for nearly all of a land the answer has to be nothing for
// nearly nothing: one number of `worked` tells it ( Worked.ts `Sorted` ).
import { BUFFER, type GpuBuffer, type Kit } from '../../render/detail/index.ts';
import { WAY_PIECE, PLOT, type Lived } from './format.ts';
import { sortedLived } from './Worked.ts';

/** how far round each piece and plot a pixel still finds it, metres: as far as the widest pixel that is told of its share of one ( ways.wgsl `WIDEST` ) reaches */
const REACH = 5;
/** how many numbers stand before the squares in `worked`: the corner, and how many wide squares there are across and down */
const HEAD = 4;
/** eight numbers a piece: both ends; half its width, how far it is from where the way begins, its kind, a lot of the way's own. Eight a plot: its middle and half its sides; the cosine and sine of its turn, its kind and PLOTTED more, a lot of its own. */
const SHAPE = 8, PLOTTED = 8;

/** A lot between 0 and 1 that follows from where something lies and from nothing else. */
function lotOf( x: number, z: number ): number {

	let h = Math.imul( Math.round( x * 8 ), 0x9e3779b1 ) ^ Math.imul( Math.round( z * 8 ), 0x85ebca77 );
	h = Math.imul( h ^ h >>> 15, 0xc2b2ae3d );
	return ( ( h ^ h >>> 13 ) >>> 8 ) / 2 ** 24;

}

/** Whether there are any ways or worked ground at all. */
const anyIn = ( lived: Lived | null ): lived is Lived => lived !== null && lived.told.pieces + lived.told.plots > 0;
/** What ways.wgsl is told when it is built. */
export const waysIn = ( lived: Lived | null ): { WORKED: number } => ( { WORKED: anyIn( lived ) ? 1 : 0 } );

/** What ways.wgsl binds: `worked`, where what is to be found, and `shapes`, what it is. Without `lived` there is nothing anywhere. */
export function waysOf( kit: Kit, lived: Lived | null ): { worked: GpuBuffer; shapes: GpuBuffer } {

	if ( ! anyIn( lived ) ) return { worked: kit.buffer( 'worked', HEAD * 4 ), shapes: kit.buffer( 'shapes', SHAPE * 4 ) };
	const { told, pieces, plots } = lived, { x0, z0, across, down, index } = sortedLived( lived, REACH ), shapes = new Float32Array( ( told.pieces + told.plots ) * SHAPE );
	for ( let k = 0; k < told.pieces; k ++ ) {

		const o = k * WAY_PIECE, s = k * SHAPE, [ ax, az, bx, bz, half, kind ] = pieces.subarray( o, o + WAY_PIECE );
		// ( the pieces of one way lie one after the other, and its stones go on from one to the next )
		const goesOn = k > 0 && ax === pieces[ o - WAY_PIECE + 2 ] && az === pieces[ o - WAY_PIECE + 3 ] && half === pieces[ o - WAY_PIECE + 4 ] && kind === pieces[ o - WAY_PIECE + 5 ], last = s - SHAPE;
		const gone = goesOn ? shapes[ last + 5 ] + Math.hypot( shapes[ last + 2 ] - shapes[ last ], shapes[ last + 3 ] - shapes[ last + 1 ] ) : 0, lot = goesOn ? shapes[ last + 7 ] : lotOf( ax, az );
		shapes.set( [ ax, az, bx, bz, half, gone, kind, lot ], s );

	}
	for ( let k = 0; k < told.plots; k ++ ) {

		const [ x, z, across, deep, turn, kind ] = plots.subarray( k * PLOT, ( k + 1 ) * PLOT );
		shapes.set( [ x, z, across, deep, Math.cos( turn ), Math.sin( turn ), kind + PLOTTED, lotOf( x, z ) ], ( told.pieces + k ) * SHAPE );

	}
	const found = new Uint32Array( HEAD + index.length );
	found.set( new Uint32Array( Int32Array.of( x0, z0, across, down ).buffer ) );
	found.set( index, HEAD );
	const made = ( name: string, data: Uint32Array | Float32Array ): GpuBuffer => { const buffer = kit.buffer( name, data.byteLength, BUFFER.STORAGE | BUFFER.COPY_DST ); kit.device.queue.writeBuffer( buffer, 0, data ); return buffer; };
	return { worked: made( 'worked', found ), shapes: made( 'shapes', shapes ) };

}
