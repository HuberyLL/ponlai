import * as THREE from 'three/webgpu';
import { type Shared, AIR_DENSITY, REFERENCE_SPEED, logLaw, CROWN_DRAG, PLANT_PART, PlantInstances, levelDraws, type PlantDraw, type PlantInstance, type VegetationKind, BRANCH_ATTRIBUTES, MeshBuilder, UP, branchValues, leafLayout, smooth, sprayValues, streamAt, type LeafAtlas } from '../../render/index.ts';
import { BAMBOO_PARTS, bambooMaterials } from './BambooMaterials.ts';
import { GROVES, plantCulms, type CulmSite } from './BambooGroves.ts';
import { leafBandAt } from './BambooColours.ts';
import { mulberry32, type Rng } from '../../render/data.ts';
import { SEABED_TILE } from './SeabedTile.ts';
import { surfaceHeights } from './ChunkMerge.ts';
import type { WorldData } from './types.ts';
import type { PlantBed } from './PlantBed.ts';

/** A disc cleared of the island's culms and the culms planted in it: the plant bed's (PlantBed.ts), or
 * the test hamlet's (HamletPlan.ts, none planted). */
export type Clearing = Pick<PlantBed, 'holds' | 'culms'>;

// Penglai's bamboo: the culms built where the groves place them, in a few groves on the land.
//
// Penglai's bamboo (浮筠之簳): "green leaves, purple stems, seeds as big as pearls" (Wang Jia, Shiyi
// ji, book 10, on Penglai), the one plant that text gives the island itself, the wind in its leaves
// ringing like bells and chimes. The text gives the bamboo its name, not its look. Its kin here is a
// green running bamboo of the genus Phyllostachys: culms that come up a fresh green and age to a
// yellower, duller olive, mottled brown low down, a pale ring at each node and a bloom of wax under
// it, the narrow leaves in fans at the twigs' ends. It grows in a few groves round the island's open
// middle and single culms (BambooGroves.ts: where each culm stands, its height, girth, age, lean and bow); this
// module builds the culms there, the material colours them (BambooMaterials.ts).
//
// A culm's form, after groves of Phyllostachys:
// - Straight internodes, short at the foot and longer up the culm (about three times its girth), a
//   smooth tube from node to node, the node read from the material's ring (BambooMaterials.ts); leaning
//   and bowing over at the top in an arc as its site says. No swell at the node: a tube wider at a
//   node's foot than the internode below it ends would leave an open ring there.
// - The branches: from a little over halfway up, at every node, alternately to one side and the other
//   (turned toward the way the culm leans), longest in the middle of the leafy part and short (an
//   eighth of the culm), rising and then drooping; a small tuft at the culm's top. Below them the
//   culm stands bare.
// - The leaves: a few sprays of narrow leaves on cards along each branch's outer part, hanging down
//   from it steeply and turned every way about the line they hang along (BambooMaterials.ts's
//   atlas), so a culm's leaves hang in loose drooping layers with the sky and the culms showing
//   between them, not a ball of foliage, and some of them face the eye from the side as from above
//   (cards laid flat show only their edges from the side); their normals bent out from the crown's
//   middle and up (`LEAF_NORMAL`), the inner ones darker (the cards' vertex colours). The crown's
//   middle, not the culm's axis: the branches all turn toward the way the culm leans, so from the
//   axis every leaf faced that way, and a culm leaning away from the sun had all its leaves turned
//   from it (`Crown`).
// - A culm's lower part sees the sky only through its grove's canopy (by its grove's density and
//   the point's share of its height, as BambooGroves.ts `groveSky`), so a grove is dark inside; the
//   material takes it only without the ambient volume, which sees the canopy itself
//   (BambooMaterials.ts).
// Each culm bends in the one wind from its own foot (its instance's), most at its top (`leafSway` x,
// its yield ( 1 - stiffness ) eta^2, and w, eta, the share of its height) and by its wind load, its
// crown's drag over its stiffness (`culmLoad`: its height over its radius to the fourth), each at
// its own rate and phase (Deform.ts mainBend); the gusts carry most of that bend, so neighbouring
// culms move together as a gust runs through the grove and apart only a little on their own; each
// spray flutters from its twig on its own phase as the gusts pass (Deform.ts leafFlutter). Each
// branch and the cards on it swing on their own about its start, bent downwind the more the wind
// crosses it (Deform.ts branchBend, its start and end and yield on every vertex: TreeMesh.ts
// BRANCH_ATTRIBUTES), its yield from its thickness (BAMBOO.branchStiffness), and each spray on its
// branch again (Deform.ts sprayBend, from the card's foot along it).
// A prototype's form draws from one stream seeded by its number; its cards from a stream of their
// own (TreeMesh.ts streamAt).
//
// Drawn as instances (vegetation/PlantInstances.ts): a few prototypes, each one upright culm with
// its branches and leaves built at the origin (BAMBOO.prototypes: a band of heights by a band of
// girths, each from a fixed seed, so the same on every page); every site
// an instance of the nearest, scaled to its height and girth, turned to the way it leans, leaning
// and bowing by its site (`stemAxis`, the curve this module built each culm along). Its `look`
// carries the culm's age, the groves' density at its foot, 1 (the leaves' shade, BambooMaterials.ts
// leafMaterial) and its place on the leaf band (BambooColours.ts leafBandAt). The instance's wind
// is read at its own foot, so each culm meets a passing gust in its own time. Each prototype has a
// far level (BAMBOO.far: a culm of four sides, a ring every few nodes, no branches' wood, half its leaf
// cards, the outer ones kept and enlarged to keep its cover) that takes over where its culm is a few pixels wide
// (vegetation/Lod.ts LEVEL_SWITCH).
//
// Two vegetation kinds: the culms and branches (an ordinary shadow, no depth prepass) and the
// leaves (the vegetation's shadow filter and depth prepass, drawn before the terrain), each a group
// of the prototypes' draws, from one GPU cull. The instances are a function of the sites, and the
// sites of the rim ground (BambooGroves.ts), planted per land chunk in the chunks' order ( cj, ci ),
// once, at load; on a page with the plant bed (PlantBed.ts), less those inside the disc it clears and with its
// own culms after them. Not yet: the game's planting and cutting.

