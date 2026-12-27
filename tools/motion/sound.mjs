// Whether a take's poses are a person's: no joint turned further than one goes, or at once; and whether the steps of
// whoever goes somewhere are known.
//
// A module of the library's build (tools/motion/README.md). A solver that takes a marker for another, or
// turns a hand or a foot over about its own length, writes a pose no body has, or passes to one in a frame;
// a performer that plays it on would twitch there with it. The limits stand a little over what the sound
// takes hold: they tell a broken joint, not an unusual one. And a step that is not marked (floor.mjs) is one the performer
// carries through the air, where the captured foot stood still.
import { COUNT, J, JOINTS } from '../../packages/motion/Skeleton.ts';
import { from, toVector } from '../../packages/motion/quat.ts';

/** rad/s a joint's turning speed changes by in a frame at most: a blow that lands stops an arm so */
const JERK = 24;
/** the same of a body that is thrown, falls, or lands a blow; and how much further it tucks its head in, and the ground
 * bends its feet (degrees) */
const ROUGH = 45, TUCKED = 25, TRODDEN = 15;

/** by how much the pelvis' going changes in a frame at most (legs/s), which has the whole weight of the body on it: 99 of 100 stretches
 * have no more than 1.1; and that of a body the ground stops as it falls */
const HEAVES = 2, STOPS = 3;

const DEG = 180 / Math.PI, wrapped = ( a ) => a - 360 * Math.floor( a / 360 + 0.5 );
const about = ( axis ) => ( q, o ) => wrapped( 2 * Math.atan2( q[ o + axis ], q[ o + 3 ] ) * DEG );
/** how far a joint is turned about anything but an axis, and about anything at all */
const beside = ( axis ) => ( q, o ) => 2 * Math.acos( Math.min( Math.hypot( q[ o + axis ], q[ o + 3 ] ), 1 ) ) * DEG;
/** how far a hand is bent towards the little finger, or the thumb (less than nothing) */
const aside = ( way ) => ( q, o ) => {

	const [ x, y, z, w ] = [ 0, 1, 2, 3 ].map( ( k ) => q[ o + k ] * ( q[ o + 3 ] < 0 ? - 1 : 1 ) ), l = Math.hypot( x, w ), s = Math.hypot( y, z );
	return s ? way * ( y * w + z * x ) / l / s * 2 * Math.atan2( s, l ) * DEG : 0;

};
/** How far a thigh is turned about its own length: from where the least turn that brings it to where it points would have it, or from where
 * it is raised ahead and then moved aside, as a hip is measured (Wu et al., "ISB recommendation on definitions of joint coordinate system",
 * Journal of Biomechanics 2002), whichever is less. The first tells nothing of one drawn up to the chest, whose least turn may go any way
 * round, and the second nothing of one straight out to the side. */
const thigh = ( q, o ) => {

	const [ x, y, z, w ] = [ 0, 1, 2, 3 ].map( ( k ) => q[ o + k ] ), least = about( 1 )( q, o ), raised = Math.atan2( 2 * ( x * z + y * w ), 1 - 2 * ( y * y + z * z ) ) * DEG;
	return Math.abs( raised ) < Math.abs( least ) ? raised : least;

};
const whole = ( q, o ) => 2 * Math.acos( Math.min( Math.abs( q[ o + 3 ] ), 1 ) ) * DEG;

/** What is measured of a joint, since the T pose (Skeleton.ts: x to the left, y up, z ahead), and between
 * which angles (degrees). */
const RANGES = [
	...[ [ 'left', 1 ], [ 'right', - 1 ] ].flatMap( ( [ side, way ] ) => [
		[ `${ side }LowerLeg`, 'bent', about( 0 ), - 5, 172 ],
		[ `${ side }LowerLeg`, 'bent sideways', beside( 0 ), 0, 8 ],
		[ `${ side }Foot`, 'bent', about( 0 ), - 85, 60 ],
		[ `${ side }Foot`, 'turned', about( 1 ), - 90, 90 ],
		[ `${ side }Foot`, 'rolled', about( 2 ), - 65, 65 ],
		[ `${ side }UpperLeg`, 'turned', thigh, - 115, 115 ],
		[ `${ side }LowerArm`, 'bent', ( q, o ) => - way * about( 1 )( q, o ), - 12, 165 ],
		[ `${ side }LowerArm`, 'turned', about( 0 ), - 90, 90 ],
		[ `${ side }Hand`, 'turned', about( 0 ), - 80, 80 ],
		[ `${ side }Hand`, 'bent', beside( 0 ), 0, 104 ],
		[ `${ side }Hand`, 'bent aside', aside( way ), - 24, 38 ],
	] ),
	[ 'spine', 'bent', whole, 0, 95 ],
	[ 'chest', 'bent', whole, 0, 60 ],
	[ 'neck', 'bent', whole, 0, 75 ],
	[ 'head', 'bent', whole, 0, 75 ],
];

