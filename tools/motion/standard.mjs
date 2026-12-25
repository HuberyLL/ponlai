// Puts a performance on the standard body (packages/motion/Skeleton.ts STANDARD) as it was on the performer's own:
// what touched what in it still does.
//
// A library is one body's, whoever performed what is in it. The turns of a performer's joints on bones of other
// proportions are another pose: hands that held one axe are in each other, and one that passes the ear is in the
// head. That is what a figure the library is shown on has to be kept from too, so it is done here as it is there
// (packages/motion/Touch.ts, Fit.ts), with the performer for the captured person and the standard body for the figure.
//
// Here the whole performance is known, and there is time. So each pose is fitted by itself, the change is smoothed over
// the frames round it, and what that leaves amiss is fitted and smoothed again, each time over as many: so all that is
// changed comes and goes as gently as the first of it, and the motion quickens nowhere that the performer's did not. (Lee
// and Shin, "A Hierarchical Approach to Interactive Motion Editing for Human-like Figures", SIGGRAPH 1999, go from the
// coarse to the fine: that leaves less amiss, but what comes in over a frame or two is seen as a jerk.)
import { Fit, laidOver } from '../../packages/motion/Fit.ts';
import { bend } from '../../packages/motion/Limb.ts';
import { COUNT, J, PARENT, STANDARD, chain } from '../../packages/motion/Skeleton.ts';
import { Touches } from '../../packages/motion/Touch.ts';
import { PERSON, stretched } from '../../packages/motion/Volume.ts';
import { addTurn, from, normalize } from '../../packages/motion/quat.ts';
import { FPS } from './signal.mjs';

/** how many frames before and after it the change of a pose is smoothed over, and how often it is fitted */
const AROUND = 12, TIMES = 3;
/** how much it matters that a foot is where it stood (Feet.ts) */
const STANDS = 3000;
const FREE = [ 1, 1 ], LEGS = [ J.leftUpperLeg, J.rightUpperLeg ], TURNS = COUNT * 4, CHANGES = TURNS + 3;
const NONE = Float64Array.from( { length: CHANGES }, ( _, i ) => i < TURNS && i % 4 === 3 ? 1 : 0 );

/** `local`, `hips`: the poses as they are on the standard body with the performer's turns, frame by frame, which are changed
 * in place. `own`: the performer's bones (legs), and the joints' turns and places on them. `feet`: where both ankles are
 * to be. `wanted`: the frames it is done for. The ground is at 0. */
export function likeOwn( { count, wanted, local, hips }, own, feet ) {

	const touches = new Touches( stretched( PERSON, STANDARD, own.offsets ) ), fit = new Fit(), ground = () => 0;
	const turns = new Float32Array( COUNT * 4 ), places = new Float32Array( COUNT * 3 ), changes = new Float64Array( count * CHANGES ), changed = new Uint8Array( count ), sum = new Float64Array( CHANGES );
	const told = { local: new Float64Array( COUNT * 4 ), hips: new Float64Array( 3 ), change: new Float64Array( CHANGES + 7 ) };
	const of = ( a, f, n ) => a.subarray( f * COUNT * n, ( f + 1 ) * COUNT * n ), foot = ( f, i ) => feet.subarray( ( f * 2 + i ) * 3, ( f * 2 + i + 1 ) * 3 );
	const place = ( f ) => {

		places.set( hips.subarray( f * 3, f * 3 + 3 ) );
		chain( of( local, f, 4 ), STANDARD, turns, places );

	};
	for ( let time = 0; time < TIMES; time ++ ) {

		changed.fill( 0 );
		for ( let f = 0; f < count; f ++ ) {

			changes.set( NONE, f * CHANGES );
			if ( ! wanted[ f ] ) continue;
			place( f );
			touches.read( Infinity, of( own.turns, f, 4 ), of( own.places, f, 3 ), turns, places, PERSON, ground, FREE, ( seconds ) => {

				const g = Math.min( Math.max( f + Math.round( seconds * FPS ), 0 ), count - 1 );
				return { turns: of( own.turns, g, 4 ), places: of( own.places, g, 3 ) };

			} );
			fit.start( Infinity, turns, places, STANDARD, null );
			const keep = () => LEGS.forEach( ( j, i ) => {

				const at = places.subarray( ( j + 2 ) * 3, ( j + 2 ) * 3 + 3 ), to = foot( f, i );
				fit.bring( j + 2, at, to[ 0 ] - at[ 0 ], to[ 1 ] - at[ 1 ], to[ 2 ] - at[ 2 ], STANDS );

			} );
			if ( ! fit.solve( () => touches.ask( fit, PERSON, ground ), keep ) ) continue;
			fit.tell( told );
			changes.set( told.change.subarray( 0, CHANGES ), f * CHANGES );
			changed[ f ] = 1;

		}
		for ( let f = 0; f < count; f ++ ) {

			let all = 0;
			sum.fill( 0 );
			const first = Math.max( f - AROUND + 1, 0 ), end = Math.min( f + AROUND, count );
			if ( ! changed.subarray( first, end ).includes( 1 ) ) continue;
			for ( let k = first; k < end; k ++ ) {

				const by = 1 + Math.cos( Math.PI * ( k - f ) / AROUND ), at = k * CHANGES;
				for ( let j = 0; j < TURNS; j += 4 ) addTurn( sum, j, changes, at + j, changes, f * CHANGES + j, by );
				for ( let i = TURNS; i < CHANGES; i ++ ) sum[ i ] += changes[ at + i ] * by;
				all += by;

			}
			for ( let j = 0; j < TURNS; j += 4 ) normalize( sum, j );
			for ( let i = TURNS; i < CHANGES; i ++ ) sum[ i ] /= all;
			place( f );
			fit.start( Infinity, turns, places, STANDARD, null );
			fit.tell( told );
			for ( let k = 0; k < 3; k ++ ) places[ k ] = hips[ f * 3 + k ] += sum[ TURNS + k ];
			laidOver( told.local, sum, STANDARD, turns, places );
			LEGS.forEach( ( j, i ) => bend( turns, places, STANDARD, j, j + 1, j + 2, foot( f, i ), [ 1, 0, 0 ] ) );
			for ( let j = 0; j < COUNT; j ++ ) {

				const o = ( f * COUNT + j ) * 4;
				if ( j ) from( local, o, turns, PARENT[ j ] * 4, turns, j * 4 );
				else for ( let k = 0; k < 4; k ++ ) local[ o + k ] = turns[ k ];
				normalize( local, o );

			}

		}

	}

}
