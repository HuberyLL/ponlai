import * as THREE from 'three/webgpu';
import { QUALITY, DEFAULT_QUALITY } from '../../Quality.ts';
import { gpuTexture } from '../../three/Backend.ts';
import type { FrameGraph } from '../graph/FrameGraph.ts';
import { jitter } from '../Jitter.ts';
import { Fn, clamp, float, globalId, ivec2, textureLoad, textureStore, uniform, uvec4, vec4 } from './Tsl.ts';
import type { N } from './Core.ts';
import { Fsr3Upscaler, type Fsr3GraphInputs } from './Fsr3Upscaler.ts';
import { FsrRcasCon, FsrRcasF } from './Fsr1Rcas.ts';

// FSR 3 for a picture that no frame graph draws: the same upscaler as the game's (Fsr3Upscaler.ts), with
// its settings and its sharpening, its passes run one after another.
//
// Whoever draws the picture asks `begin` how far to shift it, writes what each of its pixels shows into
// `inputs`, and calls `run`; `output` then holds it at its full size. It never rests: each picture is one
// more of a running sequence. The colours are to be handed over about as bright as they are shown (a grey
// card near 0.18), since FSR weighs its samples by what the eye will see of them.

interface View { eye: readonly number[]; target: readonly number[]; /** the vertical angle, degrees */ fov: number; near: number }
interface Size { width: number; height: number }
interface Step { when?: () => boolean; run?: () => void }

/** So far off, at least, lies what FSR takes for the sky, metres (Fsr3Upscaler.ts `LoadInputDepth`). */
const FAR = 9e4;

export class Alone {

	/** The GPU's own textures, for the picture's drawing to write: its colour; how far off each pixel's surface lies along the view, below 0 (the sky under -9e4); how far it has moved since the last picture, in halves of the picture, x right and y up, the shift left out (alpha: how little the last pictures tell of it). */
	inputs!: { colour: object; depth: object; moved: object };
	/** the picture at its full size: rgba16float. It and `inputs` are others after `resize` */
	output!: object;
	private readonly fsr: Fsr3Upscaler;
	private readonly camera: THREE.PerspectiveCamera;
	private readonly steps: Step[] = [];
	private readonly sharpen: THREE.ComputeNode;
	private readonly own: { colour: THREE.StorageTexture; depth: THREE.StorageTexture; moved: THREE.StorageTexture; output: THREE.StorageTexture };
	/** what of the upscaler follows the full size */
	private readonly sized: ( ( width: number, height: number ) => void )[] = [];
	private readonly last = uniform( new THREE.Vector2(), 'ivec2' );

	/** `gathers`: whether the sky is gathered like all else, or taken as each picture has it (Specialised.ts `skyPassThrough`), which is only for a sky that is steady by itself; and whether the colours are handed over between 0 and 1. */
	constructor( private readonly renderer: THREE.WebGPURenderer, private small: Size, private full: Size, gathers: { sky?: boolean; bounded?: boolean } = {} ) {

		const colour = this.texture( 'fsr colour', small, THREE.RGBAFormat, THREE.HalfFloatType ), depth = this.texture( 'fsr depth', small, THREE.RedFormat, THREE.FloatType ), moved = this.texture( 'fsr motion', small, THREE.RGBAFormat, THREE.HalfFloatType );
		const output = this.texture( 'fsr sharpened', full, THREE.RGBAFormat, THREE.HalfFloatType ), handle = ( texture: THREE.Texture ) => ( { texture } );
		// (what the upscaler asks of a frame graph, for one whose passes all run in their order)
		const builder = { read: ( h: object ) => h, readOptional: ( h: object ) => h, storage: ( h: object ) => h };
		const graph = {
			texture: ( h: { texture: THREE.Texture } ) => h.texture, import: ( _: string, texture: THREE.Texture ) => handle( texture ), onResize: ( _: object, resize: ( width: number, height: number ) => void ) => this.sized.push( resize ),
			addPass: ( _: string, __: string, setup: ( b: object ) => Step ) => this.steps.push( setup( builder ) ),
		} as unknown as FrameGraph<unknown>;
		const inputs = { hdr: handle( colour ), surfaceDepth: handle( depth ), velocity: handle( moved ), veilReactive: null, opaqueVelocity: null, linearDepth: handle( depth ), sceneColor: handle( colour ), opaqueColor: handle( colour ) } as unknown as Fsr3GraphInputs;
		const settings = { ...structuredClone( QUALITY[ DEFAULT_QUALITY ].taa ), restSettle: Infinity };
		const fsr = this.fsr = new Fsr3Upscaler( renderer, graph, inputs, { settings, exposure: () => float( 1 ), debugView: false, skyPassThrough: ! gathers.sky, bounded: gathers.bounded } );
		fsr.declare( graph, inputs );
		const last = this.last as unknown as N, con = FsrRcasCon( 2 - 2 * settings.sharpness );
		this.sharpen = Fn( () => {

			const load = ( p: N ) => ( textureLoad( fsr.output, clamp( p, ivec2( 0 ), last ) ) as unknown as N ).setUpdateMatrix( false );
			textureStore( output, globalId.xy, vec4( FsrRcasF( ivec2( globalId.xy ), uvec4( ...con ), load, ( c: N ) => c ), 1 ) );

		} )().computeKernel( [ 8, 8 ] ).setName( 'FSR3.Sharpen' ) as THREE.ComputeNode;
		this.camera = new THREE.PerspectiveCamera( 40, full.width / full.height, 0.05, FAR );
		this.own = { colour, depth, moved, output };
		this.resize( small, full );

	}

