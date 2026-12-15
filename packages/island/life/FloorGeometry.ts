import * as THREE from 'three/webgpu';
import { fbm2, mulberry32 } from '../../render/data.ts';
import { FloorMesh, ribbon, tube, smoothNormals, ShadeMedium, bakeShade, type ShadeMarch } from './FloorMesh.ts';

// The sea floor's fixed life as models, built in code at a reference individual's size in metres.
//
// Each model stands on its base at the origin, growing up +y (the instance turns it onto the reef
// top, the bed or the stone it grows on, FloorLife.ts). Its vertices carry aData:
//   x the flex: how far the water moves the point (0 at the holdfast, 1 at a free tip; a leaf's arc
//     length from the floor), which the material's sway (FloorMaterial.ts) takes as it is
//   y the part (PART below), which the painter reads
//   z a random number per piece (a leaf, a branch), for its own shade; on a plate, 1 on its top and
//     0 on its underside
//   w the place along the piece (0 at its base, 1 at its tip); on a plate the way out from its
//     centre to its rim; on a thicket's canopy its height over the floor, as a share of the
//     thicket's
// and aSide, the half-width vector of a ribbon at that vertex (zero elsewhere): the material widens a
// leaf seen from far along it, so that a blade narrower than a pixel keeps its coverage (fewer
// blades, each wider) instead of flickering. A model with its own shade baked (the Sargassum:
// FloorMesh.ts `bakeShade`) carries aLight too: the share of the sky (x) and of the sun's cone under
// the water (y) that the point sees past the model's own parts. The models are built with
// FloorMesh.ts's mesh and primitives.
//
// Every kind has two levels. The far level is the one the island's views draw: they look down on
// the floor from tens of metres, where a pixel covers one to a few centimetres of it, so it is the
// far level that is made to read from above, and the near level adds what a closer view resolves
// (FloorLife.ts `lodPixels`). The two corals have a third, coarser level (`'farthest'`) for a
// colony a few tens of pixels wide (the island's farthest views): their far level's triangles
// covered a pixel or two there, and so many triangles that small cost the GPU far more to shade
// than the pixels they cover (FloorLife.ts `farthest`).
//
// The reference sizes (the instance's scale multiplies them):
//   - tape seagrass (Enhalus acoroides): a clump some 0.5 m across of six shoots, each of three to
//     five strap leaves 0.5 to 1.3 m long and 1.2 to 1.8 cm wide, in one plane (the leaves of a
//     shoot are two-ranked), arching over as they rise (ENHALUS)
//   - table coral (Acropora hyacinthus): a thin solid plate of 0.5 m radius on a short stalk, its
//     outline lobed and notched (TABLE)
//   - branching coral (a staghorn Acropora): a piece of a thicket, a low mat of branches 2 m across
//     and a third of a metre tall with a ragged outline, made to overlap its neighbours into one
//     stand (THICKET)
//   - Sargassum: an attached, upright plant a metre tall, six main axes from one holdfast that
//     the air bladders hold up, set with laterals up to 26 cm long, longest in the upper middle and
//     set closest toward the top, each bearing six oblong leaves 7 to 11 cm long (smaller up the
//     plant); the plants' crowns meet in a bed (FloorLife.ts BEDS sets some five a square metre)

//   - giant clam (Tridacna): a fluted shell 0.28 m long set hinge down in the reef's rock, its
//     mantle open over the gape (CLAM); the instances' scales make it 0.4 to 0.9 m
//   - black sea cucumber (Holothuria atra): a soft body 0.35 m long lying on the sand
//   - sea stars, five-armed, lying flat: a slender one of 13 cm arms, round in section (the blue
//     Linckia laevigata's form), and a stout one of 11 cm arms from a high disc, a row of blunt horns
//     along each arm's ridge (Protoreaster nodosus's) (STARS)

export const FLOOR_PART = { LEAF: 0, STIPE: 1, BLADE: 2, PLATE: 3, STALK: 4, BRANCH: 5, CANOPY: 6, BLADDER: 7, BODY: 8, SHELL: 9, MANTLE: 10, SIPHON: 11, ARM: 12, HORN: 13 } as const;

/** The models' heights at scale 1 (m) of the kinds that reach up into the water, for keeping them
 * under the surface (FloorLife.ts): the Sargassum's tallest axis, the tape seagrass's tallest leaf
 * where it arches over, a thicket's branches' tips. */
export const FLOOR_HEIGHT = { sargassum: 1, enhalus: 1.15, thicket: 0.34 } as const;

const TAU = Math.PI * 2;

// ------------------------------------------------------------------ the kinds

// The tape seagrass's clump (`enhalusGeometry`), at scale 1 (m): `shoots` shoots within `spread`
// of its centre, overlapping its neighbours' (FloorLife.ts `meadow` sets one each MEADOW.cell
// square), some sixty shoots a square metre where the meadow is full, as a meadow of Enhalus
// acoroides has (tens to a hundred and more). Each shoot is a flat sheath `sheath` tall from which
// its strap leaves rise in one plane (they are two-ranked), the youngest innermost and shortest,
// the oldest longest and widest: three to five leaves 0.5 to 1.3 m long and 1.2 to 1.8 cm wide,
// within the species' range (0.3 to 1.5 m and more by 1.25 to 1.75 cm). A leaf rises and arches
// over toward its tip (`bend`), and the clump's shoots lean together, as a meadow's do in the
// current. The far level keeps each shoot's longest leaf in `farSegments` segments without the
// sheath's row, widened to keep the shoot's leaf area.
const ENHALUS = { shoots: 6, spread: 0.26, leaves: [ 3, 5 ], length: [ 0.55, 1.2 ], half: [ 0.006, 0.009 ], sheath: 0.08, segments: 6, farSegments: 4, bend: 1.15, salt: 0x2e7a } as const;

// a leaf: its length, half-width, way out of the sheath, lean and bend (rad), twist, random number,
// and its shoot's root and tilt (the clump's lean, as a horizontal offset per metre of height)
interface SeagrassLeaf { L: number; half: number; ph: number; lean: number; bend: number; twist: number; seed: number; root: THREE.Vector3; tilt: THREE.Vector3 }

let enhalus: SeagrassLeaf[][] | null = null;

