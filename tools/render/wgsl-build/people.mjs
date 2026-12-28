// tools/render/wgsl-build.mjs's entry for people (packages/render/people/People.ts): the skin, the
// eyes, the hair and what is worn, each as the page draws it, over the ambient volume
// (packages/render/lighting/AmbientSample.ts), and the hair once more as the maps of the light draw it.
//
// Stand-ins: a body of one triangle in files written here (the shaders do not depend on what the
// files hold), one directional light, no environment. The counts are the materials' own plus the
// volume's, not the page's shadow maps, environment or screen-space terms. The build stops where a
// mesh's attributes pass the eight vertex buffers WebGPU takes.

import * as THREE from 'three/webgpu';
import { float } from 'three/tsl';
import { AmbientVolume } from '../../../packages/render/lighting/AmbientVolume.ts';
import { installAmbientVolume, installEnvironmentHarmonics } from '../../../packages/render/lighting/AmbientSample.ts';
import { AmbientRelight, AmbientSky } from '../../../packages/render/lighting/AmbientRelight.ts';
import { PROBE_STRIDE } from '../../../packages/render/lighting/ProbeFormat.ts';
import { People } from '../../../packages/render/people/People.ts';
import { PeopleFile } from '../../../packages/render/people/PeopleFile.ts';
import { sceneMRT } from '../../../packages/render/post/Motion.ts';
import { shared } from '../../../packages/render/shared.ts';
import { createDayWindows } from '../../../packages/render/look/DayLook.ts';
import { createAmbientTables } from '../../../packages/render/look/AmbientLook.ts';
import { NEUTRAL_LOOK } from '../../../packages/render/look/NeutralLook.ts';

const BYTES = { uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, int16: Int16Array, uint32: Uint32Array, float32: Float32Array };
const MASKS = [ 'big0', 'mid0', 'big1', 'mid1', 'red', 'blush', 'pale', 'lids', 'rim', 'oil', 'pore', 'sun', 'palm', 'blot', 'flush', 'freck', 'aged', 'moles', 'deep', 'lid', 'head', 'above', 'below', 'lips', 'thin' ];

/** A people file (PeopleFile.ts) of these numbers and arrays, `[ type, ...shape ]` each, all of ones. */
function file( numbers, arrays ) {

	const entries = {}, parts = [];
	let at = 0;
	for ( const [ name, [ type, ...shape ] ] of Object.entries( arrays ) ) {

		const values = new BYTES[ type ]( shape.reduce( ( a, b ) => a * b, 1 ) ).fill( 1 ), bytes = new Uint8Array( Math.ceil( values.byteLength / 4 ) * 4 );
		bytes.set( new Uint8Array( values.buffer ) );
		entries[ name ] = { type, at, shape };
		parts.push( bytes );
		at += bytes.length;

	}
	let head = JSON.stringify( { numbers, arrays: entries } );
	head += ' '.repeat( ( 4 - head.length % 4 ) % 4 );
	const data = new Uint8Array( 8 + head.length + at );
	data.set( new TextEncoder().encode( 'PPL2' ) );
	new DataView( data.buffer ).setUint32( 4, head.length, true );
	data.set( new TextEncoder().encode( head ), 8 );
	let to = 8 + head.length;
	for ( const part of parts ) {

		data.set( part, to );
		to += part.length;

	}
	return new PeopleFile( data.buffer, 'stand-in' );

}

const box = { lo: [ 0, 0, 0 ], size: [ 1, 1, 1 ] };

