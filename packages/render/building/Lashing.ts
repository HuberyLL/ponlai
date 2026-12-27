// Lashings: a rope round two logs that cross, or round a beam and the post under it.
//
// A lashing is laid out as a hand would wind it: so many turns over one corner, so many over the
// other, a few round between the logs to draw them tight, its ends left standing. Then it is pulled
// taut (Tie.ts), and where it comes to lie is the rope's own affair: the logs' real skins, knots and
// all, and the turns already there decide it.
import { type Rng, mulberry32, noise3 } from '../util/noise.ts';
import { type Vec, along, cross, dot, gauss, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Grown, Mark, Skin } from './Log.ts';
import { type LaidRope, layRope } from './Rope.ts';
import { type Solid, layLine, roundOf } from './Tie.ts';

export interface Lashing {
	rope: LaidRope;
	/** turns over each of the two diagonals, and round between the logs afterwards */
	turns: number;
	round: number;
	/** how far its two ends stand off, metres */
	ends: number;
	/** how far from the crossing the turns lie on the logs before they are drawn in, metres */
	spread: number;
}

/** A log as it stands: its foot, the way it runs, its upper side, and where its skin lies. */
export interface Standing { at: Vec; way: Vec; up: Vec; length: number; grown: Grown }

/** How far a log's middle stands from the straight line of its way at a place along it: up, and to the side. */
function bentAt( { length, grown: { axis } }: Standing, s: number ): readonly [ number, number ] {

	const u = Math.max( 0, Math.min( 1, s / length ) ) * axis.steps, i = Math.min( axis.steps - 1, Math.floor( u ) ), a = axis.p[ i ], b = axis.p[ i + 1 ];
	return [ mix( a[ 1 ], b[ 1 ], u - i ), mix( a[ 2 ], b[ 2 ], u - i ) ];

}

/** The place a share of the way from one to the other. */
export const between = ( a: Readonly<Vec>, b: Readonly<Vec>, u: number ): Vec => [ mix( a[ 0 ], b[ 0 ], u ), mix( a[ 1 ], b[ 1 ], u ), mix( a[ 2 ], b[ 2 ], u ) ];

/** A place on a log's middle, `s` metres from its foot. */
export function middleOf( log: Standing, s: number ): Vec {

	const t = unit( log.way ), up = squareTo( log.up, t ), [ y, z ] = bentAt( log, s );
	return along( along( along( log.at, t, s ), up, y ), cross( t, up ), z );

}

/** Where two logs that cross come nearest to one another: the place on each one's middle. However crooked they are, that is where they are tied. */
export function crossingOf( one: Standing, two: Standing ): [ Vec, Vec ] {

	const way = [ unit( one.way ), unit( two.way ) ], on = ( log: Standing, t: Vec, p: Vec ) => middleOf( log, dot( [ p[ 0 ] - log.at[ 0 ], p[ 1 ] - log.at[ 1 ], p[ 2 ] - log.at[ 2 ] ], t ) );
	let p = one.at, q = two.at;
	// (each step lands as much nearer as the two are near to square)
	for ( let k = 0; k < 6; k ++ ) {

		p = on( one, way[ 0 ], q );
		q = on( two, way[ 1 ], p );

	}
	return [ p, q ];

}

/** What a rope feels of a log between two places along it. */
export function feel( log: Standing, from: number, to: number ): Solid {

	return roundOf( log.at, log.way, squareTo( log.up, unit( log.way ) ), Math.max( 0, from ), Math.min( log.length, to ), ( s ) => bentAt( log, s ), log.grown.skin, [ from <= 0, to >= log.length ] );

}

/** The marks a rope leaves in a log it was drawn round, and fainter ones on either side, where it lay before it was tied anew. */
export function marksIn( log: Standing, rope: readonly Vec[], thick: number ): Mark[] {

	const t = unit( log.way ), up = squareTo( log.up, t ), side = cross( t, up ), out: Mark[] = [];
	for ( const p of rope ) {

		const d: Vec = [ p[ 0 ] - log.at[ 0 ], p[ 1 ] - log.at[ 1 ], p[ 2 ] - log.at[ 2 ] ], s = dot( d, t );
		if ( s < 0 || s > log.length ) continue;
		const [ y, z ] = bentAt( log, s ), a = dot( d, up ) - y, b = dot( d, side ) - z, angle = Math.atan2( b, a );
		if ( Math.hypot( a, b ) - log.grown.skin( s, angle ) > 0.7 * thick ) continue;
		out.push( { s, angle, wide: 0.75 * thick, deep: 0.13 * thick, dark: 0.75 } );
		for ( const side of [ - 1.5, 1.4 ] ) out.push( { s: s + side * thick, angle, wide: 0.6 * thick, deep: 0.11 * thick, dark: 0.55 } );

	}
	return out;

}

