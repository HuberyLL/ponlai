import { Performer, type Choice, type Figure, type Intent, type Load, type Place } from '../../motion/index.ts';
import { motionOf, type Motion } from '../sim/registry.ts';
import type { ActionCall, Vec2, Villager } from '../sim/types.ts';

// What an islander's body is asked to do, read from the rules, and where that brings its figure.
//
// The rules move a point and say what is under way; a body moves as people do. So what is read here is
// an intent alone (packages/motion Performer.ts): where its body will be over the next seconds along its
// path, which way it is to face there, and in which way it is to move, one of the motion library's:
//
// - while it rests, sitting or lying at its seat (`Rest`, GameView `restOf`);
// - at work, the movement its work is made with (sim/registry.ts `Motion`);
// - what it did at once (put down, handed over) is shown afterwards: the body stays where it did
//   it until it has made the movement (`gesture`), then goes after its point;
// - else on its feet.
//
// Of a heavy load only what it is is said, and where it lies in the world. The body takes it up and
// puts it down itself, and has it lie beside it while its hands are at work or it rests, of which the
// rules know nothing.
//
// The figure is where its own steps bring it, some way off its point: nothing slides it there. A body
// further off than walking makes up (the game was moved on, or a save loaded) is put down anew.
//
// Nothing here knows three.js, so a check can step it with the simulation (tools/game/verify-bodies.mjs).

/** Where a body rests while its islander does something at a place: in a posture, at a seat of its own
 * (where its hips come to rest, and the way it faces there: by a fire, on a bed's deck), or at
 * work facing a point. */
export interface Rest {
	posture?: 'sit' | 'lie';
	seat?: Place;
	face?: { x: number; z: number };
}

/** What a step reads of an islander. */
export type Mover = Readonly<Pick<Villager, 'pos' | 'prev' | 'path' | 'facing' | 'action' | 'last'>>;

/** game ticks a second at the game's usual pace: a game run quicker shows its people move quicker */
const USUAL = 60;
/** the longest step a body is posed by (s) */
const STEP = 1 / 30;
/** seconds a gesture is held once its movement is reached, and those after which one that has not
 * been reached is given up */
const HELD = 0.5, GIVEN_UP = 5;
/** m between a figure and its point from which it is put down anew */
const LOST = 16;

export class Drawn {

	/** null: no figure, and its point stands for it */
	performer: Performer | null = null;
	x = 0;
	y = 0;
	z = 0;
	heading = 0;
	private fresh = true;
	// which of its own moments it starts from, in [ 0, 1)
	private pick = 0;
	private last: Villager[ 'last' ] | undefined;
	private under: ActionCall | null = null;
	private gesture: { way: Motion; to: Place; left: number; waited: number } | null = null;
	private load: string | undefined;
	// the way its point goes on from here, and how fast (m a second)
	private readonly way: number[] = [];
	private pace = 0;
	private readonly intent: Intent = { way: 'free', by: 'free', to: null, load: null, lies: null, where: ( ahead, out ) => {

		const { way } = this;
		let left = this.pace * ahead, x = way[ 0 ], z = way[ 1 ];
		for ( let i = 2; i < way.length; i += 2 ) {

			const dx = way[ i ] - x, dz = way[ i + 1 ] - z, d = Math.hypot( dx, dz );
			if ( d > left ) {

				x += dx / d * left;
				z += dz / d * left;
				break;

			}
			x = way[ i ];
			z = way[ i + 1 ];
			left -= d;

		}
		out[ 0 ] = x;
		out[ 1 ] = z;

	} };

	/** Its figure's body, and what it moves by. */
	attach( motions: Choice, body: Figure, pick: number, leftHanded = false ): void {

		this.performer = new Performer( motions, body );
		this.performer.leftHanded = leftHanded;
		this.pick = pick;
		this.fresh = true;

	}

