// The two ways in which most of a building's skin is laid, whatever it is laid with.
//
// In rows: pieces that overlap run up a roof's side one after the other, each on the back of the one below,
// row beside row, until the side ends; the last of a row is cut. Tiles of every land, shingles, slates.
//
// Along a line: pieces end to end, layer over layer: a ridge, a hip, the board at an eave, the boards over the
// rafters, a coping, a cornice.
//
// Neither knows what a piece is. It asks for one, so long, and puts it where it belongs.
import { type Vec, along, cross, squareTo, unit } from '../../vegetation/grown/Axis.ts';
import type { Structure } from '../Build.ts';
import { type Over, type Side, levelOn, reachAt, rowOn, tipOf } from './Roof.ts';

/** A line of places that can be asked by its length: where it is so far along, and which way it goes from there to so much further. */
export interface Track { long: number; at: ( s: number ) => Vec; way: ( s: number, on: number ) => Vec }
export function trackOf( line: readonly Vec[] ): Track {

	const far = [ 0 ];
	for ( let i = 1; i < line.length; i ++ ) far.push( far[ i - 1 ] + Math.hypot( line[ i ][ 0 ] - line[ i - 1 ][ 0 ], line[ i ][ 1 ] - line[ i - 1 ][ 1 ], line[ i ][ 2 ] - line[ i - 1 ][ 2 ] ) );
	const long = far[ far.length - 1 ], at = ( s: number ): Vec => {

		let i = 0;
		while ( i < line.length - 2 && far[ i + 1 ] < s ) i ++;
		const t = ( s - far[ i ] ) / Math.max( 1e-9, far[ i + 1 ] - far[ i ] ), [ a, b ] = [ line[ i ], line[ i + 1 ] ];
		return [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ];

	};
	return { long, at, way: ( s, on ) => { const [ a, b ] = [ at( s ), at( s + on ) ]; return unit( [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ] ); } };

}

/** How far a piece lies off its place, by chance: along its row, beside it, out of it, metres; turned beside its row and about it, radians; older or younger. */
export type Loose = readonly [ on: number, beside: number, out: number, askew: number, rolled: number, older: number ];

export interface Lap {
	/** one of the pieces: whole, or cut so long; `k`: which one of its row, 0 at the eave */
	unit: ( cut: number | null, k: number ) => number;
	/** how long one is, and how much of it the next leaves bare */
	long: number;
	shown: number;
	/** where in the breadth of a row it lies: 0 on the row's own line, 0.5 half way to the next; how much further every other course */
	beside?: number;
	shift?: number;
	/** how far its foot hangs out past the eave's line */
	hangs: number;
	/** how high over the bed, how much less steep than the bed, radians; its upper side down */
	over: number;
	tilt?: number;
	turned?: boolean;
	/** it lies along the eave, by its middle, and not up the row */
	across?: boolean;
	loose: Loose;
	/** no more than so many to a row; no nearer to its end than this, metres */
	count?: number;
	short?: number;
	step?: number;
}

/** Covers a side with rows about `apart` from one another, over a bed that lies `bed` over the rafters'. */
export function lapped( s: Structure, side: Side, { apart, bed, laps, middle = 0 }: { apart: number; bed: Over; laps: readonly Lap[]; /** 0: a row's line lies on the side's middle, 0.5: beside it */ middle?: 0 | 0.5 } ): void {

	const { rng } = s, jog = ( k: number ) => k * ( rng() - 0.5 ) * 2, tip = tipOf( side ), far = [ reachAt( side, 0, tip ), reachAt( side, 1, tip ) ], e = 0.02;
	for ( const lap of laps ) {

		const { beside = 0, shift = 0, turned = false, across: lies = false, tilt = 0, loose, count = Infinity, short = 0.03 } = lap;
		for ( let i = Math.ceil( ( - far[ 0 ] ) / apart - beside - middle ); ( i + beside + middle ) * apart < far[ 1 ]; i ++ ) for ( const odd of shift ? [ 0, 1 ] : [ 0 ] ) {

			const a = ( i + beside + middle + odd * shift ) * apart, line = trackOf( rowOn( side, a, bed ) ), aside = [ trackOf( rowOn( side, a - e, bed ) ), trackOf( rowOn( side, a + e, bed ) ) ], own = jog( loose[ 1 ] );
			for ( let k = odd; k < count; k += shift ? 2 : 1 ) {

				// (what lies high over a slope lies further out than its foot: it goes on so much longer to end where the others do)
				const from = k * lap.shown - lap.hangs, left = line.long - from + lap.over * line.way( line.long - 0.1, 0.1 )[ 1 ];
				if ( left < short ) break;
				const cut = left < lap.long ? left : null, on = Math.min( lap.long, Math.max( left, 0.02 ) ), way = line.way( from, on ), [ l, r ] = aside.map( ( t ) => t.at( Math.min( Math.max( 0, from + on / 2 ), t.long ) ) );
				// (across, as the bed lies there: near a corner that sweeps up it winds)
				const across = unit( squareTo( [ r[ 0 ] - l[ 0 ], r[ 1 ] - l[ 1 ], r[ 2 ] - l[ 2 ] ], way ) ), out = cross( across, way ), x = unit( along( along( way, out, - Math.tan( tilt ) ), across, jog( loose[ 3 ] ) ) );
				const place = along( along( line.at( from + jog( loose[ 0 ] ) ), out, lap.over + jog( loose[ 2 ] ) ), across, own + jog( loose[ 1 ] ) ), y = along( out, across, jog( loose[ 4 ] ) );
				s.place( lap.unit( cut, k ), place, lies ? along( across, way, jog( loose[ 3 ] ) ) : x, turned ? [ - y[ 0 ], - y[ 1 ], - y[ 2 ] ] : y, { older: jog( loose[ 5 ] ), step: lap.step } );

			}

		}

	}

}

