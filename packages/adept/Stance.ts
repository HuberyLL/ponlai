import { BENDS, COUNT, J, QUAT, type BodyFigure } from '../motion/index.ts';

// A body's stance as the numbers a person would tell it by, and the figure's bones as they are in it.
//
// A trunk is told by how each part of it is turned from the one below. A limb is told by its end: which way from the shoulder or
// the hip the hand or the foot is, how far the elbow or the knee is bent for that, to which side it is out, and how the hand or the foot is turned
// from there. So a stance says nothing of a figure's lengths, and any figure takes it.
//
// Which way an end is, is told by the turn that brings it there from the middle of all the ways the limb goes, and the elbow's side
// is told from that turn too (Grassia, "Practical Parameterization of Rotations Using the Exponential Map", 1998). Two things come of
// it: numbers half way between two stances are a stance half way between them, with the arm round the body and not through it, and an
// elbow that nobody says anything about lies where a person's does.
//
// A hand is told by how far it is rolled about its forearm, a plain number, and how it is bent from there. A forearm goes round by
// half a turn to either side and no further, and a number knows that where a turn does not: from palm up to palm down a hand always goes
// back the way an arm can.
//
// The body's space: +z ahead, +x to its left, y up. Lengths are in legs (packages/motion/Skeleton.ts).

const { between, from, fromVector, mul, toVector, turn } = QUAT;

/** what is turned: a stance's turns, in this order, each a quaternion */
export const T = { hips: 0, spine: 1, chest: 2, neck: 3, head: 4, leftShoulder: 5, rightShoulder: 6, leftHand: 7, rightHand: 8, leftFoot: 9, rightFoot: 10 } as const;
export const TURNS = 11;
/** a stance's plain numbers: where the hips are; of each limb the way to its end (three), how far its middle joint is bent (rad;
 * 0: it is straight) and the side that is on (rad, from where it lies by itself); how far the toes are bent; how far each hand is rolled about its
 * forearm (rad; 0: the palm looks along the axis the elbow bends about); and the fingers */
export const AT = 0, LIMB = 3, EACH = 5, BENT = 3, SIDE = 4, TOES = LIMB + 4 * EACH, ROLL = TOES + 2, FINGERS = ROLL + 2, NUMBERS = FINGERS + BENDS;

export type V3 = readonly [ number, number, number ];

export interface Stance { turns: Float64Array; numbers: Float64Array }
export function newStance(): Stance {

	const turns = new Float64Array( TURNS * 4 ), numbers = new Float64Array( NUMBERS );
	for ( let i = 3; i < turns.length; i += 4 ) turns[ i ] = 1;
	return { turns, numbers };

}
export function copyStance( from: Readonly<Stance>, to: Stance ): void {

	to.turns.set( from.turns );
	to.numbers.set( from.numbers );

}

/** A body's joints, each turned and placed in the body's space, as a rig takes them (packages/motion/Rig.ts), places in legs. */
export interface Joints { turns: Float32Array<ArrayBuffer>; places: Float32Array<ArrayBuffer>; bends: Float64Array<ArrayBuffer> }
export const newJoints = (): Joints => ( { turns: new Float32Array( COUNT * 4 ), places: new Float32Array( COUNT * 3 ), bends: new Float64Array( BENDS ) } );

export const unit = ( [ x, y, z ]: V3 ): V3 => {

	const l = Math.hypot( x, y, z );
	return [ x / l, y / l, z / l ];

};
/** What of a way is square to another (unit vectors). */
export const square = ( v: V3, to: V3 ): V3 => {

	const d = v[ 0 ] * to[ 0 ] + v[ 1 ] * to[ 1 ] + v[ 2 ] * to[ 2 ];
	return unit( [ v[ 0 ] - to[ 0 ] * d, v[ 1 ] - to[ 1 ] * d, v[ 2 ] - to[ 2 ] * d ] );

};

/** A limb: what it hangs from, its joints, its turn at the end; the middle of its ways and where the elbow or knee is there; and at the T
 * pose the way its bones point and the axis its middle joint bends about. */
