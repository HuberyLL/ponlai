import * as THREE from 'three/webgpu';
import { float, mix, mx_noise_float, positionGeometry, vertexColor } from 'three/tsl';
import { GroundBounceLightingModel, writeMeter, type LocalLightKind } from '../../render/index.ts';
import type { BuiltLamp, BuiltPiece, Vec3 } from './BuiltSolids.ts';
import type { HamletPlan } from './HamletPlan.ts';

// The test hamlet's mesh and its fire's stand-in light.
//
// The test hamlet's houses (HamletPlan.ts, which holds what it is for) as one mesh: every piece's
// faces with flat normals and its albedo in the vertex colours, under one rough material in the
// island's own light, as the game's stand-in props are drawn (game/view/Props.ts), its walls reading
// the ambient probes on their own side (render/lighting/AmbientSample.ts `sided`). It casts into
// the sun's map and stands in the world's group like the stones. The fire's place holds a warm
// local light by night until a fire stands there (`hamletFireLight`), whose bounce the ambient
// probes bake (`hamletLamp`).

// a box's corners in its own frame (signs), and its faces as quads of them, counter-clockwise from
// outside
const CORNERS = [ [ - 1, - 1, - 1 ], [ 1, - 1, - 1 ], [ 1, 1, - 1 ], [ - 1, 1, - 1 ], [ - 1, - 1, 1 ], [ 1, - 1, 1 ], [ 1, 1, 1 ], [ - 1, 1, 1 ] ];
const QUADS = [ [ 0, 3, 2, 1 ], [ 4, 5, 6, 7 ], [ 0, 4, 7, 3 ], [ 1, 2, 6, 5 ], [ 0, 1, 5, 4 ], [ 3, 7, 6, 2 ] ];
// a gable's corners (its triangle at either end) and faces, likewise
const GABLE = [ [ - 1, - 1, - 1 ], [ 1, - 1, - 1 ], [ 0, 1, - 1 ], [ - 1, - 1, 1 ], [ 1, - 1, 1 ], [ 0, 1, 1 ] ];
const GABLE_FACES = [ [ 0, 2, 1 ], [ 3, 4, 5 ], [ 0, 3, 5, 2 ], [ 1, 2, 5, 4 ], [ 0, 1, 4, 3 ] ];

function piecePoints( p: BuiltPiece ): Vec3[] {

	const signs = p.kind === 'box' ? CORNERS : GABLE;
	return signs.map( ( s ) => {

		const out: Vec3 = [ p.centre[ 0 ], p.centre[ 1 ], p.centre[ 2 ] ];
		for ( let k = 0; k < 3; k ++ ) for ( let c = 0; c < 3; c ++ ) out[ c ] += p.axes[ k ][ c ] * s[ k ] * p.half[ k ];
		return out;

	} );

}

/** The houses as one geometry: positions, flat normals, colours. */
export function hamletGeometry( plan: HamletPlan ): THREE.BufferGeometry {

	const position: number[] = [], normal: number[] = [], color: number[] = [];
	const tri = ( a: Vec3, b: Vec3, c: Vec3, albedo: Vec3 ) => {

		const ux = b[ 0 ] - a[ 0 ], uy = b[ 1 ] - a[ 1 ], uz = b[ 2 ] - a[ 2 ];
		const vx = c[ 0 ] - a[ 0 ], vy = c[ 1 ] - a[ 1 ], vz = c[ 2 ] - a[ 2 ];
		let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
		const l = Math.hypot( nx, ny, nz ) || 1;
		nx /= l; ny /= l; nz /= l;
		for ( const v of [ a, b, c ] ) { position.push( ...v ); normal.push( nx, ny, nz ); color.push( ...albedo ); }

	};
	for ( const p of plan.pieces ) {

		const pts = piecePoints( p );
		// a left-handed frame turns the faces inside out: wind them the other way
		const [ x, y, z ] = p.axes;
		const det = x[ 0 ] * ( y[ 1 ] * z[ 2 ] - y[ 2 ] * z[ 1 ] ) - x[ 1 ] * ( y[ 0 ] * z[ 2 ] - y[ 2 ] * z[ 0 ] ) + x[ 2 ] * ( y[ 0 ] * z[ 1 ] - y[ 1 ] * z[ 0 ] );
		for ( const face of p.kind === 'box' ? QUADS : GABLE_FACES ) {

			const f = det < 0 ? [ ...face ].reverse() : face;
			for ( let k = 1; k + 1 < f.length; k ++ ) tri( pts[ f[ 0 ] ], pts[ f[ k ] ], pts[ f[ k + 1 ] ], p.albedo );

		}

	}
	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( position, 3 ) );
	g.setAttribute( 'normal', new THREE.Float32BufferAttribute( normal, 3 ) );
	g.setAttribute( 'color', new THREE.Float32BufferAttribute( color, 3 ) );
	g.computeBoundingBox();
	g.computeBoundingSphere();
	g.name = 'hamlet';
	return g;

}

/** The houses' mesh: rough and matte, a plank-scale grain over the vertex colours. */
export function hamletMesh( plan: HamletPlan ): THREE.Mesh {

	const material = new THREE.MeshStandardNodeMaterial( { roughness: 0.9, metalness: 0 } );
	const grain = mx_noise_float( positionGeometry.mul( 7 ) ).mul( 0.5 ).add( 0.5 );
	material.colorNode = vertexColor().rgb.mul( mix( float( 0.9 ), float( 1.08 ), grain ) );
	material.name = 'hamlet';
	( material as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = () => new GroundBounceLightingModel( { bands: 2, sided: true } );
	writeMeter( material );
	const mesh = new THREE.Mesh( hamletGeometry( plan ), material );
	mesh.name = 'hamlet';
	mesh.castShadow = true;
	mesh.receiveShadow = true;
	return mesh;

}

// the stand-in fire's light: a low warm source (a wood fire's colour, near 1,900 K) and its reach;
// its intensity is what a clear night shows (scaled, as the yunpeng's light is, by 2 to minus the
// exposure's night lift: world/Yunpeng.ts), set by eye, not a fire's physical light: the ground
// 2 m off reads lit without clipping
const FIRE = { height: 0.6, intensity: [ 0.02, 0.01, 0.0037 ] as Vec3, range: 14 };

/** The fire's place as a lamp that stands still, for the ambient probes' bake of its bounce
 * (BuiltProbes.ts); `nightLift` the exposure's night lift in stops (look/ExposureLook.ts). */
export function hamletLamp( plan: HamletPlan, nightLift: number ): BuiltLamp {

	return {
		position: [ plan.fire[ 0 ], plan.fire[ 1 ] + FIRE.height, plan.fire[ 2 ] ],
		intensity: FIRE.intensity.map( ( c ) => c * 2 ** - nightLift ) as Vec3,
		range: FIRE.range,
	};

}

/** The same lamp as a local light, until a fire stands there. */
export function hamletFireLight( lamp: BuiltLamp ): LocalLightKind {

	const source = { position: new THREE.Vector3( ...lamp.position ), intensity: new THREE.Vector3( ...lamp.intensity ), range: lamp.range };
	return { name: 'hamlet fire', cost: 'none', testMode: 'stateless', sources: () => [ source ] };

}
