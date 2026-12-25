// Bodies with a fault planted in them, by which the checks of how people move are seen to fail (verify-holds.mjs,
// verify-moves.mjs, tools/game/verify-bodies.mjs).
//
// Each is a Performer (packages/motion) of which one part of a step does something else. A module; it is no command of its
// own.
import { Performer } from '../../packages/motion/index.ts';
import { STEP } from '../../packages/motion/Shown.ts';
import { mul } from '../../packages/motion/quat.ts';

/** A Performer that `change( hands, itself )` has been at. */
export const bodyWith = ( change ) => class extends Performer {

	constructor( ...a ) {

		super( ...a );
		change( this.hands, this );

	}

};

/** `of[ name ]` as it was, and `then` done after it, with what it was given. */
export function after( of, name, then ) {

	const does = of[ name ].bind( of );
	of[ name ] = ( ...a ) => {

		const answer = does( ...a );
		then( ...a );
		return answer;

	};

}

export const nothing = () => {};

/** It goes, and turns, at once as the one does whom it passes to. */
export class Shoved extends Performer {

	travel( ...a ) {

		const { held } = this;
		this.held = held || STEP;
		super.travel( ...a );
		this.held = held;

	}

}
/** It passes from one moment of its library to another at once. */
export class Cut extends Shoved {

	follow( ...a ) {

		super.follow( ...a );
		this.inertia.reset();

	}

}
/** Its feet go as the captured ones do, wherever they then are. */
export class Loose extends Performer {

	fit( ...a ) {

		this.feet.reset();
		super.fit( ...a );

	}

}
/** Its hands do not come to what it holds: nothing is asked of them. */
export const Aloof = bodyWith( ( hands ) => {

	hands.ask = nothing;
	after( hands, 'tell', ( { firm } ) => firm.fill( 0, 0, 2 ) );

} );
/** Its palms stay as the captured ones are. */
export const Unturned = bodyWith( ( hands ) => hands.twist = nothing );
/** What it takes up is in its hands at once, and as they have it. */
export const Snatching = bodyWith( ( { laid } ) => laid.step = () => laid.set() );
/** What it holds goes through it. */
export const Through = bodyWith( ( hands, { touches } ) => touches.clear = nothing );
/** One of its joints is turned about an axis of its own by `by( the frames it has shown )` (rad), as it is drawn. */
export const twisted = ( joint, axis, by ) => bodyWith( ( hands, { shown } ) => {

	let frames = 0;
	after( shown, 'see', () => {

		const half = by( frames ++ ) / 2, q = [ 0, 0, 0, Math.cos( half ) ];
		q[ axis ] = Math.sin( half );
		mul( shown.turns, joint * 4, shown.turns, joint * 4, q, 0 );

	} );

} );