function enhalusShoots(): SeagrassLeaf[][] {

	if ( enhalus ) return enhalus;
	const E = ENHALUS, rng = mulberry32( E.salt ), shoots: SeagrassLeaf[][] = [];
	// the current's way, which the clump's shoots lean along
	const flow = rng() * TAU;
	for ( let s = 0; s < E.shoots; s ++ ) {

		const a = rng() * TAU, r = E.spread * Math.sqrt( rng() );
		const root = new THREE.Vector3( Math.cos( a ) * r, 0, Math.sin( a ) * r );
		const n = E.leaves[ 0 ] + Math.floor( rng() * ( E.leaves[ 1 ] - E.leaves[ 0 ] + 1 ) );
		const tall = E.length[ 0 ] + ( E.length[ 1 ] - E.length[ 0 ] ) * rng();
		// the shoot's plane, and its lean with the clump's
		const plane = rng() * Math.PI, lean = 0.06 + 0.14 * rng();
		const leaves: SeagrassLeaf[] = [];
		for ( let l = 0; l < n; l ++ ) {

			// the oldest (outermost, l = 0) longest; the youngest a third of its length
			const age = 1 - l / Math.max( n - 1, 1 );
			const L = tall * ( 0.35 + 0.65 * age ) * ( 0.9 + 0.2 * rng() );
			const side = l % 2 ? 1 : - 1;
			// out of the sheath to alternate sides of the shoot's plane, the older further
			const ph = side > 0 ? plane : plane + Math.PI;
			leaves.push( {
				L, half: E.half[ 0 ] + ( E.half[ 1 ] - E.half[ 0 ] ) * ( 0.4 + 0.6 * age ) * ( 0.8 + 0.4 * rng() ),
				ph: ph + ( rng() - 0.5 ) * 0.4, lean: 0.03 + 0.1 * age, bend: E.bend * ( 0.2 + 0.7 * age ) * ( 0.7 + 0.6 * rng() ),
				twist: ( rng() - 0.5 ) * 2.2, seed: rng(),
				root, tilt: new THREE.Vector3( Math.cos( flow ) * lean, 0, Math.sin( flow ) * lean ),
			} );

		}
		shoots.push( leaves );

	}
	return enhalus = shoots;

}

/** A clump of tape seagrass (`enhalusShoots`, ENHALUS): its shoots some 0.5 m across of three to
 * five strap leaves, two-ranked, arching over as they rise. aData.x is the arc length from the
 * floor. */
export function enhalusGeometry( far = false ): THREE.BufferGeometry {

	const E = ENHALUS, M = new FloorMesh(), segments = far ? E.farSegments : E.segments;
	for ( const shoot of enhalusShoots() ) {

		const leaves = far ? [ shoot.reduce( ( a, b ) => b.L > a.L ? b : a ) ] : shoot;
		// the far level's leaves carry the shoot's leaf area
		const grow = far ? shoot.reduce( ( s, f ) => s + f.L * f.half, 0 ) / leaves.reduce( ( s, f ) => s + f.L * f.half, 0 ) : 1;
		for ( const f of leaves ) {

			// the sheath rises straight with the shoot's lean, then the leaf arches out from it
			const sheathDir = new THREE.Vector3( f.tilt.x, 1, f.tilt.z ).normalize();
			const out = new THREE.Vector3( Math.cos( f.ph ), 0, Math.sin( f.ph ) );
			const flat = new THREE.Vector3( - out.z, 0, out.x );
			const root = f.root;
			// the far level leaves out the sheath's own row
			const p = root.clone().addScaledVector( sheathDir, E.sheath ), pts = far ? [ root.clone() ] : [ root.clone(), p.clone() ], across = far ? [ flat.clone() ] : [ flat.clone(), flat.clone() ];
			const step = ( f.L - E.sheath ) / segments;
			for ( let k = 1; k <= segments; k ++ ) {

				const t = k / segments, th = f.lean + f.bend * t * t;
				const tan = new THREE.Vector3( out.x * Math.sin( th ), Math.cos( th ), out.z * Math.sin( th ) ).addScaledVector( sheathDir, 0.6 ).normalize();
				p.addScaledVector( tan, step );
				pts.push( p.clone() );
				const normal = new THREE.Vector3().crossVectors( flat, tan ).normalize();
				const a = f.twist * t;
				across.push( flat.clone().multiplyScalar( Math.cos( a ) ).addScaledVector( normal, Math.sin( a ) ).normalize() );

			}
			// the arc length from the floor at each point
			const arc = [ 0 ];
			for ( let k = 1; k < pts.length; k ++ ) arc.push( arc[ k - 1 ] + pts[ k ].distanceTo( pts[ k - 1 ] ) );
			const last = pts.length - 1, w = f.half * grow;
			ribbon( M, pts, across, ( t ) => {

				// the sheath a little narrower, the tip rounded
				const v = arc[ Math.round( t * last ) ] / f.L;
				return w * ( v < 0.07 ? 0.8 : v < 0.9 ? 1 : 0.35 + 0.65 * ( 1 - v ) / 0.1 );

			}, ( t ) => {

				const at = arc[ Math.round( t * last ) ];
				return [ at, FLOOR_PART.LEAF, f.seed, at / f.L ];

			} );

		}

	}
	return M.build();

}

// The Sargassum's clump (`sargassumPlant`), at scale 1 (m): an attached, upright plant of a reef
// flat. From one holdfast on the rock rise SARGASSUM.axes main axes, FLOOR_HEIGHT.sargassum tall at
// the most, each nearly upright (its air bladders hold it up) and leaning a little out, further
// toward its top, so the plant's crown is wider than its foot and the crowns of a bed's plants
// meet. Each axis bears its laterals in a spiral (a golden-angle turn apart), set closer toward the
// top and longest in the upper middle, where they flatten toward the horizontal; each lateral bears
// its leaves alternate, at some 50 degrees to it, oblong, and an air bladder on a short stalk near
// its foot. The upper half holds most of the leaf area, as a bed's canopy does.
const SARGASSUM = {
	axes: 6, patch: 0.1, stem: 0.04, laterals: 18, leaves: 6,
	// a leaf's length and its greatest half-width, and a bladder's radius
	leaf: [ 0.07, 0.11 ], half: 0.014, bladder: 0.007,
	// the radii of the main axes and the laterals
	axis: 0.004, lateral: 0.002,
	// the leaves of each lateral the far level keeps (one to each side and the end one), each grown
	// to carry the area of those it drops
	farLeaves: [ 0, 3, 5 ],
} as const;
// a leaf's half-width along it, over its greatest: oblong, widest past the middle and blunt at the
// tip; and the mean of the leaf drawn through three points of it
const oblong = ( v: number ) => v < 0.67 ? 0.35 + 0.97 * v : 1 - 1.65 * ( v - 0.67 );
const OBLONG_MEAN = ( oblong( 0 ) + 2 * oblong( 0.5 ) + oblong( 1 ) ) / 4;
// the far level's leaf, one quad: its half-width at its foot and at its tip, over its greatest
// (narrow at the foot, broad toward the tip, as the oblong leaf is), and their mean
const FAR_FOOT = 0.4, FAR_TIP = 0.85, FAR_MEAN = ( FAR_FOOT + FAR_TIP ) / 2;
// the medium's cells and the rays through the canopy (m), to its height
const CANOPY_SHADE_CELL = 0.04;
const CANOPY_SHADE: ShadeMarch = { start: 0.04, step: 0.03, reach: 1.2, twoSided: true };

interface SargassumLeaf { pts: THREE.Vector3[]; flat: THREE.Vector3; len: number; s: number; seed: number }
interface SargassumLateral { at: THREE.Vector3; end: THREE.Vector3; dir: THREE.Vector3; s: number; t: number; seed: number; leaves: SargassumLeaf[] }
interface SargassumAxis { axis: THREE.Vector3[]; arc: number[]; t: number[]; seed: number; laterals: SargassumLateral[] }

let sargassum: { axes: SargassumAxis[]; medium: ShadeMedium } | null = null;

