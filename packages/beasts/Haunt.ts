// The land that a beast lives on, as whoever puts it there tells it, and how it gets past what stands and who goes there.
import type { GroundAt } from './FourLegs.ts';
import type { Means } from './Goer.ts';
import { Passers, type Lies, type Passer } from './Passers.ts';
import { angle } from './turns.ts';

export interface Haunt {
	/** how high the ground is */
	readonly ground: GroundAt;
	/** how high what stands on it reaches, for one that flies over it; without: nothing does */
	readonly tops?: GroundAt;
	/** how high the water stands over a place, whether its ground is under it or not; without: there is none */
	readonly water?: GroundAt;
	/** Whether one that is so broad to either side ( m ) may be at a place: it is dry there and not too steep, and nothing stands in the way. Without: anywhere. */
	fits?( x: number, z: number, room: number ): boolean;
}

/** The ways that one tries which cannot go straight on, off that one ( rad ), and how far ahead it looks along each, over the farthest. */
const OFFS = [ 0, 0.3, - 0.3, 0.6, - 0.6, 1, - 1, 1.5, - 1.5, 2.1, - 2.1, 3 ], LOOKS = [ 0.3, 0.6, 1 ];
/** and one that comes round in a wide bend */
const LOOKS_WIDE = [ 0.12, 0.24, 0.36, 0.5, 0.65, 0.82, 1 ];
/** how much of its speed it goes on with to let another pass, and what that and running into one count for beside a way so far off its own ( rad ) */
const PACES = [ 1, 0.5, 0 ], WAITS = 0.9, MEETS = 4;
/** what going round by another side than it has begun to counts for */
const KEEPS = 1.2;
/** how often it looks where it goes ( s ) */
const EACH = 0.1;

/** How one that goes on the ground gets past what stands there, and past the others. */
export class Heeds {

	/** how far it goes off its way now ( rad ), and how fast it may go to be able to stop before what is ahead of it ( m/s ); null: no way is open */
	private now: { off: number; most: number } | null = { off: 0, most: Infinity };
	private left: number;

	private readonly land: Haunt;
	private readonly room: number;
	private readonly lies: () => Lies;
	private readonly means: Means;
	private readonly tight: number;

	/** `room`: how broad it is to either side for what stands there ( m ); `lies`: how it lies just now, for the others; `means`: how fast it can turn and stop; `seed`: not all of them are to look in the same moment; `tight`: the bend it comes round in, if it cannot turn where it stands ( m ) */
	constructor( land: Haunt, room: number, lies: () => Lies, means: Means, seed: number, tight = 0 ) { this.tight = tight; this.land = land; this.room = room; this.lies = lies; this.means = means; this.left = EACH * ( seed * 0.618 % 1 ); }

	at( x: number, z: number ): boolean { return this.land.fits?.( x, z, this.room ) ?? true; }
	/** Whether it can go and stand at a place. */
	free( at: { x: number; z: number; heading: number; speed: number }, x: number, z: number, others: readonly Passer[] ): boolean { return this.at( x, z ) && new Passers( at, this.lies(), this.means, Infinity, others ).free( x, z ); }

	/** Where it goes in place of `heading`, and how fast at most, if it wants to go at `wants`. */
	past( dt: number, { x, z, heading: faces, speed }: { x: number; z: number; heading: number; speed: number }, heading: number, wants: number, others: readonly Passer[] ): { heading: number; most: number } | null {

		this.left -= dt;
		if ( this.left <= 0 ) {

			this.left = EACH;
			// (one that is in a place where it should not be only looks where it gets out)
			const tight = this.tight && Math.max( this.tight, speed * speed / ( this.means.bends * 9.81 ) ), free = this.at( x, z ), last = this.now?.off ?? 0, far = this.room + 1.2 + 1.1 * speed + 2 * tight, looks = tight ? LOOKS_WIDE : free ? LOOKS : [ 1 ], open = ( way: number, part: number ): boolean => {

				if ( ! tight ) return this.at( x + Math.sin( way ) * far * part, z + Math.cos( way ) * far * part );
				// ( round the bend first, and then straight on )
				const turn = angle( way - faces ), side = Math.sign( turn ) * tight, bends = Math.min( far * part / tight, Math.abs( turn ) ), to = faces + Math.sign( turn ) * bends, on = far * part - bends * tight;
				return this.at( x + side * ( Math.cos( faces ) - Math.cos( to ) ) + Math.sin( to ) * on, z + side * ( Math.sin( to ) - Math.sin( faces ) ) + Math.cos( to ) * on );

			};
			const about = new Passers( { x, z, heading: faces, speed }, this.lies(), this.means, wants, others ), paces = about.none ? [ 1 ] : PACES, shut = looks.find( ( part ) => ! open( faces, part ) );
			// (it keeps to the side that it has begun to go round by)
			let least = Infinity, longest = - 1, way: typeof this.now = null;
			this.now = null;
			for ( const off of OFFS ) {

				if ( cost( off, last ) >= least ) continue;
				const clear = ( part: number ): boolean => open( heading + off, part );
				if ( ! looks.every( clear ) ) {

					// ( one in a wide bend gets nowhere by standing: where no way is open it takes, slower, the one that is so the farthest, and from too near to something the one that leads out )
					const opens = tight ? free ? looks.findIndex( ( part ) => ! clear( part ) ) : looks.filter( clear ).length : - 1;
					if ( opens > longest ) { longest = opens; way = { off, most: 0.5 * wants }; }
					continue;

				}
				for ( const pace of paces ) {

					const costs = cost( off, last ) + WAITS * ( 1 - pace ) + ( about.none ? 0 : MEETS * about.meets( heading + off, wants * pace ) );
					if ( costs < least ) { least = costs; this.now = { off, most: Math.min( pace < 1 ? wants * pace : Infinity, shut === undefined ? Infinity : 0.5 + 1.1 * shut * far ) }; }

				}

			}
			this.now ??= way;

		}
		return this.now && { heading: heading + this.now.off, most: this.now.most };

	}

}
const cost = ( off: number, last: number ): number => Math.abs( off ) + KEEPS * Math.abs( off - last );