export const BAMBOO = {
	internode: [ 0.1, 0.24 ] as const, // internode length at the foot and up the culm (m, of a 7.2 m culm)
	branches: 0.55, // branches from this share of a culm's height up
	branch: 0.12, // the longest branch (of the height)
	card: 0.5, // a leaf card's side (m)
	crownReach: 0.8, // a leaf is in the open (its shade's radial share 1) from this share of the crown's farthest corner out (`spray`; the leaves' mean shade 0.66)
	flutter: 0.035, // a card's flutter at its tip in a gust's core (m: Deform.ts leafFlutter, A_l; the weight from its twig to its tip squared)
	sprayStiffness: 0.3, // a spray's stiffness on its branch (Deform.ts sprayBend)
	branchStiffness: 0.3, // a branch's stiffness k_b at its foot radius `branchRadius` (m), growing with it (Deform.ts branchBend)
	branchRadius: 0.004,
	// the culms' prototypes: bands of a culm's height over GROVES.height (the sites' 1st to 99th
	// percentile, BambooGroves.ts culmAt) by bands of its girth over its height's
	// ( height / GROVES.slender / 2 ), each band an equal ratio, so for all but about one culm in
	// fifty a culm's leaves are scaled from its prototype's by at most about a tenth
	prototypes: { heights: 4, height: [ 0.6, 1.28 ] as const, girths: 2, girth: [ 0.74, 1.3 ] as const },
	// the far level: the culm's sides, its branches' wood (a branch is a third of its culm's width at
	// its node, under a pixel where the culm's foot switches at LEVEL_SWITCH's three: drawn, it is
	// two thirds of the far culm's triangles), the share of the leaf cards kept and the least length
	// of a segment of its tube (m: whole internodes, about four, so about a quarter of the near
	// level's rings; a ring at every node had made the culms most of the bamboo's cost in the
	// island's views, where every culm is far)
	far: { sides: 4, branches: false, cards: 0.5, segment: 1 },
};

// the internodes' reference culm (BAMBOO.internode): its height and foot radius (m)
const REF = { height: 7.2, radius: 0.02 };

