// What stands in a plant by the hundred: a few different ones are grown, and placed again and again.
//
// What its own weight bends is grown at several slopes, and turned only about the upright and by
// the rest to the nearest of them: it hangs down wherever it stands.
import { mulberry32, type Rng } from '../../util/noise.ts';
import { type Vec, cross, dot, gauss, mix, squareTo, turn, unit } from './Axis.ts';
import type { Bearing } from './Blade.ts';
import type { GrownMesh } from './GrownMesh.ts';
import { type Member, type Span, addAny } from './Ring.ts';

/** How many different ones there are, and what they differ in. */
export interface Few {
	count: number;
	age: Span;
	/** how their ages pass from the first's to the last's: above 1, most are like the first */
	aging?: number;
	warmth?: Span;
}

const UP: Vec = [ 0, 1, 0 ];
/** the slopes that what hangs is grown at lie this far apart, radians */
const SLOPE = Math.PI / 6;

/** Whether its own weight bends any part of it. */
function hangs( member: Member ): boolean {

	if ( member.kind === 'cluster' ) return member.rings.some( hangs );
	if ( member.kind === 'ring' ) return hangs( member.member );
	if ( ( member.bend?.weight ?? 0 ) !== 0 ) return true;
	return member.kind === 'shoot' && ( ( member.member !== undefined && member.count > 0 && hangs( member.member ) ) || ( typeof member.terminal === 'object' && hangs( member.terminal ) ) );

}

/** One of the few of `member`, placed once more. (What it bears must not repeat in turn: a kind is written whole.) */
export function placeOneOf( mesh: GrownMesh, member: Member, few: Few, foot: Readonly<Vec>, dir: Vec, bearing: Bearing, rng: Rng ): void {

	const { count } = few, one = Math.floor( rng() * count ), level = hangs( member ) ? Math.round( Math.asin( Math.max( - 1, Math.min( 1, dir[ 1 ] ) ) ) / SLOPE ) : 0;
	const kind = mesh.repeats.kind( member, ( level + 3 ) * count + one, ( grown ) => {

		const own = mulberry32( Math.imul( ( level + 3 ) * 256 + one + 1, 0x9E3779B1 ) >>> 0 );
		addAny( grown, member, [ 0, 0, 0 ], [ Math.cos( level * SLOPE ), Math.sin( level * SLOPE ), 0 ], UP, {
			age: mix( few.age[ 0 ], few.age[ 1 ], ( ( one + 0.5 ) / count ) ** ( few.aging ?? 1 ) ), lightness: 1, warmth: mix( few.warmth?.[ 0 ] ?? 0, few.warmth?.[ 1 ] ?? 0, own() ), reach: 0, phase: own(), size: 1, broad: 1,
		}, own );

	} );
	if ( ! hangs( member ) ) {

		mesh.repeats.place( foot, dir, turn( squareTo( UP, dir ), dir, gauss( rng ) * 0.5 ), bearing.size, kind, bearing.reach, bearing.lightness );
		return;

	}
	const heading = Math.abs( level ) < 3 ? Math.atan2( dir[ 2 ], dir[ 0 ] ) : rng() * 6.283, x: Vec = [ Math.cos( heading ), 0, Math.sin( heading ) ];
	const grown: Vec = [ x[ 0 ] * Math.cos( level * SLOPE ), Math.sin( level * SLOPE ), x[ 2 ] * Math.cos( level * SLOPE ) ], about = cross( grown, dir ), s = Math.hypot( ...about ), rest = Math.atan2( s, dot( grown, dir ) );
	const lean = ( v: Vec ) => s > 1e-6 ? turn( v, unit( about ), rest ) : v;
	mesh.repeats.place( foot, lean( x ), lean( UP ), bearing.size, kind, bearing.reach, bearing.lightness );

}
