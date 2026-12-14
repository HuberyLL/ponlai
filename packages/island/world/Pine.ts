import * as THREE from 'three/webgpu';
import { float, smoothstep, vec2, vec4 } from 'three/tsl';
import { type Shared, CROWN_DRAG, LeafPainter, PLANT_PART, PlantInstances, levelDraws, type PlantDraw, type PlantInstance, type VegetationKind, BRANCH_ATTRIBUTES, CanopyBuilder, addBranch, addLimb, branchValues, emitCards, pnoise, smooth, sprayValues, type BarkBake, type Card, type LeafAtlas, type BarkMaps } from '../../render/index.ts';
import { mulberry32 } from '../../render/data.ts';
import { crownLoad, thinCards } from './Broadleaf.ts';
import { ATLAS, type CanopyLook, type Palette, broadleafMaterials, canopyTint, cardColour, toSrgb } from './BroadleafMaterials.ts';
import type { BroadleafSite } from './PlantSites.ts';
import { linearRgb } from './PlantNodes.ts';

// The pine: the island's timber tree, a straight trunk under a narrow cone of a crown.
//
// The form (`pineRecord`), drawn from one stream per prototype (PINE.seeds) at that prototype's
// height and spread (PINE.forms: tall and slender, short and broad): a straight trunk,
// flared a little at its foot, tapering to the leader at the top; from PINE.whorls.from up, a whorl
// of branches every PINE.whorls.step or so, each whorl turned from the last; a branch's length
// falls with its height (`reach`: the cone, drawn in at its foot), its tip turned up, the lower
// branches drooping and the upper rising; along each branch's outer four fifths, sprays of needle cards, each pointing out
// along the branch with its face up, and a spray at its tip and at the leader's.
// The needles: bottle-brush sprays (`pineAtlas`, on the broadleaf's painter): a shoot with side shoots,
// needles along every shoot angled forward and a fan at each shoot's tip; each card a
// dark pine green from its darker to its lighter value, the most exposed sometimes the paler green
// of a new shoot (PINE.shoots); each tree's colour on a tint of three greens (`PINE_LOOK`).
// The bark (`PINE_BARK`): reddish grey brown in plates between dark fissures.
// The wind, as the broadleaf's (Broadleaf.ts): the whole tree by its load (`crownLoad`), each
// branch about its start, each tuft on the branch; the yields are starting values (PINE.wind).
// Drawn as instances (vegetation/PlantInstances.ts): two vegetation kinds, the wood and the needles,
// at the island's pines (IslandPlants.ts) and the plant bed's (PlantBed.ts), at two levels
// (PINE.far).

/** The tree: its height, the trunk, the whorls and branches, the crown's cone, its prototypes'
 * seeds and forms, the far level, the shoots and the wind. */
export const PINE = {
	height: 18,
	// the trunk's radius above its flare (m), for its stiffness and its level switch
	trunk: 0.3,
	// the whorls: the lowest's height, the step between them (m), the branches in each
	whorls: { from: 2.6, step: 0.62, branches: 6 },
	// a branch: the longest's length (m, the cone's at the lowest whorl), and its rise at the bottom
	// and the top (radians up from level: the lowest droop); the lowest whorls' branches shortened,
	// to `base[ 0 ]` of the cone's at the lowest and the full length `base[ 1 ]` m above it, so the
	// crown's foot draws in rather than spreading level as a table over the trunk
	branch: { length: 3.8, shortest: 0.35, rise: [ - 0.3, 0.4 ] as const, base: [ 0.7, 1.8 ] as const },
	// the needle sprays: their spacing along a branch (m), a card's size (m), the cards at each,
	// their fan to either side of the branch, their lift up from it and their roll about their shoot
	tufts: { spacing: 0.3, size: 1.25, cards: 3, fan: 1.4, lift: 0.25, roll: 1.2 },
	seeds: [ 3301, 3407, 3511 ] as const,
	// each prototype's form: its height and its longest branch, as shares of `height` and
	// `branch.length` (the first as they are, then a tall slender tree and a short broad one)
	forms: [ [ 1, 1 ], [ 1.12, 0.78 ], [ 0.84, 1.18 ] ] as const,
	far: { cards: 2 / 3 },
	// the share of the most exposed cards that are a new shoot's
	shoots: 0.2,
	wind: { limb: 0.15, clump: 0.5, flutter: 0.03 },
};

