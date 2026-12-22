import * as THREE from 'three/webgpu';
import {
	Fn, If, Loop, clamp, exp, float, floor, int, ivec2, max, min, positionView, screenCoordinate, smoothstep, texture, textureLoad, uniform, vec2, vec3, vec4,
} from 'three/tsl';
import { pipelineQuad } from '../three/DrawBuilds.ts';
import { depthMaterial } from '../vegetation/VegetationPrepass.ts';
import { PLANT_LISTS, type PlantInstances } from '../vegetation/PlantInstances.ts';
import type { FrameGraph } from './graph/FrameGraph.ts';
import type { ResourceHandle } from './graph/GraphCompiler.ts';

// The highlight of what the player points at: the object itself lit up over the finished image.
//
// The highlight (docs/design/ui.md) of an object of the scene: its own pixels grow brighter and keep
// their texture, more so toward its silhouette, and a faint glow lies round it. It is laid over the
// finished image at the canvas's size, so no exposure, bloom or grade changes it. Its passes run
// only while something is highlighted: a frame with nothing highlighted runs none of them.
//
// - Mask: copies of the highlighted meshes (`copies`, sharing their geometry, their vertex stage and
//   their cut-out) drawn alone with the frame's camera, unjittered. Two slots, so one highlight can
//   fade while another comes; each writes two channels, where it covers the pixel and where it
//   stands in front of everything else there (against the nearest surface's depth, with `bias`
//   metres of grace). A crown lights leaf by leaf: what shows through its gaps stays as it was.
// - Blur: a separable Gaussian of the mask, its width a slot's own. It tells how near a pixel is to
//   the silhouette, gaps narrower than the blur closed: the rim inside it and the glow outside.
// - Light: two draws on the canvas. The first multiplies the image up (`gain`), which keeps the
//   object's texture and shading; the second lays the pale colour over it (`lift`, `rim`, `glow`),
//   which shows in deep shadow, where a product of nothing is nothing. What is hidden behind
//   something shows as a faint flat shape of the same colour (`behind`); with `behind` 0 the object
//   ends where it is hidden, as an outcrop does at the ground it is bedded in. On sand in the sun
//   nothing can grow brighter than the ground, so the image also dims a little round the object
//   (`shade`), in a ring outside the glow; on dark ground that hardly shows.
//
// Cost: 2 to 3 % of the GPU's frame on ultra at native 4K while something is highlighted (a figure
// the least, a single crown the most), about 12 % with a whole bamboo grove that fills the view;
// nothing otherwise.
//
// Rules: the copies are the pass's own scene, never the world's, so nothing else draws them. Each is
// made once and given again (`copied`): three keeps a render object, and its uniform buffers, for
// every object it has drawn, so a copy for each thing the pointer passes would pile them up.

// (a slot's plants are drawn from the kinds' list of its index)
const SLOTS = PLANT_LISTS;
const TAPS = 8;

/** How a slot's highlight is drawn: shares of 0..1 in display values. */
export interface HighlightStyle {
	colour: THREE.Color;
	/** the blur's standard deviation (device px): the rim's and the glow's reach */
	sigma: number;
	/** how much brighter the object's own pixels grow (1: twice) */
	gain: number;
	/** the colour laid over all of the object, and over its rim */
	lift: number;
	rim: number;
	/** the colour laid round the object, at its silhouette */
	glow: number;
	/** how much the image dims round the object */
	shade: number;
	/** the colour of the object's shape where something hides it; 0: it ends there, rim and glow with it */
	behind: number;
	/** metres of grace before a surface in front hides the object */
	bias: number;
}

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V4 = THREE.Node<'vec4'>;

interface Slot {
	group: THREE.Group;
	box: THREE.Box3;
	strength: THREE.UniformNode<'float', number>;
	colour: THREE.UniformNode<'color', THREE.Color>;
	// gain, lift, rim, glow
	light: THREE.UniformNode<'vec4', THREE.Vector4>;
	// sigma, behind, shade
	shape: THREE.UniformNode<'vec3', THREE.Vector3>;
	bias: number;
}

const slotOf = ( object: THREE.Object3D | null ) => ( object?.userData.highlightSlot as number | undefined ) ?? 0;
const _v = new THREE.Vector3(), _clip = new THREE.Vector4(), _m = new THREE.Matrix4();

