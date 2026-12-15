import { REVISION, Mesh, MeshStandardNodeMaterial, PlaneGeometry, WGSLNodeBuilder, LinearFilter, NearestFilter } from 'three/webgpu';
import type { Camera, Light, Node, RenderTarget, Scene, WebGPURenderer } from 'three/webgpu';
import { missing } from './Internals.ts';

// Patches of three's internals where r187 has no public path, and one build ahead of the frame.
//
// A patch of the bindings (`installBindingPatches`): a render object's bind groups are cloned
// from its build's (NodeBuilderState.createBindings), and a cloned texture binding starts with the
// texture its node held when the material was built; `_createBindings` makes that texture ready on
// the GPU before the first update moves the binding to the node's current one. Once the app has
// put another texture in the node and disposed the first, every new render object of the material
// (a new mesh's shadow draw) uploads the disposed texture again, and it stays on the GPU for good,
// since its dispose event has already fired. The patch starts each
// texture binding at its node's current texture, which is where the first update would move it.
// There is no public path: the build's bindings are three's internal state.
//
// The same hook patches the uniform groups' range bookkeeping (`patchUniformRanges`). r187 records
// which of a group's uniforms changed this frame in a Set (`UniformsGroup._addedIndices`) that it
// empties after every upload and fills again on the next frame's changes. Emptying a Set gives it a
// new hash table, and filling it grows the table again, for every group that changed: about 95 KB a
// frame on high that lived a frame, outlived a minor garbage collection often enough to be promoted,
// and filled the old generation, whose major collections, about every 4 seconds, each put a frame on
// the display a refresh or more late. The patch marks a uniform as recorded with the group's update
// cycle (a number per uniform, in an array kept with the group) and moves the cycle on where three
// empties the Set: the same ranges in the same order, with no allocation once a group's array is
// sized.
//
// And one build ahead of the frame (`primeSharedNodes`). r187 makes some nodes every lit material
// shares inside the first build that needs them, and that build's code differs from every later
// one's, though they draw the same: the light's colour times its shadow and the shadow node's own
// graph (AnalyticLightNode.setupShadow, ShadowNode.setup) are made once, in the first receiver's
// build, which declares the shadow's variable where the graph was made and keeps the product in a
// variable of its own; the camera's world matrix (`cameraWorldMatrix`, made on first use, by the
// environment's reflection) takes its node id there, and a shared uniform group lists its
// uniforms by node id (NodeBuilder._getBindGroup), so the render group's order differs between a
// build that made its own screen-size uniform before that matrix existed and one after. Which
// receiver built first followed the land (the meadow and the vegetation then drawn beside it at render
// order -1, by their distance from the camera), so the code, and the pipelines, a page made
// depended on the path it took to its view. A throwaway receiver of the
// scene's lights and environment builds first, before the loop's first frame, so every receiver
// the frame builds has the later code whatever its order. It makes no pipeline; three keeps the
// shadow map it creates for the real receivers (so the map's first redraw moves to the loop's first
// frame, SunShadow.ts). Paused views drew the same pixels with it as without.
//
// And the graph's depth clears (`ownDepthClears`). r187 clears a render target's depth before the
// first render into it whenever the renderer's flags clear colour but not depth
// (`Renderer._renderScene`, its `depthInitialized` record of the target), and a resize disposes the
// target, which drops that record. So on the frame after every change of the render scale the
// opaque pass (colour cleared, the depth loaded) wiped the depth the vegetation's prepass had just
// drawn into the shared depth (VegetationPrepass.ts), and every shaded draw testing depth for
// equality against it failed: the meadow, the bamboo's leaves and the yunpeng vanished for one
// frame. The graph declares every clear and load of the depth it owns, so it marks each target
// with depth initialised as it binds it, and three adds no clear of its own.
//
// And the comparison samples' form (`installComparisonsAtLevel`). r187 writes every comparison
// sample of the fragment stage as textureSampleCompare, which takes its level from the pixel's
// derivatives, so WGSL allows it only in uniform control flow: a filter of the shadow maps had to
// sample its whole disk for every receiver and select 1 afterwards, even outside the map. For a
// depth texture with one level whose minifying and magnifying filters are the same, the level
// changes nothing: textureSampleCompareLevel, which runs in any control flow, gives the same
// value, and the patch writes that form for such a texture.
// Pages drew the same bytes with it; the shadow maps' filters may then branch round their samples.

