// The player's hand on the camera, whatever device it works through.
//
// The devices tell it what the hand does as it happens (HandInput.ts for a browser's mouse, trackpad
// and keys), and the camera takes it once a frame ( `take` ).
//
// - What the hand moves itself (a drag, a pinch) is taken whole on the frame that comes next. Smoothed,
//   the view trails the hand, which players read as dropped frames.
// - What has no hand behind each frame (a wheel's notch, a held key) eases in and out.
// - Lengths are shares of the frame's height, so a drag turns the view as far in a small window as in a
//   large one.
import { clamp } from './Vec.ts';

/** A place in the frame, from -1 to 1. */
export interface Spot { x: number; y: number }

/** What the hand did in a frame. */
export interface HandStep {
	/** radians; positive to the left, and down */
	yaw: number;
	pitch: number;
	/** natural log of the change of size; negative closer */
	zoom: number;
	/** over the ground, to the right and ahead (views) */
	pan: Spot;
	/** a hold on the ground: where it was taken and where the hand is now */
	hold: { from: Spot; to: Spot } | null;
	/** where the pointer is, if it is over the frame */
	pointer: Spot | null;
}

export interface Keys { turn: number; tilt: number; zoom: number; right: number; ahead: number }

// how long a wheel's notch and a key take to come in (s)
const WHEEL = 0.16, KEY = 0.09;

export class Hand {

	/** how far a drag over the frame's height turns the view (radians) */
	turnRate = 2.4;
	/** what held keys do in a second: turn (radians), size (natural log), way over the ground (views) */
	keyTurn = 1.7;
	keyZoom = 1.4;
	keyPan = 0.9;

	private yaw = 0;
	private pitch = 0;
	private pinched = 0;
	private slid: Spot = { x: 0, y: 0 };
	private wheelLeft = 0;
	private wheelPace = 0;
	private hold: { from: Spot; to: Spot } | null = null;
	private pointer: Spot | null = null;
	private readonly held: Keys = { turn: 0, tilt: 0, zoom: 0, right: 0, ahead: 0 };
	private readonly pace: Keys = { turn: 0, tilt: 0, zoom: 0, right: 0, ahead: 0 };

	/** A drag by shares of the frame's height, to the right and down. */
	turn( right: number, down: number ): void {

		this.yaw -= right * this.turnRate;
		this.pitch += down * this.turnRate;

	}

	/** Takes the view over the ground, to the right and ahead, by shares of its height. */
	slide( right: number, ahead: number ): void { this.slid = { x: this.slid.x + right, y: this.slid.y + ahead }; }

	pinch( zoom: number ): void { this.pinched += zoom; }

	wheel( zoom: number ): void {

		// (turned the other way it answers at once)
		this.wheelLeft = clamp( ( zoom * this.wheelLeft < 0 ? 0 : this.wheelLeft ) + zoom, - 2.5, 2.5 );

	}

	/** What the held keys ask for, each from -1 to 1. */
	keys( keys: Partial<Keys> ): void { Object.assign( this.held, keys ); }

	takeHold( at: Spot ): void { this.hold = { from: at, to: at }; }
	moveHold( to: Spot ): void { if ( this.hold ) this.hold.to = to; }
	letGo(): void { this.hold = null; }
	point( at: Spot | null ): void { this.pointer = at; }

	/** Drops what is under way: the page lost its keys, or something else takes the camera. */
	drop(): void {

		this.yaw = this.pitch = this.pinched = this.wheelLeft = this.wheelPace = 0;
		this.slid = { x: 0, y: 0 };
		this.hold = null;
		for ( const k of Object.keys( this.held ) as ( keyof Keys )[] ) this.held[ k ] = this.pace[ k ] = 0;

	}

	/** Ends what is still dying away of the hand's last motion; what it does now goes on. */
	rest(): void {

		this.yaw = this.pitch = this.pinched = this.wheelLeft = this.wheelPace = 0;
		this.slid = { x: 0, y: 0 };
		Object.assign( this.pace, this.held );

	}

	take( dt: number ): HandStep {

		// the wheel's way, from rest to rest
		const rate = 2 / WHEEL, e = Math.exp( - rate * dt ), b = this.wheelPace + rate * this.wheelLeft;
		let left = ( this.wheelLeft + b * dt ) * e;
		this.wheelPace = ( b - rate * ( this.wheelLeft + b * dt ) ) * e;
		if ( Math.abs( left ) < 1e-4 && Math.abs( this.wheelPace ) < 1e-3 ) left = this.wheelPace = 0;
		const wheel = this.wheelLeft - left;
		this.wheelLeft = left;
		// a key's pace comes in and dies away; its way in the frame is that pace's sum
		const ease = Math.exp( - dt / KEY ), way = ( k: keyof Keys ): number => {

			const to = this.held[ k ], off = this.pace[ k ] - to, gone = to * dt + off * KEY * ( 1 - ease );
			this.pace[ k ] = Math.abs( off * ease ) < 1e-4 ? to : to + off * ease;
			return gone;

		};
		const step: HandStep = {
			yaw: this.yaw + way( 'turn' ) * this.keyTurn,
			pitch: this.pitch + way( 'tilt' ) * this.keyTurn,
			zoom: this.pinched + wheel + way( 'zoom' ) * this.keyZoom,
			pan: { x: this.slid.x + way( 'right' ) * this.keyPan, y: this.slid.y + way( 'ahead' ) * this.keyPan },
			hold: this.hold, pointer: this.pointer,
		};
		this.yaw = this.pitch = this.pinched = 0;
		this.slid = { x: 0, y: 0 };
		return step;

	}

}
