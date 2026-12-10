import * as THREE from 'three/webgpu';
import {
	Fn, If, Loop, texture, textureLoad, uniform, uv, ivec2, int, uint, vec2, vec3, vec4, float, floor, fract,
	clamp, max, min, abs, sqrt, cos, sin, length, mix, smoothstep, step, luminance,
} from 'three/tsl';
import { TEMPORAL } from './Antialiasing.ts';
import { BLUE_NOISE } from './BlueNoise.ts';
import type { QualityProfile } from '../Quality.ts';
import type { ResourceHandle, SizeClass } from './graph/FrameGraph.ts';
import type { PassBuilder, Pipeline, PipelineFrame } from './Pipeline.ts';
type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;
type U = THREE.Node<'uint'>;

// The lens's optional effects: depth of field, motion blur, film grain and chromatic aberration.
//
// The player's tastes (Quality.ts `effects`; no preset sets them, all off by default:
// docs/design/art-direction.md, Post-processing). Each works after the temporal resolve, on the image
// at the output's resolution, as AMD's FSR 2 integration notes place them (FidelityFX-FSR2 README,
// "Placement in the frame": depth of field, motion blur, bloom, film grain, chromatic aberration and
// tone mapping after the upscale). Under `aa=off` they run on the render's image, which the output
// pass then upscales.
//
// - Depth of field and motion blur are passes of their own on the frame graph, after the sharp image
//   (the resolve's image with the bloom added, scene radiance) and before the grade: `dof` reads the
//   sharp image and writes `lensFocus`, `motionBlur` reads whichever came last and writes
//   `lensMotion`. Each runs only while its option is on (the graph's `when`); the warm-up compiles
//   both. The display pass reads the last image the frame drew through texture nodes whose value is
//   set each frame (`shown`, `beginFrame`), as FSR's output and its held copy are read
//   (fsr3/Fsr3Upscaler.ts `source`); the local tone mapping's grid keeps reading the sharp image.
// - Depth of field: a thin lens's circle of confusion at a fixed aperture, c( z ) = K | 1 / f - 1 / z |
//   for a surface at view depth z with the focus at f, at most `maxCoc` (K = the aperture's circle
//   for a surface at infinity with the focus at FOCUS_REF, times FOCUS_REF; in pixels of the image it
//   blurs). So a far focus leaves the far distance nearly sharp and a near one blurs it, and it blurs
//   by depth alone: no band of the screen is blurred for its place on it (no tilt-shift miniature).
//   The focus is the camera's target (the island's controls: `PipelineFrame.focusTarget`, its view
//   depth), or without one the screen centre's depth, averaged in inverse depth over a small grid so
//   a jittered edge at the centre does not move it far. The gather is Gustafsson's single pass ("Bokeh
//   depth of field in a single pass", Blog of Dennis Gustafsson, 2018): samples on a golden-angle
//   spiral out to the largest circle, each taken in the measure its own circle covers the distance to
//   the centre, a sample behind the centre at most twice the centre's circle, so a sharp foreground
//   does not bleed over a blurred background or the other way round.
// - Motion blur (temporal modes only: aa=off has no velocity): the reconstruction filter of McGuire
//   et al. ("A Reconstruction Filter for Plausible Motion Blur", I3D 2012) without its tiles, along the
//   pixel's own motion over the shutter (the share of the frame's motion, Motion.ts's velocity), at
//   most `maxBlur` of the image's height, each sample weighted by which of the two is in front and
//   whether its motion covers the centre. Without the tiles a moving object's blur stays inside its
//   silhouette; the camera's own motion, which moves every pixel, blurs as in full. A still camera
//   over a still scene has no velocity and leaves the image as it is; a paused clock moves nothing.
//   The samples' offsets are shifted per pixel by the blue-noise tile, so few samples show grain
//   rather than copies.
// - Film grain and chromatic aberration are in the display pass's material (PipelineDisplay.ts):
//   the aberration samples the image's red and blue a little in and out toward the frame's corners
//   (none at the centre); the grain is a monochrome value noise of about one 1080p pixel added to the
//   display values, strongest in the midtones, under the dither, at the output's pixels. Its seed
//   steps with the scene clock at 24 per second, so a paused frame is the same at every capture and
//   a jump draws a fresh load's grain.
// - Each is a uniform's switch around its own work (`If`), so off draws the image as it was without
//   them, to the byte.
// Test mode: depth of field, the grain and the aberration hold no state and stay as chosen (a paused
// frame stays bit-identical); motion blur is never drawn (aa=off).

