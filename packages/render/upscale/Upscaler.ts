import * as THREE from 'three/webgpu';
import { Fn, clamp, float, globalId, int, ivec2, max, select, texture, textureLoad, textureStore, uniform, uvec4, vec4 } from './Tsl.ts';
import { gpuTexture } from '../util/ThreeDevice.ts';
import { Fsr3Bindings } from './Bindings.ts';
import type { N } from './Core.ts';
import { FsrRcasCon, FsrRcasF } from './Fsr1Rcas.ts';
import * as H from './Host.ts';
import { createPassKernels, type Fsr3PassKernels } from './Passes.ts';
import * as R from './Resources.ts';

// The upscaler: a picture drawn small, brought to its full size with what the pictures before it have shown.
//
// It is FSR 3.1, on the TSL port of AMD's FidelityFX FSR 3.1.5 in this folder, with FSR's own sharpening
// (RCAS) after it. Whoever draws the picture asks `begin` how far to shift it, writes what each of its
// pixels shows into `inputs`, and calls `run`; `output` then holds it at its full size. It never rests:
// each picture is one more of a running sequence. The colours are to be handed over about as bright as
// they are shown (a grey card near 0.18), since FSR weighs its samples by what the eye will see of them.
//
// What FSR is told:
// - depth: how far off the surface lies as reversed infinite device depth, `near / distance` (0 for the
//   sky), with the flags DEPTH_INVERTED | DEPTH_INFINITE;
// - motion: `moved`'s xy, so `motionVectorScale` is ( -0.5 width, 0.5 height ) of the drawn picture in
//   upstream's pixels (FSR's previous uv = uv + motion, and a uv's y runs down), without the shift;
// - reactive: `moved`'s alpha; no transparency mask, no generated one;
// - jitter: FSR's own sequence, Halton (2, 3), int( 8 r^2 ) long for a picture enlarged r times;
// - the exposure and the pre-exposure are 1.
//
// FSR's internal resources are made and held here as upstream's context holds them. The largest drawn and
// the largest shown size are both the full size, so nothing is made anew for another scale; `resize` sizes
// every texture anew and starts from nothing. The shading-change pyramid's tail is not run: it stores
// only levels that nothing reads (Passes.ts).

/** The vertical angle in degrees, and the nearest distance drawn, metres. */
interface View { fov: number; near: number }
interface Size { width: number; height: number }

/** So far off, at least, lies what FSR takes for the sky, metres. */
const FAR = 9e4;
/** How many stops RCAS holds back. FSR 3 has names for 0 to 2; at 1 a picture has as much detail as the one of many samples, or a little less. */
const SOFTENED = 1;
const PASSES = [
	H.FFX_FSR3UPSCALER_PASS_PREPARE_INPUTS, H.FFX_FSR3UPSCALER_PASS_LUMA_PYRAMID, H.FFX_FSR3UPSCALER_PASS_SHADING_CHANGE_PYRAMID, H.FFX_FSR3UPSCALER_PASS_SHADING_CHANGE,
	H.FFX_FSR3UPSCALER_PASS_PREPARE_REACTIVITY, H.FFX_FSR3UPSCALER_PASS_LUMA_INSTABILITY, H.FFX_FSR3UPSCALER_PASS_ACCUMULATE,
];

function formatOf( f: R.Fsr3Format ): { format: THREE.AnyPixelFormat; type: THREE.TextureDataType } {

	switch ( f ) {

		case 'r8unorm': return { format: THREE.RedFormat, type: THREE.UnsignedByteType };
		case 'r16float': return { format: THREE.RedFormat, type: THREE.HalfFloatType };
		case 'rg16float': return { format: THREE.RGFormat, type: THREE.HalfFloatType };
		case 'rgba8unorm': return { format: THREE.RGBAFormat, type: THREE.UnsignedByteType };
		case 'rgba16float': return { format: THREE.RGBAFormat, type: THREE.HalfFloatType };
		case 'r32float': return { format: THREE.RedFormat, type: THREE.FloatType };
		case 'r32uint': return { format: THREE.RedIntegerFormat, type: THREE.UnsignedIntType };
		default: throw new Error( `FSR3: ${ f } is a buffer` );

	}

}

function storageTexture( name: string, f: R.Fsr3Format, linear: boolean, mips = 1 ): THREE.StorageTexture {

	const t = new THREE.StorageTexture( 1, 1 ), { format, type } = formatOf( f );
	t.format = format;
	t.type = type;
	t.name = name;
	t.generateMipmaps = false;
	t.mipmapsAutoUpdate = false;
	t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
	t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
	t.minFilter = linear ? ( mips > 1 ? THREE.LinearMipmapNearestFilter : THREE.LinearFilter ) : THREE.NearestFilter;
	// (three allocates as many levels as `mipmaps` lists and generates none for a storage texture)
	if ( mips > 1 ) t.mipmaps = Array.from( { length: mips }, () => ( {} ) ) as never;
	return t;

}