interface Limb { on: number; root: number; mid: number; end: number; turned: number; middle: V3; out: V3; along: V3; hinge: V3 }
const arm = ( side: 1 | - 1 ): Limb => {

	const s = side > 0 ? 'left' : 'right', middle = unit( [ 0.35 * side, - 0.62, 0.7 ] );
	return { on: J.chest, root: J[ `${ s }UpperArm` ], mid: J[ `${ s }LowerArm` ], end: J[ `${ s }Hand` ], turned: T[ `${ s }Hand` ], middle, out: square( [ 0.34 * side, - 0.6, - 0.62 ], middle ), along: [ side, 0, 0 ], hinge: [ 0, - side, 0 ] };

};
const leg = ( s: 'left' | 'right' ): Limb => ( { on: J.hips, root: J[ `${ s }UpperLeg` ], mid: J[ `${ s }LowerLeg` ], end: J[ `${ s }Foot` ], turned: T[ `${ s }Foot` ], middle: [ 0, - 1, 0 ], out: [ 0, 0, 1 ], along: [ 0, - 1, 0 ], hinge: [ 1, 0, 0 ] } );
/** the limbs, as `LIMB` has them */
export const LIMBS: readonly Limb[] = [ arm( 1 ), arm( - 1 ), leg( 'left' ), leg( 'right' ) ];

/** how much of what a hand is rolled about the forearm's length the forearm goes with it (the skin has the rest: packages/render/people/Bones.ts) */
const WITH = 0.55;
/** how far a hand bends at the wrist at most (rad), and the share of that from which on it does so with more and more ado */
const WRIST = 1.25, EASY = 0.7;
/** how far a hand rolls to either side at most (rad), and the share of that likewise */
const ROLLS = 2.05, FREE = 0.8;
/** how far an arm that is told to reach does (a share of its length: nobody locks his elbow who does something), and the share of that from which on it does so with more ado */
const STRAIGHT = 0.978, NEARLY = 0.92, STANDS = 0.9985;
/** the least and the most the middle joint of a limb is bent (rad) */
const LEAST = 0.05, FOLDED = 2.8;
/** how far a thigh comes up ahead at most from where one stands on it (rad), and the share of that likewise */
const THIGH = 2.45, RAISED = 0.85;
/** from how far over the least on it straightens with more ado (rad): an arm is thrown out, and a leg is stood on */
const EASES = [ 0.35, 0.35, 0.05, 0.05 ];
/** how far an elbow or a knee is out of the line for its side to be all its own (a share of the upper bone) */
const BOWED = 0.25;

const _q = new Float64Array( 4 ), _r = new Float64Array( 4 ), _s = new Float64Array( 4 ), _v = new Float64Array( 3 ), _w = new Float64Array( 3 ), _d = new Float64Array( 3 ), _e = new Float64Array( 3 ), _a = new Float64Array( 3 ), _f = new Float64Array( 3 ), _h = new Float64Array( 3 );

/** `x`, but never under `least`, and gently so from `soft` over it on. */
export const atLeast = ( x: number, least: number, soft: number ): number => { const over = x - least; return over >= soft ? x : over <= - soft ? least : least + ( over + soft ) ** 2 / ( 4 * soft ); };

/** What a limb's middle joint is asked for that is to be bent so far: the other way round from `atLeast`. */
export const askedOf = ( l: number, bent: number ): number => { const soft = EASES[ l ], over = Math.max( bent - LEAST, 0 ); return over >= soft ? bent : LEAST - soft + 2 * Math.sqrt( soft * over ); };

/** So much of what is asked of a joint as it gives: all of it at first, and never more than `most`. */
export const gives = ( x: number, most: number, easy: number ): number => { const free = most * easy, a = Math.abs( x ); return a <= free ? x : Math.sign( x ) * ( most - ( most - free ) * Math.exp( - ( a - free ) / ( most - free ) ) ); };

/** How far an arm, or a leg that is stood on, reaches that is told to so far (shares of its length). */
export const reaches = ( far: number, leg = false ): number => leg ? gives( far, STANDS, 0.985 ) : gives( far, STRAIGHT, NEARLY );

const dot = ( a: ArrayLike<number>, b: ArrayLike<number> ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
function cross( out: Float64Array, a: ArrayLike<number>, b: ArrayLike<number> ): void {

	const x = a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], y = a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], z = a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ];
	out[ 0 ] = x;
	out[ 1 ] = y;
	out[ 2 ] = z;

}
const lengthOf = ( v: ArrayLike<number>, i: number ): number => Math.hypot( v[ i ], v[ i + 1 ], v[ i + 2 ] );

/** The turn by an angle about an axis (a unit vector). */
export function about( out: Float64Array, o: number, axis: ArrayLike<number>, angle: number ): void {

	const s = Math.sin( angle / 2 );
	for ( let k = 0; k < 3; k ++ ) out[ o + k ] = axis[ k ] * s;
	out[ o + 3 ] = Math.cos( angle / 2 );

}

