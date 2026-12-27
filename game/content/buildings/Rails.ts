// What keeps one from falling, along any line: over a landing, round the edge of a floor, up a stair. The line is
// that of the feet, and may turn and climb as it likes; posts stand at its turns and as often between them as they
// have to, the rail goes over them with a mitre at every turn, and between two posts there are bars, more rails,
// a sheet or glass.
//
// On a slope what stands stays upright and what lies goes along with it.
import type { Structure, MadeVec as Vec } from '../../../packages/render/making.ts';
import type { Rail } from '../../../packages/render/building.ts';
import { type Fitting, type Member, drawn, drawnAlong, fitted } from './Drawn.ts';
import { type CoatedTimber, Y, jog, timber } from './Laying.ts';
import { type Glazing, glazed } from './Panes.ts';

export interface RailKit {
	/** `every`: no two further apart than this; `sunk`: how far a post goes down past the line, into a step or behind the edge it is held by; `aside`: how far out of the line it stands ( to the right of its way ) */
	posts?: { member?: Member; timber?: CoatedTimber; every: number; sunk?: number; aside?: number; foot?: Fitting; head?: Fitting; /** how far under the rail it ends */ under?: number };
	/** along the top, its 0 as high as the rail is said to be; a wooden one is laid there on its back */
	top?: Member;
	hand?: CoatedTimber;
	/** more of them at these heights over the line */
	lines?: { member: Member; at: readonly number[]; aside?: number };
	/** upright between two posts: how far apart at most, from how high, and how far under the rail they end */
	bars?: { member?: Member; timber?: CoatedTimber; apart: number; from: number; under: number; aside?: number };
	/** wires or laths that cross aslant between two posts, so far apart: a woven fence, a trellis */
	lattice?: { member: Member; apart: number; from: number; under: number; aside?: number };
	/** a sheet or a plate between two posts, its section as high as it is; and glass */
	panel?: { member: Member; aside?: number };
	glass?: Glazing & { from: number; under: number; gap: number; aside?: number };
	/** how long a piece of the rail along the top is, and the joint between two */
	most?: number;
	joint?: number;
}
const mixed = ( a: Vec, b: Vec, t: number, up = 0 ): Vec => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t + up, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ];

