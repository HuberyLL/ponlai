import * as THREE from 'three/webgpu';
import { mulberry32, type Rng } from '../../render/data.ts';
import { FloorMesh, ribbon, tube, blob, smoothNormals, dirAt, ShadeMedium, bakeShade, type ShadeMarch } from './FloorMesh.ts';

// The sea floor's fixed life as models, built in code at a reference individual's size in metres.
//
// Each model stands on its base at the origin, growing up +y (the instance turns it onto the floor
// or the stone it grows on, FloorLife.ts). Its vertices carry aData:
//   x the flex: how far the water moves the point (0 at the holdfast, 1 at a free tip), which the
//     material's sway (FloorMaterial.ts) takes as it is
//   y the part (PART below), which the painter reads
//   z a random number per piece (a leaf, a branch, a polyp), for its own shade
//   w the place along the piece (0 at its base, 1 at its tip; a plate's distance from its centre; on
//     a coral's branch the nearness to its tip, 1 there and 0 from `ACROPORA.pale` down)
// and aSide, the half-width vector of a ribbon at that vertex (zero elsewhere): the material widens a
// leaf seen from far along it, so that a blade narrower than a pixel keeps its coverage (fewer
// blades, each wider) instead of flickering. A model with its own shade baked (the branching coral,
// the soft coral and the Sargassum: FloorMesh.ts `bakeShade`) carries aLight too: the
// share of the sky (x) and of the sun's cone under the water (y) that the point sees past the
// model's own parts. The models are built with FloorMesh.ts's mesh and primitives.
//
// The reference sizes (the instance's scale multiplies them):
//   - the seagrasses (Thalassia hemprichii, Cymodocea rotundata): a clump some 0.4 m across of
//     twelve to sixteen shoots, each of two to five strap leaves from a flat sheath, in one plane
//     (the leaves of a shoot are two-ranked), arching over as they rise (SEAGRASS)
//   - table coral (Acropora hyacinthus): a rippled plate of 0.5 m radius and 4.5 cm thick at its
//     centre on a short stalk, its rim fringed with branchlets about 4 cm long, 1.2 cm thick and
//     2.6 cm apart
//   - branching coral (Acropora): a thicket of tapering branches 1.3 to 3 cm thick, 0.55 m across
//     and 0.3 m tall, its holes open between them
//   - massive coral (Porites): a head of 0.5 m radius and 0.42 m high built of rounded lobes, its top
//     a little flattened, its base tucked in and sunk 0.1 m into the floor
//   - a microatoll (Porites grown up to the low water): a flat dead top 0.5 m in radius, 0.4 m over the
//     floor, on its living rim and sides, its outline lobed
//   - soft coral (Dendronephthya): a translucent stalk 5 cm thick at its foot, branching into twigs
//     that end in bundles of coloured polyps 2.4 to 3.6 cm across, crowded on a lobed crown 0.3 m
//     across; 0.37 m tall
//   - sea fan (a gorgonian, Melithaea, Annella): a cupped fan of branches in one plane, 0.6 m wide
//     and 0.5 m tall, from 2 cm thick at its foot to 3.6 mm at its twigs, which lie a centimetre or
//     two apart, some joined in a net
//   - long-spined urchin (Diadema setosum): a test of 7 cm with spines to 0.2 m
//   - a rock block of an outcrop's rubble: a lobed boulder 1 m across and some 0.4 m high, its
//     upper side the surface the outcrop's settlers grow on (`rockBlockSurface`)
//   - Sargassum: a clump of six plants up to 1.25 m tall from a patch of rock some 0.8 m across,
//     each a short stem branching into three to five main branches that the air bladders hold up,
//     set with laterals up to 24 cm long, longest in the upper middle and set closest toward the
//     top, each bearing nine oblong leaves 4 to 7 cm long (smaller up the plant); the clumps'
//     canopies meet over the rock, as a bed's do (FloorLife.ts sets about one a square metre)
//   - a sea cucumber (Holothuria leucospilota): a soft black body 0.35 m long and 7 cm thick,
//     lying on the floor in a slight S, flattened beneath
//   - a small giant clam (Tridacna maxima): a fluted shell 0.28 m long, set hinge down in the rock
//     with 6 cm of it above the floor, its mantle filling the gape 0.11 m wide and spilling over the
//     shell's rim

export const FLOOR_PART = { LEAF: 0, STIPE: 1, BLADE: 2, PLATE: 3, STALK: 4, BRANCH: 5, DOME: 6, POLYP: 7, FAN: 8, TEST: 9, SPINE: 10, ROCK: 11, BODY: 12, SHELL: 13, MANTLE: 14, SIPHON: 15 } as const;

/** The models' heights at scale 1 (m) of the kinds that reach up into the water, for keeping them
 * under the surface (FloorLife.ts). */
export const FLOOR_HEIGHT = { sargassum: 1.25 } as const;

const TAU = Math.PI * 2;
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

// ------------------------------------------------------------------ the kinds

// A seagrass's clump (`seagrassGeometry`), at scale 1 (m): `shoots` shoots within `spread` of its
// centre, overlapping its neighbours' (FloorLife.ts `meadow` sets one each 0.3 m square), some 150
// to 200 a square metre where the meadow is full, as a tropical meadow's are (a few hundred to a
// thousand and more). Each shoot is a flat sheath `sheath` tall from which its strap leaves rise in
// one plane (they are two-ranked), the youngest innermost and shortest, the oldest longest and
// widest; a leaf rises and arches over toward its tip (`bend`: Thalassia's leaves are curved like a
// sickle, Cymodocea's straighter), and the clump's shoots lean together, as a meadow's do in the
// current. The far level keeps each shoot's longest leaf in three segments without the sheath's
// row, widened to keep the shoot's leaf area. The species, at sizes within their usual ranges on
// warm reef flats (the instance's scale and the meadow's depth vary them):
//   - Thalassia hemprichii: two to five leaves 20 to 38 cm long and 4 to 10 mm wide, curved, from a
//     sheath some 4 cm tall
//   - Cymodocea rotundata: two to four leaves 8 to 15 cm long and 2 to 4 mm wide, nearly straight,
//     their tips rounded
const SEAGRASS = {
	thalassia: { shoots: 12, spread: 0.2, leaves: [ 2, 5 ], length: [ 0.2, 0.38 ], half: [ 0.002, 0.0052 ], sheath: 0.04, segments: 5, bend: 1.3, salt: 0x2057 },
	cymodocea: { shoots: 16, spread: 0.18, leaves: [ 2, 4 ], length: [ 0.08, 0.15 ], half: [ 0.001, 0.002 ], sheath: 0.03, segments: 4, bend: 0.6, salt: 0x2c7d },
} as const;
export type Seagrass = keyof typeof SEAGRASS;

// a leaf: its length, half-width, way out of the sheath, lean and bend (rad), twist, random number,
// and its shoot's root and tilt (the clump's lean, as a horizontal offset per metre of height)
interface SeagrassLeaf { L: number; half: number; ph: number; lean: number; bend: number; twist: number; seed: number; root: THREE.Vector3; tilt: THREE.Vector3 }

const seagrassMade: Partial<Record<Seagrass, SeagrassLeaf[][]>> = {};

function seagrassShoots( species: Seagrass ): SeagrassLeaf[][] {

	const made = seagrassMade[ species ];
	if ( made ) return made;
	const E = SEAGRASS[ species ], rng = mulberry32( E.salt ), shoots: SeagrassLeaf[][] = [];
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
	return seagrassMade[ species ] = shoots;

}

/** A clump of a seagrass (`seagrassShoots`, SEAGRASS): its shoots some 0.4 m across of two to five
 * strap leaves, two-ranked, arching over as they rise. aData.x is the arc length from the floor. */