export interface Layer {
	/** a piece so long; whether it is the first, and whether the last */
	unit: ( long: number, first: boolean, last: boolean ) => number;
	/** how long one is as a rule. `whole`: all have that length and the last is cut; otherwise they come out alike */
	long: number;
	whole?: boolean;
	/** how high over the line, and how far beside it, to the right of the way it goes */
	over: number;
	beside?: number;
	/** how far from the line's beginning and from its end it stays; less than 0: how far it goes past */
	from?: number;
	to?: number;
	/** its own place is its middle, or its beginning */
	centred?: boolean;
	/** the first begins somewhere within its length, so that joints of two layers do not meet */
	stagger?: boolean;
	loose?: Loose;
	step?: number;
}

/** Lays pieces along a line; `up`: which way their upper side looks. */
export function strung( s: Structure, points: readonly Vec[], up: Vec | ( ( s: number ) => Vec ), layers: readonly Layer[] ): void {

	const line = trackOf( points ), { rng } = s, jog = ( k: number ) => k * ( rng() - 0.5 ) * 2;
	for ( const { unit: piece, long, whole = false, over, beside = 0, from = 0, to = 0, centred = true, stagger = false, loose = [ 0.001, 0.001, 0.0008, 0.002, 0.004, 0.1 ], step } of layers ) {

		const all = line.long - from - to;
		if ( all < 0.03 ) continue;
		const cuts = [ 0 ], each = whole ? long : all / Math.max( 1, Math.round( all / long ) );
		if ( stagger ) cuts.push( ( 0.3 + 0.7 * rng() ) * Math.min( long, all ) );
		while ( cuts[ cuts.length - 1 ] + ( stagger ? long : each ) < all - 0.03 ) cuts.push( cuts[ cuts.length - 1 ] + ( stagger ? long : each ) );
		cuts.push( all );
		for ( let i = 0; i + 1 < cuts.length; i ++ ) {

			const a = from + cuts[ i ], l = cuts[ i + 1 ] - cuts[ i ];
			if ( l < 0.02 ) continue;
			const way = line.way( a, l ), y = squareTo( typeof up === 'function' ? up( a + l / 2 ) : up, way ), right = cross( way, y ), at = line.at( a ), end = line.at( a + l ), foot: Vec = centred ? [ ( at[ 0 ] + end[ 0 ] ) / 2, ( at[ 1 ] + end[ 1 ] ) / 2, ( at[ 2 ] + end[ 2 ] ) / 2 ] : at;
			s.place( piece( l, i === 0, i + 2 === cuts.length ), along( along( along( foot, y, over + jog( loose[ 2 ] ) ), right, beside + jog( loose[ 1 ] ) ), way, jog( loose[ 0 ] ) ), along( along( way, right, jog( loose[ 3 ] ) ), y, 0.4 * jog( loose[ 3 ] ) ), along( y, right, jog( loose[ 4 ] ) ), { older: jog( loose[ 5 ] ), step } );

		}

	}

}

/** The boards over the rafters, or battens: lines right across a side, each `every` further in, with their pieces along them. */
export function crossed( s: Structure, side: Side, { from, to, every, bed }: { from: number; to: number; every: number; bed: Over }, layer: Layer ): void {

	const n = Math.max( 1, Math.round( ( to - from ) / every ) );
	for ( let k = 0; k < n; k ++ ) {

		const d = from + ( to - from ) * ( k + 0.5 ) / n;
		if ( reachAt( side, 0, d ) + reachAt( side, 1, d ) < 0.06 ) continue;
		const line = levelOn( side, d, bed, 0.1 ), [ below, above ] = [ d - 0.05, d + 0.05 ].map( ( q ) => trackOf( levelOn( side, q, bed, 0.1 ) ) );
		// (out of the bed: between the way across and the way in)
		strung( s, line, ( u ) => { const t = trackOf( line ), p = below.at( u * below.long / t.long ), q = above.at( u * above.long / t.long ), w = t.way( Math.max( 0, u - 0.02 ), 0.04 ); return cross( w, unit( [ q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ], q[ 2 ] - p[ 2 ] ] ) ); }, [ layer ] );

	}

}
