// When what is shown comes on the screen where every other picture is made in between two that were drawn ( packages/world/picture/Between.ts ).
//
// Of a drawn picture N the screen gets first the one between N-1 and N, and half a round later N itself, evenly on its refreshes. Meanwhile the
// card draws N+1. It does one thing after the other, so what is shown in the middle of that must not stand behind all of it: the picture is
// asked for whole, but held back in the script and let go in parts ( packages/render/detail/Order.ts ), each about as long as
// there is till the next one is shown. How long each part takes the card tells now and then by its own clock.
//
// A round is as long as an even number of refreshes, as few as the card can keep to, and is held: what moves would go by fits and starts otherwise. It
// goes by time and does not count them: where much is to do the browser leaves some out, and the round would grow by each.
import { BUFFER, type Encoder, type GpuBuffer, type Kit, type QuerySet } from '../../packages/render/detail/index.ts';

/** how many passes of a picture can be timed, and one picture in how many is */
const PASSES = 512, HEARS = 40;
/** for how many timed pictures in a row there must be less time than they take until a round gets longer, and more until it gets shorter; and how much is left over in one */
const SLOWER = 2, FASTER = 5, SPARE = 1.06;
/** no round is longer than this, milliseconds */
const LONGEST = 135;

export class Pairs {

	/** how many pictures a second are wanted on the screen */
	rate: number;
	/** the screen's own time between two refreshes, milliseconds */
	period = 1000 / 60;
	/** half a round, refreshes */
	half = 1;
	/** when this round has begun; null: it begins with the next refresh. And whether its middle has come */
	private from: number | null = null;
	private past = false;
	private last = 0;
	private readonly times: number[] = [];
	private readonly periods: number[] = [];
	/** how long the card takes for each part of a picture, by its name, and how many of that name there are, milliseconds */
	private readonly takes = new Map<string, { time: number; many: number }>();
	private readonly queries: QuerySet | null;
	private readonly said: GpuBuffer | null;
	private asked = 0;
	private hearing = false;
	private late = 0;
	private early = 0;
	/** when the card will be through with all that it was let have, as the browser tells time */
	private through = 0;

	constructor( private readonly kit: Kit, rate: number ) {

		this.rate = rate;
		const timed = kit.device.features.has( 'timestamp-query' );
		this.queries = timed ? kit.device.createQuerySet( { label: 'pairs', type: 'timestamp', count: PASSES * 2 } ) : null;
		this.said = timed ? kit.buffer( 'pairs', PASSES * 16, BUFFER.RESOLVE | BUFFER.COPY_SRC ) : null;

	}

	/** How long the card works on a whole picture, milliseconds; 0: nobody knows yet. */
	get whole(): number { let sum = 0; for ( const { time, many } of this.takes.values() ) sum += time * many; return sum; }

	/** The longest parts. */
	get told(): string { return [ ...this.takes ].sort( ( a, b ) => b[ 1 ].time - a[ 1 ].time ).slice( 0, 8 ).map( ( [ label, { time } ] ) => `${ label } ${ time.toFixed( 1 ) }` ).join( ', ' ); }

	/** The next refresh, at `ms`: what of a round it is: its beginning, its middle, or neither. */
	beat( ms: number ): 'first' | 'second' | null {

		const time = ms - this.last;
		this.last = ms;
		if ( time > 2 && time < 40 ) this.times.push( time );
		// ( the shortest of a while: none comes sooner than the screen has it, but many later )
		if ( this.times.length === 24 ) {

			this.periods.push( this.times.sort( ( a, b ) => a - b )[ 6 ] );
			if ( this.periods.length > 8 ) this.periods.shift();
			this.period = Math.min( ...this.periods );
			this.times.length = 0;

		}
		const { from, half, period } = this;
		if ( from === null || ms - from > ( 2 * half - 0.5 ) * period && this.past ) { this.from = ms; this.past = false; return 'first'; }
		if ( ! this.past && ms - from > ( half - 0.5 ) * period ) { this.past = true; return 'second'; }
		return null;

	}

	/** A round begins with the next refresh. */
	begins(): void { this.from = null; }