/** The Sargassum's plant, shared by both levels, and its medium for the shade. */
function sargassumPlant(): { axes: SargassumAxis[]; medium: ShadeMedium } {

	if ( sargassum ) return sargassum;
	const F = SARGASSUM, up = new THREE.Vector3( 0, 1, 0 ), axes: SargassumAxis[] = [];
	const rng = mulberry32( 0x5a29 );
	for ( let b = 0; b < F.axes; b ++ ) {

		// the first axis at the holdfast's middle and the tallest, the rest round it
		const az = b / F.axes * TAU + ( rng() - 0.5 ) * 0.9, r0 = b === 0 ? 0 : F.patch * ( 0.5 + 0.5 * rng() );
		const base = new THREE.Vector3( Math.cos( az ) * r0, 0, Math.sin( az ) * r0 );
		const out = new THREE.Vector3( Math.cos( az ), 0, Math.sin( az ) );
		const L = ( FLOOR_HEIGHT.sargassum - F.stem ) * ( b === 0 ? 0.97 : 0.6 + 0.35 * rng() ), lean = b === 0 ? 0.03 : 0.15 + 0.15 * rng(), spread = b === 0 ? 0.05 : 0.2 + 0.15 * rng();
		const seed = rng(), segs = 6;
		// the stem, then the axis: out by lean t + spread t^2 of its length at t
		const axis = [ base.clone() ], ts = [ 0 ];
		for ( let k = 0; k <= segs; k ++ ) {

			const t = k / segs;
			axis.push( base.clone().addScaledVector( up, F.stem + L * t * ( 1 - 0.5 * ( lean * t + spread * t * t ) ** 2 ) ).addScaledVector( out, L * ( lean * t + spread * t * t ) ) );
			ts.push( t );

		}
		const arc = [ 0 ];
		for ( let k = 1; k < axis.length; k ++ ) arc.push( arc[ k - 1 ] + axis[ k ].distanceTo( axis[ k - 1 ] ) );
		const along = ( t: number ) => {

			const f = t * segs, k = Math.min( Math.floor( f ), segs - 1 );
			return { at: axis[ k + 1 ].clone().lerp( axis[ k + 2 ], f - k ), s: arc[ k + 1 ] + ( arc[ k + 2 ] - arc[ k + 1 ] ) * ( f - k ) };

		};
		const laterals: SargassumLateral[] = [];
		for ( let l = 0; l < F.laterals; l ++ ) {

			// closer toward the top
			const t = 0.1 + 0.88 * ( 1 - Math.pow( 1 - ( l + 0.3 + 0.4 * rng() ) / F.laterals, 1.5 ) );
			const { at, s } = along( t );
			const ph = az + l * 2.39996 + rng() * 0.4;
			const lo = new THREE.Vector3( Math.cos( ph ), 0, Math.sin( ph ) ), across = new THREE.Vector3( - lo.z, 0, lo.x );
			const len = Math.max( 0.07, 0.22 * ( 1 - 2.2 * ( t - 0.6 ) ** 2 ) ) * ( 0.8 + 0.4 * rng() ) * ( L / FLOOR_HEIGHT.sargassum + 0.2 );
			// its rise over the horizontal (rad): steeper low on the axis, flatter in the canopy
			const e = 0.75 - 0.5 * t + ( rng() - 0.5 ) * 0.3;
			const dir = lo.clone().multiplyScalar( Math.cos( e ) ).addScaledVector( up, Math.sin( e ) ).normalize();
			const end = at.clone().addScaledVector( dir, len );
			const leaves: SargassumLeaf[] = [];
			for ( let f = 0; f < F.leaves; f ++ ) {

				const u = 0.2 + 0.8 * f / ( F.leaves - 1 ), q = at.clone().lerp( end, u ), side = f % 2 ? 1 : - 1;
				const sp = f === F.leaves - 1 ? 0.15 : 0.85;
				const leafDir = dir.clone().multiplyScalar( Math.cos( sp ) ).addScaledVector( across, side * Math.sin( sp ) ).addScaledVector( up, 0.15 ).normalize();
				const llen = ( F.leaf[ 0 ] + ( F.leaf[ 1 ] - F.leaf[ 0 ] ) * rng() ) * ( 1 - 0.3 * t ) * ( 1 - 0.25 * u );
				const roll = ( rng() - 0.5 ) * 1.0;
				const flat = new THREE.Vector3().crossVectors( leafDir, up ).normalize().applyAxisAngle( leafDir, roll );
				const pts = [ 0, 0.5, 1 ].map( ( v ) => q.clone().addScaledVector( leafDir, llen * v ) );
				leaves.push( { pts, flat, len: llen, s: s + len * u, seed: rng() } );

			}
			laterals.push( { at, end, dir, s, t, seed: rng(), leaves } );

		}
		axes.push( { axis, arc, t: ts, seed, laterals } );

	}
	// the medium: the leaves (half their one-sided area, along the midrib), the laterals and the
	// main axes
	const lo = new THREE.Vector3( Infinity, Infinity, Infinity ), hi = new THREE.Vector3( - Infinity, - Infinity, - Infinity );
	for ( const B of axes ) for ( const L of B.laterals ) for ( const f of L.leaves ) for ( const q of f.pts ) lo.min( q ), hi.max( q );
	for ( const B of axes ) for ( const q of B.axis ) lo.min( q ), hi.max( q );
	lo.subScalar( 0.06 ), hi.addScalar( 0.06 );
	const medium = new ShadeMedium( lo, hi, CANOPY_SHADE_CELL );
	for ( const B of axes ) {

		for ( let k = 1; k < B.axis.length; k ++ ) medium.addBranch( B.axis[ k - 1 ], B.axis[ k ], F.axis );
		for ( const L of B.laterals ) {

			medium.addBranch( L.at, L.end, F.lateral );
			for ( const f of L.leaves ) for ( const q of f.pts ) medium.add( q, f.len * 2 * F.half * OBLONG_MEAN / 2 / f.pts.length );

		}

	}
	return sargassum = { axes, medium };

}

/** A plant of Sargassum (`sargassumPlant`), its own shade baked (aLight). aData.x is the arc length
 * from the holdfast, .w the height along the main axis. The far level, which the island's views
 * draw, keeps SARGASSUM.farLeaves of each lateral's leaves where they grow, each one quad grown
 * alike in length and width to carry the area of those it drops, as a tree's distant level keeps
 * fewer leaves; and no axes, laterals or bladders, under a pixel where it draws. Its leaves stay
 * near a real leaf's size (some 1.4 times), so that its bed has the near level's grain: cards
 * standing for whole laterals read as leaves several times too big from the island's camera, a
 * leaf there covering a few pixels. */
