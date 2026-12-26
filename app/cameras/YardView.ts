// What the yard (yard.ts) looks like: its shapes as meshes, and the ones that open where a view sees
// through them.
//
// Every surface carries thin lines a metre apart, so how the view moves over it can be read. A wall that
// stands between the camera and its subject fades down to a stub, as a cut-away house in a game does, and
// a roof or a crown fades away; their shadows stay, so the light on the ground does not change with the
// view.
import * as THREE from 'three/webgpu';
import { abs, float, fract, fwidth, max, min, mix, normalWorld, positionWorld, screenCoordinate, smoothstep, uniform, vec2, vec3 } from 'three/tsl';
import { surface, type Triple } from '../scenes/TestScene.ts';
import { BUILT, LEAVES, type Vec3 } from '../../packages/camera/index.ts';
import { CROWNS, LEVEL, REACH, ROCK, SOLIDS, groundHeight, rock, type Solid } from './yard.ts';

/** linear colours */
const COLOURS: Record<string, Triple> = {
	ground: [ 0.16, 0.19, 0.09 ], rock: [ 0.2, 0.19, 0.17 ], wall: [ 0.42, 0.36, 0.27 ], roof: [ 0.3, 0.12, 0.07 ], post: [ 0.22, 0.13, 0.07 ], beam: [ 0.22, 0.13, 0.07 ],
	step: [ 0.34, 0.32, 0.29 ], terrace: [ 0.34, 0.32, 0.29 ], trunk: [ 0.13, 0.09, 0.06 ], crown: [ 0.07, 0.15, 0.04 ],
};
// what is left of a wall that opens (m), and how long it takes to fade (s)
const STUB = 0.5, FADE = 0.12;

// `whole`: 1 as it is, 0 gone; between, that share of its pixels
function lined( name: string, colour: Triple, whole?: THREE.UniformNode<'float', number> ): THREE.MeshStandardNodeMaterial {

	const material = surface( name, colour ), p = positionWorld, n = abs( normalWorld );
	const line = ( v: THREE.Node<'float'>, facing: THREE.Node<'float'> ) => {

		const w = max( fwidth( v ), 1e-5 ), d = abs( fract( v.sub( 0.5 ) ).sub( 0.5 ) ).div( w );
		// (left out on the faces that lie in its plane, and where the lines would crowd)
		return float( 1 ).sub( min( d.div( 1.2 ), 1 ) ).mul( float( 1 ).sub( smoothstep( 0.6, 0.9, facing ) ) ).mul( float( 1 ).sub( smoothstep( 0.12, 0.4, w ) ) );

	};
	const lines = max( max( line( p.x, n.x ), line( p.y, n.y ) ), line( p.z, n.z ) );
	const base = vec3( ...colour );
	material.colorNode = mix( base, base.mul( 0.45 ), lines );
	if ( whole ) {

		// (interleaved gradient noise: J. Jimenez, 2014)
		const noise = fract( fract( screenCoordinate.xy.dot( vec2( 0.06711056, 0.00583715 ) ) ).mul( 52.9829189 ) );
		material.maskNode = noise.lessThan( whole );

	}
	return material;

}

// The ground: a grid a metre fine over the yard, its rows farther and farther apart outside it.
function ground(): THREE.Mesh {

	const inside = REACH, outside = 14, n = 2 * ( inside + outside ), at = ( i: number ) => {

		const k = i - n / 2, a = Math.abs( k );
		return Math.sign( k ) * ( a <= inside ? a : inside * 1.6 ** ( a - inside ) );

	};
	const position: number[] = [], normal: number[] = [], index: number[] = [];
	for ( let j = 0; j <= n; j ++ ) for ( let i = 0; i <= n; i ++ ) {

		const x = at( i ), z = at( j ), far = Math.max( Math.abs( x ), Math.abs( z ) ) > inside, h = far ? LEVEL : groundHeight( x, z ), e = 0.05;
		position.push( x, h, z );
		const v = far ? new THREE.Vector3( 0, 1, 0 ) : new THREE.Vector3( groundHeight( x - e, z ) - groundHeight( x + e, z ), 2 * e, groundHeight( x, z - e ) - groundHeight( x, z + e ) ).normalize();
		normal.push( v.x, v.y, v.z );
		if ( i < n && j < n ) {

			const a = j * ( n + 1 ) + i;
			index.push( a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2 );

		}

	}
	return new THREE.Mesh( geometryOf( position, normal, index ), lined( 'yard ground', COLOURS.ground ) );

}

function geometryOf( position: number[], normal: number[], index: number[] ): THREE.BufferGeometry {

	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( position, 3 ) );
	g.setAttribute( 'normal', new THREE.Float32BufferAttribute( normal, 3 ) );
	g.setIndex( new THREE.Uint32BufferAttribute( index, 1 ) );
	return g;

}

