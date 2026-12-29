// The frames of machines with joints: where the joints of a man, of a beast on four legs, of a bird and of what crawls lie
// at rest, and how thick a body is round each of its bones.
//
// A frame is no machine yet, but what any machine of that kind is built on ( Covered.ts lays its parts round it ). Its
// numbers are those of living bodies, and what a list changes of them are shares: arms half as long again, a trunk twice
// as broad. A man's bones have the names of the motions' skeleton and rest as that does, arms out and palms down, so a
// posture of the one is a posture of the other.
//
// A member lies along its own x from its joint, y to its front and z to its outer side, the same on both sides of a body.
import { type Vec, cross, unit } from '../vegetation/grown/Axis.ts';
import type { Bone, Bones, Posture } from './Bones.ts';

/** A bone with the body round it. */
export interface Member extends Bone {
	/** where it ends, and which ways its front and its outer side look */
	to: Vec;
	front: Vec;
	out: Vec;
	/** half how broad the body is there: at shares of its length, metres */
	line: ReadonlyArray<readonly [ share: number, half: number ]>;
	/** how far it reaches to its front and to its back, against half its breadth */
	deep: readonly [ front: number, back: number ];
	/** what it is of the body: lists name what lies on all of a kind by this */
	as: 'trunk' | 'limb' | 'neck' | 'head' | 'jaw' | 'hand' | 'finger' | 'foot' | 'toes' | 'tail' | 'plate';
	/** which of several alike it is, where that is no part of its name: the upper piece of any of eight legs */
	kind?: string;
	/** the line its joint turns about, if it turns about one only */
	axis?: Vec;
}
export interface Frame { members: Readonly<Record<string, Member>>; /** how high it stands, metres */ high: number; stands: Posture }

export const bonesOf = ( { members }: Frame ): Bones => Object.fromEntries( Object.entries( members ).map( ( [ name, { at, on, shares, aims } ] ): [ string, Bone ] => [ name, { at, on, shares, aims } ] ) );
/** A member's own three ways, and how long it is. `mirrored`: its outer side lies where its z would not. */
export function ownOf( { at, to, front, out }: Member ): { x: Vec; y: Vec; z: Vec; long: number; mirrored: boolean } {

	const way: Vec = [ to[ 0 ] - at[ 0 ], to[ 1 ] - at[ 1 ], to[ 2 ] - at[ 2 ] ], x = unit( way ), z = unit( cross( x, front ) );
	return { x, y: cross( z, x ), z, long: Math.hypot( ...way ), mirrored: z[ 0 ] * out[ 0 ] + z[ 1 ] * out[ 1 ] + z[ 2 ] * out[ 2 ] < 0 };

}

const X: Vec = [ 1, 0, 0 ], Y: Vec = [ 0, 1, 0 ], Z: Vec = [ 0, 0, 1 ];
/** All of a frame so many metres to its unit. */
function sized( members: Record<string, Member>, k: number ): Record<string, Member> {

	const by = ( v: Readonly<Vec> ): Vec => [ k * v[ 0 ], k * v[ 1 ], k * v[ 2 ] ];
	return Object.fromEntries( Object.entries( members ).map( ( [ name, m ] ) => [ name, { ...m, at: by( m.at ), to: by( m.to ), line: m.line.map( ( [ t, r ] ) => [ t, k * r ] as const ), ...m.aims && { aims: { ...m.aims, at: by( m.aims.at ) } } } ] ) );

}

