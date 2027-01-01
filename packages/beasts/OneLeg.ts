// A body on one leg, live: it hops.
//
// It goes as the hopping machines of Raibert do ( Legged Robots That Balance, 1986 ): in the air it is a thrown thing,
// on the ground its leg is a spring, and all that steers it is where the foot comes down: half of the way ahead that it
// will go over it, and further ahead to slow down, further behind to hasten. So it leans, starts and stops as something
// that has to balance, and no hop is like another. What hangs on it — chest, neck, head and tail — comes after, late.
import { bearingOf } from './Bearing.ts';
import { Bones, type BodyHead } from './Body.ts';
import { Fight } from './Fight.ts';
import type { GroundAt } from './FourLegs.ts';
import type { Wish } from './Goer.ts';
import { Tail } from './Tail.ts';
import { about, add, after, angle, between, clamp, ease, facing, mix, size, Spring, sub, times, turned, unit, wander, type Turn, type Vec } from './turns.ts';

export interface OneLegged extends BodyHead {
	plan: 'one';
	/** from its rump to its chest */
	spine: number[];
	neck: number[];
	head: number;
	nose: number;
	tail: number[];
	/** hip, knee, hock and the joint over the hoof; and the hoof's tip */
	leg: [ number, number, number, number ];
	tip: number;
	/** how high its hip stands ( m ) */
	high: number;
}

const LEFT: Vec = [ 1, 0, 0 ], AHEAD: Vec = [ 0, 0, 1 ], G = 9.81;
/** how far off facing whom it is at it stands and lets that be ( rad ) */
const TURNS = 0.12;
/** how far its leg folds at most ( of how it is bent at rest ) */
const BENDS = 1.75;
const flat = ( v: Vec ) => Math.hypot( v[ 0 ], v[ 2 ] );

export class OneLeg {

	readonly bones: Bones;
	/** what it does when it fights; while that leads it, where it takes off from and by how much it was beside its way as it began */
	readonly fight: Fight;
	private leaps: { from: Vec; off: Vec; down: boolean } | null = null;
	/** where its hip is, how fast that goes, and the way it faces */
	readonly at: Vec;
	readonly way: Vec = [ 0, 0, 0 ];
	readonly yaw: Spring;
	/** whether it stands, presses itself off the ground, or is in the air */
	does: 'stands' | 'presses' | 'flies' = 'stands';
	private readonly body: OneLegged;
	private readonly ground: GroundAt;
	private readonly seed: number;
	/** the root of its hip's height: what is larger takes so much longer for everything */
	private readonly slow: number;
	private time = 0;
	/** how long it has pressed or flown ( s ), how long the press takes, and what it began and ends with: height over the foot and speed upward */
	private been = 0;
	private lasts = 1;
	private from = { high: 0, speed: 0 };
	private to = { high: 0, speed: 0 };
	/** where the tip of its hoof is, how that is turned; in the air, where it left the ground */
	private toe: Vec;
	private left: Vec;
	private hoof = 0;
	private planted: number;
	private leftHoof = 0;
	/** the height it stands at, going down and up again after a leap */
	private readonly stand: Spring;
	/** what the ground bears it with, in its own weight: 0 in the air */
	private load = 1;
	private readonly nods = new Spring();
	private readonly leans = new Spring();
	private readonly chest = new Spring();
	private readonly bows = new Spring();
	private readonly gaze = [ new Spring(), new Spring() ] as const;
	private readonly tail: Tail;
	/** the leg at rest: how long its three links are, how each points ( rad from straight down, ahead ) and from there how far it bends at knee and hock */
	private readonly links: number[];
	private readonly points: number[];
	/** the tip of the hoof from the hip, and the joint over it from that tip, at rest */
	private readonly tip0: Vec;
	private readonly over0: Vec;
	private readonly nose0: number;

