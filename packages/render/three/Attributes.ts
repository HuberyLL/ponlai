import type { BufferAttribute, InterleavedBufferAttribute, WebGPURenderer } from 'three/webgpu';
import { missing } from './Internals.ts';

// The renderer's attribute records in three: the release of an attribute's GPU buffer.
//
// The records are three r187's `Renderer._attributes`. The release comes before the attribute's
// geometry is disposed.

type Attribute = BufferAttribute | InterleavedBufferAttribute;
type Records = { delete( attribute: unknown ): unknown };

function records( renderer: WebGPURenderer, user: string ): Records {

	const attributes = ( renderer as unknown as { _attributes?: Records | null } )._attributes;
	if ( ! attributes ) throw missing( 'Renderer._attributes', user );
	return attributes;

}

/**
 * As three frees a geometry's on dispose (r187 Attributes.delete: the buffer destroyed, the
 * renderer's memory info updated).
 */
export function releaseAttribute( renderer: WebGPURenderer, attribute: Attribute ): void {

	records( renderer, 'releaseAttribute (packages/render/three/Attributes.ts)' ).delete( attribute );

}
