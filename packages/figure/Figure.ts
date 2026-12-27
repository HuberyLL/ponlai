import * as THREE from 'three/webgpu';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KIND } from './CharacterMaterial.ts';
import { makeFeatherMaterial, makeLitFigureMaterial } from './FigureSurfaces.ts';
import { pointedEars } from './Ears.ts';
import { relaxHands } from './Hands.ts';
import { KIT_RIG, loadMotions } from './Motions.ts';
import { PROPORTIONS } from './Proportions.ts';
import type { Look } from './looks.ts';
import { FigureAge, derivedShapeKeys, mergeShapeKeys, takeShapeKeys, type ShapeKeys } from './FigureAge.ts';
import { Rig, type MotionChoice } from '../motion/index.ts';
import { MovingShadows } from '../render/index.ts';
import { elderAt, type Body, type Sex } from './Ages.ts';

// A person's figure assembled from modular parts on one rig, for the pages that show how people move.
//
// The parts are low-poly (Ultimate Modular Characters by Quaternius, CC0): every outfit shares one rig,
// so a head, body, legs and feet from different outfits fit one skeleton. They are repainted as vertex
// colours and merged into one skinned mesh; a textured part (`surface`) draws as a mesh of its own on the
// same skeleton, re-proportioned with it.
//
// A figure is posed by a performer (packages/motion), from the library of its sex (Motions.ts): its bones
// are a person's joints (`rig`), and it has no motion of its own.
//
// The figures cast into the shadow map of what moves, which is multiplied into the sun's (render's
// lighting/MovingShadows.ts). A figure's body (a sex and an age: Ages.ts) gives
// it its shape and proportions (FigureAge.ts). The paint is baked into the vertices once,
// so a beard (`grown`) and grey hair are of the load: a figure that ages keeps them until it loads again.

/** A part: the outfit file and part name, and its repaint (original material -> colour, kind). */
export interface PartSpec {
	from: string; part: string; paint: Record<string, [ THREE.ColorRepresentation, number ]>;
	// a repaint for vertices driven mostly by the wrists and fingers (one material can cover sleeve and glove)
	hands?: [ THREE.ColorRepresentation, number ];
	/** a textured part drawn with its own surface (FigureSurfaces.ts) instead of painted */
	surface?: 'feather';
	/** worn by one sex only */
	sex?: Sex;
	/** worn only from GROWN years on (a beard) */
	grown?: boolean;
}

/** the age a man's beard is worn from (years) */
const GROWN = 20;
const GREY = new THREE.Color( '#b4aea4' );
export interface FigureBody {
	group: THREE.Group;
	/** its bones as a person's joints, which a performer poses */
	readonly rig: Rig;
	/** what it moves by */
	readonly motions: MotionChoice;
	/** feet to crown as it stands (m) */
	readonly height: number;
	/** its body's age */
	readonly age: FigureAge;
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

/** Assembles a look's parts on the rig of its base file and gives it a body's sex and age, its
 * proportions those of its age against the look's build (FigureAge.ts). */
export async function loadFigure( { base, parts, build }: Look, body: Body ): Promise<FigureBody> {

	const loader = new GLTFLoader();
	const files = new Map<string, GLTF>();
	const worn = parts.filter( ( p ) => ( ! p.sex || p.sex === body.sex ) && ( ! p.grown || body.age >= GROWN ) );
	// the old's hair, brows and beard are grey, as far as the body is old
	const grey = elderAt( body.age );
	const moving = loadMotions( body.sex );
	for ( const name of new Set( [ base, ...worn.map( ( p ) => p.from ) ] ) ) files.set( name, await loader.loadAsync( name ) );
	const motions = await moving;
	const model = files.get( base )!.scene;
	relaxHands( model );
	let bound: THREE.SkinnedMesh | null = null;
	// the painted geometries and their shape keys, in the order they merge
	const geometries: THREE.BufferGeometry[] = [];
	const keyed: ShapeKeys[] = [];
	const surfaces: { geometry: THREE.BufferGeometry; material: THREE.Material; keys: ShapeKeys }[] = [];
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
				surfaces.push( { geometry: skinned.geometry, material: makeFeatherMaterial( source.map! ), keys } );

			} else {

				painted.push( paintPart( skinned, spec.paint, spec.hands, grey ) );
				paintedKeys.push( keys );

			}

		} );
		geometries.push( ...painted );
		keyed.push( ...paintedKeys );
		// every head of the kit (named *_Head) grows pointed ears, which follow the
		// head's keys as they are grown again on each keyed head
		const head = skinned as THREE.SkinnedMesh | null;
		const ears = head && /Head$/.test( spec.part ) ? pointedEars( head, painted ) : null;
		if ( head && ears ) {

			geometries.push( ears );
			keyed.push( derivedShapeKeys( painted, paintedKeys, ears, ( keyedHead ) => pointedEars( head, keyedHead ) ) );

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
	mesh.name = 'figure';
	const meshes: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>[] = [ mesh ];
	for ( const s of surfaces ) {

		const part = new THREE.SkinnedMesh( s.geometry, s.material );
		part.name = `figure ${ s.material.name }`;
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
	let rig: Rig | null = null;
	const ageing: { mesh: THREE.SkinnedMesh; keys: ShapeKeys }[] = [ { mesh, keys: mergeShapeKeys( geometries.map( ( geometry, i ) => ( { geometry, keys: keyed[ i ] } ) ), merged ) } ];
	surfaces.forEach( ( s, i ) => ageing.push( { mesh: meshes[ i + 1 ], keys: s.keys } ) );
	// (each body it puts on has limbs of its own length)
	const age = new FigureAge( { model, meshes: ageing, build: PROPORTIONS[ build ], rested: () => rig?.measure() }, body.sex );
	age.set( body.age );
	rig = new Rig( model, KIT_RIG );
	rig.body.bearing = age.bearing;
	return { group, rig, motions, age, get height() {

		return age.height;

	} };

}