// The rock's surface: one vertex in each cell that it passes through, in the middle of where it crosses
// the cell's edges (surface nets: S. Gibson, 1998).
function rockMesh( cell = 0.4 ): THREE.Mesh {

	const { low, high } = ROCK, nx = Math.ceil( ( high.x - low.x ) / cell ), ny = Math.ceil( ( high.y - low.y ) / cell ), nz = Math.ceil( ( high.z - low.z ) / cell );
	const place = ( i: number, j: number, k: number ): Vec3 => ( { x: low.x + i * cell, y: low.y + j * cell, z: low.z + k * cell } );
	const id = ( i: number, j: number, k: number ) => ( k * ( ny + 1 ) + j ) * ( nx + 1 ) + i, values = new Float32Array( ( nx + 1 ) * ( ny + 1 ) * ( nz + 1 ) ), cells = new Int32Array( values.length ).fill( - 1 );
	for ( let k = 0; k <= nz; k ++ ) for ( let j = 0; j <= ny; j ++ ) for ( let i = 0; i <= nx; i ++ ) values[ id( i, j, k ) ] = rock( place( i, j, k ) );
	const position: number[] = [], normal: number[] = [], index: number[] = [];
	for ( let k = 0; k < nz; k ++ ) for ( let j = 0; j < ny; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		let count = 0, x = 0, y = 0, z = 0;
		for ( let a = 0; a < 8; a ++ ) for ( const b of [ a | 1, a | 2, a | 4 ] ) {

			if ( b === a ) continue;
			const va = values[ id( i + ( a & 1 ), j + ( a >> 1 & 1 ), k + ( a >> 2 ) ) ], vb = values[ id( i + ( b & 1 ), j + ( b >> 1 & 1 ), k + ( b >> 2 ) ) ];
			if ( va < 0 === vb < 0 ) continue;
			const t = va / ( va - vb );
			x += ( a & 1 ) + ( ( b & 1 ) - ( a & 1 ) ) * t;
			y += ( a >> 1 & 1 ) + ( ( b >> 1 & 1 ) - ( a >> 1 & 1 ) ) * t;
			z += ( a >> 2 ) + ( ( b >> 2 ) - ( a >> 2 ) ) * t;
			count ++;

		}
		if ( ! count ) continue;
		cells[ id( i, j, k ) ] = position.length / 3;
		const p = place( i + x / count, j + y / count, k + z / count ), e = 0.05;
		const v = new THREE.Vector3( rock( { ...p, x: p.x + e } ) - rock( { ...p, x: p.x - e } ), rock( { ...p, y: p.y + e } ) - rock( { ...p, y: p.y - e } ), rock( { ...p, z: p.z + e } ) - rock( { ...p, z: p.z - e } ) ).normalize();
		position.push( p.x, p.y, p.z );
		normal.push( v.x, v.y, v.z );

	}
	// a face for each edge the surface crosses, between the four cells round it
	const quad = ( a: number, b: number, c: number, d: number, flip: boolean ) => {

		if ( Math.min( a, b, c, d ) >= 0 ) index.push( ...( flip ? [ a, c, b, a, d, c ] : [ a, b, c, a, c, d ] ) );

	};
	for ( let k = 1; k < nz; k ++ ) for ( let j = 1; j < ny; j ++ ) for ( let i = 1; i < nx; i ++ ) {

		const v = values[ id( i, j, k ) ] < 0;
		if ( v !== values[ id( i + 1, j, k ) ] < 0 ) quad( cells[ id( i, j - 1, k - 1 ) ], cells[ id( i, j, k - 1 ) ], cells[ id( i, j, k ) ], cells[ id( i, j - 1, k ) ], ! v );
		if ( v !== values[ id( i, j + 1, k ) ] < 0 ) quad( cells[ id( i - 1, j, k - 1 ) ], cells[ id( i - 1, j, k ) ], cells[ id( i, j, k ) ], cells[ id( i, j, k - 1 ) ], ! v );
		if ( v !== values[ id( i, j, k + 1 ) ] < 0 ) quad( cells[ id( i - 1, j - 1, k ) ], cells[ id( i, j - 1, k ) ], cells[ id( i, j, k ) ], cells[ id( i - 1, j, k ) ], ! v );

	}
	return new THREE.Mesh( geometryOf( position, normal, index ), lined( 'yard rock', COLOURS.rock ) );

}

function shapeOf( s: Solid ): THREE.BufferGeometry {

	if ( s.kind === 'box' ) return new THREE.BoxGeometry( s.size.x, s.size.y, s.size.z );
	if ( s.kind === 'post' ) return new THREE.CylinderGeometry( s.radius, s.radius, s.height, 20 ).translate( 0, s.height / 2, 0 );
	return new THREE.IcosahedronGeometry( s.radius, 4 );

}