/** The turn that brings the way `a0` onto `a` and `b0`, square to it, onto `b` (unit vectors). */
export function facing( out: Float64Array, o: number, a0: ArrayLike<number>, b0: ArrayLike<number>, a: ArrayLike<number>, b: ArrayLike<number> ): void {

	between( _r, 0, a0, 0, a, 0 );
	turn( _v, 0, _r, 0, b0, 0 );
	cross( _w, _v, b );
	about( _s, 0, a, Math.atan2( dot( _w, a ), dot( _v, b ) ) );
	mul( out, o, _s, 0, _r, 0 );

}

// a limb's space as its end lies: the turn from the middle of its ways to there, in the space it hangs in
function swung( stance: Readonly<Stance>, l: number, out: Float64Array ): void {

	const n = LIMB + l * EACH, { numbers } = stance;
	if ( l < 2 ) {

		fromVector( out, 0, numbers, n );
		return;

	}
	// (a thigh is farther up than the foot by about half of what the knee is bent, as far as that is ahead)
	const up = - numbers[ n ] + Math.min( Math.max( numbers[ n + BENT ], 0 ), FOLDED ) / 2 * Math.cos( numbers[ n + SIDE ] );
	_w.set( [ up > 0 ? numbers[ n ] + up - gives( up, THIGH, RAISED ) : numbers[ n ], numbers[ n + 1 ], numbers[ n + 2 ] ] );
	fromVector( out, 0, _w, 0 );

}

// Where a limb's two bones are, in the space it hangs in (`_a`, `_f`: the way each goes; `_h`: the axis they bend about; `_d`: the way
// to its end), and how far its end is (legs). `_q` is its space as its end lies.
function bones( stance: Readonly<Stance>, l: number, offsets: ArrayLike<number> ): number {

	const { mid, end, middle, out } = LIMBS[ l ], { numbers } = stance, n = LIMB + l * EACH, a = lengthOf( offsets, mid * 3 ), b = lengthOf( offsets, end * 3 );
	swung( stance, l, _q );
	turn( _d, 0, _q, 0, middle, 0 );
	turn( _e, 0, _q, 0, out, 0 );
	about( _r, 0, _d, numbers[ n + SIDE ] );
	turn( _e, 0, _r, 0, _e, 0 );
	const far = Math.sqrt( a * a + b * b + 2 * a * b * Math.cos( Math.min( atLeast( numbers[ n + BENT ], LEAST, EASES[ l ] ), FOLDED ) ) ), c = ( a * a + far * far - b * b ) / ( 2 * a * far ), s = Math.sqrt( Math.max( 1 - c * c, 0 ) );
	for ( let k = 0; k < 3; k ++ ) {

		_a[ k ] = _d[ k ] * c + _e[ k ] * s;
		_f[ k ] = ( _d[ k ] * far - _a[ k ] * a ) / b;
		_v[ k ] = - _d[ k ] * s + _e[ k ] * c;

	}
	cross( _h, _v, _a );
	return far;

}

/** The way an arm's lower bone goes, in the space the arm hangs in, as the stance has it by now. */
export function foreOf( stance: Readonly<Stance>, l: number, offsets: ArrayLike<number>, out: Float64Array ): void {

	bones( stance, l, offsets );
	out.set( _f );

}

