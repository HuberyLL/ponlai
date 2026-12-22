import * as THREE from 'three/webgpu';
import { type Shared, PLANT_PART, PlantInstances, bakeBarkMaps, levelDraws, type PlantDraw, type PlantInstance, BRANCH_ATTRIBUTES, CanopyBuilder, addBranch, addLimb, branchValues, emitCards, smooth, sprayValues, type Card, type LeafAtlas, type BarkMaps } from '../../../render/index.ts';
import { mulberry32 } from '../../../render/data.ts';
import { crownLoad, thinCards } from '../Canopy.ts';
import { canopyMaterials } from '../CanopyMaterials.ts';
import type { DrawnThing } from '../Drawn.ts';
import type { ThingSite } from '../Placed.ts';
import { PINE_BARK, PINE_LOOK, needleColour, pineAtlas } from './Materials.ts';
import { PINES, pine } from './Place.ts';

// The pine: the island's timber tree, a straight trunk under a narrow cone of a crown.
//
// The form (`pineRecord`), drawn from one stream per prototype (PINE.seeds) at that prototype's
// height and spread (Place.ts PINES `forms`: tall and slender, short and broad): a straight trunk,
// flared a little at its foot, tapering to the leader at the top; from PINE.whorls.from up, a whorl
// of branches every PINE.whorls.step or so, each whorl turned from the last; a branch's length
// falls with its height (`reach`: the cone, drawn in at its foot), its tip turned up, the lower
// branches drooping and the upper rising; along each branch's outer four fifths, sprays of needle cards, each pointing out
// along the branch with its face up, and a spray at its tip and at the leader's.
// The wind, as the broadleaf's (broadleaf/Draw.ts): the whole tree by its load (`crownLoad`), each
// branch about its start, each tuft on the branch; the yields are starting values (PINE.wind).
// Drawn as instances (vegetation/PlantInstances.ts): two vegetation kinds, the wood and the needles,
// at the island's pines and the plant bed's (Place.ts), at two levels (PINE.far). The views to check it
// by: views.json, for tools/kit/look.mjs's and capture-set.mjs's `--views-file`.

/** The tree: the trunk, the whorls and branches, the sprays, its prototypes' seeds (their heights and
 * spreads are Place.ts PINES `forms`), the far level and the wind. */
const PINE = {
	// the trunk's radius above its flare (m), for its stiffness and its level switch
	trunk: 0.3,
	// the whorls: the lowest's height, the step between them (m), the branches in each
	whorls: { from: 2.6, step: 0.62, branches: 6 },
	// a branch: the shortest's length (m; the longest's is Place.ts PINES `reach`, the cone's at the
	// lowest whorl), and its rise at the bottom and the top (radians up from level: the lowest droop); the lowest whorls' branches shortened,
	// to `base[ 0 ]` of the cone's at the lowest and the full length `base[ 1 ]` m above it, so the
	// crown's foot draws in rather than spreading level as a table over the trunk
	branch: { shortest: 0.35, rise: [ - 0.3, 0.4 ] as const, base: [ 0.7, 1.8 ] as const },
	// the needle sprays: their spacing along a branch (m), a card's size (m), the cards at each,
	// their fan to either side of the branch, their lift up from it and their roll about their shoot
	tufts: { spacing: 0.3, size: 1.25, cards: 3, fan: 1.4, lift: 0.25, roll: 1.2 },
	seeds: [ 3301, 3407, 3511 ] as const,
	far: { cards: 2 / 3 },
	wind: { limb: 0.15, clump: 0.5, flutter: 0.03 },
};

/** Prototype `k`'s form: its height and its longest branch (m), and its crown's cone as an
 * ellipsoid (for the cards' shading and the wind's load). */
function pineForm( k: number ) {

	const [ h, w ] = PINES.forms[ k ];
	const height = PINES.height * h, length = PINES.reach * w, crown = height - PINE.whorls.from;
	return { height, length, crown: { centre: [ 0, PINE.whorls.from + crown * 0.4, 0 ], radii: [ length, crown * 0.55, length ] } };

}
type PineForm = ReturnType<typeof pineForm>;

/** A level's tubes: the trunk's sides, a branch's, and the share of the cards it keeps. */
interface Level { trunk: number; branch: number; cards: number }
const NEAR: Level = { trunk: 10, branch: 4, cards: 1 };
const FAR: Level = { trunk: 6, branch: 3, cards: PINE.far.cards };

