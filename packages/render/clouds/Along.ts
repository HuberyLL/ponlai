// The nets of the clouds' light go along with the eye (nets.wgsl): from one slice of time to the next each moves on by a block at most, as it does
// with the wind. What comes in at its side is gone through before anybody may ask for it, for so much of its rim it keeps to itself.
//
// The finer a net the smaller its blocks, so whoever flies fast outruns the finer ones. Such a net is left as it lies. The next wider one knew nothing of the
// air in its place, so the net still tells of that by what it last knew: for a moment alone, and then less and less of it. Once the eye is slow enough again
// it is laid round it anew, and it is asked when all of its blocks were gone through.
import { BLOCK, NETS, netsRound, type Net } from './Lists.ts';

type V2 = readonly [ number, number ];
export interface Kept extends Net {
	/** whether it may be asked */
	told: boolean;
	/** whether nobody looks after it */
	left: boolean;
	/** which wider one tells of what it does not; and how much it gives way to that everywhere, 0 to 1, as the slice begins and as it ends */
	next: number;
	gives: V2;
}

/** Blocks that a net may lie behind the eye. */
const BEHIND = 4;
/** Slices that it takes to go through all blocks of a net. */
const COMES = 15;
/** Slices in which a wider net gets to know what lies under one that is left, and then those in which it takes over from it. */
const LEARNS = 2, GIVES = 6;

const apart = ( a: Net, b: Net ): number => Math.max( Math.abs( a.i - b.i ), Math.abs( a.j - b.j ) );
/** One block nearer. */
const nearer = ( from: number, to: number ): number => from + Math.sign( to - from );

export class Along {

	private nets: Kept[] = [];
	private goals: Net[] = [];
	private readonly waits = new Array<number>( NETS ).fill( 0 );
	/** for how many slices one that is left still tells */
	private readonly stays = new Array<number>( NETS ).fill( 0 );

	constructor( private readonly finest: number ) {}

	/** The nets of the slice that follows: where the eye will be, m, and how far the air has moved by then. */
	next( eye: V2, moved: V2 ): Kept[] {

		const { finest, nets, goals: before, waits, stays } = this, goals = netsRound( ...eye, finest, moved ), out: Kept[] = [];
		for ( let k = NETS - 1; k >= 0; k -- ) {

			const goal = goals[ k ], old = nets[ k ], wider = out[ k + 1 ], plain = { next: k + 1, gives: [ 0, 0 ] as const };
			// ( the widest is as wide as the world: it is there always )
			if ( ! old || k === NETS - 1 ) {

				out[ k ] = { ...goal, told: true, left: false, ...plain };
				continue;

			}
			// ( while it tells it stays where it is )
			const lost = wider.left || ( old.left ? old.told || ! wider.told || apart( goal, before[ k ] ) > 1 : apart( goal, old ) > BEHIND );
			waits[ k ] = lost || old.left ? COMES : Math.max( waits[ k ] - 1, 0 );
			const [ i, j ] = lost ? [ old.i, old.j ] : old.left ? [ goal.i, goal.j ] : [ nearer( old.i, goal.i ), nearer( old.j, goal.j ) ], block = goal.cell * BLOCK;
			const laid = { ...goal, i, j, x: goal.x + ( i - goal.i ) * block, y: goal.y + ( j - goal.j ) * block };
			if ( ! lost ) {

				out[ k ] = { ...laid, told: waits[ k ] === 0 && wider.told, left: false, ...plain };
				continue;

			}
			// the one that was to take over may be left itself before it got anything: then it is up to the next
			const anew = ! old.left || ( stays[ k ] > GIVES && out[ old.next ].left ), s = stays[ k ] = anew ? LEARNS + GIVES : Math.max( stays[ k ] - 1, 0 );
			const given = ( q: number ): number => Math.min( Math.max( ( GIVES - q ) / GIVES, 0 ), 1 );
			out[ k ] = { ...laid, told: s > 0, left: true, next: anew ? out.findIndex( ( one, n ) => n > k && ! one.left ) : old.next, gives: [ given( s ), given( s - 1 ) ] };

		}
		this.nets = out;
		this.goals = goals;
		return out;

	}

}