	/** Whether the next part of a picture may go: in the first half of a round as much as the card is through with when that is over, and then all the rest. */
	private readonly may = ( label: string ): boolean => {

		const { half, past, period } = this, time = this.takes.get( label )?.time ?? 0.3;
		// eslint-disable-next-line ponlai/scene-clock -- when the card gets it, which only says when it is shown
		const now = performance.now(), from = Math.max( this.through, now );
		// ( what lies over the moment goes to the side where more of it is )
		if ( ! past && from + time / 2 > ( this.from ?? now ) + half * period ) return false;
		this.through = from + time;
		return true;

	};

	/** Lets go what may by now. */
	lets(): void { this.kit.lets( this.may ); }

	/** All of it goes. */
	flush(): void { this.kit.lets(); }

	/** Has `draw` ask for a picture, held back; now and then the card is asked how long each part of it took. */
	draws( draw: () => void ): void {

		const { kit, queries, said } = this, hears = !! queries && ! this.hearing && this.asked ++ % HEARS === 0 && ! kit.watch, parts: { label: string; passes: number[] }[] = [];
		let n = 0;
		if ( hears ) kit.watch = ( encoder, label ) => {

			const part = { label, passes: [] as number[] };
			parts.push( part );
			return new Proxy( encoder, { get: ( of, name ) => {

				const member = Reflect.get( of, name ) as unknown;
				if ( name !== 'beginComputePass' && name !== 'beginRenderPass' ) return typeof member === 'function' ? member.bind( of ) as unknown : member;
				return ( how: { timestampWrites?: object } = {} ) => {

					// ( the first and the last tell the world how long all of it took )
					if ( how.timestampWrites || n >= PASSES ) return ( member as ( how: object ) => unknown ).call( of, how );
					part.passes.push( n ++ );
					return ( member as ( how: object ) => unknown ).call( of, { ...how, timestampWrites: { querySet: queries, beginningOfPassWriteIndex: 2 * n - 2, endOfPassWriteIndex: 2 * n - 1 } } );

				};

			} } );

		};
		kit.holds( this.may );
		try { draw(); } finally { if ( hears ) kit.watch = null; kit.holds( null ); }
		if ( ! hears ) return;
		this.hearing = true;
		kit.submit( 'pairs', ( encoder: Encoder ) => encoder.resolveQuerySet( queries, 0, PASSES * 2, said!, 0 ) );
		void kit.read( said! ).then( ( bytes ) => { this.hearing = false; this.hears( parts, new BigUint64Array( bytes ) ); } );

	}

	private hears( parts: readonly { label: string; passes: readonly number[] }[], t: BigUint64Array ): void {

		const sums = new Map<string, { time: number; many: number }>();
		for ( const { label, passes } of parts ) {

			let from = 0n, to = 0n;
			for ( const k of passes ) { const [ a, b ] = [ t[ 2 * k ], t[ 2 * k + 1 ] ]; if ( a > 0n && ( from === 0n || a < from ) ) from = a; if ( b > to ) to = b; }
			const sum = sums.get( label ) ?? { time: 0, many: 0 };
			sum.time += to > from ? Number( to - from ) / 1e6 : 0;
			sum.many ++;
			sums.set( label, sum );

		}
		const { takes } = this;
		for ( const label of takes.keys() ) if ( ! sums.has( label ) ) takes.delete( label );
		for ( const [ label, { time, many } ] of sums ) { const one = time / many, had = takes.get( label ); takes.set( label, { time: had ? had.time + ( one - had.time ) * 0.4 : one, many } ); }
		this.paces();

	}

	/** Makes a round longer or shorter, where the card has been too slow or too fast for it for a while. */
	private paces(): void {

		const { period, whole } = this, least = Math.max( 1, Math.round( 1000 / this.rate / period ) ), most = Math.max( least, Math.floor( LONGEST / 2 / period ) ), needs = Math.min( most, Math.max( least, Math.ceil( whole * SPARE / 2 / period ) ) );
		this.late = needs > this.half ? this.late + 1 : 0;
		this.early = needs < this.half ? this.early + 1 : 0;
		// ( the first word is taken at once )
		if ( this.late >= SLOWER || this.early >= FASTER || this.asked <= HEARS ) { this.half = needs; this.late = this.early = 0; }

	}

}
