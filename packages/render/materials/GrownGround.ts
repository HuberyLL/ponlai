// The material of grown rock, loose ground and stones: what their points hold, under their finest grain.
//
// The ground's own code ( ground/ ) gives every point its colour, roughness and wetness. What is finer than
// the points lie apart is a tile of grain ( ground/Grain.ts ) laid on from three sides: how light it is, and
// how it slopes, which turns the way the face looks. The tile holds the slopes themselves, so its smaller
// levels go level and a face far off stays as it is.
//
// Water that stands over a place is shown on the ground under it, as nothing stands between the two: the
// ground loses light by the way through the water, and the level surface over it mirrors the sky.
import * as THREE from 'three/webgpu';
import {
	Fn, If, attribute, cameraPosition, cameraViewMatrix, dFdx, dFdy, dot, exp, float, length, max, min, mix, normalWorldGeometry, normalize, positionWorld, pow, smoothstep, struct, texture, vec2, vec3, vec4,
	specularColor, specularColorBlended, specularF90,
} from 'three/tsl';
import { SurfaceLightingModel } from '../lighting/SurfaceLighting.ts';
import { writeMeter } from '../lighting/MeterLight.ts';
import { receiveScreenAO } from '../post/GTAO.ts';
import { receiveScreenShadow } from '../post/MeadowShadows.ts';
import { shared } from '../shared.ts';
import { pnoise } from './ProceduralTextures.ts';
import { DRY_F0, WATER_F0 } from './Wetness.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

/** Grain tiles, a layer each: height ( metres ), tone, and the slope along the tile's two sides; and how wide each is, metres. */
export interface GrainSheet { tiles: THREE.DataArrayTexture; sides: readonly number[] }

/** How high water stands: its level against `mean` and whether there is any, over the square from `x0`, `z0` on, `size` wide and deep, metres. */
export interface WaterMap { map: THREE.Texture; mean: number; x0: number; z0: number; size: readonly [ number, number ] }

export interface GrownOptions {
	sheet: GrainSheet;
	/** the grain of all of it; or of each of the surfaces that its `shares` attributes give the parts of, four to an attribute */
	grain: number | readonly number[];
	/** seen from above only: loose ground, which has no walls */
	level?: boolean;
	/** each copy holds how wet its place is, and up to which height, metres ( the attribute `lie` ) */
	lies?: boolean;
	water?: WaterMap | null;
}

/** what the pixel's lighting takes of it; `under` is how much of it stands under water */
const Look = struct( { colour: 'vec3', faces: 'vec3', rough: 'float', mirrors: 'float', under: 'float' } );

/** how rough a film of water is that lies on rough ground */
const FILM = 0.2;
/** what clear water over stones takes of the light in a metre, and what it sends back of itself */
const TAKES = [ 0.35, 0.09, 0.075 ] as const, SENDS = [ 0.004, 0.012, 0.0115 ] as const;