	/** Takes other sizes, and forgets the pictures before. The shaders stay; what lay in the old textures is given back. */
	resize( small: Size, full: Size ): void {

		const { renderer, own: { colour, depth, moved, output } } = this, at = ( t: THREE.StorageTexture, { width, height }: Size ): object => {

			t.setSize( width, height, 1 );
			renderer.initTexture( t );
			return gpuTexture( renderer, t )!;

		};
		this.small = small;
		this.full = full;
		for ( const resize of this.sized ) resize( full.width, full.height );
		this.last.value.set( full.width - 1, full.height - 1 );
		this.camera.aspect = full.width / full.height;
		this.inputs = { colour: at( colour, small ), depth: at( depth, small ), moved: at( moved, small ) };
		this.output = at( output, full );

	}

	private texture( name: string, { width, height }: Size, format: THREE.AnyPixelFormat, type: THREE.TextureDataType ): THREE.StorageTexture {

		const t = new THREE.StorageTexture( width, height );
		t.name = name;
		t.format = format;
		t.type = type;
		t.generateMipmaps = false;
		if ( type === THREE.FloatType ) t.minFilter = t.magFilter = THREE.NearestFilter;
		return t;

	}

	/** Before a picture is drawn: hands back how far to move what it shows, in its own pixels, right and up. `time`: the scene's second, `step`: how long after the last picture. */
	begin( { eye, target, fov, near }: View, time: number, step: number ): [ x: number, y: number ] {

		const { camera, fsr, small: s, full: f } = this;
		camera.position.set( eye[ 0 ], eye[ 1 ], eye[ 2 ] );
		camera.lookAt( target[ 0 ], target[ 1 ], target[ 2 ] );
		camera.fov = fov;
		camera.near = near;
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
		fsr.beginFrame( camera, s.width, s.height, f.width, f.height, time, { step } );
		jitter.prepare( camera, s.width, s.height, f.width / s.width, f.width );
		fsr.prepareFrame( camera, s.width, s.height, f.width, f.height );
		return [ - jitter.px.x, jitter.px.y ];

	}

	/** Forgets the pictures before the next one. */
	reset(): void {

		this.fsr.requestReset( 'asked' );

	}

	/** Brings the picture that `inputs` hold to its full size. */
	run(): void {

		for ( const { when, run } of this.steps ) if ( when?.() !== false ) run?.();
		this.renderer.compute( this.sharpen, [ Math.ceil( this.full.width / 8 ), Math.ceil( this.full.height / 8 ), 1 ] );

	}

	destroy(): void { for ( const t of Object.values( this.own ) ) t.dispose(); }

}