/** Prototype `k`'s form: its height and its longest branch (m), and its crown's cone as an
 * ellipsoid (for the cards' shading and the wind's load). */
function form( k: number ) {

	const [ h, w ] = PINE.forms[ k ];
	const height = PINE.height * h, length = PINE.branch.length * w, crown = height - PINE.whorls.from;
	return { height, length, crown: { centre: [ 0, PINE.whorls.from + crown * 0.4, 0 ], radii: [ length, crown * 0.55, length ] } };

}
type Form = ReturnType<typeof form>;

/** A pine's top over its foot and its crown's reach from its trunk (m: its longest branch), as
 * `Pine` draws it: what a bird flies over (life/birds/BirdAir.ts). */
export function pineCrown( site: BroadleafSite ): { height: number; reach: number } {

	const f = form( site.prototype );
	return { height: f.height * site.scale, reach: f.length * site.scale };

}

/** A level's tubes: the trunk's sides, a branch's, and the share of the cards it keeps. */
interface Level { trunk: number; branch: number; cards: number }
const NEAR: Level = { trunk: 10, branch: 4, cards: 1 };
const FAR: Level = { trunk: 6, branch: 3, cards: PINE.far.cards };

// ------------------------------------------------------------------ the surfaces

// the needles' greens (linear): a grown needle's, and a new shoot's
const NEEDLES: Palette = [ [ 0x2a3f22, 0x3b5230 ], [ 0x55702f, 0x6f8838 ] ].map( ( pair ) => pair.map( linearRgb ) );
// each tree's green: darker, the cards' own, lighter
const TREES: Palette = [ [ 0x253a1f, 0x34492a ], [ 0x2a3f22, 0x3b5230 ], [ 0x30472a, 0x435a33 ] ].map( ( pair ) => pair.map( linearRgb ) );

/** A needle spray's tile (each a card): a shoot up its middle from the tile's foot, side shoots
 * off it, and needles along every shoot. Lengths are shares of the tile's side: the shoot's, the
 * side shoots' (shortest, longest) and a needle's (about 12 cm on a card of about 1.2 m); a
 * needle's width (px at 1024), the needles' spacing along a shoot, their angle forward of it (at
 * the shoot's foot and at its tip, radians), and the needles fanned at a shoot's tip. */
const SPRAY = {
	seed: 0x9e37, shoot: 0.86, sides: [ 0.22, 0.42 ] as const, side: { from: 0.12, step: 0.11, angle: 0.75 },
	needle: { length: 0.1, width: 3 }, spacing: 0.011, angle: [ 0.85, 0.35 ] as const, tip: 9,
};

/** A needle: long, straight and nearly as wide as it is at its foot to its sharp tip. */
function needlePath( length: number, width: number ): Path2D {

	const path = new Path2D();
	path.moveTo( 0, - width / 2 );
	path.lineTo( length * 0.82, - width * 0.4 );
	path.lineTo( length, 0 );
	path.lineTo( length * 0.82, width * 0.4 );
	path.lineTo( 0, width / 2 );
	path.closePath();
	return path;

}

/** The pine's atlas of needle sprays, drawn once (a fixed seed): colour (greys), silhouette and
 * ids, on the leaves' painter (render/vegetation/TreeSurfaces.ts LeafPainter) at the broadleaf's
 * atlas grey (BroadleafMaterials.ts ATLAS, which the cards' colours divide by). */