/** The bones of a figure in a stance. */
export function jointsOf( stance: Readonly<Stance>, { offsets }: Pick<BodyFigure, 'offsets'>, out: Joints ): void {

	const { turns, places, bends } = out, { turns: own, numbers } = stance;
	const hang = ( j: number, p: number ) => {

		turn( places, j * 3, turns, p * 4, offsets, j * 3 );
		for ( let k = 0; k < 3; k ++ ) places[ j * 3 + k ] += places[ p * 3 + k ];

	}, next = ( j: number, p: number, t: number ) => {

		mul( turns, j * 4, turns, p * 4, own, t * 4 );
		hang( j, p );

	};
	for ( let k = 0; k < 4; k ++ ) turns[ k ] = own[ k ];
	for ( let k = 0; k < 3; k ++ ) places[ k ] = numbers[ AT + k ];
	next( J.spine, J.hips, T.spine );
	next( J.chest, J.spine, T.chest );
	next( J.neck, J.chest, T.neck );
	next( J.head, J.neck, T.head );
	next( J.leftShoulder, J.chest, T.leftShoulder );
	next( J.rightShoulder, J.chest, T.rightShoulder );
	LIMBS.forEach( ( { on, root, mid, end, turned, along, hinge }, l ) => {

		hang( root, l < 2 ? root - 1 : J.hips );
		const far = bones( stance, l, offsets ), a = lengthOf( offsets, mid * 3 );
		mul( _t, 0, turns, on * 4, _q, 0 );
		facing( _q, 0, along, hinge, _a, _h );
		mul( turns, root * 4, turns, on * 4, _q, 0 );
		facing( _q, 0, along, hinge, _f, _h );
		mul( _q, 0, turns, on * 4, _q, 0 );
		turn( _a, 0, turns, on * 4, _a, 0 );
		turn( _d, 0, turns, on * 4, _d, 0 );
		for ( let k = 0; k < 3; k ++ ) {

			places[ mid * 3 + k ] = places[ root * 3 + k ] + _a[ k ] * a;
			places[ end * 3 + k ] = places[ root * 3 + k ] + _d[ k ] * far;

		}
		if ( l < 2 ) {

			// the forearm goes round with the hand, and the hand bends from there no further than a wrist does
			const roll = gives( numbers[ ROLL + l ], ROLLS, FREE );
			about( _s, 0, along, roll * WITH );
			mul( turns, mid * 4, _q, 0, _s, 0 );
			about( _s, 0, along, roll );
			mul( _r, 0, _q, 0, _s, 0 );
			toVector( _v, 0, own, turned * 4 );
			const bent = Math.hypot( _v[ 0 ], _v[ 1 ], _v[ 2 ] ), to = bent > 0 ? gives( bent, WRIST, EASY ) / bent : 1;
			for ( let k = 0; k < 3; k ++ ) _v[ k ] *= to;
			fromVector( _s, 0, _v, 0 );
			mul( turns, end * 4, _r, 0, _s, 0 );
			return;

		}
		for ( let k = 0; k < 4; k ++ ) turns[ mid * 4 + k ] = _q[ k ];
		mul( turns, end * 4, _t, 0, own, turned * 4 );
		about( _s, 0, hinge, numbers[ TOES + l - 2 ] );
		mul( turns, ( end + 1 ) * 4, turns, end * 4, _s, 0 );
		hang( end + 1, end );

	} );
	for ( let i = 0; i < BENDS; i ++ ) bends[ i ] = numbers[ FINGERS + i ];

}

const _t = new Float64Array( 4 );

/** A limb's end brought to a place from its root (`to`: in the space it hangs in, in shares of the limb's length), turned so (`turned`, in that
 * space too), its middle joint on the side of `side` (a way there), or by `side` from where it lies by itself. */
export function reachFor( stance: Stance, l: number, offsets: ArrayLike<number>, to: ArrayLike<number>, turned: ArrayLike<number> | null, side: number | V3 ): void {

	const { middle, out, along, hinge, turned: t } = LIMBS[ l ], { numbers, turns } = stance, n = LIMB + l * EACH, far = Math.max( Math.hypot( to[ 0 ], to[ 1 ], to[ 2 ] ), 1e-6 );
	for ( let k = 0; k < 3; k ++ ) _d[ k ] = to[ k ] / far;
	between( _q, 0, middle, 0, _d, 0 );
	toVector( numbers, n, _q, 0 );
	const { mid, end } = LIMBS[ l ], a = lengthOf( offsets, mid * 3 ), b = lengthOf( offsets, end * 3 ), long = far * ( a + b );
	numbers[ n + BENT ] = Math.acos( Math.min( Math.max( ( long * long - a * a - b * b ) / ( 2 * a * b ), - 1 ), 1 ) );
	if ( typeof side === 'number' ) numbers[ n + SIDE ] = side;
	else {

		turn( _e, 0, _q, 0, out, 0 );
		const on = dot( side, _d );
		for ( let k = 0; k < 3; k ++ ) _v[ k ] = side[ k ] - _d[ k ] * on;
		cross( _h, _e, _v );
		numbers[ n + SIDE ] = Math.atan2( dot( _h, _d ), dot( _e, _v ) );

	}
	if ( ! turned ) return;
	if ( l > 1 ) {

		from( turns, t * 4, _q, 0, turned, 0 );
		return;

	}
	bones( stance, l, offsets );
	facing( _q, 0, along, hinge, _f, _h );
	from( _t, 0, _q, 0, turned, 0 );
	const s = _t[ 3 ] < 0 ? - 1 : 1, roll = numbers[ ROLL + l ] = 2 * Math.atan2( dot( _t, along ) * s, _t[ 3 ] * s );
	about( _s, 0, along, roll );
	from( turns, t * 4, _s, 0, _t, 0 );

}