/** The effects' values per option level: [ off, on, high ] for the depth of field and motion blur,
 * [ off, low, medium, high ] for the grain, [ off, on ] for the aberration. Chosen by eye on the
 * island, horizon and meadow views at 4K: the depth of field softens a close view's near and far
 * ground and leaves the ground round the target sharp; the aberration splits red from blue by about
 * three pixels in a 4K frame's corner, as a real lens's lateral colour does. */
export const LENS = {
	// the aperture (the circle of a surface at infinity with the focus at FOCUS_REF) and the largest
	// circle, as shares of the image's height, and the samples
	depthOfField: [ null, { aperture: 0.0012, maxCoc: 0.003, samples: 24 }, { aperture: 0.002, maxCoc: 0.005, samples: 48 } ],
	// the shutter (the share of the frame's motion blurred: 0.5 is a 180 degree shutter), the longest
	// blur as a share of the image's height, and the samples
	motionBlur: [ null, { shutter: 0.25, maxBlur: 0.02, samples: 8 }, { shutter: 0.5, maxBlur: 0.04, samples: 16 } ],
	// the grain's peak-to-peak amplitude in display values at mid grey
	filmGrain: [ 0, 0.025, 0.05, 0.09 ],
	// the red's and blue's shift at the frame's corner, as a share of the output's height
	chromaticAberration: [ 0, 0.0008 ],
} as const;
// the grain's seed steps per second of the scene clock (film's frame rate)
const GRAIN_RATE = 24;
// the depth of field's focus without a target: the screen centre's depth, at most this (m)
const FOCUS_FAR = 2000;
// the focus distance at which `aperture` is the circle of a surface at infinity (m): a close view
// of the land, as the island's play distance
const FOCUS_REF = 70;
// the golden angle (rad)
const GOLDEN = Math.PI * ( 3 - Math.sqrt( 5 ) );

// PCG hash of a uint (O'Neill, "PCG: A Family of Simple Fast Space-Efficient Statistically Good
// Algorithms for Random Number Generation", 2014: its RXS-M-XS output)
const grainHash = Fn( ( [ seed ]: [ U ] ) => {

	const state = seed.mul( 747796405 ).add( 2891336453 );
	const word = state.shiftRight( state.shiftRight( 28 ).add( 4 ) ).bitXor( state ).mul( 277803737 );
	return word.shiftRight( 22 ).bitXor( word );

} ).setLayout( { name: 'grainHash', type: 'uint', inputs: [ { name: 'seed', type: 'uint' } ] } );
// the grain's value at a lattice point, in [ 0, 1 )
const grainAt = Fn( ( [ cell, seed ]: [ V2, U ] ) => {

	const h = grainHash( uint( cell.x ).add( grainHash( uint( cell.y ).add( grainHash( seed ) ) ) ) );
	return float( h ).mul( 1 / 4294967296 );

} ).setLayout( { name: 'grainAt', type: 'float', inputs: [ { name: 'cell', type: 'vec2' }, { name: 'seed', type: 'uint' } ] } );

/** Film grain: value noise at `pixel` (output pixels), one lattice cell per `cell` pixels, in
 * [ -0.5, 0.5 ). */
const grainNoise = Fn( ( [ pixel, cell, seed ]: [ V2, F, U ] ) => {

	const q = pixel.div( cell ).toVar();
	const i = floor( q ).toVar(), f = fract( q ).toVar();
	const w = f.mul( f ).mul( f.mul( - 2 ).add( 3 ) );
	const a = grainAt( i, seed ), b = grainAt( i.add( vec2( 1, 0 ) ), seed );
	const c = grainAt( i.add( vec2( 0, 1 ) ), seed ), d = grainAt( i.add( vec2( 1, 1 ) ), seed );
	return mix( mix( a, b, w.x ), mix( c, d, w.x ), w.y ).sub( 0.5 );

} ).setLayout( { name: 'grainNoise', type: 'float', inputs: [ { name: 'pixel', type: 'vec2' }, { name: 'cell', type: 'float' }, { name: 'seed', type: 'uint' } ] } );

