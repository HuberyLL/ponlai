// A stretch of land the terrain generator made, with its rock, sand, soil and stones grown on it.
//
// tools/terrain/dress.mjs writes it ( `land=<name>` names it ), as arrays that the page only has to draw:
// it is grown for the plan's cameras, finely near them and coarsely far off, and holds only what they
// see. The development server alone serves those files.
import * as THREE from 'three/webgpu';
import { cameraPosition, positionGeometry } from 'three/tsl';
import type { AmbientLattice } from '../../packages/render/data.ts';
import { grownMaterial, type GrainSheet, type RenderParts, type WaterMap } from '../../packages/render/index.ts';
import type { SceneContent, SceneView, TestScene, Triple } from './TestScene.ts';
import { surface } from './TestScene.ts';

/** A mesh in a file: `at` says at which byte each of its arrays begins and how many numbers it has. */
interface Piece { file: string; points: number; faces: number; at: Record<string, [ number, number ]> }
interface LandFile {
	views: { name: string; eye: Triple; target: Triple; fov: number }[];
	rock: { face: string; pieces: Piece[] }[];
	behind?: Piece;
	floor: Piece[];
	stones: ( Piece & { set: number; count: number } )[];
	grains: { texels: number; sides: number[]; of: Record<string, number> };
	surfaces: string[];
	sets: string[];
	water?: { file: string; w: number; h: number; cell: number; x0: number; z0: number; mean: number };
	light?: { file: string; x0: number; y0: number; z0: number; spacing: number; nx: number; ny: number; nz: number };
}

/** how far round the cameras things cast shadows, metres; and how much further off than it is the inside of the rock is drawn, which is more than any gap in a wall is deep */
const SHADE = 150, BACK = 30;

let file!: LandFile;
const parts = new Map<string, ArrayBuffer>();
const views: SceneView[] = [];

async function load( which: string ): Promise<void> {

	const from = `/artifacts/terrain/lands/${ which }/`, get = async ( name: string ): Promise<Response> => {

		// (for what it does not have, the server answers with the game's page)
		const r = await fetch( from + name );
		if ( ! r.ok || r.headers.get( 'content-type' )?.startsWith( 'text/html' ) ) throw new Error( `land: no ${ from }${ name } ( node tools/terrain/dress.mjs )` );
		return r;

	};
	file = await ( await get( 'land.json' ) ).json() as LandFile;
	const names = [ 'grains', ...[ ...file.rock.flatMap( ( r ) => r.pieces ), ...( file.behind ? [ file.behind ] : [] ), ...file.floor, ...file.stones, ...( file.water ? [ file.water ] : [] ), ...( file.light ? [ file.light ] : [] ) ].map( ( p ) => p.file ) ];
	await Promise.all( names.map( async ( n ) => { parts.set( n, await ( await get( `${ n }.bin` ) ).arrayBuffer() ); } ) );
	views.splice( 0, views.length, ...file.views );

}

/** What a file holds, which is let go of. */
const taken = ( name: string ): ArrayBuffer => { const b = parts.get( name )!; parts.delete( name ); return b; };

/** A piece's geometry, and the arrays of its file by name. */
function geometryOf( piece: Piece ): { g: THREE.BufferGeometry; array: <T>( key: string, of: new ( b: ArrayBuffer, at: number, n: number ) => T ) => T } {

	const b = taken( piece.file ), g = new THREE.BufferGeometry(), array = <T>( key: string, of: new ( b: ArrayBuffer, at: number, n: number ) => T ): T => new of( b, ...piece.at[ key ] );
	g.setAttribute( 'position', new THREE.BufferAttribute( array( 'position', Float32Array ), 3 ) );
	g.setAttribute( 'normal', new THREE.BufferAttribute( array( 'normal', Int8Array ), 4, true ) );
	for ( const name of [ 'skin', 'more' ] ) if ( piece.at[ name ] ) g.setAttribute( name, new THREE.BufferAttribute( array( name, Uint8Array ), 4, true ) );
	g.setIndex( new THREE.BufferAttribute( array( 'index', Uint32Array ), 1 ) );
	g.computeBoundingBox();
	g.computeBoundingSphere();
	return { g, array };

}

const halves = ( name: string ): Uint16Array<ArrayBuffer> => Uint16Array.from( new Float32Array( taken( name ) ), THREE.DataUtils.toHalfFloat );

function sheetOf(): GrainSheet {

	const { texels, sides } = file.grains, tiles = new THREE.DataArrayTexture( halves( 'grains' ), texels, texels, sides.length );
	tiles.format = THREE.RGBAFormat;
	tiles.type = THREE.HalfFloatType;
	tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
	tiles.magFilter = THREE.LinearFilter;
	tiles.minFilter = THREE.LinearMipmapLinearFilter;
	tiles.generateMipmaps = true;
	tiles.anisotropy = 8;
	tiles.name = 'grains';
	tiles.needsUpdate = true;
	return { tiles, sides };

}

function waterOf(): WaterMap | null {

	const { water } = file;
	if ( ! water ) return null;
	const { w, h, cell, x0, z0, mean } = water, map = new THREE.DataTexture( halves( water.file ), w, h, THREE.RGFormat, THREE.HalfFloatType );
	map.magFilter = map.minFilter = THREE.LinearFilter;
	map.name = 'water level';
	map.needsUpdate = true;
	return { map, mean, x0, z0, size: [ w * cell, h * cell ] };

}

