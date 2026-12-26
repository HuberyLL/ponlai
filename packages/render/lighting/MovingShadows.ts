import * as THREE from 'three/webgpu';
import { Fn, Loop, array, uniform, vec2, vec3, vec4, float, floor, max, min } from 'three/tsl';
import { solarVolumeVisibility } from './SolarShadow.ts';
import { compileLatentInto } from '../post/graph/Compile.ts';
import type { FrameGraph } from '../post/graph/FrameGraph.ts';
import { LightMapFit } from './LightMapFit.ts';

type F = THREE.Node<'float'>;
type Elements = { element( i: THREE.Node ): THREE.Node<'vec2'> };
type V3 = THREE.Node<'vec3'>;
type FilterInput = { depthTexture: THREE.DepthTexture; shadowCoord: V3 };
type Filter = ( input: FilterInput ) => F;

// The shadow map of what moves, drawn every frame over the view along the sun.
//
// The sun's shadow map is drawn once and redrawn only when the light changes. What moves gets a map
// of its own along the same sun direction, drawn every frame by its pass on the frame graph
// (`movingShadowsPass`, the frame's first), and every shadow receiver multiplies both visibilities
// through the sun's shadow filter (`install`): the ground, the props and the moving figures
// themselves take the shadows of all that moves. The layer above hands over what casts
// (`addCaster`, or its meshes on LAYER) and the heights the map spans (the constructor); a page
// that builds no map (RenderStages.ts `createMovingShadows`) leaves the sun's filter as it is. This
// map is read with a 5 x 5 texel tent of nine bilinear comparisons (`tentVisibility`), each a 2 x 2
// footprint gathered with a comparison (textureGatherCompare): only what moves casts into it, so it
// needs no receiver plane. Under a low key the sun's map is drawn along the key's lifted direction
// (SunShadow.ts, KeyLift.ts), and so is this one (`along`).
// - The map covers the ground the camera sees (`fit`, LightMapFit.ts): where the view's rays cross
//   the heights from `low` to `high`, at most FAR from the camera, across the light. Its span is
//   rounded up to a quarter of an octave and its centre to whole texels, so a still view draws the
//   same texels on every frame (a paused frame is the same on every load). Its depth runs from
//   `top`, the highest a caster goes, down to `low`; a receiver under `low` compares at the map's
//   far end.
// - Meshes on LAYER cast through the scene's override material (three skins them for any
//   material); a caster whose vertex stage places it (instances, which an override would lose) is
//   drawn with its own depth material from a scene of the map's (`addCaster`).

// sun shadow coordinates: x, y from NDC to texture space (v down), WebGPU depth unchanged
const NDC_TO_TEXTURE = new THREE.Matrix4().set(
	0.5, 0, 0, 0.5,
	0, - 0.5, 0, 0.5,
	0, 0, 1, 0,
	0, 0, 0, 1,
);

// A 5 x 5 texel tent from nine bilinear comparisons: per axis three taps whose bilinear weights and
// offsets add up to the tent's five texel weights at any sub-texel position s (Castaño, "Shadow
// Mapping Summary - Part 1", 2013).
function tentVisibility( depth: THREE.DepthTexture, coordinate: V3, size: F ): F {

	const texel = float( 1 ).div( size );
	const at = coordinate.xy.mul( size );
	const base = floor( at.add( 0.5 ) );
	const s = at.add( 0.5 ).sub( base );
	const corner = base.sub( 0.5 ).mul( texel );
	// per axis: weights ( 4 - 3s, 7, 1 + 3s ), offsets in texels
	const w0 = float( 4 ).sub( s.mul( 3 ) ).toVar(), w2 = float( 1 ).add( s.mul( 3 ) ).toVar();
	// (an array variable's `element`: three's types give it to the array node alone)
	const weights = array( [ w0, vec2( 7 ), w2 ] ).toVar() as unknown as Elements;
	const offsets = array( [ float( 3 ).sub( s.mul( 2 ) ).div( w0 ).sub( 2 ), float( 3 ).add( s ).div( 7 ), s.div( w2 ).add( 2 ) ] ).toVar() as unknown as Elements;
	// a `Loop()`, not a JavaScript loop: unrolled, the nine taps were built into every lit material
	// (three-behaviour.md, Long loops); rows (j) outer, as the sum ran before
	const sum = float( 0 ).toVar();
	Loop( { start: 0, end: 3 }, { start: 0, end: 3 }, ( { i: j, j: i } ) => {

		const q = corner.add( vec2( offsets.element( i ).x, offsets.element( j ).y ).mul( texel ) );
		sum.addAssign( weights.element( i ).x.mul( weights.element( j ).y ).mul( solarVolumeVisibility( depth, vec3( q, coordinate.z ), vec2( size ) ) ) );

	} );
	return sum.div( 144 );

}

