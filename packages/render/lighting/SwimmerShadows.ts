import * as THREE from 'three/webgpu';
import { Fn, If, float, int, vec2, vec4, uniform, texture, uv, positionWorld, log2, max, min, clamp, smoothstep, step } from 'three/tsl';
import type { FrameGraph } from '../post/graph/FrameGraph.ts';
import { compileQuad } from '../post/graph/Compile.ts';
import type { WaveMaps } from '../ocean/WaveMaps.ts';
import { refractedSunDirection } from './RefractedSun.ts';

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;

// The shadows of what swims in the water on what lies under it.
//
// The refracted sun's map (RefractedSun.ts) is drawn only when the sun turns, so a swimmer moving
// over the floor cannot go into it. This map is drawn every frame instead, along the same refracted
// sun, from the swimmers' own meshes: the island hands over a caster mesh per kind that casts
// (`add`: life/SeaLife.ts), sharing the kind's instances and posed by the same vertex stage, so a
// fin, a tail, a flapping wing and every fish of a school cast their own shape. A school's shadow is
// its fish's.
//
// What it holds: per texel, the share of it that a body covers (red) and that share times the
// covering body's height over the water level (green), the highest body where two overlap. It is
// drawn at MAP texels with 4 samples, resolved, then averaged 2 by 2 into its layer of the wave
// maps' array target (WaveMaps.ts `swimmerLayer`, LAYER texels), whose mip chain is made again after
// it: the materials lit under the water read the wave maps already, and the land's material binds
// all of the 16 sampled textures WebGPU guarantees a stage, so the map takes no texture of its own.
// The map covers the water the camera sees, from the surface down to REACH (`fit`, each frame): the
// camera's view rays followed at most FAR past where they enter the water, bounded across the
// light, the span rounded up to a quarter of an octave and centred on whole texels, so a still
// camera keeps the same map and a moving one does not make the shadows crawl. Its depth range faces
// the light, which is slanted, so it is widened by the slant across the span to hold the water's
// whole layer at the map's edges as at its centre. Whether any caster
// is drawn is known only once the swimmers have moved (`render`, after the frame's life step).
//
// The penumbra: the water's particles scatter the beam forward by a small angle (shared.ts
// `forwardAngle`, rms along one axis), so a shadow lying h metres along the ray under its caster
// is blurred over about 2 forwardAngle h, beside which the sun's own half a degree is small: a
// body close over the floor casts a sharp shadow, one high over it a faint, wide one. A receiver
// (`swimmerShade`) reads the blockers' mean height round it from a coarse level (about a metre),
// takes the blur's width from its gap under them, and reads the cover at the level whose texels
// are half that width, in four taps a quarter of it apart (a box of the width, about). This is the
// percentage-closer soft shadow's blocker search and variable filter (Fernando 2005, "Percentage-
// Closer Soft Shadows", SIGGRAPH sketches) on a map that can be filtered, as the variance and
// moment shadow maps are. A tap's cover counts only where its bodies stand above the receiver.
// Only the key is shaded: the light the water scatters in from every side keeps reaching under a
// swimmer.

// the drawn map's size (texels) and samples; the layer's size, the wave maps' (WaveMaps.ts RES)
const MAP = 1024;
const SAMPLES = 4;
const LAYER = MAP / 2;
// how deep under the water level the map reaches (m), and how high over it its casters may rise
const REACH = 12;
const TOP = 1.5;
// the farthest a view ray is followed past where it enters the water (m), and the map's least and
// most span (m)
const FAR = 90;
const LEAST = 24;
const MOST = 96;
// the coarse level's texel (m): how widely a receiver looks for the blockers over it
const SEARCH = 1;
// the coarsest level read: the wave maps' last (WaveMaps.ts MIPS); half its texel, in the map's uv
const MOST_LEVEL = 3;
const EDGE = 0.5 / ( LAYER >> MOST_LEVEL );
// a blocker counts only this far (m) over the receiver, so a body does not shade the floor it
// touches through the map's texels
const LIFT = 0.05;

// the camera's view, in normalized device coordinates: its corners, its edges' middles, its centre
const VIEW = [ - 1, 0, 1 ].flatMap( ( x ) => [ - 1, 0, 1 ].map( ( y ) => new THREE.Vector2( x, y ) ) );

