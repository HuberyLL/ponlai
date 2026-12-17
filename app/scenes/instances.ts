// A stand of instanced plants (vegetation/PlantInstances.ts), each at a size a handle sets.
//
// A stand of plants drawn as instances of two prototypes at two levels, culled on the GPU
// (vegetation/PlantInstances.ts), on level grey ground: the path every authored plant takes, with
// none of the island's art. Each plant stands at a size of its own (PlantInstances.ts `resize`):
// `__PONLAI__.scenePage.resize( { <plant>: <size> } )` sets sizes on the running page (0 hides a
// plant, 1 is as built; a plant not listed keeps its size), and `__PONLAI__.rebuild()` builds the
// stand again from scratch at the sizes last set, as a load at those sizes builds it. So a resize on
// the run and a rebuild can be compared byte for byte: the plants, their shadows on the ground, the
// culled draws and the rain's collision map (the haze's cover) follow the sizes in place.
//
// The layout (m): a grid of COLUMNS x ROWS plants round the origin, SPACING apart, the prototypes
// alternating, each turned by a fixed angle of its own; the views look from the north-west, down
// over the stand, toward the noon sun, so each plant's shadow falls toward them by day.
// The prototype: CARDS upright cards crossed about the stem's axis, each a disc cut from its uv
// (no texture), hanging from the foot (`plantPart` 0, off the tube), so a plant scales about its
// foot; still in the wind.
import * as THREE from 'three/webgpu';
import { float, length, uv, vec2, vec3, vec4 } from 'three/tsl';
import { PLANT_PART, PlantInstances, levelDraws, placeVertex, vegetationMaterial, type PlantInstance, type RenderParts, type Shared, shared } from '../../packages/render/index.ts';
import type { SceneReading, TestScene } from './TestScene.ts';
import { groundDisc, surface } from './TestScene.ts';

const GROUND = 2, GREY = 0.18;
const COLUMNS = 4, ROWS = 3, SPACING = 3;
// each prototype's height and width (m), and the cards crossed about its axis
const PROTOTYPES = [ { height: 2.4, width: 1.6 }, { height: 1.6, width: 2 } ] as const;
const CARDS = 3;
// a plant's stem width for its level switch (m)
const STEM = 0.12;

// the sizes last set (`resize`), which a rebuild builds the stand at
const sizes = new Map<number, number>();

// a prototype's cards: upright quads crossed about the axis, the near level CARDS of them, the far
// one half as many, wider
function prototypeGeometry( k: number, cards: number ): THREE.BufferGeometry {

	const { height, width } = PROTOTYPES[ k ];
	const positions: number[] = [], normals: number[] = [], uvs: number[] = [], parts: number[] = [], index: number[] = [];
	for ( let c = 0; c < cards; c ++ ) {

		const a = c / cards * Math.PI, ax = Math.cos( a ), az = Math.sin( a ), base = positions.length / 3;
		for ( const [ u, v ] of [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 1 ] ] ) {

			positions.push( ( u - 0.5 ) * width * ax, v * height, ( u - 0.5 ) * width * az );
			normals.push( 0, 1, 0 );
			uvs.push( u, v );
			// hung from the foot, off the tube: the card scales about the plant's foot
			parts.push( 0, 0 );

		}
		index.push( base, base + 1, base + 2, base, base + 2, base + 3 );

	}
	const geometry = new THREE.BufferGeometry();
	geometry.name = `instanced plant ${ k }`;
	geometry.setAttribute( 'position', new THREE.Float32BufferAttribute( positions, 3 ) );
	geometry.setAttribute( 'normal', new THREE.Float32BufferAttribute( normals, 3 ) );
	geometry.setAttribute( 'uv', new THREE.Float32BufferAttribute( uvs, 2 ) );
	geometry.setAttribute( PLANT_PART, new THREE.Float32BufferAttribute( parts, 2 ) );
	// no sway, no flutter (placeVertex reads it)
	geometry.setAttribute( 'leafSway', new THREE.Float32BufferAttribute( new Float32Array( positions.length / 3 * 4 ), 4 ) );
	geometry.setIndex( new THREE.Uint32BufferAttribute( index, 1 ) );
	return geometry;

}

