// The shade that the clouds throw on the land changes bit by bit. A block has its turn about once a second (Rounds.ts), and what is found
// then lies a little beside what was there: a shadow's edge would leap by as much, all over the block at once. So both are kept, and the
// shade goes from the one over to the other until the block's next turn (shade.wgsl). Here stands which blocks are on their way, and how far.
import { ROUNDS } from '../detail/Rota.ts';

/** How long one is on its way, rounds; and how many there may be at once. */
const EASES = 1 * ROUNDS;
export const EASED = 3072;

export class Eases {

	/** by the place where a block is kept: where its two shades are, and how far it is, 1: there */
	private readonly on = new Map<number, { slot: number; far: number }>();
	private readonly free = Array.from( { length: EASED }, ( _, n ) => EASED - 1 - n );
	private pictures = 0;
	private readonly words = new Uint32Array( EASED * 2 );
	private readonly fars = new Float32Array( this.words.buffer );

	/** Where the two shades of a block go that is found anew; null: it is not to be eased, for there is no room or a picture stands for as long as all of that takes. */
	begin( p: number, share: number ): number | null {

		const slot = this.on.get( p )?.slot ?? ( share < EASES ? this.free.pop() : undefined );
		if ( slot === undefined ) return null;
		this.on.set( p, { slot, far: 0 } );
		return slot;

	}

	/** Another block is kept there now. */
	end( p: number ): void {

		const one = this.on.get( p );
		if ( ! one ) return;
		this.on.delete( p );
		this.free.push( one.slot );

	}

	/** All come on by so much of a round. Those that are written with this picture, two numbers each: where the block is kept with the two shades' place above it, and how far it is. */
	next( share: number ): { list: Uint32Array<ArrayBuffer>; many: number } {

		const { on, words, fars } = this, half = this.pictures ++ & 1;
		let many = 0;
		for ( const [ p, one ] of on ) {

			one.far = Math.min( one.far + share / EASES, 1 );
			// ( every other picture is enough: what it goes at once is so little then that nobody sees it )
			if ( one.far < 1 && ( one.slot & 1 ) !== half ) continue;
			words[ many * 2 ] = p | one.slot << 16;
			fars[ many * 2 + 1 ] = one.far;
			many ++;
			if ( one.far === 1 ) this.end( p );

		}
		return { list: words, many };

	}

}
