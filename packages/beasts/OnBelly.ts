// A body that goes on its belly: every part of it comes by the place where its head was, and nothing of it slips to a side.
//
// Its head winds from side to side of the way it goes, and that bends its track; the body lies on the track, each joint as far behind the
// one before as its bone is long, and pushes itself off in the bends. So a snake that stands lies as it came, and one that turns goes round
// through the same bend from its neck to its tail. Its weight lies on the ground: it follows that, bridges what is hollow, and where its
// way crosses its own body it goes over that. When it stands it lifts its head to look about, and its tongue tells it what is there.
import { bearingOf } from './Bearing.ts';
import { Bent } from './Bent.ts';
import { Bones } from './Body.ts';
import { Fight } from './Fight.ts';
import type { GroundAt } from './FourLegs.ts';
import { Goer, type Means, type Wish } from './Goer.ts';
import { borne, Heads, necksOf } from './Heads.ts';
import type { LongHead } from './LongBody.ts';
import { Beating, Wings, type Beat, type Flies } from './Wings.ts';
import { about, add, after, angle, blend, clamp, cross, dot, ease, facing, laid, mix, size, Spring, sub, turned, unit, wander, type Turn, type Vec } from './turns.ts';

/** Lengths are parts of its own. */
export interface Creeps {
	/** the bends of its way: how long each is, and how far it goes to a side */
	bends: { long: number; side: number };
	/** its tightest turn */
	tight: number;
	/** how much of it it lifts to look about, and how high */
	lifts: { long: number; high: number };
}
const PYTHON: Creeps = { bends: { long: 0.36, side: 0.034 }, tight: 0.13, lifts: { long: 0.24, high: 0.085 } };
/** One with many heads bears them all high, and does not lay them down to go. */
const MANY_HEADED: Creeps = { ...PYTHON, lifts: { long: 0.3, high: 0.15 } }, UPRIGHT = 0.72;
/** One with wings goes with its breast up, for them to be clear of the ground. */
const WITH_WINGS: Creeps = { ...PYTHON, lifts: { long: 0.34, high: 0.13 } }, RAISED = 0.55;
/** How it beats them: they help it along, and do not bear it. Shut they lie along its back, as a roof. */
const FLIES: Omit<Flies, 'beat' | 'ease'> = { rate: 1.9, beats: [ 2, 4 ], glides: [ 0.9, 2 ], bends: 0.45, shut: { wrist: [ 0.6, 0.12, 0.34 ], hand: [ 0.13, 0.05, - 1 ], inner: [ 0.45, 1, 0 ], outer: [ 0.45, 1, 0 ] } };

const AHEAD: Vec = [ 0, 0, 1 ], LEFT: Vec = [ 1, 0, 0 ], UP: Vec = [ 0, 1, 0 ];

/** The speed that those of so long a body are told by ( m/s ): by the root of its length, as all that goes on the ground. */
export const creepsBy = ( long: number ): number => Math.sqrt( 2.9 * long );
/** the most that its bends take its head to a side, over the first of them */
const WINDS = 1.28;
/** How broad the lane is that a snake takes up, to either side of its way ( m ): its bends and its own body. */
export const laneOf = ( long: number, thick: number ): number => WINDS * PYTHON.bends.side * long + 1.2 * thick;
/** The bend that it comes round in ( m ), with what it takes to begin it. */
export const bendOf = ( long: number ): number => 1.25 * PYTHON.tight * long;
/** How it can turn and stop. */
export const meansOf = ( long: number ): Means => ( { starts: 0.05, brakes: 0.09, bends: 0.2, turns: creepsBy( long ) * 0.16 / ( PYTHON.tight * long ) } );

export class OnBelly {

	readonly body: LongHead;
	readonly bones: Bones;
	readonly goer: Goer;
	/** how far forward a move has shot it ( of its height ) */
	private shot = 0;
	/** what it does when it fights, and how it bends by it */
	readonly fight: Fight;
	private readonly bent: Bent;
	/** where its head is, once that is laid over how it lies */
	private root: Vec = [ 0, 0, 0 ];
	time = 0;

