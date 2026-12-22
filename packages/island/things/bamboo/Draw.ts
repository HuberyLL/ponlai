import * as THREE from 'three/webgpu';
import { type Shared, AIR_DENSITY, REFERENCE_SPEED, logLaw, CROWN_DRAG, PLANT_PART, PlantInstances, levelDraws, type PlantDraw, type PlantInstance, BRANCH_ATTRIBUTES, MeshBuilder, UP, branchValues, leafLayout, smooth, sprayValues, streamAt, type LeafAtlas } from '../../../render/index.ts';
import { mulberry32, type Rng } from '../../../render/data.ts';
import type { DrawnThing } from '../Drawn.ts';
import { GROVES } from './Groves.ts';
import { BAMBOO_PARTS, BAMBOO_WIND, bambooMaterials, leafAtlas, leafBandAt } from './Materials.ts';
import { CROWN, bamboo, type CulmSite } from './Place.ts';

// Penglai's bamboo: the culms built where the groves place them, in a few groves on the land.
//
// Penglai's bamboo (浮筠之簳): "green leaves, purple stems, seeds as big as pearls" (Wang Jia, Shiyi ji,
// book 10, on Penglai), the one plant that text gives the island itself, the wind in its leaves ringing
// like bells and chimes. The text gives the bamboo its name, not its look: its kin here is a green
// running bamboo of the genus Phyllostachys, and the form is after groves of it. Place.ts says where
// each culm stands and its height, girth, age, lean and bow; Materials.ts colours it.
//
// - The culm is a smooth tube from node to node, the node read from the material's ring. No swell at
//   the node: a tube wider at a node's foot than the internode below it ends would leave an open ring
//   there.
// - The branches start a little over halfway up, at every node, alternately to one side and the other
//   (turned toward the way the culm leans), longest in the middle of the leafy part, rising and then
//   drooping.
// - The leaves are a few sprays on cards along each branch's outer part, hanging steeply and turned
//   every way about the line they hang along, so they hang in loose drooping layers with the sky and
//   the culms showing between them, not a ball of foliage, and some face the eye from the side as from
//   above (cards laid flat show only their edges from the side). Their normals bend out from the
//   crown's middle (`Crown`), not the culm's axis: the branches all turn toward the way the culm leans,
//   so from the axis every leaf faced that way, and a culm leaning away from the sun had all its leaves
//   turned from it.
//
// The wind: each culm bends from its own foot by its wind load (`culmLoad`), at its own rate and phase
// (Deform.ts mainBend); the gusts carry most of that bend, so neighbouring culms move together as a
// gust runs through the grove and apart only a little on their own. Each branch swings about its start
// (branchBend), each spray on its branch again (sprayBend) and flutters (leafFlutter).
//
// A prototype's form draws from one stream seeded by its number; its cards from a stream of their own
// (TreeMesh.ts streamAt).
//
// Drawn as instances (vegetation/PlantInstances.ts): every site an instance of the nearest prototype
// (BAMBOO.prototypes), scaled to its height and girth, turned to the way it leans, leaning and bowing
// by its site (`stemAxis`). Its `look` carries the culm's age, the groves' density at its foot, 1 (the
// leaves' shade, Materials.ts leafMaterial) and its place on the leaf band (Materials.ts leafBandAt).
// The far level (BAMBOO.far) takes over where the culm is a few pixels wide (vegetation/Lod.ts
// LEVEL_SWITCH).
//
// A culm's resource (a clump: Resources.ts) is found from its foot; a cut culm is hidden in place
// (ResourceView.ts). The views to check it by: views.json, for tools/kit/look.mjs's and
// capture-set.mjs's `--views-file`. Not yet: the game's planting.