export interface Man {
	/** how high it stands, metres */
	high: number;
	/** shares of what a person has: how long its legs, trunk, neck and arms are, how broad its shoulders and hips, how thick its trunk, arms and legs, how large its head, hands and feet */
	legs?: number; trunk?: number; neck?: number; arms?: number; wide?: number; hips?: number; girth?: number; armGirth?: number; legGirth?: number; head?: number; hands?: number; feet?: number;
	/** fingers beside the thumb */
	fingers?: number;
}
/** Shared by all that have fingers: where each begins across the palm, how long and how thick, for a hand of one. */
const FINGERS: Readonly<Record<number, ReadonlyArray<readonly [ name: string, across: number, long: number ]>>> = {
	4: [ [ 'Index', 0.29, 0.86 ], [ 'Middle', 0.1, 0.95 ], [ 'Ring', - 0.1, 0.88 ], [ 'Little', - 0.29, 0.7 ] ], 3: [ [ 'Index', 0.25, 0.86 ], [ 'Middle', 0, 0.92 ], [ 'Ring', - 0.25, 0.82 ] ], 2: [ [ 'Index', 0.18, 0.9 ], [ 'Middle', - 0.18, 0.86 ] ],
};
/** A hand whose wrist is at `at` and that points along `way`, the back of it toward `back`, its thumb toward `thumb`; `size` is as long as its palm is. */
function hand( name: string, on: string, at: Vec, way: Vec, back: Vec, thumb: Vec, size: number, fingers: number ): Record<string, Member> {

	const to = ( a: number, b: number, c: number, from = at ): Vec => [ 0, 1, 2 ].map( ( k ) => from[ k ] + size * ( a * way[ k ] + b * back[ k ] + c * thumb[ k ] ) ) as Vec, out: Record<string, Member> = {}, all = FINGERS[ fingers ] ?? FINGERS[ 4 ], thick = 0.092 * ( 4 / all.length ) ** 0.75;
	out[ `${ name }Hand` ] = { at, on, to: to( 1, 0, 0 ), front: back, out: thumb, as: 'hand', deep: [ 0.34, 0.36 ], line: [ [ 0, 0.27 * size ], [ 0.2, 0.33 * size ], [ 0.6, 0.41 * size ], [ 1, 0.4 * size ] ] };
	const row = ( finger: string, from: Vec, along: Vec, long: number, r: number, front: Vec, side: Vec, axis: Vec ) => {

		const parts = [ 0.45, 0.3, 0.25 ];
		let a = from, on = `${ name }Hand`;
		parts.forEach( ( part, k ) => {

			const b: Vec = [ 0, 1, 2 ].map( ( e ) => a[ e ] + size * long * part * along[ e ] ) as Vec, own = `${ name }${ finger }${ k + 1 }`, w = r * size * ( 1 - 0.08 * k );
			out[ own ] = { at: a, on, to: b, front, out: side, axis, as: 'finger', deep: [ 0.95, 0.95 ], line: k < 2 ? [ [ 0, w ], [ 0.5, 0.92 * w ], [ 1, 0.93 * w ] ] : [ [ 0, w ], [ 0.6, 0.9 * w ], [ 1, 0.62 * w ] ] };
			on = own;
			a = b;

		} );

	};
	for ( const [ finger, across, long ] of all ) row( finger, to( 1.02 - 0.25 * across * across, 0.02, 1.12 * across ), way, long, thick, back, thumb, thumb );
	const along = unit( [ 0, 1, 2 ].map( ( k ) => 0.72 * way[ k ] - 0.16 * back[ k ] + 0.68 * thumb[ k ] ) as Vec ), side = unit( cross( along, back ) ), up = cross( side, along ), s = side[ 0 ] * way[ 0 ] + side[ 1 ] * way[ 1 ] + side[ 2 ] * way[ 2 ] > 0 ? 1 : - 1;
	row( 'Thumb', to( 0.3, - 0.08, 0.36 ), along, 0.98, 1.12 * thick, up, [ s * side[ 0 ], s * side[ 1 ], s * side[ 2 ] ], side );
	return out;

}
/** The turns that shut a hand: 0 it is flat, 1 a fist. */
export function gripped( frame: Frame, name: string, much: number, thumb = 0.6 * much ): Posture {

	const own = Object.entries( frame.members ).filter( ( [ n, m ] ) => m.as === 'finger' && n.startsWith( name ) );
	return Object.fromEntries( own.map( ( [ n, m ] ) => {

		// (about its own line, toward the palm: away from the back of the hand)
		const k = Number( n[ n.length - 1 ] ) - 1, isThumb = n.includes( 'Thumb' ), a = ( isThumb ? [ 0.25, 0.7, 0.9 ][ k ] * thumb : [ 1.25, 1.65, 1.15 ][ k ] * much ) / 2, { x, y } = ownOf( m ), w = unit( m.axis! ), bend = cross( w, x ), s = ( bend[ 0 ] * y[ 0 ] + bend[ 1 ] * y[ 1 ] + bend[ 2 ] * y[ 2 ] > 0 ? - 1 : 1 ) * Math.sin( a );
		return [ n, [ s * w[ 0 ], s * w[ 1 ], s * w[ 2 ], Math.cos( a ) ] ];

	} ) );

}

