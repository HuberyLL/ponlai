// What a page's own camera and shapes are to the world's frame: a page may keep three.js for its sums and its plain shapes.
import * as THREE from 'three/webgpu';
import type { Shape, Sight } from '../../packages/world/index.ts';

const _ahead = new THREE.Vector3(), _right = new THREE.Vector3(), _up = new THREE.Vector3();

/** Has a look see from a place as one who is turned so, `angle` being the height of what they see, in degrees. */
export function lookBy( look: Sight, at: Readonly<{ x: number; y: number; z: number }>, turned: Readonly<{ x: number; y: number; z: number; w: number }>, angle: number ): void {

	const q = turned as THREE.Quaternion;
	_ahead.set( 0, 0, - 1 ).applyQuaternion( q );
	_right.set( 1, 0, 0 ).applyQuaternion( q );
	_up.set( 0, 1, 0 ).applyQuaternion( q );
	look.eye = [ at.x, at.y, at.z ];
	// ( straight up or down the way it looks tells no direction, but its upper edge does )
	const flat = Math.abs( _ahead.y ) > 0.9999 ? _up : _ahead, on = Math.abs( _ahead.y ) > 0.9999 ? - Math.sign( _ahead.y ) : 1;
	look.turn = Math.atan2( flat.x * on, - flat.z * on );
	look.lift = Math.asin( Math.max( - 1, Math.min( 1, _ahead.y ) ) );
	look.lean = Math.atan2( _right.y, _up.y );
	look.angle = angle;

}

/** A three.js shape as the world has one; moved, turned and made larger by `by`. */
export function shapeOf( geometry: THREE.BufferGeometry, by?: THREE.Matrix4 ): Shape {

	const g = by ? geometry.clone().applyMatrix4( by ) : geometry, places = Float32Array.from( g.getAttribute( 'position' ).array ), faces = Float32Array.from( g.getAttribute( 'normal' ).array );
	return { places, faces, index: g.index ? Uint32Array.from( g.index.array ) : Uint32Array.from( { length: places.length / 3 }, ( _, k ) => k ) };

}

/** A three.js shape of its corners' places and its faces, seen as round; or with an edge at each of its faces, `edged`. */
export function solidOf( position: readonly number[], index: readonly number[], edged = false ): THREE.BufferGeometry {

	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( position, 3 ) );
	g.setIndex( new THREE.Uint32BufferAttribute( index, 1 ) );
	const own = edged ? g.toNonIndexed() : g;
	own.computeVertexNormals();
	return own;

}

/** Several of them as one. */
export function joined( shapes: readonly Shape[] ): Shape {

	const count = ( of: ( s: Shape ) => number ): number => shapes.reduce( ( n, s ) => n + of( s ), 0 ), out = { places: new Float32Array( count( ( s ) => s.places.length ) ), faces: new Float32Array( count( ( s ) => s.places.length ) ), index: new Uint32Array( count( ( s ) => s.index.length ) ) };
	let to = 0, first = 0;
	for ( const { places, faces, index } of shapes ) { out.places.set( places, to ); out.faces.set( faces, to ); out.index.set( index.map( ( k ) => k + to / 3 ), first ); to += places.length; first += index.length; }
	return out;

}