function build( render: RenderParts ): SceneContent {

	const sheet = sheetOf(), water = waterOf(), { of } = file.grains, land = new THREE.Group(), casters = new THREE.Box3();
	land.name = 'land';
	const add = ( mesh: THREE.Mesh, name: string ): void => {

		mesh.name = name;
		mesh.castShadow = true;
		mesh.receiveShadow = true;
		land.add( mesh );

	};
	if ( file.behind ) {

		// (for its shadow alone: where a block has fallen it stands before the rock that is left there)
		const { g } = geometryOf( file.behind ), behind = new THREE.Mesh( g, surface( 'rock behind', [ 0.2, 0.19, 0.16 ] ) );
		add( behind, 'behind' );
		render.sunShadow.castUnseen( behind );
		// Rock is solid: where two parts that were grown apart leave a slit, one looks into it, and never out at the sky.
		// Drawn further off than it is, it stands before nothing that was grown.
		const dark = surface( 'inside the rock', [ 0.07, 0.06, 0.045 ] );
		dark.positionNode = positionGeometry.add( positionGeometry.sub( cameraPosition ).normalize().mul( BACK ) );
		dark.userData.motion = 'static';
		const inside = new THREE.Mesh( g, dark );
		add( inside, 'inside' );
		inside.castShadow = false;

	}
	for ( const { face, pieces } of file.rock ) {

		const rock = grownMaterial( `grown ${ face }`, { sheet, grain: of[ face ], water } );
		for ( const piece of pieces ) add( new THREE.Mesh( geometryOf( piece ).g, rock ), piece.file );

	}
	const layers = file.surfaces.map( ( name ) => of[ name ] ), n = layers.length, loose = grownMaterial( 'loose ground', { sheet, grain: layers, level: true, water } );
	for ( const piece of file.floor ) {

		const { g, array } = geometryOf( piece ), shares = array( 'shares', Uint8Array );
		for ( let a = 0; a < Math.ceil( n / 4 ); a ++ ) {

			const four = new Uint8Array( piece.points * 4 );
			for ( let v = 0; v < piece.points; v ++ ) for ( let c = 0; c < 4 && a * 4 + c < n; c ++ ) four[ v * 4 + c ] = shares[ v * n + a * 4 + c ];
			g.setAttribute( `shares${ a }`, new THREE.BufferAttribute( four, 4, true ) );

		}
		add( new THREE.Mesh( g, loose ), piece.file );

	}
	const stony = file.sets.map( ( name, i ) => file.stones.some( ( s ) => s.set === i ) ? grownMaterial( `stones ${ name }`, { sheet, grain: of[ name ], lies: true, water } ) : null );
	const m = new THREE.Matrix4(), up = new THREE.Vector3(), x = new THREE.Vector3(), z = new THREE.Vector3();
	for ( const piece of file.stones ) {

		const { g, array } = geometryOf( piece ), copies = array( 'copies', Float32Array ), lie = new Float32Array( piece.count * 2 ), mesh = new THREE.InstancedMesh( g, stony[ piece.set ]!, piece.count );
		for ( let i = 0; i < piece.count; i ++ ) {

			// (turned about its upright axis, then leant with what it lies on: Strewn.ts)
			const [ X, Y, Z, turn, lean, tilt, scale, wet, line ] = copies.subarray( i * 10, i * 10 + 10 );
			up.set( - Math.tan( lean ), 1, - Math.tan( tilt ) ).normalize();
			x.set( Math.cos( turn ), 0, - Math.sin( turn ) );
			x.addScaledVector( up, - up.dot( x ) ).normalize();
			z.crossVectors( x, up );
			m.makeBasis( x, up, z ).scale( new THREE.Vector3( scale, scale, scale ) ).setPosition( X, Y, Z );
			mesh.setMatrixAt( i, m );
			lie[ i * 2 ] = wet;
			lie[ i * 2 + 1 ] = line;

		}
		g.setAttribute( 'lie', new THREE.InstancedBufferAttribute( lie, 2 ) );
		mesh.computeBoundingSphere();
		mesh.computeBoundingBox();
		add( mesh, piece.file );

	}
	land.updateMatrixWorld( true );
	// the sun's map covers what is near the cameras and what they look at: over all of it a texel would be metres wide
	const all = new THREE.Box3().setFromObject( land ), round = new THREE.Box3();
	for ( const { eye, target } of file.views ) round.expandByPoint( new THREE.Vector3( ...eye ) ).expandByPoint( new THREE.Vector3( ...target ) );
	round.expandByVector( new THREE.Vector3( SHADE, 1e4, SHADE ) );
	casters.copy( all ).intersect( round );
	render.sunShadow.castFrontFaces( land, true );
	return { objects: [ land ], casters };

}

export const land: TestScene = {
	name: 'land',
	about: 'a stretch of land from the terrain generator, its rock, sand, soil and stones grown on it',
	ground: { kind: 'land', height: 0, albedo: [ 0.3, 0.27, 0.21 ] },
	load,
	ambient(): AmbientLattice | null {

		const { light } = file;
		return light ? { ...light, probes: new Float32Array( taken( light.file ) ) } : null;

	},
	build,
	views,
	times: [
		{ name: 'clear-early', query: 'weather=clear&hour=7' },
		{ name: 'clear-risen', query: 'weather=clear&hour=8' },
		{ name: 'clear-morning', query: 'weather=clear&hour=9.5' },
		{ name: 'clear-noon', query: 'weather=clear&preset=noon' },
		{ name: 'clear-late', query: 'weather=clear&hour=16' },
		{ name: 'clear-low-sun', query: 'weather=clear&hour=17' },
	],
	readings: [],
};
