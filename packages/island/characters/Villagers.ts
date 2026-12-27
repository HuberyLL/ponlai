import * as THREE from 'three/webgpu';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KIND } from './CharacterMaterial.ts';
import { makeFeatherMaterial, makeLitFigureMaterial, makeWeaveMaterial } from './FigureSurfaces.ts';
import { pointedEars } from './Ears.ts';
import { relaxHands } from './Hands.ts';
import { KIT_RIG, loadMotions } from './Motions.ts';
import { reproportion, PROPORTIONS, type Proportions } from './Proportions.ts';
import { FigureAge, derivedShapeKeys, mergeShapeKeys, takeShapeKeys, type ShapeKeys } from './FigureAge.ts';
import { Performer, Rig, type MotionChoice, type Intent } from '../../motion/index.ts';
import { MovingShadows } from '../../render/index.ts';
import { elderAt, type Body, type Sex } from './Ages.ts';
import { GROWN } from './LookFeatures.ts';
import type { TrampleWalker } from '../world/Trample.ts';

// The islanders assembled from modular parts on one rig, one of them walking a loop in the meadow.
//
// The parts are low-poly (Ultimate Modular Characters by Quaternius, CC0): every outfit shares one rig,
// so a head, body, legs and feet from different outfits fit one skeleton. They are repainted in the
// island's palette as vertex colours and merged into one skinned mesh; the textured parts (`surface`)
// draw as meshes of their own on the same skeleton, re-proportioned with it.
//
// A figure is posed by a performer (packages/motion), from the library of its sex (Motions.ts): its bones
// are a person's joints (`rig`), and it has no motion of its own.
//
// The scene's walker: its place on the loop is a function of the scene clock. Its performer goes on by
// the frame delta, which a paused clock holds; a fresh one, and one after a scene jump (`reset`), plays
// the last seconds before the clock first, so what a paused scene shows is a function of the clock. It
// parts the meadow (world/Trample.ts): its track there is its schedule at the scene clock's earlier
// times (`track`), so the trail behind it is a function of the clock as well.
//
// The figures cast into the shadow map of what moves, which is multiplied into the sun's (render's
// lighting/MovingShadows.ts). A figure loaded with a body (a sex and an age: Ages.ts) takes its age's
// shape and proportions instead of a fixed build (FigureAge.ts). The paint is baked into the vertices once, so a beard
// (`grown`) and grey hair are of the load: a figure that ages keeps them until it loads again.

export type GroundFn = ( x: number, z: number ) => number;

/** A part: the outfit file and part name, and its repaint (original material -> colour, kind). */
export interface PartSpec {
	from: string; part: string; paint: Record<string, [ THREE.ColorRepresentation, number ]>;
	// a repaint for vertices driven mostly by the wrists and fingers (one material can cover sleeve and glove)
	hands?: [ THREE.ColorRepresentation, number ];
	/** a textured part drawn with its own surface (FigureSurfaces.ts) instead of painted */
	surface?: 'feather' | 'weave';
	/** worn by one sex only (a figure without a body is a man) */
	sex?: Sex;
	/** worn only from GROWN years on (a beard; a figure without a body is grown) */
	grown?: boolean;
}

/** the height of a figure without a body, feet to crown (m) */
export const FIGURE_HEIGHT = 1.68;
const GREY = new THREE.Color( '#b4aea4' );
export interface Villager {
	group: THREE.Group;
	/** its bones as a person's joints, which a performer poses */
	readonly rig: Rig;
	/** what it moves by */
	readonly motions: MotionChoice;
	/** feet to crown as it stands (m), hat left out: the game's interface hangs its marks over it */
	readonly height: number;
	/** its body's age (a figure loaded with a body), else null */
	age: FigureAge | null;
	readonly baked: string;
}

/** What a load bakes into a figure for a body's age: whether a beard is worn and how grey the hair
 * is painted (to a twentieth). A figure loaded for one body looks right for another only where
 * these match. */
export function bakedFor( body?: Readonly<Body> ): string {

	return body ? `${ body.age >= GROWN ? 'grown' : 'young' } ${ Math.round( elderAt( body.age ) * 20 ) }` : '';

}

