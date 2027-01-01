import { QUAT } from '../motion/index.ts';
import { smooth } from './Hands.ts';

// What a body does for what its hand lets go: the hips turn away from it and into it, the chest comes after them, and he sinks onto the foot he goes over.
//
// Nobody writes that by hand so that it lives. It is a captured person's (drives.data.ts), and only this much of him: the hand that casts and how he bears himself are
// the adept's own (Casting.ts, Poses.ts). How much of it is seen is one number. An adept of rank does little, but never nothing.

const { fromVector } = QUAT;
/** thirty rows a second about the moment the hand is out (`blow`: which row that is): how the hips, the spine and the chest are turned (a vector each, thousandths of a rad), where the
 * hips are over the feet (aside, up from how tall he stands, ahead; thousandths of a leg), and the other arm (its first four numbers, Stance.ts) */
export interface DriveKeys { blow: number; keys: readonly ( readonly number[] )[] }

const RATE = 30;
/** how long before the blow it is as captured, whatever time there is before that (s), and how long it takes to begin (s) */
const TRUE = 0.35, BEGINS = 0.45;
/** how much is seen of his nodding, of his leaning to the sides, and of how far his hips go aside: an adept stays upright over his hips, whatever they do */
const NODS = 0.35, LEANS = 0.35, ASIDE = 0.35;
/** until when after the blow it is as captured (s): a fighter takes his fist back at once, and an adept stays in what he has let go; how much further on he comes meanwhile, and how slowly (s) */
const STAYS = 0.13, FURTHER = 0.12, SLOWLY = 0.5;

/** how long he takes to pass over to it from the one before (s) */
const PASSES = 0.4;

/** `time`: since the blow (s; before it: less than nothing); `begun`: how long before it the spell began; `side`: the hand that casts, 1 the left; `by`: how much of it is seen; `left`: how much is left of it as he comes home (1 to 0). */
export interface Stroke { keys: DriveKeys; time: number; begun: number; side: 1 | - 1; by: number; left: number }

export class Drive {

	/** the hips, the spine and the chest: how much further each is turned (quaternions) */
	readonly turns = Float64Array.of( 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1 );
	/** how much of it there is now (0 to 1); 0: nothing is driven */
	share = 0;
	/** how far the hips are turned into the blow (rad) */
	into = 0;
	/** how much further the hips, and the chest over them, are turned to the left in this step (rad) */
	hips = 0;
	chest = 0;
	private readonly yaws = [ 0, 0 ];
	// all of it as numbers: the three turns, the hips' place, and both arms; what the stroke before has left of that, and since when it goes (s)
	private readonly now = new Float64Array( 20 );
	private readonly was = new Float64Array( 20 );
	private since = PASSES;
	private stroke = 0;

	/** how far the hips are aside, how much lower, and how far ahead (legs) */
	get aside(): number { return this.now[ 9 ]; }
	get down(): number { return - this.now[ 10 ]; }
	get ahead(): number { return this.now[ 11 ]; }
	/** how much more the four numbers of an arm are that has no part in it (0 the left, 1 the right) */
	arm( side: number, k: number ): number { return this.now[ 12 + side * 4 + k ]; }

	/** `count`: which stroke it is; `stroke`: null if nothing is driven. */
	step( dt: number, count: number, stroke: Stroke | null ): void {

		const { now, was, turns } = this;
		if ( count !== this.stroke ) {

			this.stroke = count;
			this.since = 0;
			was.set( now );

		}
		this.since = Math.min( this.since + dt, PASSES );
		const still = 1 - smooth( this.since / PASSES );
		for ( let k = 0; k < 20; k ++ ) now[ k ] = was[ k ] * still;
		this.share = Math.max( still * ( was.some( Boolean ) ? 1 : 0 ), stroke ? this.tells( stroke ) : 0 );
		if ( ! stroke ) this.into = 0;
		for ( let j = 0; j < 3; j ++ ) fromVector( turns, j * 4, now, j * 3 );
		const { yaws } = this;
		this.hips = now[ 1 ] - yaws[ 0 ];
		this.chest = now[ 4 ] + now[ 7 ] - yaws[ 1 ];
		yaws[ 0 ] = now[ 1 ];
		yaws[ 1 ] = now[ 4 ] + now[ 7 ];

	}

	// The stroke's own share of it, on top of what is left of the one before.
	private tells( { keys: { blow, keys }, time, begun, side, by, left }: Stroke ): number {

		const before = blow / RATE, { now } = this;
		// (it ends in the blow as fast as it was done; what comes before that takes the time there is)
		const t = time > STAYS ? STAYS + FURTHER * ( 1 - Math.exp( ( STAYS - time ) / SLOWLY ) ) : time > - TRUE || begun <= TRUE ? time : - TRUE + ( time + TRUE ) * Math.max( before - TRUE, 0 ) / Math.max( begun - TRUE, 1e-3 );
		const f = Math.min( Math.max( ( t + before ) * RATE, 0 ), keys.length - 1.001 ), i = Math.floor( f ), share = smooth( ( time + begun ) / Math.min( BEGINS, begun * 0.6 ) ) * left, much = share * by * 1e-3;
		const row = ( k: number ): number => ( keys[ i ][ k ] + ( keys[ i + 1 ][ k ] - keys[ i ][ k ] ) * ( f - i ) ) * much;
		// (told for the right hand; of the left it is the mirror image)
		for ( let j = 0; j < 9; j += 3 ) {

			now[ j ] += row( j ) * NODS;
			now[ j + 1 ] += row( j + 1 ) * - side;
			now[ j + 2 ] += row( j + 2 ) * LEANS * - side;

		}
		this.into = row( 1 );
		now[ 9 ] += row( 9 ) * ASIDE * - side;
		now[ 10 ] += row( 10 );
		now[ 11 ] += row( 11 );
		const arm = side > 0 ? 16 : 12;
		for ( let k = 0; k < 4; k ++ ) now[ arm + k ] += row( 12 + k ) * ( k === 1 || k === 2 ? - side : 1 );
		return share;

	}

}
