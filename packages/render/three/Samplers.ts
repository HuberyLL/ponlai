import type { Texture } from 'three/webgpu';
import { missing } from './Internals.ts';

// A texture's sampler made again on a running page, its texture kept.
//
// three r187 makes a texture's sampler when its version changes, and a new version also uploads the
// texture again, or, for a render target's texture, destroys it and makes an empty one: a baked
// texture would lose what it holds. The sampler alone is made again here as three makes it after a
// texture's disposal (Textures `_destroyTexture`, mirrored): each bind group that binds the texture
// drops its cached GPU groups, and each of its sampler bindings of the texture forgets its version,
// so the next draw makes the sampler from the texture's filtering and binds a new GPU group.

type BindGroup = { bindings: { isSampler?: boolean; texture?: Texture | null; reset(): void }[] };
type Host = {
	_textures?: { get( texture: Texture ): { bindGroups?: Set<BindGroup> } };
	backend?: { get( group: BindGroup ): { groups?: unknown; versions?: unknown } };
};

/** Makes `texture`'s sampler again at its next draw, from its filtering as it is now (its
 * `anisotropy` changed on a running page), without uploading or emptying the texture. */
export function refreshSampler( renderer: unknown, texture: Texture ): void {

	const r = renderer as Host;
	if ( ! r._textures || ! r.backend ) throw missing( 'Renderer._textures', 'refreshSampler (packages/render/three/Samplers.ts)' );
	// (a texture not drawn yet has no bind groups: its first draw makes its sampler)
	const groups = r._textures.get( texture ).bindGroups;
	if ( ! groups ) return;
	for ( const group of groups ) {

		const data = r.backend.get( group );
		data.groups = undefined;
		data.versions = undefined;
		for ( const binding of group.bindings ) if ( binding.isSampler && binding.texture === texture ) binding.reset();

	}

}