export function man( { high, legs = 1, trunk = 1, neck = 1, arms = 1, wide = 1, hips = 1, girth = 1, armGirth = 1, legGirth = 1, head = 1, hands = 1, feet = 1, fingers = 4 }: Man ): Frame {

	// (in lengths of a person's leg)
	const ankle = 0.078 * feet, hip = ankle + 0.922 * legs, knee = ankle + 0.455 * legs, waist = hip + 0.211 * trunk, chest = waist + 0.214 * trunk, throat = chest + 0.121 * trunk, chin = throat + 0.085 * neck, crown = chin + 0.255 * head, k = high / crown;
	const m: Record<string, Member> = {
		hips: { at: [ 0, hip, 0 ], to: [ 0, waist, - 0.01 ], front: Z, out: X, as: 'trunk', deep: [ 0.62, 0.66 ], line: [ [ - 0.42, 0.105 * hips ], [ - 0.15, 0.158 * hips ], [ 0.3, 0.166 * hips ], [ 0.7, 0.14 * hips ], [ 1, 0.122 * hips ] ] },
		spine: { at: [ 0, waist, - 0.01 ], on: 'hips', to: [ 0, chest, - 0.012 ], front: Z, out: X, as: 'trunk', deep: [ 0.68, 0.64 ], line: [ [ 0, 0.122 * girth ], [ 0.5, 0.13 * girth ], [ 1, 0.15 * girth ] ] },
		chest: { at: [ 0, chest, - 0.012 ], on: 'spine', to: [ 0, throat, - 0.01 ], front: Z, out: X, as: 'trunk', deep: [ 0.62, 0.6 ], line: [ [ - 0.55, 0.142 * girth ], [ - 0.1, 0.168 * girth ], [ 0.4, 0.185 * girth ], [ 0.8, 0.168 * girth ], [ 1, 0.11 * girth ], [ 1.12, 0.07 * girth ] ] },
		neck: { at: [ 0, throat, - 0.01 ], on: 'chest', to: [ 0, chin, 0 ], front: Z, out: X, as: 'neck', deep: [ 1, 1 ], line: [ [ 0, 0.062 ], [ 0.5, 0.055 ], [ 1, 0.056 ] ] },
		head: { at: [ 0, chin, 0 ], on: 'neck', to: [ 0, crown, 0 ], front: Z, out: X, as: 'head', deep: [ 1.2, 1.3 ], line: [ [ 0, 0.052 * head ], [ 0.4, 0.08 * head ], [ 0.75, 0.08 * head ], [ 1, 0.03 * head ] ] },
	};
	for ( const side of [ 'left', 'right' ] as const ) {

		const s = side === 'left' ? 1 : - 1, on = ( x: number, y: number, z: number ): Vec => [ s * x, y, z ], out: Vec = [ s, 0, 0 ], level = chest + 0.078 * trunk, joint = 0.168 * wide + 0.03 * ( girth - 1 ), elbow = joint + 0.297 * arms, wrist = elbow + 0.255 * arms, leg = 0.095 * hips, a = armGirth, l = legGirth;
		Object.assign( m, {
			[ `${ side }Shoulder` ]: { at: on( 0.03, level, - 0.01 ), on: 'chest', to: on( joint, level, - 0.01 ), front: Z, out: Y, as: 'plate', deep: [ 1, 1 ], line: [ [ 0, 0.06 * a ], [ 1, 0.055 * a ] ] },
			[ `${ side }UpperArm` ]: { at: on( joint, level, - 0.01 ), on: `${ side }Shoulder`, to: on( elbow, level, - 0.01 ), front: Z, out: Y, as: 'limb', deep: [ 1.05, 1 ], line: [ [ - 0.12, 0.04 * a ], [ 0.08, 0.055 * a ], [ 0.4, 0.052 * a ], [ 0.8, 0.042 * a ], [ 1, 0.041 * a ] ] },
			[ `${ side }LowerArm` ]: { at: on( elbow, level, - 0.01 ), on: `${ side }UpperArm`, to: on( wrist, level, - 0.01 ), front: Z, out: Y, axis: Y, as: 'limb', deep: [ 1, 1 ], line: [ [ 0, 0.04 * a ], [ 0.25, 0.047 * a ], [ 0.6, 0.04 * a ], [ 1, 0.029 * a ] ] },
			...hand( side, `${ side }LowerArm`, on( wrist, level, - 0.01 ), out, Y, Z, 0.108 * hands, fingers ),
			[ `${ side }UpperLeg` ]: { at: on( leg, hip, 0 ), on: 'hips', to: on( leg, knee, 0 ), front: Z, out, as: 'limb', deep: [ 1.05, 1.05 ], line: [ [ - 0.05, 0.07 * l ], [ 0.12, 0.082 * l ], [ 0.45, 0.074 * l ], [ 0.85, 0.055 * l ], [ 1, 0.053 * l ] ] },
			[ `${ side }LowerLeg` ]: { at: on( leg, knee, 0 ), on: `${ side }UpperLeg`, to: on( leg, ankle, 0 ), front: Z, out, axis: X, as: 'limb', deep: [ 0.92, 1.2 ], line: [ [ 0, 0.051 * l ], [ 0.28, 0.058 * l ], [ 0.62, 0.046 * l ], [ 0.9, 0.035 * l ], [ 1, 0.036 * l ] ] },
			[ `${ side }Foot` ]: { at: on( leg, ankle, 0 ), on: `${ side }LowerLeg`, to: on( leg + 0.012, 0.3 * ankle, 0.165 * feet ), front: Y, out, as: 'foot', deep: [ 0.7, 0.7 ], line: [ [ - 0.35, 0.036 * feet ], [ 0.2, 0.04 * feet ], [ 1, 0.05 * feet ] ] },
			[ `${ side }Toes` ]: { at: on( leg + 0.012, 0.3 * ankle, 0.165 * feet ), on: `${ side }Foot`, to: on( leg + 0.014, 0.24 * ankle, 0.25 * feet ), front: Y, out, axis: X, as: 'toes', deep: [ 0.5, 0.5 ], line: [ [ 0, 0.05 * feet ], [ 0.5, 0.049 * feet ], [ 1, 0.034 * feet ] ] },
			// what lies over the two great joints and goes half with each
			[ `${ side }Pad` ]: { at: on( joint, level, - 0.01 ), on: `${ side }Shoulder`, shares: [ `${ side }UpperArm`, 0.62 ], to: on( elbow, level, - 0.01 ), front: Z, out: Y, as: 'plate', deep: [ 1.05, 1.05 ], line: [ [ - 0.4, 0.05 * a ], [ 0, 0.066 * a ], [ 0.5, 0.06 * a ], [ 1, 0.05 * a ] ] },
			[ `${ side }Skirt` ]: { at: on( leg, hip, 0 ), on: 'hips', shares: [ `${ side }UpperLeg`, 0.6 ], to: on( 1.12 * leg, knee, 0 ), front: Z, out, as: 'plate', deep: [ 1.1, 1.1 ], line: [ [ - 0.2, 0.082 * l ], [ 0.2, 0.094 * l ], [ 0.6, 0.096 * l ], [ 1, 0.096 * l ] ] },
		} satisfies Record<string, Member> );

	}
	const frame: Frame = { members: sized( m, k ), high, stands: {} }, stands: Record<string, readonly number[]> = {};
	// (it stands at ease, its arms down and a little bent)
	for ( const [ side, s ] of [ [ 'left', 1 ], [ 'right', - 1 ] ] as const ) Object.assign( stands, { [ `${ side }UpperArm` ]: [ 0.12, s * 0.12, - s * 1.24 ], [ `${ side }LowerArm` ]: [ 0, - s * 0.28, 0 ], [ `${ side }UpperLeg` ]: [ - 0.03, 0, s * 0.05 ], [ `${ side }LowerLeg` ]: [ 0.05, 0, 0 ], [ `${ side }Foot` ]: [ - 0.02, 0, - s * 0.05 ] }, gripped( frame, side, 0.24, 0.3 ) );
	return { ...frame, stands };

}

