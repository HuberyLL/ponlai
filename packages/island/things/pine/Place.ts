import { hash3i, mulberry32 } from '../../../render/data.ts';
import { inlandDepth } from '../../world/Terrain.ts';
import type { PlacedThing, ThingGround, ThingSite } from '../Placed.ts';
import { GROVES, grovesOf, middleOf } from '../bamboo/Groves.ts';
import { clearOfGroves, landArea, range, single, stream } from '../Planting.ts';

// Where the pines stand, and what the rest of the island asks of them.
//
// In stands of a few (`trees`) on the open land, one stand per `per` m² of the land (`least` to
// `most`), each stand's first pine `inland` m in from the coast and `clear` m clear of every grove,
// the others round it within `spread` m and `apart` m from each other (a pine's room is its trunk's
// alone, so the shade's plants grow under its crown). The first is the tallest and the others smaller
// the farther out (`scale`), with a young pine or two just beyond the stand (`young`), so a stand is
// never a row of equal cones. Each stand takes the place farthest from the woods already there (every
// grove's edge, the stands taken and the land's middle: bamboo/Groves.ts `middleOf`), at least `gap` m
// from them, so the woods spread over the land with the meadow open between them. A land that gives
// fewer than `assured` pines that way (a narrow one, a ring island's, or one whose open land lies
// about the middle) takes more stands by the same rule from wider candidates (`wide`: nearer the
// coast, the groves and each other, where people walk) until it holds them.

/** The pines' placement (see the header), and their size, which the birds, the woods' skirt and the
 * outcrops read. */
export const PINES = {
	per: 2600, least: 1, most: 5, trees: [ 3, 6 ] as const, inland: 11, clear: 7, gap: 12, spread: 7, apart: 4, tries: 24, lattice: 4,
	// the pines every world holds at least (a stand's worth: the game's timber), and where more
	// stands go while it holds fewer: a first pine `inland` m in (the others 2 m less, so none on
	// the coast's walk), `clear` m clear of every grove, `gap` m from the woods
	assured: 4, wide: { inland: 7, clear: 4, gap: 4 },
	// the first pine's scale, and the others', smaller the farther out from the first
	scale: { first: [ 0.95, 1.15 ] as const, others: [ 0.6, 1.05 ] as const },
	// the young pines at a stand's edge: `out` m beyond its `spread`, `apart` m from every pine
	young: { count: [ 1, 2 ] as const, scale: [ 0.3, 0.5 ] as const, out: [ 0.5, 3 ] as const, apart: 3, tries: 12 },
	// a pine's height and its longest branch at scale 1 (m), and each prototype's form as shares of the
	// two (the first as they are, then a tall slender tree and a short broad one): Draw.ts builds them
	height: 18, reach: 3.8, forms: [ [ 1, 1 ], [ 1.12, 0.78 ], [ 0.84, 1.18 ] ] as const,
};

