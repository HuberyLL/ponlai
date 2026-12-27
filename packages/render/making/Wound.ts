// What is wound round something: a cord that lashes a stone to its haft, a thread that keeps a string from fraying, a
// thong round a grip.
//
// A winding is a few passes, each so many times round at so far along: close beside one another it is a whipping, and
// tilted, over here and under there, it is the cross of a lashing, which holds what stands across the haft. Each pass
// begins on the face of whatever is there ( Felt.ts ), and a cord is then pulled tight over it ( Tie.ts ).
import { type Vec, cross, mix, squareTo, unit } from '../vegetation/grown/Axis.ts';
import type { Felt } from './Felt.ts';

/** Some turns of a winding. */
export interface Pass {
	/** how far along the line it is wound about its first turn lies, metres, and how far each lies from the last, below 0 the other way: 0 one over another */
	at: number;
	step: number;
	turns: number;
	/** how far along each turn swings to either side of that on its way round, metres: at `up` it lies so much further, opposite so much less */
	lean?: number;
}

export interface Winding {
	/** the line it goes round, and the side its first turn begins on */
	from: Vec;
	to: Vec;
	up: Vec;
	passes: readonly Pass[];
	/** how far from the line anything can lie and still be wound in, metres: what is further off is left out of it. Without it all that is there is wound */
	within?: number;
	/** how much of its first end lies under the turns, along the line, and how much of the last stands off, metres */
	tucked?: number;
	tail?: number;
}

/** Where a winding begins to be pulled tight: its places, one after another, each on the face it is wound on, with the way out of that. `thick`: how thick what is wound is, metres. */
export function woundOn( felt: Felt, n: Winding, thick: number ): { at: Vec[]; out: Vec[] } {

	const t = unit( [ n.to[ 0 ] - n.from[ 0 ], n.to[ 1 ] - n.from[ 1 ], n.to[ 2 ] - n.from[ 2 ] ] ), up = squareTo( n.up, t ), side = cross( t, up ), ROUND = 48, far = n.within ?? 1.2 * Math.hypot( ...felt.high.map( ( v, a ) => v - felt.low[ a ] ) );
	const places: Array<{ s: number; angle: number; layer: number }> = [];
	n.passes.forEach( ( { at, step, turns, lean = 0 }, layer ) => {

		const last = places[ places.length - 1 ], start = last ? last.angle + 2 * Math.PI / ROUND : 0, near = ( angle: number ) => Math.abs( at + lean * Math.cos( angle ) - last.s );
		let from = start;
		// (it goes over into a pass that is tilted another way where that comes nearest: at once, or half way round. So it never climbs over what stands across the middle)
		if ( last && near( start + Math.PI ) < near( start ) ) {

			from += Math.PI;
			for ( let i = 0; i < ROUND / 2; i ++ ) places.push( { s: mix( last.s, at + lean * Math.cos( from ), ( i + 1 ) / ( ROUND / 2 + 1 ) ), angle: start + 2 * Math.PI * i / ROUND, layer } );

		}
		for ( let i = 0; i < Math.round( turns * ROUND ); i ++ ) { const angle = from + 2 * Math.PI * i / ROUND; places.push( { s: at + step * i / ROUND + lean * Math.cos( angle ), angle, layer } ); }

	} );
	// (and never with a kink)
	const W = ROUND / 12, eased = places.map( ( _, i ) => {

		let s = 0, all = 0;
		for ( let k = - W; k <= W; k ++ ) {

			const w = 1 - Math.abs( k ) / ( W + 1 );
			s += w * places[ Math.max( 0, Math.min( places.length - 1, i + k ) ) ].s;
			all += w;

		}
		return s / all;

	} );
	const at: Vec[] = [], out: Vec[] = [], put = ( s: number, angle: number, over: number ) => {

		const c = Math.cos( angle ), d = Math.sin( angle ), o = [ 0, 1, 2 ].map( ( a ) => up[ a ] * c + side[ a ] * d ) as Vec, foot = [ 0, 1, 2 ].map( ( a ) => n.from[ a ] + t[ a ] * s ) as Vec;
		const hit = felt.met( [ foot[ 0 ] + o[ 0 ] * far, foot[ 1 ] + o[ 1 ] * far, foot[ 2 ] + o[ 2 ] * far ], [ - o[ 0 ], - o[ 1 ], - o[ 2 ] ], far ), r = ( hit === null ? 0 : far - hit ) + 0.5 * thick + over;
		at.push( [ foot[ 0 ] + o[ 0 ] * r, foot[ 1 ] + o[ 1 ] * r, foot[ 2 ] + o[ 2 ] * r ] );
		out.push( o );

	}, first = Math.sign( n.passes[ 0 ].step ) || 1;
	if ( n.tucked ) for ( let i = 0; i < 12; i ++ ) put( n.passes[ 0 ].at + first * n.tucked * ( 1 - i / 12 ), - 0.02 * ( 12 - i ), 0 );
	eased.forEach( ( s, i ) => {

		const { angle, layer } = places[ i ], covers = n.tucked && first * ( s - n.passes[ 0 ].at ) < n.tucked && Math.cos( angle ) > 0.9 ? 1 : 0;
		put( s, angle, 0.7 * thick * ( layer + covers ) );

	} );
	if ( n.tail ) {

		const l = at.length - 1, on = unit( [ 0, 1, 2 ].map( ( a ) => at[ l ][ a ] - at[ l - 1 ][ a ] ) as Vec ), o = out[ l ];
		for ( let i = 1; i <= 8; i ++ ) {

			const f = i / 8, s = n.tail * f;
			at.push( [ 0, 1, 2 ].map( ( a ) => at[ l ][ a ] + on[ a ] * s + o[ a ] * s * mix( 0.1, 0.45, f ) + t[ a ] * first * 0.4 * s * f ) as Vec );
			out.push( o );

		}

	}
	return { at, out };

}