export function sargassumGeometry( far = false ): THREE.BufferGeometry {

	const F = SARGASSUM, { axes, medium } = sargassumPlant(), M = new FloorMesh(), up = new THREE.Vector3( 0, 1, 0 );
	const leafArea = ( L: SargassumLateral ) => L.leaves.reduce( ( sum, f ) => sum + f.len * 2 * F.half * OBLONG_MEAN, 0 );
	for ( const B of axes ) {

		if ( far ) {

			for ( const L of B.laterals ) {

				const kept = F.farLeaves.map( ( k ) => L.leaves[ k ] );
				// each kept leaf grown alike in length and width, so that they carry the lateral's area
				const grow = Math.sqrt( leafArea( L ) / kept.reduce( ( sum, f ) => sum + f.len * 2 * F.half * OBLONG_MEAN, 0 ) );
				for ( const f of kept ) {

					const len = f.len * grow, half = F.half * OBLONG_MEAN / FAR_MEAN * grow;
					const foot = f.pts[ 0 ], tip = foot.clone().lerp( f.pts[ f.pts.length - 1 ], grow );
					ribbon( M, [ foot, tip ], [ f.flat, f.flat ], ( v ) => half * ( v < 0.5 ? FAR_FOOT : FAR_TIP ), ( v ) => [ f.s + len * v, FLOOR_PART.BLADE, f.seed, L.t ] );

				}

			}
			continue;

		}
		for ( const L of B.laterals ) {

			const len = L.at.distanceTo( L.end );
			tube( M, [ L.at, L.end ], ( u ) => F.lateral * ( 1 - 0.5 * u ), 3, ( u ) => [ L.s + len * u, FLOOR_PART.STIPE, L.seed, L.t ] );
			for ( const f of L.leaves ) ribbon( M, f.pts, f.pts.map( () => f.flat ), ( v ) => F.half * oblong( v ), ( v ) => [ f.s + f.len * v, FLOOR_PART.BLADE, f.seed, L.t ] );
			// the air bladder, on a short stalk near the lateral's foot
			bead( M, L.at.clone().lerp( L.end, 0.12 ).addScaledVector( up, F.bladder * 2.5 ), F.bladder, [ L.s, FLOOR_PART.BLADDER, L.seed, L.t ] );

		}
		const last = B.arc.length - 1;
		tube( M, B.axis, ( t ) => F.axis * ( 1 - 0.5 * t ), 3, ( t ) => {

			const k = Math.round( t * last );
			return [ B.arc[ k ], FLOOR_PART.STIPE, B.seed, B.t[ k ] ];

		} );

	}
	bakeShade( M, medium, CANOPY_SHADE );
	return M.build();

}

// a bead: an octahedron of `radius` at `at`
function bead( M: FloorMesh, at: THREE.Vector3, radius: number, data: [ number, number, number, number ] ): void {

	const n = [ [ 1, 0, 0 ], [ 0, 0, 1 ], [ - 1, 0, 0 ], [ 0, 0, - 1 ], [ 0, 1, 0 ], [ 0, - 1, 0 ] ].map( ( c ) => new THREE.Vector3( c[ 0 ], c[ 1 ], c[ 2 ] ) );
	const first = M.pos.length / 3;
	for ( const d of n ) M.v( at.clone().addScaledVector( d, radius ), d, data );
	for ( let k = 0; k < 4; k ++ ) {

		M.tri( first + 4, first + ( k + 1 ) % 4, first + k );
		M.tri( first + 5, first + k, first + ( k + 1 ) % 4 );

	}

}

// ------------------------------------------------------------------ the corals

// A disc of vertices in rings round a centre, facing up (+y) or down: `rings` the shares of the way
// out at which a ring of `sectors` vertices lies, `at( f, a )` the point at the share f and the
// angle a (rad, from +x toward +z), `data` its aData. Its normals are its triangles'.
function disc( M: FloorMesh, rings: readonly number[], sectors: number, up: boolean, at: ( f: number, a: number ) => THREE.Vector3, data: ( f: number, a: number ) => [ number, number, number, number ] ): void {

	const first = M.pos.length / 3, i0 = M.idx.length, n = new THREE.Vector3( 0, up ? 1 : - 1, 0 );
	const centre = M.v( at( 0, 0 ), n, data( 0, 0 ) );
	for ( const f of rings ) for ( let k = 0; k < sectors; k ++ ) M.v( at( f, k / sectors * TAU ), n, data( f, k / sectors * TAU ) );
	const ring = ( i: number, k: number ) => centre + 1 + i * sectors + ( k % sectors );
	for ( let k = 0; k < sectors; k ++ ) up ? M.tri( centre, ring( 0, k + 1 ), ring( 0, k ) ) : M.tri( centre, ring( 0, k ), ring( 0, k + 1 ) );
	for ( let i = 0; i + 1 < rings.length; i ++ ) for ( let k = 0; k < sectors; k ++ ) {

		if ( up ) M.quad( ring( i, k ), ring( i, k + 1 ), ring( i + 1, k + 1 ), ring( i + 1, k ) );
		else M.quad( ring( i, k ), ring( i + 1, k ), ring( i + 1, k + 1 ), ring( i, k + 1 ) );

	}
	smoothNormals( M, first, i0 );

}

// A band round a model between an upper and a lower ring of `sectors` points, facing out.
function band( M: FloorMesh, sectors: number, upper: ( a: number ) => THREE.Vector3, lower: ( a: number ) => THREE.Vector3, data: ( a: number, top: boolean ) => [ number, number, number, number ] ): void {

	const first = M.pos.length / 3;
	for ( let k = 0; k <= sectors; k ++ ) {

		const a = k / sectors * TAU, out = new THREE.Vector3( Math.cos( a ), 0, Math.sin( a ) );
		M.v( upper( a ), out, data( a, true ) );
		M.v( lower( a ), out, data( a, false ) );

	}
	for ( let k = 0; k < sectors; k ++ ) M.quad( first + k * 2, first + k * 2 + 1, first + k * 2 + 3, first + k * 2 + 2 );

}

// an outline round a model: a circle rippled by harmonics of the angle (`from` to `to`, their
// amplitudes falling with their order from `amp` at the lowest, of random phases), as a factor of
// the radius at the angle `a`
function ripples( salt: number, from: number, to: number, amp: number ): ( a: number ) => number {

	const rng = mulberry32( salt ), waves: { n: number; amp: number; phase: number }[] = [];
	for ( let n = from; n <= to; n ++ ) waves.push( { n, amp: amp * from / n * ( 0.5 + rng() ), phase: rng() * TAU } );
	return ( a ) => {

		let r = 1;
		for ( const w of waves ) r += w.amp * Math.sin( w.n * a + w.phase );
		return r;

	};

}

