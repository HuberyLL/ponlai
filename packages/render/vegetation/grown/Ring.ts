// Leaves round one point, in the order they unfolded: the young ones upright in the middle, the
// old ones laid out and hanging at the outside, the dead ones under them.
//
// A fern's clump, a tree fern's crown, a perched rosette and a tuft of grass are all rings; what
// differs is their numbers. Each leaf stands a golden angle on from the one before it.
import { mulberry32, type Rng } from '../../util/noise.ts';
import { type Vec, GOLDEN, along, cross, gauss, mix, squareTo, unit, vary } from './Axis.ts';
import type { Bearing } from './Blade.ts';
import type { GrownMesh } from './GrownMesh.ts';
import { type Part, addMember } from './Shoot.ts';

/** Rings that share one middle: a rosette with its dead leaves under it. */
export interface Cluster { kind: 'cluster'; rings: Ring[] }

/** What a patch, a vine or a trunk may bear. */
export type Member = Part | Ring | Cluster;

/** From the least to the most, or from the youngest leaf to the oldest. */
export type Span = readonly [ number, number ];

export interface Ring {
	kind: 'ring';
	/** the least and the most */
	count: Span;
	/** the same angle from one to the next, as a flower's petals stand, not a leaf's golden one */
	even?: boolean;
	member: Part;
	/** the angle over the level it stands at, radians (below 0 it hangs) */
	rise: Span;
	/** how the rise passes from the youngest's to the oldest's: above 1, most stand like the young */
	open?: number;
	/** how far from the middle its foot stands, metres */
	radius: Span;
	/** how far under the youngest's foot its own is, metres */
	drop?: Span;
	/** its size's factor */
	size: Span;
	age: Span;
	/** its weight's factor: a young leaf is stiff */
	weight?: Span;
	lightness?: Span;
	warmth?: Span;
	/** how much one differs from the next */
	vary?: number;
	/** the share of the circle it leaves free, and the angle of that gap's middle */
	gap?: { share: number; toward: number };
}

/** Puts a ring round `at`, whose middle grows toward `up`. `seed` is the ring's own; `whole` gives the
 * lightness and warmth of the plant it is on. */
export function addRing( mesh: GrownMesh, ring: Ring, at: Readonly<Vec>, up: Readonly<Vec>, scale: number, reach: number, seed: number, whole?: Bearing ): void {

	const rng: Rng = mulberry32( seed ), v = ring.vary ?? 0.2, count = Math.round( mix( ring.count[ 0 ], ring.count[ 1 ], rng() ) );
	const u = unit( up ), x = squareTo( [ 1, 0, 0 ], u ), z = cross( x, u ), spin = rng() * 6.283;
	for ( let i = 0; i < count; i ++ ) {

		// (each leaf draws from a stream of its own: a ring with one more leaf keeps the others)
		const own = mulberry32( ( seed ^ Math.imul( i + 1, 0x9E3779B1 ) ) >>> 0 );
		const q = count > 1 ? i / ( count - 1 ) : 0.5, old = Math.max( 0, Math.min( 1, q + gauss( own ) * v * 0.3 ) );
		const a = spin + i * ( ring.even ? 2 * Math.PI / count : GOLDEN ) + gauss( own ) * v * 0.9;
		if ( ring.gap && Math.cos( a - ring.gap.toward ) > Math.cos( Math.PI * ring.gap.share ) ) continue;
		const out: Vec = unit( along( [ x[ 0 ] * Math.cos( a ), x[ 1 ] * Math.cos( a ), x[ 2 ] * Math.cos( a ) ], z, Math.sin( a ) ) );
		const rise = mix( ring.rise[ 0 ], ring.rise[ 1 ], old ** ( ring.open ?? 1 ) ) + gauss( own ) * v * 0.35;
		const dir = unit( along( [ out[ 0 ] * Math.cos( rise ), out[ 1 ] * Math.cos( rise ), out[ 2 ] * Math.cos( rise ) ], u, Math.sin( rise ) ) );
		const foot = along( along( at, out, mix( ring.radius[ 0 ], ring.radius[ 1 ], old ) * scale ), u, - mix( ring.drop?.[ 0 ] ?? 0, ring.drop?.[ 1 ] ?? 0, old ) * scale );
		const size = mix( ring.size[ 0 ], ring.size[ 1 ], old ) * vary( own, v * 0.6 ) * scale;
		const pull = ring.weight ? mix( ring.weight[ 0 ], ring.weight[ 1 ], old ) : 1;
		const member = pull === 1 ? ring.member : { ...ring.member, bend: { ...ring.member.bend, weight: ( ring.member.bend?.weight ?? 0 ) * pull } };
		// (a leaf's upper face looks in to the middle and up)
		addMember( mesh, member, foot, dir, Math.abs( Math.cos( rise ) ) > 0.05 ? u : [ - out[ 0 ], - out[ 1 ], - out[ 2 ] ], {
			age: Math.max( 0, Math.min( 1, mix( ring.age[ 0 ], ring.age[ 1 ], old ) + gauss( own ) * v * 0.12 ) ),
			lightness: ( whole?.lightness ?? 1 ) * mix( ring.lightness?.[ 0 ] ?? 1, ring.lightness?.[ 1 ] ?? 1, old ) * vary( own, v * 0.35 ),
			warmth: ( whole?.warmth ?? 0 ) + mix( ring.warmth?.[ 0 ] ?? 0, ring.warmth?.[ 1 ] ?? 0, old ) + gauss( own ) * v * 0.6,
			reach, phase: own(), size, broad: size,
		}, own );

	}

}

/** One of a patch's or a stem's members: a ring grows toward `toward`, a blade or a shoot along it. */
export function addAny( mesh: GrownMesh, member: Member, foot: Readonly<Vec>, toward: Readonly<Vec>, face: Readonly<Vec>, bearing: Bearing, rng: Rng ): void {

	if ( member.kind === 'cluster' ) for ( const ring of member.rings ) addRing( mesh, ring, foot, toward, bearing.size, bearing.reach, Math.floor( rng() * 4294967296 ), bearing );
	else if ( member.kind === 'ring' ) addRing( mesh, member, foot, toward, bearing.size, bearing.reach, Math.floor( rng() * 4294967296 ), bearing );
	else addMember( mesh, member, foot, toward, face, bearing, rng );

}