const groups = ( n: number, d = 8 ) => Math.ceil( n / d );

export class Upscaler {

	/** The GPU's own textures, for the picture's drawing to write: its colour; how far off each pixel's surface lies along the view, below 0 (the sky under -9e4); how far it has moved since the last picture, in halves of the picture, x right and y up, the shift left out (alpha: how little the last pictures tell of it). */
	inputs!: { colour: object; depth: object; moved: object };
	/** the picture at its full size: rgba16float. It and `inputs` are others after `resize` */
	output!: object;
	private readonly own: { colour: THREE.StorageTexture; depth: THREE.StorageTexture; moved: THREE.StorageTexture; output: THREE.StorageTexture };
	private readonly flags: number;
	/** FSR's own textures by their identifiers, what it gathers into among them */
	private readonly textures = new Map<number, THREE.StorageTexture>();
	private readonly bindings: Fsr3Bindings;
	private readonly kernels: Fsr3PassKernels;
	private readonly sharpen: THREE.ComputeNode;
	private readonly near = uniform( 1 );
	private readonly last = uniform( new THREE.Vector2(), 'ivec2' );
	private context!: H.Fsr3UpscalerContext;
	private plan!: H.Fsr3FramePlan;
	private fresh = true;
	/** how many pictures there were */
	private count = 0;

	/** `gathers`: whether the sky is gathered like all else, or taken as each picture has it (Specialised.ts `skyPassThrough`), which is only for a sky that is steady by itself; and whether the colours are handed over between 0 and 1. */
	constructor( private readonly renderer: THREE.WebGPURenderer, private small: Size, private full: Size, gathers: { sky?: boolean; bounded?: boolean } = {} ) {

		this.flags = H.FFX_FSR3UPSCALER_ENABLE_DEPTH_INVERTED | H.FFX_FSR3UPSCALER_ENABLE_DEPTH_INFINITE | ( gathers.bounded ? 0 : H.FFX_FSR3UPSCALER_ENABLE_HIGH_DYNAMIC_RANGE );
		const colour = storageTexture( 'fsr colour', 'rgba16float', true ), depth = storageTexture( 'fsr depth', 'r32float', false ), moved = storageTexture( 'fsr motion', 'rgba16float', true ), output = storageTexture( 'fsr sharpened', 'rgba16float', true );
		this.own = { colour, depth, moved, output };
		// (in upstream's narrow formats where the device stores them)
		const tier1 = renderer.hasFeature( 'texture-formats-tier1' );
		for ( const d of R.FSR3_INTERNAL_RESOURCES ) {

			// (the reference Lanczos, no table of it)
			if ( d.format === 'buffer-u32' || d.format === 'buffer-vec4f' || d.id === R.FFX_FSR3UPSCALER_RESOURCE_IDENTIFIER_LANCZOS_LUT ) continue;
			this.textures.set( d.id, storageTexture( d.name, R.formatFor( d, tier1 ), d.linear, d.mips ) );

		}
		const gathered = storageTexture( 'FSR3UPSCALER_UpscaledOutput', 'rgba16float', true );
		this.textures.set( R.FFX_FSR3UPSCALER_RESOURCE_IDENTIFIER_UPSCALED_OUTPUT, gathered );

		const lit = texture( colour ), far = texture( depth ), went = texture( moved ), { near } = this;
		// (a load with no uv matrix: three r187 multiplies a texture node's into every load's texel coordinates, as Bindings.ts `loadAt`)
		const load = ( t: N, p: N ): N => textureLoad( t, ivec2( p ), int( 0 ) ).setUpdateMatrix( false );
		const bindings = this.bindings = new Fsr3Bindings( {
			flags: this.flags, textures: this.textures,
			buffers: { reconstructedPrevNearestDepth: new THREE.StorageBufferAttribute( new Uint32Array( 1 ), 1 ), frameInfo: new THREE.StorageBufferAttribute( new Float32Array( 4 ), 4 ) },
			inputs: {
				LoadInputColor: ( p ) => load( lit, p ).rgb,
				LoadInputDepth: ( p ) => { const z = load( far, p ).r; return select( z.greaterThan( - FAR ), near.div( max( z.negate(), 1e-6 ) ), float( 0 ) ); },
				LoadInputMotionVector: ( p ) => load( went, p ).xy,
				LoadInputExposure: () => float( 1 ),
				LoadReactiveMask: ( p ) => load( went, p ).a,
				GetReactiveMaskResourceDimensions: () => ivec2( this.bindings.RenderSize() ),
			},
		} );
		this.kernels = createPassKernels( bindings, full, full, gathers.sky ? null : ( at ) => texture( colour, at ).level( float( 0 ) ) );
		const { last } = this, con = FsrRcasCon( SOFTENED );
		this.sharpen = Fn( () => {

			// (clamped at the picture's edge, where FSR's own pass reads 0)
			const tap = ( p: N ): N => textureLoad( gathered, clamp( p, ivec2( 0 ), last ) ).setUpdateMatrix( false );
			textureStore( output, globalId.xy, vec4( FsrRcasF( ivec2( globalId.xy ), uvec4( ...con ), tap, ( c: N ) => c ), 1 ) );

		} )().computeKernel( [ 8, 8 ] ).setName( 'FSR3.Sharpen' ) as THREE.ComputeNode;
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
		for ( const d of R.FSR3_INTERNAL_RESOURCES ) {

			const { width, height } = R.getResourceSize( d, full, full );
			this.textures.get( d.id )?.setSize( Math.max( width, 1 ), Math.max( height, 1 ), 1 );

		}
		this.textures.get( R.FFX_FSR3UPSCALER_RESOURCE_IDENTIFIER_UPSCALED_OUTPUT )!.setSize( full.width, full.height, 1 );
		// (a storage buffer cannot grow in place: a new one, bound by the same nodes)
		this.bindings.setReconstructedDepthBuffer( new THREE.StorageBufferAttribute( new Uint32Array( full.width * full.height ), 1 ) );
		this.context = new H.Fsr3UpscalerContext( { flags: this.flags, maxRenderSize: { ...full }, maxUpscaleSize: { ...full } } );
		this.fresh = true;
		this.last.value.set( full.width - 1, full.height - 1 );
		this.inputs = { colour: at( colour, small ), depth: at( depth, small ), moved: at( moved, small ) };
		this.output = at( output, full );

	}