/** Bake a part's material groups into vertex colours and shading channels. */
function paintPart( mesh: THREE.SkinnedMesh, paint: PartSpec[ 'paint' ], hands?: PartSpec[ 'hands' ], grey = 0 ): THREE.BufferGeometry {

	const src = mesh.geometry;
	const g = new THREE.BufferGeometry();
	for ( const name of [ 'position', 'normal', 'skinIndex', 'skinWeight' ] ) g.setAttribute( name, src.getAttribute( name ) );
	g.setIndex( src.getIndex() );
	const n = src.getAttribute( 'position' ).count;
	const colour = new Float32Array( n * 3 ), shade = new Float32Array( n * 4 );
	const materials = Array.isArray( mesh.material ) ? mesh.material : [ mesh.material ];
	const groups = src.groups.length ? src.groups : [ { start: 0, count: src.getIndex()!.count, materialIndex: 0 } ];
	const index = src.getIndex()!;
	const c = new THREE.Color(), h = new THREE.Color( hands?.[ 0 ] ?? 0 );
	const skinIndex = src.getAttribute( 'skinIndex' ), skinWeight = src.getAttribute( 'skinWeight' );
	const handBone = mesh.skeleton.bones.map( ( b ) => /^(Wrist|Index|Middle|Ring|Pinky|Thumb)/.test( b.name ) );
	const onHand = ( v: number ) => {

		let w = 0;
		for ( let k = 0; k < 4; k ++ ) if ( handBone[ skinIndex.getComponent( v, k ) ] ) w += skinWeight.getComponent( v, k );
		return w > 0.5;

	};
	for ( const grp of groups ) {

		const mat = materials[ grp.materialIndex ?? 0 ] as THREE.MeshStandardMaterial;
		const [ col, kind ] = paint[ mat.name ] ?? [ mat.color, KIND.cloth ];
		c.set( col );
		if ( kind === KIND.hair ) c.lerp( GREY, grey );
		for ( let i = grp.start; i < grp.start + grp.count; i ++ ) {

			const v = index.getX( i );
			const hand = hands !== undefined && onHand( v );
			const cc = hand ? h : c;
			colour.set( [ cc.r, cc.g, cc.b ], v * 3 );
			shade.set( [ hand ? hands[ 1 ] : kind, 1, 0, 0 ], v * 4 );

		}

	}
	g.setAttribute( 'color', new THREE.BufferAttribute( colour, 3 ) );
	g.setAttribute( 'shade', new THREE.BufferAttribute( shade, 4 ) );
	return g;

}

/**
 * Assemble parts on the rig of the first part's file and re-proportion the figure (Proportions.ts;
 * the kit's own proportions by default), or give it a body's sex and age, its proportions those of
 * its age against these (FigureAge.ts).
 */
