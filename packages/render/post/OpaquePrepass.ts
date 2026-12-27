import * as THREE from 'three/webgpu';
import { positionView, vec4 } from 'three/tsl';
import { followPlantDraw } from '../vegetation/PlantInstances.ts';
import { onSceneDispose } from '../SceneDispose.ts';

// The opaque scene's depth prepass, for the screen-space occlusion and the screen-space shadows.
//
// The island's chunks, the submerged stones, the sea floor, the bamboo's culms and the yunpeng are
// drawn before the opaque scene, at half resolution into a target of their own, so that
// post/GTAO.ts and the shadows over the whole scene (post/MeadowShadows.ts `SS_SHADOW`) read the
// whole scene's depth before the materials that take them are shaded. It is built with either and
// drawn while either runs.
//
// - A copy draws with a material that shares its mesh's position node and side and writes the
//   distance along the view (-z in view space; 0, the clear, where none drew) into a single-sampled
//   target with a depth of its own; meshes whose materials agree on these share one, so the copies
//   build a few pipelines in all. With `SS_SHADOW` the target holds a second channel, the depth a
//   surface runs behind its front where a material marks it thinner than the march assumes
//   (`userData.screenThickness`), 0 elsewhere, and -( 1 + t ) for a surface no receiver of the
//   shadow reads (`userData.screenShadowUnread`), whose pixels the march skips. Drawn into the
//   scene's depth at full resolution instead (so that the opaque scene could test equal against it)
//   it cost about as much as the occlusion's own passes; at half resolution, a fraction of that.
// - The copies live in a scene of their own. Before each of its renders the scene walks its roots,
//   makes a copy for a mesh it has not met (one added after the first frame), drops the copy of one
//   that left, and gives every copy its mesh's geometry, transform and visibility, ancestors
//   included.
// - Left out: what has its own prepass (the vegetation's coverage meshes, `userData.vegetation`),
//   skinned meshes (the islanders: their skinning would have to repeat bit for bit), instanced
//   meshes (none outside the vegetation; a copy would have to follow its instances and bounds),
//   what writes no depth or blends, what lies off the view's layer, and what a material leaves out
//   itself (`userData.prepassUnread`: a person's hair, whose strands are finer than these pixels).
// - A plain mesh over an instanced geometry whose vertex stage places each instance (the coral's,
//   the crabs') is copied as any mesh is: the copy shares the geometry, so it draws the same
//   instances (`instanceCount`), and takes the material's position nodes, the previous one too.
// - A plant's copy draws the culms whole, without their level stipple, so within the switch's band
//   both levels write their depth here (the nearer wins: the culms differ by their sides).

export const opaquePrepassScene = new THREE.Scene();
opaquePrepassScene.name = 'opaque prepass';
// a disposed scene's copies go with it: its renderer freed what they held
onSceneDispose( 'opaque prepass', () => {

	opaquePrepassScene.clear();
	opaquePrepassScene.onBeforeRender = THREE.Object3D.prototype.onBeforeRender;

} );

function eligible( object: THREE.Object3D ): object is THREE.Mesh {

	const mesh = object as THREE.Mesh;
	if ( ! mesh.isMesh || ( mesh as THREE.SkinnedMesh ).isSkinnedMesh || ( mesh as THREE.InstancedMesh ).isInstancedMesh || mesh.userData.prepassCopy || Array.isArray( mesh.material ) ) return false;
	if ( ! mesh.layers.isEnabled( 0 ) ) return false;
	const m = mesh.material as THREE.Material;
	return ( m as THREE.NodeMaterial ).isNodeMaterial === true && m.depthWrite && ! m.transparent && m.userData.vegetation !== true && m.userData.prepassUnread !== true && m.colorWrite;

}

/**
 * Installs the opaque prepass for the meshes under `roots`, now and as they change; returns the
 * number of copies made at install.
 */