// a solid that a view may see through
interface Opening { solid: Solid; kind: number; mesh: THREE.Mesh; whole: THREE.UniformNode<'float', number> }

export class YardView {

	readonly group = new THREE.Group();
	private readonly openings: Opening[] = [];

	constructor() {

		this.group.name = 'yard';
		this.add( ground(), false );
		this.add( rockMesh() );
		const plain = new Map<string, THREE.Material>();
		for ( const s of [ ...SOLIDS, ...CROWNS ] ) {

			const opens = s.of === 'wall' || s.of === 'roof' || s.of === 'beam' || s.of === 'crown', place = ( mesh: THREE.Mesh ) => {

				mesh.position.set( s.at.x, s.at.y, s.at.z );
				mesh.rotation.y = s.kind === 'box' ? s.turn : 0;
				this.add( mesh );

			};
			if ( ! plain.has( s.of ) ) plain.set( s.of, lined( `yard ${ s.of }`, COLOURS[ s.of ] ) );
			if ( ! opens ) { place( new THREE.Mesh( shapeOf( s ), plain.get( s.of ) ) ); continue; }
			const whole = uniform( 1 ), mesh = new THREE.Mesh( shapeOf( s ), lined( `yard ${ s.of } opening`, COLOURS[ s.of ], whole ) );
			place( mesh );
			this.openings.push( { solid: s, kind: s.of === 'crown' ? LEAVES : BUILT, mesh, whole } );
			if ( s.kind !== 'box' || s.of !== 'wall' || s.at.y - s.size.y / 2 > LEVEL ) continue;
			// (a hair inside the wall, so the two do not fight for the same pixels)
			const stub = new THREE.Mesh( new THREE.BoxGeometry( s.size.x - 0.01, s.size.y, s.size.z - 0.01 ), plain.get( s.of ) ), height = Math.min( LEVEL + STUB - ( s.at.y - s.size.y / 2 ), s.size.y );
			place( stub );
			stub.scale.y = height / s.size.y;
			stub.position.y = s.at.y - s.size.y / 2 + height / 2 - 0.005;

		}
		this.group.updateMatrixWorld( true );

	}

	private add( mesh: THREE.Mesh, casts = true ): void {

		mesh.castShadow = casts;
		mesh.receiveShadow = true;
		this.group.add( mesh );

	}

	/** Opens what stands between the camera and what it looks at, of the kinds it sees through. */
	open( from: Readonly<Vec3>, to: Readonly<Vec3>, through: number, dt: number ): void {

		for ( const { solid, kind, mesh, whole } of this.openings ) {

			const goal = through & kind && between( solid, from, to ) ? 0 : 1, way = goal - whole.value;
			whole.value = Math.abs( way ) < 0.01 ? goal : whole.value + way * ( 1 - Math.exp( - dt / FADE ) );
			mesh.visible = whole.value > 0;

		}

	}

	/** Has everything as it will be at rest. */
	settle( from: Readonly<Vec3>, to: Readonly<Vec3>, through: number ): void { this.open( from, to, through, 1e3 ); }

}

// how near the line of sight a thing may come before it opens (m)
const CLEAR = 0.7;

function between( s: Solid, from: Readonly<Vec3>, to: Readonly<Vec3> ): boolean {

	// the line in the solid's own axes, against its box grown by CLEAR (the slab test)
	const turn = s.kind === 'box' ? s.turn : 0, c = Math.cos( turn ), i = Math.sin( turn ), own = ( p: Readonly<Vec3> ) => {

		const x = p.x - s.at.x, z = p.z - s.at.z;
		return [ x * c - z * i, p.y - s.at.y - ( s.kind === 'post' ? s.height / 2 : 0 ), x * i + z * c ];

	};
	const half = s.kind === 'box' ? [ s.size.x / 2, s.size.y / 2, s.size.z / 2 ] : s.kind === 'post' ? [ s.radius, s.height / 2, s.radius ] : [ s.radius, s.radius, s.radius ];
	const a = own( from ), b = own( to );
	let enter = 0, leave = 1;
	for ( let k = 0; k < 3; k ++ ) {

		const d = b[ k ] - a[ k ], h = half[ k ] + CLEAR;
		if ( Math.abs( d ) < 1e-9 ) { if ( Math.abs( a[ k ] ) > h ) return false; continue; }
		const t0 = ( - Math.sign( d ) * h - a[ k ] ) / d, t1 = ( Math.sign( d ) * h - a[ k ] ) / d;
		enter = Math.max( enter, t0 );
		leave = Math.min( leave, t1 );

	}
	return enter < leave && enter < 1;

}
