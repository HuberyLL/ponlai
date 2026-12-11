// The test hamlet's plan: three houses round a yard, as solid pieces in plain numbers.
//
// The test hamlet (`hamlet`, a URL option of the island page): a fixture for the ambient light round
// buildings, three houses round a yard with a fire's place in it, on the land's most open stretch
// (the plant bed's, PlantBed.ts `pickBed`, so the two options exclude each other). Nothing of it
// exists without the option. The houses are what the light round buildings must get right: a hall
// of pale plaster with an open door into a dark room, two side houses of a red-painted and a dark
// timber wall, each 1.3 m from the hall's ends (two alleys under nearly meeting eaves), and eaves
// 0.6 m out over every wall. Their walls take the range of albedos a village shows (pale plaster
// to dark timber), so the bounce between them can be judged.
//
// The plan is plain numbers and imports no three.js: the mesh is built from it (Hamlet.ts), and the
// ambient light's bake reads its pieces as solids (BuiltSolids.ts) in the world's workers. Everything is a function of the land: the site and its bearing are
// the bed's (centre, toward the coast, across), the heights the land's top under each house.

import type { BuiltPiece, Vec3 } from './BuiltSolids.ts';

export interface HamletPlan {
	centre: { x: number; y: number; z: number };
	toward: { x: number; z: number };
	across: { x: number; z: number };
	pieces: BuiltPiece[];
	/** the fire's place in the yard (its ground) */
	fire: Vec3;
	/** the disc the island's culms are cleared from (m), round the centre */
	clear: number;
}

// linear albedos: lime plaster, a red ochre wash, dark weathered timber, grey roof tiles, the plinth's
// stone
export const HAMLET_ALBEDO = {
	plaster: [ 0.62, 0.58, 0.50 ] as Vec3,
	ochre: [ 0.42, 0.15, 0.07 ] as Vec3,
	timber: [ 0.12, 0.08, 0.05 ] as Vec3,
	tile: [ 0.06, 0.06, 0.065 ] as Vec3,
	stone: [ 0.20, 0.19, 0.17 ] as Vec3,
};

export const HAMLET = {
	clear: 18, // the disc cleared of culms (m)
	wall: 0.25, // a wall's thickness (m)
	height: 2.8, // from the floor to the eaves (m)
	rise: 1.7, // from the eaves to the ridge (m)
	eave: 0.6, // the roof's overhang past every wall (m)
	roof: 0.16, // the roof's thickness (m)
	plinth: 0.35, // the floor over the highest ground under a house (m)
	sink: 0.2, // the plinth's foot under the lowest ground (m)
	door: { width: 1.2, height: 2.1 },
	// the houses, in the site's frame ( u across, v toward the coast, from the centre): the long
	// side's axis ('u' or 'v'), its length and depth, the side the door faces, the walls' albedo
	houses: [
		{ u: 0, v: - 6, along: 'u', length: 8, depth: 5, front: 1, walls: 'plaster' },
		{ u: - 7.6, v: - 3.2, along: 'v', length: 6, depth: 4.6, front: 1, walls: 'ochre' },
		{ u: 7.6, v: - 3.2, along: 'v', length: 6, depth: 4.6, front: - 1, walls: 'timber' },
	] as const,
	fire: { u: 0, v: 1 },
};

const add = ( a: Vec3, b: Vec3, s = 1 ): Vec3 => [ a[ 0 ] + b[ 0 ] * s, a[ 1 ] + b[ 1 ] * s, a[ 2 ] + b[ 2 ] * s ];
const scale = ( a: Vec3, s: number ): Vec3 => [ a[ 0 ] * s, a[ 1 ] * s, a[ 2 ] * s ];
const UP: Vec3 = [ 0, 1, 0 ];