export function grownMaterial( name: string, { sheet, grain, level = false, lies = false, water = null }: GrownOptions ): THREE.MeshStandardNodeMaterial {

	const material = new THREE.MeshStandardNodeMaterial( { roughness: 0.9, metalness: 0 } );
	material.name = name;

	/** a tile from one side: ( tone, slope along u, slope along v ) */
	const side = ( layer: number, q: V2, x: V2, y: V2 ): V3 => {

		const s = 1 / sheet.sides[ layer ], t = texture( sheet.tiles, q.mul( s ) ).grad( x.mul( s ), y.mul( s ) ).depth( float( layer ) ) as unknown as V4;
		return t.yzw;

	};

	const look = Fn( () => {

		const p = positionWorld.toVar(), n = normalize( normalWorldGeometry ).toVar(), dx = vec3( 0 ).toVar(), dy = vec3( 0 ).toVar();
		// (assigned, so that they are taken here and not inside the branches that read them)
		dx.assign( dFdx( p ) );
		dy.assign( dFdy( p ) );
		const wide = max( length( dx.xz ), length( dy.xz ) ).toVar();
		const skin = attribute( 'skin', 'vec4' ) as unknown as V4, more = attribute( 'more', 'vec4' ) as unknown as V4;
		// the grain: its tone, and its slope as a direction in space
		const tone = float( 0 ).toVar(), slope = vec3( 0 ).toVar();
		const lay = ( layer: number, share: F ): void => {

			const above = side( layer, p.xz, dx.xz, dy.xz ).toVar();
			if ( level ) {

				tone.addAssign( above.x.mul( share ) );
				slope.addAssign( vec3( above.y, 0, above.z ).mul( share ) );
				return;

			}
			const w = pow( n.abs(), vec3( 4 ) ).toVar(), sum = w.x.add( w.y ).add( w.z );
			w.divAssign( sum );
			const east = side( layer, p.zy, dx.zy, dy.zy ).toVar(), south = side( layer, p.xy, dx.xy, dy.xy ).toVar();
			tone.addAssign( above.x.mul( w.y ).add( east.x.mul( w.x ) ).add( south.x.mul( w.z ) ).mul( share ) );
			slope.addAssign( vec3( above.y, 0, above.z ).mul( w.y ).add( vec3( 0, east.z, east.y ).mul( w.x ) ).add( vec3( south.y, south.z, 0 ).mul( w.z ) ).mul( share ) );

		};
		if ( typeof grain === 'number' ) lay( grain, float( 1 ) );
		else {

			const parts = Array.from( { length: Math.ceil( grain.length / 4 ) }, ( _, i ) => ( attribute( `shares${ i }`, 'vec4' ) as unknown as V4 ).toVar() );
			grain.forEach( ( layer, i ) => {

				const part = [ parts[ i >> 2 ].x, parts[ i >> 2 ].y, parts[ i >> 2 ].z, parts[ i >> 2 ].w ][ i & 3 ];
				If( part.greaterThan( 0.004 ), () => lay( layer, part ) );

			} );

		}
		const colour = skin.rgb.mul( skin.rgb ).mul( tone ).toVar(), rough = skin.a.toVar(), wet = more.x.toVar();
		if ( lies ) {

			// (a stone is as wet as its place up to the height the water reaches on it)
			const lie = attribute( 'lie', 'vec2' ) as unknown as V2, here = lie.x.mul( float( 1 ).sub( smoothstep( - 0.012, 0.012, p.y.sub( lie.y ) ) ) ).toVar();
			colour.mulAssign( float( 1 ).sub( min( here.div( 0.6 ), 1 ).mul( 0.5 ) ) );
			wet.assign( max( wet, here ) );

		}
		const film = smoothstep( 0.5, 0.95, wet ).toVar();
		rough.assign( mix( rough, float( FILM ), film.mul( 0.75 ) ) );
		const faces = normalize( n.sub( slope.sub( n.mul( dot( slope, n ) ) ).mul( film.mul( - 0.5 ).add( 1 ) ) ) ).toVar(), f0 = mix( float( DRY_F0 ), float( WATER_F0 ), film ).toVar(), under = float( 0 ).toVar();
		if ( water ) {

			const { map, mean, x0, z0, size } = water, here = texture( map, p.xz.sub( vec2( x0, z0 ) ).div( vec2( size[ 0 ], size[ 1 ] ) ) ).level( float( 0 ) ) as unknown as V4;
			const deep = here.x.div( max( here.y, 1e-3 ) ).add( mean ).sub( p.y ).toVar();
			under.assign( smoothstep( 0.0, 0.012, deep ).mul( smoothstep( 0.4, 0.6, here.y ) ) );
			If( under.greaterThan( 0 ), () => {

				const eye = normalize( cameraPosition.sub( p ) ).toVar(), down = max( eye.y, 0.12 ), way = deep.mul( float( 1 ).add( float( 1 ).div( down ) ) );
				// where the eye's ray meets the water, and the small waves there
				const q = p.xz.add( eye.xz.div( down ).mul( deep ) ), t = shared.time;
				// (none that is narrower than the picture can show: it would be a grain of bright and dark)
				const wave = ( s: number, a: number, v: number ) => pnoise( q.mul( s ).add( vec2( t.mul( v ), t.mul( v * 0.4 ) ) ), vec2( 4096 ) ).mul( a ).mul( float( 1 ).sub( smoothstep( 0.15, 0.45, wide.mul( s ) ) ) );
				const ripple = vec3( wave( 2.1, 0.022, 0.5 ).add( wave( 6.3, 0.016, 0.9 ) ), 1, wave( 2.7, 0.022, 0.6 ).add( wave( 7.9, 0.016, 1.1 ) ) );
				const left = exp( vec3( TAKES[ 0 ], TAKES[ 1 ], TAKES[ 2 ] ).mul( way ).negate() );
				colour.assign( mix( colour, colour.mul( 0.72 ).mul( left ).add( vec3( SENDS[ 0 ], SENDS[ 1 ], SENDS[ 2 ] ).mul( float( 1 ).sub( left ) ) ), under ) );
				faces.assign( normalize( mix( faces, normalize( ripple ), under ) ) );
				rough.assign( mix( rough, smoothstep( 0.05, 0.4, wide ).mul( 0.1 ).add( 0.05 ), under ) );
				f0.assign( mix( f0, float( WATER_F0 ), under ) );

			} );

		}
		return Look( { colour, faces, rough, mirrors: f0, under } as never );

	} )() as unknown as { toVar( name: string ): { get( key: string ): V3 & F } };
	const seen = look.toVar( 'grown' );
	material.colorNode = seen.get( 'colour' );
	material.roughnessNode = seen.get( 'rough' );
	material.normalNode = normalize( cameraViewMatrix.mul( vec4( seen.get( 'faces' ), 0 ) ).xyz );
	const own = material as unknown as { setupSpecular(): void; setupLightingModel(): THREE.LightingModel };
	own.setupSpecular = () => {

		specularColor.assign( vec3( seen.get( 'mirrors' ) ) );
		specularColorBlended.assign( vec3( seen.get( 'mirrors' ) ) );
		specularF90.assign( 1 );

	};
	own.setupLightingModel = () => new SurfaceLightingModel( { bands: 2, mirrors: seen.get( 'under' ) } );
	writeMeter( material );
	receiveScreenAO( material );
	receiveScreenShadow( material );
	return material;

}