	private readonly means: Means;
	private readonly usual: Means;
	private readonly ground: GroundAt;
	private readonly seed: number;
	private readonly creeps: Creeps;
	/** how long each bone of it is, and how thick it is there ( m ) */
	private readonly links: number[];
	private readonly thick: readonly number[];
	/** where its head was, the last of them where it is now */
	private track: { s: number; x: number; z: number }[] = [];
	/** how far along its bends it is ( rad ) */
	private wound: number;
	/** where its joints are, and how far each lies on what of itself it has crossed */
	private joints: Vec[] = [];
	private over: number[];
	private readonly lifted = new Spring();
	/** what heads it has besides the first, and the joint they grow from: such a one goes with its necks up */
	private readonly heads: Heads;
	private readonly chest: number;
	/** its wings, if it has any, how they beat, how far they are folded, and the joint they grow from */
	private readonly wings: { all: Wings; beating: Beating; shut: Spring; on: number } | null;
	private gaze: Vec;
	/** its tongue: where in its mouth it lies, how far it comes out, when it does so next, and since when it is out */
	private readonly tongue: readonly number[];
	private next = 1.5;
	private since = 9;

	/** `open`: whether it may lie across a place; `beat`: how wings beat, for one that has them */
	constructor( body: LongHead, ground: GroundAt, at: { x: number; z: number; heading: number }, seed = 1, open: ( x: number, z: number ) => boolean = () => true, beat?: Beat ) {

		this.body = body;
		this.ground = ground;
		this.seed = seed;
		this.bones = new Bones( body );
		const L = body.long, { spine } = body, all = meansOf( L );
		this.means = { ...all };
		this.usual = all;
		const necks = necksOf( body );
		this.creeps = necks.length ? MANY_HEADED : body.wings.length ? WITH_WINGS : PYTHON;
		const easy = creepsBy( L );
		this.wings = beat && body.wings.length ? { all: new Wings( body, { ...FLIES, beat, ease: easy }, easy, seed ), beating: new Beating( FLIES, Math.sqrt( body.wings[ 0 ].long ), seed ), shut: new Spring( 1 ), on: spine.indexOf( body.up[ body.wings[ 0 ].bones[ 0 ] ] ) } : null;
		this.heads = new Heads( necks, body.at, seed, L / 3 );
		this.chest = necks.length ? spine.indexOf( body.up[ necks[ 0 ][ 0 ] ] ) : 0;
		this.goer = new Goer( this.means, at.x, at.z, at.heading );
		this.links = spine.map( ( b, i ) => i + 1 < spine.length ? size( sub( body.at[ spine[ i + 1 ] ], body.at[ b ] ) ) : L / spine.length );
		this.thick = [ ...body.girth ?? spine.map( () => 0.025 * L ), 0 ];
		this.over = this.links.map( () => 0 );
		const high = 0.2 * L, slow = clamp( Math.sqrt( high / 1.1 ), 0.5, 3 );
		this.fight = new Fight( { high, front: 0, slow, runs: 0.62 * easy, creeps: true, bears: bearingOf( body ) } );
		this.bent = new Bent( this.fight, this.links.reduce( ( all, l ) => [ ...all, all[ all.length - 1 ] + l ], [ 0 ] ), 0.44, [ 1, 1 ] );
		this.over.push( 0 );
		this.tongue = body.hangs.find( ( { kind } ) => kind === 'tongue' )?.bones ?? [];
		this.wound = seed * 2.4;
		// (it lies as if it had come from behind, round what stands there)
		const long = this.creeps.bends.long * L, n = 260, each = 1.3 * L / n;
		let { x, z, heading } = at, bend = 0;
		const came: { x: number; z: number }[] = [];
		for ( let i = 0; i <= n; i ++ ) {

			if ( i % 8 === 0 ) bend = this.cameBy( x, z, heading, bend, open );
			const d = i * each, side = this.aside( this.wound - 2 * Math.PI * d / long ) * ease( 0, 0.05, 1 );
			came.push( { x: x + Math.cos( heading ) * side, z: z - Math.sin( heading ) * side } );
			x -= Math.sin( heading ) * each;
			z -= Math.cos( heading ) * each;
			heading += bend * each;

		}
		for ( const { x, z } of came.reverse() ) {

			const last = this.track[ this.track.length - 1 ];
			this.track.push( { s: last ? last.s + Math.hypot( x - last.x, z - last.z ) : 0, x, z } );

		}
		const s = Math.sin( at.heading ), c = Math.cos( at.heading );
		this.gaze = [ s, 0, c ];
		this.lay();

	}
	/** How its way bends on from a place backwards ( rad a metre ): the one of a few arcs that runs into the least, the straightest of those, and rather as it does already. */
	private cameBy( x: number, z: number, heading: number, was: number, open: ( x: number, z: number ) => boolean ): number {

		const { body: { long: L }, creeps: { tight } } = this, STEPS = 6, far = 0.3 * L / STEPS;
		let best = 0, least = Infinity;
		for ( const part of [ 0, 0.35, - 0.35, 0.8, - 0.8 ] ) {

			const bend = part / ( tight * L );
			let a = x, b = z, h = heading, costs = 0.1 * Math.abs( part ) + 0.05 * Math.abs( bend - was ) * tight * L;
			for ( let k = 0; k < STEPS; k ++ ) {

				a -= Math.sin( h ) * far;
				b -= Math.cos( h ) * far;
				h += bend * far;
				if ( ! open( a, b ) ) costs += 1 + 0.2 * ( STEPS - k );

			}
			if ( costs < least ) { least = costs; best = bend; }

		}
		return best;

	}
	/** Where its head is. */
	get at(): Vec { return this.joints[ 0 ]; }