const _sun = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3();
const _near = new THREE.Vector3(), _far = new THREE.Vector3(), _ray = new THREE.Vector3(), _p = new THREE.Vector3();
const _basis = new THREE.Matrix4();

export class SwimmerShadows {

	readonly target = new THREE.RenderTarget( MAP, MAP, {
		type: THREE.HalfFloatType, format: THREE.RGFormat, samples: SAMPLES, depthBuffer: true,
		generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
	} );
	readonly camera = new THREE.OrthographicCamera();
	// world to the map's clip space
	readonly matrix = uniform( new THREE.Matrix4() );
	// the map's span (m) and the level of the blocker search
	readonly span = uniform( 64 );
	readonly searchLevel = uniform( 0 );
	// 1 while the map holds this frame's casters, 0 when the view sees no water or no caster is
	// drawn (nothing is read)
	readonly active = uniform( 0 );
	private readonly scene = new THREE.Scene();
	private readonly casters: THREE.Mesh[] = [];
	private readonly material: THREE.NodeMaterial[] = [];
	private readonly clear = new THREE.Color();
	// the drawn map averaged 2 by 2 into the layer: each of the layer's texel centres lies on a corner
	// of four of the map's, where the bilinear sample is their mean
	private readonly reduce: THREE.QuadMesh;

	constructor() {

		this.target.texture.name = 'swimmer-shadows';
		this.scene.name = 'swimmer shadows';
		const material = new THREE.NodeMaterial();
		material.name = 'swimmer shadows reduce';
		material.fragmentNode = vec4( texture( this.target.texture, uv() ).xy, 0, 1 );
		material.depthTest = material.depthWrite = false;
		material.blending = THREE.NoBlending;
		material.toneMapped = false;
		this.reduce = new THREE.QuadMesh( material );

	}

	/** A caster: a mesh of the swimmers' instances (sharing their geometry, so drawing what they
	 * draw) whose material places them (`positionNode`, the swimmers' own pose at this frame). */
	add( geometry: THREE.BufferGeometry, positionNode: V3, name: string, waterLevel: F ): void {

		const material = new THREE.NodeMaterial();
		material.name = `${ name } shadow`;
		material.positionNode = positionNode;
		material.fragmentNode = vec4( 1, positionWorld.y.sub( waterLevel ), 0, 1 );
		// (fins and wings are thin, and a body may be seen from its inside along the light)
		material.side = THREE.DoubleSide;
		material.blending = THREE.NoBlending;
		material.toneMapped = false;
		material.fog = false;
		const mesh = new THREE.Mesh( geometry, material );
		mesh.name = material.name;
		mesh.frustumCulled = false;
		mesh.matrixAutoUpdate = false;
		this.scene.add( mesh );
		this.casters.push( mesh );
		this.material.push( material );

	}