const BAMBOO = {
	internode: [ 0.1, 0.24 ] as const, // internode length at the foot and up the culm (m, of a 7.2 m culm)
	branches: CROWN.from, // the share of a culm's height they start at
	branch: CROWN.branch, // the longest branch (of the height)
	card: 0.5, // a leaf card's side (m)
	crownReach: 0.8, // a leaf is in the open (its shade's radial share 1) from this share of the crown's farthest corner out (`spray`; the leaves' mean shade 0.66)
	flutter: 0.035, // a card's flutter at its tip in a gust's core (m: Deform.ts leafFlutter, A_l; the weight from its twig to its tip squared)
	sprayStiffness: 0.3, // a spray's stiffness on its branch (Deform.ts sprayBend)
	branchStiffness: 0.3, // a branch's stiffness k_b at its foot radius `branchRadius` (m), growing with it (Deform.ts branchBend)
	branchRadius: 0.004,
	// the culms' prototypes: bands of a culm's height over GROVES.height (the sites' 1st to 99th
	// percentile, Place.ts culmAt) by bands of its girth over its height's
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
function culmLoad( height: number, radius: number ): number {

	const D = 2 * radius, d = D * ( 1 - 2 * CULM_WALL );
	const stiffness = CULM_MODULUS * Math.PI / 64 * ( D ** 4 - d ** 4 );
	const area = Math.PI / 4 * ( 1 - BAMBOO.branches ) * height * 2 * BAMBOO.branch * height;
	const u = REFERENCE_SPEED * logLaw( ( 1 + BAMBOO.branches ) / 2 * height );
	const drag = 0.5 * AIR_DENSITY * CROWN_DRAG.c * Math.pow( u, 2 + CROWN_DRAG.v ) * area;
	return drag * height * height / stiffness;

}

/** The culms' and branches' mesh layout: `culm` (where in its internode, 0 at the node below to 1 at the
 * node above), where it hangs on the culm (`plantPart`), the sway (`leafSway`) and the branch a vertex
 * lies on (`branchFrom`, `branchTo`: TreeMesh.ts BRANCH_ATTRIBUTES; the wood carries no spray, so not
 * the spray's two). */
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
	eta: ( y: number ) => number;
}

/** What a level builds: the least length of a segment of the culm's tube is 0 on the near one (a ring at
 * each node), and `cards` is the share of the leaf cards kept. */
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

const axisAt = ( c: Culm, s: number, out: THREE.Vector3 ) => out.set( 0, s * c.height, 0 );
// the wind's sway at a point: eta^2 (the instance's yield multiplies it), the flutter, its phase and
// eta
const swayAt = ( c: Culm, y: number, flutter: number, phase: number ) => [ c.eta( y ) ** 2, flutter, phase, c.eta( y ) ];

const _t = new THREE.Vector3(), _n = new THREE.Vector3(), _bn = new THREE.Vector3();
const _d = new THREE.Vector3(), _a = new THREE.Vector3();

/** A straight segment of tube from `a` to `b` (radii ra, rb), its phase (the internode's) from p0 to p1;
 * on the culm's tube (`hang` null: each ring hangs from its own height) or off it, hanging from share
 * `hang` of the culm. */
function segment( mesh: MeshBuilder, c: Culm, a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, sides: number, rings: readonly number[], values: { p0: number; p1: number; hang: number | null; phase: number; branch: Branch } ): void {

	tube( mesh, c, rings.map( ( s ) => ( { at: a.clone().lerp( b, s ), r: ra + ( rb - ra ) * s, phase: values.p0 + ( values.p1 - values.p0 ) * s } ) ), sides, values );

}

/** A tube through `rings`, each square to the line through its neighbours. The pieces on either side
 * share a ring, which halves the vertices a tube of many pieces takes: the culm's phase runs on over
 * its nodes (the material takes its fraction), and a branch's is one throughout. */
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
	// the tube's phase is the node's number, so it runs on over the internodes, one a whole internode
	const rings = [ 0 ];
	for ( let k = 1; k < nodes.length; k ++ ) if ( nodes[ k ] - nodes[ rings[ rings.length - 1 ] ] >= level.segment || k === nodes.length - 1 ) rings.push( k );
	tube( b.culms, c, rings.map( ( k ) => ( { at: axisAt( c, nodes[ k ] / c.height, _a ).clone(), r: radiusAt( nodes[ k ] / c.height ), phase: k } ) ), sides, { hang: null, phase, branch: NONE } );
	let side = rng() < 0.5 ? 1 : - 1;
	for ( let k = 0; k < nodes.length - 1; k ++ ) {

		const s0 = nodes[ k ] / c.height;
		const a = axisAt( c, s0, _a ).clone();
		// a main branch and a lesser
		if ( s0 >= BAMBOO.branches && k > 0 && s0 < 0.97 ) {

			branch( b, c, a, s0, side, 0, radiusAt( s0 ), phase );
			branch( b, c, a, s0, side, 1, radiusAt( s0 ), phase );
			side = - side;

		}

	}
	// a tuft of sprays round the last node, drooping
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

