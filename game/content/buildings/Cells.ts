// A wall that is nothing but cells, from its foot to its head: a lamp for everybody of a house, the names of those who
// died, scrolls, jars, drawers of herbs, or people who look down and bid.
//
// It is one front repeated, boards between, and something in each: what makes it worth looking at is that there are
// hundreds of them and that no two hold quite the same. A cell is so wide and so high; what stands in it is drawn by
// chance from a few things ( `holds` ), each with its share, and some are empty. The wall may be of any length and any
// height, straight, or in many short pieces round a room.
import type { Carved, MasonryBlock as Block, Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import { Y, block, carved, from, jog } from './Laying.ts';
import { type Thing, put, setUp } from './Put.ts';

export interface Cells {
	/** how wide and how high one is, and how deep, metres */
	cell: readonly [ wide: number, high: number, deep: number ];
	/** the front of one, or of `of` side by side: a frame one looks through, its middle at ( 0, 0 ) */
	front: Carved;
	/** the board under each row and the one between two cells, and what closes them behind */
	board: Omit<Carved, 'form'>;
	thick: number;
	back: Block;
	/** what one may hold: how often, how high it is against the cell, what it is */
	holds: ReadonlyArray<{ of: Thing; share: number; high: number; /** how far behind the front, a share of the depth */ back?: number; name: string }>;
	/** what runs along its foot and its head */
	foot?: Block;
	head?: Block;
}

/** From one place to another along the foot of a wall, so high: the front looks to the left of that way when one stands with the back to it, that is along way × up. */
export function celled( s: Structure, name: string, a: Readonly<Vec>, b: Readonly<Vec>, high: number, { cell: [ w, h, deep ], front, board, thick, back, holds, foot, head }: Cells ): void {

	const long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), way: Vec = [ ( b[ 0 ] - a[ 0 ] ) / long, 0, ( b[ 2 ] - a[ 2 ] ) / long ], out: Vec = [ - way[ 2 ], 0, way[ 0 ] ], count = Math.max( 1, Math.round( long / w ) ), each = long / count, low = foot?.size[ 1 ] ?? 0, top = head?.size[ 1 ] ?? 0, rows = Math.max( 1, Math.round( ( high - low - top ) / h ) ), up = ( high - low - top ) / rows, wide = each / w, turn = Math.atan2( - way[ 2 ], way[ 0 ] );
	const tidy = ( v: number ) => Math.round( v * 500 ) / 500, plank = ( label: string, size: Vec ) => carved( s, `${ name } ${ label }`, planks( board, size ), 3 );
	for ( let j = 0; j <= rows; j ++ ) s.place( plank( 'shelf', [ tidy( long ), thick, deep ] ), from( from( from( a, way, long / 2 ), out, - deep / 2 - 0.012 ), Y, low + j * up ), way, Y );
	for ( let i = 0; i <= count; i ++ ) s.place( plank( 'side', [ tidy( high - low - top ), thick, deep ] ), from( from( from( a, way, i * each ), out, - deep / 2 - 0.012 ), Y, low + rows * up / 2 ), Y, way );
	for ( let j = 0; j < rows; j ++ ) for ( let i = 0; i < count; i ++ ) {

		const at = from( from( a, way, ( i + 0.5 ) * each ), Y, low + ( j + 0.5 ) * up );
		// ( each frame a hair in or out, and not quite straight: hands put it there )
		s.place( carved( s, `${ name } front`, front, 4 ), from( at, out, jog( s, 0.0008 ) ), [ way[ 0 ], jog( s, 0.0015 ), way[ 2 ] ], Y, { size: Math.min( wide, up / h ), older: jog( s, 0.12 ) } );
		let pick = s.rng();
		const one = holds.find( ( q ) => ( pick -= q.share ) < 0 );
		if ( one ) setUp( s, `${ name } ${ one.name }`, put( one.name, from( from( from( at, Y, - up / 2 + thick / 2 ), out, - deep * ( one.back ?? 0.5 ) ), way, jog( s, 0.03 * w ) ), tidy( one.high * up ), turn + jog( s, 0.12 ) ), one.of );

	}
	const panels = Math.max( 1, Math.round( long / back.size[ 0 ] ) ), pieces = Math.max( 1, Math.round( high / back.size[ 1 ] ) );
	for ( let i = 0; i < panels; i ++ ) for ( let j = 0; j < pieces; j ++ ) s.place( block( s, `${ name } back`, { ...back, size: [ tidy( long / panels - 0.002 ), tidy( high / pieces - 0.002 ), back.size[ 2 ] ] }, 3 ), from( from( from( a, way, ( i + 0.5 ) * long / panels ), out, - deep - back.size[ 2 ] / 2 ), Y, ( j + 0.5 ) * high / pieces ), way, Y );
	for ( const [ beam, y, label ] of [ [ foot, low / 2, 'foot' ], [ head, high - top / 2, 'head' ] ] as const ) if ( beam ) {

		const n = Math.max( 1, Math.round( long / beam.size[ 0 ] ) );
		for ( let i = 0; i < n; i ++ ) s.place( block( s, `${ name } ${ label }`, { ...beam, size: [ tidy( long / n - 0.001 ), beam.size[ 1 ], beam.size[ 2 ] ] }, 2 ), from( from( from( a, way, ( i + 0.5 ) * long / n ), out, 0.03 - beam.size[ 2 ] / 2 ), Y, y ), way, Y );

	}

}

const PLANKS = new WeakMap<object, Map<string, Carved>>();
function planks( look: Omit<Carved, 'form'>, size: Vec ): Carved {

	let all = PLANKS.get( look );
	if ( ! all ) PLANKS.set( look, all = new Map() );
	let has = all.get( size.join() );
	if ( ! has ) all.set( size.join(), has = { ...look, form: { kind: 'box', size } } );
	return has;

}