	/** Fits the map to the water `view` sees, before the frame's draw (the frame loop): `level` the
	 * water level, `sunDir` the key's direction in the air. */
	fit( view: THREE.Camera, level: number, sunDir: THREE.Vector3 ): void {

		// the light's frame: z toward the light, y the world's -z across it, x completing it
		const L = refractedSunDirection( sunDir, _sun );
		_y.set( 0, 0, - 1 ).addScaledVector( L, L.z ).normalize();
		_x.crossVectors( _y, L );
		// where the view's rays cross the water from the surface to REACH, across the light
		let x0 = Infinity, x1 = - Infinity, y0 = Infinity, y1 = - Infinity, nx = 0, ny = 0, near = 0;
		const add = ( p: THREE.Vector3 ) => {

			const a = p.dot( _x ), b = p.dot( _y );
			x0 = Math.min( x0, a ); x1 = Math.max( x1, a ); y0 = Math.min( y0, b ); y1 = Math.max( y1, b );

		};
		view.updateMatrixWorld();
		for ( const v of VIEW ) {

			_near.set( v.x, v.y, - 1 ).unproject( view as THREE.PerspectiveCamera );
			_far.set( v.x, v.y, 1 ).unproject( view as THREE.PerspectiveCamera );
			_ray.subVectors( _far, _near ).normalize();
			const o = _near;
			// the stretch of the ray between the surface (or the near plane, under it) and REACH, at
			// most FAR long
			const t = ( y: number ) => _ray.y === 0 ? ( o.y > y ? Infinity : 0 ) : ( y - o.y ) / _ray.y;
			const ta = Math.max( Math.min( t( level ), t( level - REACH ) ), 0 ), tb = Math.min( Math.max( t( level ), t( level - REACH ) ), ta + FAR );
			if ( ! ( tb > ta ) ) continue;
			add( _p.copy( o ).addScaledVector( _ray, ta ) );
			add( _p.copy( o ).addScaledVector( _ray, tb ) );
			// the view's near edge: where the bottom rows meet the water first
			if ( v.y === - 1 ) {

				nx += _p.copy( o ).addScaledVector( _ray, ta ).dot( _x ); ny += _p.dot( _y ); near ++;

			}

		}
		if ( x1 < x0 ) {

			this.active.value = 0;
			return;

		}
		// the span: the view's extent across the light, in quarter octaves, at most MOST about the near edge
		const extent = Math.max( x1 - x0, y1 - y0, LEAST );
		const span = Math.min( LEAST * 2 ** ( Math.ceil( 4 * Math.log2( extent / LEAST ) ) / 4 ), MOST );
		let cx = ( x0 + x1 ) / 2, cy = ( y0 + y1 ) / 2;
		if ( near > 0 ) {

			nx /= near; ny /= near;
			cx = THREE.MathUtils.clamp( cx, nx - span / 2 + 2, nx + span / 2 - 2 );
			cy = THREE.MathUtils.clamp( cy, ny - span / 2 + 2, ny + span / 2 - 2 );

		}
		// (whole texels of the layer, which are whole texels of the drawn map)
		const texel = span / LAYER;
		cx = Math.round( cx / texel ) * texel;
		cy = Math.round( cy / texel ) * texel;
		// the camera over the map's centre, TOP over the water level, looking down the light
		const c = this.camera;
		c.coordinateSystem = view.coordinateSystem;
		const cz = ( level + TOP - _x.y * cx - _y.y * cy ) / L.y;
		c.position.set( 0, 0, 0 ).addScaledVector( _x, cx ).addScaledVector( _y, cy ).addScaledVector( L, cz );
		c.quaternion.setFromRotationMatrix( _basis.makeBasis( _x, _y, L ) );
		c.left = c.bottom = - span / 2;
		c.right = c.top = span / 2;
		// the depth range holds the water from TOP over its level to REACH under it across the whole
		// map: the near and far planes face the light, so the level climbs along them by the light's
		// slant, up to half a span times ( |x.y| + |y.y| ) from the centre at the corners
		const slant = span / 2 * ( Math.abs( _x.y ) + Math.abs( _y.y ) ) / L.y;
		c.near = - slant;
		c.far = ( TOP + REACH ) / L.y + slant;
		c.updateProjectionMatrix();
		c.updateMatrixWorld();
		this.matrix.value.multiplyMatrices( c.projectionMatrix, c.matrixWorldInverse );
		this.span.value = span;
		this.searchLevel.value = Math.min( Math.log2( SEARCH / texel ), MOST_LEVEL );
		this.active.value = 1;

	}

	/** Draws the map into its layer of `waves`' target, then that target's mip chain (the graph's
	 * pass, `swimmerShadowsPass`). */
	render( renderer: THREE.WebGPURenderer, waves: WaveMaps ): void {

		if ( this.active.value === 0 ) return;
		// (the frame's life step has set the casters' counts by now; the receivers read `active` as
		// it stands at their draw, after this pass)
		if ( ! this.casters.some( ( m ) => ( m.geometry as THREE.InstancedBufferGeometry ).instanceCount > 0 ) ) {

			this.active.value = 0;
			return;

		}
		const tex = waves.target.texture;
		if ( waves.target.width !== LAYER ) throw new Error( `SwimmerShadows: the wave maps are ${ waves.target.width } texels wide, the layer ${ LAYER }` );
		const state = THREE.RendererUtils.resetRendererState( renderer, {} as THREE.RendererUtils.RendererState );
		try {

			renderer.setScissorTest( false );
			renderer.setClearColor( this.clear.setRGB( 0, 0, 0 ), 0 );
			renderer.setRenderTarget( this.target );
			renderer.render( this.scene, this.camera );
			renderer.setRenderTarget( waves.target, waves.swimmerLayer );
			tex.generateMipmaps = true;
			this.reduce.render( renderer );

		} finally {

			tex.generateMipmaps = false;
			THREE.RendererUtils.restoreRendererState( renderer, state );

		}

	}