// The culm's wall: a share of its diameter, and its axial modulus (Pa), moso bamboo's (P. G. Dixon
// and L. J. Gibson, "The structure and mechanics of Moso bamboo material", Journal of the Royal
// Society Interface 11, 2014: a 12.0 mm wall at a 13.7 cm diameter, and the mean modulus of its
// flexure specimens outside the innermost tissue ( r / a > 0.15 ), 10.56 GPa).
const CULM_WALL = 12.0 / 137, CULM_MODULUS = 10.56e9;
/** A culm's wind load, its main bend's load in fair's mean wind (Deform.ts mainBend's lambda_0,
 * PLANT_BEND): lambda_0 = F0 H^2 / EI0, the crown's drag over the culm's stiffness at its foot. The
 * culm: H tall, a hollow tube of foot radius r (`radius`), its wall CULM_WALL of its diameter, so
 * EI0 = E pi / 64 D^4 ( 1 - ( 1 - 2 t / D )^4 ), E CULM_MODULUS. The crown: an ellipse as long as
 * the culm's leafy share (from BAMBOO.branches up) and as broad as twice its longest branch
 * (BAMBOO.branch), loaded at its middle by F0 = 0.5 rho C_D A U^2 (Deform.ts CROWN_DRAG, rho
 * Wind.ts AIR_DENSITY), U fair's mean wind there by the log law (Wind.ts `logLaw`). The drag's
 * area grows as H^2 and its arm as H while the stiffness grows as r^4 at a fixed wall share, so the
 * load goes as ( H / r )^4 (and the log law's slow rise with height): the grown culm (13 m, 5 cm)
 * takes 0.40 and leans 7 degrees on a fair day; one a fifth more slender takes about twice that. */
export function culmLoad( height: number, radius: number ): number {

	const D = 2 * radius, d = D * ( 1 - 2 * CULM_WALL );
	const stiffness = CULM_MODULUS * Math.PI / 64 * ( D ** 4 - d ** 4 );
	const area = Math.PI / 4 * ( 1 - BAMBOO.branches ) * height * 2 * BAMBOO.branch * height;
	const u = REFERENCE_SPEED * logLaw( ( 1 + BAMBOO.branches ) / 2 * height );
	const drag = 0.5 * AIR_DENSITY * CROWN_DRAG.c * Math.pow( u, 2 + CROWN_DRAG.v ) * area;
	return drag * height * height / stiffness;

}

/** The culms' and branches' mesh layout: `culm` (where in its internode, 0 at the node below to 1
 * at the node above), where it hangs on the culm (`plantPart`, PlantInstances.ts), the sway (as the
 * leaf cards': `leafSway`) and the branch a vertex lies on (`branchFrom`, `branchTo`: TreeMesh.ts
 * BRANCH_ATTRIBUTES; the wood carries no spray, so not the spray's two). The leaves' layout carries
 * all four (`leafLayout`), interleaved in one buffer to stay within WebGPU's eight vertex buffers. */
const LIMBS = Object.keys( BRANCH_ATTRIBUTES );
const WOOD_LIMBS = [ 'branchFrom', 'branchTo' ];
const culmLayout = () => new MeshBuilder( { culm: 1, [ PLANT_PART ]: 2, leafSway: 4, branchFrom: 4, branchTo: 4 }, WOOD_LIMBS );
const leavesLayout = () => leafLayout( { [ PLANT_PART ]: 2, ...BRANCH_ATTRIBUTES }, LIMBS );
type Branch = ReturnType<typeof branchValues>;
// a vertex on no branch: the culm's, and the cards of a top tuft
const NONE = branchValues();

/** A prototype's culm, upright at the origin and turned to +x (its instances lean and turn it). */
interface Culm {
	height: number; radius: number;
	/** eta, the share of the culm's height at a point, 0..1 */
	eta: ( y: number ) => number;
}

/** What a level builds: the culm's sides, the least length of a segment of its tube (a ring at
 * each node on the near level, 0; whole internodes at least that long on the far one), whether the
 * branches' wood is drawn, the leaf cards' share kept. */
interface Level { sides: number | null; segment: number; branches: boolean; cards: number }
const NEAR: Level = { sides: null, segment: 0, branches: true, cards: 1 };
const FAR: Level = { sides: BAMBOO.far.sides, segment: BAMBOO.far.segment, branches: BAMBOO.far.branches, cards: BAMBOO.far.cards };

/** The leaves' crown, which their normals and shade are taken from (`spray`): the middle of its
 * cards' corners across ( x, z ) and their farthest from it (by BAMBOO.crownReach), of every card
 * the near level builds; or, while it is measured, null, the cards only recording their corners
 * in `corners`. */
interface Crown { x: number; z: number; reach: number }

/** A leaf card's normal, the sum of three directions normalised: out from its crown's middle
 * across ( x, z ) by `out`, its card's own normal by `card` and up by `up` ( at the culm's foot,
 * and more by the share of its height ). A card stands for a spray of leaves turned every way,
 * whose light varies little across the crown; the crown's own shade is the sun's map's. So the
 * normals lean up more than out: under the fair noon's sun (52 degrees) about one leaf in forty
 * takes the key at N.L under 0.2, whichever way its culm leans. */