/** What is wrong with the poses (`local`, each joint's turn from its parent; `hips`, where they are, in legs) of a take's frames from
 * `a` to `b`, played at `fps`: a line for each joint, with the first and worst of its frames. `rough`: what is done there is a fall, a leap, a blow. */
export function unsound( { local, hips }, a, b, fps, rough = false ) {

	const faults = new Map(), note = ( joint, what, f, value, over ) => {

		const key = `${ joint } ${ what }`, was = faults.get( key );
		if ( ! was ) faults.set( key, { first: f, worst: f, value, over, frames: 1 } );
		else if ( was.frames ++, over > was.over ) Object.assign( was, { worst: f, value, over } );

	};
	const d = [ 0, 0, 0, 1 ], v = [ 0, 0, 0 ], rate = new Float64Array( COUNT * 3 );
	for ( let f = a; f < b; f ++ ) {

		for ( const [ joint, what, measure, least, most ] of RANGES ) {

			const angle = measure( local, ( f * COUNT + J[ joint ] ) * 4 ), over = Math.max( least - angle, angle - most - ( ! rough ? 0 : joint === 'head' || joint === 'neck' ? TUCKED : joint.endsWith( 'Foot' ) && what === 'bent' ? TRODDEN : 0 ) );
			if ( over > 0 ) note( joint, what, f, `${ angle.toFixed( 0 ) }°`, over );

		}
		for ( let j = 1; f > a && j < COUNT; j ++ ) {

			from( d, 0, local, ( ( f - 1 ) * COUNT + j ) * 4, local, ( f * COUNT + j ) * 4 );
			toVector( v, 0, d[ 3 ] < 0 ? d.map( ( x ) => - x ) : d, 0 );
			const jerk = Math.hypot( ...v.map( ( x, k ) => x * fps - rate[ j * 3 + k ] ) );
			if ( f > a + 1 && jerk > ( rough ? ROUGH : JERK ) ) note( JOINTS[ j ], 'jerks', f, `${ jerk.toFixed( 0 ) } rad/s in a frame`, jerk );
			for ( let k = 0; k < 3; k ++ ) rate[ j * 3 + k ] = v[ k ] * fps;

		}
		if ( f < a + 2 ) continue;
		const heave = Math.hypot( ...[ 0, 1, 2 ].map( ( k ) => hips[ f * 3 + k ] - 2 * hips[ ( f - 1 ) * 3 + k ] + hips[ ( f - 2 ) * 3 + k ] ) ) * fps;
		if ( heave > ( rough ? STOPS : HEAVES ) ) note( 'hips', 'jump', f, `${ heave.toFixed( 1 ) } legs/s in a frame`, heave );

	}
	return [ ...faults ].map( ( [ what, { first, worst, value, frames } ] ) => `${ what } ${ value } at ${ ( worst / fps ).toFixed( 2 ) } s, ${ frames } frames from ${ ( first / fps ).toFixed( 2 ) } s` );

}

/** how long a foot of somebody who goes that fast is off the ground at most (s; m/s, over so many seconds before and after): the
 * longest of any of the takes is 0.77 */
const SWINGS = 0.9, GOES = 1, ABOUT = 0.2;

/** The steps that are not marked (`contact`) in a take's frames from `a` to `b`, played at `fps`: a line for each time in which a foot
 * is off the ground for longer than anybody's is as he goes. */
export function unmarked( { contact, root, leg }, a, b, fps ) {

	const out = [], near = Math.round( ABOUT * fps ), goes = ( f ) => {

		const p = Math.max( f - near, a ), q = Math.min( f + near, b - 1 );
		return Math.hypot( root[ q * 3 ] - root[ p * 3 ], root[ q * 3 + 1 ] - root[ p * 3 + 1 ] ) * leg * fps / ( q - p ) > GOES;

	};
	[ 'left', 'right' ].forEach( ( side, i ) => {

		for ( let f = a, since = a; f <= b; f ++ ) {

			if ( f < b && ! ( contact[ f ] >> i & 1 ) && goes( f ) ) continue;
			if ( f - since > SWINGS * fps ) out.push( `${ side }Foot off the ground for ${ ( ( f - since ) / fps ).toFixed( 2 ) } s from ${ ( since / fps ).toFixed( 2 ) } s, as he goes somewhere` );
			since = f + 1;

		}

	} );
	return out;

}