/** A log so even that a rope finds the same skin wherever it is tied: for ties that are grown once and used at every crossing of their kind. */
export function evenLog( at: Vec, way: Vec, up: Vec, length: number, radius: number ): Solid {

	const skin: Skin = () => radius;
	return roundOf( at, way, up, 0, length, () => [ 0, 0 ], skin );

}

/** Turns of a rope as one line: each group is a closed way gone round so many times, `at( angle, turn )` with the turn growing evenly from 0. */
interface Group { turns: number; at: ( angle: number, turn: number ) => Vec }

function wound( groups: readonly Group[] ): Vec[] {

	const line: Vec[] = [];
	for ( const { turns, at } of groups ) {

		const steps = Math.ceil( turns * 36 );
		for ( let k = 0; k <= steps; k ++ ) line.push( at( k / 36 * 2 * Math.PI, k / 36 ) );

	}
	return line;

}

/** Ties two round things that cross at the origin, one lying on the other: the lower along x with its top at the height 0, the upper toward `over`, its underside at 0. `solids` is what the rope feels of them. Returns the rope's line. */
export function tieCrossing( mesh: GrownMesh, tie: Lashing, solids: readonly Solid[], lower: number, upper: number, over: Readonly<Vec>, seed: number ): Vec[] {

	const rng = mulberry32( seed ), own = rng() * 100, d = tie.rope.thick, x: Vec = [ 1, 0, 0 ], one = unit( [ over[ 0 ] + x[ 0 ], 0, over[ 2 ] + x[ 2 ] ] ), two = unit( [ over[ 0 ] - x[ 0 ], 0, over[ 2 ] - x[ 2 ] ] ), wide = Math.max( lower, upper ) + tie.spread;
	/** round both, in the upright plane of `a`, each turn beside the last toward `b` */
	const slanting = ( a: Vec, b: Vec, start: number ): Group => ( { turns: tie.turns, at: ( angle, turn ) => {

		// (a loop with full corners, so that it starts outside the wood everywhere)
		const c = Math.cos( angle + start ), s = Math.sin( angle + start ), full = 1 / Math.max( Math.abs( c ), Math.abs( s ) ) ** 0.6, y = s * full, beside = ( turn - tie.turns / 2 ) * d * 1.02 + 1.5 * d * noise3( turn * 1.1, start, own );
		return [ a[ 0 ] * c * full * wide + b[ 0 ] * beside, y > 0 ? y * ( 2 * upper + d ) : y * ( 2 * lower + d ), a[ 2 ] * c * full * wide + b[ 2 ] * beside ];

	} } );
	const groups = [ slanting( one, two, - 0.5 * Math.PI ), slanting( two, one, - 0.5 * Math.PI ) ];
	if ( tie.round > 0 ) groups.push( { turns: tie.round, at: ( angle, turn ) => [ Math.cos( angle ) * wide * 1.3, ( turn - tie.round / 2 ) * d, Math.sin( angle ) * wide * 1.3 ] } );
	return draw( mesh, tie, wound( groups ), solids, rng );

}

/** Ties a beam to the post it lies on: the beam along x with its middle at the origin, the post under it, along -y. */
export function tieHead( mesh: GrownMesh, tie: Lashing, solids: readonly Solid[], beam: number, post: number, seed: number ): Vec[] {

	const rng = mulberry32( seed ), own = rng() * 100, d = tie.rope.thick, low = beam + 2.4 * post;
	/** over the beam on one side of the post and round the post's other side */
	const slanting = ( side: 1 | - 1 ): Group => ( { turns: tie.turns, at: ( angle, turn ) => {

		const out = post + tie.spread + ( turn + 1.3 * noise3( turn * 1.1, side, own ) ) * d * 1.03, down = low + ( turn - tie.turns / 2 + 1.5 * noise3( turn * 0.9, side + 5, own ) ) * d * 1.03, c = Math.cos( angle ), s = Math.sin( angle ), t = 0.5 + 0.5 * Math.max( - 1, Math.min( 1, 1.5 * c ) );
		// (at the angle 0 it lies on the beam, at half a turn round the post's far side; before and behind it crosses the post)
		const depth = mix( post, beam, t ) + 0.012;
		return [ side * mix( - post - 0.01, out, t ), mix( - down, beam + 0.01, t ), side * depth * Math.max( - 1, Math.min( 1, 1.5 * s ) ) ];

	} } );
	const groups = [ slanting( 1 ), slanting( - 1 ) ];
	if ( tie.round > 0 ) groups.push( { turns: tie.round, at: ( angle, turn ) => [ ( post + 1.6 * d + 0.006 ) * Math.sin( angle ), - beam - 0.55 * post - turn * d * 1.05, ( post + 1.6 * d + 0.006 ) * Math.cos( angle ) ] } );
	return draw( mesh, tie, wound( groups ), solids, rng );

}