	/** Before a picture is drawn: hands back how far to move what it shows, in its own pixels, right and up. `step`: how long after the last picture, seconds. */
	begin( { fov, near }: View, step: number ): [ x: number, y: number ] {

		const { small, full, near: least } = this, length = Math.max( H.ffxFsr3UpscalerGetJitterPhaseCount( small.width, full.width ), 1 ), { x, y } = H.ffxFsr3UpscalerGetJitterOffset( this.count ++, length );
		least.value = near;
		this.plan = this.context.dispatch( {
			hasExposure: true, jitterOffset: { x, y }, motionVectorScale: { x: - 0.5 * small.width, y: 0.5 * small.height }, renderSize: { ...small }, upscaleSize: { ...full },
			enableSharpening: false, sharpness: 0, frameTimeDelta: step > 0 ? step * 1000 : 1000 / 60, preExposure: 1, reset: this.fresh,
			cameraNear: near, cameraFar: FAR, cameraFovAngleVertical: fov * Math.PI / 180, viewSpaceToMetersFactor: 1, flags: 0,
		} );
		this.fresh = false;
		this.bindings.setFrame( this.plan );
		return [ x, - y ];

	}

	/** Forgets the pictures before the next one. */
	reset(): void { this.fresh = true; }

	/** Brings the picture that `inputs` hold to its full size. */
	run(): void {

		const { renderer, kernels, plan, full } = this;
		for ( const job of plan.clears ) renderer.compute( kernels.clear( job ), this.over( job ) );
		for ( const id of PASSES ) for ( const job of plan.jobs ) if ( job.pass === id ) {

			renderer.compute( kernels.pass( id ), [ job.dispatchX, job.dispatchY, 1 ] );
			if ( id === H.FFX_FSR3UPSCALER_PASS_LUMA_PYRAMID && plan.spdTail ) renderer.compute( kernels.lumaPyramidTail(), [ 1, 1, 1 ] );

		}
		renderer.compute( this.sharpen, [ groups( full.width ), groups( full.height ), 1 ] );

	}

	/** How many workgroups clear one of FSR's resources. */
	private over( { target }: H.Fsr3ClearJob ): [ number, number, number ] {

		const { full: { width, height } } = this;
		if ( target === R.FFX_FSR3UPSCALER_RESOURCE_IDENTIFIER_FRAME_INFO ) return [ 1, 1, 1 ];
		if ( target === R.FFX_FSR3UPSCALER_RESOURCE_IDENTIFIER_RECONSTRUCTED_PREVIOUS_NEAREST_DEPTH ) return [ groups( width ), groups( height ), 1 ];
		if ( target === R.FFX_FSR3UPSCALER_RESOURCE_IDENTIFIER_SPD_MIPS ) return [ groups( Math.trunc( width / 2 ) ), groups( Math.trunc( height / 2 ) ), 1 ];
		const s = R.getResourceSize( R.FSR3_INTERNAL_RESOURCES.find( ( d ) => d.id === target )!, this.full, this.full );
		return [ groups( s.width ), groups( s.height ), 1 ];

	}

	destroy(): void { for ( const t of [ ...Object.values( this.own ), ...this.textures.values() ] ) t.dispose(); }

}