class Highlight {

	private readonly scene = new THREE.Scene();
	private readonly slots: Slot[] = Array.from( { length: SLOTS }, () => ( {
		group: new THREE.Group(), box: new THREE.Box3(), strength: uniform( 0 ), colour: uniform( new THREE.Color( 1, 1, 1 ) ),
		light: uniform( new THREE.Vector4() ), shape: uniform( new THREE.Vector3( 4, 0, 0 ) ), bias: 0.3,
	} ) );
	private readonly materials = new WeakMap<THREE.Material, THREE.Material>();
	// the copies made: a mesh's by the geometry drawn of it, and a plant kind's draws' by theirs
	private readonly copied = new WeakMap<THREE.Mesh, WeakMap<THREE.BufferGeometry, THREE.Mesh>>();
	private readonly planted = new WeakMap<THREE.BufferGeometry, THREE.Mesh>();
	// the rectangle the highlights lie in, device pixels (x0, y0, x1, y1)
	private readonly bounds = uniform( new THREE.Vector4() );
	private surface: THREE.Node<'float'> | null = null;
	private graph: FrameGraph<unknown> | null = null;
	private readonly channel = uniform( 0 ).onObjectUpdate( ( { object } ) => slotOf( object ) );
	private readonly bias = uniform( 0 ).onObjectUpdate( ( { object } ) => this.slots[ slotOf( object ) ].bias );
	// whether what hides it counts as covered (1) or the object ends there (0)
	private readonly whole = uniform( 1 ).onObjectUpdate( ( { object } ) => this.slots[ slotOf( object ) ].shape.value.y > 0 ? 1 : 0 );

	constructor() {

		this.scene.name = 'highlight';
		for ( const s of this.slots ) this.scene.add( s.group );

	}

	/** Whether anything is highlighted, so the passes run. */
	get active(): boolean {

		return this.slots.some( ( s ) => s.strength.value > 0.002 && s.group.children.length > 0 );

	}

	/** Highlight `meshes` (copies) in `slot`; `box` holds them in the world. An empty list clears it. */
	set( slot: number, meshes: readonly THREE.Object3D[], box?: THREE.Box3 ): void {

		const s = this.slots[ slot ];
		s.group.clear();
		for ( const m of meshes ) {

			m.userData.highlightSlot = slot;
			s.group.add( m );

		}
		if ( box ) s.box.copy( box );

	}

	/** The world box of a slot's object as it moves. */
	move( slot: number, box: THREE.Box3 ): void {

		this.slots[ slot ].box.copy( box );

	}

	/** A slot's strength (0: gone) and style this frame. */
	style( slot: number, strength: number, style: HighlightStyle ): void {

		const s = this.slots[ slot ];
		s.strength.value = strength;
		s.colour.value.copy( style.colour );
		s.light.value.set( style.gain, style.lift, style.rim, style.glow );
		s.shape.value.set( style.sigma, style.behind, style.shade );
		s.bias = style.bias;

	}

	/** Copies of the meshes under `root` for the mask, each following its mesh. */
	copies( root: THREE.Object3D ): THREE.Mesh[] {

		const out: THREE.Mesh[] = [];
		root.traverse( ( o ) => {

			const mesh = o as THREE.Mesh;
			if ( ! mesh.isMesh || ! mesh.visible || Array.isArray( mesh.material ) ) return;
			out.push( this.copy( mesh ) );

		} );
		return out;

	}

	/** One mesh's copy, or its `geometry`'s in its place (a part of it): the same one each time. */
	copy( mesh: THREE.Mesh, geometry = mesh.geometry ): THREE.Mesh {

		const material = this.mask( mesh.material as THREE.Material );
		const skinned = ( mesh as THREE.SkinnedMesh ).isSkinnedMesh ? mesh as THREE.SkinnedMesh : null;
		let ofMesh = this.copied.get( mesh );
		if ( ! ofMesh ) this.copied.set( mesh, ofMesh = new WeakMap() );
		const made = ofMesh.get( geometry );
		const copy = made ?? ( skinned ? new THREE.SkinnedMesh( geometry, material ) : new THREE.Mesh( geometry, material ) );
		copy.material = material;
		if ( skinned ) {

			( copy as THREE.SkinnedMesh ).bindMode = skinned.bindMode;
			( copy as THREE.SkinnedMesh ).bind( skinned.skeleton, skinned.bindMatrix );

		}
		if ( made ) return made;
		ofMesh.set( geometry, copy );
		copy.frustumCulled = false;
		copy.matrixAutoUpdate = false;
		// (the mesh's place as it is drawn, taken as the copy is)
		copy.updateMatrixWorld = () => {

			copy.matrixWorld.copy( mesh.matrixWorld );
			if ( skinned ) ( copy as THREE.SkinnedMesh ).bindMatrixInverse.copy( skinned.bindMatrixInverse );

		};
		return copy;

	}