export class LensEffects {

	/** The uniforms (`beginFrame` sets them from the settings and the frame). */
	readonly u = {
		// the focus's view depth (m), 0 for the screen centre's; K (the aperture's share of the image's
		// height times FOCUS_REF, m) and the largest circle (a share of the height); the samples
		focus: uniform( 0 ), aperture: uniform( 0 ), maxCoc: uniform( 1 ), cocSamples: uniform( 1, 'int' ),
		// the shutter, the longest blur (a share of the image's height) and the samples
		shutter: uniform( 0 ), maxBlur: uniform( 1 ), blurSamples: uniform( 1, 'int' ),
		// the grain's amplitude (0 off), its cell (output pixels) and its seed
		grain: uniform( 0 ), grainCell: uniform( 1 ), grainSeed: uniform( 0, 'uint' ),
		// the aberration's shift at the corner (uv of the height, 0 off)
		chromatic: uniform( 0 ),
	};
	private settings: QualityProfile[ 'effects' ] | null = null;
	// the texture nodes that read the last image the frame drew (the display's), and the motion
	// blur's input (the depth of field's image or the sharp one), their values set each frame
	private readonly shownNodes: THREE.TextureNode[] = [];
	private readonly blurInputs: THREE.TextureNode[] = [];
	private textures = { sharp: null as THREE.Texture | null, focus: null as THREE.Texture | null, motion: null as THREE.Texture | null };
	private resources: { focus: ResourceHandle; motion: ResourceHandle | null } | null = null;
	private quads: { focus: THREE.QuadMesh; motion: THREE.QuadMesh | null } | null = null;

	/** Whether the depth of field runs this frame. */
	get focusOn(): boolean { return ( this.settings?.depthOfField ?? 0 ) > 0; }
	/** Whether the motion blur runs this frame (never under aa=off). */
	get motionOn(): boolean { return TEMPORAL && ( this.settings?.motionBlur ?? 0 ) > 0; }

	/** Sets the effects' levels (Quality.ts `effects`), on a running page too. */
	set( effects: QualityProfile[ 'effects' ] ): void {

		this.settings = { ...effects };

	}

	/** A texture node that reads, at `at`, the last image the frame drew before the grade. */
	shown( at: V2 = uv() ): THREE.TextureNode {

		const node = texture( this.textures.sharp!, at );
		this.shownNodes.push( node );
		return node;

	}

	/** The image the grade takes at the screen uv `at` (`sample`: the shown image's node there),
	 * with the chromatic aberration while it is on. */
	aberrated( sample: THREE.TextureNode, at: V2 ): V3 {

		const c = sample.rgb.toVar();
		If( this.u.chromatic.greaterThan( 0 ), () => {

			// the offset from the centre in units of the height (round, whatever the aspect); the shift
			// grows with its cube, `chromatic` at the corner; red is drawn in, blue out
			const d = at.sub( 0.5 ).mul( vec2( this.aspect, 1 ) ).toVar();
			const corner2 = this.aspect.mul( this.aspect ).add( 1 ).mul( 0.25 );
			const shift = d.mul( d.dot( d ).div( corner2.mul( sqrt( corner2 ) ) ) ).mul( this.u.chromatic ).div( vec2( this.aspect, 1 ) ).toVar();
			const red = ( this.shown( at.sub( shift ) ).level( float( 0 ) ) as unknown as V4 ).x;
			const blue = ( this.shown( at.add( shift ) ).level( float( 0 ) ) as unknown as V4 ).z;
			c.assign( vec3( red, c.y, blue ) );

		} );
		return c;

	}