// The table coral (`tableCoralGeometry`), Acropora hyacinthus: a horizontal plate of fused branches
// on a short, stout stalk. From above it is a solid disc: its outline a rough circle, lobed where
// the growth round its rim ran unevenly and notched deeply where it lagged; the plate thins from
// the stalk to the rim and rises a little toward it. The growing rim is the outer `1 - rim` of the
// way out, which alone is paler (FloorMaterial.ts `tablePaint`): a ring of vertices lies where it
// starts, on both levels, so the band is as thin on a far plate as on a near one. A colony's plate
// is raised by its tier, the stalk stretched to meet it (FloorLife.ts `tiers`), and its outline
// varies by colony (FloorMaterial.ts `warp`).
const TABLE = {
	// the plate's radius and its height on the stalk (m), its thickness at the centre and at the rim
	radius: 0.5, height: 0.14, thick: 0.035, rimThick: 0.012,
	// its rise toward the rim and its lean across it (m)
	rise: 0.03, lean: 0.015,
	// the outline's ripple (a share of the radius, the second harmonic's mean amplitude), and its
	// notches: their count, how deep they cut (a share of the radius, the deepest) and how wide they
	// are (rad)
	ripple: 0.09, notches: 5, notch: 0.34, notchWidth: 0.13,
	// where the growing rim starts (a share of the way out)
	rim: 0.94,
	// the stalk's radius at its foot and under the plate (m), and its foot under the floor (m)
	stalk: [ 0.045, 0.07 ], foot: - 0.1,
} as const;
/** Where a table's paler growing rim starts, as a share of the way out from its centre. */
export const TABLE_RIM = TABLE.rim;
// the plate's sectors round its rim, near, far and farthest (each level's a multiple of the next's),
// and the rings of its top and of its underside
const TABLE_SECTORS = [ 44, 22, 11 ] as const;
const TABLE_TOP = [ [ 0.3, 0.6, 0.85, TABLE.rim, 1 ], [ 0.6, TABLE.rim, 1 ], [ TABLE.rim, 1 ] ] as const;
const TABLE_UNDER = [ [ 0.5, 1 ], [ 1 ], [ 1 ] ] as const;
const TABLE_OUTLINE = ( () => {

	const rng = mulberry32( 0x7ab1 ), ripple = ripples( 0x7ab3, 2, 7, TABLE.ripple );
	// (each notch's centre on a vertex of the near and far levels' rims, so both cut it whole; the
	// farthest level's rim may pass by one, a pixel or two wide where that level is drawn)
	const step = TAU / TABLE_SECTORS[ 1 ], notches: { at: number; depth: number }[] = [];
	for ( let k = 0; k < TABLE.notches; k ++ ) notches.push( { at: Math.round( ( k + rng() * 0.6 ) / TABLE.notches * TAU / step ) * step, depth: TABLE.notch * ( 0.4 + 0.6 * rng() ) } );
	return { ripple, notches };

} )();

/** The table coral's reach from its stalk at angle `a` in its own frame (rad, from +x toward +z), at
 * scale 1 (m): its outline. */
export function tableReach( a: number ): number {

	let r = TABLE_OUTLINE.ripple( a );
	for ( const c of TABLE_OUTLINE.notches ) {

		const d = ( ( ( a - c.at + Math.PI ) % TAU + TAU ) % TAU - Math.PI ) / TABLE.notchWidth;
		r *= 1 - c.depth * Math.exp( - d * d );

	}
	return TABLE.radius * r;

}

/** The table coral's form for the layout's tiers (FloorLife.ts), at scale 1 (m): the stalk's height
 * and its radius at the top, how far the plate reaches below and above the stalk's top (its centre's
 * underside; its rim's top at the high side of its lean), and its farthest reach round the stalk. */
export const TABLE_FORM = ( () => {

	let reach = 0;
	for ( let k = 0; k < 720; k ++ ) reach = Math.max( reach, tableReach( k / 720 * TAU ) );
	return { stalk: TABLE.height, stalkRadius: TABLE.stalk[ 1 ], below: TABLE.thick * 0.5, above: TABLE.rise + TABLE.lean + TABLE.rimThick * 0.5, reach } as const;

} )();

/** A table Acropora: a thin solid plate of 0.5 m radius on a short stalk (TABLE). aData.w is the way
 * out from the plate's centre to its rim, .z 1 on its top and 0 on its underside. `far`: the far
 * level, or `'farthest'` the coarsest (the header). */
export function tableCoralGeometry( far: boolean | 'farthest' = false ): THREE.BufferGeometry {

	const T = TABLE, M = new FloorMesh(), level = far === 'farthest' ? 2 : far ? 1 : 0, sectors = TABLE_SECTORS[ level ];
	tube( M, [ new THREE.Vector3( 0, T.foot, 0 ), new THREE.Vector3( 0.01, T.height * 0.5, 0 ), new THREE.Vector3( 0, T.height, 0 ) ], ( t ) => T.stalk[ 0 ] + ( T.stalk[ 1 ] - T.stalk[ 0 ] ) * t * t, level > 0 ? 3 : 8, ( t ) => [ 0, FLOOR_PART.STALK, 0.5, t ] );
	// a point of the plate at `f` of the way out at angle `a`, on its top or its underside
	const surf = ( f: number, a: number, side: number ) => {

		const ro = tableReach( a ) * f, x = Math.cos( a ) * ro, z = Math.sin( a ) * ro;
		const thick = T.thick + ( T.rimThick - T.thick ) * f;
		return new THREE.Vector3( x, T.height + T.rise * f * f + T.lean * x / T.radius + side * thick * 0.5, z );

	};
	disc( M, TABLE_TOP[ level ], sectors, true, ( f, a ) => surf( f, a, 1 ), ( f ) => [ 0, FLOOR_PART.PLATE, 1, f ] );
	disc( M, TABLE_UNDER[ level ], sectors, false, ( f, a ) => surf( f, a, - 1 ), ( f ) => [ 0, FLOOR_PART.PLATE, 0, f ] );
	// the rim's edge
	band( M, sectors, ( a ) => surf( 1, a, 1 ), ( a ) => surf( 1, a, - 1 ), ( _a, top ) => [ 0, FLOOR_PART.PLATE, top ? 1 : 0, 1 ] );
	return M.build();

}

// The branching coral (`branchingCoralGeometry`), a staghorn Acropora: a piece of a thicket. A stand
// of staghorn is one mat of interlocked branches many metres across and a few tenths of a metre
// tall, and from above it shows two things: a dark mass, the shade between its branches, and the
// branches' tips standing out of it, paler. So a piece is a canopy and its bristles:
//   - the canopy: a low mound with a lobed outline (`ripple`), level across its top and rounded
//     down steeply at its edge, its top in hummocks (`lumps`, a share of its height, `lumpSize`
//     metres across); it lies `canopy` of the way up to the tips, the shade the branches stand out
//     of, and is painted with the tips too small to draw (FloorMaterial.ts `thicketPaint`). Under
//     its edge a skirt runs `skirt` metres down, so a piece on an uneven top shows no gap
//   - the bristles: branches from the canopy up to the thicket's height, spread evenly over it (a
//     golden-angle spiral, jittered), leaning every way in the middle, as a staghorn's branches
//     fork, and out past the outline at the edge, so the outline is ragged and two pieces that
//     overlap lock into one mat. Near: `count` of them `thick` metres across at the foot, each bent
//     up along its length; far: fewer, thicker (the far level keeps about the projected area of the
//     near one's), each a three-sided spike; farthest: half the far level's, twice as thick (the
//     same area), on a coarser canopy.
// The pieces overlap by about half of their width (FloorLife.ts THICKETS), each turned its own
// way and with its own outline and height (FloorMaterial.ts `warp`, `tall`), so a stand shows no
// grid.
const THICKET = {
	// the mean radius and the height (m), and the skirt's depth under the edge (m)
	radius: 1, height: FLOOR_HEIGHT.thicket, skirt: 0.3,
	// the outline's ripple (a share of the radius), the canopy's share of the height, its hummocks
	ripple: 0.15, canopy: 0.7, lumps: 0.5, lumpSize: 0.4,
	// the bristles, near and far: their count and their radius at the foot (m); their length (m) and
	// their tip's radius (a share of the foot's)
	count: [ 300, 130, 65 ], thick: [ 0.016, 0.03, 0.06 ], length: [ 0.12, 0.26 ], tip: 0.3,
} as const;
// the canopy's sectors round and its rings (shares of the way out), near, far and farthest
const THICKET_SECTORS = [ 48, 24, 12 ] as const;
const THICKET_RINGS = [ [ 0.2, 0.4, 0.6, 0.78, 0.92, 1 ], [ 0.35, 0.65, 0.88, 1 ], [ 0.5, 1 ] ] as const;
const thicketOutline = ripples( 0xb4a7, 3, 11, THICKET.ripple );
// the thicket's height at ( x, z ) (m): level across the top, rounded down at the edge, in hummocks
function thicketHeight( x: number, z: number ): number {

	const T = THICKET, rho = Math.min( Math.hypot( x, z ) / ( T.radius * thicketOutline( Math.atan2( z, x ) ) ), 1 );
	return T.height * Math.sqrt( 1 - rho ** 4 ) * ( 1 + T.lumps * 2 * fbm2( x / T.lumpSize + 3.1, z / T.lumpSize - 8.4, 2 ) );

}

