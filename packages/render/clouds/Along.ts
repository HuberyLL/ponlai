// The nets of the clouds' light go along with the eye (nets.wgsl): from one slice of time to the next each moves on by a block at most, as it does
// with the wind. What comes in at its side is gone through before anybody may ask for it, for so much of its rim it keeps to itself.
//
// The finer a net the smaller its blocks, so whoever flies fast outruns the finer ones. Such a net is left as it lies, and the next wider one tells of the
// air in its place. Once the eye is slow enough again it is laid round it anew, and it is asked when all of its blocks were gone through.
import { BLOCK, NETS, netsRound, type Net } from './Lists.ts';

type V2 = readonly [ number, number ];
/** `told`: whether it may be asked; `left`: whether nobody looks after it. */
export interface Kept extends Net { told: boolean; left: boolean }

/** Blocks that a net may lie behind the eye. */
const BEHIND = 4;
/** Slices that it takes to go through all blocks of a net. */
const COMES = 15;

const apart = ( a: Net, b: Net ): number => Math.max( Math.abs( a.i - b.i ), Math.abs( a.j - b.j ) );
/** One block nearer. */
const nearer = ( from: number, to: number ): number => from + Math.sign( to - from );

export class Along {

	private nets: Kept[] = [];
	private goals: Net[] = [];
	private readonly waits = new Array<number>( NETS ).fill( 0 );

	constructor( private readonly finest: number ) {}

	/** The nets of the slice that follows: where the eye will be, m, and how far the air has moved by then. */
	next( eye: V2, moved: V2 ): Kept[] {

		const { finest, nets, goals: before, waits } = this, goals = netsRound( ...eye, finest, moved ), out: Kept[] = [];
		for ( let k = NETS - 1; k >= 0; k -- ) {

			const goal = goals[ k ], old = nets[ k ], wider = out[ k + 1 ] ?? { told: true, left: false };
			// ( the widest is as wide as the world: it is there always )
			if ( ! old || k === NETS - 1 ) {

				out[ k ] = { ...goal, told: true, left: false };
				continue;

			}
			const lost = wider.left || ( old.left ? ! wider.told || apart( goal, before[ k ] ) > 1 : apart( goal, old ) > BEHIND );
			waits[ k ] = lost || old.left ? COMES : Math.max( waits[ k ] - 1, 0 );
			const [ i, j ] = lost ? [ old.i, old.j ] : old.left ? [ goal.i, goal.j ] : [ nearer( old.i, goal.i ), nearer( old.j, goal.j ) ], block = goal.cell * BLOCK;
			out[ k ] = { ...goal, i, j, x: goal.x + ( i - goal.i ) * block, y: goal.y + ( j - goal.j ) * block, told: ! lost && waits[ k ] === 0 && wider.told, left: lost };

		}
		this.nets = out;
		this.goals = goals;
		return out;

	}

}