	// the output's width over its height (set with the sizes)
	private readonly aspect = uniform( 16 / 9 );
	private readonly view = new THREE.Vector3();

	/** The grain added to display values `s` at the output pixel `pixel`. */
	grain( s: V3, pixel: V2 ): void {

		If( this.u.grain.greaterThan( 0 ), () => {

			// strongest at mid grey, none at black and white (a parabola in display values)
			const l = clamp( luminance( s ), 0, 1 );
			const n = grainNoise( pixel, this.u.grainCell, this.u.grainSeed );
			s.addAssign( vec3( n.mul( this.u.grain ).mul( l.mul( l.oneMinus() ).mul( 4 ) ) ) );

		} );

	}

	/** Builds the passes' materials and targets on the pipeline's graph, as the display chain builds
	 * (before any node reads `shown`). `size`: the sharp image's size class; `blueNoise`: the
	 * dither's tile (BlueNoise.ts). */
	build( p: Pipeline, size: SizeClass, blueNoise: THREE.Texture ): void {

		const g = p.graph;
		const { sharp, surfaceDepth, velocity } = p.resources;
		const desc = { size, format: THREE.RGBAFormat, type: THREE.HalfFloatType } as const;
		const focus = g.color( 'lensFocus', desc );
		const motion = TEMPORAL && velocity ? g.color( 'lensMotion', desc ) : null;
		this.resources = { focus, motion };
		this.textures = { sharp: g.texture( sharp ), focus: g.texture( focus ), motion: motion ? g.texture( motion ) : null };
		const out = g.extent( size ), render = g.extent( { of: 'render' } );
		const depthMap = texture( g.texture( surfaceDepth ) );
		// the nearest surface's distance along the view at screen uv `at` (the sky far away)
		const depthAt = ( at: V2 ): F => ( textureLoad( depthMap, ivec2( clamp( at.mul( render ), vec2( 0 ), render.sub( 1 ) ) ), int( 0 ) ) as unknown as F ).negate();
		const u = this.u;

		// ---- depth of field (Gustafsson's gather)
		const sharpTex = this.textures.sharp!;
		const focusMat = new THREE.NodeMaterial();
		focusMat.name = 'Lens.DepthOfField';
		focusMat.fragmentNode = Fn( () => {

			const at = uv();
			// (the screen centre's depth: the mean inverse depth of a 3 x 3 grid 2 % of the height
			// apart, the sky's none)
			const inverse = float( 0 ).toVar();
			for ( let y = - 1; y <= 1; y ++ ) for ( let x = - 1; x <= 1; x ++ ) {

				inverse.addAssign( float( 1 ).div( max( depthAt( vec2( 0.5 ).add( vec2( x * 0.02, y * 0.02 ).div( vec2( this.aspect, 1 ) ) ) ), 0.1 ) ) );

			}
			const centre = float( 9 ).div( max( inverse, 9 / FOCUS_FAR ) );
			const f = clamp( mix( centre, u.focus, step( 1e-3, u.focus ) ), 0.1, FOCUS_FAR ).toVar();
			const k = u.aperture.mul( out.y ), maxCoc = max( u.maxCoc.mul( out.y ), 1 ).toVar();
			const coc = ( z: F ): F => min( k.mul( abs( float( 1 ).div( f ).sub( float( 1 ).div( max( z, 0.01 ) ) ) ) ), maxCoc );
			const zc = depthAt( at ).toVar();
			const cc = coc( zc ).toVar();
			const sum = ( texture( sharpTex, at ).level( float( 0 ) ) as unknown as V4 ).rgb.toVar();
			const count = float( 1 ).toVar();
			const n = float( u.cocSamples );
			// (the spiral's spacing: the ring a sample stands for)
			const spacing = maxCoc.div( sqrt( n ) ).mul( 0.5 );
			Loop( u.cocSamples, ( { i } ) => {

				const fi = float( i ).add( 0.5 );
				const r = maxCoc.mul( sqrt( fi.div( n ) ) ).toVar();
				const a = fi.mul( GOLDEN );
				const q = at.add( vec2( cos( a ), sin( a ) ).mul( r ).div( out ) ).toVar();
				const zs = depthAt( q );
				const cs = coc( zs ).toVar();
				// (a sample behind the centre at most twice the centre's circle)
				const limited = mix( cs, min( cs, cc.mul( 2 ) ), step( zc, zs ) );
				const m = smoothstep( r.sub( spacing ), r.add( spacing ), limited );
				const c = ( texture( sharpTex, q ).level( float( 0 ) ) as unknown as V4 ).rgb;
				sum.addAssign( mix( sum.div( count ), c, m ) );
				count.addAssign( 1 );

			} );
			return vec4( sum.div( count ), 1 );

		} )();
		let motionQuad: THREE.QuadMesh | null = null;
		if ( motion && velocity ) {

			// ---- motion blur (McGuire's reconstruction filter without the tiles)
			const velocityMap = texture( g.texture( velocity ) );
			// the motion over the shutter at screen uv `at`, in output pixels (NDC y up, uv y down),
			// at most the longest blur
			const motionAt = ( at: V2 ): V2 => {

				const v = ( textureLoad( velocityMap, ivec2( clamp( at.mul( render ), vec2( 0 ), render.sub( 1 ) ) ), int( 0 ) ) as unknown as V4 ).xy;
				const px = v.mul( vec2( 0.5, - 0.5 ) ).mul( out ).mul( u.shutter ).toVar();
				const len = length( px );
				return px.mul( min( max( u.maxBlur.mul( out.y ), 1 ).div( max( len, 1e-4 ) ), 1 ) );

			};
			const input = texture( sharpTex, uv() );
			this.blurInputs.push( input );
			const inputAt = ( at: V2 ): V3 => {

				const node = texture( sharpTex, at );
				this.blurInputs.push( node );
				return ( node.level( float( 0 ) ) as unknown as V4 ).rgb;

			};
			const noise = texture( blueNoise );
			const motionMat = new THREE.NodeMaterial();
			motionMat.name = 'Lens.MotionBlur';
			motionMat.fragmentNode = Fn( () => {

				const at = uv();
				const colour = ( input.level( float( 0 ) ) as unknown as V4 ).rgb.toVar();
				const vc = motionAt( at ).toVar();
				// (the filter's weights take the half motion, the reach either side of the pixel)
				const lc = length( vc ).mul( 0.5 ).toVar();
				// (under half a pixel's reach the image stays as it is)
				If( lc.greaterThan( 0.5 ), () => {

					const zc = depthAt( at ).toVar();
					// (a depth's softness for which is in front: 2 % of the centre's)
					const soft = max( zc.mul( 0.02 ), 0.05 );
					const self = float( 1 ).div( lc );
					const sum = colour.mul( self ).toVar();
					const weight = self.toVar();
					const n = float( u.blurSamples );
					const pixel = ivec2( at.mul( out ) );
					const jitter = ( textureLoad( noise, ivec2( pixel.x.bitAnd( BLUE_NOISE - 1 ), pixel.y.bitAnd( BLUE_NOISE - 1 ) ), int( 0 ) ) as unknown as V4 ).x.sub( 0.5 );
					Loop( u.blurSamples, ( { i } ) => {

						const t = float( i ).add( 0.5 ).add( jitter ).div( n ).sub( 0.5 ).toVar();
						const q = at.add( vc.mul( t ).div( out ) ).toVar();
						const dist = abs( t ).mul( lc ).mul( 2 );
						const zs = depthAt( q );
						const ls = length( motionAt( q ) ).mul( 0.5 );
						const front = clamp( float( 1 ).sub( zs.sub( zc ).div( soft ) ), 0, 1 );
						const back = clamp( float( 1 ).sub( zc.sub( zs ).div( soft ) ), 0, 1 );
						const cone = ( x: F, v: F ) => clamp( float( 1 ).sub( x.div( max( v, 1e-4 ) ) ), 0, 1 );
						const cylinder = ( x: F, v: F ) => float( 1 ).sub( smoothstep( v.mul( 0.95 ), v.mul( 1.05 ), x ) );
						const w = front.mul( cone( dist, ls ) ).add( back.mul( cone( dist, lc ) ) ).add( cylinder( dist, ls ).mul( cylinder( dist, lc ) ).mul( 2 ) );
						sum.addAssign( inputAt( q ).mul( w ) );
						weight.addAssign( w );

					} );
					colour.assign( sum.div( weight ) );

				} );
				return vec4( colour, 1 );

			} )();
			motionQuad = new THREE.QuadMesh( motionMat );
			motionQuad.name = 'Lens.MotionBlur';

		}
		const focusQuad = new THREE.QuadMesh( focusMat );
		focusQuad.name = 'Lens.DepthOfField';
		this.quads = { focus: focusQuad, motion: motionQuad };
		g.onResize( size, ( width, height ) => { this.aspect.value = width / Math.max( height, 1 ); } );

	}

