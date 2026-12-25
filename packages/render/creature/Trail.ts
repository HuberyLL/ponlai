// What a creature trails: a tail, a crest, a fin's hem. Every link leans back to where it hangs at rest
// from the one before it, and is left behind when that one moves. Stepped at a fixed rate, so the same
// motion always gives the same tail.
import type { Placed, Pose, Skeleton } from './Bones.ts';
import { add, after, back, dot, slerp, STILL, sub, times, turnAbout, turnBetween, turned, unit, type Turn, type Vec } from './Vec.ts';

export interface Trail {
	/** its links from the root out */
	bones: string[];
	/** how fast a link swings back, times a second, at the root and at the tip; and how soon that dies out ( 1: without a swing back ) */
	swing: [ number, number ];
	damp: number;
	/** how much a jolt of its root throws it, 0 to 1 */
	weight: number;
	/** how it hangs, and how it stands once it is spread from its fellows; without, as the resting body has it */
	hang?: Held;
	fan?: Held;
	/** how much later than the first of them it does what the motion asks, seconds */
	late?: number;
	/** a slow swing of its own that runs down it: how far, lifted and to the left, degrees; how often a second; where in the swing it begins, in turns ( its fellow on the other side swings in its own time ) */
	sway?: { far: [ number, number ]; often: number; from: number };
	/** there is one on either side */
	both?: boolean;
}

/** Which way its root points and which way its tip, in the body's axes; `mid`: what it sweeps through between them, where that is not the shortest way. */
export interface Held { way: Vec; tip: Vec; mid?: Vec }

/** Turn at the root and bend over the rest: lifted, then to the left, in that order: root's lift, bend's lift, root's turn, bend's turn. Degrees. */
export type Carried = [ number, number, number, number ];

/** What a motion asks of a creature's trails: how all are carried, and how far they are spread from one another. */
export interface Carriage { trail: Carried; fan: number }

const DEG = Math.PI / 180;

/** The root's turn is made by its first links together, as a tail's is: how much of it is done at each. */
const ROOT = [ 0.5, 0.8, 1 ];

/** Each link's turn from rest against the one before it. */
function heldBy( trail: Trail, rest: Vec, n: number, side: number ): ( how: Carriage, t: number ) => Turn[] {

	const done = ( k: number ) => n < 6 ? 1 : ROOT[ k ] ?? 1, sway = trail.sway;
	// (against the bone it grows from: the root's turn, then the bend toward the tip)
	const turns = ( h: Held | undefined ) => Array.from( { length: n }, ( _, k ): Turn => {

		if ( ! h ) return [ ...STILL ];
		const way = unit( h.way ), tip = unit( h.tip ), t = k / Math.max( 1, n - 1 ), s = 1 - t;
		const bend = h.mid ? turnBetween( way, unit( add( add( times( way, s * s ), unit( h.mid ), 2 * s * t ), tip, t * t ) ) ) : slerp( STILL, turnBetween( way, tip ), t );
		return after( bend, slerp( STILL, turnBetween( rest, way ), done( k ) ) );

	} );
	const hung = turns( trail.hang ), spread = trail.fan ? turns( trail.fan ) : hung;
	return ( how, t ) => {

		const at = hung.map( ( h, k ) => slerp( h, spread[ k ], how.fan ) ), low = 1 - how.fan, [ up, bendUp, left, bendLeft ] = how.trail;
		return at.map( ( q, k ) => {

			// (once it is spread it is no longer carried as the gait would)
			const root = done( k ) - ( k ? done( k - 1 ) : 0 ), along = k ? 1 / ( n - 1 ) : 0;
			let lift = ( root * up + along * bendUp ) * low, aside = ( root * left + along * bendLeft ) * low;
			if ( sway ) { const s = Math.sin( 2 * Math.PI * ( sway.often * t + sway.from + ( side < 0 ? 0.37 : 0 ) - 0.6 * k / n ) ) * 2 * ( k + 1 ) / ( n * ( n + 1 ) ); lift += sway.far[ 0 ] * s; aside += sway.far[ 1 ] * s; }
			return after( k ? after( back( at[ k - 1 ] ), q ) : q, after( turnAbout( [ 0, 1, 0 ], - aside * DEG ), turnAbout( [ 1, 0, 0 ], lift * DEG ) ) );

		} );

	};

}

/** Steps a trail along a motion. Call it at an even rate; it puts its links' turns into the pose. */
export function trailOf( s: Skeleton, trail: Trail, side = 1 ) {

	const links = trail.bones.map( ( b ) => s.find( b, side ) ), n = links.length, rest = links.map( ( i ) => unit( sub( s.to[ i ], s.from[ i ] ) ) ), long = links.map( ( i ) => Math.hypot( ...sub( s.to[ i ], s.from[ i ] ) ) );
	const holds = heldBy( trail, [ rest[ 0 ][ 0 ] * side, rest[ 0 ][ 1 ], rest[ 0 ][ 2 ] ], n, side );
	let way: Vec[] | null = null;
	const speed: Vec[] = links.map( () => [ 0, 0, 0 ] ), was: ( Vec | null )[] = links.map( () => null ), before: Vec[] = links.map( () => [ 0, 0, 0 ] );
	return ( pose: Pose, at: Placed, how: Carriage, t: number, dt: number ) => {

		const held = holds( how, t );
		let turn = at.turn[ s.parent[ links[ 0 ] ] ], from = at.from[ links[ 0 ] ];
		const fresh = ! way;
		way ??= rest.map( ( r ) => r );
		for ( let k = 0; k < n; k ++ ) {

			// (the numbers are the left one's: its fellow's turns are their mirror)
			const [ x, y, z, w1 ] = held[ k ], hung = after( turn, [ x, y * side, z * side, w1 ] ), goal = turned( hung, rest[ k ] );
			if ( fresh ) way[ k ] = goal; else {

				// (the joint's own jolt, as the link feels it)
				const v = was[ k ] ? times( sub( from, was[ k ]! ), 1 / dt ) : before[ k ], jolt = times( sub( v, before[ k ] ), 1 / dt );
				before[ k ] = v;
				const f = 2 * Math.PI * ( trail.swing[ 0 ] + ( trail.swing[ 1 ] - trail.swing[ 0 ] ) * k / Math.max( 1, n - 1 ) ), pull = f * f, drag = 2 * trail.damp * f;
				let a = add( times( sub( goal, way[ k ] ), pull ), speed[ k ], - drag );
				const thrown = add( jolt, way[ k ], - dot( jolt, way[ k ] ) ), most = 0.6 * pull * long[ k ], big = Math.hypot( ...thrown );
				a = add( a, thrown, - trail.weight / long[ k ] * Math.min( 1, most / ( big + 1e-9 ) ) );
				speed[ k ] = add( speed[ k ], a, dt );
				speed[ k ] = add( speed[ k ], way[ k ], - dot( speed[ k ], way[ k ] ) );
				way[ k ] = unit( add( way[ k ], speed[ k ], dt ) );

			}
			was[ k ] = from;
			const w = after( turnBetween( goal, way[ k ] ), hung ), i = links[ k ];
			pose.turns[ i ] = after( back( turn ), w );
			at.turn[ i ] = w; at.from[ i ] = from;
			turn = w;
			if ( k < n - 1 ) from = add( from, turned( w, sub( s.from[ links[ k + 1 ] ], s.from[ i ] ) ) );

		}

	};

}