type Callable = ( this: unknown, ...args: unknown[] ) => unknown;
type Host = Record<string, unknown>;
type BindGroup = { bindings: { isSampledTexture?: boolean; isUniformsGroup?: boolean; textureNode?: { value: unknown } | null; texture: unknown }[] };

const patched = new WeakSet<object>();
let comparisonsAtLevel = false;

// three's revision, which the patches were written against (r187): another throws
function checkRevision( user: string, revision: string ): void {

	if ( ! /^187(\.|$)/.test( revision ) ) throw missing( 'revision', `${ user } (written for r187, this is r${ revision })` );

}

/** Patches the renderer's bindings (an instance) so that a new bind group's texture bindings start at
 * their node's current texture, not the one the material was built with (see the header). Call after
 * `renderer.init()`. Throws on a three revision other than 187, or on a renderer without the member
 * it patches. */
export function installBindingPatches( renderer: unknown, revision: string = REVISION ): void {

	checkRevision( 'installBindingPatches', revision );
	const bindings = ( renderer as { _bindings?: Host | null } )._bindings;
	if ( typeof bindings?._createBindings !== 'function' ) throw missing( 'Bindings._createBindings', 'installBindingPatches' );
	if ( patched.has( bindings ) ) return;
	patched.add( bindings );

	const create = bindings._createBindings as Callable;
	bindings._createBindings = function ( this: unknown, groups: BindGroup[] ) {

		for ( const group of groups ) for ( const binding of group.bindings ) {

			// (the setter resets the binding's version when the texture changes)
			if ( binding.isSampledTexture && binding.textureNode ) binding.texture = binding.textureNode.value;
			if ( binding.isUniformsGroup ) patchUniformRanges( binding );

		}
		return create.call( this, groups );

	};

}

type Range = { start: number; count: number };
type UniformsGroup = {
	updateRanges: Range[];
	_updateRangeCache: Map<number, Range>;
	// the patch's own: the group's update cycle, the cycle each uniform (by index) was recorded in,
	// and the group they belong to (three's `clone` copies a group's own fields to the clone)
	ponlaiCycle?: number;
	ponlaiRecorded?: Int32Array;
	ponlaiOwner?: object;
};

// Replaces the uniform groups' `addUniformUpdateRange` and `clearUpdateRanges` (on the class three
// does not export, found from a group) with a version that allocates nothing per frame (see the header).
function patchUniformRanges( group: object ): void {

	let proto: Host | null = Object.getPrototypeOf( group );
	while ( proto && ! Object.prototype.hasOwnProperty.call( proto, 'addUniformUpdateRange' ) ) proto = Object.getPrototypeOf( proto );
	if ( ! proto || patched.has( proto ) ) return;
	if ( typeof proto.clearUpdateRanges !== 'function' ) throw missing( 'UniformsGroup.clearUpdateRanges', 'patchUniformRanges' );
	patched.add( proto );
	const buffer = Object.getPrototypeOf( proto ) as Host;
	if ( typeof buffer?.clearUpdateRanges !== 'function' ) throw missing( 'Buffer.clearUpdateRanges', 'patchUniformRanges' );
	const clearBuffer = buffer.clearUpdateRanges as Callable;
	proto.addUniformUpdateRange = function ( this: UniformsGroup, uniform: { index: number; offset: number; itemSize: number } ) {

		const index = uniform.index;
		const cycle = this.ponlaiCycle ??= 1;
		let recorded = this.ponlaiOwner === this ? this.ponlaiRecorded : undefined;
		if ( recorded === undefined || index >= recorded.length ) {

			const grown = new Int32Array( Math.max( 16, index + 1, ( recorded?.length ?? 0 ) * 2 ) );
			if ( recorded ) grown.set( recorded );
			recorded = this.ponlaiRecorded = grown;
			this.ponlaiOwner = this;

		}
		if ( recorded[ index ] === cycle ) return;
		recorded[ index ] = cycle;
		let range = this._updateRangeCache.get( index );
		if ( range === undefined ) {

			range = { start: 0, count: 0 };
			this._updateRangeCache.set( index, range );

		}
		range.start = uniform.offset;
		range.count = uniform.itemSize;
		this.updateRanges.push( range );

	};
	proto.clearUpdateRanges = function ( this: UniformsGroup ) {

		this.ponlaiCycle = ( this.ponlaiCycle ?? 1 ) + 1;
		clearBuffer.call( this );

	};

}