	/** Copies of plants of one kind (their places in the kind's list) for `slot`, their near level
	 * whole: a few instanced draws, however many plants there are. They draw what the slot was last
	 * given of the kind, so they go to `set` in the same frame. */
	plants( slot: number, kind: PlantInstances, which: readonly number[] ): THREE.Mesh[] {

		return kind.list( slot, which ).map( ( { geometry, material, draw } ) => {

			// (the geometry is the draw's and the list's own)
			let mesh = this.planted.get( geometry );
			if ( mesh ) return mesh;
			this.planted.set( geometry, mesh = new THREE.Mesh( geometry, this.mask( material ) ) );
			mesh.frustumCulled = false;
			mesh.userData.plantDraw = draw;
			mesh.userData.plantList = slot;
			return mesh;

		} );

	}

	/** Builds the mask's pipelines of `meshes` ahead, off the frame. */
	async compile( meshes: readonly THREE.Object3D[] ): Promise<void> {

		await this.graph?.latent( 'highlightMask', meshes );

	}

	// the mask's material of a mesh's: its vertex stage and cut-out, the two channels as its colour
	private mask( source: THREE.Material ): THREE.Material {

		let m = this.materials.get( source ) as THREE.MeshBasicNodeMaterial | undefined;
		if ( m ) return m;
		const s = source as THREE.MeshStandardNodeMaterial;
		m = depthMaterial( s, true );
		// (a plain cut-out: the coverage's dither moves from frame to frame)
		if ( ! m.alphaTest && ( s.alphaTestNode || s.opacityNode ) ) m.alphaTestNode = float( 0.5 );
		m.colorWrite = true;
		m.depthTest = false;
		m.depthWrite = false;
		m.side = THREE.DoubleSide;
		m.blending = THREE.CustomBlending;
		m.blendEquation = m.blendEquationAlpha = THREE.MaxEquation;
		m.blendSrc = m.blendSrcAlpha = THREE.OneFactor;
		m.blendDst = m.blendDstAlpha = THREE.OneFactor;
		m.fog = false;
		m.toneMapped = false;
		const { channel, bias, whole } = this, surface = this.surface!;
		m.outputNode = Fn( () => {

			// in front of every surface there, fading over half the grace
			const seen = smoothstep( bias.mul( - 1 ), bias.mul( - 0.5 ), positionView.z.sub( surface ) );
			const a = vec2( max( seen, whole ), seen );
			return vec4( a.mul( float( 1 ).sub( channel ) ), a.mul( channel ) );

		} )();
		m.name = `${ source.name || 'object' } highlight`;
		this.materials.set( source, m );
		return m;

	}

	// the rectangle of the highlighted boxes on the canvas, with room for the blur
	private frame( camera: THREE.Camera, width: number, height: number ): void {

		let x0 = Infinity, y0 = Infinity, x1 = - Infinity, y1 = - Infinity;
		_m.multiplyMatrices( camera.projectionMatrix, camera.matrixWorldInverse );
		for ( const s of this.slots ) {

			if ( s.strength.value <= 0.002 || s.group.children.length === 0 ) continue;
			const room = s.shape.value.x * 3 + 8, { min: lo, max: hi } = s.box;
			for ( let i = 0; i < 8; i ++ ) {

				_v.set( i & 1 ? hi.x : lo.x, i & 2 ? hi.y : lo.y, i & 4 ? hi.z : lo.z );
				_clip.set( _v.x, _v.y, _v.z, 1 ).applyMatrix4( _m );
				if ( _clip.w <= 0.05 ) {

					x0 = y0 = 0;
					x1 = width;
					y1 = height;
					continue;

				}
				const x = ( _clip.x / _clip.w * 0.5 + 0.5 ) * width, y = ( 0.5 - _clip.y / _clip.w * 0.5 ) * height;
				x0 = Math.min( x0, x - room );
				x1 = Math.max( x1, x + room );
				y0 = Math.min( y0, y - room );
				y1 = Math.max( y1, y + room );

			}

		}
		this.bounds.value.set( x0, y0, x1, y1 );

	}