/** Where a limb of a figure's joints goes, in the space it hangs in: its end, in shares of its length; the side its elbow or knee is on; and how its end is turned. Told so it goes on
 * without a leap wherever the limb does (a stance's own numbers do not, where an arm is right behind him). */
export interface Reach { to: Float64Array; side: [ number, number, number ]; turned: Float64Array }
export const newReach = (): Reach => ( { to: new Float64Array( 3 ), side: [ 0, 0, 0 ], turned: new Float64Array( 4 ) } );
const _limb = newReach();
export function limbOf( { turns, places }: { turns: ArrayLike<number>; places: ArrayLike<number> }, { offsets, leg }: Pick<BodyFigure, 'offsets' | 'leg'>, l: number, out: Reach, lower = 0 ): void {

	const { on: hung, root, mid, end, along, hinge } = LIMBS[ l ], { to, side: toward } = out, length = ( lengthOf( offsets, mid * 3 ) + lengthOf( offsets, end * 3 ) ) * leg;
	for ( const k of [ 0, 1, 2 ] as const ) {

		to[ k ] = ( places[ end * 3 + k ] - places[ root * 3 + k ] ) / length + ( l > 1 && k === 1 ? lower * leg / length : 0 );
		toward[ k ] = places[ mid * 3 + k ] - places[ root * 3 + k ];

	}
	// (the side the elbow of a straight arm is on is not to be seen: it is where the upper arm would have it as it is turned)
	cross( _w, along, hinge );
	turn( _w, 0, turns, root * 4, _w, 0 );
	const l0 = lengthOf( offsets, mid * 3 ) * leg, on = ( toward[ 0 ] * to[ 0 ] + toward[ 1 ] * to[ 1 ] + toward[ 2 ] * to[ 2 ] ) / ( Math.hypot( to[ 0 ], to[ 1 ], to[ 2 ] ) || 1 ), bowed = Math.min( Math.sqrt( Math.max( l0 * l0 - on * on, 0 ) ) / l0 / BOWED, 1 );
	for ( const k of [ 0, 1, 2 ] as const ) toward[ k ] = toward[ k ] / l0 * bowed * bowed + _w[ k ] * 0.2 * ( 1 - bowed * bowed );
	QUAT.seenFrom( to, 0, turns, hung * 4, to, 0 );
	QUAT.seenFrom( _v, 0, turns, hung * 4, toward, 0 );
	for ( const k of [ 0, 1, 2 ] as const ) toward[ k ] = _v[ k ];
	from( out.turned, 0, turns, hung * 4, turns, end * 4 );

}

/** The stance a figure's joints are in: what `jointsOf` makes them of again. `lower`: with the hips so much lower, the feet where they are. */
export function stanceOf( { turns, places, bends }: { turns: ArrayLike<number>; places: ArrayLike<number>; bends: ArrayLike<number> }, { offsets, leg }: Pick<BodyFigure, 'offsets' | 'leg'>, out: Stance, lower = 0 ): void {

	const { turns: own, numbers } = out;
	for ( let k = 0; k < 4; k ++ ) own[ k ] = turns[ k ];
	for ( let k = 0; k < 3; k ++ ) numbers[ AT + k ] = places[ k ] / leg - ( k === 1 ? lower : 0 );
	for ( const [ j, p, t ] of [ [ J.spine, J.hips, T.spine ], [ J.chest, J.spine, T.chest ], [ J.neck, J.chest, T.neck ], [ J.head, J.neck, T.head ], [ J.leftShoulder, J.chest, T.leftShoulder ], [ J.rightShoulder, J.chest, T.rightShoulder ] ] as const ) from( own, t * 4, turns, p * 4, turns, j * 4 );
	LIMBS.forEach( ( { end }, l ) => {

		limbOf( { turns, places }, { offsets, leg }, l, _limb, lower );
		reachFor( out, l, offsets, _limb.to, _limb.turned, _limb.side );
		if ( l < 2 ) return;
		from( _t, 0, turns, end * 4, turns, ( end + 1 ) * 4 );
		numbers[ TOES + l - 2 ] = 2 * Math.atan2( _t[ 0 ], _t[ 3 ] );

	} );
	for ( let i = 0; i < BENDS; i ++ ) numbers[ FINGERS + i ] = bends[ i ];

}