	/** Declares the passes on the graph, after the sharp image: each reads the image before it and
	 * the nearest surface's depth (the motion blur the velocity too). `readSharp`: what reading the
	 * sharp image declares; `surfaceDepth`, `velocity`: their last versions. Returns what the display
	 * pass declares to read the last image. */
	passes( p: Pipeline, readSharp: ( b: PassBuilder ) => void, surfaceDepth: ResourceHandle, velocity: ResourceHandle | null ): ( b: PassBuilder ) => void {

		const g = p.graph;
		let { focus, motion } = this.resources!;
		const quads = this.quads!;
		g.addPass( 'dof', 'quad', ( b ) => {

			readSharp( b );
			b.read( surfaceDepth );
			focus = b.write( focus );
			return { label: 'depth of field', when: () => this.focusOn, whenLabel: 'depthOfField', quad: quads.focus };

		} );
		if ( motion && quads.motion && velocity ) g.addPass( 'motionBlur', 'quad', ( b ) => {

			readSharp( b );
			b.readOptional( focus );
			b.read( surfaceDepth );
			// (the rain's and spray's overlay, skipped without them, only blends into the velocity)
			b.readOptional( velocity );
			motion = b.write( motion! );
			return { label: 'motion blur', when: () => this.motionOn, whenLabel: 'motionBlur', quad: quads.motion! };

		} );
		return ( b ) => {

			b.readOptional( focus );
			if ( motion ) b.readOptional( motion );

		};

	}