/** A branch from the culm's node at `at` (s along the culm), out to one `side` (the node's main one, or
 * the `lesser` beside it); the far level keeps the outer sprays, enlarged to keep their cover. */
function branch( b: Build, c: Culm, at: THREE.Vector3, s: number, side: number, lesser: number, r: number, phase: number ): void {

	const { rng, level } = b;
	// turned toward the way the culm leans (the prototype's +x), swung to the side
	const az = side * ( 0.5 + 0.9 * rng() ) + lesser * side * ( 0.3 + 0.4 * rng() );
	const flat = new THREE.Vector3( Math.cos( az ), 0, Math.sin( az ) );
	const rise = 0.7 - 0.5 * s + 0.2 * rng();
	const dir = flat.clone().add( new THREE.Vector3( 0, rise, 0 ) ).normalize();
	const middle = ( 1 + BAMBOO.branches ) / 2;
	const length = BAMBOO.branch * c.height * ( 1 - 6 * ( s - middle ) ** 2 ) * ( 0.75 + 0.4 * rng() ) * ( 1 - 0.4 * lesser );
	if ( length < 0.15 ) return;
	const end = at.clone().addScaledVector( dir, length ).add( new THREE.Vector3( 0, - 0.25 * length, 0 ) );
	const mid = at.clone().addScaledVector( dir, length * 0.55 );
	const curve = new THREE.QuadraticBezierCurve3( at.clone().addScaledVector( dir, r ), mid, end );
	// stiffer the thicker it is
	const foot = r * 0.32;
	const give = 1 - Math.min( 0.9, BAMBOO.branchStiffness * foot / BAMBOO.branchRadius );
	const wood = branchValues( curve.v0, end, give );
	const steps = 3;
	if ( level.branches ) tube( b.culms, c, Array.from( { length: steps + 1 }, ( _, i ) => ( { at: curve.getPoint( i / steps ), r: r * 0.32 * ( 1 - i / steps * 0.7 ), phase: 0.5 } ) ), 4, { hang: s, phase, branch: wood } );
	// every draw is taken on both levels, so they place the same cards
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

/** A leaf card from `from`, its spray hanging out along `out` (the atlas tile's up), its upper face the
 * front, hanging from share `hang` of the culm; its colour the exposure. */
function spray( b: Build, c: Culm, from: THREE.Vector3, out: THREE.Vector3, size: number, hang: number, branch: Branch ): void {

	const rng = streamAt( from, 23 );
	const Y = out.clone().normalize();
	// turned about the spray every way short of edge-on from above (up to about 70 degrees either way)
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
	const limbs = sprayValues( branch, from, from.clone().addScaledVector( Y, size ), 1 - BAMBOO.sprayStiffness );
	for ( const [ cx, cy, u, v ] of [ [ - 0.5, 0, 0, 0 ], [ 0.5, 0, 1, 0 ], [ 0.5, 1, 1, 1 ], [ - 0.5, 1, 0, 1 ] ] ) {

		const p = from.clone().addScaledVector( X, cx * size ).addScaledVector( Y, ( cy - 0.04 ) * size );
		if ( ! b.crown ) {

			b.corners?.push( p );
			continue;

		}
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

// the culms' prototypes, ( height band, girth band ) as height * girths + girth
const CULM_PROTOTYPES = BAMBOO.prototypes.heights * BAMBOO.prototypes.girths;
// a band's middle, of `count` bands of equal ratio over [ lo, hi ] (its geometric middle), and the
// band of a value
const bandMiddle = ( [ lo, hi ]: readonly [ number, number ], count: number, k: number ) => lo * ( hi / lo ) ** ( ( k + 0.5 ) / count );
const bandOf = ( [ lo, hi ]: readonly [ number, number ], count: number, x: number ) => Math.min( count - 1, Math.max( 0, Math.floor( Math.log( x / lo ) / Math.log( hi / lo ) * count ) ) );

/** GROVES.height is a load-time setting, read here once. */
function prototypeCulm( k: number ): Culm {

	const P = BAMBOO.prototypes;
	const height = GROVES.height * bandMiddle( P.height, P.heights, Math.floor( k / P.girths ) );
	return upright( height, height / GROVES.slender / 2 * bandMiddle( P.girth, P.girths, k % P.girths ) );

}

/** Prototype `k`'s crown: its near level's cards measured, from the same seed, so both levels take their
 * leaves' light from one crown. */
function crownOf( k: number ): Crown {

	const corners: THREE.Vector3[] = [];
	culm( { culms: culmLayout(), leaves: leavesLayout(), rng: mulberry32( 0xba3b00 + k ), level: NEAR, crown: null, corners }, prototypeCulm( k ) );
	const x = corners.reduce( ( sum, p ) => sum + p.x, 0 ) / corners.length;
	const z = corners.reduce( ( sum, p ) => sum + p.z, 0 ) / corners.length;
	return { x, z, reach: BAMBOO.crownReach * Math.max( ...corners.map( ( p ) => Math.hypot( p.x - x, p.z - z ) ) ) };

}

function prototypeMesh( k: number, level: Level ): { culms: THREE.BufferGeometry; leaves: THREE.BufferGeometry } {

	const b: Build = { culms: culmLayout(), leaves: leavesLayout(), rng: mulberry32( 0xba3b00 + k ), level, crown: crownOf( k ) };
	culm( b, prototypeCulm( k ) );
	const name = `culm ${ k } ${ level === NEAR ? 'near' : 'far' }`;
	return { culms: b.culms.geometry( `bamboo ${ name }` ), leaves: b.leaves.geometry( `bamboo leaves ${ name }` ) };

}

function instances( sites: readonly CulmSite[] ): PlantInstance[] {

	const P = BAMBOO.prototypes;
	return sites.map( ( site ): PlantInstance => {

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

/** `plants` draws its prototypes under `culms` and `leaves`. */
export class Bamboo {

	readonly plants: PlantInstances;
	readonly culms: THREE.Group;
	readonly leaves: THREE.Group;

	constructor( sites: readonly CulmSite[], surfaces: { shared: Shared; atlas: LeafAtlas } ) {

		const draws: PlantDraw[] = [];
		for ( let k = 0; k < CULM_PROTOTYPES; k ++ ) {

			const near = prototypeMesh( k, NEAR ), far = prototypeMesh( k, FAR );
			draws.push( ...levelDraws( 0, k, near.culms, far.culms, true ) );
			draws.push( ...levelDraws( 1, k, near.leaves, far.leaves, false ) );

		}
		this.plants = new PlantInstances( {
			name: 'Bamboo', parts: BAMBOO_PARTS, draws, plants: instances( sites ),
			material: bambooMaterials( surfaces ),
		} );
		[ this.culms, this.leaves ] = this.plants.roots;
		for ( const mesh of this.culms.children ) mesh.userData.culms = true;
		for ( const mesh of this.leaves.children ) mesh.renderOrder = - 1;

	}

}

/** The grown culm's bend, for the wind's probe (debug/WindProbe.ts): its kind's wind and its load. */
export const grownCulm = () => ( { wind: BAMBOO_WIND, load: culmLoad( GROVES.height, GROVES.height / GROVES.slender / 2 ) } );

// where the pointer meets a culm: its bare foot, then its leafy crown
const OUTLINE = [ [ 0, 0 ], [ 0.2, 0 ], [ 0.4, 0 ], [ 0.55, 0 ], [ 0.65, 0.45 ], [ 0.85, 0.5 ], [ 1, 0.2 ] ] as const;

export const bambooDrawn: DrawnThing<CulmSite> = {
	placed: bamboo,
	build( sites, { shared } ) {

		const { plants, culms, leaves } = new Bamboo( sites, { shared, atlas: leafAtlas() } );
		return {
			plants,
			kinds: [
				{ name: 'bamboo', root: culms, prepass: false, shadowFilter: 'ordinary', sunCaster: true, rainBake: true, cost: 'detailDistance', testMode: 'stateless' },
				{ name: 'bamboo leaves', root: leaves, prepass: true, shadowFilter: 'vegetation', sunCaster: true, rainBake: true, cost: 'detailDistance', testMode: 'stateless' },
			],
			outline: OUTLINE,
		};

	},
};