const LEAF_NORMAL = { out: 0.35, card: 0.35, up: [ 0.3, 0.35 ] as const };

interface Build { culms: MeshBuilder; leaves: MeshBuilder; rng: Rng; level: Level; crown: Crown | null; corners?: THREE.Vector3[] }

const upright = ( height: number, radius: number ): Culm => ( { height, radius, eta: ( y ) => Math.min( 1, Math.max( 0, y / height ) ) } );

// ------------------------------------------------------------------ a culm's mesh

const axisAt = ( c: Culm, s: number, out: THREE.Vector3 ) => out.set( 0, s * c.height, 0 );
// the wind's sway at a point of a prototype: eta^2 (the instance's yield multiplies it) and eta
const swayAt = ( c: Culm, y: number, flutter: number, phase: number ) => [ c.eta( y ) ** 2, flutter, phase, c.eta( y ) ];

const _t = new THREE.Vector3(), _n = new THREE.Vector3(), _bn = new THREE.Vector3();
const _d = new THREE.Vector3(), _a = new THREE.Vector3();

/** A straight segment of tube from `a` to `b` (radii ra, rb), its rings `values` carry; `phase`
 * runs from p0 to p1 (the internode's); on the culm's tube (`hang` null: each ring hangs from its
 * own height) or off it, hanging from share `hang` of the culm. */
function segment( mesh: MeshBuilder, c: Culm, a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, sides: number, rings: readonly number[], values: { p0: number; p1: number; hang: number | null; phase: number; branch: Branch } ): void {

	tube( mesh, c, rings.map( ( s ) => ( { at: a.clone().lerp( b, s ), r: ra + ( rb - ra ) * s, phase: values.p0 + ( values.p1 - values.p0 ) * s } ) ), sides, values );

}

/** A tube through `rings` (each its centre, radius and phase), its rings shared by the pieces on
 * either side, each square to the line through its neighbours (an end's, to its piece); the rest
 * as `segment`'s. A ring shared halves the vertices a tube of many pieces takes: the culm's phase
 * runs on over its nodes (the material takes its fraction), and a branch's is one throughout. */
function tube( mesh: MeshBuilder, c: Culm, rings: readonly { at: THREE.Vector3; r: number; phase: number }[], sides: number, values: { hang: number | null; phase: number; branch: Branch } ): void {

	const first = mesh.count, row = sides + 1;
	for ( let i = 0; i < rings.length; i ++ ) {

		_t.subVectors( rings[ Math.min( i + 1, rings.length - 1 ) ].at, rings[ Math.max( i - 1, 0 ) ].at ).normalize();
		_n.set( 0, 0, 1 ).cross( _t );
		if ( _n.lengthSq() < 1e-4 ) _n.set( 1, 0, 0 ).cross( _t );
		_n.normalize();
		_bn.crossVectors( _t, _n );
		const { at: centre, r, phase } = rings[ i ];
		const part = values.hang === null ? [ c.eta( centre.y ), 1 ] : [ values.hang, 0 ];
		for ( let j = 0; j <= sides; j ++ ) {

			const ang = ( j % sides ) / sides * Math.PI * 2;
			_d.copy( _n ).multiplyScalar( Math.cos( ang ) ).addScaledVector( _bn, Math.sin( ang ) );
			const p = centre.clone().addScaledVector( _d, r );
			const index = mesh.vertex( p, {
				culm: [ phase ], [ PLANT_PART ]: part, leafSway: swayAt( c, p.y, 0, values.phase ), ...values.branch,
			} );
			// the seam shares its first vertex's normal
			if ( j === sides ) mesh.seams.push( index - sides, index );

		}

	}
	for ( let i = 0; i < rings.length - 1; i ++ ) for ( let j = 0; j < sides; j ++ ) {

		const p = first + i * row + j, q = p + 1, r = p + row, s = q + row;
		mesh.indices.push( p, q, r, q, s, r );

	}

}

