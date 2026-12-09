import * as THREE from 'three/webgpu';
import { Fn, uniform, vec2, vec3, vec4, float, floor, min } from 'three/tsl';
import { solarVolumeVisibility } from './SolarShadow.ts';
import { compileLatentInto } from '../post/graph/Compile.ts';
import type { FrameGraph } from '../post/graph/FrameGraph.ts';

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;
type FilterInput = { depthTexture: THREE.DepthTexture; shadowCoord: V3 };
type Filter = ( input: FilterInput ) => F;

// The shadow map of what moves, drawn every frame over the view along the sun.
//
// It is read with a tent filter.
//
// The sun's shadow map is drawn once and redrawn only when the light changes. What moves gets a map
// of its own along the same sun direction, drawn every frame by its pass on the frame graph
// (`movingShadowsPass`, the frame's first), and every shadow receiver multiplies both visibilities
// through the sun's shadow filter (`install`): the ground, the props and the moving figures
// themselves take the shadows of all that moves. The layer above hands over what casts (`addCaster`,
// or its meshes on LAYER) and the heights the map spans (the constructor); a page that builds no map
// (RenderStages.ts `createMovingShadows`) leaves the sun's filter as it is. This map is read with a
// 5 x 5 texel tent made of nine bilinear comparisons (`tentVisibility`; Castaño's PCF weights,
// "Shadow Mapping Summary - Part 1", 2013), each a 2 x 2 footprint gathered with a comparison
// (textureGatherCompare): only what moves casts into it, so it needs no receiver plane. Under a low
// key the sun's map is drawn along the key's lifted direction (SunShadow.ts, KeyLift.ts), and so is
// this one (`along`).
// - The map covers the ground the camera sees (`fit`): where the view's rays cross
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

