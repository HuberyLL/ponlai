import { smooth } from './Hands.ts';
import { BREATHS, type BreathName } from './Poses.ts';
import { Spring } from './Spring.ts';

// How one breathes: in, out, and a rest before the next. The chest opens and the shoulders come up with it, and nothing else moves by it: of who
// is still, it is all that is seen to live.

/** which of the breaths of one whose breath is uneven is the deep one */
const DEEP = 4;

export class Breath {

	/** how far it is in, about its middle (-0.4 to 0.6, a deep one more) */
	private in = 0;
	private phase: number;
	private count = 0;
	// how many a second, how far the chest opens and the shoulders come up (degrees), and how much deeper a deep one is
	private readonly how = new Spring( 4, 1.6, 1 );

	constructor( phase: number ) {

		this.phase = phase % 1;
		this.settle( 'still' );

	}

	/** how far back the chest is now, and how far up the shoulders (degrees) */
	get chest(): number { return this.in * this.how.at[ 1 ]; }
	get shoulders(): number { return this.in * this.how.at[ 2 ]; }

	settle( name: BreathName ): void {

		const { seconds, chest, shoulders, uneven } = BREATHS[ name ];
		this.how.reset( 1 / seconds, chest, shoulders, uneven );

	}

	step( dt: number, name: BreathName ): void {

		const { seconds, chest, shoulders, uneven, draws, rests } = BREATHS[ name ], { how } = this;
		how.step( dt, 1 / seconds, chest, shoulders, uneven );
		this.phase += dt * how.at[ 0 ];
		if ( this.phase >= 1 ) {

			this.phase -= 1;
			this.count ++;

		}
		const { phase } = this, full = phase < draws ? smooth( phase / draws ) : 1 - smooth( ( phase - draws ) / ( 1 - rests - draws ) );
		this.in = full * ( this.count % DEEP === DEEP - 1 ? 1 + how.at[ 3 ] : 1 ) - 0.4;

	}

}