	/** How far to the left of its way its head goes in a bend. */
	private aside( wound: number ): number { return this.creeps.bends.side * this.body.long * ( Math.sin( wound ) + 0.28 * Math.sin( 0.53 * wound + this.seed ) ); }

	step( dt: number, wish: Wish ): void {

		const { goer, body: { long: L }, creeps: { bends, tight } } = this;
		this.time += dt;
		const { fight } = this, asks = fight.step( dt, goer ), eyes = fight.eyes;
		if ( asks ) wish = asks; else if ( fight.leads ) wish = { heading: goer.heading, speed: 0, look: eyes };
		// (it cannot turn where it lies: the slower it goes the slower it comes round)
		this.means.turns = 0.004 + goer.speed / ( tight * L );
		// (who fights does all of it as hard as it can)
		const { usual, means } = this, hard = fight.does ? 6 : 1;
		means.starts = usual.starts * hard;
		means.brakes = usual.brakes * hard;
		means.bends = usual.bends * hard;
		// (one that is to turn has to go for it)
		const off = Math.abs( angle( wish.heading - goer.heading ) );
		goer.step( dt, off > 0.6 && wish.speed > 0 ? { ...wish, speed: wish.speed * 1.6 } : wish );
		// (as it strikes all of it shoots forward; it does not draw that back again)
		const on = fight.of( 'ahead' ), shoots = Math.max( 0, on - this.shot ) * fight.body.high;
		this.shot = on;
		if ( shoots ) { goer.x += Math.sin( goer.heading ) * shoots; goer.z += Math.cos( goer.heading ) * shoots; }
		this.wound += goer.speed * dt / ( bends.long * L ) * 2 * Math.PI;
		const side = this.aside( this.wound ), s = Math.sin( goer.heading ), c = Math.cos( goer.heading ), x = goer.x + c * side, z = goer.z - s * side, { track } = this, last = track[ track.length - 1 ], far = Math.hypot( x - last.x, z - last.z );
		const now = { s: last.s + far, x, z };
		if ( track.length > 1 && now.s - track[ track.length - 2 ].s < L / 400 ) track[ track.length - 1 ] = now; else if ( far > 0 ) track.push( now );
		while ( track[ 1 ].s < now.s - 1.25 * L ) track.shift();
		// ---- it looks about where it stands, and at what it is told to
		const stands = ease( 0.06, 0.02, goer.speed / creepsBy( L ) ), looks = wish.look ? 1 : ease( - 0.15, 0.3, wander( 0.09 * this.time, this.seed + 5 ) );
		this.lifted.step( this.chest || this.wings ? mix( this.chest ? UPRIGHT : RAISED, 1, stands * looks ) : Math.max( stands * looks, 0.12 ), 0.22 / Math.sqrt( L / 10 ), dt );
		const head = this.joints[ 0 ], neck = this.joints[ 2 ], way = unit( [ head[ 0 ] - neck[ 0 ], 0, head[ 2 ] - neck[ 2 ] ] ), left = cross( UP, way ), to = wish.look ? unit( sub( wish.look, head ) ) : unit( add( add( way, left, ( 0.1 + 0.9 * this.lifted.value ) * wander( 0.23 * this.time, this.seed ) ), UP, - 0.06 + 0.1 * wander( 0.31 * this.time, this.seed + 2 ) ) );
		// (no further round than its neck lets it)
		const aim = unit( blend( way, to, ease( - 0.7, 0.5, to[ 0 ] * way[ 0 ] + to[ 2 ] * way[ 2 ] ) * 0.9 ) );
		this.bent.step( dt, head, way, eyes );
		// (nor does it look round to whom it has behind it: its head would turn over)
		const at = eyes && unit( sub( eyes, this.root ) );
		this.gaze = unit( blend( this.gaze, at ? unit( blend( way, at, 0.95 * ease( - 0.9, - 0.1, dot( at, way ) ) ) ) : aim, 1 - Math.exp( - dt * ( eyes ? 7 : 2.6 ) / Math.sqrt( L / 10 ) ) ) );
		if ( this.chest ) { const on = Math.atan2( way[ 0 ], way[ 2 ] ), { gaze } = this; this.heads.step( dt, this.time, angle( Math.atan2( gaze[ 0 ], gaze[ 2 ] ) - on ), Math.asin( clamp( gaze[ 1 ], - 1, 1 ) ), stands ); }
		if ( this.wings ) this.flaps( dt, goer.speed / creepsBy( L ), stands * looks );
		this.lay( dt );
		this.tastes( dt );

	}