// the stand's plants, row by row
function plants(): PlantInstance[] {

	const out: PlantInstance[] = [];
	for ( let j = 0; j < ROWS; j ++ ) for ( let i = 0; i < COLUMNS; i ++ ) {

		const k = ( i + j ) % PROTOTYPES.length, n = out.length;
		out.push( {
			prototype: k, x: ( i - ( COLUMNS - 1 ) / 2 ) * SPACING, y: GROUND, z: ( j - ( ROWS - 1 ) / 2 ) * SPACING, yaw: n * 0.7,
			height: PROTOTYPES[ k ].height, scale: 1, girth: 1, limb: 1, lean: 0, bow: 0, load: 0,
			width: STEM, reach: PROTOTYPES[ k ].width / 2, look: [ 0, 0, 0, 0 ],
		} );

	}
	return out;

}

// the stand at the sizes last set, its material the vegetation's leaf, cut to a disc, stippled across
// the level switch
function stand( uniforms: Shared ): PlantInstances {

	const draws = PROTOTYPES.flatMap( ( _, k ) => levelDraws( 0, k, prototypeGeometry( k, CARDS ), prototypeGeometry( k, Math.ceil( CARDS / 2 ) ), false ) );
	const list = plants();
	return new PlantInstances( {
		name: 'Instanced', parts: [ 'instanced plants' ], draws, plants: list,
		sizes: list.map( ( _, i ) => sizes.get( i ) ?? 1 ),
		material: ( _draw, kind ) => {

			const place = placeVertex( kind.vertex() );
			const material = vegetationMaterial( uniforms, {
				family: 'leaf', name: 'instanced plant', roughness: 0.75,
				cutout: float( 1 ).sub( length( uv().sub( vec2( 0.5, 0.5 ) ).mul( 2 ) ) ).mul( 4 ),
				wet: { tint: 0.75, roughness: 0.25 },
				color: ( tint ) => vec4( vec3( 0.1, 0.16, 0.06 ).mul( tint ), 1 ),
				rest: place.position,
				displacement: () => place.position,
				beforePosition: place.before,
				light: { scale: float( 1 ), translucency: 0.5 },
			} );
			kind.useStipple( material );
			return material;

		},
	} );

}

const readings: SceneReading[] = [
	{ name: 'stand-near', at: [ 0, GROUND + 1, - SPACING ], size: 0.03 },
	{ name: 'ground-open', at: [ 0, GROUND, - 12 ], size: 0.02 },
];

export const instances: TestScene = {
	name: 'instances',
	about: 'plants drawn as instances of two prototypes, culled on the GPU, each at a size set on the running page: the plants and their shadows follow',
	ground: { kind: 'land', height: GROUND, albedo: [ GREY, GREY, GREY ] },
	build( render: RenderParts ) {

		const ground = groundDisc( GROUND, surface( 'ground', [ GREY, GREY, GREY ] ) );
		const kind = stand( shared );
		return {
			objects: [ ground ],
			casters: null,
			plants: [ {
				name: 'instanced', root: kind.roots[ 0 ],
				prepass: true, shadowFilter: 'vegetation', sunCaster: true, rainBake: true, mirrored: true,
				cost: 'none', testMode: 'stateless',
			} ],
			handles: {
				// sets the sizes of the plants listed (their places in the stand, row by row), the rest as
				// they were; true when any changed
				resize: ( given: Record<string, number> ) => {

					const list = Object.entries( given ).map( ( [ i, size ] ) => [ Number( i ), size ] as const );
					for ( const [ i, size ] of list ) sizes.set( i, size );
					if ( ! kind.resize( list ) ) return false;
					render.invalidateSunShadow();
					render.pipeline.air.invalidate();
					render.rain!.rebakeCollision( render.renderer );
					return true;

				},
				sizes: () => Object.fromEntries( sizes ),
			},
		};

	},
	views: [
		// the stand from the north-west, above it
		{ name: 'front', eye: [ - 4, GROUND + 7, - 18 ], target: [ 0, GROUND + 0.6, 0 ], fov: 40 },
	],
	times: [
		{ name: 'clear-noon', query: 'weather=clear&preset=noon' },
		{ name: 'clear-low-sun', query: 'weather=clear&hour=17' },
	],
	readings,
};
