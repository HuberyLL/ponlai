// A fight to listen to, on the key G: for a while spells go off round who stands there, and somebody calls out. There is nobody to fight yet; it is for hearing how the
// birds fall silent, the music grows and everything makes way for a voice.
import type { Kit } from '../../packages/render/detail/index.ts';
import { Happens, type OpenWorld, type Wanted } from '../../packages/world/index.ts';
import type { Heard } from './Heard.ts';

/** what goes off, how long it is, how long one lasts at the least and the most before the next begins, how far off it is, how long one is held; seconds and metres */
const KINDS = [ 'metal@blade', 'blaze@ball', 'earth@wave', 'thunder@ball', 'wind@stream', 'ice@wave' ] as const, LONG = 46, EACH = [ 1.3, 2.8 ], OFF = [ 4, 13 ], HELD = 1.1;
/** when somebody calls out, seconds after it began, and from where: ahead and to the right, metres */
const CALLS = [ [ 7, - 5, - 3 ], [ 24, 2, 6 ] ] as const;
/** how hard it goes at first, and after how many seconds as hard as it gets */
const FIRST = 0.2, RISES = 22;

const chance = ( seed: number ) => () => ( seed = seed * 48271 % 2147483647 ) / 2147483647;

export class Bout {

	private happens: Happens | null = null;
	private from: number | null = null;
	private called = 0;
	private count = 0;

	constructor( private readonly kit: Kit, private readonly world: OpenWorld, private readonly heard: Heard ) {}

	get on(): boolean { return this.from !== null; }

	/** Begins one round `x`, `z` at a second, or ends the one that is on. */
	turn( now: number, x: number, z: number ): void {

		const { kit, world } = this;
		if ( this.from !== null ) return this.ends();
		this.from = now;
		this.called = 0;
		if ( ! world.around ) return;
		if ( ! this.happens ) world.guests.push( this.happens = new Happens( kit, world ) );
		const next = chance( ++ this.count * 977 ), all: Wanted[] = [];
		for ( let t = 1.5; t < LONG - 3; t += EACH[ 0 ] + ( EACH[ 1 ] - EACH[ 0 ] ) * next() ) {

			const a = next() * 2 * Math.PI, far = OFF[ 0 ] + ( OFF[ 1 ] - OFF[ 0 ] ) * next();
			all.push( { kind: KINDS[ Math.floor( next() * KINDS.length ) ], at: [ x + Math.sin( a ) * far, z + Math.cos( a ) * far ], when: now + t, until: now + t + HELD, seed: 1 + Math.floor( next() * 1e4 ) } );

		}
		this.happens.happen( all );

	}

	step( now: number ): void {

		if ( this.from === null ) return;
		const age = now - this.from, { heard } = this, call = CALLS[ this.called ];
		if ( age > LONG ) return this.ends();
		heard.fights = { stir: FIRST + ( 1 - FIRST ) * Math.min( 1, age / RISES ) };
		if ( call && age > call[ 0 ] ) { this.called ++; heard.sounds( 'warns', heard.beside( call[ 1 ], call[ 2 ] ) ); }

	}

	private ends(): void {

		this.from = null;
		this.heard.fights = null;
		this.happens?.happen( [] );

	}

}