/** One culm: its tube through its nodes (a straight piece from node to node), then its branches and leaves. */
function culm( b: Build, c: Culm ): void {

	const { rng, level } = b;
	const phase = rng();
	// the nodes: internodes short at the foot, longest a third of the way up, shorter again at the top
	const nodes: number[] = [ 0 ];
	for ( let at = 0; at < c.height; ) {

		const s = at / c.height;
		const length = ( BAMBOO.internode[ 0 ] + ( BAMBOO.internode[ 1 ] - BAMBOO.internode[ 0 ] ) * smooth( 0, 0.35, s ) * ( 1 - 0.35 * smooth( 0.7, 1, s ) ) ) * ( c.height / REF.height * 0.5 + 0.5 ) * ( 0.9 + 0.2 * rng() );
		at = Math.min( c.height, at + length );
		nodes.push( at );

	}
	if ( nodes[ nodes.length - 1 ] - nodes[ nodes.length - 2 ] < 0.05 ) nodes.splice( nodes.length - 2, 1 );
	const radiusAt = ( s: number ) => c.radius * ( 1 - 0.3 * s - 0.6 * Math.pow( s, 5 ) );
	const sides = level.sides ?? ( c.radius > 0.012 ? 8 : 6 );
	// the foot a little into the ground
	const below = new THREE.Vector3( 0, - 0.15, 0 );
	segment( b.culms, c, below, axisAt( c, 0, _a ).clone(), c.radius * 1.05, c.radius, sides, [ 0, 1 ], { p0: 0.5, p1: 1, hang: null, phase, branch: NONE } );
	// the tube: a ring at the foot's node and then at each node at least level.segment above the
	// last ring, and the top; its phase the node's number, so it runs on over the internodes, one a
	// whole internode (the material takes its fraction)
	const rings = [ 0 ];
	for ( let k = 1; k < nodes.length; k ++ ) if ( nodes[ k ] - nodes[ rings[ rings.length - 1 ] ] >= level.segment || k === nodes.length - 1 ) rings.push( k );
	tube( b.culms, c, rings.map( ( k ) => ( { at: axisAt( c, nodes[ k ] / c.height, _a ).clone(), r: radiusAt( nodes[ k ] / c.height ), phase: k } ) ), sides, { hang: null, phase, branch: NONE } );
	let side = rng() < 0.5 ? 1 : - 1;
	for ( let k = 0; k < nodes.length - 1; k ++ ) {

		const s0 = nodes[ k ] / c.height;
		const a = axisAt( c, s0, _a ).clone();
		// two branches at each node in the upper part, a main one and a lesser, alternately to
		// either side
		if ( s0 >= BAMBOO.branches && k > 0 && s0 < 0.97 ) {

			branch( b, c, a, s0, side, 0, radiusAt( s0 ), phase );
			branch( b, c, a, s0, side, 1, radiusAt( s0 ), phase );
			side = - side;

		}

	}
	// the top: a tuft of sprays round the last node, drooping (the far level every other one)
	const top = axisAt( c, 1, _a ).clone();
	const tip = new THREE.Vector3( 0, 1, 0 );
	const tuft = 8, kept = Math.round( tuft * level.cards );
	for ( let k = 0; k < tuft; k ++ ) {

		const az = ( k / tuft ) * Math.PI * 2 + rng() * 0.6;
		const dir = new THREE.Vector3( Math.cos( az ), 0, Math.sin( az ) ).multiplyScalar( 0.8 ).add( tip ).add( new THREE.Vector3( 0, - 0.35, 0 ) ).normalize();
		const from = top.clone().addScaledVector( tip, - 0.15 * rng() ), size = BAMBOO.card * ( 0.75 + 0.3 * rng() );
		if ( k % ( tuft / kept ) === tuft / kept - 1 ) spray( b, c, from, dir, size * Math.sqrt( tuft / kept ), 1, NONE );

	}

}

/** A branch from the culm's node at `at` (s along the culm), out to one `side` (the node's main
 * one, or the `lesser` beside it): up and out, then drooping, with sprays along it (the far level
 * the outer ones, enlarged to keep their cover). */
