// Fixture for ponlai/pass-on-graph (tools/repo/verify-lint.mjs): each line marked `reported` must be
// reported by that rule, and no other line.
import * as THREE from 'three/webgpu';
import { convertToTexture, rtt, vec4 } from 'three/tsl';

const material = new THREE.MeshBasicNodeMaterial();
material.colorNode = rtt( vec4( 1 ) ); // reported
material.colorNode = convertToTexture( vec4( 0.5 ) ); // reported
material.colorNode = THREE.TSL.rtt( vec4( 0 ) ); // reported

// a draw into a target outside a pass, in a file off the rule's list
declare const renderer: THREE.WebGPURenderer;
declare const parts: { renderer: THREE.WebGPURenderer };
declare const r: THREE.WebGPURenderer;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
const target = new THREE.RenderTarget( 4, 4 );
renderer.setRenderTarget( target ); // reported
renderer.render( scene, camera ); // reported
void parts.renderer.renderAsync( scene, camera ); // reported
r.setRenderTarget( null ); // reported
// what it does not see: a draw on a renderer by another name or a quad's (only a `setRenderTarget`
// beside it is caught), and the renderer's other calls
r.render( scene, camera );
new THREE.QuadMesh( material ).render( renderer );
renderer.compute( [] );