	/** Sets the frame's uniforms and which image each reader takes, from the camera as it is (its
	 * matrices updated), before the graph runs. */
	beginFrame( frame: PipelineFrame, camera: THREE.Camera, outputHeight: number ): void {

		const s = this.settings, u = this.u, t = this.textures;
		const dof = s ? LENS.depthOfField[ s.depthOfField ] : null;
		const blur = s ? LENS.motionBlur[ s.motionBlur ] : null;
		// (the target's view depth; 0, the centre's depth, without one or behind the camera)
		u.focus.value = frame.focusTarget ? Math.max( - this.view.copy( frame.focusTarget ).applyMatrix4( camera.matrixWorldInverse ).z, 0 ) : 0;
		if ( dof ) {

			u.aperture.value = dof.aperture * FOCUS_REF;
			u.maxCoc.value = dof.maxCoc;
			u.cocSamples.value = dof.samples;

		}
		if ( blur ) {

			u.shutter.value = blur.shutter;
			u.maxBlur.value = blur.maxBlur;
			u.blurSamples.value = blur.samples;

		}
		u.grain.value = s ? LENS.filmGrain[ s.filmGrain ] : 0;
		// (about one pixel of a 1080-line image)
		u.grainCell.value = Math.max( outputHeight / 1080, 1 );
		u.grainSeed.value = Math.floor( frame.time * GRAIN_RATE ) >>> 0;
		u.chromatic.value = s ? LENS.chromaticAberration[ s.chromaticAberration ? 1 : 0 ] : 0;
		const afterFocus = this.focusOn ? t.focus! : t.sharp!;
		const shown = this.motionOn ? t.motion! : afterFocus;
		for ( const node of this.blurInputs ) node.value = afterFocus;
		for ( const node of this.shownNodes ) node.value = shown;

	}

}