export async function loadVillager( base: string, parts: PartSpec[], proportions: Proportions = PROPORTIONS.stock, body?: Body ): Promise<Villager> {

	const loader = new GLTFLoader();
	const files = new Map<string, GLTF>();
	const worn = parts.filter( ( p ) => ( ! p.sex || p.sex === ( body?.sex ?? 'male' ) ) && ( ! p.grown || ! body || body.age >= GROWN ) );
	// the old's hair, brows and beard are grey, as far as the body is old
	const grey = body ? elderAt( body.age ) : 0;
	const moving = loadMotions( body?.sex ?? 'male' );
	for ( const name of new Set( [ base, ...worn.map( ( p ) => p.from ) ] ) ) files.set( name, await loader.loadAsync( name ) );
	const motions = await moving;
	const model = files.get( base )!.scene;
	relaxHands( model );
	let bound: THREE.SkinnedMesh | null = null;
	// the painted geometries and their shape keys, in the order they merge
	const geometries: THREE.BufferGeometry[] = [];
	const keyed: ( ShapeKeys | null )[] = [];
	const surfaces: { geometry: THREE.BufferGeometry; material: THREE.Material; casts: boolean; keys: ShapeKeys }[] = [];
	for ( const spec of worn ) {

		// a part with several materials loads as a group of single-material skinned meshes
		const node = files.get( spec.from )!.scene.getObjectByName( spec.part )!;
		const painted: THREE.BufferGeometry[] = [];
		const paintedKeys: ShapeKeys[] = [];
		let skinned: THREE.SkinnedMesh | null = null;
		node.traverse( ( o ) => {

			if ( ! ( o as THREE.SkinnedMesh ).isSkinnedMesh ) return;
			skinned = o as THREE.SkinnedMesh;
			const keys = takeShapeKeys( skinned );
			if ( spec.surface ) {

				const source = skinned.material as THREE.MeshStandardMaterial;
				const material = spec.surface === 'feather' ? makeFeatherMaterial( source.map! ) : makeWeaveMaterial( source );
				surfaces.push( { geometry: skinned.geometry, material, casts: spec.surface !== 'feather', keys } );

			} else {

				painted.push( paintPart( skinned, spec.paint, spec.hands, grey ) );
				paintedKeys.push( keys );

			}

		} );
		geometries.push( ...painted );
		keyed.push( ...paintedKeys );
		// every head of the kit (named *_Head) grows the islanders' pointed ears, which follow the
		// head's keys as they are grown again on each keyed head
		const head = skinned as THREE.SkinnedMesh | null;
		const ears = head && /Head$/.test( spec.part ) ? pointedEars( head, painted ) : null;
		if ( head && ears ) {

			geometries.push( ears );
			keyed.push( body ? derivedShapeKeys( painted, paintedKeys, ears, ( keyedHead ) => pointedEars( head, keyedHead ) ) : null );

		}

	}
	// drop the rig file's own meshes; keep its armature
	model.traverse( ( o ) => { if ( ( o as THREE.SkinnedMesh ).isSkinnedMesh && ! bound ) bound = o as THREE.SkinnedMesh; } );
	const template = bound! as THREE.SkinnedMesh;
	const parent = template.parent!;
	const old: THREE.Object3D[] = [];
	model.traverse( ( o ) => { if ( ( o as THREE.Mesh ).isMesh ) old.push( o ); } );
	for ( const o of old ) o.removeFromParent();
	const merged = mergeGeometries( geometries )!;
	const mesh = new THREE.SkinnedMesh( merged, makeLitFigureMaterial() );
	mesh.name = 'villager';
	const meshes: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>[] = [ mesh ];
	for ( const s of surfaces ) {

		const part = new THREE.SkinnedMesh( s.geometry, s.material );
		part.name = `villager ${ s.material.name }`;
		if ( s.casts ) part.layers.enable( MovingShadows.LAYER );
		meshes.push( part );

	}
	for ( const m of meshes ) {

		parent.add( m );
		m.bind( template.skeleton, template.bindMatrix );
		m.castShadow = false;
		m.receiveShadow = true;
		m.frustumCulled = false;

	}
	mesh.layers.enable( MovingShadows.LAYER );
	const group = new THREE.Group();
	group.add( model );
	let age: FigureAge | null = null;
	let rig: Rig | null = null;
	if ( body ) {

		const ageing: { mesh: THREE.SkinnedMesh; keys: ShapeKeys }[] = [ { mesh, keys: mergeShapeKeys( geometries.map( ( geometry, i ) => ( { geometry, keys: keyed[ i ] } ) ), merged ) } ];
		surfaces.forEach( ( s, i ) => ageing.push( { mesh: meshes[ i + 1 ], keys: s.keys } ) );
		// (each body it puts on has limbs of its own length)
		age = new FigureAge( { model, meshes: ageing, build: proportions, rested: () => rig?.measure() }, body.sex );
		age.set( body.age );

	} else {

		reproportion( meshes, proportions );
		model.updateMatrixWorld( true );
		const box = new THREE.Box3().setFromObject( mesh, true );
		model.scale.setScalar( FIGURE_HEIGHT / ( box.max.y - box.min.y ) );
		model.position.y = - box.min.y * model.scale.y;

	}
	rig = new Rig( model, KIT_RIG );
	rig.body.bearing = age?.bearing ?? null;
	const figure: Villager = { group, rig, motions, get height() {

		return age ? age.height : FIGURE_HEIGHT;

	}, age, baked: bakedFor( body ) };
	return figure;

}

const _track = new THREE.Vector3(), _ahead = new THREE.Vector3();
/** seconds a fresh walker has already walked, and the steps (s) it is played in */
const BEFORE = 6, STEP = 1 / 30;

export class Villagers implements TrampleWalker {