	/** Compiles the casters' pipelines into the map and the reduction's into `waves`' layer (once the
	 * casters are in, before the first frame): the graph's warm-up passes over a callback pass, so the
	 * first frame with a swimmer in view would build them. */
	async prepare( renderer: THREE.WebGPURenderer, waves: WaveMaps ): Promise<void> {

		if ( this.casters.length === 0 ) return;
		this.camera.coordinateSystem = renderer.coordinateSystem;
		const state = THREE.RendererUtils.resetRendererState( renderer, {} as THREE.RendererUtils.RendererState );
		try {

			renderer.setRenderTarget( this.target );
			await renderer.compileAsync( this.scene, this.camera );
			renderer.setRenderTarget( waves.target, waves.swimmerLayer );
			await compileQuad( renderer, this.reduce ).done;

		} finally { THREE.RendererUtils.restoreRendererState( renderer, state ); }

	}

}

/** The share of the key the swimmers leave at point `p`, its ray toward the light `L` (unit, up);
 * `spread` the blur's width per metre along the ray (2 forwardAngle); `waves` the wave maps that
 * hold the map's layer. Explicit levels: any branch. */
export function swimmerShade( map: SwimmerShadows, waves: WaveMaps, waterLevel: F, p: V3, L: V3, spread: F ): F {

	return Fn( () => {

		const lit = float( 1 ).toVar();
		If( map.active.greaterThan( 0.5 ), () => {

			const clip = map.matrix.mul( vec4( p, 1 ) );
			const st = vec2( clip.x.mul( 0.5 ).add( 0.5 ), clip.y.mul( - 0.5 ).add( 0.5 ) ).toVar();
			// none past the map, fading over its last 3 %
			const edge = smoothstep( 0, 0.03, min( min( st.x, st.y ), min( st.x.oneMinus(), st.y.oneMinus() ) ) ).toVar();
			If( edge.greaterThan( 0 ), () => {

				const height = p.y.sub( waterLevel ).toVar();
				// (the wave maps' target repeats: a read stays half a texel of the coarsest level inside the
				// map, so no footprint reaches round to the far side)
				const read = ( at: THREE.Node<'vec2'>, level: F ) => texture( waves.target.texture, clamp( at, EDGE, 1 - EDGE ) ).depth( int( waves.swimmerLayer ) ).level( level ).xy;
				// the blockers over the point: their mean height round it, and the gap along the ray
				const around = read( st, map.searchLevel );
				const over = around.y.div( max( around.x, 1e-4 ) );
				const gap = max( over.sub( height ), 0 ).div( max( L.y, 0.2 ) );
				// the blur's width (m), the level whose texel is half of it, the taps a quarter apart
				const width = gap.mul( spread ).toVar();
				// (no blocker over it: no width, and the finest level)
				const level = clamp( log2( max( width.mul( 0.5 ).mul( LAYER ).div( map.span ), 1 ) ), 0, MOST_LEVEL );
				const step4 = width.mul( 0.25 ).div( map.span );
				const cover = float( 0 ).toVar();
				for ( const [ sx, sy ] of [ [ - 1, - 1 ], [ 1, - 1 ], [ - 1, 1 ], [ 1, 1 ] ] ) {

					const tap = read( st.add( vec2( sx, sy ).mul( step4 ) ), level );
					const top = tap.y.div( max( tap.x, 1e-4 ) );
					cover.addAssign( tap.x.mul( step( height.add( LIFT ), top ) ) );

				}
				lit.assign( float( 1 ).sub( cover.mul( 0.25 ).mul( edge ) ) );
			} );

		} );
		return lit;

	} )();

}

/** The map's draw on the frame graph, ahead of the scene passes that read it (the terrain and the
 * floor's life under the water). */
export function swimmerShadowsPass<Frame>( g: FrameGraph<Frame>, renderer: THREE.WebGPURenderer, map: () => SwimmerShadows, waves: () => WaveMaps | null ): void {

	g.addPass( 'swimmerShadows', 'callback', () => ( {
		label: 'swimmer shadows', size: { of: 'fixed', width: MAP, height: MAP }, neverCull: true,
		run: () => {

			const w = waves();
			if ( w ) map().render( renderer, w );

		},
	} ) );

}