// the map's span (m): at least, at most
const LEAST = 16, MOST = 192;
// how far from the camera (m) the map reaches along the view's rays
const FAR = 220;
// the lowest the key's light stands for the map's depth range (the sine of its elevation)
const LOWEST = 0.05;
// the depth bias, in the map's texels (each texel's depth is a sample of a slope across it)
const BIAS_TEXELS = 1.5;
// how far the filter reaches, in texels
const BLUR_TEXELS = 4;

// the camera's view, in normalized device coordinates: its corners, its edges' middles, its centre
const VIEW = [ - 1, 0, 1 ].flatMap( ( x ) => [ - 1, 0, 1 ].map( ( y ) => new THREE.Vector2( x, y ) ) );
const _o = new THREE.Vector3(), _ray = new THREE.Vector3(), _p = new THREE.Vector3();
const _unbias = new THREE.Matrix4();

/** The map's texels a side (0: no map, its shadows off) and the heights it spans (m): the ground's lowest and highest, and the
 * highest a caster goes. */
export interface MovingShadowsOptions {
	size: number;
	low: number;
	high: number;
	top: number;
}

export class MovingShadows {

	static readonly LAYER = 5;
	readonly camera = new THREE.OrthographicCamera();
	readonly target: THREE.RenderTarget;
	private readonly depth: THREE.DepthTexture;
	// the map's texels a side, 0 while it is off (`setSize`), and as its filter reads them
	private size: number;
	private readonly sizeNode = uniform( 1 );
	// whether the map, off, still has to be cleared to the far plane (`update`)
	private clearDue = false;
	// sun shadow coordinates -> this map's coordinates (read by the debug handles' tools)
	readonly toLocal = uniform( new THREE.Matrix4() );
	// the map's depth units to a metre along the light, and how far its filter blurs a shadow's edge (m)
	private readonly perMetre = uniform( 0 );
	private readonly blur = uniform( 0 );
	private readonly material = new THREE.MeshBasicNodeMaterial();
	private readonly casters = new THREE.Scene();
	private readonly sunToTexture = new THREE.Matrix4();
	private readonly localToTexture = new THREE.Matrix4();
	private readonly direction = new THREE.Vector3();
	private readonly fitter = new LightMapFit();
	private readonly low: number;
	private readonly high: number;
	private readonly top: number;
	// the depth bias of this frame's fit (the map's depth units)
	private bias = 0;
	/** The world direction toward the light the map is drawn along, read at every update
	 * (RenderStages.ts `shadowDirection`: the key's, lifted under a low key); the light's own where
	 * it is unset or the light already stands along it. */
	along: THREE.Vector3 | null = null;

	constructor( { size, low, high, top }: MovingShadowsOptions ) {

		this.low = low;
		this.high = high;
		this.top = top;
		this.casters.name = 'moving shadow casters';
		this.depth = new THREE.DepthTexture( 1, 1, THREE.FloatType );
		this.depth.compareFunction = THREE.LessEqualCompare;
		this.depth.minFilter = this.depth.magFilter = THREE.LinearFilter;
		// The colour is never written. One channel keeps this map's render context its own: three
		// shares one between targets of the same attachments (colour format, samples, depth flag)
		// whatever their depth format, and a compile that builds after its awaits (three's
		// compileAsync, Compile.ts's fallback) builds with the context it collected in, so with the
		// sun's map drawn in between it built a pipeline for that map's depth format.
		this.target = new THREE.RenderTarget( 1, 1, { depthTexture: this.depth, depthBuffer: true, format: THREE.RedFormat } );
		this.target.texture.name = 'movingShadowColor';
		this.camera.layers.set( MovingShadows.LAYER );
		this.material.colorWrite = false;
		// No blending: three sets an override's `transparent` from each drawn material and can leave
		// it null rather than false (Renderer.renderObject, r187), which reads as blended; a blended
		// pipeline into this one-channel target reads an alpha its shader does not output, so
		// WebGPU refuses it and every draw of the map uses an invalid pipeline (this map's shader is
		// built for its own target, graph/Compile.ts).
		this.material.blending = THREE.NoBlending;
		this.material.side = THREE.DoubleSide;
		this.material.name = 'movingShadowDepth';
		// (none yet: `setSize` sizes the target, or clears it for a load without the map)
		this.size = - 1;
		this.setSize( size );

	}

