// What the motion preview's two islanders do who do something together, moment by moment: they stand some steps from each other, go
// to each other, do it, for as long as it is shown where it can be gone on with, and stand.
//
// They are asked as the game asks them (packages/motion Together.ts). The preview draws them, and tools/motion/verify-moves.mjs
// reads the same plays.
import { Together, type Performer, type BodyPlace } from '../../packages/motion/index.ts';
import { STEP } from './MotionPlay.ts';

/** seconds they stand first, and after it; those it is gone on with where it can be; and the most they have to begin in */
const LEAD = 0.8, TAIL = 4, SHOWS = 9, BEGINS = 9;
/** how far from each other they stand after it, from middle to middle, at the least (legs) */
const APART = 1.2;

/** The things two do together that a library shows. */
export const actsOf = ( { acts }: Performer[ 'library' ] ): string[] => [ ...new Set( acts.map( ( { name } ) => name ) ) ];

export class TogetherPlay {

	readonly performers: readonly [ Performer, Performer ];
	readonly together: Together;
	steps = 0;
	private readonly begins: readonly string[];
	private from: readonly BodyPlace[];
	private left = Infinity;

	/** `pick` in [ 0, 1): which of the act's captures they set out for, and how they stand to each other at first. `apart`: how far (m). */
	constructor( performers: readonly [ Performer, Performer ], act: string, pick = 0, apart = 3.4 ) {

		const known = performers[ 0 ].library.acts.filter( ( { name } ) => name === act ), { begins } = known[ Math.floor( pick * known.length ) ], a = pick * 7.3, b = pick * 11.9;
		this.performers = performers;
		this.begins = begins;
		// (who sits looks past the one who comes, by as much as he does in the capture)
		this.from = [ { x: 0, z: 0, turn: Math.sin( a ) * 0.8 }, { x: Math.sin( b ) * 0.9, z: apart, turn: Math.PI + Math.sin( b ) * 0.8 } ];
		performers.forEach( ( p, i ) => p.put( this.from[ i ], begins[ i ], ( 0.35 + pick + i * 0.618 ) % 1, null, () => 0 ) );
		// (two who walk go round two corners)
		this.together = new Together( performers, act, pick, ( seconds, out ) => {

			const s = this.steps * STEP - ( this.ends - SHOWS ) + seconds;
			out[ 0 ] = s < 3.5 ? 6 : 0;
			out[ 1 ] = s < 3.5 ? 5 : 12;

		} );

	}

	/** whether they are asked to do it now */
	get asks(): boolean {

		return this.left === Infinity && this.steps * STEP >= LEAD;

	}

	/** whether all of it has been shown */
	get over(): boolean {

		return this.left <= 0;

	}

	/** One step on. */
	step(): void {

		const { performers, together, begins } = this, s = ++ this.steps * STEP, goes = this.asks;
		performers.forEach( ( p, i ) => {

			const { x, z, turn } = goes ? p.place : this.from[ i ];
			p.step( STEP, { way: this.left < Infinity ? 'free' : begins[ i ], by: 'free', to: { x, z, turn }, where: ( _, out ) => {

				out[ 0 ] = x;
				out[ 1 ] = z;

			}, with: goes ? together : null }, () => 0 );

		} );
		if ( together.begun && this.ends === Infinity ) this.ends = s + SHOWS;
		if ( this.left === Infinity && ( together.done || s > this.ends && ! together.ends || s > LEAD + BEGINS && ! together.begun ) ) {

			// (from then on they stand)
			this.left = TAIL;
			this.from = performers.map( ( p ) => p.stops() );
			this.parted( this.from );

		} else this.left -= STEP;

	}

	/** Two who come to stand where one of them would be in the other stand that far apart. */
	private parted( [ a, b ]: readonly BodyPlace[] ): void {

		const x = b.x - a.x, z = b.z - a.z, far = Math.hypot( x, z ), by = ( APART * ( this.performers[ 0 ].body.leg + this.performers[ 1 ].body.leg ) / 2 - far ) / 2;
		if ( by <= 0 ) return;
		const ux = far > 0 ? x / far : 1, uz = far > 0 ? z / far : 0;
		a.x -= ux * by;
		a.z -= uz * by;
		b.x += ux * by;
		b.z += uz * by;

	}

	private ends = Infinity;

}