function branch( b: Build, c: Culm, at: THREE.Vector3, s: number, side: number, lesser: number, r: number, phase: number ): void {

	const { rng, level } = b;
	// turned toward the way the culm leans (the prototype's +x), swung to the side
	const az = side * ( 0.5 + 0.9 * rng() ) + lesser * side * ( 0.3 + 0.4 * rng() );
	const flat = new THREE.Vector3( Math.cos( az ), 0, Math.sin( az ) );
	const rise = 0.7 - 0.5 * s + 0.2 * rng();
	const dir = flat.clone().add( new THREE.Vector3( 0, rise, 0 ) ).normalize();
	// longest in the middle of the leafy part
	const middle = ( 1 + BAMBOO.branches ) / 2;
	const length = BAMBOO.branch * c.height * ( 1 - 6 * ( s - middle ) ** 2 ) * ( 0.75 + 0.4 * rng() ) * ( 1 - 0.4 * lesser );
	if ( length < 0.15 ) return;
	const end = at.clone().addScaledVector( dir, length ).add( new THREE.Vector3( 0, - 0.25 * length, 0 ) );
	const mid = at.clone().addScaledVector( dir, length * 0.55 );
	const curve = new THREE.QuadraticBezierCurve3( at.clone().addScaledVector( dir, r ), mid, end );
	// the branch's wind: from its start to its end, stiffer the thicker it is
	const foot = r * 0.32;
	const give = 1 - Math.min( 0.9, BAMBOO.branchStiffness * foot / BAMBOO.branchRadius );
	const wood = branchValues( curve.v0, end, give );
	const steps = 3;
	if ( level.branches ) tube( b.culms, c, Array.from( { length: steps + 1 }, ( _, i ) => ( { at: curve.getPoint( i / steps ), r: r * 0.32 * ( 1 - i / steps * 0.7 ), phase: 0.5 } ) ), 4, { hang: s, phase, branch: wood } );
	// sprays along it, hanging out along the branch and steeply down (every draw taken, so both
	// levels place the same cards)
	const cards = 1 + Math.floor( rng() * 2 + length * 3.5 );
	const kept = Math.max( 1, Math.round( cards * level.cards ) );
	for ( let k = 0; k < cards; k ++ ) {

		const t = 0.2 + 0.8 * ( k + 0.5 * rng() ) / cards;
		const from = curve.getPoint( t );
		const along = curve.getTangent( t ).normalize();
		const turn = ( k % 2 === 0 ? 1 : - 1 ) * ( 0.3 + 0.5 * rng() );
		const out = along.clone().applyAxisAngle( UP, turn ).add( new THREE.Vector3( 0, - 0.7 - 0.9 * rng(), 0 ) ).normalize();
		const size = BAMBOO.card * ( 0.8 + 0.35 * rng() ) * Math.min( 1, 0.6 + length );
		if ( k >= cards - kept ) spray( b, c, from, out, size * Math.sqrt( cards / kept ), s, wood );

	}

}

/** A leaf card from `from`, its spray hanging out along `out` (the atlas tile's up), turned about
 * it up to about 70 degrees either way, its upper face the front, on `branch` (its attributes,
 * TreeMesh.ts branchValues), hanging from share `hang` of the culm; its normal bent out from the
 * culm and up, its colour the exposure. */
function spray( b: Build, c: Culm, from: THREE.Vector3, out: THREE.Vector3, size: number, hang: number, branch: Branch ): void {

	const rng = streamAt( from, 23 );
	const Y = out.clone().normalize();
	// the card's width across the spray, turned about it every way short of edge-on from above
	const X = new THREE.Vector3().crossVectors( UP, Y );
	if ( X.lengthSq() < 1e-4 ) X.set( 1, 0, 0 );
	X.normalize().applyAxisAngle( Y, ( rng() - 0.5 ) * 2.4 );
	const N = new THREE.Vector3().crossVectors( X, Y ).normalize();
	if ( N.y < 0 ) {

		N.negate();
		X.negate();

	}
	const tile = Math.floor( rng() * 4 ), tu = ( tile % 2 ) * 0.5, tv = Math.floor( tile / 2 ) * 0.5;
	const inset = 2 / 512;
	const flutterPhase = rng();
	const first = b.leaves.count;
	// the spray's own swing, from its foot along the card
	const limbs = sprayValues( branch, from, from.clone().addScaledVector( Y, size ), 1 - BAMBOO.sprayStiffness );
	for ( const [ cx, cy, u, v ] of [ [ - 0.5, 0, 0, 0 ], [ 0.5, 0, 1, 0 ], [ 0.5, 1, 1, 1 ], [ - 0.5, 1, 0, 1 ] ] ) {

		const p = from.clone().addScaledVector( X, cx * size ).addScaledVector( Y, ( cy - 0.04 ) * size );
		if ( ! b.crown ) {

			b.corners?.push( p );
			continue;

		}
		// out from the crown's middle, toward the card's own normal and up (`LEAF_NORMAL`)
		const away = new THREE.Vector3( p.x - b.crown.x, 0, p.z - b.crown.z );
		const radial = Math.min( 1, away.length() / b.crown.reach );
		away.normalize();
		const height = c.eta( p.y );
		const nn = away.clone().multiplyScalar( LEAF_NORMAL.out ).addScaledVector( N, LEAF_NORMAL.card ).addScaledVector( UP, LEAF_NORMAL.up[ 0 ] + LEAF_NORMAL.up[ 1 ] * height ).normalize();
		const exposure = Math.min( 1, 0.5 * radial + 0.45 * height + 0.15 * rng() );
		const k = 0.32 + 0.68 * exposure * exposure;
		b.leaves.vertex( p, {
			normal: [ nn.x, nn.y, nn.z ],
			uv: [ tu + inset + u * ( 0.5 - 2 * inset ), tv + inset + v * ( 0.5 - 2 * inset ) ],
			color: [ k, k, k ],
			leafSway: swayAt( c, p.y, BAMBOO.flutter * cy * cy, flutterPhase ),
			[ PLANT_PART ]: [ hang, 0 ],
			...limbs,
		} );

	}
	if ( b.crown ) b.leaves.indices.push( first, first + 1, first + 2, first, first + 2, first + 3 );

}

