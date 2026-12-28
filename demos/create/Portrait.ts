// How the person who is being made is looked at: they turn before the camera, so that the light on them
// stays a portrait's from every side, and the camera goes between their face and all of them along one way.
// They stand in the right part of the picture; the page lies at its left.
import * as THREE from 'three/webgpu';
import type { Sight } from '../../packages/world/index.ts';

/** the lens (degrees), and how high a picture is at the person: about a face, about all of them (m) */
const FOV = 20, NEAR = 0.46, FAR = 2.15;
/** where in the picture's width they stand, 0 at its left */
const STANDS = 0.775;
/** how soon it gets where it is wanted (s) */
const SOON = 0.16;
/** eyes follow the camera so far to one side, and by the second have given it up (radians) */
const STRAIN = [ 0.5, 0.9 ] as const;

export class Portrait {

	/** from where they are seen, round from straight ahead toward their left; up over the level (radians), and from the face (0) to all of them (1) */
	readonly wanted = { turn: 0.35, lift: 0, far: 0 };
	private readonly now = { turn: 0.35, lift: 0, far: 0 };
	private readonly person: THREE.Object3D;
	private readonly from: number;
	private readonly eye = new THREE.Vector3();

	/** `look`: how the world is seen; `person`: what turns, where they stand; `from`: where the camera stands, round from z toward x. */
	constructor( private readonly look: Sight, person: THREE.Object3D, from: number ) {

		this.person = person;
		this.from = from;
		look.angle = FOV;

	}

	/** A drag, in shares of the picture's height. */
	drag( x: number, y: number ): void {

		const { wanted } = this;
		wanted.turn -= x * 4;
		wanted.lift = Math.min( Math.max( wanted.lift + y * 2, - 0.35 ), 0.9 );

	}

	zoom( by: number ): void { this.wanted.far = Math.min( Math.max( this.wanted.far + by, 0 ), 1 ); }

	/** Goes on for `dt` seconds. `face`: where the middle of the face is over their feet, and how far ahead of them; `height`: how tall they are; `aspect`: how wide the picture is to its height. */
	step( dt: number, face: readonly [ number, number ], height: number, aspect: number ): void {

		const { now, wanted, look, eye, person, from: t } = this, at = person.position, on = 1 - Math.exp( - dt / SOON );
		for ( const k of [ 'turn', 'lift', 'far' ] as const ) now[ k ] += ( wanted[ k ] - now[ k ] ) * on;
		const span = NEAR * ( FAR / NEAR ) ** now.far, away = span / 2 / Math.tan( FOV * Math.PI / 360 ), facing = t - now.turn;
		person.rotation.y = facing;
		// (how much of the way down from the face goes with how much more is seen)
		const down = ( span - NEAR ) / ( FAR - NEAR ), high = face[ 0 ] + ( height * 0.5 - face[ 0 ] ) * down, ahead = face[ 1 ] * ( 1 - down );
		const ways = [ Math.sin( t ) * Math.cos( now.lift ), Math.sin( now.lift ), Math.cos( t ) * Math.cos( now.lift ) ], aside = ( 0.5 - STANDS ) * span * aspect;
		const x = at.x + Math.sin( facing ) * ahead + Math.cos( t ) * aside, y = at.y + high, z = at.z + Math.cos( facing ) * ahead - Math.sin( t ) * aside;
		// (never under the ground)
		eye.set( x + ways[ 0 ] * away, Math.max( y + ways[ 1 ] * away, at.y + 0.08 ), z + ways[ 2 ] * away );
		look.eye = [ eye.x, eye.y, eye.z ];
		look.turn = Math.atan2( x - eye.x, eye.z - z );
		look.lift = Math.atan2( y - eye.y, Math.hypot( x - eye.x, z - eye.z ) );

	}

	/** Where the eyes look, in the person's own space: into the camera, until it stands so far to one side that they would strain. */
	gaze( eyes: THREE.Vector3, ahead: readonly [ number, number, number ] ): [ number, number, number ] {

		const to = this.person.worldToLocal( this.eye.clone() ).sub( eyes ).normalize(), own = new THREE.Vector3( ...ahead ).normalize();
		const much = 1 - THREE.MathUtils.smoothstep( to.angleTo( own ), ...STRAIN );
		return own.lerp( to, much ).normalize().toArray();

	}

	/** Goes where it is wanted at once. */
	settle(): void { Object.assign( this.now, this.wanted ); }

}
