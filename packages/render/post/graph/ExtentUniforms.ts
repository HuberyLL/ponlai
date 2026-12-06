// The frame graph's size uniforms and resize hooks: what follows a size class's pixel size.
//
// A pass reads a size class's pixel size (`extent`) or a texel's size in uv (`texel`) from one vec2
// uniform per class, shared by every caller, and code that owns render targets the graph does not
// (three's bloom chains) follows a class through a hook (`onResize`). FrameGraph.ts owns one of
// these and calls `apply` whenever its extents change (`setExtents`, `rescale`).
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { resolveSize, sizeClassKey, type Extents, type Size, type SizeClass } from './GraphCompiler.ts';

export type Uniform2 = THREE.UniformNode<'vec2', THREE.Vector2>;
// a uniform of a size class, its pixel size or a texel's size
type ExtentNode = { size: SizeClass; node: Uniform2; texel: boolean };
// a resize hook and the size it last had (null: not called yet)
type ResizeHook = { size: SizeClass; hook: ( width: number, height: number ) => void; last: Size | null };

export class ExtentUniforms {

	// every uniform made, and each by its class's key as the class stood when it was last keyed
	private readonly entries: ExtentNode[] = [];
	private readonly nodes = new Map<string, ExtentNode>();
	private readonly hooks: ResizeHook[] = [];

	/** The vec2 uniform of a size class at `extents`: its pixel size, or with `texel` one over it
	 * (computed on the CPU: a shader's own division rounds differently). */
	node( size: SizeClass, texel: boolean, extents: Extents ): Uniform2 {

		const key = keyOf( size, texel );
		let e = this.nodes.get( key );
		if ( ! e ) {

			e = { size, node: uniform( new THREE.Vector2() ) as unknown as Uniform2, texel };
			set( e, extents );
			this.entries.push( e );
			this.nodes.set( key, e );

		}
		return e.node;

	}

	/** Keys the uniforms again by their classes as they stand, after a class's scale changed in
	 * place (FrameGraph.ts `rescale`): a class asked for later at its old scale gets a uniform of its
	 * own, not the rescaled class's. */
	rekey(): void {

		this.nodes.clear();
		for ( const e of this.entries ) if ( ! this.nodes.has( keyOf( e.size, e.texel ) ) ) this.nodes.set( keyOf( e.size, e.texel ), e );

	}

	/** Calls `hook` with a size class's pixel size whenever `apply` changes it, and now when the
	 * extents are already set. */
	onResize( size: SizeClass, hook: ( width: number, height: number ) => void, extents: Extents | null ): void {

		const entry: ResizeHook = { size, hook, last: null };
		this.hooks.push( entry );
		if ( extents ) run( entry, extents );

	}

	/** Sets every uniform at `extents`, and runs the hooks once `ready` (the extents set). */
	apply( extents: Extents, ready: boolean ): void {

		for ( const e of this.entries ) set( e, extents );
		if ( ready ) for ( const entry of this.hooks ) run( entry, extents );

	}

}

function keyOf( size: SizeClass, texel: boolean ): string {

	return `${ sizeClassKey( size ) }${ texel ? '/texel' : '' }`;

}

function set( e: ExtentNode, extents: Extents ): void {

	const s = resolveSize( e.size, extents );
	if ( e.texel ) e.node.value.set( 1 / Math.max( s.width, 1 ), 1 / Math.max( s.height, 1 ) );
	else e.node.value.set( s.width, s.height );

}

function run( entry: ResizeHook, extents: Extents ): void {

	const s = resolveSize( entry.size, extents );
	if ( entry.last && entry.last.width === s.width && entry.last.height === s.height ) return;
	entry.last = s;
	entry.hook( s.width, s.height );

}