// ------------------------------------------------------------------ the prototypes and instances

// the culms' prototypes, ( height band, girth band ) as height * girths + girth
const CULM_PROTOTYPES = BAMBOO.prototypes.heights * BAMBOO.prototypes.girths;
// a band's middle, of `count` bands of equal ratio over [ lo, hi ] (its geometric middle), and the
// band of a value
const bandMiddle = ( [ lo, hi ]: readonly [ number, number ], count: number, k: number ) => lo * ( hi / lo ) ** ( ( k + 0.5 ) / count );
const bandOf = ( [ lo, hi ]: readonly [ number, number ], count: number, x: number ) => Math.min( count - 1, Math.max( 0, Math.floor( Math.log( x / lo ) / Math.log( hi / lo ) * count ) ) );

/** Prototype `k`'s culm: its band's middle height and girth (GROVES.height is a load-time setting, read
 * here once). */
function prototypeCulm( k: number ): Culm {

	const P = BAMBOO.prototypes;
	const height = GROVES.height * bandMiddle( P.height, P.heights, Math.floor( k / P.girths ) );
	return upright( height, height / GROVES.slender / 2 * bandMiddle( P.girth, P.girths, k % P.girths ) );

}

/** Prototype `k`'s crown (`Crown`): its near level's cards measured, from the same seed, so both
 * levels take their leaves' light from one crown. */
function crownOf( k: number ): Crown {

	const corners: THREE.Vector3[] = [];
	culm( { culms: culmLayout(), leaves: leavesLayout(), rng: mulberry32( 0xba3b00 + k ), level: NEAR, crown: null, corners }, prototypeCulm( k ) );
	const x = corners.reduce( ( sum, p ) => sum + p.x, 0 ) / corners.length;
	const z = corners.reduce( ( sum, p ) => sum + p.z, 0 ) / corners.length;
	return { x, z, reach: BAMBOO.crownReach * Math.max( ...corners.map( ( p ) => Math.hypot( p.x - x, p.z - z ) ) ) };

}

/** A prototype's two meshes at a level, from its fixed seed. */
function prototypeMesh( k: number, level: Level ): { culms: THREE.BufferGeometry; leaves: THREE.BufferGeometry } {

	const b: Build = { culms: culmLayout(), leaves: leavesLayout(), rng: mulberry32( 0xba3b00 + k ), level, crown: crownOf( k ) };
	culm( b, prototypeCulm( k ) );
	const name = `culm ${ k } ${ level === NEAR ? 'near' : 'far' }`;
	return { culms: b.culms.geometry( `bamboo ${ name }` ), leaves: b.leaves.geometry( `bamboo leaves ${ name }` ) };

}

/** The sites' instances, in their order: each culm of the prototype nearest its height and girth. */
function instances( sites: Sites ): PlantInstance[] {

	const P = BAMBOO.prototypes;
	return sites.culms.map( ( site ): PlantInstance => {

		const q = site.height / GROVES.height, g = site.radius / ( site.height / GROVES.slender / 2 );
		const k = bandOf( P.height, P.heights, q ) * P.girths + bandOf( P.girth, P.girths, g );
		const proto = prototypeCulm( k );
		const scale = site.height / proto.height;
		return {
			prototype: k, x: site.x, y: site.y, z: site.z, yaw: Math.atan2( site.outZ, site.outX ),
			height: site.height, scale, girth: site.radius / proto.radius, limb: scale,
			lean: site.lean, bow: site.bow, load: culmLoad( site.height, site.radius ),
			width: 2 * site.radius, reach: BAMBOO.branch * site.height + BAMBOO.card,
			look: [ site.age, site.grove, 1, leafBandAt( site.seed ) ],
		};

	} );

}

