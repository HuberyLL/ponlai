// Sparks in the water by night: living specks, each too small to be seen, that flash blue where the
// water about them is stirred ( sea sparkle, Noctiluca ).
//
// They hang in the water in loose clouds and give no light of themselves. What passes through leaves
// a wake that widens and dies down; a speck flashes once as the wake reaches it, and fades. So the
// whole is a function of who passed, where and when, and of now: nothing is kept from one moment to
// the next, and with nobody passing the water is dark.
import { type Rng, mulberry32, noise3 } from '../util/noise.ts';
import { type Vec, mix } from '../vegetation/grown/Axis.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import { Colony, LIKE_SKIN } from './Colony.ts';
import { edgeOf } from './Shade.ts';

export interface Sparks {
	surface: string;
	/** how many hang in a cubic metre in the middle of a cloud; how far across a cloud is, metres, and what share of the water the clouds take */
	per: number;
	clump: number;
	share: number;
	/** how wide one looks when it is lit, metres */
	size: Span;
	/** how wide the wake is at first, against what made it; how fast it widens, metres a second; how many times as wide it is when it is spent; and how far its eddies throw its edge about, as a share of its first width */
	wake: number;
	widens: number;
	spent: number;
	eddies: number;
	/** how long a flash takes to fall to a third, seconds; what share of the specks answer; and how much later than the wake some of them do, seconds */
	fades: Span;
	answer: number;
	late: number;
}

/** Something that passes through the water in a straight line: from where to where, when it set out and how long it took, seconds, and how thick it is, metres. */
export interface Stir { from: Vec; to: Vec; since: number; took: number; radius: number }

export interface Speck { at: Vec; size: number; own: number }

/** The specks of a box of water. */
export function strewSparks( t: Sparks, low: Readonly<Vec>, high: Readonly<Vec>, seed: number ): Speck[] {

	const rng: Rng = mulberry32( seed ), n = rng() * 90, edge = edgeOf( t.share ), out: Speck[] = [], wide = high.map( ( v, k ) => v - low[ k ] );
	for ( let k = Math.round( t.per * wide[ 0 ] * wide[ 1 ] * wide[ 2 ] ); k > 0; k -- ) {

		const at = low.map( ( v, i ) => v + rng() * wide[ i ] ) as Vec, own = rng(), size = mix( t.size[ 0 ], t.size[ 1 ], rng() ** 2 );
		if ( noise3( at[ 0 ] / t.clump + n, at[ 1 ] / t.clump, at[ 2 ] / t.clump ) + 0.2 * ( rng() - 0.5 ) > edge ) out.push( { at, size, own } );

	}
	return out;

}

/** How bright a speck is `now`, 0 to 1. */
export function flash( t: Sparks, speck: Readonly<Speck>, stirs: readonly Stir[], now: number ): number {

	// (its own number says whether it answers, how late, and how long it glows)
	const answers = speck.own * 7.13 % 1, late = t.late * ( speck.own * 23.7 % 1 ) ** 2, fades = mix( t.fades[ 0 ], t.fades[ 1 ], speck.own * 71.9 % 1 );
	if ( answers > t.answer ) return 0;
	let light = 0;
	const [ x, y, z ] = speck.at;
	for ( const { from, to, since, took, radius } of stirs ) {

		const first = radius * t.wake, w = 0.5 / first, throws = first * t.eddies, d = to.map( ( v, k ) => v - from[ k ] ), p = [ x - from[ 0 ], y - from[ 1 ], z - from[ 2 ] ], long2 = d[ 0 ] ** 2 + d[ 1 ] ** 2 + d[ 2 ] ** 2 || 1e-9;
		const along = () => Math.max( 0, Math.min( 1, ( p[ 0 ] * d[ 0 ] + p[ 1 ] * d[ 1 ] + p[ 2 ] * d[ 2 ] ) / long2 ) ), away = ( u: number ) => Math.hypot( p[ 0 ] - u * d[ 0 ], p[ 1 ] - u * d[ 1 ], p[ 2 ] - u * d[ 2 ] );
		// (no eddy brings the wake to a speck so far off)
		if ( away( along() ) > t.spent * first + 1.8 * throws ) continue;
		// (a wake is no tube: its eddies carry some of the water far out and leave some of it still)
		p[ 0 ] += throws * noise3( x * w, y * w, z * w + 5 );
		p[ 1 ] += throws * noise3( x * w + 9, y * w, z * w );
		p[ 2 ] += throws * noise3( x * w, y * w + 7, z * w );
		const u = along(), off = away( u ), ago = now - since - u * took - Math.max( 0, off - first ) / t.widens - late;
		if ( ago < 0 || off > t.spent * first ) continue;
		light = Math.max( light, Math.exp( - ago / fades ) * ( 1 - ( off / ( t.spent * first ) ) ** 2 ) ** 2 );

	}
	return light;

}

/** One speck: eight faces are enough for what is never more than a pixel or two wide. */
function addSpeck( mesh: GrownMesh, surface: string ): void {

	const out = mesh.surface( surface );
	for ( let k = 0; k < 6; k ++ ) {

		const n: Vec = [ 0, 0, 0 ];
		n[ k >> 1 ] = k % 2 === 0 ? 1 : - 1;
		out.vertex( [ n[ 0 ] / 2, n[ 1 ] / 2, n[ 2 ] / 2 ], n, 0, 0, [ LIKE_SKIN, 1, 0, 0 ], 0, 0, 0 );

	}
	for ( let k = 0; k < 8; k ++ ) {

		const x = k & 1, y = 2 + ( k >> 1 & 1 ), z = 4 + ( k >> 2 ), odd = ( ( k & 1 ) + ( k >> 1 & 1 ) + ( k >> 2 ) ) % 2;
		out.index.push( x, odd ? z : y, odd ? y : z );

	}

}

/** The specks that are lit now, as a colony of its own, for a picture. */
export function growSparks( t: Sparks, low: Readonly<Vec>, high: Readonly<Vec>, stirs: readonly Stir[], now: number, seed: number ): Colony {

	const colony = new Colony(), [ kind ] = colony.kindsOf( t, 1, ( mesh ) => addSpeck( mesh, t.surface ) );
	for ( const speck of strewSparks( t, low, high, seed ) ) {

		const light = flash( t, speck, stirs, now );
		if ( light > 0.02 ) colony.place( speck.at, [ 1, 0, 0 ], [ 0, 1, 0 ], speck.size, kind, [ LIKE_SKIN, light, 0, speck.own ] );

	}
	return colony;

}