/** A person of stand-in files, for whoever builds their materials. */
export function standIns() {

	const bones = { names: [ 'hips', 'spine', 'chest', 'neck', 'head' ], parents: [ - 1, 0, 1, 2, 3 ], helpers: [ [ 3, 4, 4, 0.5 ] ], knots: 0 };
	const everybody = file( { masks: MASKS, points: 3, corners: 3, child: 3, bones, scale: { pale: 0.4, oil: 1.7, pore: 1.2, moles: 2, line: 0.5 } }, {
		point: [ 'uint16', 3 ], index: [ 'uint16', 1, 3 ], metric: [ 'float32', 3, 2 ], place: [ 'float32', 3, 3 ], masks: [ 'uint8', 3, MASKS.length ], nail: [ 'int8', 3, 4 ], chart: [ 'float32', 3, 4 ], holds: [ 'uint16', 3, 4 ],
		relief: [ 'uint8', 4, 4, 4 ], soft: [ 'uint8', 4, 4, 4 ], spots: [ 'uint8', 4, 4, 4 ], weave: [ 'uint8', 4, 4, 4 ], figures: [ 'uint8', 6, 4, 4 ],
	} );
	const one = file( {
		name: 'one', sex: 'woman', child: false, age: 40, seed: 1, turnOfNoise: 0, tone: [ 0.5, 0.3, 0.2 ], life: { mel: 0.2, blood: 0.5 }, lips: [ 0.4, 0.1, 0.1 ], lipsoft: 0.1, uplip: 0, blush: 0, lids: 1, rim: 0,
		part: null, parting: [ 0.4, 0.6 ], partend: null, under: 0, margin: [ 1, 1, 1, 1, 1, 0.06 ], dim: 1, shine: 1, gloss: 0.2, relief: 1, specks: 1, hue: [ 0.95, 0.2, 0.9, 0.3 ], browhue: [ 0.95, 0.2 ], white: 0,
		eye: { centre: [ [ 0.03, 1.5, 0 ], [ - 0.03, 1.5, 0 ] ], radius: [ 0.012, 0.012 ], iris: [ 0.1, 0.1, 0.1, 0.1, 0.1, 0.1 ], pupil: 0.3, limb: 0.5, lidtop: 0.5, sclera: [ 0.5, 0.4, 0.4 ], lets: 0.2, kappa: 4, corner: [ [ - 0.5, - 0.3, 0.8 ], [ 0.5, - 0.3, 0.8 ] ], flesh: [ 0.4, 0.2, 0.1 ] },
		ahead: [ 0, 0, 1 ], up: [ 0, 1, 0 ], box, hair: { box, first: 1, pieces: 2, radius: 1e-4, wide: 3, spread: 0.0015, cell: 0.01, lo: [ 0, 0, 0 ], cells: [ 2, 2, 2 ], thick: 100, bend: [ 1, 1, 1 ] }, worn: { box, dyes: [ [ 1, 1, 1 ], [ 1, 1, 1 ] ] }, height: 1.6,
	}, {
		begins: [ 'int16', 2, 3 ], first: [ 'int16', 2, 3 ], bends: [ 'int8', 2, 18 ], strays: [ 'uint8', 2, 8 ], piece: [ 'uint8', 2, 6 ], depth: [ 'uint8', 2, 3 ], cloud: [ 'uint8', 2, 2, 2, 2 ], around: [ 'uint8', 2, 2, 2, 4 ], position: [ 'uint16', 3, 3 ], normal: [ 'int16', 3, 2 ], open: [ 'uint8', 3, 2 ], mark: [ 'uint8', 3, 4 ], stand: [ 'uint8', 2, 12 ], mole: [ 'int8', 3, 4 ], scar: [ 'int8', 3, 4 ],
		horizon: [ 'uint8', 3, 16 ], eyeHorizon: [ 'uint8', 3038, 16 ], eyeFan: [ 'uint8', 3038, 8 ], eyeOpen: [ 'uint8', 3038 ], wornHorizon: [ 'uint8', 3, 8 ], wornPosition: [ 'uint16', 3, 3 ], wornNormal: [ 'int16', 3, 2 ], wornPlace: [ 'float32', 3, 5 ], wornStyle: [ 'uint8', 3, 4 ],
		wornOpen: [ 'uint8', 3, 2 ], wornIndex: [ 'uint16', 1, 3 ], wornHolds: [ 'uint32', 3, 4 ], wornSkin: [ 'uint16', 3, 4 ], wornOut: [ 'int16', 3, 4 ], wornLow: [ 'uint8', 3 ], hairHolds: [ 'uint8', 2, 3 ], joints: [ 'float32', 5, 3 ], ink: [ 'uint8', 4, 4 ], folds: [ 'uint8', 4, 4, 4 ],
	} );
	return new People( everybody, [ one ] ).person( 0 );

}

export default function ( { renderer } ) {

	const nx = 3, ny = 2, nz = 4;
	const volume = new AmbientVolume( { x0: 0, y0: - 2, z0: 0, spacing: 2, nx, ny, nz, probes: new Float32Array( ( nx * ny * nz + ny ) * PROBE_STRIDE ) } );
	installAmbientVolume( volume );
	installEnvironmentHarmonics( new AmbientRelight( {
		renderer, volume, shared, sky: new AmbientSky( renderer ), weights: () => ( { a: 0, b: 1, blend: 0 } ), cloud: () => float( 1 ), seaCloud: () => float( 1 ), keyHeight: () => 1,
		dayWindows: createDayWindows( NEUTRAL_LOOK.day ), grade: createAmbientTables( NEUTRAL_LOOK.ambient ),
	} ) );
	const scene = new THREE.Scene(), light = new THREE.DirectionalLight( 0xffffff, 1 ), camera = new THREE.PerspectiveCamera();
	light.position.set( 1, 2, 1 );
	scene.add( light );
	const shaders = [];
	for ( const mesh of standIns().children.filter( ( child ) => child.isMesh ) ) {

		// (interleaved attributes share their buffer)
		const buffers = new Set( Object.values( mesh.geometry.attributes ).map( ( a ) => a.data ?? a ) ).size;
		if ( buffers > 8 ) throw new Error( `${ mesh.name }: ${ buffers } vertex buffers, WebGPU takes 8` );
		shaders.push( [ mesh.material.name.replace( 'people ', '' ), { material: mesh.material, object: mesh, scene, camera, mrt: sceneMRT } ] );

	}
	return shaders;

}