	constructor( body: OneLegged, ground: GroundAt, start: { x: number; z: number; heading: number }, seed: number ) {

		const { at: rest, leg } = body, dirs = [ 0, 1, 2 ].map( ( i ) => sub( rest[ leg[ i + 1 ] ], rest[ leg[ i ] ] ) ), nose = sub( rest[ body.nose ], rest[ body.head ] );
		this.body = body;
		this.ground = ground;
		this.seed = seed;
		this.slow = Math.sqrt( body.high );
		this.bones = new Bones( body );
		this.links = dirs.map( ( d ) => Math.hypot( d[ 1 ], d[ 2 ] ) );
		this.points = dirs.map( ( d ) => Math.atan2( d[ 2 ], - d[ 1 ] ) );
		this.tip0 = sub( rest[ body.tip ], rest[ leg[ 0 ] ] );
		this.over0 = sub( rest[ leg[ 3 ] ], rest[ body.tip ] );
		this.nose0 = Math.atan2( nose[ 0 ], nose[ 2 ] );
		this.yaw = new Spring( start.heading );
		this.fight = new Fight( { high: body.high, front: rest[ body.nose ][ 2 ] - rest[ leg[ 0 ] ][ 2 ], slow: Math.max( 0.5, Math.sqrt( body.high / 1.1 ) ), runs: 1.2 * Math.sqrt( G * body.high ), bears: bearingOf( body ) } );
		this.planted = start.heading;
		this.stand = new Spring( body.high );
		this.at = [ start.x, ground( start.x, start.z ) + body.high, start.z ];
		this.toe = this.left = this.under( this.at, start.heading );
		this.tail = new Tail( body.tail, rest, { root: 1.9 / this.slow, tip: 1 / this.slow, damp: 0.45, air: 0.1 } );
		this.lay( 0 );
		this.tail.put( this.bones.at[ body.tail[ 0 ] ], ( i ) => this.carried( i ) );

	}
	get speed(): number { return flat( this.way ); }
	/** The place on the ground where the tip of its hoof belongs, its hip at a place. */
	private under( hip: Vec, yaw: number, ahead: Vec = [ 0, 0, 0 ] ): Vec {

		const off = turned( facing( yaw ), this.tip0 ), x = hip[ 0 ] + off[ 0 ] + ahead[ 0 ], z = hip[ 2 ] + off[ 2 ] + ahead[ 2 ];
		return [ x, this.ground( x, z ), z ];

	}
	/** How long it presses and how long it flies at a speed ( s ), and how high its hip is then as it leaves the ground. */
	private hop( speed: number ): { press: number; flight: number; high: number } {

		const { slow, body: { high } } = this, fast = ease( 0.15, 1.5, speed / Math.sqrt( G * high ) );
		// (no longer than its leg can reach from ahead to behind)
		const press = Math.min( slow * mix( 0.34, 0.23, fast ), 0.74 * high / Math.max( speed, 0.01 ) ), sweep = speed * press / 2;
		return { press, flight: slow * mix( 0.2, 0.36, fast ), high: Math.min( 1.0 * high, Math.sqrt( ( 1.06 * high ) ** 2 - sweep * sweep ) ) };

	}
	/** What it is to go at: slower while it has to turn far. */
	private wanted( wish: Wish ): Vec {

		const off = Math.abs( angle( wish.heading - this.yaw.value ) ), speed = wish.speed * mix( 1, 0.3, ease( 0.5, 1.9, off ) ), to = this.yaw.value + clamp( angle( wish.heading - this.yaw.value ), - 0.9, 0.9 );
		return [ Math.sin( to ) * speed, 0, Math.cos( to ) * speed ];

	}
	step( dt: number, wish: Wish ): void {

		const { at, way, slow, body, fight } = this, asks = fight.step( dt, { x: at[ 0 ], z: at[ 2 ], heading: this.yaw.value, speed: this.speed } );
		if ( asks ) wish = asks; else if ( fight.leads ) wish = { heading: this.yaw.value, speed: 0, look: fight.eyes };
		if ( fight.leads && ( this.leaps || this.does === 'stands' ) ) { this.led( dt, wish ); return; }
		this.leaps = null;
		// (it turns to whom it is at by hopping where it is)
		const want = this.wanted( wish ), hop = this.hop( Math.max( flat( want ), this.speed ) ), going = wish.speed > 0.05 || asks !== null && Math.abs( angle( wish.heading - this.yaw.value ) ) > TURNS;
		this.time += dt;
		this.been += dt;
		if ( this.does === 'stands' ) {

			// (it holds itself over its foot)
			const foot = this.under( at, this.yaw.value ), w = 4.2 / slow;
			for ( const k of [ 0, 2 ] ) way[ k ] += ( w * w * ( this.toe[ k ] - foot[ k ] ) - 2 * w * way[ k ] ) * dt;
			this.stand.step( body.high * ( 0.985 + 0.006 * Math.sin( 1.7 * this.time / slow ) ), 1.5 / slow, dt, 0.62 );
			at[ 1 ] = this.toe[ 1 ] + this.stand.value;
			way[ 1 ] = this.stand.speed;
			this.load = 1;
			// (to set off it sinks and springs)
			if ( going && Math.abs( way[ 1 ] ) < 0.25 && this.speed < 0.25 ) this.press( 0.52 * slow, this.stand.value, this.stand.speed );

		} else if ( this.does === 'presses' ) {

			const u = Math.min( this.been / this.lasts, 1 ), { from, to } = this, s = Math.sin( Math.PI * u );
			// (so hard that it comes down as high as the ground is there after the time it is to fly)
			const ahead = this.under( at, this.yaw.value, times( [ way[ 0 ], 0, way[ 2 ] ], hop.flight + hop.press / 2 ) );
			this.to = { high: hop.high, speed: G * hop.flight / 2 + clamp( ahead[ 1 ] - this.toe[ 1 ], - 0.3, 0.4 ) / hop.flight };
			const e = ease( 0, 1, u ), rises = mix( - from.speed, to.speed, e ), was = way[ 1 ], high = mix( from.high, to.high, e ) - this.lasts / Math.PI * s * rises;
			way[ 1 ] = ( this.toe[ 1 ] + high - at[ 1 ] ) / dt;
			at[ 1 ] = this.toe[ 1 ] + high;
			this.load = clamp( mix( this.load, 1 + ( way[ 1 ] - was ) / dt / G, 0.4 ), 0, 5 );
			// (it is hastened and turned only by what it presses with)
			const can = Math.min( 0.4 * G * ( Math.min( this.lasts, 0.3 * slow ) + hop.flight ), 1.7 * slow ) / this.lasts * s * 1.5 * dt, off: Vec = [ want[ 0 ] - way[ 0 ], 0, want[ 2 ] - way[ 2 ] ], k = Math.min( 1, can / ( size( off ) || 1 ) );
			way[ 0 ] += off[ 0 ] * k;
			way[ 2 ] += off[ 2 ] * k;
			if ( u >= 1 ) { this.does = 'flies'; this.been = 0; this.left = this.toe; this.leftHoof = this.hoof; way[ 1 ] = to.speed; }

		} else {

			way[ 1 ] -= G * dt;
			at[ 1 ] += way[ 1 ] * dt;
			this.load = 0;

		}
		at[ 0 ] += way[ 0 ] * dt;
		at[ 2 ] += way[ 2 ] * dt;

		// ---- the way it faces: most of a turn is made in the air
		const turn = going ? clamp( angle( wish.heading - this.yaw.value ), - 1.1, 1.1 ) : 0;
		this.yaw.step( this.yaw.value + turn, ( this.does === 'flies' ? 1.15 : 0.55 ) / slow, dt );

		if ( this.does === 'flies' ) this.fly( dt, want, going );
		this.ends( dt, wish );

	}
	/** All of it but where its hip and its hoof are. */
	private ends( dt: number, wish: Wish ): void {

		const { body } = this;
		this.nod( dt, wish );
		this.lay( dt );
		this.tail.step( dt, this.bones.at[ body.tail[ 0 ] ], ( i ) => this.carried( i ), this.ground );
		this.tail.turns( this.bones.turn[ body.spine[ 0 ] ] ).forEach( ( q, i ) => this.bones.point( body.tail[ i ], q ) );
		this.bones.lay( this.bones.at[ 0 ] );

	}
	/** As a move has it: it stands on its hoof, or it is thrown from there to where that comes down. */
	private led( dt: number, wish: Wish ): void {

		const { at, way, slow, body, fight, stand } = this, place = fight.after(), air = fight.air, was: Vec = [ ...at ];
		this.leaps ??= { from: this.toe, off: [ at[ 0 ] - place.x, 0, at[ 2 ] - place.z ], down: false };
		const { leaps } = this, { off } = leaps, flies = air !== null && air.from <= 0 && air.to > 0, part = air ? clamp( - air.from / ( air.to - air.from ), 0, 1 ) : 0;
		leaps.off = times( off, Math.exp( - 5 * dt ) );
		// (it comes down on its whole weight, and gives way under it)
		if ( air && air.to <= 0 && ! leaps.down ) { leaps.down = true; stand.speed = - 0.42 * G * ( air.to - air.from ) / 2; }
		// (no lower than its leg folds)
		const folded = this.bent( BENDS ), least = this.over0[ 1 ] + Math.hypot( folded.y, folded.z );
		stand.step( Math.max( body.high * ( 0.985 + fight.of( 'hips' ) ), least ), ( flies ? 3 : 1.7 ) / slow, dt, 0.62 );
		if ( stand.value < least ) { stand.value = least; stand.speed = Math.max( stand.speed, 0 ); }
		const x = place.x + leaps.off[ 0 ], z = place.z + leaps.off[ 2 ];
		if ( air ) {

			const down = fight.after( Math.max( air.to, 0 ) ), to = this.under( [ down.x + leaps.off[ 0 ], 0, down.z + leaps.off[ 2 ] ], down.heading ), k = ease( 0, 1, part ), tuck = Math.sin( Math.PI * part );
			this.toe = [ mix( leaps.from[ 0 ], to[ 0 ], k ), mix( leaps.from[ 1 ], to[ 1 ], k ) + 0.9 * place.up + 0.16 * body.high * tuck ** 1.5, mix( leaps.from[ 2 ], to[ 2 ], k ) ];
			this.hoof = mix( this.hoof, flies ? 0.7 * tuck : 0, Math.min( 1, 14 * dt ) );
			at[ 1 ] = mix( leaps.from[ 1 ], to[ 1 ], k ) + stand.value + place.up;

		} else at[ 1 ] = this.toe[ 1 ] + stand.value;
		at[ 0 ] = x;
		at[ 2 ] = z;
		const fell = way[ 1 ];
		for ( const k of [ 0, 1, 2 ] ) way[ k ] = dt ? ( at[ k ] - was[ k ] ) / dt : 0;
		this.load = flies ? 0 : clamp( mix( this.load, 1 + ( way[ 1 ] - fell ) / Math.max( dt, 1e-3 ) / G, 0.4 ), 0, 5 );
		this.does = flies ? 'flies' : 'stands';
		this.been = 0;
		this.yaw.value = place.heading;
		this.yaw.speed = 0;
		this.ends( dt, wish );
		if ( ! flies ) { way[ 0 ] = way[ 2 ] = 0; way[ 1 ] = stand.speed; }

	}
	private press( lasts: number, high: number, speed: number ): void {

		this.does = 'presses';
		this.been = 0;
		this.lasts = lasts;
		this.from = { high, speed };
		this.to = { high, speed: 0 };

	}
	/** In the air: the foot goes to where it will be needed, and it lands. */
	private fly( dt: number, want: Vec, going: boolean ): void {

		const { at, way, body } = this, hop = this.hop( this.speed ), stops = ! going && this.speed < 0.42 * G * 0.7 * this.slow;
		const need = stops ? 0.24 * this.slow : hop.press / 2, lands = ( t: number ): Vec => {

			const yaw = this.yaw.value + clamp( this.yaw.speed * t, - 0.5, 0.5 ), k = stops ? 0 : 0.07 * this.slow, ahead: Vec = [ way[ 0 ] * need + k * ( way[ 0 ] - want[ 0 ] ), 0, way[ 2 ] * need + k * ( way[ 2 ] - want[ 2 ] ) ];
			// (no further than its leg reaches)
			return this.under( [ at[ 0 ] + way[ 0 ] * t, 0, at[ 2 ] + way[ 2 ] * t ], yaw, times( ahead, Math.min( 1, 0.4 * body.high / ( size( ahead ) || 1 ) ) ) );

		};
		// (how long until its hip is as low over that place as it lands with)
		let t = 0, foot = lands( 0 );
		for ( let i = 0; i < 3; i ++ ) {

			const drop = at[ 1 ] - foot[ 1 ] - hop.high, root = way[ 1 ] * way[ 1 ] + 2 * G * drop;
			t = root > 0 ? Math.max( 0, ( way[ 1 ] + Math.sqrt( root ) ) / G ) : 0;
			// (never before its leg has swung through)
			t = Math.max( t, 0.17 * this.slow - this.been );
			foot = lands( t );

		}
		const a = t ? this.been / ( this.been + t ) : 1, s = ease( 0, 1, a ), tuck = Math.sin( Math.PI * a );
		const rises = Math.max( 0, at[ 1 ] - mix( this.left[ 1 ], foot[ 1 ], s ) - hop.high );
		this.toe = [ mix( this.left[ 0 ], foot[ 0 ], s ), mix( this.left[ 1 ], foot[ 1 ], s ) + 0.75 * rises + 0.13 * body.high * tuck ** 1.5, mix( this.left[ 2 ], foot[ 2 ], s ) ];
		this.hoof = mix( this.leftHoof, 0.1, ease( 0.1, 0.95, a ) ) + 0.35 * tuck * tuck;
		if ( t > dt * 0.5 ) return;
		this.toe = foot;
		if ( stops ) { this.does = 'stands'; this.been = 0; this.stand.put( at[ 1 ] - foot[ 1 ] ); this.stand.speed = way[ 1 ]; }
		else this.press( hop.press, at[ 1 ] - foot[ 1 ], way[ 1 ] );

	}
	/** Its leg with knee and hock bent by so much of their bend at rest: how each link leans, and where its lower end is from the hip. */
	private bent( k: number ): { as: number[]; y: number; z: number } {

		const { links, points: [ a, b, c ] } = this, as = [ a, a + k * ( b - a ), a + k * ( c - a ) ];
		return { as, z: as.reduce( ( s, x, i ) => s + links[ i ] * Math.sin( x ), 0 ), y: - as.reduce( ( s, x, i ) => s + links[ i ] * Math.cos( x ), 0 ) };

	}
	/** All that is not the leg: it leans, and nods a moment after what the ground does to it. */
	private nod( dt: number, wish: Wish ): void {

		const { at, way, slow, body, time, seed, load } = this, q = facing( - this.yaw.value ), swung = turned( q, sub( this.toe, at ) )[ 2 ] - this.tip0[ 2 ], gait = ease( 0, 1, this.speed );
		// (as the leg swings ahead the rest turns the other way: nothing in the air can turn by itself)
		this.nods.step( - 0.3 * swung / body.high - 0.07 * gait * ease( 0, 2, this.speed / slow ) + 0.012 * wander( 0.4 * time, seed ), 3.4 / slow, dt, 0.8 );
		this.leans.step( clamp( - 0.05 * this.yaw.speed * this.speed / slow, - 0.22, 0.22 ) + 0.014 * wander( 0.33 * time, seed + 4 ), 1.4 / slow, dt, 0.8 );
		this.chest.step( - 0.028 * ( load - 1 ), 3 / slow, dt, 0.45 );
		this.bows.step( - 0.055 * ( load - 1 ), 2.3 / slow, dt, 0.42 );
		// ---- it looks where it goes, or at something, or about
		const eye = this.bones.at[ body.head ], to = wish.look ? sub( [ ...wish.look ], eye ) : null, still = 1 - gait;
		const yaw = to ? angle( Math.atan2( to[ 0 ], to[ 2 ] ) - this.yaw.value ) : 0.4 * angle( Math.atan2( way[ 0 ], way[ 2 ] ) - this.yaw.value ) * gait + 0.5 * still * wander( 0.17 * time, seed + 9 ) + 0.25 * this.yaw.speed;
		this.gaze[ 0 ].step( clamp( yaw, - 0.6, 0.6 ), 0.9 / slow, dt );
		this.gaze[ 1 ].step( clamp( to ? Math.atan2( to[ 1 ], flat( to ) ) : 0.1 * still * wander( 0.21 * time, seed + 13 ), - 0.35, 0.3 ), 0.9 / slow, dt );

	}
	/** Where every bone is. */
	private lay( dt: number ): void {

		const { bones, body, at, yaw: { value: yaw } } = this, { fight } = this, turns = fight.of( 'yaw' ), shakes = 0.02 * fight.of( 'shakes' ) * Math.sin( 55 * this.time / this.slow ), trunk = facing( yaw + turns, this.nods.value + 0.8 * fight.of( 'rears' ), this.leans.value + fight.of( 'roll' ) ), [ hip, knee, hock, over ] = body.leg;
		bones.clear();
		bones.point( body.spine[ 0 ], trunk );
		body.spine.slice( 1 ).forEach( ( b ) => bones.point( b, after( trunk, about( LEFT, - this.chest.value - 0.5 * fight.of( 'arch' ) ) ) ) );
		// ---- neck and head
		const n = body.neck.length + 1, look = this.gaze[ 0 ].value - this.nose0;
		[ ...body.neck, body.head ].forEach( ( b, i ) => { const k = ( i + 1 ) / n; const top = i === n - 1 ? 1 : 0; bones.point( b, facing( yaw + turns + k * look + k * fight.of( 'neckYaw' ) + top * fight.of( 'headYaw' ), mix( this.nods.value, 0.25 * this.nods.value + this.gaze[ 1 ].value, k ) + this.chest.value + k * this.bows.value + 0.5 * fight.of( 'rears' ) + ( 0.4 + 0.6 * k ) * fight.of( 'neck' ) + top * fight.of( 'head' ) + shakes * k, mix( this.leans.value, 0.3 * this.leans.value, k ) + top * fight.of( 'headRoll' ) ) ); } );
		// (on the ground its foot stays turned as it came down)
		this.planted = yaw + clamp( angle( this.planted - yaw ), - 0.7, 0.7 ) * ( this.does === 'flies' ? Math.exp( - 16 * dt ) : 1 );
		// ---- the leg: in the last part of a press the heel comes up, and the hoof turns over its tip
		if ( this.does === 'presses' ) this.hoof = mix( this.hoof, 0.85 * ease( 0.5, 1.05, this.been / this.lasts ), Math.min( 1, 22 * dt ) );
		else if ( this.does === 'stands' ) this.hoof = mix( this.hoof, 0, Math.min( 1, 16 * dt ) );
		const foot = facing( this.planted, - this.hoof ), most = 0.985 * this.links.reduce( ( a, b ) => a + b, 0 );
		let to = sub( add( this.toe, turned( foot, this.over0 ) ), at ), far = size( to );
		// (a leg stretched out takes its foot along)
		if ( far > 0.94 * most ) { const soft = most - 0.06 * most * Math.exp( - ( far - 0.94 * most ) / ( 0.06 * most ) ); to = to.map( ( x ) => x * soft / far ) as Vec; far = soft; }
		// (knee and hock bend alike: by as much of their bend at rest as brings the ends so near)
		const { points } = this;
		let low = 0.05, high = BENDS;
		for ( let i = 0; i < 24; i ++ ) { const k = ( low + high ) / 2, { y, z } = this.bent( k ); if ( Math.hypot( y, z ) > far ) low = k; else high = k; }
		const { as, y, z } = this.bent( low ), swing = between( unit( turned( facing( yaw ), [ 0, y, z ] ) ), unit( to ) ), twist = angle( this.planted - yaw );
		[ hip, knee, hock ].forEach( ( b, i ) => bones.point( b, after( swing, after( facing( yaw + twist * i / 3 ), about( LEFT, points[ i ] - as[ i ] ) ) ) ) );
		bones.point( over, foot );
		bones.lay( [ 0, 0, 0 ] );
		const off = sub( at, bones.at[ hip ] );
		bones.lay( off );

	}
	/** The way link `i` of the tail is carried: as it hung, swished now and then. */
	private carried( i: number ): Vec {

		const { time, seed, body } = this, trunk: Turn = this.bones.turn[ body.spine[ 0 ] ], f = i / Math.max( body.tail.length - 1, 1 ), stir = 0.5 + 0.5 * wander( 0.3 * time, seed + 21 );
		return turned( trunk, turned( facing( - ( 0.5 + 0.5 * f ) * this.fight.of( 'tailSide' ), - ( 0.5 + 0.5 * f ) * this.fight.of( 'tail' ) ), turned( about( AHEAD, ( 0.12 + 0.5 * stir ) * f * Math.sin( 3.1 * time / this.slow - 2.4 * f ) ), this.tail.resting( i ) ) ) );

	}

}
