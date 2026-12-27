import * as THREE from 'three/webgpu';
import { Fn, normalGeometry, normalLocal, positionGeometry } from 'three/tsl';
import { PLANT_PART, PlantInstances, SurfaceLightingModel, receiveScreenAO, writeMeter, type PlantInstance, type VegetationKind } from '../../render/index.ts';
import type { CulmSite } from './bamboo/Place.ts';
import type { PalmSite } from './palm/Place.ts';
import { PINES } from './pine/Place.ts';
import { PALMS } from './palm/Place.ts';
import { PLACED, type AnyThing, type ThingFoot, type ThingSite, type ThingSites } from './Placed.ts';

// The island's things as drawn: a plain shape for each, a stem and a crown in one colour.
//
// The other half of a thing (things/Placed.ts has the first, and what a thing is). The shapes stand for
// the plants the game's rules count, at their places and sizes, so they can be told apart, pointed at
// and cut, until the new world takes the first island's place. `buildThings` builds every thing and
// keeps it by the thing's name, where the resources' amounts (world/ResourceView.ts) and the pointer
// (world/ResourceHighlight.ts) find it. They do not move in the wind.

export interface BuiltThing {
	/** its instances, in its sites' order */
	plants: PlantInstances;
	/** what the render pipeline draws */
	kinds: ( VegetationKind & { root: THREE.Object3D } )[];
	/** its crown as the pointer meets it: at shares of the stem's height, how far it reaches out from
	 * the axis, a share of the plant's reach (world/ResourceHighlight.ts) */
	outline: Outline;
}
export type Outline = readonly ( readonly [ share: number, reach: number ] )[];

/** A thing's shape at scale 1 (m): the stem's height and radius, how far the crown reaches out from it,
 * the share of the height it begins at, and its outline from there to the top; colours linear. */
interface Shape { height: number; stem: number; reach: number; from: number; crown: 'cone' | 'ball'; bark: number; leaf: number }

const BARK = 0x6b4a32;
const PLAIN: Shape = { height: 1, stem: 0.03, reach: 0.6, from: 0, crown: 'ball', bark: BARK, leaf: 0x4f7a3a };
const SHAPES: Readonly<Record<string, Shape>> = {
	bamboo: { height: 7.2, stem: 0.04, reach: 0.7, from: 0.45, crown: 'ball', bark: 0x6f8a3c, leaf: 0x7f9f45 },
	pine: { height: PINES.height, stem: 0.22, reach: PINES.reach, from: 0.15, crown: 'cone', bark: BARK, leaf: 0x2f5a3a },
	palm: { height: 10, stem: 0.15, reach: PALMS.reach * 0.6, from: 0.85, crown: 'ball', bark: 0x8a765a, leaf: 0x5c8a3c },
	broadleaf: { height: 12.5, stem: 0.3, reach: 5, from: 0.3, crown: 'ball', bark: BARK, leaf: 0x3f6f35 },
	shrub: { height: 1.6, stem: 0.05, reach: 1.1, from: 0.05, crown: 'ball', bark: BARK, leaf: 0x5f7a35 },
	banana: { height: 3, stem: 0.12, reach: 1.4, from: 0.35, crown: 'ball', bark: 0x7a8a4a, leaf: 0x77a040 },
};

/** a crown's widest place, as a share of the way up it: a cone's its foot, a ball's its middle */
const OUTLINES = { cone: [ [ 0, 1 ], [ 1, 0 ] ], ball: [ [ 0, 0.1 ], [ 0.25, 0.85 ], [ 0.5, 1 ], [ 0.75, 0.85 ], [ 1, 0.1 ] ] } as const;
const SIDES = 7;

const outlineOf = ( { from, crown }: Shape ): Outline => [ [ 0, 0 ], ...OUTLINES[ crown ].map( ( [ up, out ] ): [ number, number ] => [ from + up * ( 1 - from ), out ] ) ];

