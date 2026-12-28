// Things of light that stand in the air: the sheet that shuts a gate, the shell over a garden, the cords that hold up a
// floor, the thin rays that fall through a ring ( making/Light.ts ). Like any thing they stand where a post of a
// skeleton does and are as high as it is long; what they are made of is one of the materials that are nothing but light.
import { type LightSheet, type Structure, type MadeVec as Vec, growLight, rimmed } from '../../../packages/render/making.ts';
import type { Post } from '../../../packages/render/building.ts';
import { X, from } from './Laying.ts';

export type Shine = { as: 'light'; look: LightSheet; /** how much of it there is where it is thinnest, against 1 at its brightest */ even: number } & (
	/** a sheet in a frame, so wide against its height, its head round if `arched`, brighter over `rim` metres at its edges; `belly`: how far its middle stands out, metres */
	| { of: 'curtain'; wide: number; rim: number; arched?: boolean; belly?: number }
	/** a round one that stands in a hoop: its foot is the post's, its width the post's length */
	| { of: 'disc'; rim: number }
	/** a shell on the ground, so wide as said against its height; `open`: the share of its height, from the top, that is not there; brighter over `rim` of its height at its foot */
	| { of: 'shell'; radius: number; open?: number; rim: number }
	/** a round of threads, open above and below, so wide against its height at its foot and at its head; it fades toward `fades` of its height at both ends */
	| { of: 'round'; radius: readonly [ foot: number, head: number ]; fades: number }
	/** cords round a middle, so many, at so much of the height from it, each so thick, metres */
	| { of: 'cords'; count: number; radius: number; thick: number }
);

/** Puts one up on a post: its foot, its head, and the way its right hand is. */
export function lit( s: Structure, name: string, { foot, head, way = X }: Post, n: Shine ): void {

	const d: Vec = [ head[ 0 ] - foot[ 0 ], head[ 1 ] - foot[ 1 ], head[ 2 ] - foot[ 2 ] ], high = Math.round( Math.hypot( ...d ) * 100 ) / 100, up = d.map( ( v ) => v / Math.hypot( ...d ) ) as Vec, t = way[ 0 ] * up[ 0 ] + way[ 1 ] * up[ 1 ] + way[ 2 ] * up[ 2 ], e = from( way, up, - t ), l = Math.hypot( ...e ), side = e.map( ( v ) => v / l ) as Vec, { look, even } = n;
	const part = ( long: number, laid: ( u: number, v: number ) => Vec, share: ( u: number, v: number ) => number, tall = high ) => s.place( s.kind( name, [ high ], 1, ( mesh, seed ) => growLight( mesh, look, [ long, tall ], laid, share, seed ), n ), foot, side, up );
	switch ( n.of ) {

		case 'curtain': {

			const wide = n.wide * high, half = wide / 2, spring = n.arched ? high - half : high, belly = n.belly ?? 0;
			part( wide, ( u, v ) => [ u - half, high - v, belly * ( 1 - ( ( u - half ) / half ) ** 2 ) * Math.sin( Math.PI * v / high ) ], ( u, v ) => {

				const x = u - half, y = high - v;
				return rimmed( [ ...n.arched && y > spring ? [ half - Math.hypot( x, y - spring ) ] : [ half + x, half - x ], ...n.arched ? [] : [ high - y ], 0.7 * y ], n.rim, 1 / even, even );

			} );
			return;

		}
		case 'disc': { const r = high / 2; part( 2 * Math.PI * r, ( u, v ) => [ v * Math.sin( u / r ), r + v * Math.cos( u / r ), 0 ], ( _, v ) => rimmed( [ r - v ], n.rim, 1 / even, even ), r ); return; }
		case 'shell': {

			const radius = n.radius * high, from0 = Math.acos( 1 - ( n.open ?? 0 ) ), long = 2 * Math.PI * radius, tall = Math.PI / 2 * ( radius + high ) / 2;
			part( long, ( u, v ) => { const a = u / radius, b = from0 + v / tall * ( Math.PI / 2 - from0 ); return [ radius * Math.sin( b ) * Math.sin( a ), high * Math.cos( b ), radius * Math.sin( b ) * Math.cos( a ) ]; }, ( _, v ) => even + ( 1 - even ) * Math.exp( - ( 1 - v / tall ) / n.rim ), tall );
			return;

		}
		case 'round': {

			const [ a0, b0 ] = n.radius, mid = ( a0 + b0 ) / 2 * high;
			part( 2 * Math.PI * mid, ( u, v ) => { const a = u / mid, r = high * ( b0 + ( a0 - b0 ) * v / high ); return [ r * Math.sin( a ), high - v, r * Math.cos( a ) ]; }, ( _, v ) => { const t_ = v / high, e_ = Math.min( t_, 1 - t_ ) / Math.max( 1e-6, n.fades ); return even + ( 1 - even ) * Math.min( 1, e_ ) ** 1.5; } );
			return;

		}
		case 'cords': for ( let k = 0; k < n.count; k ++ ) {

			const a = 2 * Math.PI * ( k + 0.5 ) / n.count, r = n.count > 1 ? n.radius * high : 0, at = from( from( foot, side, r * Math.sin( a ) ), [ side[ 1 ] * up[ 2 ] - side[ 2 ] * up[ 1 ], side[ 2 ] * up[ 0 ] - side[ 0 ] * up[ 2 ], side[ 0 ] * up[ 1 ] - side[ 1 ] * up[ 0 ] ], r * Math.cos( a ) ), round = 2 * Math.PI * n.thick;
			s.place( s.kind( name, [ high ], 2, ( mesh, seed ) => growLight( mesh, { ...look, fine: Math.min( look.fine, round / 8 ) }, [ round, high ], ( u, v ) => [ n.thick * Math.sin( u / n.thick ), high - v, n.thick * Math.cos( u / n.thick ) ], ( _, v ) => even + ( 1 - even ) * Math.min( 1, Math.min( v, high - v ) / ( 0.12 * high ) ), seed ), n ), at, side, up );

		}

	}

}
