// What a creature does besides going somewhere: how it holds itself at a few set times, and a smooth
// passage between them. What a time leaves out goes on from the times that name it, so an ear flicks
// while the neck is still turning.
import type { Skeleton } from './Bones.ts';
import { around, type Round } from './Gait.ts';
import type { Bearing, Build, Span, Stance } from './Stance.ts';
import { throughout, type Vec } from './Vec.ts';

/** A foot, moved from where it rests ( outward, up, ahead ), the pitch of its long bone and of the toes, the way it heads, and the blade's swing and lift. Degrees. */
export interface Step { at?: Vec; slope?: number; toes?: number; yaw?: number; blade?: number; lift?: number }

/** A posture, by what differs from rest, or from the gait it goes with. Angles in degrees: nose down, to the left, left side up. */
export interface Hold {
	/** the hips' joint, moved */
	move?: Vec;
	hips?: Vec;
	shoulders?: Vec;
	neck?: Vec;
	head?: Vec;
	/** each leg's left foot, then its right one, the hind legs' first */
	feet?: ( Step | null )[];
	/** the left ear's turn back and tilt out, and the right one's */
	ears?: [ number, number, number, number ];
	jaw?: number;
	/** the eyes' way against the head's: to the left, down */
	gaze?: [ number, number ];
	/** 0 open, 1 shut */
	lids?: number;
	/** what it trails: its turn at the root and its bend over the rest, lifted, then to the left */
	trail?: [ number, number, number, number ];
	/** how far the trails are spread from one another, 1 as the kind says */
	fan?: number;
	/** both wings: 0 folded to 1 open; then degrees: lifted, the hand still more, drawn back, the front edge up */
	wings?: [ number, number, number, number, number ];
	/** so many wing-beats a second, and how strong they are, 0 to 1 */
	beat?: [ number, number ];
	/** the feathers of the tail: lifted, to the left, degrees; how wide they are spread, 1 as they rest */
	tail?: [ number, number, number ];
}

export interface Act {
	seconds: number;
	/** ends as it began, and may go round */
	loop?: boolean;
	/** goes on while the creature walks, by this gait's name */
	gait?: string;
	/** seconds, and how it holds itself then */
	keys: [ number, Hold ][];
}

type Track = ( t: number ) => number[];
const DEG = Math.PI / 180;
const step = ( f: Step | null | undefined ) => f ? [ ...( f.at ?? [ 0, 0, 0 ] ), f.slope ?? 0, f.toes ?? 0, f.yaw ?? 0, f.blade ?? 0, f.lift ?? 0 ] : [ 0, 0, 0, 0, 0, 0, 0, 0 ];

/** Each named part's numbers over the act's time. */
export function tracksOf( act: Act ): Partial<Record<string, Track>> {

	const flat = act.keys.map( ( [ t, h ] ) => {

		const { feet, jaw, lids, fan, ...rest } = h, out: Record<string, number[]> = { ...rest };
		if ( jaw !== undefined ) out.jaw = [ jaw ];
		if ( lids !== undefined ) out.lids = [ lids ];
		if ( fan !== undefined ) out.fan = [ fan ];
		feet?.forEach( ( f, i ) => { out[ `foot${ i }` ] = step( f ); } );
		return { t, out };

	} );
	return Object.fromEntries( [ ...new Set( flat.flatMap( ( f ) => Object.keys( f.out ) ) ) ].map( ( name ) => {

		const on = flat.filter( ( f ) => name in f.out ), curves = on[ 0 ].out[ name ].map( ( _, i ) => {

			if ( on.length === 1 ) return () => on[ 0 ].out[ name ][ i ];
			if ( act.loop ) { const c = around( on.map( ( f ) => [ f.t / act.seconds, f.out[ name ][ i ] ] ) as Round ); return ( t: number ) => c( t / act.seconds ); }
			// (it starts and ends at rest: the first and the last value are held)
			const at = on.map( ( f ) => f.t ), v = on.map( ( f ) => f.out[ name ][ i ] );
			return throughout( [ at[ 0 ] - 1e3, ...at, at[ at.length - 1 ] + 1e3 ], [ v[ 0 ], ...v, v[ v.length - 1 ] ] );

		} );
		return [ name, ( t: number ) => curves.map( ( c ) => c( t ) ) ];

	} ) );

}

/** The creature standing as it rests. */
export function resting( s: Skeleton, build: Build ): Stance {

	const still = (): Bearing => ( { pitch: 0, yaw: 0, roll: 0 } );
	return { at: [ ...s.from[ s.find( build.trunk[ 0 ] ) ] ], hips: still(), shoulders: still(), neck: still(), head: still(), feet: build.legs.flatMap( ( l ) => [ 1, - 1 ].map( ( side ) => ( { at: [ ...s.from[ s.find( l.toes, side ) ] ] as Vec, yaw: 0, slope: 0, toes: 0 } ) ) ) };

}

const spanned = ( [ open, lift, tip, sweep, twist ]: number[] ): Span => ( { open, lift: lift * DEG, tip: tip * DEG, sweep: sweep * DEG, twist: twist * DEG } );

/** Puts what the tracks say at `t` onto a stance. */
export function held( stance: Stance, tracks: Partial<Record<string, Track>>, t: number ): Stance {

	const turn = ( b: Bearing, v: number[] | undefined ): Bearing => v ? { pitch: b.pitch + v[ 0 ] * DEG, yaw: b.yaw + v[ 1 ] * DEG, roll: b.roll + v[ 2 ] * DEG } : b, on = ( name: string ) => tracks[ name ]?.( t );
	const move = on( 'move' ), ears = on( 'ears' ), gaze = on( 'gaze' ), wings = on( 'wings' ), tail = on( 'tail' );
	return {
		...stance,
		at: move ? [ stance.at[ 0 ] + move[ 0 ], stance.at[ 1 ] + move[ 1 ], stance.at[ 2 ] + move[ 2 ] ] : stance.at,
		hips: turn( stance.hips, on( 'hips' ) ), shoulders: turn( stance.shoulders, on( 'shoulders' ) ), neck: turn( stance.neck, on( 'neck' ) ), head: turn( stance.head, on( 'head' ) ),
		feet: stance.feet.map( ( f, i ) => {

			const v = on( `foot${ i }` );
			return v ? { ...f, at: [ f.at[ 0 ] + v[ 0 ] * ( i % 2 ? - 1 : 1 ), f.at[ 1 ] + v[ 1 ], f.at[ 2 ] + v[ 2 ] ], slope: f.slope + v[ 3 ] * DEG, toes: f.toes + v[ 4 ] * DEG, yaw: f.yaw + v[ 5 ] * DEG * ( i % 2 ? - 1 : 1 ), blade: ( f.blade ?? 0 ) + v[ 6 ] * DEG, lift: ( f.lift ?? 0 ) + v[ 7 ] } : f;

		} ),
		...( ears && { ears: [ [ ears[ 0 ] * DEG, ears[ 1 ] * DEG ], [ ears[ 2 ] * DEG, ears[ 3 ] * DEG ] ] } ),
		...( gaze && { gaze: [ gaze[ 0 ] * DEG, gaze[ 1 ] * DEG ] } ),
		...( tracks.jaw && { jaw: on( 'jaw' )![ 0 ] * DEG } ), ...( tracks.lids && { lids: on( 'lids' )![ 0 ] } ),
		...( wings && { wings: [ spanned( wings ), spanned( wings ) ] } ), ...( tail && { tail: [ - tail[ 0 ] * DEG, tail[ 1 ] * DEG, tail[ 2 ] ] } ),
	};

}