// ------------------------------------------------------------------ the app's bamboo

export type Sites = { culms: CulmSite[] };

// the chunks' order ( cj, ci ), as the island's meshes are ordered (ChunkMerge.ts)
const order = ( a: { ci: number; cj: number }, b: { ci: number; cj: number } ) => a.cj - b.cj || a.ci - b.ci;
// the chunk's square (Chunks.ts chunkBox)
const chunkBox = ( ci: number, cj: number ) => ( { x0: ci * SEABED_TILE, z0: cj * SEABED_TILE, x1: ci * SEABED_TILE + SEABED_TILE, z1: cj * SEABED_TILE + SEABED_TILE } );

/** The sites over `data`'s land: every land chunk planted in the chunks' order (BambooGroves.ts,
 * the rim ground's distance from the cliff's edge); with a plant bed (PlantBed.ts), none inside
 * the disc it clears, and its own culms after them. The birds' headless runs read them too, with no
 * bed (tools/island/verify-sea-life.mjs `--birds`). */
export function plantSites( data: WorldData, bed: Clearing | null = null ): Sites {

	const culms = islandCulms( data );
	const sites: Sites = { culms: bed ? culms.filter( ( c ) => ! bed.holds( c.x, c.z ) ) : culms };
	if ( bed ) sites.culms.push( ...bed.culms );
	return sites;

}

/** The culms over `data`'s land, every land chunk planted in the chunks' order (BambooGroves.ts). */
export function islandCulms( data: WorldData ): CulmSite[] {

	const culms: CulmSite[] = [], top = surfaceHeights( data );
	for ( const { ci, cj } of [ ...data.islands ].sort( order ) ) culms.push( ...plantCulms( data.rimGround, top, chunkBox( ci, cj ) ) );
	return culms;

}

/** The bamboo over the land's top: its prototypes' draws under `culms` and `leaves`, the plants
 * the sites' instances (PlantInstances.ts), in its surfaces (BambooMaterials.ts: the leaves' atlas,
 * made once). */
export class Bamboo {

	readonly plants: PlantInstances;
	readonly culms: THREE.Group;
	readonly leaves: THREE.Group;
	private readonly shown: Sites;

	constructor( sites: Sites, surfaces: { shared: Shared; atlas: LeafAtlas } ) {

		const draws: PlantDraw[] = [];
		for ( let k = 0; k < CULM_PROTOTYPES; k ++ ) {

			const near = prototypeMesh( k, NEAR ), far = prototypeMesh( k, FAR );
			draws.push( ...levelDraws( 0, k, near.culms, far.culms, true ) );
			draws.push( ...levelDraws( 1, k, near.leaves, far.leaves, false ) );

		}
		this.shown = sites;
		this.plants = new PlantInstances( {
			name: 'Bamboo', parts: BAMBOO_PARTS, draws, plants: instances( this.shown ),
			material: bambooMaterials( surfaces ),
		} );
		[ this.culms, this.leaves ] = this.plants.roots;
		for ( const mesh of this.culms.children ) mesh.userData.culms = true;
		// before the terrain, as all the vegetation (the turf it covers then fails the depth test)
		for ( const mesh of this.leaves.children ) mesh.renderOrder = - 1;

	}

	/** The culms' sites (for the diagnostics). */
	sites(): Sites {

		return this.shown;

	}

}

/** The bamboo over `data`'s land (`Bamboo`), with the plant bed's where there is one. */
export function buildBamboo( data: WorldData, surfaces: { shared: Shared; atlas: LeafAtlas }, bed: Clearing | null = null ): Bamboo {

	return new Bamboo( plantSites( data, bed ), surfaces );

}

/** The bamboo's two vegetation kinds: the culms (an ordinary shadow) and the leaves. No tier
 * changes their cost and they keep no history. */
export function bambooKinds( bamboo: Bamboo ): VegetationKind[] {

	return [
		{ name: 'bamboo', root: bamboo.culms, prepass: false, shadowFilter: 'ordinary', sunCaster: true, rainBake: true, mirrored: true, cost: 'detailDistance', testMode: 'stateless' },
		{ name: 'bamboo leaves', root: bamboo.leaves, prepass: true, shadowFilter: 'vegetation', sunCaster: true, rainBake: true, mirrored: true, mirrorPrepass: true, cost: 'detailDistance', testMode: 'stateless' },
	];

}
