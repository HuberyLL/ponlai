import * as THREE from 'three/webgpu';
import { bvec2, bvec3, select, vec2 } from 'three/tsl';

// Choices between two numbers or vectors built as straight-line code.
//
// By a scalar condition three's `select()` is an `if` / `else` that can build its operands twice;
// by a vector condition it is WGSL's `select()`, straight-line code
// (docs/reference/three-behaviour.md, select() of large operands). The types of three's `select()`
// take a scalar condition only, so this module holds the casts.

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;

/** `a` where `condition` holds, else `b`, both built. */
export function selectFloat( condition: THREE.Node<'bool'>, a: F, b: F ): F {

	return ( select( bvec2( condition ) as unknown as THREE.Node<'bool'>, vec2( a ), vec2( b ) ) as unknown as THREE.Node<'vec2'> ).x;

}

export function selectVec3( condition: THREE.Node<'bool'>, a: V3, b: V3 ): V3 {

	return select( bvec3( condition ) as unknown as THREE.Node<'bool'>, a, b );

}

/** Each channel of `a` where that channel of `condition` (a `bvec3`, such as a vector `lessThan`)
 * holds, else of `b`. */
export function selectEach( condition: THREE.Node, a: V3, b: V3 ): V3 {

	return select( condition as unknown as THREE.Node<'bool'>, a, b );

}
