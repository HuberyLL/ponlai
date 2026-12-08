import * as THREE from 'three/webgpu';
import { debugFlags } from '../debug/DebugFlags.ts';

// Draws left out of a view before three lists them, by a test of their own for the view's camera.
//
// Draws left out of a view before three lists them: a geometry may carry a test (`cullDrawsOf`)
// that tells, for the camera about to draw, whether a draw over it can show anything; a draw it
// says cannot is culled as if outside the frustum. The plants' level draws (vegetation/
// PlantInstances.ts) are culled on the GPU, but each still costs three its listing, its bindings
// and its indirect draw while its band of distance holds none of its plants, as most of a kind's
// levels do in a given view: the island's plants are a few hundred draws a frame across the
// prepass, the opaque pass, the sea's mirror and the sun's map.
//
// three r187's drawing pipeline (`Renderer.drawingPipeline`, a public but experimental member)
// decides which objects of a scene are listed and offers `isCulled( object, camera )` as the hook
// for other strategies; it is called for every mesh of every render, with the render's camera,
// before the object's `onBeforeRender`. The test is keyed by the geometry, so a copy drawn over the
// same geometry (a depth copy, the sea's mirror's copy) is culled with its mesh.
//
// Rules:
// - A test says a draw cannot show anything only where the draw's own culling would draw no
//   instance for that camera, so the image is the one without it, to the byte.
// - A draw is built before the frame needs it whatever its test: the frame graph's compiles
//   (post/graph/Compile.ts) list every draw (`compilingEveryDraw`), and an object is listed the
//   first time a camera draws its scene, so a draw the warm-up does not reach (the island's plants,
//   built with the first frame) has its pipeline from that frame on, as without the test, where a
//   level first left out would build its pipeline mid-play, the moment the camera reached it.
// - `debugFlags.drawCull = false` lists every draw again, read every render: --toggle
//   "s.flags.drawCull = on" times it.

/** Whether a draw over the geometry can show anything for `camera`. */
export type DrawTest = ( camera: THREE.Camera ) => boolean;

const tests = new WeakMap<THREE.BufferGeometry, DrawTest>();

/** Culls the draws over `geometry` (a mesh's and its copies') for each camera `test` says they
 * cannot show anything for. */
export function cullDrawsOf( geometry: THREE.BufferGeometry, test: DrawTest ): void {

	tests.set( geometry, test );

}

class TestedDrawingPipeline extends THREE.StandardDrawingPipeline {

	// off while the frame graph compiles every draw
	compiling = 0;
	// the cameras each tested object has been listed for
	private readonly listed = new WeakMap<THREE.Object3D, WeakSet<THREE.Camera>>();

	isCulled( object: THREE.Object3D, camera: THREE.Camera ): boolean {

		// (a render bundle is recorded once and drawn with any camera)
		if ( this.compiling === 0 && this._bundleDepth === 0 && debugFlags.drawCull !== false ) {

			const test = tests.get( ( object as THREE.Mesh ).geometry );
			if ( test !== undefined ) {

				let cameras = this.listed.get( object );
				if ( cameras === undefined ) this.listed.set( object, cameras = new WeakSet() );
				// (listed the first time whatever its test, see the header)
				if ( ! cameras.has( camera ) ) cameras.add( camera );
				else if ( ! test( camera ) ) return true;

			}

		}
		return super.isCulled( object, camera );

	}

}

/** Gives the renderer the drawing pipeline that runs the draws' tests (see the header). */
export function installDrawTests( renderer: THREE.WebGPURenderer ): void {

	renderer.drawingPipeline = new TestedDrawingPipeline();

}

/** Runs `compile` with every draw listed whatever its test. */
export function compilingEveryDraw<T>( renderer: THREE.WebGPURenderer, compile: () => T ): T {

	const pipeline = renderer.drawingPipeline as TestedDrawingPipeline;
	if ( ! ( pipeline instanceof TestedDrawingPipeline ) ) return compile();
	pipeline.compiling ++;
	try {

		return compile();

	} finally {

		pipeline.compiling --;

	}

}
