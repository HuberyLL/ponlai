import * as THREE from 'three/webgpu';
import { makeTerrainMaterial } from '../materials/TerrainMaterial.ts';
import type { GroundTextures } from '../materials/GroundTextures.ts';
import type { ReefMapNodes } from '../materials/GroundLook.ts';
import { type WaveMaps, type Shared } from '../../render/index.ts';
import { ISLAND_TOP } from './WorldShapes.ts';
import { GROUND_SIZE } from './SeabedTile.ts';
import type { GroundGrid } from './ChunkDerived.ts';
import type { CasterColumns, SubmergedSubset } from '../../render/data.ts';
import type { IslandChunk, MeshData, WorldData } from './types.ts';
import type { WorldFields } from './WorldFields.ts';

// Turns the merged world (WorldChunks.ts) into meshes (its fields' textures: WorldFields.ts).
//
// - The island is a mesh per land chunk, all under the group 'island', sharing the cliff material
//   and one attribute set, so the chunks share one pipeline. Each is placed in world coordinates (identity matrices: the derived products below are world
//   space) and frustum-culled by its box, which the chunk's ground grid carries (the exact box of
//   the island as meshed, which holds the drawn mesh: the chunk's job simplifies it, its border
//   locked, IslandSimplify.ts): the main thread walks none of the island's vertices. The meshes
//   keep the chunks' order ( cj, ci ).
// - A chunk's ground the water never reaches (ChunkDerived.ts `dryIndex`: above the sea level and
//   farther from it than the wave maps put a wave) is drawn by a second mesh, a child of the
//   chunk's with its attributes, box and caster columns, whose material leaves the light under the
//   water out (TerrainMaterial.ts `dry`). The GPU keeps registers for a shader's costliest path
//   even where no pixel takes it: the water's made the ground's shader spill on every pixel. The
//   dry mesh draws neither into the refracted sun's map nor takes it, as none of its triangles
//   reaches below the level its subsets are cut at.
// - The stones and the sea floor stay one mesh each (ChunkMerge.ts), as every small kind does.
// - What the chunks' jobs derived from the meshes comes back with them, keyed for its consumers:
//   the island parts' caster columns (SunShadow.setCasters), the triangle subsets of the island
//   parts, the stones and the floor (RefractedSun.setCasters) and the ground grids
//   (IslandGround.fromGrids, the camera's).
// - The parts' triangles and vertices are the merged mesh's, bit for bit, and their depth is the
//   same, but about 1 % of the island's pixels shade a level or two apart from one merged draw:
//   the GPU forms its fragments and its derivatives' pixel quads within a draw, so
//   splitting the same triangles over several draws (even as draw ranges of one buffer, in the
//   same order) moves results at some partly covered pixels. Byte comparisons hold between pages
//   that split the island alike; a paused frame is bit-identical, since the split follows the chunks.

/** The world's meshes, and what its chunks derived from them for their consumers. */
export interface WorldMeshes {
	// 'world': the island, the stones and the sea floor
	group: THREE.Group;
	// 'island': a mesh per land chunk, in the chunks' order
	island: THREE.Group;
	rocks: THREE.Mesh;
	seabed: THREE.Mesh;
	// the island's material, which every land chunk's mesh shares
	cliff: THREE.Material;
	triangles: number;
	columns: Map<THREE.Object3D, CasterColumns>;
	subsets: Map<THREE.Object3D, SubmergedSubset>;
	grounds: GroundGrid[];
}

/** The world's meshes; the sea floor reads `reefMap`, the floor round the reefs (GroundLook.ts
 * ReefMapNodes, which life/ReefMap.ts fills). */
export function buildWorldMeshes( data: WorldData, tex: GroundTextures, shared: Shared, waveMaps: WaveMaps, fields: WorldFields, reefMap: ReefMapNodes ): WorldMeshes {

	const group = new THREE.Group();
	group.name = 'world';
	const cliffMat = makeTerrainMaterial( 'cliff', tex, shared, waveMaps, fields.shore, { topY: ISLAND_TOP, rimGround: fields.rim, rimGroundXform: fields.rimXform } );
	const dryMat = makeTerrainMaterial( 'cliff', tex, shared, waveMaps, fields.shore, { topY: ISLAND_TOP, rimGround: fields.rim, rimGroundXform: fields.rimXform, dry: true } );
	const rockMat = makeTerrainMaterial( 'cliff', tex, shared, waveMaps, fields.shore, { vegetation: false } );
	const island = new THREE.Group();
	island.name = 'island';
	for ( const part of data.islands ) island.add( islandMesh( part, cliffMat, dryMat ) );
	group.add( island );

	// The sea floor's stones lie well under the surface, so they cannot shade anything lit
	// through the air; submerged receivers take their shadows from the refracted map.
	// Keeping them out of the sun's map lets it fit the island alone.
	const rocks = new THREE.Mesh( stonesGeometry( data ), rockMat );
	rocks.name = 'rocks';
	rocks.receiveShadow = true;
	group.add( rocks );

	// the sea floor: its near tiles and the far floor, one mesh (their normals come with them:
	// the floor function's slopes, which agree along every tile's border)
	const seabed = new THREE.Mesh( seabedGeometry( data ), makeTerrainMaterial( 'seabed', tex, shared, waveMaps, fields.shore, { reefMap } ) );
	seabed.name = 'seabed';
	seabed.receiveShadow = true;
	group.add( seabed );

	const world: WorldMeshes = { group, island, rocks, seabed, cliff: cliffMat, triangles: 0, columns: new Map(), subsets: new Map(), grounds: [] };
	derive( world, data );
	return world;

}