export function pineAtlas( size = 1024 ): LeafAtlas {

	const rng = mulberry32( SPRAY.seed );
	const grey = toSrgb( ATLAS.grey * 0.94 );
	const paint = new LeafPainter( size, rng, 24, `rgb(${ grey },${ grey },${ grey })`, true );
	const twig = `rgb(${ toSrgb( ATLAS.grey * 0.55 ) },${ toSrgb( ATLAS.grey * 0.45 ) },${ toSrgb( ATLAS.grey * 0.35 ) })`;
	const scale = size / 1024;
	// needles along a shoot from ( x0, y0 ) to ( x1, y1 ) (px), both sides, then a fan at its tip
	const shoot = ( x0: number, y0: number, x1: number, y1: number, tile: number ) => {

		const dx = x1 - x0, dy = y1 - y0, len = Math.hypot( dx, dy ), dir = Math.atan2( dy, dx );
		const needle = SPRAY.needle.length * tile, width = SPRAY.needle.width * scale;
		paint.twig( x0, y0, x1, y1, Math.max( 1, 2.2 * scale * len / ( SPRAY.shoot * tile ) + 1 ), twig );
		const draw = ( t: number, side: number, angle: number, l: number ) => {

			const g = ATLAS.grey * ( 0.86 + 0.24 * rng() );
			const v = toSrgb( g * 0.95 );
			paint.leaf( needlePath( l, width ), x0 + dx * t, y0 + dy * t, dir + side * angle, width, [ v, v, v ] );

		};
		const step = SPRAY.spacing * tile / len;
		for ( let t = 0.04; t < 0.94; t += step * ( 0.7 + 0.6 * rng() ) ) for ( const side of [ - 1, 1 ] ) {

			const angle = SPRAY.angle[ 0 ] + ( SPRAY.angle[ 1 ] - SPRAY.angle[ 0 ] ) * t + ( rng() - 0.5 ) * 0.3;
			draw( t, side, angle, needle * ( 0.8 + 0.4 * rng() ) * ( 1 - 0.25 * t ) );

		}
		for ( let k = 0; k < SPRAY.tip; k ++ ) draw( 0.94 + 0.06 * rng(), 1, ( k / ( SPRAY.tip - 1 ) - 0.5 ) * 0.9, needle * ( 0.9 + 0.3 * rng() ) );

	};
	for ( let t = 0; t < 4; t ++ ) paint.tile( t, ( ox, oy, tile ) => {

		// the shoot from the tile's foot (the card's base, at the canvas's bottom: the texture's v 0)
		// up its middle, a little bent
		const x0 = ox + tile * ( 0.5 + ( rng() - 0.5 ) * 0.08 ), y0 = oy + tile * 0.97;
		const lean = ( rng() - 0.5 ) * 0.2;
		const x1 = x0 + Math.sin( lean ) * SPRAY.shoot * tile, y1 = y0 - Math.cos( lean ) * SPRAY.shoot * tile;
		// side shoots off it, alternately, longest low down
		let side = rng() < 0.5 ? - 1 : 1;
		for ( let f = SPRAY.side.from; f < 0.8; f += SPRAY.side.step * ( 0.8 + 0.4 * rng() ) ) {

			const sx = x0 + ( x1 - x0 ) * f, sy = y0 + ( y1 - y0 ) * f;
			const l = ( SPRAY.sides[ 1 ] - ( SPRAY.sides[ 1 ] - SPRAY.sides[ 0 ] ) * f ) * tile * ( 0.85 + 0.3 * rng() );
			const a = - Math.PI / 2 + lean + side * ( SPRAY.side.angle + ( rng() - 0.5 ) * 0.3 );
			shoot( sx, sy, sx + Math.cos( a ) * l, sy + Math.sin( a ) * l, tile );
			side = - side;

		}
		shoot( x0, y0, x1, y1, tile );

	} );
	return paint.finish( 'pine needles' );

}

/** The bark's bake (TreeSurfaces.ts BarkBake): one tile once round a limb and 1.5 m along it;
 * plates between dark fissures, longer along the wood than across, over a fine grain: R the height,
 * B the tone (the plates' tops paler), A the fissures' depth. */
export const PINE_BARK: BarkBake = {
	name: 'pine bark',
	tile: { around: 1, along: 1.5 },
	relief: { bark: 0.008, dead: 0.004 },
	bake: ( q ) => {

		const across = float( 1 ).sub( pnoise( q.mul( vec2( 7, 3 ) ), vec2( 7, 3 ) ).abs().mul( 1.8 ) ).clamp( 0, 1 );
		const along = float( 1 ).sub( pnoise( q.mul( vec2( 3, 5 ) ).add( 0.37 ), vec2( 3, 5 ) ).abs().mul( 1.4 ) ).clamp( 0, 1 );
		const plate = across.mul( along ).toVar();
		const fine = pnoise( q.mul( vec2( 32, 24 ) ), vec2( 32, 24 ) ).mul( 0.5 ).add( 0.5 ).clamp( 0, 1 );
		const height = plate.mul( 0.75 ).add( fine.mul( 0.25 ) ).toVar();
		return vec4( height, 0, smoothstep( 0.4, 0.8, plate ).mul( 0.4 ).add( 0.6 ), float( 1 ).sub( height ) );

	},
};