	readonly group = new THREE.Group();
	walker: Villager;
	private performer: Performer;
	private readonly path: THREE.CatmullRomCurve3;
	private readonly length: number;
	private readonly ground: GroundFn;
	private readonly speed: number;
	private fresh = true;
	private time = 0;
	// the scene time its performer has been played to, which the way ahead is counted from
	private played = 0;
	// (where it is to be: at its place on the loop, facing along it)
	private readonly to = { x: 0, z: 0, turn: 0 };
	private readonly intent: Intent = { by: 'free', way: 'free', to: this.to, where: ( ahead, out ) => {

		const p = this.at( this.played + ahead, _ahead );
		out[ 0 ] = p.x;
		out[ 1 ] = p.z;

	} };

	constructor( walker: Villager, waypoints: [ number, number ][], ground: GroundFn, speed = 0.9 ) {

		this.walker = walker;
		this.performer = new Performer( walker.motions, walker.rig.body );
		this.ground = ground;
		this.speed = speed;
		( { path: this.path, length: this.length } = Villagers.loop( waypoints ) );
		this.group.add( walker.group );

	}

	private static loop( waypoints: [ number, number ][] ): { path: THREE.CatmullRomCurve3; length: number } {

		const path = new THREE.CatmullRomCurve3( waypoints.map( ( [ x, z ] ) => new THREE.Vector3( x, 0, z ) ), true, 'centripetal' );
		path.arcLengthDivisions = 800;
		return { path, length: path.getLength() };

	}

	/** Swap the walking figure (another build of it), keeping its place on the loop. */
	setWalker( next: Villager ): void {

		const old = this.walker;
		this.group.remove( old.group );
		this.group.add( next.group );
		old.group.traverse( ( o ) => {

			const mesh = o as THREE.SkinnedMesh;
			if ( ! mesh.isSkinnedMesh ) return;
			mesh.geometry.dispose();
			( mesh.material as THREE.Material ).dispose();

		} );
		this.walker = next;
		this.performer = new Performer( next.motions, next.rig.body );
		this.reset();

	}

	/** The walker as constructed: its performer is played afresh on the next update (a scene jump,
	 * packages/render/assemble/SceneJump.ts `establishScene`). */
	reset(): void {

		this.fresh = true;

	}

	/** The scene time of the last update, the clock its track's ages count by (Trample.ts). */
	clock(): number {

		return this.time;

	}

	/** Where the walker's feet were `age` scene seconds before the last update (x, z), by its
	 * schedule on the loop it walks now (Trample.ts). */
	track( age: number, out: THREE.Vector2 ): void {

		const p = this.at( this.time - age, _track );
		out.set( p.x, p.z );

	}

	/** Distance along the loop at time t: walk 9 s, stand 4 s. */
	private schedule( t: number ): number {

		const walk = 9, pause = 4, period = walk + pause;
		const k = Math.floor( t / period ), r = t - k * period;
		return this.speed * ( k * walk + Math.min( r, walk ) );

	}

	private along( t: number ): number {

		return ( ( this.schedule( t ) / this.length ) % 1 + 1 ) % 1;

	}

	private at( t: number, out: THREE.Vector3 ): THREE.Vector3 {

		return this.path.getPointAt( this.along( t ), out );

	}

	update( time: number, dt: number ): void {

		const { walker, performer, intent } = this;
		this.time = time;
		// a body prepared for an age that has moved on (FigureAge.ts)
		if ( walker.age?.ready ) walker.age.swap();
		if ( this.fresh ) {

			this.played = time - BEFORE;
			const p = this.at( this.played, _track ), way = this.path.getTangentAt( this.along( this.played ) );
			performer.put( { x: p.x, z: p.z, turn: Math.atan2( way.x, way.z ) }, 'free', 0, null, this.ground );
			this.fresh = false;

		} else this.played = time - Math.max( dt, 0 );
		while ( time - this.played > 1e-6 ) {

			const step = Math.min( time - this.played, STEP );
			this.played += step;
			const p = this.at( this.played, _track ), way = this.path.getTangentAt( this.along( this.played ) );
			this.to.x = p.x;
			this.to.z = p.z;
			this.to.turn = Math.atan2( way.x, way.z );
			performer.step( step, intent, this.ground );

		}
		const { shown } = performer;
		walker.rig.pose( shown );
		walker.group.position.set( shown.place.x, shown.height, shown.place.z );
		walker.group.rotation.y = shown.place.turn;

	}

}
