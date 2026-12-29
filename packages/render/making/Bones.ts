// What stiff parts hang on and turn about: the joints of a machine, from a lay figure of wood to one of steel.
//
// Every part of it is stiff and goes with one bone, so nothing is ever bent and whatever moves people or animals moves it
// too: a posture is a turn for each joint, told as it lies at rest. Two kinds of bones are never told a turn and follow
// from the others: one that takes a share of another's ( the plates between two parts that slide over each other, one that
// gives way to a thigh ), and one that always looks at a place on another ( the two halves of a piston ).
import { type Vec, cross, unit } from '../vegetation/grown/Axis.ts';

export interface Bone {
	/** where its joint is at rest, metres */
	at: Vec;
	/** the bone it hangs from, told before it */
	on?: string;
	/** it turns by so much of what another one is told */
	shares?: readonly [ of: string, much: number ];
	/** it always points to a place on another, told as that lies at rest */
	aims?: { at: Vec; on: string };
}
export type Bones = Readonly<Record<string, Bone>>;
/** A joint's turn against the bone it hangs from: radians about x, then y, then z as they lie at rest, or four numbers, a turn by its half angle ( x, y, z, w ). */
export type Turn = readonly number[];
export type Posture = Readonly<Record<string, Turn>>;
/** Where what goes with a bone has gone: a place p of the rest is now at `at` + p.x `x` + p.y `y` + p.z ( x by y ). */
export interface Stood { at: Vec; x: Vec; y: Vec }

type Three = readonly [ Vec, Vec, Vec ];
const NONE: Three = [ [ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ] ];
const by = ( [ x, y, z ]: Three, v: Readonly<Vec> ): Vec => [ 0, 1, 2 ].map( ( k ) => x[ k ] * v[ 0 ] + y[ k ] * v[ 1 ] + z[ k ] * v[ 2 ] ) as Vec;
const after = ( a: Three, b: Three ): Three => b.map( ( v ) => by( a, v ) ) as unknown as Three;
/** A turn about a line through 0. */
function about( way: Readonly<Vec>, a: number ): Three {

	const c = Math.cos( a ), s = Math.sin( a );
	return NONE.map( ( v ) => { const k = ( way[ 0 ] * v[ 0 ] + way[ 1 ] * v[ 1 ] + way[ 2 ] * v[ 2 ] ) * ( 1 - c ), w = cross( way, v ); return [ 0, 1, 2 ].map( ( e ) => v[ e ] * c + w[ e ] * s + way[ e ] * k ) as Vec; } ) as unknown as Three;

}
/** `much`: only this share of it, about the same line. */
function turned( t: Turn | undefined, much = 1 ): Three {

	if ( ! t ) return NONE;
	const all = t.length === 4 ? null : after( about( [ 0, 0, 1 ], t[ 2 ] ), after( about( [ 0, 1, 0 ], t[ 1 ] ), about( [ 1, 0, 0 ], t[ 0 ] ) ) );
	if ( all && much === 1 ) return all;
	let line: Vec, a: number;
	if ( all ) {

		line = [ all[ 1 ][ 2 ] - all[ 2 ][ 1 ], all[ 2 ][ 0 ] - all[ 0 ][ 2 ], all[ 0 ][ 1 ] - all[ 1 ][ 0 ] ];
		a = Math.atan2( Math.hypot( ...line ), all[ 0 ][ 0 ] + all[ 1 ][ 1 ] + all[ 2 ][ 2 ] - 1 );

	} else {

		const s = t[ 3 ] < 0 ? - 1 : 1;
		line = [ s * t[ 0 ], s * t[ 1 ], s * t[ 2 ] ];
		a = 2 * Math.atan2( Math.hypot( ...line ), s * t[ 3 ] );

	}
	return Math.hypot( ...line ) < 1e-9 ? NONE : about( unit( line ), much * a );

}
/** The shortest turn from one way to another. */
function toward( a: Readonly<Vec>, b: Readonly<Vec> ): Three {

	const u = unit( a ), v = unit( b ), w = cross( u, v ), s = Math.hypot( ...w ), c = u[ 0 ] * v[ 0 ] + u[ 1 ] * v[ 1 ] + u[ 2 ] * v[ 2 ];
	return s < 1e-9 ? NONE : about( unit( w ), Math.atan2( s, c ) );

}

/** Every bone in a posture. */
export function stood( bones: Bones, posture: Posture = {} ): Map<string, Stood> {

	const gone = new Map<string, { at: Vec; turn: Three }>(), ROOT = { at: [ 0, 0, 0 ] as Vec, turn: NONE }, put = ( { at, turn }: typeof ROOT, p: Readonly<Vec> ): Vec => { const q = by( turn, p ); return [ q[ 0 ] + at[ 0 ], q[ 1 ] + at[ 1 ], q[ 2 ] + at[ 2 ] ]; };
	const found = ( name: string | undefined, whose: string ) => { const one = name === undefined ? ROOT : gone.get( name ); if ( ! one ) throw new Error( `'${ whose }' hangs from '${ name }', which is not told before it` ); return one; };
	const joint = ( name: string, bone: Bone, turn: ( on: typeof ROOT ) => Three ) => { const on = found( bone.on, name ), all = after( on.turn, turn( on ) ), here = put( on, bone.at ), back = by( all, bone.at ); gone.set( name, { turn: all, at: [ here[ 0 ] - back[ 0 ], here[ 1 ] - back[ 1 ], here[ 2 ] - back[ 2 ] ] } ); };
	for ( const name of Object.keys( posture ) ) if ( ! bones[ name ] ) throw new Error( `a posture turns '${ name }', which is no bone of it` );
	for ( const [ name, bone ] of Object.entries( bones ) ) if ( ! bone.aims ) joint( name, bone, () => bone.shares ? turned( posture[ bone.shares[ 0 ] ], bone.shares[ 1 ] ) : turned( posture[ name ] ) );
	// (what looks at another does so when all others have gone where they go)
	for ( const [ name, bone ] of Object.entries( bones ) ) if ( bone.aims ) {

		const { aims } = bone, to = put( found( aims.on, name ), aims.at );
		joint( name, bone, ( on ) => {

			const from = put( on, bone.at ), way: Vec = [ to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ], own = on.turn.map( ( v ) => v[ 0 ] * way[ 0 ] + v[ 1 ] * way[ 1 ] + v[ 2 ] * way[ 2 ] ) as Vec;
			return toward( [ aims.at[ 0 ] - bone.at[ 0 ], aims.at[ 1 ] - bone.at[ 1 ], aims.at[ 2 ] - bone.at[ 2 ] ], own );

		} );

	}
	return new Map( [ ...gone ].map( ( [ name, { at, turn } ] ) => [ name, { at, x: turn[ 0 ], y: turn[ 1 ] } ] ) );

}