	/** Declares the passes after the canvas's own (PipelinePasses.ts, last). */
	declare<Frame extends { camera: THREE.Camera }>( g: FrameGraph<Frame>, canvas: ResourceHandle, surfaceDepth: ResourceHandle ): void {

		this.graph = g as unknown as FrameGraph<unknown>;
		const size = { of: 'canvas' } as const;
		const desc = { size, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, filter: 'linear' } as const;
		let mask = g.color( 'highlightMask', desc ), across = g.color( 'highlightBlurX', desc ), field = g.color( 'highlightBlur', desc );
		const extent = g.extent( size ), surfaceSize = g.extent( { of: 'render' } ), texel = g.texel( size );
		const surfaceMap = texture( g.texture( surfaceDepth ) );
		this.surface = ( textureLoad( surfaceMap, ivec2( floor( screenCoordinate.xy.mul( surfaceSize ).div( extent ) ) ) ) as unknown as V4 ).x;
		const when = () => this.active, whenLabel = 'highlighted';
		const inside = () => {

			const p = screenCoordinate.xy, b = this.bounds;
			return p.x.greaterThan( b.x ).and( p.y.greaterThan( b.y ) ).and( p.x.lessThan( b.z ) ).and( p.y.lessThan( b.w ) );

		};
		g.addPass( 'highlightMask', 'scene', ( b ) => {

			b.read( surfaceDepth );
			mask = b.write( mask, { clear: true } );
			return {
				label: 'highlight', when, whenLabel, scene: this.scene, camera: ( f ) => f.camera,
				run: ( f ) => {

					this.frame( f.camera, extent.value.x, extent.value.y );
					const r = g.renderer, alpha = r.getClearAlpha();
					r.setClearAlpha( 0 );
					r.render( this.scene, f.camera );
					r.setClearAlpha( alpha );

				},
			};

		} );
		const blur = ( from: THREE.Texture, along: V2 ) => {

			const map = texture( from ), material = new THREE.NodeMaterial();
			material.fragmentNode = Fn( () => {

				const sum = vec4( 0 ).toVar(), uv = screenCoordinate.xy.mul( texel ).toVar();
				If( inside(), () => {

					const weights = float( 0 ).toVar();
					// taps a third of the deviation apart, out to 2.7 of it
					const stepOf = vec2( this.slots[ 0 ].shape.x, this.slots[ 1 ].shape.x ).div( 3 ).toVar();
					Loop( { start: int( - TAPS ), end: int( TAPS ), type: 'int', condition: '<=' }, ( { i } ) => {

						const k = float( i ).toVar(), w = exp( k.mul( k ).div( - 18 ) ).toVar();
						const at = ( s: F ) => texture( map, uv.add( along.mul( texel ).mul( k.mul( s ) ) ) ).level( float( 0 ) ) as unknown as V4;
						sum.addAssign( vec4( at( stepOf.x ).xy, at( stepOf.y ).zw ).mul( w ) );
						weights.addAssign( w );

					} );
					sum.divAssign( weights );

				} );
				return sum;

			} )();
			return new THREE.QuadMesh( material );

		};
		const blurX = blur( g.texture( mask ), vec2( 1, 0 ) ), blurY = blur( g.texture( across ), vec2( 0, 1 ) );
		g.addPass( 'highlightBlurX', 'quad', ( b ) => {

			b.readOptional( mask );
			across = b.write( across );
			return { label: 'highlight', when, whenLabel, quad: blurX };

		} );
		g.addPass( 'highlightBlurY', 'quad', ( b ) => {

			b.readOptional( across );
			field = b.write( field );
			return { label: 'highlight', when, whenLabel, quad: blurY };

		} );
		const fieldMap = texture( g.texture( field ) ), maskMap = texture( g.texture( mask ) );
		// what each slot gives at a pixel: how far it is lit (its rim included), how much of the colour
		// lies over it and how far it is dimmed
		const light = () => {

			const at = ivec2( screenCoordinate.xy ).toVar(), last = ivec2( extent.sub( 1 ) );
			const load = ( map: THREE.TextureNode, x: number, y: number ) => textureLoad( map, ivec2( clamp( vec2( at.add( ivec2( x, y ) ) ), vec2( 0 ), vec2( last ) ) ) ) as unknown as V4;
			const f = load( fieldMap, 0, 0 ).toVar();
			// the mask's own edge, softened over a pixel: it has one sample
			const m = load( maskMap, 0, 0 ).mul( 4 ).toVar();
			for ( const [ x, y ] of [ [ 1, 0 ], [ - 1, 0 ], [ 0, 1 ], [ 0, - 1 ] ] ) m.addAssign( load( maskMap, x, y ) );
			m.divAssign( 8 );
			return this.slots.map( ( s, k ) => {

				const pick = ( v: V4 ): V2 => k === 0 ? v.xy : v.zw;
				const own = pick( m ).toVar(), near = pick( f ).toVar();
				const rim = own.y.mul( float( 1 ).sub( smoothstep( 0.45, 1, near.x ) ) ).toVar();
				const gain = own.y.add( rim.mul( 0.6 ) ).mul( s.light.x ).mul( s.strength );
				const round = min( near.y.mul( float( 1 ).sub( own.x ) ).mul( 2 ), 1 ).toVar();
				const over = own.y.mul( s.light.y ).add( rim.mul( s.light.z ) ).add( round.mul( s.light.w ) ).add( max( own.x.sub( own.y ), 0 ).mul( s.shape.y ) ).mul( s.strength );
				// (nothing at the silhouette, where it would cancel the glow on ground of a middling
				// brightness; whole where the blur has fallen to a third)
				const shade = round.sqrt().mul( float( 1 ).sub( round ) ).mul( 2.6 ).mul( s.shape.z ).mul( s.strength );
				return { gain, over: min( over, 1 ), shade };

			} );

		};
		let target = canvas;
		const draw = ( name: string, node: THREE.Node<'vec4'>, src: THREE.BlendingSrcFactor, dst: THREE.BlendingDstFactor ) => {

			const pipeline = new THREE.RenderPipeline( g.renderer, node );
			pipeline.outputColorTransform = false;
			const material = pipelineQuad( pipeline ).material as THREE.NodeMaterial;
			material.blending = THREE.CustomBlending;
			material.blendSrc = src;
			material.blendDst = dst;
			material.blendSrcAlpha = THREE.ZeroFactor;
			material.blendDstAlpha = THREE.OneFactor;
			material.depthTest = material.depthWrite = false;
			g.addPass( name, 'chain', ( b ) => {

				b.readOptional( field );
				b.readOptional( mask );
				target = b.write( target, { blend: name } );
				return { label: 'highlight', when, whenLabel, pipeline };

			} );

		};
		// (the source times the image, added to the image: the image times 1 + the source)
		draw( 'highlightGain', Fn( () => {

			const out = vec3( 0 ).toVar();
			If( inside(), () => {

				for ( const { gain } of light() ) out.addAssign( vec3( gain ) );

			} );
			return vec4( out, 0 );

		} )(), THREE.DstColorFactor, THREE.OneFactor );
		draw( 'highlightOver', Fn( () => {

			const out = vec4( 0 ).toVar();
			If( inside(), () => {

				light().forEach( ( { over, shade }, k ) => {

					// (the shade covers the image without adding colour)
					const a = over.toVar(), cover = min( a.add( shade ), 1 ).toVar();
					out.assign( vec4( vec3( this.slots[ k ].colour as unknown as THREE.Node<'vec3'> ).mul( a ), cover ).add( out.mul( float( 1 ).sub( cover ) ) ) );

				} );

			} );
			return out;

		} )(), THREE.OneFactor, THREE.OneMinusSrcAlphaFactor );

	}

}

/** The page's highlight (one canvas, one frame graph). */
export const highlight = new Highlight();
export type { Highlight };