/** The pine's surfaces: its names, tint, wind and bark (BroadleafMaterials.ts CanopyLook). */
export const PINE_LOOK: CanopyLook = {
	name: 'pine', tint: canopyTint( TREES, 1 ),
	wind: { rate: 0.045, drag: 2 + CROWN_DRAG.v, flutter: 2 },
	bark: { colours: { plate: linearRgb( 0x7b6250 ), fissure: linearRgb( 0x3b2c22 ), dead: linearRgb( 0x7b6250 ), hollow: linearRgb( 0x3b2c22 ), tone: 0.4, fissureAo: 0.75 }, along: PINE_BARK.tile.along },
	// the crown begins at the lowest whorl and draws in at its foot (PINE.branch `base`), so the trunk
	// under it sees the sky's band beneath the crown: with a broadleaf's 0.4 it stood near black
	// against the meadow at its foot, which the pine's crown does not shade
	trunkSky: 0.65,
};

/** A card's colour: a grown needle's green at its random `cr`, or a shoot's on some of the most
 * exposed (`card` its other random, `exposure` mat y). */
function needleColour( cr: number, card: number, exposure: number ): number[] {

	return cardColour( cr, NEEDLES, card < PINE.shoots * smooth( 0.6, 0.95, exposure ) ? 1 : 0 );

}

// ------------------------------------------------------------------ the form

type Limbs = ReturnType<typeof branchValues>;

/** The kind's own attributes at a point of the record (Broadleaf.ts's). */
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
const reach = ( f: Form, y: number ) => {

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
export function pineRecord( k: number, level: Level = NEAR ): CanopyBuilder {

	const rand = mulberry32( PINE.seeds[ k ] );
	const b = new CanopyBuilder();
	const f = form( k ), H = f.height, W = PINE.wind, T = PINE.tufts;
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
			addLimb( b, start, ctrl, end, 0.025 + 0.05 * L / PINE.branch.length, 0.008, level.branch, 3, [ 0, 0, 0, 0 ], H, flex );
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
// as the broadleaf's (Broadleaf.ts): seven of WebGPU's eight vertex buffers each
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
export class Pine {

	readonly plants: PlantInstances;
	readonly wood: THREE.Group;
	readonly needles: THREE.Group;

	constructor( sites: readonly BroadleafSite[], surfaces: { shared: Shared; atlas: LeafAtlas; bark: BarkMaps } ) {

		const draws: PlantDraw[] = [];
		PINE.seeds.forEach( ( _, k ) => {

			const near = prototypeMesh( k, NEAR ), far = prototypeMesh( k, FAR );
			draws.push( ...levelDraws( 0, k, near.wood, far.wood, true ) );
			draws.push( ...levelDraws( 1, k, near.needles, far.needles, false ) );

		} );
		const plants = sites.map( ( site ): PlantInstance => {

			const f = form( site.prototype );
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
			material: broadleafMaterials( surfaces, PINE_LOOK ),
		} );
		[ this.wood, this.needles ] = this.plants.roots;
		// before the terrain, as all the vegetation (the turf it covers then fails the depth test)
		for ( const mesh of this.needles.children ) mesh.renderOrder = - 1;

	}

}

/** The pine's two vegetation kinds: the wood (an ordinary shadow) and the needles. No tier changes
 * their cost and they keep no history. */
export function pineKinds( trees: Pine ): VegetationKind[] {

	return [
		{ name: 'pine', root: trees.wood, prepass: false, shadowFilter: 'ordinary', sunCaster: true, rainBake: true, mirrored: true, cost: 'detailDistance', testMode: 'stateless' },
		{ name: 'pine needles', root: trees.needles, prepass: true, shadowFilter: 'vegetation', sunCaster: true, rainBake: true, mirrored: true, mirrorPrepass: true, cost: 'detailDistance', testMode: 'stateless' },
	];

}