/** A piece of a branching Acropora's thicket: a mat 2 m across and a third of a metre tall at scale 1
 * (THICKET).
 * aData.w is, on the canopy, its height as a share of the thicket's, and on a bristle the way from
 * its foot to its tip. */
export function branchingCoralGeometry( far: boolean | 'farthest' = false ): THREE.BufferGeometry {

	const T = THICKET, M = new FloorMesh(), level = far === 'farthest' ? 2 : far ? 1 : 0, sectors = THICKET_SECTORS[ level ];
	const at = ( f: number, a: number ) => {

		const ro = T.radius * thicketOutline( a ) * f, x = Math.cos( a ) * ro, z = Math.sin( a ) * ro;
		return new THREE.Vector3( x, T.canopy * thicketHeight( x, z ), z );

	};
	const shade = ( f: number, a: number ): [ number, number, number, number ] => [ 0, FLOOR_PART.CANOPY, 0.5, at( f, a ).y / ( T.canopy * T.height ) ];
	disc( M, THICKET_RINGS[ level ], sectors, true, at, shade );
	band( M, sectors, ( a ) => at( 1, a ), ( a ) => at( 1.03, a ).setY( - T.skirt ), () => [ 0, FLOOR_PART.CANOPY, 0.5, 0 ] );
	// the bristles
	const rng = mulberry32( level === 2 ? 0xb4aa : far ? 0xb4a9 : 0xb4a8 ), count = T.count[ level ], thick = T.thick[ level ], up = new THREE.Vector3( 0, 1, 0 );
	for ( let k = 0; k < count; k ++ ) {

		const a = k * 2.39996 + ( rng() - 0.5 ) * 0.6, rho = Math.sqrt( ( k + 0.5 ) / count ) * 0.97;
		const foot = at( rho, a );
		foot.y -= 0.03;
		// leaning every way in the middle, as a staghorn's branches fork, and out toward the edge
		const lean = 0.3 + 0.6 * rng() + 0.4 * rho ** 3, az = a + ( rng() - 0.5 ) * ( 1.4 + 4.9 * ( 1 - rho * rho ) );
		const dir = new THREE.Vector3( Math.sin( lean ) * Math.cos( az ), Math.cos( lean ), Math.sin( lean ) * Math.sin( az ) );
		const length = ( T.length[ 0 ] + ( T.length[ 1 ] - T.length[ 0 ] ) * rng() ) * ( 0.7 + 0.5 * rho );
		const seed = rng(), tip = foot.clone().addScaledVector( dir, length );
		const data = ( t: number ): [ number, number, number, number ] => [ 0, FLOOR_PART.BRANCH, seed, t ];
		if ( level > 0 ) spike( M, foot, tip, thick, data );
		else {

			// bent up along its length, as a staghorn's branch turns to the light
			const mid = foot.clone().addScaledVector( dir, length * 0.5 );
			tip.copy( mid ).addScaledVector( dir.addScaledVector( up, 0.5 ).normalize(), length * 0.5 );
			tube( M, [ foot, mid, tip ], ( t ) => thick * ( 1 - ( 1 - T.tip ) * t ), 4, data, true, 0.8 );

		}

	}
	return M.build();

}

// a three-sided spike from `foot` to `tip`, `radius` at its foot
function spike( M: FloorMesh, foot: THREE.Vector3, tip: THREE.Vector3, radius: number, data: ( t: number ) => [ number, number, number, number ] ): void {

	const dir = new THREE.Vector3().subVectors( tip, foot ).normalize();
	const u = new THREE.Vector3().crossVectors( dir, Math.abs( dir.y ) > 0.9 ? new THREE.Vector3( 1, 0, 0 ) : new THREE.Vector3( 0, 1, 0 ) ).normalize(), w = new THREE.Vector3().crossVectors( dir, u );
	const first = M.pos.length / 3, n = new THREE.Vector3(), p = new THREE.Vector3();
	for ( let k = 0; k < 3; k ++ ) {

		const a = k / 3 * TAU;
		n.copy( u ).multiplyScalar( Math.cos( a ) ).addScaledVector( w, Math.sin( a ) );
		M.v( p.copy( foot ).addScaledVector( n, radius ), n, data( 0 ) );

	}
	const end = M.v( tip, dir, data( 1 ) );
	for ( let k = 0; k < 3; k ++ ) M.tri( first + k, first + ( k + 1 ) % 3, end );

}

/** The black sea cucumber (Holothuria atra): a soft body 0.35 m long lying along +x in a slight S, thickest in the
 * middle and tapering to both ends, flattened beneath. */
export function seaCucumberGeometry( far = false ): THREE.BufferGeometry {

	const M = new FloorMesh();
	const segs = far ? 5 : 12, L = 0.35, R = 0.035;
	const pts: THREE.Vector3[] = [];
	for ( let k = 0; k <= segs; k ++ ) {

		const t = k / segs;
		pts.push( new THREE.Vector3( ( t - 0.5 ) * L, R * 0.75, 0.025 * Math.sin( t * TAU ) ) );

	}
	const first = M.pos.length / 3, i0 = M.idx.length;
	tube( M, pts, ( t ) => R * Math.max( Math.pow( Math.sin( Math.PI * t ), 0.45 ), 0.12 ), far ? 5 : 9, ( t ) => [ 0, FLOOR_PART.BODY, 0.5, t ], true );
	// flattened beneath: what lies below its axis is squashed onto the floor
	for ( let v = first; v < M.pos.length / 3; v ++ ) {

		const y = M.pos[ v * 3 + 1 ];
		M.pos[ v * 3 + 1 ] = y < R * 0.75 ? R * 0.75 - ( R * 0.75 - y ) * 0.6 : R * 0.75 + ( y - R * 0.75 ) * 0.8;

	}
	smoothNormals( M, first, i0 );
	return M.build();

}