// ------------------------------------------------------------------ the form

type Limbs = ReturnType<typeof branchValues>;

/** The kind's own attributes at a point of the record (as the broadleaf's). */
function vertexValues( p: THREE.Vector3, veg: readonly number[], mat: readonly number[], limbs: Limbs, height: number ): Record<string, readonly number[]> {

	const eta = Math.min( 1, Math.max( 0, p.y / height ) );
	const card = mat[ 0 ] === 1;
	return {
		[ PLANT_PART ]: [ eta, 1 ],
		leafSway: [ eta * eta, card ? PINE.wind.flutter : 0, card ? veg[ 3 ] : 0, eta ],
		...limbs,
		color: card ? needleColour( mat[ 2 ], mat[ 3 ], mat[ 1 ] ) : [ 1, 1, 1 ],
		canopy: [ card ? mat[ 1 ] : eta ],
	};

}

/** A branch's length at height `y` (m) on a form: the cone's, from the lowest whorl's to the
 * shortest's, drawn in at the crown's foot (PINE.branch `base`). */
const reach = ( f: PineForm, y: number ) => {

	const [ least, over ] = PINE.branch.base, foot = least + ( 1 - least ) * smooth( PINE.whorls.from, PINE.whorls.from + over, y );
	return Math.max( PINE.branch.shortest, foot * f.length * Math.pow( ( f.height - y ) / ( f.height - PINE.whorls.from ), 0.95 ) );

};

/** The yaw that turns a card of this normal so its v runs along `d` (as CanopyMesh.ts addCard
 * builds a card's axes). */
function shootYaw( normal: THREE.Vector3, d: THREE.Vector3 ): number {

	const n = normal.clone().normalize();
	const X = new THREE.Vector3().crossVectors( Math.abs( n.y ) < 0.95 ? new THREE.Vector3( 0, 1, 0 ) : new THREE.Vector3( 1, 0, 0 ), n ).normalize();
	const Y = new THREE.Vector3().crossVectors( n, X );
	return Math.atan2( - d.dot( X ), d.dot( Y ) );

}