	/** It opens its wings as it hastens and as it rears up to look about, and shakes them into place now and then. */
	private flaps( dt: number, quick: number, rears: number ): void {

		const { shut, beating } = this.wings!, hastens = ease( 0.36, 0.56, quick ), opens = Math.max( hastens, 0.85 * ease( 0.6, 1, rears ), 0.14 * ease( 0.75, 0.95, wander( 0.21 * this.time, this.seed + 61 ) ) );
		const told = this.fight.of( 'wings' ), beats = this.fight.of( 'beats' );
		shut.step( 1 - Math.max( opens, clamp( told, 0, 1 ) ), told ? 2.2 : 0.8, dt );
		if ( beats < - 0.4 ) beating.raises( dt, 1 );
		else if ( Math.max( opens, told ) > 0.3 ) beating.step( dt, 0.2 + 0.5 * hastens + 1.5 * beats, 0 );
		else beating.rests( dt );

	}

	/** The place of its track that lies `far` from `from` in a straight line, up and down too, looked for from the step `i` back; `high`: how high it lies at a place, and how high the joint before does. */
	private back( from: Vec, far: number, i: number, high: ( x: number, z: number ) => number ): { at: Vec; i: number } {

		const { track } = this;
		let a = track[ i + 1 ], at: Vec = from;
		// ( the first place on it that is too far, and between that and the one before the very place )
		for ( ; i >= 0; i -- ) {

			const b = track[ i ];
			if ( Math.hypot( b.x - from[ 0 ], b.z - from[ 2 ] ) >= far || i === 0 ) {

				let low = 0, up = 1;
				for ( let k = 0; k < 7; k ++ ) {

					const t = ( low + up ) / 2, x = mix( a.x, b.x, t ), z = mix( a.z, b.z, t );
					at = [ x, 0, z ];
					if ( Math.hypot( x - from[ 0 ], z - from[ 2 ] ) < far ) low = t; else up = t;

				}
				at[ 1 ] = high( at[ 0 ], at[ 2 ] );
				// ( and nearer by as much as it lies higher or lower )
				const flat = Math.sqrt( Math.max( far * far - ( at[ 1 ] - from[ 1 ] ) ** 2, 0.2 * far * far ) ), k = flat / Math.max( Math.hypot( at[ 0 ] - from[ 0 ], at[ 2 ] - from[ 2 ] ), 1e-6 );
				at[ 0 ] = from[ 0 ] + ( at[ 0 ] - from[ 0 ] ) * k;
				at[ 2 ] = from[ 2 ] + ( at[ 2 ] - from[ 2 ] ) * k;
				return { at, i };

			}
			a = b;

		}
		return { at, i: 0 };

	}