function place( ground: ThingGround ): ThingSite[] {

	const P = PINES, pines: ThingSite[] = [], middle = middleOf();
	const pineAt = ( x: number, z: number, inland: number, clear: number ) => inlandDepth( ground.terrain, x, z ) >= inland && ground.onTop( x, z, 1 ) && clearOfGroves( x, z, clear ) && Math.hypot( x - middle.x, z - middle.z ) >= GROVES.middle;
	// the lattice's points where a stand's first pine `fits`, in their ranks' order
	const candidates = ( fits: ( x: number, z: number ) => boolean ) => {

		const stands: { x: number; z: number; rank: number }[] = [];
		ground.lattice( P.lattice, ( i, j ) => {

			const rng = stream( i, j, 7703 ), x = ( i + rng() ) * P.lattice, z = ( j + rng() ) * P.lattice;
			if ( fits( x, z ) ) stands.push( { x, z, rank: hash3i( i, j, 7717 ) } );

		} );
		return stands.sort( ( a, b ) => a.rank - b.rank );

	};
	// each stand where the woods are farthest: from every grove's edge, the stands taken and the
	// middle (the first candidate in hash order among equals)
	const woods = grovesOf(), taken: { x: number; z: number }[] = [];
	const room = ( c: { x: number; z: number } ) => Math.min(
		Math.hypot( c.x - middle.x, c.z - middle.z ),
		...woods.map( ( w ) => Math.hypot( c.x - w.x, c.z - w.z ) - w.r ),
		...taken.map( ( t ) => Math.hypot( c.x - t.x, c.z - t.z ) - P.spread ),
	);
	// takes stands among `sites`, each where the woods are farthest and at least `gap` from them,
	// while `more` holds; each pine of a stand where `fits` lets it
	const grow = ( sites: ReturnType<typeof candidates>, gap: number, more: () => boolean, fits: ( x: number, z: number ) => boolean ) => {

		while ( more() ) {

			let best: typeof sites[ number ] | null = null, most = gap;
			for ( const c of sites ) {

				const r = room( c );
				if ( r > most ) {

					most = r;
					best = c;

				}

			}
			if ( ! best ) break;
			const c = best;
			taken.push( c );
			const rng = mulberry32( ( c.rank * 4294967296 ) >>> 0 ), n = Math.round( range( P.trees, rng() ) );
			const plant = ( x: number, z: number, scale: number, apart: number, yaw: number, prototype: number, tint: number ) => {

				if ( ! fits( x, z ) || pines.some( ( p ) => Math.hypot( p.x - x, p.z - z ) < apart ) || ! ground.keep( x, z ) ) return false;
				pines.push( { x, y: ground.height( x, z ), z, yaw, scale, prototype, tint } );
				return true;

			};
			let planted = 0;
			for ( let t = 0; t < P.tries && planted < n; t ++ ) {

				// the first the tallest, the others smaller the farther out
				const a = rng() * Math.PI * 2, out = t === 0 ? 0 : Math.sqrt( rng() ), r = P.spread * out;
				const x = c.x + Math.cos( a ) * r, z = c.z + Math.sin( a ) * r;
				const yaw = rng() * Math.PI * 2, size = rng(), prototype = Math.floor( rng() * P.forms.length ), tint = rng();
				const scale = t === 0 ? range( P.scale.first, size ) : range( P.scale.others, size * ( 1 - 0.6 * out ) );
				if ( plant( x, z, scale, P.apart, yaw, prototype, tint ) ) planted ++;

			}
			const Y = P.young, young = Math.round( range( Y.count, rng() ) );
			for ( let t = 0, grown = 0; t < Y.tries && grown < young; t ++ ) {

				const a = rng() * Math.PI * 2, r = P.spread + range( Y.out, rng() );
				const yaw = rng() * Math.PI * 2, scale = range( Y.scale, rng() ), prototype = Math.floor( rng() * P.forms.length ), tint = rng();
				if ( plant( c.x + Math.cos( a ) * r, c.z + Math.sin( a ) * r, scale, Y.apart, yaw, prototype, tint ) ) grown ++;

			}

		}

	};
	const count = Math.min( P.most, Math.max( P.least, Math.round( landArea( ground ) / P.per ) ) );
	grow( candidates( ( x, z ) => pineAt( x, z, P.inland, P.clear ) ), P.gap, () => taken.length < count, ( x, z ) => pineAt( x, z, P.inland - 3, P.clear * 0.6 ) );
	// too few pines (a narrow land, a ring island's, or its open land all about the middle): more
	// stands nearer the coast and the groves, where people walk (`wide`)
	if ( pines.length < P.assured ) {

		const W = P.wide;
		grow( candidates( ( x, z ) => pineAt( x, z, W.inland, W.clear ) && ground.walk( x, z ) ), W.gap, () => pines.length < P.assured, ( x, z ) => pineAt( x, z, W.inland - 2, W.clear * 0.6 ) && ground.walk( x, z ) );

	}
	return pines;

}

export const pine: PlacedThing = {
	name: 'pine',
	room: 1.6,
	place,
	resource: single,
	canopy: { reach: PINES.reach, under: { count: [ 3, 6 ], ring: [ 1.4, 3.6 ] } },
	crown( site ) {

		const [ height, reach ] = PINES.forms[ site.prototype ];
		return { x: site.x, z: site.z, height: PINES.height * height * site.scale, reach: PINES.reach * reach * site.scale };

	},
	trunk: { r: 0.45, beach: false },
	bed: {
		row: 2, width: 20,
		// a row across the bearing: the middle one the first prototype, unturned and unscaled, the
		// others the next prototypes, each turned and scaled by its number's stream
		lay( { patch, toward, seat, stream } ) {

			return [ 0, - 7, 7 ].map( ( u, k ) => {

				const foot = seat( patch.x - toward.z * u, patch.z + toward.x * u );
				if ( k === 0 ) return { ...foot, yaw: 0, scale: 1, prototype: 0, tint: 0.5 };
				const rng = stream( k, 7000 );
				return { ...foot, yaw: rng() * Math.PI * 2, scale: range( [ 0.85, 1.1 ], rng() ), prototype: k, tint: rng() };

			} );

		},
	},
};
