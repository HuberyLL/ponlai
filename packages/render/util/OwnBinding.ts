import type * as THREE from 'three/webgpu';

// A texture node that is a binding of its own.
//
// three r187 gives every texture node of one texture the same binding: a node's uniform hash is its
// texture's uuid. A kernel that loads one mip level of a texture and stores into another (a mip chain
// built in compute), or that samples a texture and stores into it, then binds one view for all of
// them: every store lands in the first node's level. `ownBinding` adds `key` to the node's hash, so
// each key of a texture is a binding of its own, with the node's own mip level and access. The clones
// three makes of the node (`store()`, `depth()`, `load()`) keep it.

type Hashed = { getUniformHash: ( builder: unknown ) => string; clone: () => Hashed; value: THREE.Texture };

export function ownBinding<T>( node: T, key: string ): T {

	const n = node as unknown as Hashed;
	n.getUniformHash = function ( this: Hashed ) {

		return `${ this.value.uuid }:${ key }`;

	};
	const clone = n.clone;
	n.clone = function ( this: Hashed ) {

		return ownBinding( clone.call( this ), key );

	};
	return node;

}