// A 5 x 5 texel tent from nine bilinear comparisons: per axis three taps whose bilinear weights
// and offsets add up to the tent's five texel weights at any sub-texel position s (Castaño).
function tentVisibility( depth: THREE.DepthTexture, coordinate: V3, size: number ): F {

	const texel = 1 / size;
	const at = coordinate.xy.mul( size );
	const base = floor( at.add( 0.5 ) );
	const s = at.add( 0.5 ).sub( base );
	const corner = base.sub( 0.5 ).mul( texel );
	// per axis: weights ( 4 - 3s, 7, 1 + 3s ), offsets in texels
	const weights = [ float( 4 ).sub( s.mul( 3 ) ), vec2( 7 ), float( 1 ).add( s.mul( 3 ) ) ];
	const offsets = [ float( 3 ).sub( s.mul( 2 ) ).div( weights[ 0 ] ).sub( 2 ), float( 3 ).add( s ).div( 7 ), s.div( weights[ 2 ] ).add( 2 ) ];
	let sum: F = float( 0 );
	for ( let j = 0; j < 3; j ++ ) for ( let i = 0; i < 3; i ++ ) {

		const q = corner.add( vec2( offsets[ i ].x, offsets[ j ].y ).mul( texel ) );
		sum = sum.add( weights[ i ].x.mul( weights[ j ].y ).mul( solarVolumeVisibility( depth, vec3( q, coordinate.z ), vec2( size ) ) ) );

	}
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

// the camera's view, in normalized device coordinates: its corners, its edges' middles, its centre
const VIEW = [ - 1, 0, 1 ].flatMap( ( x ) => [ - 1, 0, 1 ].map( ( y ) => new THREE.Vector2( x, y ) ) );
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _o = new THREE.Vector3(), _ray = new THREE.Vector3(), _p = new THREE.Vector3();
const _basis = new THREE.Matrix4(), _unbias = new THREE.Matrix4();

/** The map's texels a side and the heights it spans (m): the ground's lowest and highest, and the
 * highest a caster goes. */
export interface MovingShadowsOptions {
	size: number;
	low: number;
	high: number;
	top: number;
}

export class MovingShadows {

	// meshes that cast into this map render on this layer as well as the default one
	static readonly LAYER = 5;
	readonly camera = new THREE.OrthographicCamera();
	readonly target: THREE.RenderTarget;
	private readonly depth: THREE.DepthTexture;
	private readonly size: number;
	// sun shadow coordinates -> this map's coordinates (read by the debug handles' tools)
	readonly toLocal = uniform( new THREE.Matrix4() );
	private readonly material = new THREE.MeshBasicNodeMaterial();
	// the casters drawn with their own depth material (`addCaster`)
	private readonly casters = new THREE.Scene();
	private readonly sunToTexture = new THREE.Matrix4();
	private readonly localToTexture = new THREE.Matrix4();
	private readonly direction = new THREE.Vector3();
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

		this.size = size;
		this.low = low;
		this.high = high;
		this.top = top;
		this.casters.name = 'moving shadow casters';
		this.depth = new THREE.DepthTexture( size, size, THREE.FloatType );
		this.depth.compareFunction = THREE.LessEqualCompare;
		this.depth.minFilter = this.depth.magFilter = THREE.LinearFilter;
		// The colour is never written. One channel keeps this map's render context its own: three
		// shares one between targets of the same attachments (colour format, samples, depth flag)
		// whatever their depth format, and a compile that builds after its awaits (three's
		// compileAsync, Compile.ts's fallback) builds with the context it collected in, so with the
		// sun's map drawn in between it built a pipeline for that map's depth format.
		this.target = new THREE.RenderTarget( size, size, { depthTexture: this.depth, depthBuffer: true, format: THREE.RedFormat } );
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

	}

	/** Multiply this map into the sun's existing shadow filter. */
	install( sun: THREE.DirectionalLight ): void {

		const shadow = sun.shadow as unknown as { filterNode: Filter };
		const sunFilter = shadow.filterNode;
		const depth = this.depth, toLocal = this.toLocal;
		const size = this.size;
		shadow.filterNode = Fn( ( input: FilterInput ) => {

			// TSL hands a Fn its arguments behind a proxy; pass the sun's filter a plain object
			const own = { depthTexture: input.depthTexture, shadowCoord: input.shadowCoord };
			const local = toLocal.mul( vec4( input.shadowCoord, 1 ) ).xyz;
			// (a receiver past the map's far end, under `low`, compares at it)
			return sunFilter( own ).mul( tentVisibility( depth, vec3( local.xy, min( local.z, 1 ) ), size ) );

		} ) as unknown as Filter;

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

	/** A caster drawn with its own depth material, whose vertex stage places it (the header): it
	 * joins the map's own scene, on the map's layer. */
	addCaster( mesh: THREE.Mesh ): void {

		mesh.layers.set( MovingShadows.LAYER );
		this.casters.add( mesh );

	}

	/** Compile the pipelines the casters of `addCaster` draw into this map with, off the frame. */
	compileCasters( renderer: THREE.WebGPURenderer ): Promise<void> {

		return compileLatentInto( renderer, [ ...this.casters.children ], this.casters, this.camera, this.target );

	}

	/** Fit the map to the ground `view` sees and draw the depth of what moves from the sun (the
	 * graph's pass, `movingShadowsPass`). */
	update( renderer: THREE.WebGPURenderer, scene: THREE.Scene, sun: THREE.DirectionalLight, view: THREE.Camera ): void {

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

	// Fits the map's camera to the ground `view` sees (the header), looking down `L`, the direction
	// toward the light.
	private fit( view: THREE.Camera, L: THREE.Vector3 ): void {

		const low = this.low, high = this.high, top = this.top;
		// the light's frame: z toward the light, y the world's -z across it, x completing it
		_y.set( 0, 0, - 1 ).addScaledVector( L, L.z ).normalize();
		_x.crossVectors( _y, L );
		let x0 = Infinity, x1 = - Infinity, y0 = Infinity, y1 = - Infinity, nx = 0, ny = 0, near = 0;
		const add = ( p: THREE.Vector3 ) => {

			const a = p.dot( _x ), b = p.dot( _y );
			x0 = Math.min( x0, a ); x1 = Math.max( x1, a ); y0 = Math.min( y0, b ); y1 = Math.max( y1, b );

		};
		view.updateMatrixWorld();
		_o.setFromMatrixPosition( view.matrixWorld );
		for ( const v of VIEW ) {

			_ray.set( v.x, v.y, 0.5 ).unproject( view ).sub( _o ).normalize();
			// the stretch of the ray between `low` and `high`, at most FAR from the camera
			const t = ( y: number ) => ( y - _o.y ) / _ray.y;
			const ts = t( low ), tp = t( high );
			const ta = Math.max( Math.min( ts, tp ), 0 ), tb = Math.min( Math.max( ts, tp ), FAR );
			if ( ! ( tb > ta ) ) continue;
			add( _p.copy( _o ).addScaledVector( _ray, ta ) );
			add( _p.copy( _o ).addScaledVector( _ray, tb ) );
			// the view's near edge: where its bottom rows reach the ground first
			if ( v.y === - 1 ) {

				_p.copy( _o ).addScaledVector( _ray, ta );
				nx += _p.dot( _x ); ny += _p.dot( _y ); near ++;

			}

		}
		if ( x1 < x0 ) {

			// the view sees no ground: a map round the point under the camera
			add( _p.set( _o.x, low, _o.z ) );

		}
		// the span: the view's extent across the light, in quarter octaves, at most MOST about the
		// near edge
		const extent = Math.max( x1 - x0, y1 - y0, LEAST );
		const span = Math.min( LEAST * 2 ** ( Math.ceil( 4 * Math.log2( extent / LEAST ) ) / 4 ), MOST );
		let cx = ( x0 + x1 ) / 2, cy = ( y0 + y1 ) / 2;
		if ( near > 0 ) {

			nx /= near; ny /= near;
			cx = THREE.MathUtils.clamp( cx, nx - span / 2 + 2, nx + span / 2 - 2 );
			cy = THREE.MathUtils.clamp( cy, ny - span / 2 + 2, ny + span / 2 - 2 );

		}
		// (whole texels)
		const texel = span / this.size;
		cx = Math.round( cx / texel ) * texel;
		cy = Math.round( cy / texel ) * texel;
		// the camera over the map's centre at `top`, looking down the light
		const ly = Math.max( L.y, LOWEST );
		const c = this.camera;
		const cz = ( top - _x.y * cx - _y.y * cy ) / ly;
		c.position.set( 0, 0, 0 ).addScaledVector( _x, cx ).addScaledVector( _y, cy ).addScaledVector( L, cz );
		c.quaternion.setFromRotationMatrix( _basis.makeBasis( _x, _y, L ) );
		c.left = c.bottom = - span / 2;
		c.right = c.top = span / 2;
		// the depth range holds the air from `top` down to `low` across the whole map: the near and
		// far planes face the light, so a level surface climbs along them by the light's slant, up to
		// half a span times ( |x.y| + |y.y| ) from the centre at the corners
		const slant = span / 2 * ( Math.abs( _x.y ) + Math.abs( _y.y ) ) / ly;
		c.near = - slant;
		c.far = ( top - low ) / ly + slant;
		c.updateProjectionMatrix();
		c.updateMatrixWorld();
		this.bias = - BIAS_TEXELS * texel / ( c.far - c.near );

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