/** Prototype `k`'s record at a level. */
function pineRecord( k: number, level: Level = NEAR ): CanopyBuilder {

	const rand = mulberry32( PINE.seeds[ k ] );
	const b = new CanopyBuilder();
	const f = pineForm( k ), H = f.height, W = PINE.wind, T = PINE.tufts;
	const crownC = new THREE.Vector3( ...f.crown.centre ), crownR = new THREE.Vector3( ...f.crown.radii );
	const flex = ( p: THREE.Vector3 ) => Math.min( 1, Math.hypot( p.x, p.z ) / 3 ) * smooth( 1, 6, p.y ) + smooth( 0.6, 1, p.y / H ) * 0.5;
	let limbs = branchValues();
	b.values = ( p, veg, mat ) => vertexValues( p, veg, mat, limbs, H );

	// the trunk to the leader, a little flared at its foot
	const trunkR = ( f: number, _a: number, c: THREE.Vector3 ) => ( PINE.trunk * Math.pow( 1 - f, 0.85 ) + 0.015 ) * ( 1 + 0.35 * Math.exp( - Math.max( c.y, 0 ) / 0.6 ) );
	addBranch( b, new THREE.Vector3( 0, - 0.4, 0 ), new THREE.Vector3( 0, H, 0 ), PINE.trunk, 0.015, level.trunk, 14, [ 0, 0, 0, 0 ], H, flex, trunkR );

	const cards: Card[] = [];
	// what each card swings with: its branch, from a little inside its tuft
	const sways = new Map<Card, { from: THREE.Vector3; branch: Limbs }>();
	const tuft = ( c: THREE.Vector3, out: THREE.Vector3, size: number, lobeC: THREE.Vector3, lobeR: number, id: number, from: THREE.Vector3, branch: Limbs ) => {

		// across the branch, level (any level line for the leader's)
		const side = Math.abs( out.y ) > 0.9 ? new THREE.Vector3( 1, 0, 0 ) : new THREE.Vector3( - out.z, 0, out.x ).normalize();
		for ( let j = 0; j < T.cards; j ++ ) {

			// a spray from the branch, its shoot (the card's v) pointing out along it, fanned to
			// either side and a little up, its face up from the branch (its side to the leader's)
			// and rolled about the shoot at random
			const d = out.clone().addScaledVector( side, ( rand() - 0.5 ) * T.fan ).add( new THREE.Vector3( 0, T.lift, 0 ) ).normalize();
			const across = side.clone().addScaledVector( d, - side.dot( d ) ).normalize();
			const face = new THREE.Vector3().crossVectors( across, d ).normalize();
			const roll = ( rand() - 0.5 ) * T.roll;
			const normal = face.multiplyScalar( Math.cos( roll ) ).addScaledVector( across, Math.sin( roll ) );
			const s = size * ( 0.8 + 0.4 * rand() );
			cards.push( {
				// its foot on the branch
				center: c.clone().addScaledVector( d, s * 0.4 ),
				size: s, normal, yaw: shootYaw( normal, d ),
				lobeC, lobeR, lobeId: id, crownC, crownR, rand, flexFn: flex, hScale: H, part: 1, clumpC: c, clumpR: size * 0.6,
			} );
			sways.set( cards[ cards.length - 1 ], { from, branch } );

		}

	};

	// the whorls
	let turn = rand() * Math.PI * 2, id = 0;
	for ( let y = PINE.whorls.from; y < H - 0.6; y += PINE.whorls.step * ( 0.8 + 0.4 * rand() ) ) {

		const share = ( y - PINE.whorls.from ) / ( H - PINE.whorls.from );
		const count = share > 0.8 ? PINE.whorls.branches - 1 : PINE.whorls.branches;
		turn += 2.4 + ( rand() - 0.5 ) * 0.5;
		for ( let j = 0; j < count; j ++ ) {

			const a = turn + ( j + ( rand() - 0.5 ) * 0.5 ) / count * Math.PI * 2;
			const out = new THREE.Vector3( Math.cos( a ), 0, Math.sin( a ) );
			const L = reach( f, y ) * ( 0.85 + 0.3 * rand() );
			const rise = PINE.branch.rise[ 0 ] + ( PINE.branch.rise[ 1 ] - PINE.branch.rise[ 0 ] ) * share + ( rand() - 0.5 ) * 0.15;
			const r = PINE.trunk * Math.pow( 1 - y / H, 0.85 );
			const start = new THREE.Vector3( 0, y, 0 ).addScaledVector( out, r * 0.8 );
			// out from the trunk at its rise, its tip turned up
			const end = start.clone().addScaledVector( out, L * Math.cos( rise ) ).add( new THREE.Vector3( 0, L * Math.sin( rise ) + L * 0.12, 0 ) );
			const ctrl = start.clone().addScaledVector( out, L * 0.55 ).add( new THREE.Vector3( 0, L * Math.sin( rise ) * 0.5 - L * 0.04, 0 ) );
			const branch = limbs = branchValues( start, end, W.limb );
			addLimb( b, start, ctrl, end, 0.025 + 0.05 * L / PINES.reach, 0.008, level.branch, 3, [ 0, 0, 0, 0 ], H, flex );
			// its tufts along the outer four fifths, and one at its tip
			const lobeC = start.clone().lerp( end, 0.6 );
			const at = ( t: number ) => start.clone().multiplyScalar( ( 1 - t ) ** 2 ).addScaledVector( ctrl, 2 * t * ( 1 - t ) ).addScaledVector( end, t * t );
			const n = Math.max( 1, Math.round( L * 0.8 / T.spacing ) );
			const size = T.size * ( 0.7 + 0.3 * Math.min( 1, L / 1.5 ) );
			for ( let i = 0; i <= n; i ++ ) {

				const t = 0.2 + 0.8 * i / n;
				tuft( at( t ), out, size, lobeC, L * 0.6, id, at( Math.max( 0, t - 0.25 ) ), branch );

			}
			id ++;

		}

	}
	// the leader's tuft
	limbs = branchValues();
	tuft( new THREE.Vector3( 0, H - 0.2, 0 ), new THREE.Vector3( 0, 1, 0 ), T.size, new THREE.Vector3( 0, H - 0.5, 0 ), 0.8, id, new THREE.Vector3( 0, H - 1, 0 ), limbs );

	// a card swings with its branch, from a little inside its tuft
	emitCards( b, cards, crownC, ( card ) => {

		const s = sways.get( card )!;
		limbs = sprayValues( s.branch, s.from, card.clumpC!, W.clump );

	} );
	return b;

}