/** A land chunk's mesh (World.ts's rules above: world space, its box from its ground grid), with
 * what its job derived from it in `userData.part`, its dry ground a child mesh. */
function islandMesh( part: IslandChunk, material: THREE.Material, dryMaterial: THREE.Material ): THREE.Mesh {

	const geometry = islandGeometry( part ), { wet, dry } = part.split;
	const mesh = new THREE.Mesh( geometry, material );
	mesh.name = `island ${ part.ci },${ part.cj }`;
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	mesh.userData.part = part;
	if ( dry.length === 0 ) return mesh;
	// (a chunk wholly dry is one mesh with the dry material)
	if ( wet.length === 0 ) { mesh.material = dryMaterial; return mesh; }
	geometry.setIndex( new THREE.BufferAttribute( wet, 1 ) );
	const dryGeometry = new THREE.BufferGeometry();
	for ( const [ name, attribute ] of Object.entries( geometry.attributes ) ) dryGeometry.setAttribute( name, attribute );
	dryGeometry.setIndex( new THREE.BufferAttribute( dry, 1 ) );
	dryGeometry.boundingBox = geometry.boundingBox;
	dryGeometry.boundingSphere = geometry.boundingSphere;
	const dryMesh = new THREE.Mesh( dryGeometry, dryMaterial );
	dryMesh.name = `${ mesh.name } dry`;
	dryMesh.castShadow = true;
	dryMesh.receiveShadow = true;
	mesh.add( dryMesh );
	return mesh;

}

/** The stones' merged mesh. */
function stonesGeometry( data: WorldData ): THREE.BufferGeometry {

	const geo = meshGeometry( data.stones );
	geo.computeBoundingSphere();
	geo.computeBoundingBox();
	return geo;

}

/** The sea floor's mesh: the chunks' near tiles and the far floor. */
function seabedGeometry( data: WorldData ): THREE.BufferGeometry {

	const { positions, normals, ao, bed, ground, indices } = data.seabed;
	const geo = new THREE.BufferGeometry();
	geo.setAttribute( 'position', new THREE.BufferAttribute( positions, 3 ) );
	geo.setAttribute( 'normal', new THREE.BufferAttribute( normals, 3 ) );
	geo.setIndex( new THREE.BufferAttribute( indices, 1 ) );
	geo.setAttribute( 'ao', new THREE.BufferAttribute( ao, 1 ) );
	geo.setAttribute( 'bed', new THREE.BufferAttribute( bed, 2 ) );
	geo.setAttribute( 'ground', new THREE.BufferAttribute( ground, GROUND_SIZE ) );
	geo.computeBoundingSphere();
	return geo;

}

/** The world's derived products (`columns`, `subsets`, `grounds`, `triangles`) for its meshes. */
function derive( world: WorldMeshes, data: WorldData ): void {

	let triangles = 0;
	for ( const mesh of world.island.children as THREE.Mesh[] ) {

		const part = mesh.userData.part as IslandChunk;
		world.columns.set( mesh, part.columns );
		world.subsets.set( mesh, part.refracted );
		for ( const dry of mesh.children ) world.columns.set( dry, part.columns );
		triangles += part.mesh.indices.length / 3;

	}
	world.subsets.set( world.rocks, { level: data.refracted.level, index: data.refracted.stones } );
	world.subsets.set( world.seabed, { level: data.refracted.level, index: data.refracted.seabed } );
	triangles += data.stones.indices.length / 3 + data.seabed.indices.length / 3;
	world.triangles = triangles;
	world.grounds = ( world.island.children as THREE.Mesh[] ).map( ( mesh ) => ( mesh.userData.part as IslandChunk ).ground );

}

// A mesh's attributes, as the cliff material reads them (`detail` and `detail2`: the island's).
function meshGeometry( m: MeshData ): THREE.BufferGeometry {

	const geo = new THREE.BufferGeometry();
	geo.setAttribute( 'position', new THREE.BufferAttribute( m.positions, 3 ) );
	geo.setAttribute( 'normal', new THREE.BufferAttribute( m.normals, 3 ) );
	geo.setAttribute( 'ao', new THREE.BufferAttribute( m.ao, 1 ) );
	geo.setAttribute( 'tint', new THREE.BufferAttribute( m.tint, 1 ) );
	geo.setAttribute( 'curv', new THREE.BufferAttribute( m.curv, 1 ) );
	if ( m.detail ) geo.setAttribute( 'detail', new THREE.BufferAttribute( m.detail, 4 ) );
	if ( m.detail2 ) geo.setAttribute( 'detail2', new THREE.BufferAttribute( m.detail2, 4 ) );
	geo.setIndex( new THREE.BufferAttribute( m.indices, 1 ) );
	return geo;

}

// An island part's geometry, its bounds from its ground grid's box (the exact box of its
// vertices, as computeBoundingBox finds it) and the sphere round that box.
function islandGeometry( part: IslandChunk ): THREE.BufferGeometry {

	const geo = meshGeometry( part.mesh );
	const [ x0, y0, z0, x1, y1, z1 ] = part.ground.bounds;
	geo.boundingBox = new THREE.Box3( new THREE.Vector3( x0, y0, z0 ), new THREE.Vector3( x1, y1, z1 ) );
	geo.boundingSphere = geo.boundingBox.getBoundingSphere( new THREE.Sphere() );
	return geo;

}