export function installOpaquePrepass( roots: THREE.Object3D[] ): number {

	const depthMaterials = new Map<string, THREE.MeshBasicNodeMaterial>();
	const ids = new Map<THREE.Node | null, number>();
	const depthMaterial = ( source: THREE.NodeMaterial ) => {

		const position = source.positionNode ?? null;
		const own = ( source.userData.screenThickness as number | undefined ) ?? 0;
		const thickness = source.userData.screenShadowUnread === true ? - ( 1 + own ) : own;
		if ( ! ids.has( position ) ) ids.set( position, ids.size );
		const key = `${ ids.get( position ) } ${ source.side } ${ thickness }`;
		let m = depthMaterials.get( key );
		if ( ! m ) {

			m = new THREE.MeshBasicNodeMaterial( { side: source.side } );
			m.positionNode = position;
			m.colorNode = vec4( positionView.z.negate(), thickness, 0, 1 );
			m.toneMapped = false;
			m.name = `opaque-depth ${ depthMaterials.size }`;
			depthMaterials.set( key, m );

		}
		return m;

	};

	const copies = new Map<THREE.Mesh, THREE.Mesh>();
	const make = ( mesh: THREE.Mesh ) => {

		const material = depthMaterial( mesh.material as THREE.NodeMaterial );
		const copy = new THREE.Mesh( mesh.geometry, material );
		copy.name = mesh.name + '-depth';
		copy.userData.prepassCopy = true;
		copy.matrixAutoUpdate = false;
		copy.matrixWorldAutoUpdate = false;
		copy.castShadow = false;
		copy.receiveShadow = false;
		// (what a person's vertex stage reads is kept with the drawn mesh: people/PeopleMaterial.ts `own`)
		if ( mesh.userData.person !== undefined ) copy.userData.person = mesh.userData.person;
		// a plant's draw picks its instances as it draws (vegetation/PlantInstances.ts): the copy
		// asks it for the same view and takes its draw and count
		if ( mesh.userData.plantDraw !== undefined ) copy.onBeforeRender = ( renderer, scene, camera, geometry, m, group ) => {

			mesh.onBeforeRender( renderer, scene, camera, geometry, m, group );
			followPlantDraw( copy, mesh );

		};
		copies.set( mesh, copy );
		opaquePrepassScene.add( copy );

	};
	// the render each copied mesh was last met in: a stamp rather than a set emptied and filled each
	// render, which takes a new table and grows it again, garbage that outlived young collections and
	// brought on the old generation's
	const met = new Map<THREE.Mesh, number>();
	// copies of meshes that left, disposed a few renders later: three keeps a render object, and
	// its uniform buffers, per object until the object's dispose, and a command buffer still held
	// may draw the copy
	let renders = 0;
	const retired: { copy: THREE.Mesh; at: number }[] = [];
	const visit = ( object: THREE.Object3D ) => {

		if ( ! eligible( object ) ) return;
		if ( ! copies.has( object ) ) make( object );
		met.set( object, renders );

	};
	const walk = () => {

		renders ++;
		while ( retired.length > 0 && retired[ 0 ].at <= renders ) retired.shift()!.copy.dispose();
		for ( const root of roots ) root.traverse( visit );
		for ( const [ mesh, copy ] of copies ) if ( met.get( mesh ) !== renders ) {

			opaquePrepassScene.remove( copy );
			copies.delete( mesh );
			met.delete( mesh );
			retired.push( { copy, at: renders + 3 } );

		}

	};
	walk();

	opaquePrepassScene.onBeforeRender = () => {

		walk();
		for ( const [ mesh, copy ] of copies ) {

			mesh.updateWorldMatrix( true, false );
			copy.matrixWorld.copy( mesh.matrixWorld );
			copy.geometry = mesh.geometry;
			copy.renderOrder = mesh.renderOrder;
			copy.frustumCulled = mesh.frustumCulled;
			let shown = true;
			for ( let o: THREE.Object3D | null = mesh; o && shown; o = o.parent ) shown = o.visible;
			copy.visible = shown;

		}

	};
	return copies.size;

}