export interface Beast {
	/** how high its back is, metres */
	high: number;
	/** shares of what a wolf has: how long its trunk, neck, legs and tail are, how thick its trunk and legs, how large its head and paws */
	long?: number; neck?: number; legs?: number; tail?: number; girth?: number; legGirth?: number; head?: number; paws?: number;
	/** how many pieces its tail and its neck are of */
	tails?: number; necks?: number;
	/** how far it holds up its head, radians over the line of its back */
	proud?: number;
}
/** Four legs, each with the joints of a hand or a foot of its own kind: it stands on its toes. */
export function beast( { high, long = 1, neck = 1, legs = 1, tail = 1, girth = 1, legGirth = 1, head = 1, paws = 1, tails = 7, necks = 2, proud = 0.75 }: Beast ): Frame {

	const lift = 0.86 * ( legs - 1 ), L = long, up = ( y: number ) => y + lift, m: Record<string, Member> = {}, g = girth, trunk = ( at: Vec, to: Vec, on: string | undefined, line: Member[ 'line' ], deep: Member[ 'deep' ] ): Member => ( { at, to, on, front: Y, out: X, as: 'trunk', line, deep } );
	const A: Vec = [ 0, up( 0.87 ), - 0.6 * L ], B: Vec = [ 0, up( 0.88 ), - 0.24 * L ], C: Vec = [ 0, up( 0.85 ), 0.12 * L ], D: Vec = [ 0, up( 0.86 ), 0.46 * L ];
	m.hips = trunk( A, B, undefined, [ [ - 0.42, 0.075 * g ], [ - 0.1, 0.135 * g ], [ 0.4, 0.14 * g ], [ 1, 0.122 * g ] ], [ 0.86, 1.15 ] );
	m.spine = trunk( B, C, 'hips', [ [ 0, 0.122 * g ], [ 0.5, 0.127 * g ], [ 1, 0.145 * g ] ], [ 0.86, 1.36 ] );
	m.chest = trunk( C, D, 'spine', [ [ 0, 0.147 * g ], [ 0.45, 0.158 * g ], [ 0.9, 0.125 * g ], [ 1.15, 0.085 * g ] ], [ 0.92, 1.62 ] );
	let at = D, on = 'chest', a = proud;
	for ( let k = 0; k < necks; k ++ ) { const l = 0.36 * neck / necks, to: Vec = [ 0, at[ 1 ] + l * Math.sin( a ), at[ 2 ] + l * Math.cos( a ) ], r = ( u: number ) => 0.115 * g - 0.03 * u, name = `neck${ k + 1 }`; m[ name ] = { at, to, on, front: Y, out: X, as: 'neck', deep: [ 1.05, 1.15 ], line: [ [ 0, r( k / necks ) ], [ 1, r( ( k + 1 ) / necks ) ] ] }; at = to; on = name; a += 0.12; }
	const h = 0.4 * head;
	m.head = { at, on, to: [ 0, at[ 1 ] - 0.1 * h, at[ 2 ] + h ], front: Y, out: X, as: 'head', deep: [ 0.8, 0.8 ], line: [ [ 0, 0.22 * h ], [ 0.4, 0.24 * h ], [ 1, 0.1 * h ] ] };
	const jaw: Vec = [ 0, at[ 1 ] - 0.11 * h, at[ 2 ] + 0.2 * h ];
	m.jaw = { at: jaw, on: 'head', to: [ 0, jaw[ 1 ] - 0.14 * h, jaw[ 2 ] + 0.72 * h ], front: Y, out: X, axis: X, as: 'jaw', deep: [ 0.4, 0.5 ], line: [ [ 0, 0.16 * h ], [ 1, 0.075 * h ] ] };
	at = [ 0, A[ 1 ] + 0.02, A[ 2 ] - 0.13 ];
	on = 'hips';
	for ( let k = 0; k < tails; k ++ ) { const l = 0.62 * tail / tails, b = 0.55 + 0.75 * Math.sin( Math.PI * ( k + 0.3 ) / tails ) - 0.5 * k / tails, to: Vec = [ 0, at[ 1 ] - l * Math.sin( b ), at[ 2 ] - l * Math.cos( b ) ], r = ( u: number ) => ( 0.042 - 0.026 * u ), name = `tail${ k + 1 }`; m[ name ] = { at, to, on, front: Y, out: X, as: 'tail', deep: [ 1, 1 ], line: [ [ 0, r( k / tails ) ], [ 1, r( ( k + 1 ) / tails ) ] ] }; at = to; on = name; }
	const F = legs, w = legGirth, P = paws;
	for ( const side of [ 'left', 'right' ] as const ) {

		const s = side === 'left' ? 1 : - 1, x = 0.1 + 0.03 * ( g - 1 ), p = ( n: number, y: number, z: number ): Vec => [ s * ( x + n ), y, z ], out: Vec = [ s, 0, 0 ], leg = ( name: string, on: string, from: Vec, to: Vec, line: Member[ 'line' ], deep: Member[ 'deep' ], as: Member[ 'as' ] = 'limb' ) => { m[ `${ side }${ name }` ] = { at: from, to, on, front: Z, out, axis: X, as, line, deep }; };
		const f = [ p( - 0.02, up( 0.97 ), 0.27 * L ), p( 0.01, up( 0.62 ), 0.4 * L ), p( 0.02, F * 0.44, 0.4 * L - 0.17 ), p( 0.02, F * 0.17, 0.4 * L - 0.13 ), p( 0.02, 0.05 * P, 0.4 * L - 0.07 ), p( 0.022, 0.03 * P, 0.4 * L - 0.07 + 0.15 * P ) ], q = [ p( 0, up( 0.78 ), - 0.56 * L ), p( 0.03, F * 0.52, - 0.56 * L + 0.2 ), p( 0.02, F * 0.26, - 0.56 * L - 0.12 ), p( 0.02, 0.05 * P, - 0.56 * L - 0.05 ), p( 0.022, 0.03 * P, - 0.56 * L - 0.05 + 0.15 * P ) ];
		leg( 'ForeBlade', 'chest', f[ 0 ], f[ 1 ], [ [ 0, 0.03 * w ], [ 0.6, 0.05 * w ], [ 1, 0.052 * w ] ], [ 1.7, 1.7 ], 'plate' ); leg( 'ForeUpper', `${ side }ForeBlade`, f[ 1 ], f[ 2 ], [ [ 0, 0.055 * w ], [ 0.4, 0.058 * w ], [ 1, 0.042 * w ] ], [ 1.05, 1.5 ] );
		leg( 'ForeLower', `${ side }ForeUpper`, f[ 2 ], f[ 3 ], [ [ 0, 0.043 * w ], [ 0.3, 0.042 * w ], [ 1, 0.028 * w ] ], [ 1.1, 1.2 ] ); leg( 'ForeFoot', `${ side }ForeLower`, f[ 3 ], f[ 4 ], [ [ 0, 0.029 * w ], [ 1, 0.031 * w ] ], [ 1, 1 ], 'foot' ); leg( 'ForeToes', `${ side }ForeFoot`, f[ 4 ], f[ 5 ], [ [ 0, 0.042 * P ], [ 1, 0.04 * P ] ], [ 0.7, 0.7 ], 'toes' );
		leg( 'HindUpper', 'hips', q[ 0 ], q[ 1 ], [ [ - 0.15, 0.06 * w ], [ 0.2, 0.078 * w ], [ 0.6, 0.066 * w ], [ 1, 0.044 * w ] ], [ 1.3, 1.6 ] ); leg( 'HindLower', `${ side }HindUpper`, q[ 1 ], q[ 2 ], [ [ 0, 0.046 * w ], [ 0.3, 0.043 * w ], [ 1, 0.025 * w ] ], [ 1.05, 1.35 ] );
		leg( 'HindFoot', `${ side }HindLower`, q[ 2 ], q[ 3 ], [ [ 0, 0.028 * w ], [ 0.4, 0.025 * w ], [ 1, 0.029 * w ] ], [ 1, 1.15 ], 'foot' ); leg( 'HindToes', `${ side }HindFoot`, q[ 3 ], q[ 4 ], [ [ 0, 0.042 * P ], [ 1, 0.04 * P ] ], [ 0.7, 0.7 ], 'toes' );

	}
	return { members: sized( m, high / ( 0.99 + lift ) ), high, stands: {} };

}