/** Builds one throwaway receiver of `scene`'s lights and environment through the backend's node
 * builder (no pipeline), so the nodes r187 makes inside the first lit build exist before any material
 * the frame draws is built (see the header). Call once, after the lights, their shadows' filters
 * and the scene's environment are in place and before the first frame. Throws on a three revision
 * other than 187, or on a renderer without the members it builds through. */
export function primeSharedNodes( renderer: WebGPURenderer, scene: Scene, camera: Camera, revision: string = REVISION ): void {

	checkRevision( 'primeSharedNodes', revision );
	type Builder = { scene: Scene; material: unknown; camera: Camera; context: Record<string, unknown>; lightsNode: unknown; environmentNode: unknown; build(): void };
	const r = renderer as unknown as { lighting?: { createNode?( lights: Light[] ): unknown }; backend: { createNodeBuilder?( object: Mesh, renderer: unknown ): Builder } };
	if ( typeof r.lighting?.createNode !== 'function' ) throw missing( 'Lighting.createNode', 'primeSharedNodes' );
	if ( typeof r.backend.createNodeBuilder !== 'function' ) throw missing( 'WebGPUBackend.createNodeBuilder', 'primeSharedNodes' );
	const lights: Light[] = [];
	scene.traverseVisible( ( object ) => {

		if ( ( object as Light ).isLight ) lights.push( object as Light );

	} );
	const material = new MeshStandardNodeMaterial();
	const mesh = new Mesh( new PlaneGeometry(), material );
	mesh.receiveShadow = true;
	const builder = r.backend.createNodeBuilder( mesh, renderer );
	builder.scene = scene;
	builder.material = material;
	builder.camera = camera;
	builder.context.material = material;
	builder.lightsNode = r.lighting.createNode( lights );
	builder.environmentNode = ( scene as unknown as { environmentNode?: Node | null } ).environmentNode ?? null;
	builder.build();
	mesh.geometry.dispose();
	material.dispose();

}

/** Marks `target`'s depth as initialised for three, so r187 never clears it on its own: the frame
 * graph decides every clear and load of the depth it owns (see the header). Call as the graph binds
 * a target with depth, before it renders into it. A renderer without three's texture records (the
 * frame graph's tables run it on stand-in renderers) is left alone: in the app `checkRenderer`
 * (Internals.ts) has checked them at start. */
export function ownDepthClears( renderer: unknown, target: RenderTarget ): void {

	// (`get` makes the record when the target has none yet; three's first render then fills it in)
	const textures = ( renderer as { _textures?: { get( target: RenderTarget ): { depthInitialized?: boolean } } } )._textures;
	if ( textures ) textures.get( target ).depthInitialized = true;

}

type CompareTexture = { isDepthTexture?: boolean; isArrayTexture?: boolean; minFilter?: number; magFilter?: number; mipmaps?: unknown[]; generateMipmaps?: boolean };

/** Writes the fragment stage's comparison samples of a depth texture with one level and one filter
 * at level 0, so they may run in any control flow (see the header). Installed once, before any
 * shader is built (lighting/SolarShadow.ts, at its load). Throws on a three revision other than 187
 * or a builder without the method it wraps. */
export function installComparisonsAtLevel( revision: string = REVISION ): void {

	checkRevision( 'installComparisonsAtLevel', revision );
	if ( comparisonsAtLevel ) return;
	const proto = WGSLNodeBuilder.prototype as unknown as Host;
	if ( typeof proto.generateTextureCompare !== 'function' ) throw missing( 'WGSLNodeBuilder.generateTextureCompare', 'installComparisonsAtLevel' );
	comparisonsAtLevel = true;
	const compare = proto.generateTextureCompare as Callable;
	proto.generateTextureCompare = function ( this: { shaderStage: string }, texture: CompareTexture, property: string, uv: string, reference: string, layer: string | null, offset: string | null, stage: string = this.shaderStage ) {

		const filter = texture.minFilter === texture.magFilter && ( texture.minFilter === LinearFilter || texture.minFilter === NearestFilter );
		const oneLevel = texture.isDepthTexture === true && ! texture.generateMipmaps && ( texture.mipmaps?.length ?? 0 ) <= 1;
		if ( stage !== 'fragment' || ! filter || ! oneLevel ) return compare.call( this, texture, property, uv, reference, layer, offset, stage );
		const args = [ property, `${ property }_sampler`, uv ];
		if ( layer && texture.isArrayTexture === true ) args.push( layer );
		args.push( reference );
		if ( offset ) args.push( offset );
		return `textureSampleCompareLevel( ${ args.join( ', ' ) } )`;

	};

}
