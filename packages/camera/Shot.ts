// A shot: what is looked at, what the picture of it is, what may change it and how it moves. Data only.
//
// A view from above on a group, a view over someone's shoulder, someone's own eyes and a close-up in a
// talk are all shots, and the camera (CameraSystem.ts) treats them alike: it names none of them. A new
// kind of view is a new shot (shots.ts holds the ready ones).
//
// Angles are in degrees, lengths in metres, times in seconds, places in the frame from -1 to 1.
import { clamp, type Vec3 } from './Vec.ts';

/** A number of the picture: the same at every zoom, or one for the farthest and one for the nearest,
 * going from one to the other evenly on the log of the size; `bend` over 1 keeps the farthest longer. */
export type Along = number | { far: number; near: number; bend?: number };

/** The picture's numbers at a time of the shot. Between two keys a number moves smoothly, and rests at
 * its first and its last unless the shot is `steady`; a key leaves out what it does not set. */
export interface Key { at: number; point?: number; size?: number; yaw?: number; pitch?: number; roll?: number; x?: number; y?: number; fov?: number; focus?: number; opening?: number }

export interface Shot {
	name: string;

	// ---- what is looked at
	/** which of the subjects it is shown with (0 by default) */
	of?: number;
	/** how high on it the picture is built: 0 its foot, 1 its crown */
	point: number;
	/** how far in front of it, the way it faces (m) */
	ahead?: number;

	// ---- the picture
	/** how much the frame's height holds there, in the subject's heights, or in metres */
	size: number;
	unit?: 'heights' | 'metres';
	/** the way the view looks: from the way the subject faces as the shot begins (0 looks along with it,
	 * from behind; 180 looks it in the face), or from the world's -z, counter-clockwise from above */
	yaw?: number;
	from?: 'facing' | 'world';
	/** how far down it looks */
	pitch?: Along;
	roll?: number;
	/** where the subject stands in the frame */
	x?: Along;
	y?: Along;
	/** how far toward the side its back is on the subject stands, seen from the side, so that the frame has
	 * room where it looks or goes; seen from the front or from behind it makes no difference */
	room?: number;
	/** the vertical field of view */
	fov: Along;
	/** a second subject, nearer than the first, that has a place in the frame too: the way the view looks
	 * follows from it, within the two pitches */
	beside?: { of: number; point: number; x: number; y: number; pitch?: readonly [ number, number ] };
	/** what is sharp: 0 the subject, 1 the second one, or between */
	focus?: number;
	/** how wide the lens is open (the diameter, m): 0.05 blurs what lies behind a face away, 0 (the default)
	 * leaves all of the picture sharp */
	opening?: number;
	keys?: readonly Key[];
	/** the keys' moves are under way as the shot begins and as it ends, for a cut in the middle of a move;
	 * without it they start from rest and come to rest */
	steady?: boolean;

	// ---- how it moves
	/** The camera stands instead of going with its subject: where the picture puts it as the shot begins,
	 * set up for the subject `of` (the one looked at by default), a mark on the ground for one. Its keys
	 * still move it. With `turns` it turns after its subject, which keeps its place in the frame but not
	 * its size; without, the subject goes through the picture. */
	stands?: { of?: number; turns?: boolean };
	/** The camera goes a way that was worked out before the shot (land/Flight.ts), whatever its subject does, and
	 * stays at its end. The picture is then the flight's: none of the numbers above counts. */
	way?: { at( time: number ): { position: Vec3; yaw: number; pitch: number; roll: number; fov: number } };
	/** how softly it follows the subject over the ground, up and down, and in its turns (s; without the
	 * last it does not turn with the subject) */
	follow?: { along?: number; rise?: number; turn?: number };
	/** what the player's hand may change */
	hand?: {
		/** `behind`: it begins behind its subject, unless it takes over a heading of the player's, and comes
		 * home there */
		turn?: boolean | 'behind';
		/** how far the hand may tilt it up and down from its own pitch */
		tilt?: { up: Along; down: Along };
		/** the nearest and the farthest size */
		zoom?: readonly [ number, number ];
		/** whether the hand may take it off the subject, over the ground */
		pan?: boolean;
	};
	/** what it does where something stands in the way: which kinds of solids it sees through (the page
	 * opens them), and whether it comes closer for the others or first looks from higher up */
	blocked?: { through?: number; by?: 'closer' | 'higher' };
	/** how it takes over from the shot before: at once, in so many seconds, or by a whip: the camera is
	 * thrown round from one to the other in so many seconds, and what lies between is a blur */
	arrive?: 'cut' | number | { whip: number };
	/** a hand-held camera's unrest: how far the picture wanders (a share of the frame's height) */
	sway?: number;
}

/** 0 at the farthest size a hand may set, 1 at the nearest. */
export function nearness( shot: Shot, size: number ): number {

	const zoom = shot.hand?.zoom;
	return zoom ? clamp( Math.log( zoom[ 1 ] / size ) / Math.log( zoom[ 1 ] / zoom[ 0 ] ), 0, 1 ) : 0;

}

export function valueAt( v: Along | undefined, near: number, none = 0 ): number {

	if ( v === undefined ) return none;
	if ( typeof v === 'number' ) return v;
	return v.far + ( v.near - v.far ) * near ** ( v.bend ?? 1 );

}

/**
 * A number at a time, from its keys, or `none` where no key sets it: a cubic through them whose pace at a
 * key is that of the way between its neighbours, and nothing where the number turns back, so it never
 * passes a key's value (F. N. Fritsch and J. Butland's slopes). At the ends it rests, or goes on at the
 * pace of the way there where the move is `steady`.
 */
export function keyed( keys: readonly Key[] | undefined, name: Exclude<keyof Key, 'at'>, time: number, none: number, steady = false ): number {

	const set = keys?.filter( ( k ) => k[ name ] !== undefined );
	if ( ! set?.length ) return none;
	const n = set.length, v = ( i: number ) => set[ i ][ name ]!;
	if ( time <= set[ 0 ].at ) return v( 0 );
	if ( time >= set[ n - 1 ].at ) return v( n - 1 );
	let i = 0;
	while ( time >= set[ i + 1 ].at ) i ++;
	const slope = ( j: number ) => ( v( j + 1 ) - v( j ) ) / ( set[ j + 1 ].at - set[ j ].at );
	const pace = ( j: number ) => {

		if ( j === 0 || j === n - 1 ) return steady ? slope( j === 0 ? 0 : n - 2 ) : 0;
		const a = slope( j - 1 ), b = slope( j );
		if ( a * b <= 0 ) return 0;
		const h = set[ j ].at - set[ j - 1 ].at, k = set[ j + 1 ].at - set[ j ].at, w = ( h + 2 * k ) / ( 3 * ( h + k ) );
		return a * b / ( w * b + ( 1 - w ) * a );

	};
	const h = set[ i + 1 ].at - set[ i ].at, s = ( time - set[ i ].at ) / h, p = pace( i ) * h, q = pace( i + 1 ) * h, d = v( i + 1 ) - v( i );
	return v( i ) + s * ( p + s * ( 3 * d - 2 * p - q + s * ( p + q - 2 * d ) ) );

}