/** What crawls: a body on so many pairs of legs that stand out over it, its hinder part a bag. */
export function crawler( { high, pairs = 4, legs = 1, girth = 1, bag = 1 }: { /** how high its knees are, metres */ high: number; pairs?: number; legs?: number; girth?: number; bag?: number } ): Frame {

	const m: Record<string, Member> = {
		chest: { at: [ 0, 0.5, - 0.22 ], to: [ 0, 0.5, 0.3 ], front: Y, out: X, as: 'trunk', deep: [ 0.55, 0.5 ], line: [ [ - 0.02, 0.1 * girth ], [ 0.35, 0.22 * girth ], [ 0.7, 0.2 * girth ], [ 1, 0.1 * girth ] ] },
		bag: { at: [ 0, 0.52, - 0.26 ], on: 'chest', to: [ 0, 0.62, - 0.26 - 0.62 * bag ], front: Y, out: X, as: 'tail', deep: [ 0.9, 0.62 ], line: [ [ 0, 0.07 * bag ], [ 0.35, 0.24 * bag ], [ 0.7, 0.22 * bag ], [ 1, 0.06 * bag ] ] },
		head: { at: [ 0, 0.5, 0.3 ], on: 'chest', to: [ 0, 0.47, 0.52 ], front: Y, out: X, as: 'head', deep: [ 0.8, 0.8 ], line: [ [ 0, 0.09 ], [ 0.5, 0.11 ], [ 1, 0.05 ] ] },
	};
	for ( const side of [ 'left', 'right' ] as const ) for ( let k = 0; k < pairs; k ++ ) {

		const s = side === 'left' ? 1 : - 1, u = pairs > 1 ? k / ( pairs - 1 ) : 0.5, a = 0.95 - 1.95 * u, c = Math.cos( a ), n = Math.sin( a ), from = 0.16 * girth, z0 = 0.18 - 0.3 * u, out: Vec = [ s, 0, 0 ], l = legs * ( 1 + 0.25 * Math.abs( 2 * u - 1 ) ), p = ( r: number, y: number ): Vec => [ s * ( from + r * c ), y, z0 + r * n ], axis: Vec = [ - n, 0, s * c ];
		const at = [ p( 0, 0.49 ), p( 0.13, 0.54 ), p( 0.13 + 0.42 * l, 1 ), p( 0.13 + 0.8 * l, 0.44 ), p( 0.13 + 1.02 * l, 0 ) ];
		[ [ 'Root', 0.05, 0.05 ], [ 'Upper', 0.052, 0.036 ], [ 'Lower', 0.038, 0.026 ], [ 'Foot', 0.027, 0.006 ] ].forEach( ( [ name, r0, r1 ], i ) => { m[ `${ side }Leg${ k + 1 }${ name }` ] = { at: at[ i ], to: at[ i + 1 ], on: i ? `${ side }Leg${ k + 1 }${ [ 'Root', 'Upper', 'Lower' ][ i - 1 ] }` : 'chest', front: Y, out, axis, as: i === 3 ? 'foot' : 'limb', kind: ( name as string ).toLowerCase(), deep: [ 1.25, 1.1 ], line: [ [ 0, r0 as number ], [ 0.3, 1.06 * ( r0 as number ) ], [ 1, r1 as number ] ] }; } );

	}
	return { members: sized( m, high ), high, stands: {} };

}