// the stem and the crown, both surfaces round the axis: the vertices hang from their share of the
// height (`plantPart`), so a stem that leans or bows takes the crown with it ring by ring
function geometryOf( shape: Shape ): THREE.BufferGeometry {

	const H = shape.height;
	const lathe = ( rings: readonly ( readonly [ number, number ] )[] ) => new THREE.LatheGeometry( rings.map( ( [ s, r ] ) => new THREE.Vector2( r, s * H ) ), SIDES ).toNonIndexed();
	const parts = [ [ lathe( [ [ 0, shape.stem ], [ Math.max( shape.from, 0.1 ) + 0.05, shape.stem ] ] ), shape.bark, 1 ], [ lathe( outlineOf( shape ).slice( 1 ).map( ( [ s, out ] ) => [ s, out * shape.reach ] as const ) ), shape.leaf, 0 ] ] as const;
	const position: number[] = [], normal: number[] = [], color: number[] = [], part: number[] = [];
	for ( const [ g, hex, tube ] of parts ) {

		const c = new THREE.Color( hex ), p = g.attributes.position, n = g.attributes.normal;
		for ( let i = 0; i < p.count; i ++ ) {

			position.push( p.getX( i ), p.getY( i ), p.getZ( i ) );
			normal.push( n.getX( i ), n.getY( i ), n.getZ( i ) );
			color.push( c.r, c.g, c.b );
			part.push( p.getY( i ) / H, tube );

		}

	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute( 'position', new THREE.Float32BufferAttribute( position, 3 ) );
	geometry.setAttribute( 'normal', new THREE.Float32BufferAttribute( normal, 3 ) );
	geometry.setAttribute( 'color', new THREE.Float32BufferAttribute( color, 3 ) );
	geometry.setAttribute( PLANT_PART, new THREE.Float32BufferAttribute( part, 2 ) );
	return geometry;

}

function materialOf( plants: PlantInstances ): THREE.Material {

	const material = new THREE.MeshStandardNodeMaterial( { vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide } ), vertex = plants.vertex();
	material.name = 'plain plant';
	const placed = vertex.place( positionGeometry ), normal = vertex.normal( normalGeometry );
	material.positionNode = Fn( () => {

		normalLocal.assign( normal );
		return placed;

	} )();
	( material as unknown as { setupLightingModel: () => THREE.LightingModel } ).setupLightingModel = () => new SurfaceLightingModel();
	receiveScreenAO( material );
	writeMeter( material );
	return material;

}

// where a thing's own numbers say more than its scale
const NUMBERS: Readonly<Record<string, ( site: never, shape: Shape ) => Partial<PlantInstance>>> = {
	bamboo: ( { height, outX, outZ, lean, bow }: CulmSite, shape ) => ( { height, scale: height / shape.height, yaw: Math.atan2( outZ, outX ), lean, bow } ),
	palm: ( { height, lean }: PalmSite, shape ) => ( { height, scale: height / shape.height, lean: Math.atan( lean ) } ),
};

function instance( name: string, shape: Shape, site: ThingFoot ): PlantInstance {

	const { x, y, z } = site, { scale = 1, yaw = 0 } = site as Partial<ThingSite>;
	return {
		prototype: 0, x, y, z, yaw, height: shape.height * scale, scale, girth: scale, limb: scale,
		lean: 0, bow: 0, load: 0, width: 2 * shape.stem * scale, reach: shape.reach * scale, look: [ 0, 0, 0, 0 ],
		...NUMBERS[ name ]?.( site as never, shape ),
	};

}

function build( { name }: AnyThing, sites: readonly ThingFoot[] ): BuiltThing {

	const shape = SHAPES[ name ] ?? PLAIN;
	let material: THREE.Material | null = null;
	const plants = new PlantInstances( {
		name, parts: [ name ], plants: sites.map( ( site ) => instance( name, shape, site ) ),
		draws: [ { part: 0, prototype: 0, level: 0, fade: 0, band: [ 0, Infinity ], geometry: geometryOf( shape ) } ],
		material: ( _draw, instances ) => material ??= materialOf( instances ),
	} );
	return { plants, outline: outlineOf( shape ), kinds: [ { name, root: plants.roots[ 0 ], prepass: false, shadowFilter: 'ordinary', sunCaster: true, rainBake: true, cost: 'none', testMode: 'stateless' } ] };

}

/** Every thing at its sites, by its name, in the order the scene draws them. */
export function buildThings( sites: ThingSites ): Record<string, BuiltThing> {

	return Object.fromEntries( PLACED.map( ( thing ) => [ thing.name, build( thing, sites[ thing.name ] ?? [] ) ] ) );

}