// The sea stars (`seaStarGeometry`), lying flat on the floor, five arms round a disc. An arm is
// `arm` long from the centre and `half` wide on each side at its root, narrowing by `taper` of that
// to its tip, `high` at its ridge and round in section; the disc at the centre is a dome of radius
// `disc` and height `dome`. Each arm bends a little to one side (`bend`: the most its tip is moved, a
// share of its length), so no star is a regular figure. A horned star carries blunt cones on its
// ridges (`horns`: their places along the arm, their radius and their height, m), the near level
// only.
export const STARS = {
	slender: { arm: 0.13, half: 0.017, taper: 0.35, high: 0.015, disc: 0.03, dome: 0.017, bend: 0.12, horns: null },
	horned: { arm: 0.11, half: 0.034, taper: 0.62, high: 0.022, disc: 0.05, dome: 0.036, bend: 0.05, horns: { at: [ 0.2, 0.45, 0.68 ], radius: 0.008, height: 0.016 } },
} as const;
// the columns round a star (a multiple of 10: one on each arm's ridge and one in each gap) and the
// rings from its centre to its outline, near and far
const STAR_GRID = [ { cols: 60, rings: 6 }, { cols: 20, rings: 2 } ] as const;

/** A sea star of the form `form` (STARS): aData.w runs from 0 at its centre to 1 at an arm's tip,
 * aData.z is the arm's own number. */
export function seaStarGeometry( form: keyof typeof STARS, far = false ): THREE.BufferGeometry {

	const M = new FloorMesh(), S = STARS[ form ], grid = STAR_GRID[ far ? 1 : 0 ], sector = TAU / 5;
	const rng = mulberry32( form === 'slender' ? 0x57a1 : 0x57a2 );
	const bends = Array.from( { length: 5 }, () => ( rng() * 2 - 1 ) * S.bend * S.arm ), shades = Array.from( { length: 5 }, () => rng() );
	const first = M.pos.length / 3, i0 = M.idx.length, up = new THREE.Vector3( 0, 1, 0 ), p = new THREE.Vector3();
	// the half-width of an arm `along` it (m from the centre)
	const halfAt = ( along: number ) => S.half * ( 1 - S.taper * Math.min( along / S.arm, 1 ) );
	// the point at the share `rho` of the way out along the column at the angle `a`: in its arm's
	// frame, `along` the arm and `across` it
	const at = ( a: number, rho: number ) => {

		const k = Math.round( a / sector ) % 5, phi = a - Math.round( a / sector ) * sector;
		// the outline along this column: the arm's side, or its tip
		const c = Math.cos( phi ), s = Math.abs( Math.sin( phi ) );
		const side = S.half / ( s + S.half * S.taper * c / S.arm ), out = Math.min( side, S.arm / c );
		const r = rho * out, along = r * c, across = r * Math.sin( phi );
		const w = Math.min( Math.abs( across ) / halfAt( along ), 1 ), end = Math.min( along / S.arm, 1 );
		const ridge = S.high * ( 1 - 0.45 * end ) * Math.sqrt( Math.max( 0, 1 - w * w ) ) * Math.sqrt( Math.max( 0, 1 - end ** 6 ) );
		const dome = r < S.disc ? S.dome * Math.sqrt( 1 - ( r / S.disc ) ** 2 ) : 0;
		// (the arm's own bend, across it, growing with the square of the way along)
		const moved = across + bends[ k ] * end * end, axis = k * sector;
		p.set( along * Math.cos( axis ) - moved * Math.sin( axis ), rho >= 1 ? 0 : 0.003 + Math.max( ridge, dome ), along * Math.sin( axis ) + moved * Math.cos( axis ) );
		return [ 0, FLOOR_PART.ARM, shades[ k ], end ] as [ number, number, number, number ];

	};
	const centre = M.v( p.set( 0, 0.003 + Math.max( S.high, S.dome ), 0 ), up, [ 0, FLOOR_PART.ARM, 0.5, 0 ] );
	const rows: number[] = [];
	for ( let i = 1; i <= grid.rings; i ++ ) {

		rows.push( M.pos.length / 3 );
		// (the rings crowd toward the outline, where the section turns down)
		const rho = 1 - ( 1 - i / grid.rings ) ** 1.6;
		for ( let k = 0; k < grid.cols; k ++ ) {

			const d = at( k / grid.cols * TAU, rho );
			M.v( p, up, d );

		}

	}
	for ( let k = 0; k < grid.cols; k ++ ) M.tri( centre, rows[ 0 ] + ( k + 1 ) % grid.cols, rows[ 0 ] + k );
	for ( let i = 0; i + 1 < rows.length; i ++ ) for ( let k = 0; k < grid.cols; k ++ ) {

		const k1 = ( k + 1 ) % grid.cols;
		M.quad( rows[ i ] + k, rows[ i ] + k1, rows[ i + 1 ] + k1, rows[ i + 1 ] + k );

	}
	smoothNormals( M, first, i0 );
	if ( S.horns && ! far ) {

		const H = S.horns;
		const horn = ( x: number, z: number, y: number, size: number, shade: number ) => tube( M, [ new THREE.Vector3( x, y - 0.002, z ), new THREE.Vector3( x, y + H.height * size * 0.6, z ) ], ( t ) => H.radius * size * ( 1 - 0.45 * t ), 6, () => [ 0, FLOOR_PART.HORN, shade, 1 ], true, 1.2 );
		horn( 0, 0, 0.003 + S.dome, 1.1, 0.5 );
		for ( let k = 0; k < 5; k ++ ) H.at.forEach( ( f, j ) => {

			at( k * sector, f * 0.999 );
			// (on the arm's ridge at that place, bent as the arm is)
			const along = f * S.arm, axis = k * sector, moved = bends[ k ] * f * f;
			horn( along * Math.cos( axis ) - moved * Math.sin( axis ), along * Math.sin( axis ) + moved * Math.cos( axis ), p.y, 1 - 0.22 * j, shades[ k ] );

		} );

	}
	return M.build();

}

// The giant clam (`giantClamGeometry`), Tridacna: a shell `length` long along x at scale 1, set in
// the rock with its hinge down and its gape up, `sunk` of its `height` under the floor, as the species
// sits bored into the reef's rock. Each valve is folded into `folds` broad radial folds that rise from
// the hinge, `fold` deep at the rim; the two valves' folds interlock where they meet, so the gape runs
// in a zigzag. Below the gape the shell swells `belly` wider on each side at its middle and narrows to
// the hinge, `hinge` wide on each side. The mantle fills the gape, `gape` wide, swelling `swell` over
// the rim in two lobes either side of a groove along the midline (`groove`: the share of the swell it
// takes, over `grooveWidth` of the half-width either side), and spills `spill` out over the shell's
// rim, its edge ruffled (`ruffle`: a share of the spill, `ruffles` round it) and turned `lip` down
// over the rim. On the midline toward one end the exhalant siphon stands as a short tube (`siphon`:
// its place along the half-length, its radius and its height; the near level only). The far level
// keeps the gape and the shell above the floor in fewer columns, without the folds, the ruffles or
// the siphon.
export const CLAM = {
	length: 0.28, gape: 0.11, height: 0.13, sunk: 0.07, belly: 0.09, hinge: 0.006, folds: 5, fold: 0.01,
	swell: 0.022, groove: 0.3, grooveWidth: 0.3, spill: 0.014, ruffle: 0.35, ruffles: 13, lip: 0.012,
	siphon: { at: 0.55, radius: 0.011, height: 0.012 },
} as const;
// the columns round the clam, the shell's rows and the mantle's rings inside the rim, near and far
const CLAM_GRID = [ { cols: 60, shell: 6, mantle: 5 }, { cols: 16, shell: 1, mantle: 2 } ] as const;
// the siphon's columns
const SIPHON_SIDES = 10;