/** The hamlet at the bed's site (see the header); `top` is the land's height. */
export function layHamlet( site: { centre: { x: number; z: number }; toward: { x: number; z: number }; across: { x: number; z: number } }, top: ( x: number, z: number ) => number ): HamletPlan {

	const H = HAMLET, A = HAMLET_ALBEDO, { toward, across } = site;
	const T: Vec3 = [ toward.x, 0, toward.z ], C: Vec3 = [ across.x, 0, across.z ];
	const at = ( u: number, v: number ): Vec3 => [ site.centre.x + C[ 0 ] * u + T[ 0 ] * v, 0, site.centre.z + C[ 2 ] * u + T[ 2 ] * v ];
	const pieces: BuiltPiece[] = [];
	const box = ( centre: Vec3, axes: [ Vec3, Vec3, Vec3 ], half: Vec3, albedo: Vec3 ) => pieces.push( { kind: 'box', centre, axes, half, albedo } );

	for ( const house of H.houses ) {

		// the long axis a, the depth's axis b (toward the door), on the ground
		const a = house.along === 'u' ? C : T, along = house.along === 'u' ? T : C;
		const b = scale( along, house.front );
		const o = at( house.u, house.v ), w = house.length / 2, d = house.depth / 2, t = H.wall;
		// the ground under the house's corners and middle: the plinth's foot and the floor
		let lo = Infinity, hi = - Infinity;
		for ( const [ su, sv ] of [ [ - 1, - 1 ], [ 1, - 1 ], [ - 1, 1 ], [ 1, 1 ], [ 0, 0 ] ] ) {

			const p = add( add( o, a, su * w ), b, sv * d ), y = top( p[ 0 ], p[ 2 ] );
			lo = Math.min( lo, y ); hi = Math.max( hi, y );

		}
		const foot = lo - H.sink, floor = hi + H.plinth, eaves = floor + H.height, ridge = eaves + H.rise;
		const frame: [ Vec3, Vec3, Vec3 ] = [ a, UP, b ];
		const walls = A[ house.walls ];
		// the plinth, a little wider than the walls
		box( [ o[ 0 ], ( foot + floor ) / 2, o[ 2 ] ], frame, [ w + 0.15, ( floor - foot ) / 2, d + 0.15 ], A.stone );
		const wallY = floor + H.height / 2;
		// the back wall
		box( add( [ o[ 0 ], wallY, o[ 2 ] ], b, - ( d - t / 2 ) ), frame, [ w, H.height / 2, t / 2 ], walls );
		// the front wall either side of the door, and the lintel over it
		const dw = H.door.width / 2, side = ( w - dw ) / 2;
		for ( const s of [ - 1, 1 ] ) box( add( add( [ o[ 0 ], wallY, o[ 2 ] ], b, d - t / 2 ), a, s * ( dw + side ) ), frame, [ side, H.height / 2, t / 2 ], walls );
		const lintel = ( H.height - H.door.height ) / 2;
		box( add( [ o[ 0 ], floor + H.door.height + lintel, o[ 2 ] ], b, d - t / 2 ), frame, [ dw, lintel, t / 2 ], walls );
		// the end walls, between the long ones, and their gables
		for ( const s of [ - 1, 1 ] ) {

			box( add( [ o[ 0 ], wallY, o[ 2 ] ], a, s * ( w - t / 2 ) ), frame, [ t / 2, H.height / 2, d - t ], walls );
			pieces.push( { kind: 'gable', centre: add( [ o[ 0 ], ( eaves + ridge ) / 2, o[ 2 ] ], a, s * ( w - t / 2 ) ), axes: [ b, UP, a ], half: [ d, H.rise / 2, t / 2 ], albedo: walls } );

		}
		// the roof: a slab down each side from the ridge past the eaves, and a cap on the ridge
		const run = d + H.eave, slope = Math.atan2( H.rise, d ), cos = Math.cos( slope ), sin = Math.sin( slope ), length = run / cos;
		for ( const s of [ - 1, 1 ] ) {

			const down = add( scale( b, s * cos ), UP, - sin ), normal = add( scale( b, s * sin ), UP, cos );
			const centre = add( add( [ o[ 0 ], ridge, o[ 2 ] ], down, length / 2 ), normal, H.roof / 2 );
			box( centre, [ a, normal, down ], [ w + H.eave, H.roof / 2, length / 2 ], A.tile );

		}
		box( [ o[ 0 ], ridge + H.roof, o[ 2 ] ], frame, [ w + H.eave, 0.12, 0.18 ], A.tile );

	}

	const c = at( 0, 0 ), f = at( H.fire.u, H.fire.v );
	return {
		centre: { x: c[ 0 ], y: top( c[ 0 ], c[ 2 ] ), z: c[ 2 ] },
		toward, across, pieces,
		fire: [ f[ 0 ], top( f[ 0 ], f[ 2 ] ), f[ 2 ] ],
		clear: H.clear,
	};

}
