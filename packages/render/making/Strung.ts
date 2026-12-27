// The shape a bow takes: a stave that a string bends.
//
// It is reckoned and not drawn. Every place of a limb is bent by the string's pull times how far that place lies from
// the string, and gives way as its width and the third power of its thickness allow. So a stave that is as thick at its
// tips as in its middle bends beside the grip, one that is thinned toward the tips bends all along, and the force it
// takes comes out of the same numbers. The bow stands along x with its back, the side away from the archer, toward y.
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { Point } from './Drawing.ts';

export interface Stave {
	/** from tip to tip along it, metres, and how long the grip is that does not bend */
	long: number;
	grip: number;
	/** how wide and how thick a limb is, metres, at shares of the way from the middle to its tip */
	wide: readonly Point[];
	thick: readonly Point[];
	/** how it is bent before it is strung, radians on a metre, at shares of that way: above 0 away from the archer */
	rests?: readonly Point[];
	/** how stiff its wood is along the grain, pascals: ash and elm 1e10, yew somewhat less */
	stiff: number;
	/** how far from the grip the string stands when it is strung, metres; and how far when it is drawn. None: it is unstrung */
	braced?: number;
	drawn?: number;
	/** where the string is hooked on, a share of the way to the tip */
	nock: number;
}

export interface Bent {
	/** A place of it, so far along x from the middle, metres, before it was bent. */
	at: ( x: number ) => { p: Vec; along: Vec; up: Vec };
	/** how wide and thick it is there */
	size: ( x: number ) => readonly [ wide: number, thick: number ];
	/** where the string goes: one nock, the hand if it is drawn, the other nock; none where it is unstrung */
	string: Vec[];
	/** the force that holds it there, newtons: the string's pull, and that of the hand */
	pull: number;
	draw: number;
}

const read = ( list: readonly Point[] | undefined, f: number ): number => {

	if ( ! list?.length ) return 0;
	let i = 0;
	while ( i < list.length - 2 && list[ i + 1 ][ 0 ] < f ) i ++;
	const [ a, b ] = [ list[ i ], list[ Math.min( list.length - 1, i + 1 ) ] ], t = Math.max( 0, Math.min( 1, ( f - a[ 0 ] ) / ( b[ 0 ] - a[ 0 ] || 1 ) ) );
	return a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t * t * ( 3 - 2 * t );

};

/** The stave as its string bends it. */
export function strung( n: Stave ): Bent {

	const M = 240, half = n.long / 2, ds = half / M, X = new Float64Array( M + 1 ), Y = new Float64Array( M + 1 ), A = new Float64Array( M + 1 ), nock = Math.round( n.nock * M );
	const stands = ( i: number ) => i * ds < n.grip / 2, give = Float64Array.from( { length: M + 1 }, ( _, i ) => stands( i ) ? 0 : 12 / ( n.stiff * read( n.wide, i / M ) * read( n.thick, i / M ) ** 3 ) ), rest = Float64Array.from( { length: M + 1 }, ( _, i ) => stands( i ) ? 0 : read( n.rests, i / M ) );
	// A limb is followed from its nock inward, seen from the string: there nothing bends it yet, and further in all that does is the pull times how far it has gone from the string. Two things are not known, the angle it leaves the string at and the pull. They are found so that the grip lies as it must.
	const U = new Float64Array( M + 1 ), V = new Float64Array( M + 1 ), W = new Float64Array( M + 1 );
	const follow = ( leaves: number, pull: number ) => {

		let u = 0, v = 0, w = leaves;
		for ( let i = nock; i >= 0; i -- ) {

			U[ i ] = u;
			V[ i ] = v;
			W[ i ] = w;
			const turned = w + 0.5 * ds * ( rest[ i ] - pull * v * give[ i ] );
			u += ds * Math.cos( turned );
			v += ds * Math.sin( turned );
			w += ds * ( rest[ i ] - pull * ( v - 0.5 * ds * Math.sin( turned ) ) * give[ i ] );

		}

	};
	const between = ( low: number, high: number, more: ( x: number ) => boolean ): number => {

		for ( let i = 0; i < 44; i ++ ) { const m = ( low + high ) / 2; if ( more( m ) ) low = m; else high = m; }
		return ( low + high ) / 2;

	}, belly = read( n.thick, 0 ) / 2;
	let pull = 0, draw = 0, hand: number | null = null, string: Vec[] = [];
	/** Finds it: `square` says how far the grip is still turned from where it must be, `off` how far the string is from it. */
	const found = ( square: () => number, off: () => number, wanted: number ) => {

		// (the least pull that does it: a greater one would bend the limb to and fro)
		const least = ( leaves: number ): number => {

			let t = 1;
			for ( ; t < 1e5; t *= 1.06 ) { follow( leaves, t ); if ( square() <= 0 ) break; }
			return between( t / 1.06, t, ( p ) => { follow( leaves, p ); return square() > 0; } );

		};
		const leaves = between( 0.001, 1.5, ( a ) => { follow( a, least( a ) ); return off() < wanted; } );
		pull = least( leaves );
		follow( leaves, pull );

	};
	if ( n.braced !== undefined ) {

		found( () => W[ 0 ], () => V[ 0 ], n.braced + belly );
		const long = U[ 0 ];
		if ( n.drawn ) {

			hand = n.drawn + belly;
			// (the hand is square before the grip)
			found( () => - ( ( long - U[ 0 ] ) * Math.cos( W[ 0 ] ) - V[ 0 ] * Math.sin( W[ 0 ] ) ), () => Math.hypot( long - U[ 0 ], V[ 0 ] ), hand );
			draw = 2 * pull * Math.abs( Math.sin( W[ 0 ] ) );

		}
		const c = Math.cos( W[ 0 ] ), d = Math.sin( W[ 0 ] );
		for ( let i = 0; i <= nock; i ++ ) {

			const u = U[ 0 ] - U[ i ], v = V[ 0 ] - V[ i ];
			X[ i ] = u * c + v * d;
			Y[ i ] = u * d - v * c;
			A[ i ] = W[ 0 ] - W[ i ];

		}
		string = [ [ - X[ nock ], Y[ nock ], 0 ], ...hand === null ? [] : [ [ 0, - hand, 0 ] as Vec ], [ X[ nock ], Y[ nock ], 0 ] ];

	}
	for ( let i = string.length ? nock : 0; i < M; i ++ ) {

		// (what is beyond the nock, or not strung at all, lies as it was made)
		A[ i + 1 ] = A[ i ] + ds * rest[ i ];
		X[ i + 1 ] = X[ i ] + ds * Math.cos( A[ i ] );
		Y[ i + 1 ] = Y[ i ] + ds * Math.sin( A[ i ] );

	}
	const at = ( x: number ) => {

		const u = Math.min( M - 1e-6, Math.abs( x ) / ds ), i = Math.floor( u ), f = u - i, s = x < 0 ? - 1 : 1, over = Math.max( 0, Math.abs( x ) - half ), a = A[ i ] + ( A[ i + 1 ] - A[ i ] ) * f, c = Math.cos( a ), d = Math.sin( a );
		return { p: [ s * ( X[ i ] + ( X[ i + 1 ] - X[ i ] ) * f + over * c ), Y[ i ] + ( Y[ i + 1 ] - Y[ i ] ) * f + over * d, 0 ] as Vec, along: [ c, s * d, 0 ] as Vec, up: [ - s * d, c, 0 ] as Vec };

	};
	return { at, size: ( x ) => [ read( n.wide, Math.abs( x ) / half ), read( n.thick, Math.abs( x ) / half ) ], string, pull, draw };

}