/** Ties two round things that lie side by side along x, one on the other: the lower with its top at the height 0, the upper with its underside there. The rope goes round both, turn beside turn. */
export function tieBeside( mesh: GrownMesh, tie: Lashing, solids: readonly Solid[], lower: number, upper: number, seed: number ): Vec[] {

	const rng = mulberry32( seed ), own = rng() * 100, d = tie.rope.thick, turns = 2 * tie.turns + tie.round, wide = Math.max( lower, upper ) + tie.spread;
	return draw( mesh, tie, wound( [ { turns, at: ( angle, turn ) => { const s = Math.sin( angle ); return [ ( turn - turns / 2 ) * d * 1.04 + 0.6 * d * noise3( turn * 1.1, own, 3.1 ), s > 0 ? s * ( 2 * upper + d ) : s * ( 2 * lower + d ), wide * Math.cos( angle ) ]; } } ] ), solids, rng );

}

/** Pulls the line taut, its two ends drawn away from the logs, and lays the rope in it. Returns where it came to lie. */
function draw( mesh: GrownMesh, tie: Lashing, line: Vec[], solids: readonly Solid[], rng: Rng ): Vec[] {

	const d = tie.rope.thick, n = line.length, middle = line.reduce( ( a, p ) => along( a, p, 1 / n ), [ 0, 0, 0 ] as Vec );
	const away = ( p: Vec, q: Vec ): Vec => {

		const on = unit( [ p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ] ), out = unit( [ p[ 0 ] - middle[ 0 ], p[ 1 ] - middle[ 1 ], p[ 2 ] - middle[ 2 ] ] );
		return unit( [ on[ 0 ] + 0.9 * out[ 0 ], on[ 1 ] + 0.9 * out[ 1 ], on[ 2 ] + 0.9 * out[ 2 ] ] );

	};
	const first = away( line[ 0 ], line[ 1 ] ), last = away( line[ n - 1 ], line[ n - 2 ] ), PULL = 0.09;
	const taut = layLine( [ along( line[ 0 ], first, PULL ), ...line, along( line[ n - 1 ], last, PULL ) ], { solids, thick: d, pressed: 0.12, taut: 0.5, stiff: 0, grip: 0.6, rounds: 260 } );
	// (its ends were pulled straight; let go, they bend down by their own weight and curl the way they were wound)
	const slack = ( from: Vec, before: Vec ): Vec[] => {

		const on = unit( [ from[ 0 ] - before[ 0 ], from[ 1 ] - before[ 1 ], from[ 2 ] - before[ 2 ] ] ), t = unit( [ on[ 0 ], Math.min( on[ 1 ], 0.25 ), on[ 2 ] ] ), side = unit( cross( t, [ 0, 1, 0 ] ) ), long = tie.ends * vary( rng, 0.3 ), curl = gauss( rng ) * 0.3, N = Math.max( 4, Math.round( long / ( 0.34 * d ) ) );
		return Array.from( { length: N }, ( _, k ): Vec => {

			const s = ( k + 1 ) / N * long, u = s / 0.1;
			return along( along( along( from, t, s * ( 1 - 0.18 * u ) ), side, curl * s * u * 0.5 ), [ 0, 1, 0 ], - 0.62 * s * u );

		} );

	};
	// where the pulled end leaves the last thing it bears on: some way in from the end that was held
	const free = Math.round( PULL * 0.55 / ( 0.34 * d ) ), core = taut.slice( free, taut.length - free );
	layRope( mesh, tie.rope, [ ...slack( core[ 0 ], core[ 3 ] ).reverse(), ...core, ...slack( core[ core.length - 1 ], core[ core.length - 4 ] ) ], Math.floor( rng() * 4294967296 ) );
	return core;

}