export function railed( s: Structure, { line: said, high }: Pick<Rail, 'line' | 'high'>, { posts, top, hand, lines, bars, lattice, panel, glass, most = 6, joint }: RailKit ): void {

	const line = said.filter( ( p, k ) => ! k || Math.hypot( p[ 0 ] - said[ k - 1 ][ 0 ], p[ 1 ] - said[ k - 1 ][ 1 ], p[ 2 ] - said[ k - 1 ][ 2 ] ) > 0.02 ), n = line.length - 1, ring = n > 2 && Math.hypot( line[ n ][ 0 ] - line[ 0 ][ 0 ], line[ n ][ 1 ] - line[ 0 ][ 1 ], line[ n ][ 2 ] - line[ 0 ][ 2 ] ) < 0.03;
	if ( n < 1 ) return;
	const raised = ( up: number ): Vec[] => ( ring ? line.slice( 0, - 1 ) : line ).map( ( [ x, y, z ] ) => [ x, y + up, z ] );
	if ( top ) drawnAlong( s, 'rail', top, raised( high ), { closed: ring, most, joint } );
	for ( const h of lines?.at ?? [] ) drawnAlong( s, 'line', lines!.member, raised( h ), { closed: ring, most: 6 } );
	for ( let i = 0; i < n; i ++ ) {

		const [ a, b ] = [ line[ i ], line[ i + 1 ] ], flat = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), long = Math.hypot( flat, b[ 1 ] - a[ 1 ] );
		if ( flat < 0.03 ) continue;
		const d: Vec = [ ( b[ 0 ] - a[ 0 ] ) / flat, 0, ( b[ 2 ] - a[ 2 ] ) / flat ], out: Vec = [ - d[ 2 ], 0, d[ 0 ] ], lean = ( b[ 1 ] - a[ 1 ] ) / flat, bays = Math.max( 1, Math.ceil( flat / ( posts?.every ?? 1e9 ) - 1e-6 ) ), at = ( t: number, up: number, aside = 0 ): Vec => { const p = mixed( a, b, t, up ); return [ p[ 0 ] + out[ 0 ] * aside, p[ 1 ], p[ 2 ] + out[ 2 ] * aside ]; };
		// ( two legs share the post at the turn between them; the last leg has its own at the end )
		if ( posts ) for ( let k = 0; k < bays + ( i === n - 1 && ! ring ? 1 : 0 ); k ++ ) {

			const { member, timber: wood, sunk = 0, aside = 0, foot, head, under = 0 } = posts, t = k / bays, low = at( t, - sunk, aside ), up = at( t, high - under, aside );
			if ( member ) drawn( s, 'post', member, low, up, out );
			if ( wood ) { const l = up[ 1 ] - low[ 1 ]; s.place( timber( s, 'post', wood, 6, Math.round( l * 100 ) / 100 ), [ low[ 0 ], ( low[ 1 ] + up[ 1 ] ) / 2, low[ 2 ] ], Y, out, { older: jog( s, 0.1 ) } ); }
			if ( foot ) fitted( s, 'foot', foot, low, d, Y );
			if ( head ) fitted( s, 'head', head, up, d, Y );

		}
		if ( hand ) { const l = Math.round( long * 100 ) / 100; s.place( timber( s, 'hand rail', hand, 4, l ), at( 0.5, high - hand.size[ 1 ] / 2 ), [ d[ 0 ], lean, d[ 2 ] ], Y, { older: jog( s, 0.1 ) } ); }
		for ( let k = 0; k < bays; k ++ ) {

			const wide = flat / bays, t = ( u: number ) => ( k + u / wide ) / bays;
			if ( bars ) {

				const m = Math.max( 1, Math.ceil( wide / bars.apart - 1e-6 ) );
				for ( let j = posts || k ? 1 : 0; j < m + ( posts ? 0 : 1 ); j ++ ) {

					const low = at( t( wide * j / m ), bars.from, bars.aside ), up = at( t( wide * j / m ), high - bars.under, bars.aside );
					if ( bars.member ) drawn( s, 'bar', bars.member, low, up, out );
					else if ( bars.timber ) s.place( timber( s, 'bar', bars.timber, 8, Math.round( ( up[ 1 ] - low[ 1 ] ) * 100 ) / 100 ), [ low[ 0 ], ( low[ 1 ] + up[ 1 ] ) / 2, low[ 2 ] ], Y, out, { older: jog( s, 0.12 ) } );

				}

			}
			if ( lattice ) {

				const { member, apart, from, under, aside = 0 } = lattice, h = high - under - from, step = apart * Math.SQRT2;
				for ( const e of [ 1, - 1 ] ) for ( let u = - h + step / 2; u < wide; u += step ) {

					// ( it comes up at u and is cut off by the posts on both sides )
					const lo = Math.max( 0, u ), hi = Math.min( wide, u + h ), place = ( v: number ) => at( t( e > 0 ? v : wide - v ), from + v - u, aside + 0.0012 * e );
					if ( hi - lo > 0.03 ) drawn( s, 'wire', member, place( lo ), place( hi ), out, { variants: 2 } );

				}

			}
			if ( panel ) drawn( s, 'panel', panel.member, at( t( 0.02 ), 0, panel.aside ), at( t( wide - 0.02 ), 0, panel.aside ), out, { cuts: [ [ 0, lean ], [ 0, lean ] ] } );
			if ( glass ) { const { from, under, gap, aside = 0 } = glass; glazed( s, glass, [ at( t( gap ), from, aside ), at( t( wide - gap ), from, aside ), at( t( wide - gap ), high - under, aside ), at( t( gap ), high - under, aside ) ] ); }

		}

	}

}