/** A bird with its wings spread, as it flies; it ends in the roots of its feathers. */
export function bird( { wide, neck = 1, girth = 1, head = 1, legs = 1 }: { /** from tip to tip, metres */ wide: number; neck?: number; girth?: number; head?: number; legs?: number } ): Frame {

	const g = girth, m: Record<string, Member> = { chest: { at: [ 0, 0, - 0.17 ], to: [ 0, 0.03, 0.17 ], front: Y, out: X, as: 'trunk', deep: [ 0.95, 1.15 ], line: [ [ - 0.12, 0.022 * g ], [ 0.2, 0.062 * g ], [ 0.6, 0.082 * g ], [ 0.95, 0.055 * g ], [ 1.05, 0.04 * g ] ] } };
	let at: Vec = [ 0, 0.035, 0.17 ], on = 'chest';
	[ 0.75, 0.62, 0.35 ].forEach( ( a, k ) => { const l = 0.062 * neck, to: Vec = [ 0, at[ 1 ] + l * Math.sin( a ), at[ 2 ] + l * Math.cos( a ) ], name = `neck${ k + 1 }`; m[ name ] = { at, to, on, front: Y, out: X, as: 'neck', deep: [ 1, 1 ], line: [ [ 0, 0.043 * g - 0.007 * k ], [ 1, 0.036 * g - 0.007 * k ] ] }; at = to; on = name; } );
	m.head = { at, on, to: [ 0, at[ 1 ] - 0.012, at[ 2 ] + 0.15 * head ], front: Y, out: X, as: 'head', deep: [ 1, 1 ], line: [ [ 0, 0.026 * head ], [ 0.3, 0.033 * head ], [ 1, 0.006 * head ] ] };
	m.tail = { at: [ 0, 0.0, - 0.19 ], on: 'chest', to: [ 0, 0.01, - 0.3 ], front: Y, out: X, axis: X, as: 'tail', deep: [ 0.6, 0.6 ], line: [ [ 0, 0.026 ], [ 1, 0.02 ] ] };
	for ( const side of [ 'left', 'right' ] as const ) {

		const s = side === 'left' ? 1 : - 1, p = ( x: number, y: number, z: number ): Vec => [ s * x, y, z ], out: Vec = [ s, 0, 0 ], W = [ p( 0.055 * g, 0.045, 0.11 ), p( 0.2, 0.075, 0.03 ), p( 0.42, 0.085, 0.1 ), p( 0.56, 0.08, 0.045 ) ];
		[ 'Upper', 'Lower', 'Hand' ].forEach( ( name, i ) => { m[ `${ side }Wing${ name }` ] = { at: W[ i ], to: W[ i + 1 ], on: i ? `${ side }Wing${ [ 'Upper', 'Lower' ][ i - 1 ] }` : 'chest', front: Y, out: Z, axis: Y, as: 'limb', deep: [ 0.75, 0.75 ], line: [ [ 0, 0.021 - 0.005 * i ], [ 1, 0.016 - 0.005 * i ] ] }; } );
		const T = [ p( 0.042, - 0.045, - 0.04 ), p( 0.05, - 0.045 - 0.075 * legs, - 0.085 ), p( 0.05, - 0.06 - 0.09 * legs, - 0.085 - 0.11 * legs ), p( 0.05, - 0.075 - 0.09 * legs, - 0.085 - 0.17 * legs ) ];
		[ 'Upper', 'Lower', 'Toes' ].forEach( ( name, i ) => { m[ `${ side }Leg${ name }` ] = { at: T[ i ], to: T[ i + 1 ], on: i ? `${ side }Leg${ [ 'Upper', 'Lower' ][ i - 1 ] }` : 'chest', front: Z, out, axis: X, as: i === 2 ? 'toes' : 'foot', deep: [ 1, 1 ], line: [ [ 0, [ 0.022, 0.0095, 0.011 ][ i ] ], [ 1, [ 0.0105, 0.0085, 0.008 ][ i ] ] ] }; } );

	}
	return { members: sized( m, wide / 1.72 ), high: wide / 1.72, stands: {} };

}