	/** The map's texels a side, on a running page too (the tier's `movingShadowMap`): its target takes
	 * the new size and its filter reads it from a uniform, so no shader is built again. 0 turns the
	 * map off: its pass clears it to the far plane once and draws nothing more, so every receiver
	 * reads it lit and takes the sun's map alone (the filter's taps still run); its target keeps the
	 * last size, and its filter reads a size of 1 and the identity, as a load without the map does
	 * (its weights round alike). */
	setSize( size: number ): void {

		if ( size === this.size ) return;
		this.size = size;
		this.clearDue = size === 0;
		this.sizeNode.value = Math.max( size, 1 );
		if ( size > 0 ) this.target.setSize( size, size );
		else this.toLocal.value.identity();

	}

	install( sun: THREE.DirectionalLight ): void {

		const shadow = sun.shadow as unknown as { filterNode: Filter };
		const sunFilter = shadow.filterNode;
		shadow.filterNode = Fn( ( input: FilterInput, builder: THREE.NodeBuilder ) => {

			// TSL hands a Fn its arguments behind a proxy; pass the sun's filter a plain object
			const own = { depthTexture: input.depthTexture, shadowCoord: input.shadowCoord };
			// (a receiver too fine for this map's texels to shade by itself stands this far, in metres, nearer the light)
			const apart = ( builder.material as THREE.Material | null )?.userData.movingShadowApart as F | undefined;
			return sunFilter( own ).mul( this.visibility( input.shadowCoord, apart ) );

		} ) as unknown as Filter;

	}

	/** This map's visibility at a coordinate of the sun's map (three's shadow coordinate, bias
	 * included): what `install` multiplies into the sun's filter, for a receiver that reads the sun's
	 * map apart from that filter (the sea's surface, ocean/Water.ts). */
	visibility( shadowCoord: V3, apart?: F ): F {

		const onSurface = this.toLocal.mul( vec4( shadowCoord, 1 ) ).xyz;
		// (no nearer than the filter reaches, where the receiver's own slope would shade it)
		const local = apart ? vec3( onSurface.xy, onSurface.z.sub( max( apart, this.blur ).mul( this.perMetre ) ) ) : onSurface;
		// (a receiver past the map's far end, under `low`, compares at it; with the map off, it holds
		// the far plane and every receiver is lit: a branch or a select round the taps changed the
		// sun's filter's result by a level in places)
		return tentVisibility( this.depth, vec3( local.xy, min( local.z, 1 ) ), this.sizeNode );

	}

	/** Compile the pipelines `object` draws into this map with, off the frame (a figure loaded
	 * mid-game would build them in the frame that first draws the map with it). The pass material
	 * takes no nodes from the figure's own, so only the scene's override is set while the compile
	 * collects its draws (graph/Compile.ts `compileLatentInto`). */
	compile( renderer: THREE.WebGPURenderer, scene: THREE.Scene, object: THREE.Object3D ): Promise<void> {

		const override = scene.overrideMaterial;
		scene.overrideMaterial = this.material;
		try {

			return compileLatentInto( renderer, [ object ], scene, this.camera, this.target );

		} finally {

			scene.overrideMaterial = override;

		}

	}

	/** A caster drawn with its own depth material (the header). */
	addCaster( mesh: THREE.Mesh ): void {

		mesh.layers.set( MovingShadows.LAYER );
		this.casters.add( mesh );

	}

	/** Compile the pipelines the casters of `addCaster` draw into this map with, off the frame. */
	compileCasters( renderer: THREE.WebGPURenderer ): Promise<void> {

		return compileLatentInto( renderer, [ ...this.casters.children ], this.casters, this.camera, this.target );

	}