	/**
	 * A frame of `dt` seconds: the body `v` between its last two ticks (`alpha`). `lies`: where the load
	 * it takes up lies, or the one it has put down (null: before it). `ticksPerSecond`:
	 * game ticks a second. `ground`: the height of what it stands on at a point. `kindOf`: the kind of
	 * place a place id names, for its work's movement.
	 */
	step( v: Mover, alpha: number, rest: Rest | null, load: Load | null, lies: Place | null, dt: number, ticksPerSecond: number, ground: ( x: number, z: number ) => number, kindOf?: ( place: unknown ) => string | undefined ): void {

		const { performer, intent, way } = this;
		const x = v.prev.x + ( v.pos.x - v.prev.x ) * alpha, z = v.prev.z + ( v.pos.z - v.prev.z ) * alpha;
		const face = rest?.face, facing = face && Math.hypot( face.x - x, face.z - z ) > 0.05 ? Math.atan2( face.x - x, face.z - z ) : Math.atan2( v.facing.x, v.facing.z );
		if ( ! performer ) {

			this.x = x;
			this.z = z;
			this.y = ground( x, z );
			this.heading = facing;
			return;

		}
		const work = this.read( v, facing, load, kindOf ), { gesture } = this;
		const quick = Math.max( ticksPerSecond / USUAL, 1 );
		intent.way = gesture?.way ?? rest?.posture ?? work ?? 'free';
		intent.load = load;
		intent.lies = lies;
		way.length = 0;
		if ( gesture ) way.push( gesture.to.x, gesture.to.z );
		else {

			way.push( x, z, v.pos.x, v.pos.z );
			if ( v.path ) for ( const p of v.path as readonly Vec2[] ) way.push( p.x, p.z );

		}
		this.pace = Math.hypot( v.pos.x - v.prev.x, v.pos.z - v.prev.z ) * ticksPerSecond / quick;
		// (one that lies down where it is lies there)
		const end = { x: way[ way.length - 2 ], z: way[ way.length - 1 ], turn: facing };
		intent.to = gesture?.to ?? ( rest?.posture ? rest.seat ?? null : end );

		const at = intent.to ?? end;
		if ( this.fresh || Math.hypot( performer.place.x - way[ 0 ], performer.place.z - way[ 1 ] ) > LOST ) {

			this.gesture = null;
			performer.put( intent.way === 'free' ? { x, z, turn: facing } : at, intent.way, this.pick, load, ground );
			this.fresh = false;
			performer.step( 1e-3, intent, ground );

		}
		for ( let left = dt * quick; left > 1e-6; left -= STEP ) performer.step( Math.min( left, STEP ), intent, ground );
		if ( gesture && dt > 0 ) {

			if ( performer.shows === gesture.way ) gesture.left -= dt * quick;
			gesture.waited += dt * quick;
			if ( gesture.left <= 0 || gesture.waited > GIVEN_UP ) this.gesture = null;

		}
		this.x = performer.place.x;
		this.z = performer.place.z;
		this.y = performer.height;
		this.heading = performer.place.turn;

	}

	// The movement of the work under way. What was done at once is over when it is read: it is taken up
	// as a gesture where the body stands, but not at the first reading, before which it was done. What
	// brought it a heavy load, or took one, shows as its taking up or putting down.
	private read( v: Mover, facing: number, load: Load | null, kindOf: ( place: unknown ) => string | undefined = () => undefined ): Motion | null {

		const motion = ( call: ActionCall ): Motion | null => {

			if ( call.tool === 'use' ) return 'mouth';
			if ( call.tool !== 'do' ) return null;
			const args = call.args as { action?: unknown; place?: unknown };
			return motionOf( args.action, kindOf( args.place ) ) ?? null;

		};
		if ( v.last !== this.last ) {

			const way = this.last !== undefined && v.last?.outcome === 'done' && v.last.call !== this.under ? motion( v.last.call ) : null;
			if ( way && load?.id === this.load ) this.gesture = { way, to: { x: v.pos.x, z: v.pos.z, turn: facing }, left: HELD, waited: 0 };
			this.last = v.last;

		}
		this.load = load?.id;
		if ( ! v.action ) return null;
		this.under = v.action.call;
		// (still on its way there)
		if ( v.path ) return null;
		return motion( v.action.call );

	}

}
