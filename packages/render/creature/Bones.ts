// A creature's bones: where each joint lies in the resting body, and where a pose carries it.
//
// The kind gives the bones of the middle and of the left side; the right ones are their mirror. In the
// resting body every bone's own axes are the body's ( left, up, forward ), so a pose is one turn a bone
// about its joint, and a bone's transform is that of its parent with the turn put on.
import { add, after, sub, turned, STILL, type Turn, type Vec } from './Vec.ts';

export interface Bone {
	name: string;
	parent?: string;
	/** its joint, and its far end */
	from: Vec;
	to: Vec;
}

export interface Skeleton {
	names: string[];
	parent: number[];
	from: Vec[];
	to: Vec[];
	/** the bone of that name on the side of `x` ( 'humerus' is 'humerus.L' or 'humerus.R' ), or the middle's */
	find: ( name: string, x?: number ) => number;
}

export function skeletonOf( bones: readonly Bone[], unit = 1 ): Skeleton {

	const names: string[] = [], parent: number[] = [], from: Vec[] = [], to: Vec[] = [];
	const aside = new Set( bones.filter( ( b ) => Math.abs( b.from[ 0 ] ) + Math.abs( b.to[ 0 ] ) > 1e-9 ).map( ( b ) => b.name ) );
	const place = new Map<string, number>();
	for ( const side of [ 0, 1, - 1 ] ) for ( const b of bones ) {

		if ( aside.has( b.name ) !== ( side !== 0 ) ) continue;
		const s = side || 1, tag = side === 0 ? '' : side > 0 ? '.L' : '.R', p = b.parent;
		place.set( b.name + tag, names.length );
		names.push( b.name + tag );
		parent.push( p === undefined ? - 1 : place.get( p + ( aside.has( p ) ? tag : '' ) )! );
		from.push( [ b.from[ 0 ] * s * unit, b.from[ 1 ] * unit, b.from[ 2 ] * unit ] );
		to.push( [ b.to[ 0 ] * s * unit, b.to[ 1 ] * unit, b.to[ 2 ] * unit ] );

	}
	if ( parent.some( ( p ) => p === undefined ) ) throw new Error( 'a bone is listed before its parent' );
	return { names, parent, from, to, find: ( name, x = 1 ) => {

		const i = place.get( name ) ?? place.get( name + ( x < 0 ? '.R' : '.L' ) );
		if ( i === undefined ) throw new Error( `no bone '${ name }'` );
		return i;

	} };

}

/** A pose: each bone's turn about its joint, where the first one's joint is carried, and what glides on its parent ( a shoulder blade ). */
export interface Pose { turns: Turn[]; move: Vec; slides?: ( Vec | null )[] }

export const restPose = ( s: Skeleton ): Pose => ( { turns: s.names.map( () => [ ...STILL ] as Turn ), move: [ 0, 0, 0 ] } );

export interface Placed { turn: Turn[]; from: Vec[] }

/** Where each bone is and how it is turned in `pose`. */
export function place( s: Skeleton, pose: Pose ): Placed {

	const turn: Turn[] = [], from: Vec[] = [];
	for ( let i = 0; i < s.names.length; i ++ ) {

		const p = s.parent[ i ];
		if ( p < 0 ) { turn.push( pose.turns[ i ] ); from.push( add( s.from[ i ], pose.move ) ); } else {

			turn.push( after( turn[ p ], pose.turns[ i ] ) );
			const slide = pose.slides?.[ i ], off = sub( s.from[ i ], s.from[ p ] );
			from.push( add( from[ p ], turned( turn[ p ], slide ? add( off, slide ) : off ) ) );

		}

	}
	return { turn, from };

}

/** Where a point of the resting body is carried by bone `i`. */
export const carried = ( s: Skeleton, at: Placed, i: number, v: Readonly<Vec> ): Vec => add( at.from[ i ], turned( at.turn[ i ], sub( v, s.from[ i ] ) ) );

/** Each bone's 3 × 4 matrix from the resting body to the pose, rows one after another. `swell`: what hangs on a bone, wider and deeper by these shares. */
export function matricesOf( s: Skeleton, at: Placed, swell?: ( [ number, number ] | null )[], out = new Float32Array( s.names.length * 12 ) ) {

	for ( let i = 0; i < s.names.length; i ++ ) {

		const q = at.turn[ i ], w = swell?.[ i ], x = turned( q, [ 1 + ( w?.[ 0 ] ?? 0 ), 0, 0 ] ), y = turned( q, [ 0, 1 + ( w?.[ 1 ] ?? 0 ), 0 ] ), z = turned( q, [ 0, 0, 1 ] ), f = s.from[ i ], t = at.from[ i ];
		for ( let r = 0; r < 3; r ++ ) out.set( [ x[ r ], y[ r ], z[ r ], t[ r ] - x[ r ] * f[ 0 ] - y[ r ] * f[ 1 ] - z[ r ] * f[ 2 ] ], i * 12 + r * 4 );

	}
	return out;

}