/** The giant clam (Tridacna), set hinge down in the rock, its mantle open over the
 * gape: see CLAM. */
export function giantClamGeometry( far = false ): THREE.BufferGeometry {

	const M = new FloorMesh(), C = CLAM, grid = CLAM_GRID[ far ? 1 : 0 ], cols = grid.cols;
	const lx = C.length / 2, gz = C.gape / 2, rim = C.height - C.sunk;
	// the folds' zigzag at the rim at the angle a round the clam (m along z)
	const fold = ( a: number ) => far ? 0 : C.fold * Math.cos( 2 * C.folds * a );
	const p = new THREE.Vector3(), up = new THREE.Vector3( 0, 1, 0 );
	const first = M.pos.length / 3, i0 = M.idx.length;
	// a ring of `cols` vertices round the clam, each placed by `at( a )` into p
	const ringOf = ( at: ( a: number ) => void, d: [ number, number, number, number ] ) => {

		const start = M.pos.length / 3;
		for ( let k = 0; k < cols; k ++ ) {

			at( k / cols * TAU );
			M.v( p, up, d );

		}
		return start;

	};
	// the quads between each ring and the next, outward or downward
	const quads = ( rows: number[] ) => {

		for ( let i = 0; i + 1 < rows.length; i ++ ) for ( let k = 0; k < cols; k ++ ) {

			const k1 = ( k + 1 ) % cols;
			M.quad( rows[ i ] + k, rows[ i ] + k1, rows[ i + 1 ] + k1, rows[ i + 1 ] + k );

		}

	};

	// the shell, from its rim down to the hinge (the far level: to just under the floor), aData.w
	// 1 at the rim and 0 at the hinge
	const bottom = far ? ( rim + 0.01 ) / C.height : 1;
	const shell: number[] = [];
	for ( let i = 0; i <= grid.shell; i ++ ) {

		const t = bottom * i / grid.shell;
		const sx = lx * ( 1 - 0.5 * t * t ), sz = ( gz + C.belly * t ) * ( 1 - t * t ) + C.hinge * t * t;
		shell.push( ringOf( ( a ) => p.set( sx * Math.cos( a ), rim - C.height * t, sz * Math.sin( a ) + fold( a ) * ( 1 - t ) ), [ 0, FLOOR_PART.SHELL, 0.5, 1 - t ] ) );

	}
	quads( shell );
	if ( ! far ) {

		const hinge = M.v( p.set( 0, rim - C.height, 0 ), up, [ 0, FLOOR_PART.SHELL, 0.5, 0 ] ), last = shell[ shell.length - 1 ];
		for ( let k = 0; k < cols; k ++ ) M.tri( last + k, last + ( k + 1 ) % cols, hinge );

	}

	// the mantle, from the centre out to the rim (aData.w the share of the way, 1 on the spill), its
	// lobes rising over the rim and rolling down over it; the zigzag fades in toward the rim, so the
	// midline runs straight
	const lift = C.lip * 0.4;
	const mantleAt = ( a: number, rho: number ) => {

		const across = rho * Math.sin( a ) / C.grooveWidth, r3 = rho * rho * rho;
		return p.set( rho * lx * Math.cos( a ), rim + ( C.swell * ( 1 - r3 ) ) * ( 1 - C.groove * Math.exp( - across * across ) ) + lift * r3, rho * gz * Math.sin( a ) + rho * r3 * fold( a ) );

	};
	// the spill: out along the rim's outward normal (the ellipse's), ruffled
	const spillAt = ( a: number, out: number, y: number ) => {

		const nx = Math.cos( a ) / lx, nz = Math.sin( a ) / gz, l = Math.hypot( nx, nz );
		const s = out * ( 1 + ( far ? 0 : C.ruffle * Math.sin( C.ruffles * a + 0.7 ) ) );
		return p.set( lx * Math.cos( a ) + s * nx / l, y, gz * Math.sin( a ) + fold( a ) + s * nz / l );

	};
	const centre = M.v( mantleAt( 0, 0 ), up, [ 0, FLOOR_PART.MANTLE, 0.5, 0 ] );
	const mantle: number[] = [];
	for ( let i = 1; i <= grid.mantle; i ++ ) {

		const rho = i / grid.mantle;
		mantle.push( ringOf( ( a ) => mantleAt( a, rho ), [ 0, FLOOR_PART.MANTLE, 0.5, rho ] ) );

	}
	if ( ! far ) mantle.push( ringOf( ( a ) => spillAt( a, C.spill, rim + lift * 0.75 ), [ 0, FLOOR_PART.MANTLE, 0.5, 1 ] ) );
	mantle.push( ringOf( ( a ) => spillAt( a, C.spill * ( far ? 0.8 : 0.6 ), rim - C.lip * ( far ? 0.5 : 1 ) ), [ 0, FLOOR_PART.MANTLE, 0.5, 1 ] ) );
	for ( let k = 0; k < cols; k ++ ) M.tri( centre, mantle[ 0 ] + ( k + 1 ) % cols, mantle[ 0 ] + k );
	quads( mantle );

	if ( ! far ) {

		// the exhalant siphon on the midline: from the dark hollow of its opening over its rim and down
		// to its foot in the mantle (aData.w 1 in the opening, 0 at the foot)
		const S = C.siphon, x = S.at * lx, foot = mantleAt( 0, S.at ).y - 0.003, top = foot + S.height;
		const hollow = M.v( p.set( x, top - 0.008, 0 ), up, [ 0, FLOOR_PART.SIPHON, 0.5, 1 ] );
		const rows: number[] = [];
		for ( const [ r, y, w ] of [ [ S.radius * 0.55, top - 0.003, 1 ], [ S.radius * 0.75, top, 0.8 ], [ S.radius, foot, 0 ] ] ) {

			rows.push( M.pos.length / 3 );
			for ( let k = 0; k < SIPHON_SIDES; k ++ ) {

				const a = k / SIPHON_SIDES * TAU;
				M.v( p.set( x + r * Math.cos( a ), y, r * Math.sin( a ) ), up, [ 0, FLOOR_PART.SIPHON, 0.5, w ] );

			}

		}
		for ( let k = 0; k < SIPHON_SIDES; k ++ ) M.tri( hollow, rows[ 0 ] + ( k + 1 ) % SIPHON_SIDES, rows[ 0 ] + k );
		for ( let i = 0; i + 1 < rows.length; i ++ ) for ( let k = 0; k < SIPHON_SIDES; k ++ ) {

			const k1 = ( k + 1 ) % SIPHON_SIDES;
			M.quad( rows[ i ] + k, rows[ i ] + k1, rows[ i + 1 ] + k1, rows[ i + 1 ] + k );

		}

	}
	smoothNormals( M, first, i0 );
	return M.build();

}
