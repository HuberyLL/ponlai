import * as THREE from 'three/webgpu';

// The camera's flight to something the player asked to see: it keeps its heading, pitch and distance.
//
// The camera's flight to something the player asked to see (an event at the right edge,
// docs/design/ui.md): the pivot glides there with the camera beside it, so the heading, the pitch
// and the distance stay the player's own (another distance when asked for). It eases in and out on
// real time, longer for a longer way, and any press, wheel or key of the player's ends it where it
// is.

/** The camera's controls as the flight moves them: their pivot. */
export interface FlightControls { target: THREE.Vector3; minDistance: number; maxDistance: number }

const _v = new THREE.Vector3(), _offset = new THREE.Vector3();

export class Flight {

	/** the camera's controls, given by the app (FrontStart.ts) */
	controls: FlightControls | null = null;
	private readonly camera: THREE.PerspectiveCamera;
	private readonly from = new THREE.Vector3();
	private readonly to = new THREE.Vector3();
	private scale: [ number, number ] = [ 1, 1 ];
	private at = 0;
	private length = 0;
	private start = NaN;

	constructor( camera: THREE.PerspectiveCamera, canvas: HTMLCanvasElement ) {

		this.camera = camera;
		const stop = () => {

			this.length = 0;

		};
		canvas.addEventListener( 'pointerdown', stop );
		canvas.addEventListener( 'wheel', stop, { passive: true } );
		addEventListener( 'keydown', stop );

	}

	/** Fly to a point of the world, `distance` metres from it (default: as far as now). */
	go( point: THREE.Vector3, distance?: number ): void {

		if ( ! this.controls ) return;
		this.from.copy( this.controls.target );
		this.to.copy( point );
		const now = this.camera.position.distanceTo( this.from ), way = this.from.distanceTo( point );
		this.scale = [ 1, distance === undefined ? 1 : distance / now ];
		this.length = 420 + Math.min( way / now, 1.6 ) * 480 + Math.abs( Math.log( this.scale[ 1 ] ) ) * 300;
		this.at = 0;
		this.start = NaN;

	}

	/** Per frame, before the marks are placed. */
	update( now: number ): void {

		if ( this.length === 0 || ! this.controls ) return;
		if ( Number.isNaN( this.start ) ) this.start = now;
		const t = Math.min( ( now - this.start ) / this.length, 1 ), e = t * t * t * ( t * ( 6 * t - 15 ) + 10 );
		// (the step from the last frame's place, so the controls' own arithmetic stays undisturbed)
		const { target } = this.controls, zoom = ( x: number ) => Math.exp( Math.log( this.scale[ 1 ] ) * x );
		_offset.subVectors( this.camera.position, target ).multiplyScalar( zoom( e ) / zoom( this.at ) );
		target.copy( _v.lerpVectors( this.from, this.to, e ) );
		this.camera.position.copy( target ).add( _offset );
		this.at = e;
		if ( t === 1 ) this.length = 0;

	}

}