// ------------------------------------------------------------------ the prototypes and instances

const LIMBS = [ ...Object.keys( BRANCH_ATTRIBUTES ), 'canopy' ];
// as the broadleaf's (broadleaf/Draw.ts): seven of WebGPU's eight vertex buffers each
const WOOD_LAYOUT = { tangent: 4, leafSway: 4, [ PLANT_PART ]: 2, ...BRANCH_ATTRIBUTES, canopy: 1 };
const LEAF_LAYOUT = { color: 3, leafSway: 4, [ PLANT_PART ]: 2, ...BRANCH_ATTRIBUTES, canopy: 1 };

/** Prototype `k`'s two meshes at a level. */
function prototypeMesh( k: number, level: Level ): { wood: THREE.BufferGeometry; needles: THREE.BufferGeometry } {

	const record = pineRecord( k, level );
	const positions = new Float32Array( record.pos );
	const thinned = thinCards( record, positions, level.cards );
	const name = `${ k } ${ level === NEAR ? 'near' : 'far' }`;
	return {
		wood: record.geometry( `pine wood ${ name }`, ( part ) => part === 0, WOOD_LAYOUT, LIMBS, positions ),
		needles: record.geometry( `pine needles ${ name }`, ( part ) => part === 1, LEAF_LAYOUT, LIMBS, positions, thinned ),
	};

}

/** The pines at `sites`: their prototypes' draws under `wood` and `needles`, in their surfaces (the
 * pine's atlas and the bark's maps, made once). */
class Pine {

	readonly plants: PlantInstances;
	readonly wood: THREE.Group;
	readonly needles: THREE.Group;

	constructor( sites: readonly ThingSite[], surfaces: { shared: Shared; atlas: LeafAtlas; bark: BarkMaps } ) {

		const draws: PlantDraw[] = [];
		PINE.seeds.forEach( ( _, k ) => {

			const near = prototypeMesh( k, NEAR ), far = prototypeMesh( k, FAR );
			draws.push( ...levelDraws( 0, k, near.wood, far.wood, true ) );
			draws.push( ...levelDraws( 1, k, near.needles, far.needles, false ) );

		} );
		const plants = sites.map( ( site ): PlantInstance => {

			const f = pineForm( site.prototype );
			return {
				prototype: site.prototype, x: site.x, y: site.y, z: site.z, yaw: site.yaw,
				height: f.height * site.scale, scale: site.scale, girth: site.scale, limb: site.scale,
				lean: 0, bow: 0, load: crownLoad( { height: f.height, trunk: PINE.trunk, crown: f.crown }, site.scale ),
				width: 2 * PINE.trunk * site.scale, reach: ( f.length * 1.15 + 0.5 ) * site.scale,
				look: [ 0, 0, 1, site.tint ],
			};

		} );
		this.plants = new PlantInstances( {
			name: 'Pine', parts: [ 'pine wood', 'pine needles' ], draws, plants,
			material: canopyMaterials( surfaces, PINE_LOOK ),
		} );
		[ this.wood, this.needles ] = this.plants.roots;
		// before the terrain, as all the vegetation (the turf it covers then fails the depth test)
		for ( const mesh of this.needles.children ) mesh.renderOrder = - 1;

	}

}

// where the pointer meets a pine: its crown from low on the trunk, a cone
const OUTLINE = [ [ 0, 0.5 ], [ 0.15, 0.75 ], [ 1, 0 ] ] as const;

/** The pines in the scene, as two vegetation kinds: the wood (an ordinary shadow) and the needles. No
 * tier changes their cost and they keep no history. */
export const pineDrawn: DrawnThing = {
	placed: pine,
	build( sites, { shared, renderer } ) {

		const pines = new Pine( sites, { shared, atlas: pineAtlas(), bark: bakeBarkMaps( renderer, PINE_BARK ) } );
		return {
			plants: pines.plants,
			kinds: [
				{ name: 'pine', root: pines.wood, prepass: false, shadowFilter: 'ordinary', sunCaster: true, rainBake: true, cost: 'detailDistance', testMode: 'stateless' },
				{ name: 'pine needles', root: pines.needles, prepass: true, shadowFilter: 'vegetation', sunCaster: true, rainBake: true, cost: 'detailDistance', testMode: 'stateless' },
			],
			outline: OUTLINE,
		};

	},
};