/** What is all back: so many short pieces one behind another, as long as said from its head to its tail, with a pair of legs at the pieces that are told. It lies in waves with its head up. */
export function serpent( { long, girth = 1, count = 24, legs = [], head = 1, wave = 0.8 }: { long: number; girth?: number; count?: number; legs?: readonly number[]; head?: number; wave?: number } ): Frame {

	const m: Record<string, Member> = {}, stands: Record<string, Vec> = {}, step = 0.86 / count, r = ( u: number ) => 0.034 * girth * ( 0.62 + 0.9 * Math.sin( Math.PI * Math.min( 1, 0.2 + 0.8 * u ) ) ** 1.4 ) * ( 1 - 0.75 * Math.max( 0, u - 0.45 ) / 0.55 ), y = 0.075;
	for ( let k = 0; k < count; k ++ ) {

		m[ `ring${ k + 1 }` ] = { at: [ 0, y, - k * step ], to: [ 0, y, - ( k + 1 ) * step ], on: k ? `ring${ k }` : undefined, front: Y, out: X, as: 'trunk', kind: 'ring', deep: [ 1, 1 ], line: [ [ 0, r( k / count ) ], [ 1, r( ( k + 1 ) / count ) ] ] };
		// ( it winds from side to side, less toward its head, and what goes down from the head is made up for behind )
		if ( k ) stands[ `ring${ k + 1 }` ] = [ k < 5 ? - 0.22 : k < 9 ? 0.22 : 0, wave * Math.cos( 2 * Math.PI * ( k - 3 ) / ( 0.46 * count ) ) * Math.min( 1, k / 6 ) * 9 / count * 1.5, 0 ];

	}
	const h = 0.15 * head;
	m.head = { at: [ 0, y, 0 ], on: 'ring1', to: [ 0, y - 0.05 * h, h ], front: Y, out: X, as: 'head', deep: [ 0.8, 0.8 ], line: [ [ 0, 0.2 * h ], [ 1, 0.1 * h ] ] };
	m.jaw = { at: [ 0, y - 0.11 * h, 0.2 * h ], on: 'head', to: [ 0, y - 0.25 * h, 0.92 * h ], front: Y, out: X, axis: X, as: 'jaw', deep: [ 0.4, 0.5 ], line: [ [ 0, 0.16 * h ], [ 1, 0.075 * h ] ] };
	stands.head = [ - 0.05, 0.12, 0 ];
	stands.jaw = [ 0.24, 0, 0 ];
	for ( const k of legs ) for ( const side of [ 'left', 'right' ] as const ) {

		const s = side === 'left' ? 1 : - 1, z = - ( k - 0.5 ) * step, x = 0.8 * r( k / count ), P = [ [ s * x, y - 0.006, z ], [ s * ( x + 0.045 ), y - 0.002, z - 0.028 ], [ s * ( x + 0.062 ), 0.012, z + 0.006 ], [ s * ( x + 0.066 ), 0.009, z + 0.036 ] ] as Vec[], out: Vec = [ s, 0, 0 ];
		[ 'Upper', 'Lower', 'Toes' ].forEach( ( name, i ) => { m[ `${ side }Leg${ k }${ name }` ] = { at: P[ i ], to: P[ i + 1 ], on: i ? `${ side }Leg${ k }${ [ 'Upper', 'Lower' ][ i - 1 ] }` : `ring${ k }`, front: Y, out, axis: i ? X : Y, as: i === 2 ? 'toes' : 'limb', kind: `leg${ name }`, deep: [ 1, 1 ], line: [ [ 0, [ 0.0115, 0.0085, 0.0105 ][ i ] * girth ], [ 1, [ 0.0085, 0.006, 0.01 ][ i ] * girth ] ] }; } );

	}
	return { members: sized( m, long ), high: long, stands };

}