export function seagrassGeometry( species: Seagrass, far = false ): THREE.BufferGeometry {

	const E = SEAGRASS[ species ], M = new FloorMesh(), segments = far ? 3 : E.segments;
	for ( const shoot of seagrassShoots( species ) ) {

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

// The Sargassum's clump (`sargassumPlants`), at scale 1 (m): SARGASSUM.plants plants from one
// patch of rock (the first at its centre, the rest SARGASSUM.patch metres out), each a short stem
// from its holdfast branching into a few main branches that the air bladders hold up, leaning out
// and curving further out toward the top, so the plants' canopies interleave and the clumps' meet,
// closed over the rock as a bed's canopy is. Each main branch bears its laterals in a spiral (a
// golden-angle turn apart), set closer toward the top, longest in the upper middle and flattening
// toward the horizontal there; each lateral bears its leaves alternate, at some 50 degrees to it,
// the last at its tip, oblong, smaller up the plant and toward the lateral's tip. The upper third
// holds most of the leaf area, as a bed's canopy does.
const SARGASSUM = {
	plants: 6, patch: [ 0.12, 0.42 ], stem: 0.05, branches: [ 3, 5 ], laterals: 24, leaves: 9,
	// a leaf's length and its greatest half-width
	leaf: [ 0.04, 0.07 ], half: 0.0075,
	// the radii of the main branches and the laterals
	axis: 0.003, lateral: 0.0015,
} as const;
// a leaf's half-width along it, over its greatest: oblong, widest past the middle and blunt at the
// tip; and the mean of the leaf drawn through three points of it, which the far level's cards keep
const oblong = ( v: number ) => v < 0.67 ? 0.35 + 0.97 * v : 1 - 1.65 * ( v - 0.67 );
const OBLONG_MEAN = ( oblong( 0 ) + 2 * oblong( 0.5 ) + oblong( 1 ) ) / 4;// the medium's cells and the rays through the canopy (m), to its height
const CANOPY_SHADE_CELL = 0.04;
const CANOPY_SHADE: ShadeMarch = { start: 0.04, step: 0.03, reach: 1.4, twoSided: true };

interface SargassumLeaf { pts: THREE.Vector3[]; flat: THREE.Vector3; len: number; s: number; seed: number }
interface SargassumLateral { at: THREE.Vector3; end: THREE.Vector3; dir: THREE.Vector3; s: number; seed: number; leaves: SargassumLeaf[] }
interface SargassumBranch { axis: THREE.Vector3[]; arc: number[]; t: number[]; seed: number; laterals: SargassumLateral[] }

let sargassum: { branches: SargassumBranch[]; medium: ShadeMedium } | null = null;

/** The Sargassum's clump, shared by both levels, and its medium for the shade. */
function sargassumPlants(): { branches: SargassumBranch[]; medium: ShadeMedium } {

	if ( sargassum ) return sargassum;
	const F = SARGASSUM, up = new THREE.Vector3( 0, 1, 0 ), branches: SargassumBranch[] = [];
	for ( let p = 0; p < F.plants; p ++ ) {

		const rng = mulberry32( 0x5a29 + p * 0x9e37 );
		const a0 = p / F.plants * TAU + rng() * 0.8, r0 = p === 0 ? 0 : F.patch[ 0 ] + ( F.patch[ 1 ] - F.patch[ 0 ] ) * Math.sqrt( rng() );
		const base = new THREE.Vector3( Math.cos( a0 ) * r0, 0, Math.sin( a0 ) * r0 );
		const H = FLOOR_HEIGHT.sargassum * ( 0.78 + 0.22 * rng() );
		const nb = F.branches[ 0 ] + Math.floor( rng() * ( F.branches[ 1 ] - F.branches[ 0 ] + 1 ) );
		for ( let b = 0; b < nb; b ++ ) {

			const az = a0 + b / nb * TAU + ( rng() - 0.5 ) * 0.8;
			const out = new THREE.Vector3( Math.cos( az ), 0, Math.sin( az ) );
			const L = ( H - F.stem ) * ( 0.75 + 0.25 * rng() ), lean = 0.1 + 0.12 * rng(), spread = 0.16 + 0.1 * rng();
			const seed = rng(), segs = 6;
			// the stem, then the branch: out by lean t + spread t^2 of its length at t
			const axis = [ base.clone() ], ts = [ 0 ];
			for ( let k = 0; k <= segs; k ++ ) {

				const t = k / segs;
				axis.push( base.clone().addScaledVector( up, F.stem + L * t ).addScaledVector( out, L * ( lean * t + spread * t * t ) ) );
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
				const t = 0.08 + 0.9 * ( 1 - Math.pow( 1 - ( l + 0.3 + 0.4 * rng() ) / F.laterals, 1.6 ) );
				const { at, s } = along( t );
				const ph = az + l * 2.39996 + rng() * 0.4;
				const lo = new THREE.Vector3( Math.cos( ph ), 0, Math.sin( ph ) ), across = new THREE.Vector3( - lo.z, 0, lo.x );
				const len = Math.max( 0.05, 0.2 * ( 1 - 2.4 * ( t - 0.62 ) ** 2 ) ) * ( 0.8 + 0.4 * rng() );
				// its rise over the horizontal (rad): steeper low on the branch, flatter in the canopy
				const e = 0.7 - 0.4 * t + ( rng() - 0.5 ) * 0.3;
				const dir = lo.clone().multiplyScalar( Math.cos( e ) ).addScaledVector( up, Math.sin( e ) ).normalize();
				const end = at.clone().addScaledVector( dir, len );
				const leaves: SargassumLeaf[] = [];
				for ( let f = 0; f < F.leaves; f ++ ) {

					const u = 0.12 + 0.88 * f / ( F.leaves - 1 ), q = at.clone().lerp( end, u ), side = f % 2 ? 1 : - 1;
					const sp = f === F.leaves - 1 ? 0.15 : 0.85;
					const leafDir = dir.clone().multiplyScalar( Math.cos( sp ) ).addScaledVector( across, side * Math.sin( sp ) ).addScaledVector( up, 0.2 ).normalize();
					const llen = ( F.leaf[ 0 ] + ( F.leaf[ 1 ] - F.leaf[ 0 ] ) * rng() ) * ( 1 - 0.35 * t ) * ( 1 - 0.3 * u );
					const roll = ( rng() - 0.5 ) * 1.0;
					const flat = new THREE.Vector3().crossVectors( leafDir, up ).normalize().applyAxisAngle( leafDir, roll );
					const pts = [ 0, 0.5, 1 ].map( ( v ) => q.clone().addScaledVector( leafDir, llen * v ) );
					leaves.push( { pts, flat, len: llen, s: s + len * u, seed: rng() } );

				}
				laterals.push( { at, end, dir, s, seed: rng(), leaves } );

			}
			branches.push( { axis, arc, t: ts, seed, laterals } );

		}

	}
	// the medium: the leaves (half their one-sided area, along the midrib), the laterals and the
	// main branches
	const lo = new THREE.Vector3( Infinity, Infinity, Infinity ), hi = new THREE.Vector3( - Infinity, - Infinity, - Infinity );
	for ( const B of branches ) for ( const L of B.laterals ) for ( const f of L.leaves ) for ( const q of f.pts ) lo.min( q ), hi.max( q );
	for ( const B of branches ) for ( const q of B.axis ) lo.min( q ), hi.max( q );
	lo.subScalar( 0.06 ), hi.addScalar( 0.06 );
	const medium = new ShadeMedium( lo, hi, CANOPY_SHADE_CELL );
	for ( const B of branches ) {

		for ( let k = 1; k < B.axis.length; k ++ ) medium.addBranch( B.axis[ k - 1 ], B.axis[ k ], F.axis );
		for ( const L of B.laterals ) {

			medium.addBranch( L.at, L.end, F.lateral );
			for ( const f of L.leaves ) for ( const q of f.pts ) medium.add( q, f.len * 2 * F.half * OBLONG_MEAN / 2 / f.pts.length );

		}

	}
	return sargassum = { branches, medium };

}

/** A clump of Sargassum (`sargassumPlants`), its own shade baked (aLight). aData.x is the arc length
 * from the holdfast, .w the height along the main branch. The far level draws every other lateral up
 * each main branch as one card standing for its leaves and the next lateral's, as a tree's distant
 * level keeps fewer leaves, each grown by those it drops: from the lateral's foot past its tip by
 * half a leaf, widening toward the tip as the leaves fan out, its area theirs, facing up as they do;
 * and no axes, under a pixel where it draws. It draws every clump under the kind's switch
 * (FloorLife.ts `lodPixels`), a few to a few tens of pixels tall from the game's views, where a leaf
 * is a pixel or less across. */
export function sargassumGeometry( far = false ): THREE.BufferGeometry {

	const F = SARGASSUM, { branches, medium } = sargassumPlants(), M = new FloorMesh(), up = new THREE.Vector3( 0, 1, 0 );
	const leafArea = ( L: SargassumLateral ) => L.leaves.reduce( ( sum, f ) => sum + f.len * 2 * F.half * OBLONG_MEAN, 0 );
	const laterals = branches.flatMap( ( B ) => B.laterals.flatMap( ( L, l ) => far && l % 2 ? [] : [ {
		L, t: ( L.s - F.stem ) / ( B.arc[ B.arc.length - 1 ] - F.stem ),
		area: far ? leafArea( L ) + ( B.laterals[ l + 1 ] ? leafArea( B.laterals[ l + 1 ] ) : 0 ) : 0,
	} ] ) );
	for ( const { L, t, area } of laterals ) {

		if ( far ) {

			const mean = L.leaves.reduce( ( sum, f ) => sum + f.len, 0 ) / L.leaves.length;
			const tip = L.end.clone().addScaledVector( L.dir, mean * 0.5 ), length = tip.distanceTo( L.at );
			// the card's half-width: 0.3 of its mean width at the foot, 0.7 at the tip
			const width = area / length;
			const across = new THREE.Vector3().crossVectors( L.dir, up ).normalize();
			ribbon( M, [ L.at, tip ], [ across, across ], ( v ) => width * ( 0.3 + 0.4 * v ), ( v ) => [ L.s + length * v, FLOOR_PART.BLADE, L.seed, t ] );
			continue;

		}
		const len = L.at.distanceTo( L.end );
		tube( M, [ L.at, L.end ], ( u ) => F.lateral * ( 1 - 0.5 * u ), 3, ( u ) => [ L.s + len * u, FLOOR_PART.STIPE, L.seed, t ] );
		for ( const f of L.leaves ) ribbon( M, f.pts, f.pts.map( () => f.flat ), ( v ) => F.half * oblong( v ), ( v ) => [ f.s + f.len * v, FLOOR_PART.BLADE, f.seed, t ] );

	}
	if ( ! far ) for ( const B of branches ) {

		const last = B.arc.length - 1;
		tube( M, B.axis, ( t ) => F.axis * ( 1 - 0.5 * t ), 3, ( t ) => {

			const k = Math.round( t * last );
			return [ B.arc[ k ], FLOOR_PART.STIPE, B.seed, B.t[ k ] ];

		} );

	}
	bakeShade( M, medium, CANOPY_SHADE );
	return M.build();

}

/** Holothuria leucospilota: a soft body 0.35 m long lying along +x in a slight S, thickest in the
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

// The table coral (`tableCoralGeometry`), Acropora hyacinthus: a horizontal plate of fused
// branches on a short, stout stalk. Its outline is a rough circle, rippled where the growth round
// its rim ran unevenly and notched where it lagged; the plate thins from the stalk to the rim and
// rises a little toward it. Its rim is fringed with short radial branchlets with gaps
// between them, the plate's branches running out free (the near level; the far level's plate reaches
// as far out instead, its rim the paler band of the growing edge). The top's brush of short upright
// branchlets is painted (FloorMaterial.ts `coralPaint`). A colony's plate is raised by its tier, the
// stalk stretched to meet it (FloorLife.ts `tiers`), and its outline varies by colony
// (FloorMaterial.ts `warp`).
const TABLE = {
	// the plate's radius and its height on the stalk (m), its thickness at the centre and at the rim
	radius: 0.5, height: 0.18, thick: 0.045, rimThick: 0.014,
	// the outline's ripple (a share of the radius, the third harmonic's mean amplitude), and its
	// notches: their count, how deep they cut (a share of the radius, the deepest) and how wide they
	// are (rad)
	ripple: 0.04, notches: 3, notch: 0.22, notchWidth: 0.09,
	// the fringe: the branchlets' count, their mean length (a share of the radius) and their radius at
	// the root (m)
	fingers: 120, fingerLength: 0.08, finger: 0.006,
} as const;

// the plate's sectors round its rim, near and far
const TABLE_SECTORS = [ 48, 24 ] as const;
// the outline: a circle rippled by harmonics of the angle (from the third to the ninth, their
// amplitudes falling with their order, of random phases) and cut by a few notches where the growth
// lagged
const TABLE_OUTLINE = ( () => {

	const rng = mulberry32( 0x7ab1 );
	const waves: { n: number; amp: number; phase: number }[] = [], notches: { at: number; depth: number }[] = [];
	for ( let n = 3; n <= 9; n ++ ) waves.push( { n, amp: TABLE.ripple * 3 / n * ( 0.5 + rng() ), phase: rng() * TAU } );
	// (each notch's centre on a vertex of both levels' rims, so both cut it whole)
	const step = TAU / TABLE_SECTORS[ 1 ];
	for ( let k = 0; k < TABLE.notches; k ++ ) notches.push( { at: Math.round( ( k + rng() * 0.6 ) / TABLE.notches * TAU / step ) * step, depth: TABLE.notch * ( 0.4 + 0.6 * rng() ) } );
	return { waves, notches };

} )();
// the plate's outline radius at angle `a` (rad, from +x toward +z), at scale 1 (m)
function tableRim( a: number ): number {

	let r = 1;
	for ( const w of TABLE_OUTLINE.waves ) r += w.amp * Math.sin( w.n * a + w.phase );
	for ( const c of TABLE_OUTLINE.notches ) {

		const d = ( ( ( a - c.at + Math.PI ) % TAU + TAU ) % TAU - Math.PI ) / TABLE.notchWidth;
		r *= 1 - c.depth * Math.exp( - d * d );

	}
	return TABLE.radius * r;

}
// the plate's rise toward its rim and its lean across it (m, at scale 1), the fringe's longest
// branchlet (a share of its mean) and the root of a branchlet (a share of the plate's solid reach)
const TABLE_RISE = 0.04, TABLE_LEAN = 0.02, FINGER_LONGEST = 1.3, FINGER_ROOT = 0.96;
// how far a branchlet curls up over its length
const FINGER_CURL = 0.08;
// the near level's solid plate reaches the fringe's root
const TABLE_SOLID = 1 - TABLE.fingerLength * 0.25;

/** The table coral's form for the layout's tiers (FloorLife.ts), at scale 1 (m): the stalk's height
 * and its radius at the top, how far the plate reaches below and above the stalk's top (its centre's
 * underside; its rim's top at the high side of its lean, with the fringe's curl), and its farthest
 * reach round the stalk (`tableReach` at its longest). */
export const TABLE_FORM = ( () => {

	const finger = TABLE.radius * TABLE.fingerLength * FINGER_LONGEST;
	let reach = 0;
	for ( let k = 0; k < 720; k ++ ) reach = Math.max( reach, tableReach( k / 720 * TAU ) );
	return {
		stalk: TABLE.height, stalkRadius: 0.085,
		below: TABLE.thick * 0.5, above: TABLE_RISE + TABLE_LEAN + finger * FINGER_CURL + TABLE.finger,
		reach,
	} as const;

} )();

/** The table coral's reach from its stalk at angle `a` in its own frame (rad, from +x toward +z), at
 * scale 1 (m): its outline with its longest branchlets. */
export function tableReach( a: number ): number {

	return tableRim( a ) * TABLE_SOLID * FINGER_ROOT + TABLE.radius * TABLE.fingerLength * FINGER_LONGEST + TABLE.finger;

}

export function tableCoralGeometry( far = false ): THREE.BufferGeometry {

	const T = TABLE, M = new FloorMesh(), rng = mulberry32( 0x7ab2 );
	const R = T.radius, h = T.height;
	const sectors = TABLE_SECTORS[ far ? 1 : 0 ], topRings = far ? 2 : 3, bottomRings = far ? 1 : 2;
	tube( M, [ new THREE.Vector3( 0, 0, 0 ), new THREE.Vector3( 0.01, h * 0.5, 0 ), new THREE.Vector3( 0, h, 0 ) ], ( t ) => 0.05 + ( TABLE_FORM.stalkRadius - 0.05 ) * t * t, far ? 5 : 8, ( t ) => [ 0, FLOOR_PART.STALK, 0.5, t * 0.2 ] );
	const rim = tableRim;
	// the plate's solid part reaches the fringe's root (near) or, carrying its area, half its length
	// further (far)
	const reach = far ? 1 + T.fingerLength * 0.5 : TABLE_SOLID;
	// a point of the plate at `f` of the way out at angle `a`, on its top or its underside
	const surf = ( f: number, a: number, side: number ) => {

		const ro = rim( a ) * reach * f;
		const x = Math.cos( a ) * ro, z = Math.sin( a ) * ro;
		const thick = T.thick + ( T.rimThick - T.thick ) * f;
		return new THREE.Vector3( x, h + TABLE_RISE * f * f + TABLE_LEAN * x / R + side * thick * 0.5, z );

	};
	for ( const side of [ 1, - 1 ] ) {

		const first = M.pos.length / 3, i0 = M.idx.length, rings = side > 0 ? topRings : bottomRings;
		const up = new THREE.Vector3( 0, side, 0 ), top = side > 0 ? 1 : 0;
		const centre = M.v( new THREE.Vector3( 0, h + side * T.thick * 0.5, 0 ), up, [ 0, FLOOR_PART.PLATE, top, 0 ] );
		for ( let i = 1; i <= rings; i ++ ) for ( let k = 0; k < sectors; k ++ ) {

			const f = Math.sqrt( i / rings );
			M.v( surf( f, k / sectors * TAU, side ), up, [ 0, FLOOR_PART.PLATE, top, f * reach ] );

		}
		const ring = ( i: number, k: number ) => centre + 1 + ( i - 1 ) * sectors + ( k % sectors );
		for ( let k = 0; k < sectors; k ++ ) side > 0 ? M.tri( centre, ring( 1, k + 1 ), ring( 1, k ) ) : M.tri( centre, ring( 1, k ), ring( 1, k + 1 ) );
		for ( let i = 1; i < rings; i ++ ) for ( let k = 0; k < sectors; k ++ ) {

			if ( side > 0 ) M.quad( ring( i, k ), ring( i, k + 1 ), ring( i + 1, k + 1 ), ring( i + 1, k ) );
			else M.quad( ring( i, k ), ring( i + 1, k ), ring( i + 1, k + 1 ), ring( i, k + 1 ) );

		}
		smoothNormals( M, first, i0 );

	}
	// the rim's edge
	const first = M.pos.length / 3;
	for ( let k = 0; k <= sectors; k ++ ) {

		const a = k / sectors * TAU, out = new THREE.Vector3( Math.cos( a ), 0, Math.sin( a ) );
		M.v( surf( 1, a, 1 ), out, [ 0, FLOOR_PART.PLATE, 1, reach ] );
		M.v( surf( 1, a, - 1 ), out, [ 0, FLOOR_PART.PLATE, 0, reach ] );

	}
	for ( let k = 0; k < sectors; k ++ ) M.quad( first + k * 2, first + k * 2 + 1, first + k * 2 + 3, first + k * 2 + 2 );
	if ( far ) return M.build();
	// the fringe: radial branchlets from within the plate's edge out past it, curling up a little at
	// their tips, each its own length, with the gaps between them open
	for ( let k = 0; k < T.fingers; k ++ ) {

		const a = ( k + 0.5 + ( rng() - 0.5 ) * 0.5 ) / T.fingers * TAU, r0 = rim( a ) * reach * FINGER_ROOT;
		const length = R * T.fingerLength * ( FINGER_LONGEST - rng() * 0.6 );
		const c = Math.cos( a ), s = Math.sin( a ), y = surf( 1, a, 0 ).y;
		const pts = [ new THREE.Vector3( c * r0, y, s * r0 ), new THREE.Vector3( c * ( r0 + length ), y + length * FINGER_CURL, s * ( r0 + length ) ) ];
		const seed = rng();
		tube( M, pts, ( t ) => T.finger * ( 1 - 0.35 * t ), 3, ( t ) => [ 0, FLOOR_PART.BRANCH, seed, 0.85 + 0.15 * t ], true, 0.8 );

	}
	return M.build();

}

// The branching Acropora's colony (`branchingCoralGeometry`): a thicket of branches grown by space
// colonisation (Runions, Lane and Prusinkiewicz 2007, "Modeling Trees with a Space Colonization
// Algorithm"). Points scattered through the colony's outer shell draw its branches out of a short
// trunk: each step, every point pulls the branch end nearest it within `reach`, each end pulled grows
// one `step` toward its points' mean direction (bent up toward the light), and a point a branch
// comes within `kill` of is spent. So the branches fill the shell evenly, a few centimetres apart,
// ending on its surface in a canopy of tips, and the holes between them stay open. A branch's
// radius follows the pipe model from the tips it carries (r = tip * tips^(1 / pipe)), from 1.3 cm
// across at a tip to a few centimetres at the trunk, as an Acropora's are (10 to 20 mm across,
// thicker near the base: Wallace et al. 2012). The branches are cut into chains, each following its
// heavier child from where it leaves its parent to a tip, and each chain is a tube.
const ACROPORA = {
	// the colony's half-width and height (m), the inner share of the shell the points fill, their count
	radius: 0.34, height: 0.3, shell: 0.4, points: 1100,
	// a growth step, a point's reach and the distance that spends it (m), the bend toward the light
	step: 0.03, reach: 0.14, kill: 0.04, rise: 0.25,
	// a tip's radius, the pipe model's exponent, the trunk's most (m), the trunk's nodes it starts from
	tip: 0.0065, pipe: 4, trunk: 0.015, stalk: 3,
	// how far down from a tip it is paler (m): the growing axial corallite and the young radials
	pale: 0.05,
} as const;
// The far level (Cook, Halstead, Planck and Ryu 2007, "Stochastic Simplification of Aggregate
// Detail"): the colony's main limbs, the chains of at least FAR_CHAIN nodes (24 cm) off a chain
// kept, every FAR_EVERY-th node, three sides round; the branches kept thicken to keep the colony's
// projected area (the sum of radius times length), at most by FAR_THICKEN. Under its switch
// (FloorMaterial.ts LOD_PIXELS) the near level's tips lie a pixel or two apart, too close to tell,
// and its triangles crowd the GPU's 2x2 quads; the far level's two hundred keep a few pixels each.
const FAR_CHAIN = 8, FAR_EVERY = 6, FAR_THICKEN = 3;
// a triangular tube's mean width over a round one's of the same radius
const TRI_WIDTH = 0.86;

interface Skeleton {
	p: THREE.Vector3[]; r: number[];
	// the path length from the foot (m)
	path: number[];
	// the chains: their nodes (the first the node on the chain they leave), the chain they leave
	chains: { nodes: number[]; from: number }[];
	// each node's parent (-1 for the foot)
	parent: number[];
}
let acropora: Skeleton | null = null;

/** How a colony grows by space colonisation (`colonize`), in metres: a growth step, a point's reach
 * and the distance that spends it, the bend toward the light; a tip's radius, the pipe model's
 * exponent and the most radius; the nodes of the straight trunk it starts from, `step` apart. */
interface ColonyGrowth { step: number; reach: number; kill: number; rise: number; tip: number; pipe: number; trunk: number; stalk: number }

function acroporaSkeleton(): Skeleton {

	if ( acropora ) return acropora;
	const A = ACROPORA, rng = mulberry32( 0xb4a7 );
	const points: THREE.Vector3[] = [];
	while ( points.length < A.points ) {

		const q = new THREE.Vector3( ( rng() * 2 - 1 ) * A.radius, rng() * A.height, ( rng() * 2 - 1 ) * A.radius );
		const e = Math.hypot( q.x / A.radius, q.y / A.height, q.z / A.radius );
		// the shell narrows to the colony's foot
		const waist = A.radius * ( 0.35 + 0.65 * Math.min( 1, q.y / ( 0.55 * A.height ) ) );
		if ( e <= 1 && e >= A.shell && q.y >= 0.05 && Math.hypot( q.x, q.z ) <= waist ) points.push( q );

	}
	return acropora = colonize( points, A );

}

/** A colony's skeleton grown out of a straight trunk up +y toward `points` (see ACROPORA). */
function colonize( points: THREE.Vector3[], A: ColonyGrowth ): Skeleton {

	const p: THREE.Vector3[] = [], parent: number[] = [], kids: number[][] = [];
	for ( let i = 0; i < A.stalk; i ++ ) {

		p.push( new THREE.Vector3( 0, i * A.step, 0 ) );
		parent.push( i - 1 );
		kids.push( i + 1 < A.stalk ? [ i + 1 ] : [] );

	}
	const spent = ( from: number ) => ( q: THREE.Vector3 ) => {

		for ( let i = from; i < p.length; i ++ ) if ( p[ i ].distanceTo( q ) < A.kill ) return false;
		return true;

	};
	let open = points.filter( spent( 0 ) );
	const pull = new Map<number, THREE.Vector3>(), next = new THREE.Vector3();
	for ( let step = 0; step < 200 && open.length > 0; step ++ ) {

		pull.clear();
		for ( const q of open ) {

			let near = - 1, d: number = A.reach;
			for ( let i = 0; i < p.length; i ++ ) {

				const di = p[ i ].distanceTo( q );
				if ( di < d ) d = di, near = i;

			}
			if ( near < 0 ) continue;
			if ( ! pull.has( near ) ) pull.set( near, new THREE.Vector3() );
			pull.get( near )!.addScaledVector( _a.subVectors( q, p[ near ] ), 1 / d );

		}
		const from = p.length;
		for ( const [ i, v ] of pull ) {

			v.y += A.rise * v.length();
			if ( v.lengthSq() < 1e-12 ) continue;
			next.copy( p[ i ] ).addScaledVector( v.normalize(), A.step );
			// (an end held between its points would grow the same node again)
			if ( kids[ i ].some( ( k ) => p[ k ].distanceTo( next ) < A.step * 0.5 ) ) continue;
			kids[ i ].push( p.length );
			kids.push( [] );
			parent.push( i );
			p.push( next.clone() );

		}
		if ( p.length === from ) break;
		open = open.filter( spent( from ) );

	}
	const n = p.length, tips = new Array<number>( n ).fill( 0 ), path = new Array<number>( n ).fill( 0 );
	for ( let i = n - 1; i >= 0; i -- ) tips[ i ] = kids[ i ].length > 0 ? kids[ i ].reduce( ( s, k ) => s + tips[ k ], 0 ) : 1;
	for ( let i = 1; i < n; i ++ ) path[ i ] = path[ parent[ i ] ] + p[ i ].distanceTo( p[ parent[ i ] ] );
	const r = tips.map( ( t ) => Math.min( A.tip * Math.pow( t, 1 / A.pipe ), A.trunk ) );
	const chains: Skeleton[ 'chains' ] = [];
	const walk = ( start: number, joint: number, from: number ) => {

		const chain = { nodes: joint >= 0 ? [ joint ] : [], from };
		const id = chains.push( chain ) - 1;
		for ( let i = start; ; ) {

			chain.nodes.push( i );
			if ( kids[ i ].length === 0 ) break;
			const order = kids[ i ].slice().sort( ( a, b ) => tips[ b ] - tips[ a ] );
			for ( let k = 1; k < order.length; k ++ ) walk( order[ k ], i, id );
			i = order[ 0 ];

		}

	};
	walk( 0, - 1, - 1 );
	return { p, r, path, chains, parent };

}

// The far level of a skeleton's model (Cook, Halstead, Planck and Ryu 2007, "Stochastic
// Simplification of Aggregate Detail"): the trunk's chain and every chain that leaves a kept one with
// at least `least` nodes of its own are kept, and the kept branches thicken to keep the skeleton's
// projected area (the sum of radius times length), at most by `most`, drawn as triangular tubes.
function farChains( S: Skeleton, least: number, most: number ): { kept: boolean[]; grow: number } {

	const kept = S.chains.map( () => true );
	let area = 0, keptArea = 0;
	S.chains.forEach( ( C, c ) => {

		const own = C.from < 0 ? C.nodes.length : C.nodes.length - 1;
		kept[ c ] = C.from < 0 || ( kept[ C.from ] && own >= least );
		for ( let i = 1; i < C.nodes.length; i ++ ) {

			const a = S.r[ C.nodes[ i ] ] * S.p[ C.nodes[ i ] ].distanceTo( S.p[ C.nodes[ i - 1 ] ] );
			area += a;
			if ( kept[ c ] ) keptArea += a;

		}

	} );
	return { kept, grow: Math.min( area / keptArea, most ) / TRI_WIDTH };

}

// A skeleton's chains as tubes: those `kept` (all if not given), each through every `every`-th
// node and both ends, its radii times `grow`, `sides` round, its far end closed by a cone
// `tipLength` radii long; aData from the node, the chain's random number and its end's path length
// (`data`). Each chain draws one number of `rng`, kept or not, so both levels give a chain the same.
function chainTubes( M: FloorMesh, S: Skeleton, rng: Rng, o: { kept?: boolean[]; every: number; grow: number; sides: number; tipLength: number; data: ( node: number, seed: number, end: number ) => [ number, number, number, number ] } ): void {

	S.chains.forEach( ( C, c ) => {

		const seed = rng();
		if ( o.kept && ! o.kept[ c ] ) return;
		const last = C.nodes.length - 1;
		const nodes = C.nodes.filter( ( _, i ) => i === 0 || i === last || i % o.every === 0 );
		if ( nodes.length < 2 ) return;
		const end = S.path[ C.nodes[ last ] ];
		const pts = nodes.map( ( i ) => S.p[ i ] );
		// (the joint takes the chain's own radius, so it starts inside its parent)
		const radii = nodes.map( ( i, k ) => S.r[ k === 0 && C.from >= 0 ? nodes[ 1 ] : i ] * o.grow );
		const at = ( t: number ) => Math.round( t * ( nodes.length - 1 ) );
		tube( M, pts, ( t ) => radii[ at( t ) ], o.sides, ( t ) => o.data( nodes[ at( t ) ], seed, end ), true, o.tipLength );

	} );

}
// the branching coral's medium's cells and its rays (m)
const CORAL_SHADE_CELL = 0.02;
const CORAL_SHADE: ShadeMarch = { start: 0.02, step: 0.015, reach: 0.45, twoSided: false };

/** The branching coral's medium: its skeleton's branches. */
function coralMedium( S: Skeleton ): ShadeMedium {

	const lo = new THREE.Vector3( Infinity, Infinity, Infinity ), hi = new THREE.Vector3( - Infinity, - Infinity, - Infinity );
	for ( const q of S.p ) lo.min( q ), hi.max( q );
	lo.subScalar( 0.05 ), hi.addScalar( 0.05 );
	const medium = new ShadeMedium( lo, hi, CORAL_SHADE_CELL );
	for ( const C of S.chains ) for ( let c = 1; c < C.nodes.length; c ++ ) medium.addBranch( S.p[ C.nodes[ c - 1 ] ], S.p[ C.nodes[ c ] ], S.r[ C.nodes[ c ] ] );
	return medium;

}

/** A branching Acropora: a thicket of branches 0.55 m across and 0.3 m tall at scale 1, its canopy
 * of tips paler, its own shade baked (aLight). */
export function branchingCoralGeometry( far = false ): THREE.BufferGeometry {

	const S = acroporaSkeleton(), M = new FloorMesh(), rng = mulberry32( 0xb4a8 );
	const top = Math.max( ...S.path );
	const F = far ? farChains( S, FAR_CHAIN, FAR_THICKEN ) : { kept: undefined, grow: 1 };
	// the nodes drawn: every second (near) or FAR_EVERY-th (far); a rounded end, as an Acropora's tip
	// is blunt, its axial corallite a short tube
	chainTubes( M, S, rng, {
		kept: F.kept, every: far ? FAR_EVERY : 2, grow: F.grow, sides: far ? 3 : 5, tipLength: 0.6,
		data: ( i, seed, end ) => [ S.path[ i ] / top, FLOOR_PART.BRANCH, seed, 1 - Math.min( ( end - S.path[ i ] ) / ACROPORA.pale, 1 ) ],
	} );
	bakeShade( M, coralMedium( S ), CORAL_SHADE );
	return M.build();

}

// The massive Porites (P. lutea, P. lobata): a head a metre to a few across, its shoulders full,
// built of lobes: a large head is never a smooth dome, but a mass of rounded lobes a fifth to a tenth
// of its width with furrows between them, which read from above where the painter's finer lumps
// (FloorMaterial.ts `poritesPaint`) do not. The head's profile is a superellipse ( x / radius )^( 2 /
// shoulder ) + ( y / height )^( 2 / shoulder ) = 1, fuller than an ellipse, its top a little flattened
// (`flat`: the share of the height over which the top levels off, as a head's top does where it
// nears the low water and dies back); under its widest ring the base tucks in to `tuck` of the
// radius and runs down into the floor to `foot`, so a colony leaning on a slope keeps its base under
// the ground. Its lobes (LOBES): two sets of swellings of the radius, each a Gaussian of the angle
// from its own direction: a few broad ones (`broad`: count, the most of the radius, the width in
// rad) and many knobs on them (`knobs`), their directions spread evenly over the head (a golden
// spiral, jittered) so the knobs neither cluster nor leave a smooth patch. Each colony's height and
// outline are its own (FloorLife.ts `tall`, `warp`).
const PORITES = { radius: 0.5, height: 0.42, shoulder: 0.7, flat: 0.12, tuck: 0.88, foot: - 0.1 } as const;
const LOBES = { broad: [ 6, 0.14, 0.5 ], knobs: [ 34, 0.085, 0.2 ] } as const;
// the head's rings from its top to its widest and its columns round, near and far
const PORITES_GRID = [ [ 16, 56 ], [ 6, 18 ] ] as const;
const PORITES_LOBES = ( () => {

	const rng = mulberry32( 0x9047 ), out: { dir: THREE.Vector3; size: number; width: number }[] = [];
	for ( const [ count, size, width ] of [ LOBES.broad, LOBES.knobs ] ) {

		for ( let k = 0; k < count; k ++ ) {

			// (over the upper hemisphere and the shoulders: the polar angle's cosine from 1 to -0.15)
			const cy = 1 - 1.15 * ( k + 0.5 + ( rng() - 0.5 ) * 0.6 ) / count;
			out.push( { dir: dirAt( Math.acos( cy ), k * 2.39996 + ( rng() - 0.5 ) * 0.5 ), size: size * ( 0.55 + 0.45 * rng() ), width: width * ( 0.8 + 0.4 * rng() ) } );

		}

	}
	return out;

} )();

/** A massive Porites: a head of 0.5 m radius and 0.42 m high, built of rounded lobes (LOBES). */
export function massiveCoralGeometry( far = false ): THREE.BufferGeometry {

	const M = new FloorMesh(), P = PORITES;
	const [ rings, cols ] = PORITES_GRID[ far ? 1 : 0 ];
	// (the far level keeps the broad lobes alone: its triangles cannot hold the knobs)
	const lobes = far ? PORITES_LOBES.slice( 0, LOBES.broad[ 0 ] ) : PORITES_LOBES;
	const swell = ( dir: THREE.Vector3 ) => {

		let s = 1;
		for ( const H of lobes ) {

			const a = Math.acos( Math.min( dir.dot( H.dir ), 1 ) ) / H.width;
			if ( a < 3 ) s += H.size * Math.exp( - a * a );

		}
		return s;

	};
	const dir = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3( 0, 1, 0 );
	const full = ( x: number ) => Math.pow( Math.max( x, 0 ), P.shoulder );
	const data = ( y: number ): [ number, number, number, number ] => [ 0, FLOOR_PART.DOME, 0.5, Math.min( Math.max( y / P.height, 0 ), 1 ) ];
	const first = M.pos.length / 3, i0 = M.idx.length;
	// the top, then each ring of the dome down to its widest, then the base's two
	// the profile's height (a share) levelled off over its top `flat`, rescaled to reach 1 at the top
	const knee = 1 - P.flat, level = ( v: number ) => ( v > knee ? knee + ( v - knee ) * 0.25 : v ) / ( knee + P.flat * 0.25 );
	const top = M.v( p.set( 0, P.height * swell( up ), 0 ), up, data( P.height ) );
	const ring = ( r: number, y: number, along: ( a: number ) => THREE.Vector3 ) => {

		const at = M.pos.length / 3;
		for ( let k = 0; k < cols; k ++ ) {

			const a = k / cols * TAU, s = swell( along( a ) );
			M.v( p.set( r * s * Math.cos( a ), y * ( y > 0 ? s : 1 ), r * s * Math.sin( a ) ), up, data( y ) );

		}
		return at;

	};
	const rows = [ top ];
	for ( let i = 1; i <= rings; i ++ ) {

		const t = i / rings * Math.PI / 2, s = Math.sin( t ), c = Math.cos( t );
		rows.push( ring( P.radius * full( s ), P.height * level( full( c ) ), ( a ) => dir.set( s * Math.cos( a ), c, s * Math.sin( a ) ) ) );

	}
	// the base, its outline the widest ring's
	const side = ( a: number ) => dir.set( Math.cos( a ), 0, Math.sin( a ) );
	rows.push( ring( P.radius * P.tuck, P.foot * 0.4, side ) );
	rows.push( ring( P.radius * P.tuck * 0.97, P.foot, side ) );
	for ( let k = 0; k < cols; k ++ ) M.tri( top, rows[ 1 ] + ( k + 1 ) % cols, rows[ 1 ] + k );
	for ( let i = 1; i < rows.length - 1; i ++ ) for ( let k = 0; k < cols; k ++ ) {

		const a = rows[ i ] + k, b = rows[ i ] + ( k + 1 ) % cols;
		M.quad( a, b, b + cols, a + cols );

	}
	smoothNormals( M, first, i0 );
	return M.build();

}

// A microatoll (`microatollGeometry`): a massive Porites whose top has grown up to the low water, where
// the water over it is too shallow for the coral to live, so it grows on outward only: its top a flat,
// dead disc grown over with turf, a little hollowed toward its centre, its living rim and sides
// round it (the reef flat's most characteristic form, a metre to several across). At scale 1 (m):
// `radius`, the top's `height` over the floor, the hollow's depth at the centre (`dish`), the rim's
// rounding (`rim`: the share of the radius over which the top rolls over into the side), the side's
// bulge (`bulge`, of the radius) and its foot sunk into the floor (`foot`). Its outline is lobed by
// the living rim's uneven growth (`lobes`: [ count round, share of the radius ] each), the same
// lobes running down the sides as columns. FloorLife.ts sizes each so its top reaches the low water
// over the reef flat's floor. aData.w is the share of the way out from the centre on the top (1 at
// the rim and down the sides); the top is PLATE, the sides DOME (FloorMaterial.ts `microatollPaint`).
export const MICROATOLL = { radius: 0.5, height: 0.4, dish: 0.03, rim: 0.16, bulge: 0.05, foot: - 0.1, lobes: [ [ 5, 0.06 ], [ 9, 0.045 ], [ 17, 0.025 ] ] } as const;
// the top's rings and the side's, and the columns round, near and far
const MICROATOLL_GRID = [ [ 7, 7, 72 ], [ 3, 3, 20 ] ] as const;

/** A microatoll (MICROATOLL): a flat dead top on a living rim and sides, 0.5 m in radius at scale 1. */
export function microatollGeometry( far = false ): THREE.BufferGeometry {

	const M = new FloorMesh(), A = MICROATOLL, [ topRings, sideRings, cols ] = MICROATOLL_GRID[ far ? 1 : 0 ];
	const phases = A.lobes.map( ( _, k ) => 1.3 + 2.1 * k );
	const outline = ( a: number ) => 1 + A.lobes.reduce( ( s, [ n, w ], k ) => s + ( far && k > 0 ? 0 : w ) * Math.sin( n * a + phases[ k ] ), 0 );
	const p = new THREE.Vector3(), up = new THREE.Vector3( 0, 1, 0 );
	const first = M.pos.length / 3, i0 = M.idx.length;
	const inner = 1 - A.rim;
	const ring = ( r: number, y: number, part: number, w: number ) => {

		const at = M.pos.length / 3;
		for ( let k = 0; k < cols; k ++ ) {

			const a = k / cols * TAU, o = outline( a );
			M.v( p.set( r * o * Math.cos( a ), y, r * o * Math.sin( a ) ), up, [ 0, part, 0.5, w ] );

		}
		return at;

	};
	const top = M.v( p.set( 0, A.height - A.dish, 0 ), up, [ 0, FLOOR_PART.PLATE, 0.5, 0 ] );
	const rows: number[] = [];
	// the top: from the hollow's centre out to the rim's start, rising as a bowl
	for ( let i = 1; i <= topRings; i ++ ) {

		const u = i / topRings * inner;
		rows.push( ring( A.radius * u, A.height - A.dish * ( 1 - ( u / inner ) ** 2 ), FLOOR_PART.PLATE, u ) );

	}
	// the rim, rolling over into the side, then the side down to the foot
	for ( let i = 1; i <= sideRings; i ++ ) {

		const t = i / sideRings;
		if ( t <= 0.4 ) {

			const b = t / 0.4 * Math.PI / 2;
			rows.push( ring( A.radius * ( inner + A.rim * Math.sin( b ) ), A.height - A.radius * A.rim * ( 1 - Math.cos( b ) ), FLOOR_PART.DOME, 1 ) );

		} else {

			const v = ( t - 0.4 ) / 0.6, y0 = A.height - A.radius * A.rim;
			rows.push( ring( A.radius * ( 1 + A.bulge * Math.sin( Math.PI * v ) - 0.08 * v * v ), y0 + ( A.foot - y0 ) * v, FLOOR_PART.DOME, 1 ) );

		}

	}
	for ( let k = 0; k < cols; k ++ ) M.tri( top, rows[ 0 ] + ( k + 1 ) % cols, rows[ 0 ] + k );
	for ( let i = 0; i < rows.length - 1; i ++ ) for ( let k = 0; k < cols; k ++ ) {

		const a = rows[ i ] + k, b = rows[ i ] + ( k + 1 ) % cols;
		M.quad( a, b, b + cols, a + cols );

	}
	smoothNormals( M, first, i0 );
	return M.build();

}

// A unit icosahedron's corners and its faces, wound outward.
const ICOSAHEDRON: readonly ( readonly number[] )[] = ( () => {

	const t = ( 1 + Math.sqrt( 5 ) ) / 2, l = Math.hypot( 1, t );
	return [ [ - 1, t, 0 ], [ 1, t, 0 ], [ - 1, - t, 0 ], [ 1, - t, 0 ], [ 0, - 1, t ], [ 0, 1, t ], [ 0, - 1, - t ], [ 0, 1, - t ], [ t, 0, - 1 ], [ t, 0, 1 ], [ - t, 0, - 1 ], [ - t, 0, 1 ] ].map( ( v ) => v.map( ( x ) => x / l ) );

} )();
const ICOSAHEDRON_FACES = [ [ 0, 11, 5 ], [ 0, 5, 1 ], [ 0, 1, 7 ], [ 0, 7, 10 ], [ 0, 10, 11 ], [ 1, 5, 9 ], [ 5, 11, 4 ], [ 11, 10, 2 ], [ 10, 7, 6 ], [ 7, 1, 8 ], [ 3, 9, 4 ], [ 3, 4, 2 ], [ 3, 2, 6 ], [ 3, 6, 8 ], [ 3, 8, 9 ], [ 4, 9, 5 ], [ 2, 4, 11 ], [ 6, 2, 10 ], [ 8, 6, 7 ], [ 9, 8, 1 ] ];

// Dendronephthya (`softCoralGeometry`): a thick, translucent stalk that divides into branches and
// twigs, each twig ending in a bundle of polyps; the bundles crowd on the surface of a lobed crown,
// the pale twigs showing between them, as on a colony swollen with water in a current. It grows by
// the branching Acropora's space colonisation (`colonize`) toward points in the shell of the crown,
// an ellipsoid over the stalk (`centre`, `radius`, `height`; the points fill its outer `shell`, down
// to `base`) swelling into `lobes` broad lobes, each a Gaussian of the angle from its own direction
// (`lobeWidth` rad) of `lobe` of the radius at most. A bundle of `bundle` metres' radius sits on every
// tip and on the twigs' nodes in the crown's outer part (past `outer` of its radius), `gap` apart,
// so the bundles cover most of the crown. The far level keeps the main branches (`farChains`) and
// gathers the bundles of the twigs it drops into one on the kept branch they leave, at their
// area-weighted centre and of their summed area (Cook et al. 2007), so the crown keeps its colour's
// coverage at the switch.
const SOFT_CORAL = {
	centre: 0.21, radius: 0.15, height: 0.13, shell: 0.6, base: 0.12, points: 700,
	lobes: 5, lobe: 0.22, lobeWidth: 0.55,
	growth: { step: 0.02, reach: 0.12, kill: 0.028, rise: 0.4, tip: 0.0025, pipe: 2.5, trunk: 0.024, stalk: 5 },
	bundle: [ 0.012, 0.018 ], outer: 0.7, gap: 0.016,
} as const;
// the far level: the chains kept, the nodes drawn, the most the branches thicken, a bundle's most (m)
const SOFT_FAR_CHAIN = 11, SOFT_FAR_EVERY = 4, SOFT_FAR_THICKEN = 2, SOFT_FAR_BUNDLE = 0.05;
// the soft coral's medium's cells and its rays (m)
const SOFT_SHADE_CELL = 0.02;
const SOFT_SHADE: ShadeMarch = { start: 0.025, step: 0.015, reach: 0.4, twoSided: false };

// a number in [0, 1) from an integer (a bundle's own shade)
const hashUnitOf = ( i: number ) => mulberry32( ( i * 2654435761 ) >>> 0 )();

interface Bundle { at: THREE.Vector3; r: number; chain: number }
let softCoral: { S: Skeleton; bundles: Bundle[] } | null = null;

function softCoralColony(): { S: Skeleton; bundles: Bundle[] } {

	if ( softCoral ) return softCoral;
	const A = SOFT_CORAL, rng = mulberry32( 0x50f8 );
	const lobes = Array.from( { length: A.lobes }, ( _, k ) => dirAt( 0.45 + rng() * 0.7, ( k + rng() * 0.6 ) / A.lobes * TAU ) );
	// a point's place in the crown: its distance from the centre over the lobed shell's (1 on it)
	const d = new THREE.Vector3();
	const inCrown = ( q: THREE.Vector3 ) => {

		d.set( q.x / A.radius, ( q.y - A.centre ) / A.height, q.z / A.radius );
		const e = d.length();
		d.divideScalar( e );
		let swell = 1;
		for ( const L of lobes ) {

			const a = Math.acos( Math.min( d.dot( L ), 1 ) ) / A.lobeWidth;
			swell += A.lobe * Math.exp( - a * a );

		}
		return e / swell;

	};
	const points: THREE.Vector3[] = [];
	const reach = 1 + A.lobe;
	while ( points.length < A.points ) {

		const q = new THREE.Vector3( ( rng() * 2 - 1 ) * A.radius * reach, A.base + rng() * ( A.centre + A.height * reach - A.base ), ( rng() * 2 - 1 ) * A.radius * reach );
		const e = inCrown( q );
		if ( e <= 1 && e >= A.shell ) points.push( q );

	}
	const S = colonize( points, A.growth );
	// the bundles: on every tip, then on the twigs' nodes in the crown's outer part, kept `gap` apart
	const chainOf = new Array<number>( S.p.length ).fill( 0 );
	S.chains.forEach( ( C, c ) => C.nodes.forEach( ( i, k ) => {

		if ( k > 0 || C.from < 0 ) chainOf[ i ] = c;

	} ) );
	const tips = S.chains.map( ( C ) => C.nodes[ C.nodes.length - 1 ] );
	const twigs = S.p.map( ( _, i ) => i ).filter( ( i ) => S.p[ i ].y >= A.base && inCrown( S.p[ i ] ) >= A.outer && ! tips.includes( i ) );
	const bundles: Bundle[] = [];
	for ( const i of [ ...tips, ...twigs ] ) {

		const at = S.p[ i ];
		if ( bundles.some( ( B ) => B.at.distanceTo( at ) < A.gap ) ) continue;
		bundles.push( { at: at.clone(), r: A.bundle[ 0 ] + ( A.bundle[ 1 ] - A.bundle[ 0 ] ) * rng(), chain: chainOf[ i ] } );

	}
	return softCoral = { S, bundles };

}

// a bundle of polyps: an icosahedron, each corner pushed in or out a little (a lump of polyps)
function polypBundle( M: FloorMesh, rng: Rng, c: THREE.Vector3, r: number, data: readonly [ number, number, number, number ] ): void {

	const first = M.pos.length / 3;
	for ( const d of ICOSAHEDRON ) {

		const k = r * ( 0.85 + 0.3 * rng() );
		M.v( _a.set( c.x + d[ 0 ] * k, c.y + d[ 1 ] * k, c.z + d[ 2 ] * k ), _b.set( d[ 0 ], d[ 1 ], d[ 2 ] ), data );

	}
	for ( const f of ICOSAHEDRON_FACES ) M.tri( first + f[ 0 ], first + f[ 1 ], first + f[ 2 ] );

}

/** Dendronephthya: a translucent stalk branching into twigs that end in bundles of coloured polyps
 * on a lobed crown, 0.35 m tall, its own shade baked (aLight). */
export function softCoralGeometry( far = false ): THREE.BufferGeometry {

	const { S, bundles } = softCoralColony(), M = new FloorMesh(), rng = mulberry32( 0x50f9 );
	const top = Math.max( ...S.path );
	const F = far ? farChains( S, SOFT_FAR_CHAIN, SOFT_FAR_THICKEN ) : { kept: undefined, grow: 1 };
	chainTubes( M, S, rng, {
		kept: F.kept, every: far ? SOFT_FAR_EVERY : 2, grow: F.grow, sides: far ? 3 : 6, tipLength: 0.8,
		data: ( i, seed ) => [ S.path[ i ] / top, FLOOR_PART.STALK, seed, S.path[ i ] / top ],
	} );
	let drawn = bundles;
	if ( F.kept ) {

		// each dropped twig's bundle joins the kept chain it leaves (through the chains it leaves)
		const sum = new Map<number, { at: THREE.Vector3; area: number }>();
		for ( const B of bundles ) {

			let c = B.chain;
			while ( ! F.kept[ c ] ) c = S.chains[ c ].from;
			const area = B.r * B.r;
			const s = sum.get( c ) ?? { at: new THREE.Vector3(), area: 0 };
			s.at.addScaledVector( B.at, area );
			s.area += area;
			sum.set( c, s );

		}
		drawn = [ ...sum ].map( ( [ chain, s ] ) => ( { at: s.at.divideScalar( s.area ), r: Math.min( Math.sqrt( s.area ), SOFT_FAR_BUNDLE ), chain } ) );

	}
	for ( const B of drawn ) polypBundle( M, rng, B.at, B.r, [ 0.95, FLOOR_PART.POLYP, hashUnitOf( B.chain ), 1 ] );
	// the shade: the near level's branches and bundles
	const lo = new THREE.Vector3( - 0.3, - 0.05, - 0.3 ), hi = new THREE.Vector3( 0.3, 0.45, 0.3 );
	const medium = new ShadeMedium( lo, hi, SOFT_SHADE_CELL );
	for ( const C of S.chains ) for ( let c = 1; c < C.nodes.length; c ++ ) medium.addBranch( S.p[ C.nodes[ c - 1 ] ], S.p[ C.nodes[ c ] ], S.r[ C.nodes[ c ] ] );
	for ( const B of bundles ) medium.add( B.at, Math.PI * B.r * B.r );
	bakeShade( M, medium, SOFT_SHADE );
	return M.build();

}

// A gorgonian sea fan (`seaFanGeometry`; Melithaea, Annella): a short stalk from a holdfast, its
// branches dividing again and again in one plane into a fan a little wider than tall, the twigs a
// centimetre or two apart and a few millimetres thick, some joined to a neighbour where they
// meet (a net, as on Annella), the fan cupped a little. It grows by space colonisation (`colonize`)
// toward points filling an ellipse in the model's xy plane (`centre`, `width`, `height`, from `base`
// up), cupped toward +z by `cup` times x^2 (1/m); the instance turns the plane broadside to the swell
// (FloorLife.ts `acrossSwell`). A tip within `fuse` of another branch's node, not its own ancestor's,
// joins it with `fuseShare`'s chance. The tips are paler over `pale` metres. The far level keeps the
// main limbs, thickened to keep the fan's projected area (`farChains`): at the switch a twig is a
// fraction of a pixel wide and the fan reads as a lattice of its limbs.
const SEA_FAN = {
	centre: 0.28, width: 0.3, height: 0.23, base: 0.06, cup: 0.3, points: 7000,
	growth: { step: 0.008, reach: 0.04, kill: 0.0085, rise: 0.12, tip: 0.0016, pipe: 3, trunk: 0.01, stalk: 7 },
	fuse: 0.013, fuseShare: 0.85, pale: 0.03,
} as const;
// the far level: the chains kept, the nodes drawn, the most the branches thicken
const FAN_FAR_CHAIN = 28, FAN_FAR_EVERY = 22, FAN_FAR_THICKEN = 3;
let seaFan: { S: Skeleton; links: [ number, number ][] } | null = null;

function seaFanColony(): { S: Skeleton; links: [ number, number ][] } {

	if ( seaFan ) return seaFan;
	const A = SEA_FAN, rng = mulberry32( 0xfa78 );
	const points: THREE.Vector3[] = [];
	while ( points.length < A.points ) {

		const x = ( rng() * 2 - 1 ) * A.width, y = A.base + rng() * ( A.centre + A.height - A.base );
		if ( ( x / A.width ) ** 2 + ( ( y - A.centre ) / A.height ) ** 2 <= 1 ) points.push( new THREE.Vector3( x, y, A.cup * x * x ) );

	}
	const S = colonize( points, A.growth );
	const isTip = S.p.map( () => true );
	for ( const q of S.parent ) if ( q >= 0 ) isTip[ q ] = false;
	const links: [ number, number ][] = [];
	for ( let t = 0; t < S.p.length; t ++ ) {

		if ( ! isTip[ t ] || rng() > A.fuseShare ) continue;
		const own = new Set<number>();
		for ( let q = t, k = 0; q >= 0 && k < 10; q = S.parent[ q ], k ++ ) own.add( q );
		let near = - 1, best: number = A.fuse;
		for ( let q = 0; q < S.p.length; q ++ ) {

			if ( own.has( q ) ) continue;
			const d = S.p[ q ].distanceTo( S.p[ t ] );
			if ( d < best ) best = d, near = q;

		}
		if ( near >= 0 ) links.push( [ t, near ] );

	}
	return seaFan = { S, links };

}

/** A gorgonian sea fan: branches dividing in one plane into a cupped fan 0.6 m wide and 0.5 m tall,
 * some of its twigs joined in a net. */
export function seaFanGeometry( far = false ): THREE.BufferGeometry {

	const { S, links } = seaFanColony(), M = new FloorMesh(), rng = mulberry32( 0xfa79 );
	const top = Math.max( ...S.path );
	const F = far ? farChains( S, FAN_FAR_CHAIN, FAN_FAR_THICKEN ) : { kept: undefined, grow: 1 };
	const tipness = ( i: number, end: number ) => 1 - Math.min( ( end - S.path[ i ] ) / SEA_FAN.pale, 1 );
	chainTubes( M, S, rng, {
		kept: F.kept, every: far ? FAN_FAR_EVERY : 2, grow: F.grow, sides: 3, tipLength: 1,
		data: ( i, seed, end ) => [ S.path[ i ] / top, FLOOR_PART.FAN, seed, tipness( i, end ) ],
	} );
	if ( ! far ) for ( const [ a, b ] of links ) tube( M, [ S.p[ a ], S.p[ b ] ], () => S.r[ a ], 3, () => [ S.path[ a ] / top, FLOOR_PART.FAN, 0.5, 0.5 ] );
	return M.build();

}

/** Diadema setosum: a dark test of 7 cm and long thin spines. */
export function urchinGeometry( far = false ): THREE.BufferGeometry {

	const M = new FloorMesh(), rng = mulberry32( 0xd1ad );
	blob( M, new THREE.Vector3( 0, 0.03, 0 ), ( dir ) => 0.035 * ( dir.y > 0 ? 0.85 : 0.7 ), far ? 3 : 5, far ? 6 : 9, ( dir ) => [ 0, FLOOR_PART.TEST, 0.5, ( dir.y + 1 ) / 2 ] );
	const n = far ? 16 : 40;
	for ( let i = 0; i < n; i ++ ) {

		// over the upper side and round the ambitus, a golden-angle spread
		const y = 1 - ( i + 0.5 ) / n * 1.15, rr = Math.sqrt( Math.max( 0, 1 - y * y ) );
		const a = i * 2.39996;
		const d = new THREE.Vector3( rr * Math.cos( a ), y, rr * Math.sin( a ) ).normalize();
		const base = new THREE.Vector3( 0, 0.03, 0 ).addScaledVector( d, 0.028 );
		const L = 0.1 + rng() * 0.1, seed = rng();
		tube( M, [ base, base.clone().addScaledVector( d, L ) ], ( t ) => 0.0022 * ( 1 - 0.8 * t ), 3, ( t ) => [ 0, FLOOR_PART.SPINE, seed, t ], true );

	}
	return M.build();

}

// A rock block's faces (fixed), its squash and its foot: `rockBlockGeometry` and
// `rockBlockSurface` share them, so a settler stands on the drawn surface. The block is a convex
// polytope, the planes' intersection inside a sphere of BLOCK_ROUND, so it breaks along flat faces
// and edges as a block of rock does.
const BLOCK_PLANES = ( () => {

	const rng = mulberry32( 0xb10c );
	return Array.from( { length: 12 }, ( _, k ) => ( { n: dirAt( k < 3 ? rng() * 0.5 : 0.5 + rng() * 1.9, rng() * TAU ), d: 0.34 + rng() * 0.14 } ) );

} )();
const BLOCK_ROUND = 0.6, BLOCK_SQUASH = 0.7, BLOCK_CENTRE = - 0.06, BLOCK_FOOT = - 0.03;
// the block's radius in the direction `dir` and the face it meets there (its normal into `normal`)
function blockFace( dir: THREE.Vector3, normal: THREE.Vector3 ): number {

	let r = BLOCK_ROUND;
	normal.copy( dir );
	for ( const P of BLOCK_PLANES ) {

		const c = dir.dot( P.n );
		if ( c > 1e-3 && P.d / c < r ) {

			r = P.d / c;
			normal.copy( P.n );

		}

	}
	return r;

}

/** The point of a rock block's surface (model space, scale 1) in the direction `dir` from its
 * centre (a unit vector, its y above 0), written into `out`, and its outward normal into `normal`. */
export function rockBlockSurface( dir: THREE.Vector3, out: THREE.Vector3, normal: THREE.Vector3 ): void {

	const r = blockFace( dir, normal );
	out.set( dir.x * r, Math.max( ( BLOCK_CENTRE + dir.y * r ) * BLOCK_SQUASH, BLOCK_FOOT ), dir.z * r );
	normal.set( normal.x * BLOCK_SQUASH, normal.y, normal.z * BLOCK_SQUASH ).normalize();

}

/** A rock block of an outcrop's rubble: an angular block, squashed, its foot flat on the floor. */
export function rockBlockGeometry( far = false ): THREE.BufferGeometry {

	const M = new FloorMesh(), rows = far ? 6 : 14, cols = far ? 12 : 28;
	const first = M.pos.length / 3, dir = new THREE.Vector3(), p = new THREE.Vector3(), n = new THREE.Vector3();
	for ( let i = 0; i <= rows; i ++ ) {

		const th = Math.PI * i / rows;
		for ( let k = 0; k <= cols; k ++ ) {

			dir.copy( dirAt( th, k / cols * TAU ) );
			rockBlockSurface( dir, p, n );
			M.v( p, n, [ 0, FLOOR_PART.ROCK, 0.5, Math.max( dir.y, 0 ) ] );

		}

	}
	for ( let i = 0; i < rows; i ++ ) for ( let k = 0; k < cols; k ++ ) {

		const a = first + i * ( cols + 1 ) + k, b = a + cols + 1;
		M.quad( a, a + 1, b + 1, b );

	}
	return M.build();

}

// The small giant clam (`giantClamGeometry`), Tridacna maxima: a shell `length` long along x, set in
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

/** The small giant clam (Tridacna maxima), set hinge down in the rock, its mantle open over the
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