	/** `dt`: of the step it is laid after, none as it begins. */
	private lay( dt = 0 ): void {

		const { bones, body: { spine, head, long: L }, links, thick, track, ground, over, creeps: { lifts } } = this, n = links.length + 1, joints: Vec[] = [], up = this.lifted.value * lifts.high * L;
		// ---- where it lies: on the ground, on itself, and its head held up
		let along = 0;
		const high = ( k: number ) => ( x: number, z: number ): number => ground( x, z ) + 0.94 * thick[ k ] + over[ k ] + up * ease( lifts.long, 0.02, along / L );
		const first = track[ track.length - 1 ];
		joints.push( [ first.x, high( 0 )( first.x, first.z ), first.z ] );
		let i = track.length - 2;
		for ( let k = 1; k < n; k ++ ) {

			along += links[ k - 1 ];
			const next = this.back( joints[ k - 1 ], links[ k - 1 ], i, high( k ) );
			joints.push( next.at );
			i = next.i;

		}
		// (it does not bend down into every hollow)
		const flat = joints.map( ( p, k ) => k > 1 && k < n - 1 ? Math.max( p[ 1 ], ( joints[ k - 1 ][ 1 ] + joints[ k + 1 ][ 1 ] ) / 2 ) : p[ 1 ] );
		joints.forEach( ( p, k ) => { p[ 1 ] = flat[ k ]; } );
		this.joints = joints;
		const { fight } = this, { joints: laid_, ups } = this.bent.lay( joints, joints.map( () => UP ) );
		// (what of it lies on the ground, stays there wherever it is thrown)
		if ( fight.does || laid_[ n - 1 ] !== joints[ n - 1 ] ) laid_.forEach( ( p, k ) => { if ( p !== joints[ k ] ) p[ 1 ] = along * k / n > 0.44 * L ? high( k )( p[ 0 ], p[ 2 ] ) : Math.max( p[ 1 ], ground( p[ 0 ], p[ 2 ] ) + 0.94 * thick[ k ] ); } );
		this.root = laid_[ 0 ];
		// ---- what of it lies on what: that which came later on that which was there; told to the next step
		const lies = joints.map( ( p, k ) => {

			let on = 0;
			for ( let j = k + 1, far = 0; j < n; j ++ ) {

				far += links[ j - 1 ];
				const r = thick[ k ] + thick[ j ];
				if ( far < 5 * r ) continue;
				const d = Math.hypot( p[ 0 ] - joints[ j ][ 0 ], p[ 2 ] - joints[ j ][ 2 ] );
				if ( d < 2.2 * r ) on = Math.max( on, ( 1.9 * thick[ j ] + over[ j ] ) * ease( 2.2, 0.75, d / r ) );

			}
			return on;

		} );
		// (evenly up to that and down again)
		const slope = lies.map( ( _, k ) => { let most = 0; for ( let j = Math.max( 0, k - 4 ); j <= Math.min( n - 1, k + 4 ); j ++ ) most = Math.max( most, lies[ j ] * ( 1 - Math.abs( j - k ) / 5 ) ); return most; } );
		this.over = over.map( ( was, k ) => was + ( slope[ k ] - was ) * 0.12 );

		// ---- its bones
		bones.clear();
		spine.forEach( ( b, k ) => {

			const way = unit( sub( laid_[ k ], laid_[ k + 1 ] ) );
			bones.point( b, this.lying( way, ups[ k ] ) );

		} );
		bones.point( head, after( this.lying( this.gaze ), this.bent.head ) );
		if ( this.chest ) this.heads.tells( { neck: fight.of( 'neck' ), head: fight.of( 'head' ), yaw: fight.of( 'neckYaw' ), wags: fight.of( 'headYaw' ), coils: Math.abs( fight.of( 'coils' ) ) }, true );
		// (where it rears until its chest stands on end, ahead is where its belly is)
		if ( this.chest ) { const from = bones.pointed( spine[ this.chest ] )!, on = unit( sub( laid_[ this.chest ], laid_[ this.chest + 3 ] ) ), ahead = add( on, turned( from, [ 0, 1, 0 ] ), - Math.max( 0, on[ 1 ] ) ); this.heads.lay( bones, borne( from, facing( Math.atan2( ahead[ 0 ], ahead[ 2 ] ) ) ) ); }
		if ( this.wings ) { const { all, beating, shut, on } = this.wings, p = joints[ on ]; all.spread( bones, bones.pointed( spine[ on ] )!, beating, 0, this.time, dt || 1 / 60, clamp( shut.value, 0, 1 ), p[ 1 ] - ground( p[ 0 ], p[ 2 ] ) ); }
		bones.lay( this.root );
		this.wings?.all.came( bones, dt ? null : [ 0, 0, 0 ] );

	}
	/** The turn of what lies along a way with its back up. */
	private lying( way: Vec, up: Vec = UP ): Turn { return laid( AHEAD, LEFT, way, unit( cross( up, way ) ) ); }

	/** Its tongue comes out, goes up and down twice and is in again. */
	private tastes( dt: number ): void {

		const { bones, tongue, body: { at, head } } = this, n = tongue.length;
		if ( n < 2 ) return;
		const LASTS = 0.9;
		this.since += dt;
		if ( this.since > this.next ) { this.since = 0; this.next = LASTS + mix( 0.8, 5, 0.5 + 0.5 * wander( this.time, this.seed + 9 ) ); }
		const t = clamp( this.since / LASTS, 0, 1 ), out = ease( 0, 0.2, t ) * ease( 1, 0.75, t ), carried = bones.pointed( head )!, far = size( sub( at[ tongue[ n - 1 ] ], at[ tongue[ 0 ] ] ) ) * 1.5;
		bones.slide( tongue[ 0 ], [ 0, 0, far * out ] );
		tongue.forEach( ( b, k ) => bones.point( b, after( carried, about( LEFT, out * ( 0.12 + 0.42 * Math.sin( 2 * Math.PI * ( 2.6 * t - 0.12 * k ) ) ) * ( k + 1 ) / n ) ) ) );
		bones.lay( this.root );

	}

}