	update( renderer: THREE.WebGPURenderer, scene: THREE.Scene, sun: THREE.DirectionalLight, view: THREE.Camera ): void {

		if ( this.size === 0 ) {

			if ( ! this.clearDue ) return;
			// off: the far plane everywhere (the renderer's depth clear, 1), every receiver lit
			const target = renderer.getRenderTarget();
			renderer.setRenderTarget( this.target );
			renderer.clear( false, true, false );
			renderer.setRenderTarget( target );
			this.clearDue = false;
			return;

		}
		const cam = this.camera, sunCam = sun.shadow.camera;
		cam.coordinateSystem = sunCam.coordinateSystem = renderer.coordinateSystem;
		sunCam.updateProjectionMatrix();
		sun.updateMatrixWorld();
		sun.target.updateMatrixWorld();
		// The sun's depth map updates at a bounded cadence during day motion. Keep its
		// matrix paired with that raster; what moves still gets its own fresh map below.
		if ( sun.shadow.needsUpdate || sun.shadow.autoUpdate ) sun.shadow.updateMatrices( sun );
		this.direction.subVectors( sun.position, sun.target.position ).normalize();
		if ( this.along && this.direction.angleTo( this.along ) > 1e-6 ) this.direction.copy( this.along ).normalize();
		this.fit( view, this.direction );

		// static coordinate s = T( s.xyz - bias_sun ): undo the sun's matrix, apply this one
		this.sunToTexture.multiplyMatrices( NDC_TO_TEXTURE, sunCam.projectionMatrix ).multiply( sunCam.matrixWorldInverse );
		this.localToTexture.multiplyMatrices( NDC_TO_TEXTURE, cam.projectionMatrix ).multiply( cam.matrixWorldInverse );
		const m = this.toLocal.value;
		m.makeTranslation( 0, 0, this.bias ).multiply( this.localToTexture ).multiply( this.sunToTexture.invert() )
			.multiply( _unbias.makeTranslation( 0, 0, - sun.shadow.bias ) );

		const target = renderer.getRenderTarget();
		const override = scene.overrideMaterial;
		scene.overrideMaterial = this.material;
		renderer.setRenderTarget( this.target );
		renderer.render( scene, cam );
		scene.overrideMaterial = override;
		// the casters with their own materials, over the override's depth
		if ( this.casters.children.length > 0 ) {

			const autoClear = renderer.autoClear;
			renderer.autoClear = false;
			renderer.render( this.casters, cam );
			renderer.autoClear = autoClear;

		}
		renderer.setRenderTarget( target );

	}

	// `L`: the direction toward the light.
	private fit( view: THREE.Camera, L: THREE.Vector3 ): void {

		const fitter = this.fitter, low = this.low, high = this.high;
		fitter.begin( L );
		view.updateMatrixWorld();
		_o.setFromMatrixPosition( view.matrixWorld );
		for ( const v of VIEW ) {

			_ray.set( v.x, v.y, 0.5 ).unproject( view ).sub( _o ).normalize();
			const t = ( y: number ) => ( y - _o.y ) / _ray.y;
			const ts = t( low ), tp = t( high );
			const ta = Math.max( Math.min( ts, tp ), 0 ), tb = Math.min( Math.max( ts, tp ), FAR );
			// (over level ground, `low` and `high` one height, both are the same point)
			if ( ! ( tb >= ta ) ) continue;
			fitter.add( _p.copy( _o ).addScaledVector( _ray, ta ) );
			fitter.add( _p.copy( _o ).addScaledVector( _ray, tb ) );
			// the view's near edge: where its bottom rows reach the ground first
			if ( v.y === - 1 ) fitter.addNear( _p.copy( _o ).addScaledVector( _ray, ta ) );

		}
		// the view sees no ground: a map round the point under the camera
		if ( fitter.empty ) fitter.add( _p.set( _o.x, low, _o.z ) );
		// the camera at `top` over the map's centre, looking down the light; its depth from `top`
		// down to `low`
		fitter.place( this.camera, L, { least: LEAST, most: MOST, texels: this.size, slope: Math.max( L.y, LOWEST ), top: this.top, depth: this.top - low } );
		const c = this.camera;
		this.bias = - BIAS_TEXELS * fitter.texel / ( c.far - c.near );
		this.perMetre.value = 1 / ( c.far - c.near );
		this.blur.value = BLUR_TEXELS * fitter.texel;

	}

}

/** The map's draw on the frame graph, declared first (post/PipelinePasses.ts `declarePasses`):
 * nothing runs before it, so the renderer stands as it does outside the graph and the view's
 * camera is not yet jittered. A page without the map declares no pass. */
export function movingShadowsPass<Frame extends { scene: THREE.Scene; sun: THREE.DirectionalLight; camera: THREE.Camera }>( g: FrameGraph<Frame>, renderer: THREE.WebGPURenderer, map: MovingShadows | null ): void {

	if ( ! map ) return;
	const size = map.target.width;
	g.addPass( 'movingShadows', 'callback', () => ( {
		label: 'moving shadows', size: { of: 'fixed', width: size, height: size }, neverCull: true,
		run: ( f ) => map.update( renderer, f.scene, f.sun, f.camera ),
	} ) );

}
