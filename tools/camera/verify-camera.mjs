// Checks the camera system in numbers: its pictures, its motion and what it does among walls.
//
// Usage:
//   node tools/camera/verify-camera.mjs [--walks 6] [--walk <n>] [--only <part>] [--tell <n>]
//   node tools/camera/verify-camera.mjs --only changes
//
// Options:
//   --walks n      how many walks through the yard, each with its own hand and shots (6)
//   --walk n       that walk alone
//   --only part    one part alone: pictures, hand, rest, rate, changes, walls, landing, film, land
//   --tell n       lists every frame whose pace changes by more than n: when, the seven paces of the picture
//                  after and before (its place, its turn, its lens), and where that was
//
// It needs no GPU and no browser: it steps packages/camera/ in Node.js, in the yard of the trial page
// (demos/cameras/yard.ts). Run it after a change to packages/camera/; it is part of `npm run check`.
//
// Guarantees, each a failure (exit 1) when broken:
// - pictures: a framing's camera shows the anchor where the framing says, as large as it says, and a
//   second subject at its place; and in every shot of a talk each of the two looks to the side they
//   look to in the others, with room before their face.
// - hand: what the hand drags is in the very next frame, whole; ground held by the pointer stays
//   under it; and `home` brings the view back to its subject for good.
// - rest: with nothing moving, the camera is the same to the last bit, frame after frame.
// - rate: the same walk at 30, 60 and 144 frames a second goes the same way.
// - changes: from any shot to any other, at any time, half-way through another change too, the picture
//   neither jumps nor starts or stops at once, unless the view says it cut.
// - walls: over long walks with a restless hand the camera is never in or against something its shot
//   does not see through, the line from it to its subject is free, and it seldom has to give way with a
//   start: in one frame of a thousand at most.
// - landing: someone who comes down out of the air and stands is seen from as far off all the while, since they stop at the
//   ground and the camera knows it; one that does not know it (planted) comes closer, and is caught.
// - film: a reel (packages/camera/Reel.ts) shows each take for its time and from its time of the scene on, and leaves
//   the view it was put over; a cut that jars is told and a clean one is not; a camera that stands does not move, and
//   one that turns keeps its subject at its place; a whip turns one way, without a jump, and ends where the next
//   picture is.
// - land: over lands made up from a seed (hills by the sea, dunes, a city, towers of rock), every move that films
//   a land (packages/camera/land/) finds a way, keeps clear of all that stands there and neither jumps nor turns
//   at once; what a reveal hides is hidden first and seen last; several moves in one take go on without a stop;
//   the same land, sentence and seed give the same film; a flight hands over to a player's view smoothly; and
//   someone who moves over a land is followed, in the frame and without a jolt.
import '../kit/help.mjs';
import { parseArgs } from 'node:util';
import { CameraSystem, Hand, SHOTS, BUILT, GROUND, LEAVES, THIN, together } from '../../packages/camera/index.ts';
import { shoot } from '../../packages/camera/land/film.ts';
import { follow, WAYS } from '../../packages/camera/land/follow.ts';
import { Land } from '../../packages/camera/land/Land.ts';
import { MOVES } from '../../packages/camera/land/moves.ts';
import { oneTake } from '../../packages/camera/land/oneTake.ts';
import { scout } from '../../packages/camera/land/scout.ts';
import { Reel, jars } from '../../packages/camera/Reel.ts';
import { frameOf, framing, poseOf, faceBoth } from '../../packages/camera/Framing.ts';
import { levelWorld, sweep } from '../../packages/camera/Sight.ts';
import { ROUND, groundHeight, walk, yard } from '../../demos/cameras/yard.ts';

const { values: options } = parseArgs( { options: { walks: { type: 'string', default: '6' }, walk: { type: 'string' }, only: { type: 'string' }, tell: { type: 'string' } } } );

const TELL = Number( options.tell ?? Infinity ), failures = [];
const say = ( part, text, good ) => {

	console.log( `${ good ? 'ok  ' : 'FAIL' } ${ part }: ${ text }` );
	if ( ! good ) failures.push( `${ part }: ${ text }` );

};
const ASPECT = 16 / 9, RAD = Math.PI / 180, ALL = GROUND | BUILT | LEAVES | THIN;
// a seeded generator (mulberry32), so a failure comes back
const seeded = ( seed ) => () => {

	seed = seed + 0x6D2B79F5 | 0;
	let t = Math.imul( seed ^ seed >>> 15, 1 | seed );
	t = t + Math.imul( t ^ t >>> 7, 61 | t ) ^ t;
	return ( ( t ^ t >>> 14 ) >>> 0 ) / 4294967296;

};
const open = { distance: ( p, solids ) => solids & GROUND ? p.y - 2 : Infinity };
const person = ( x, z, facing = 0, y = 2 ) => ( { x, y, z, height: 1.75, facing } );
const angleOf = ( a, b ) => 2 * Math.acos( Math.min( Math.abs( a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w ), 1 ) );
const pose = () => ( { position: { x: 0, y: 0, z: 0 }, quaternion: { x: 0, y: 0, z: 0, w: 1 } } );

// ---- pictures

function pictures() {

	const random = seeded( 1 ), f = framing(), p = pose();
	let place = 0, size = 0, second = 0, turn = 0, tried = 0;
	for ( let i = 0; i < 4000; i ++ ) {

		Object.assign( f, { yaw: random() * 7 - 3, pitch: random() * 2.6 - 1.3, roll: random() - 0.5, span: 0.2 + 30 * random() ** 3, x: random() * 1.6 - 0.8, y: random() * 1.6 - 0.8, fov: 0.2 + 1.3 * random() } );
		Object.assign( f.anchor, { x: random() * 50, y: random() * 9, z: random() * 50 } );
		poseOf( f, ASPECT, p );
		const at = frameOf( f.anchor, f, p.position, ASPECT );
		place = Math.max( place, Math.abs( at.x - f.x ), Math.abs( at.y - f.y ) );
		size = Math.max( size, Math.abs( 2 * at.depth * Math.tan( f.fov / 2 ) / f.span - 1 ) );
		// the quaternion turns the camera's -z to where the anchor is seen: against the axes
		const { x, y, z, w } = p.quaternion, ahead = [ - 2 * ( x * z + w * y ), - 2 * ( y * z - w * x ), - ( 1 - 2 * ( x * x + y * y ) ) ];
		turn = Math.max( turn, Math.abs( ahead[ 1 ] + Math.sin( f.pitch ) ), Math.abs( ahead[ 0 ] + Math.sin( f.yaw ) * Math.cos( f.pitch ) ) );
		// two people a talk's distance apart
		const way = random() * 7, far = 1 + 2 * random();
		Object.assign( f, { roll: 0, span: 0.6 + 0.4 * random(), x: 0.3, y: 0.2, fov: ( 24 + 20 * random() ) * RAD } );
		const other = { x: f.anchor.x + Math.sin( way ) * far, y: f.anchor.y - 0.05 + 0.1 * random(), z: f.anchor.z + Math.cos( way ) * far };
		faceBoth( f, other, - 0.6, 0.1, ASPECT, [ - 1.2, 1.2 ] );
		poseOf( f, ASPECT, p );
		const one = frameOf( f.anchor, f, p.position, ASPECT ), two = frameOf( other, f, p.position, ASPECT );
		tried ++;
		second = Math.max( second, Math.abs( one.x - 0.3 ), Math.abs( two.x + 0.6 ), Math.abs( two.y - 0.1 ), two.depth < one.depth && two.depth > 0 ? 0 : 9 );

	}
	say( 'pictures', `the anchor stands within ${ place.toExponential( 1 ) } of its place, its size within ${ size.toExponential( 1 ) }, the turn within ${ turn.toExponential( 1 ) }`, place < 1e-9 && size < 1e-9 && turn < 1e-9 );
	say( 'pictures', `over ${ tried } talks both stand within ${ second.toExponential( 1 ) } of their places`, second < 1e-6 );

	// a talk: one faces the other, and the camera stays on one side of the line between them
	const one = person( 0, 0, 0.7 ), two = person( Math.sin( 0.7 ) * 1.15, Math.cos( 0.7 ) * 1.15, 0.7 + Math.PI ), wrong = [];
	for ( const [ name, on, other, way ] of [ [ 'overShoulder', two, one, - 1 ], [ 'closeUp', two, one, - 1 ], [ 'pushIn', two, one, - 1 ], [ 'overShoulderBack', one, two, 1 ], [ 'closeUpBack', one, two, 1 ], [ 'twoShot', one, two, 1 ] ] ) {

		const camera = new CameraSystem( open, new Hand() );
		camera.play( SHOTS[ name ], ...( name === 'twoShot' ? [ together( [ () => one, () => two ] ) ] : [ () => on, () => other ] ) );
		camera.step( 0 );
		const at = ( ahead ) => camera.place( { x: on.x + Math.sin( on.facing ) * ahead, y: on.y + 0.93 * on.height, z: on.z + Math.cos( on.facing ) * ahead } );
		const face = at( 0 ), nose = at( 0.12 );
		if ( ( nose.x - face.x ) * way <= 0 || face.x * way > 0.05 ) wrong.push( name );

	}
	say( 'pictures', wrong.length ? `a talk's ${ wrong.join( ', ' ) } shows them looking the other way, or against the frame's edge` : 'in a talk each looks to their own side in every shot', ! wrong.length );

}

// ---- the hand

function hand() {

	const h = new Hand(), camera = new CameraSystem( open, h ), them = () => person( 0, 0 );
	camera.play( SHOTS.shoulder, them );
	for ( let i = 0; i < 60; i ++ ) camera.step( 1 / 60 );
	const before = camera.view.yaw;
	h.turn( 0.1, 0 );
	camera.step( 1 / 60 );
	say( 'hand', 'a drag is whole in the next frame', Math.abs( before - camera.view.yaw - 0.1 * h.turnRate ) < 1e-9 );

	// the ground under a hold, over the yard's slopes
	const g = new Hand(), wide = new CameraSystem( yard, g );
	wide.play( SHOTS.tactical, () => person( - 20, - 10, 0, groundHeight( - 20, - 10 ) ) );
	for ( let i = 0; i < 60; i ++ ) wide.step( 1 / 60 );
	const from = { x: 0.3, y: - 0.4 };
	g.takeHold( from );
	wide.step( 1 / 60 );
	// the point that was taken: where the ray through the hold meets the ground
	const { position, quaternion: q, fov } = wide.view, t = Math.tan( fov * RAD / 2 ), local = [ from.x * t * ASPECT, from.y * t, - 1 ];
	const cross = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
	const u = [ q.x, q.y, q.z ], c1 = cross( u, local ), c2 = cross( u, c1.map( ( v, i ) => v + q.w * local[ i ] ) ), ray = local.map( ( v, i ) => v + 2 * c2[ i ] ), l = Math.hypot( ...ray );
	let s = 0;
	for ( let i = 0; i < 300; i ++ ) s += yard.distance( { x: position.x + ray[ 0 ] / l * s, y: position.y + ray[ 1 ] / l * s, z: position.z + ray[ 2 ] / l * s }, GROUND );
	const spot = { x: position.x + ray[ 0 ] / l * s, y: position.y + ray[ 1 ] / l * s, z: position.z + ray[ 2 ] / l * s };
	let slip = 0;
	for ( let i = 1; i <= 60; i ++ ) {

		const to = { x: 0.3 - 0.008 * i, y: - 0.4 + 0.004 * i };
		g.moveHold( to );
		wide.step( 1 / 60 );
		const at = wide.place( spot );
		slip = Math.max( slip, Math.hypot( at.x - to.x, at.y - to.y ) );

	}
	// home a moment after a key was let go: on the subject again, and with it as it walks off
	const k = new Hand(), above = new CameraSystem( open, k ), walker = person( 0, 0 );
	above.play( SHOTS.tactical, () => walker );
	const pass = ( seconds, ahead = 0 ) => { for ( let i = 0; i < seconds * 60; i ++ ) { walker.x += ahead / 60; above.step( 1 / 60 ); } };
	k.keys( { ahead: 1 } );
	pass( 0.5 );
	const taken = Math.hypot( above.view.anchor.x, above.view.anchor.z );
	k.keys( { ahead: 0 } );
	pass( 0.2 );
	above.home();
	pass( 3, 1.4 );
	pass( 2 );
	const off = Math.hypot( above.view.anchor.x - walker.x, above.view.anchor.z - walker.z );
	say( 'hand', `keys take the view ${ taken.toFixed( 1 ) } m away, and home follows its subject again, ${ ( off * 100 ).toFixed( 1 ) } cm off`, taken > 1 && off < 0.02 );
	say( 'hand', `ground held by the pointer stays within ${ ( slip * 540 ).toFixed( 2 ) } px of it (at 1080 rows)`, slip * 540 < 3 );

}

// ---- at rest

function rest() {

	const a = () => person( 1, 1, 0.4, groundHeight( 1, 1 ) ), b = () => person( 2.4, 1.6, 0.4 + Math.PI, groundHeight( 2.4, 1.6 ) );
	for ( const [ name, shot ] of Object.entries( SHOTS ) ) {

		if ( shot.sway || shot.keys ) continue;
		const h = new Hand(), camera = new CameraSystem( yard, h );
		camera.play( SHOTS.tactical, a );
		camera.step( 1 / 60 );
		camera.play( shot, a, b );
		h.wheel( - 0.4 );
		h.turn( 0.3, 0.1 );
		for ( let i = 0; i < 900; i ++ ) camera.step( 1 / 60 );
		const was = JSON.stringify( camera.view );
		let same = true;
		for ( let i = 0; i < 60; i ++ ) if ( JSON.stringify( camera.step( 1 / 60 ) ) !== was ) same = false;
		say( 'rest', `${ name } stands still`, same );

	}

}

// ---- the frame rate

// someone who walks a wavy way at a pace that changes, told by the time alone
const wandering = ( clock ) => () => {

	const t = clock.t, x = 6 * Math.sin( t * 0.35 ), z = 5 * Math.sin( t * 0.5 + 1 ), e = 1e-3, dx = 6 * Math.sin( ( t + e ) * 0.35 ) - x, dz = 5 * Math.sin( ( t + e ) * 0.5 + 1 ) - z;
	return person( x, z, Math.atan2( dx, dz ), 2 + 0.4 * Math.sin( t ) );

};

function rate() {

	const run = ( fps ) => {

		const clock = { t: 0 }, h = new Hand(), camera = new CameraSystem( yard, h ), a = wandering( clock ), at = [];
		camera.play( SHOTS.tactical, a );
		for ( let i = 1; i <= 12 * fps; i ++ ) {

			clock.t = i / fps;
			const s = clock.t;
			if ( i === 2 * fps ) camera.play( SHOTS.shoulder, a );
			if ( i === 6 * fps ) camera.play( SHOTS.eyes, a );
			if ( i === 9 * fps ) camera.play( SHOTS.tactical, a );
			h.keys( { turn: s > 3 && s <= 5 ? 1 : 0, zoom: s > 7 && s <= 8 ? 1 : 0 } );
			camera.step( 1 / fps );
			if ( i % ( fps / 2 ) === 0 ) at.push( { ...camera.view.position, q: { ...camera.view.quaternion } } );

		}
		return at;

	};
	// ( a change starts a frame after it is asked for, so while one is under way the ways lie a frame's
	// motion apart )
	const base = run( 144 );
	for ( const fps of [ 30, 60 ] ) {

		const other = run( fps ), off = other.map( ( p, i ) => Math.hypot( p.x - base[ i ].x, p.y - base[ i ].y, p.z - base[ i ].z ) ), turn = other.map( ( p, i ) => angleOf( p.q, base[ i ].q ) / RAD );
		const calm = off.map( ( _, i ) => i ).filter( ( i ) => { const s = ( i + 1 ) / 2; return ! ( s >= 2 && s < 6 || s >= 6 && s < 7.5 || s >= 9 && s < 11 ); } );
		const worst = Math.max( ...calm.map( ( i ) => off[ i ] ) ), turned = Math.max( ...turn );
		say( 'rate', `at ${ fps } frames a second the camera is within ${ ( worst * 100 ).toFixed( 1 ) } cm of the way at 144, and within ${ ( Math.max( ...off ) * 100 ).toFixed( 0 ) } cm and ${ turned.toFixed( 1 ) } degrees while it changes`, worst < 0.08 && Math.max( ...off ) < 1.2 && turned < 4 );

	}

}

// ---- changes

// How far the picture moves in a frame, as the eye takes it: the way a point at the subject's distance goes
// over the frame, in frame heights, with the change of size.
function judge( views, dt ) {

	const step = [], jerk = [];
	for ( let i = 1; i < views.length; i ++ ) {

		const a = views[ i - 1 ], b = views[ i ];
		if ( b.cut ) { step.push( null ); continue; }
		const far = Math.max( Math.hypot( a.position.x - a.anchor.x, a.position.y - a.anchor.y, a.position.z - a.anchor.z ), 1 );
		const move = [ b.position.x - a.position.x, b.position.y - a.position.y, b.position.z - a.position.z ].map( ( v ) => v / far );
		// ( q and -q are the same turn )
		const same = [ 'x', 'y', 'z', 'w' ].reduce( ( sum, k ) => sum + a.quaternion[ k ] * b.quaternion[ k ], 0 ) < 0 ? - 1 : 1, p = a.quaternion, q = b.quaternion;
		// the turn from one to the other, about the first's own axes, so its sign does not depend on theirs
		const turn = [ p.w * q.x - p.x * q.w - p.y * q.z + p.z * q.y, p.w * q.y + p.x * q.z - p.y * q.w - p.z * q.x, p.w * q.z - p.x * q.y + p.y * q.x - p.z * q.w ].map( ( v ) => 2 * same * v );
		step.push( [ ...move, ...turn, ( b.fov - a.fov ) * RAD ].map( ( v ) => v / ( a.fov * RAD ) / dt ) );

	}
	for ( let i = 1; i < step.length; i ++ ) if ( step[ i ] && step[ i - 1 ] ) {

		// (a start is felt against the pace it comes in)
		const j = Math.hypot( ...step[ i ].map( ( v, k ) => v - step[ i - 1 ][ k ] ) ) / ( 1 + Math.hypot( ...step[ i ] ) ), told = ( s ) => s.map( ( v ) => v.toFixed( 1 ) ).join( ' ' );
		jerk.push( j );
		if ( j > TELL ) console.log( `  ${ ( i * dt ).toFixed( 2 ) } s: ${ told( step[ i ] ) } | ${ told( step[ i - 1 ] ) }  ${ views[ i + 1 ].note }` );

	}
	return { rough: jerk.filter( ( j ) => j > 3 ).length, jolt: Math.max( ...jerk, 0 ) };

}
const kept = ( v ) => ( { position: { ...v.position }, quaternion: { ...v.quaternion }, anchor: { ...v.anchor }, fov: v.fov, cut: v.cut } );

function changes() {

	const names = Object.keys( SHOTS ), dt = 1 / 120;
	let worst = { jolt: 0 }, cuts = 0, glides = 0;
	for ( const from of names ) for ( const to of names ) for ( const wait of [ 0.35, 1.7 ] ) {

		const clock = { t: 0 }, a = wandering( clock ), b = () => { const p = a(); return person( p.x + 1.3, p.z + 0.4, - 2, p.y ); };
		const camera = new CameraSystem( { distance: ( p, solids ) => solids & GROUND ? p.y : Infinity } ), views = [];
		const smooth = ( name ) => ( { ...SHOTS[ name ], arrive: SHOTS[ name ].arrive === 'cut' ? 0.8 : SHOTS[ name ].arrive } );
		camera.play( SHOTS.tactical, a, b );
		for ( let i = 0; i < 4 / dt; i ++ ) {

			clock.t += dt;
			if ( i === Math.round( 0.5 / dt ) ) camera.play( smooth( from ), a, b );
			// (the second change comes while the first is under way, or after it)
			if ( i === Math.round( ( 0.5 + wait ) / dt ) ) camera.play( smooth( to ), a, b );
			views.push( { ...kept( camera.step( dt ) ), note: `${ from } > ${ to } ${ wait } on ${ camera.showing.shot.name } fov ${ camera.view.fov.toFixed( 1 ) }` } );

		}
		const { jolt } = judge( views, dt );
		glides ++;
		cuts += views.slice( 1 ).filter( ( v ) => v.cut ).length;
		if ( jolt > worst.jolt ) worst = { jolt, from, to, wait };

	}
	say( 'changes', `over ${ glides } changes the pace of the picture changes by at most ${ worst.jolt.toFixed( 2 ) } frame heights a second from one frame to the next (${ worst.from } to ${ worst.to }, ${ worst.wait } s in), with ${ cuts } cuts of its own`, worst.jolt < 0.35 && cuts === 0 );

}

// ---- walls

function walls() {

	const part = [ 'tactical', 'shoulder', 'eyes' ];
	for ( let w = 0; w < Number( options.walks ); w ++ ) {

		if ( options.walk !== undefined && w !== Number( options.walk ) ) continue;
		const random = seeded( 100 + w ), h = new Hand(), camera = new CameraSystem( yard, h ), dt = 1 / 60;
		let at = { x: 0, y: groundHeight( 0, 2 ), z: 2 }, facing = 0, leg = w * 5 % ROUND.length, near = Infinity, hidden = 0, frames = 0, where = '', drag = null;
		const them = () => ( { ...at, height: 1.75, facing } ), other = () => ( { ...at, x: at.x + 1.2, height: 1.7, facing: facing + Math.PI } );
		at = { x: ROUND[ leg ][ 0 ], y: 2.1, z: ROUND[ leg ][ 1 ] };
		at = walk( at, 0, 0 );
		const views = [];
		camera.play( SHOTS[ part[ w % 3 ] ], them );
		for ( let i = 0; i < 60 * 240; i ++ ) {

			if ( Math.hypot( ROUND[ leg % ROUND.length ][ 0 ] - at.x, ROUND[ leg % ROUND.length ][ 1 ] - at.z ) < 0.2 ) leg ++;
			const [ x, z ] = ROUND[ leg % ROUND.length ], l = Math.hypot( x - at.x, z - at.z ), pace = w % 2 ? 3.4 : 1.4;
			at = walk( at, ( x - at.x ) / l * Math.min( pace * dt, l ), ( z - at.z ) / l * Math.min( pace * dt, l ) );
			// (a person turns, in about a third of a second)
			const way = Math.atan2( x - at.x, z - at.z ) - facing;
			facing += Math.atan2( Math.sin( way ), Math.cos( way ) ) * ( 1 - Math.exp( - dt / 0.12 ) );
			if ( random() < 0.01 ) h.keys( { turn: Math.round( random() * 2 - 1 ), tilt: Math.round( random() * 2 - 1 ) * 0.5 } );
			if ( random() < 0.02 ) h.wheel( ( random() - 0.5 ) * 0.8 );
			if ( ! drag && random() < 0.015 ) drag = { left: 0.3 + 0.7 * random(), long: 0, right: ( random() - 0.5 ) * 1.6, down: ( random() - 0.5 ) * 0.6 }, drag.long = drag.left;
			if ( drag ) {

				// (a drag as a hand makes one: it sets off, is quickest half way and comes to rest)
				const s = 1 - drag.left / drag.long, share = 30 * ( s * ( 1 - s ) ) ** 2 * dt / drag.long;
				h.turn( drag.right * share, drag.down * share );
				drag.left -= dt;
				if ( drag.left <= 0 ) drag = null;

			}
			if ( random() < 0.0012 ) camera.play( SHOTS[ part[ Math.floor( random() * 3 ) ] ], them, other );
			const v = camera.step( dt ), solids = ALL & ~ v.through;
			views.push( { ...kept( v ), note: `${ camera.showing.shot.name } ${ at.x.toFixed( 2 ) },${ at.z.toFixed( 2 ) } out ${ camera.out.at.toFixed( 3 ) } raised ${ camera.raised.at.toFixed( 2 ) } span ${ camera.before.span.toFixed( 2 ) }` } );
			frames ++;
			const d = yard.distance( v.position, solids );
			if ( d < near ) { near = d; where = `${ camera.showing.shot.name } at ${ at.x.toFixed( 1 ) }, ${ at.z.toFixed( 1 ) }, ${ ( i / 60 ).toFixed( 1 ) } s`; }
			if ( sweep( yard, v.anchor, v.position, 0.05, solids ) < 1 ) {

				hidden ++;
				if ( TELL < Infinity ) console.log( '  hidden', ( i / 60 ).toFixed( 2 ), camera.showing.shot.name, at.x.toFixed( 2 ), at.z.toFixed( 2 ), 'anchor clear', yard.distance( v.anchor, solids ).toFixed( 3 ), 'out', camera.out.at.toFixed( 3 ), 'grace', camera.grace, camera.lingering );

			}

		}
		const { rough } = judge( views, dt );
		say( 'walls', `walk ${ w }: over ${ frames } frames the camera keeps ${ ( near * 100 ).toFixed( 1 ) } cm from what is solid (${ where }), its subject is hidden in ${ hidden }, it gives way with a start in ${ rough }`, near > 0.02 && hidden === 0 && rough * 1000 <= frames );

	}

}

// ---- landing

function landing() {

	// how near the camera comes to them, against how far off it is as they hang there
	const nearest = ( camera, h ) => {

		const HIGH = 7, PACE = 6, dt = 1 / 60, at = { x: 0, y: HIGH, z: 0 };
		let first = 0, least = Infinity;
		camera.play( SHOTS.shoulder, () => person( at.x, at.z, 0, at.y ) );
		camera.step( dt );
		h.turn( 0, 0.12 );
		for ( let i = 0; i < 240; i ++ ) {

			if ( i > 90 ) at.y = Math.max( at.y - PACE * dt, 0 );
			const { position, anchor } = camera.step( dt ), off = Math.hypot( position.x - anchor.x, position.y - anchor.y, position.z - anchor.z );
			if ( i === 90 ) first = off;
			if ( i > 90 ) least = Math.min( least, off );

		}
		return least / first;

	};
	const h = new Hand(), knows = nearest( new CameraSystem( levelWorld(), h ), h ), g = new Hand(), blind = new CameraSystem( levelWorld(), g );
	blind.lands = () => {};
	const not = nearest( blind, g );
	say( 'landing', `the camera keeps ${ ( knows * 100 ).toFixed( 0 ) } % of its way from someone who comes down and stands; one that thinks they go on under the ground keeps ${ ( not * 100 ).toFixed( 0 ) } %`, knows > 0.98 && not < 0.9 );

}

// ---- films

function film() {

	// a talk of two in three takes, one of them from later on, over a view that goes on under it
	{

		const one = person( 0, 0, 0.7 ), two = person( Math.sin( 0.7 ) * 1.15, Math.cos( 0.7 ) * 1.15, 0.7 + Math.PI ), cast = { one: () => one, two: () => two, both: together( [ () => one, () => two ] ) };
		const TALK = [ { shot: SHOTS.twoShot, on: [ 'both' ], long: 1.5 }, { shot: SHOTS.closeUp, on: [ 'two' ], long: 1, from: 8 }, { shot: SHOTS.closeUpBack, on: [ 'one' ], long: 1.25 } ], dt = 1 / 24;
		const cut = ( takes ) => {

			const camera = new CameraSystem( open ), reel = new Reel( camera, cast, takes ), on = [], wrong = [];
			camera.play( SHOTS.shoulder, cast.one );
			let before = null;
			for ( let k = 0; reel.step( k * dt ); k ++ ) {

				const v = camera.step( k ? dt : 0 ), take = takes.findIndex( ( t ) => t.shot === camera.showing.shot ), people = {};
				for ( const [ name, s ] of [ [ 'one', one ], [ 'two', two ] ] ) {

					const p = camera.place( { x: s.x, y: s.y + 0.91 * s.height, z: s.z } );
					people[ name ] = { x: p.x, faces: Math.sin( s.facing - v.yaw ), seen: p.depth > 0.3 && Math.abs( p.x ) < 1 && Math.abs( p.y ) < 1 };

				}
				const now = { on: takes[ take ].on[ 0 ], yaw: v.yaw, size: camera.before.span, people };
				if ( v.cut && before ) wrong.push( ...jars( before, now ) );
				on.push( { take, at: reel.sceneAt( k * dt ) } );
				before = now;

			}
			camera.step( dt );
			return { on, wrong, left: camera.showing.shot === SHOTS.shoulder };

		};
		const { on, wrong, left } = cut( TALK ), count = ( take ) => on.filter( ( o ) => o.take === take ).length;
		const times = [ [ 0, 0 ], [ 35, 35 / 24 ], [ 36, 8 ], [ 60, 9 ], [ 89, 9 + 29 / 24 ] ].every( ( [ k, at ] ) => Math.abs( on[ k ].at - at ) < 1e-9 );
		say( 'film', `a talk in three takes shows them for ${ [ 0, 1, 2 ].map( count ).join( ', ' ) } frames, ${ times ? 'each from its time of the scene on' : 'but not from their times of the scene on' }, ${ left ? 'and leaves the view it was put over' : 'and does not end' }; ${ wrong.length ? `a cut jars: ${ wrong.join( '; ' ) }` : 'no cut jars' }`, count( 0 ) === 36 && count( 1 ) === 24 && count( 2 ) === 30 && times && left && ! wrong.length );
		// (what is cut wrong has to be told: the same picture again, and one from across the line between them)
		const again = cut( [ TALK[ 1 ], { ...TALK[ 1 ], shot: { ...SHOTS.closeUp, size: 0.28 } } ] ).wrong, across = cut( [ TALK[ 0 ], { ...TALK[ 0 ], shot: { ...SHOTS.twoShot, yaw: - 90 } } ] ).wrong;
		say( 'film', `a cut to nearly the same picture and one across the line between the two are told (${ [ ...again, ...across ].join( '; ' ) })`, again.length === 1 && across.length >= 2 );

	}
	// a camera that stands while someone goes through its picture
	{

		const camera = new CameraSystem( open ), who = person( - 3, 0, Math.PI / 2 ), at = person( 0, 0, 0 );
		camera.play( { name: 'stands', point: 0.6, size: 3, fov: 35, from: 'world', yaw: 0, stands: { of: 1 } }, () => who, () => at );
		const stood = { ...camera.step( 0 ).position };
		let moved = 0;
		for ( let k = 0; k < 96; k ++ ) {

			who.x += 1.5 / 24;
			const { position: p } = camera.step( 1 / 24 );
			moved = Math.max( moved, Math.hypot( p.x - stood.x, p.y - stood.y, p.z - stood.z ) );

		}
		say( 'film', `a camera that stands while someone goes by moves by ${ moved.toExponential( 1 ) } m`, moved < 1e-9 );

	}
	// a camera that turns after someone, at any lean: where they stand in the frame, and that it stays
	{

		const random = seeded( 5 );
		let off = 0, moved = 0;
		for ( let i = 0; i < 200; i ++ ) {

			const camera = new CameraSystem( open ), a = random() * 6, w = person( 0, 0, a ), x = random() * 1.2 - 0.6, y = random() - 0.5;
			camera.play( { name: 'turns', point: 0.6, size: 1 + 8 * random(), fov: 5 + 60 * random(), yaw: 360 * random(), pitch: 40 * random() - 5, roll: 20 * random() - 10, x, y, stands: { turns: true }, follow: { along: 0, rise: 0 } }, () => w );
			const at = { ...camera.step( 0 ).position };
			for ( let k = 0; k < 40; k ++ ) {

				w.x += Math.sin( a ) * 0.03;
				w.z += Math.cos( a ) * 0.03;
				const v = camera.step( 1 / 24 ), p = camera.place( { x: w.x, y: w.y + 0.6 * w.height, z: w.z } );
				// (not where it stands in the ground, or they walk under it)
				if ( camera.out.at < 1 || Math.hypot( v.position.x - w.x, v.position.z - w.z ) < 1 || Math.abs( camera.before.pitch ) > 1.4 ) break;
				off = Math.max( off, Math.abs( p.x - x ), Math.abs( p.y - y ) );
				moved = Math.max( moved, Math.hypot( v.position.x - at.x, v.position.y - at.y, v.position.z - at.z ) );

			}

		}
		say( 'film', `a camera that turns after someone keeps them within ${ off.toExponential( 1 ) } of their place, and itself within ${ moved.toExponential( 1 ) } m`, off < 1e-6 && moved < 1e-6 );

	}
	// a whip, between views that look every way: one turn, no jump in it
	{

		const random = seeded( 9 );
		let most = 0, back = 0, end = 0, moved = 0, told = 0, changes = 0, whips = 0;
		for ( let i = 0; i < 200; i ++ ) {

			const camera = new CameraSystem( open ), a = person( 0, 0 ), b = person( 6 * random(), 6 + 6 * random() ), view = ( extra ) => ( { name: 'view', point: 0.9, size: 0.6 + random(), fov: 30, from: 'world', yaw: 360 * random(), pitch: 10 * random(), ...extra } ), time = 0.3 + 0.3 * random(), to = view( { arrive: { whip: time } } );
			camera.play( view(), () => a );
			camera.step( 0 );
			for ( let k = 0; k < 30; k ++ ) camera.step( 1 / 240 );
			// (views that look nearly the same way are thrown farther, and the jump back is in the blur)
			const apart = to.yaw * RAD - camera.view.yaw;
			if ( Math.abs( Math.atan2( Math.sin( apart ), Math.cos( apart ) ) ) < 1.3 ) continue;
			camera.play( to, () => b );
			whips ++;
			let last = camera.view.yaw, way = 0, stood = { ...camera.view.position }, looked = { ...camera.view.quaternion };
			for ( let k = 0; k < 240; k ++ ) {

				const { yaw, was, cut, position, quaternion } = camera.step( 1 / 240 ), turned = Math.atan2( Math.sin( yaw - last ), Math.cos( yaw - last ) );
				last = yaw;
				// (it turns where it stands, and what it says of the frame before is what that frame was)
				if ( cut ) changes ++; else moved = Math.max( moved, Math.hypot( position.x - stood.x, position.y - stood.y, position.z - stood.z ) );
				if ( was && ! cut ) told = Math.max( told, 1 - Math.abs( was.x * looked.x + was.y * looked.y + was.z * looked.z + was.w * looked.w ) );
				if ( cut && ! ( was && 1 - Math.abs( was.x * quaternion.x + was.y * quaternion.y + was.z * quaternion.z + was.w * quaternion.w ) > 1e-6 ) ) told = 1;
				stood = { ...position };
				looked = { ...quaternion };
				if ( Math.abs( turned ) < 1e-9 ) continue;
				way ||= Math.sign( turned );
				if ( Math.sign( turned ) !== way ) back ++;
				most = Math.max( most, Math.abs( turned ) * 240 * time / Math.PI );

			}
			end = Math.max( end, Math.abs( Math.sin( last - to.yaw * RAD ) ) );

		}
		say( 'film', `a whip turns one way (${ back } frames back), at most ${ most.toFixed( 2 ) } of half a round in its time, and ends within ${ end.toExponential( 1 ) } of the next picture`, back === 0 && most < 1.6 && end < 1e-6 );
		say( 'film', `a whip changes pictures once (${ changes } times in ${ whips }), stands within ${ moved.toExponential( 1 ) } m on either side of it, and tells the turn it is in to ${ told.toExponential( 1 ) }`, changes === whips && moved < 1e-6 && told < 1e-9 );

	}

}

// ---- films of a land

// Four lands of 4 km that have nothing in common but that they are told by heights.
const LANDS = {
	hills: ( n ) => ( { sea: 0, high: ( x, z ) => 330 * Math.max( 1 - Math.hypot( x, z + 300 ) / 2300, - 0.15 ) * ( 0.55 + 0.45 * Math.abs( n( x / 620, z / 620 ) ) ) + 70 * n( x / 210, z / 210 ) * Math.max( 1 - Math.hypot( x, z ) / 2400, 0 ) - 12 } ),
	dunes: ( n ) => ( { sea: null, high: ( x, z ) => { const u = ( x + 160 * n( x / 700, z / 700 ) ) / 260, f = u - Math.floor( u ); return ( 45 + 35 * n( x / 900 + 5, z / 900 ) ) * ( f < 0.72 ? f / 0.72 : ( 1 - f ) / 0.28 ) + 60 * n( x / 1500, z / 1500 + 3 ); } } ),
	city: ( n ) => ( { sea: 0, high: ( x, z ) => { const i = Math.floor( x / 70 ), j = Math.floor( z / 90 ), street = x - i * 70 < 18 || z - j * 90 < 20; if ( Math.hypot( x, z ) > 1700 ) return - 5; return street ? 4 : 4 + 14 + 190 * Math.max( n( i * 7.31, j * 5.77 ), 0 ) * Math.exp( - Math.hypot( x, z ) / 900 ); } } ),
	towers: ( n ) => ( { sea: null, high: ( x, z ) => { const v = n( x / 170, z / 170 ) + 0.4 * n( x / 60 + 9, z / 60 ); return 30 * n( x / 900, z / 900 ) + ( v > 0.22 ? 170 + 60 * n( x / 400, z / 400 + 7 ) : 0 ); } } ),
};
function landFrom( name ) {

	const random = seeded( 21 ), table = Float32Array.from( { length: 65536 }, () => random() * 2 - 1 ), cells = 1024, side = 4096, ground = new Float32Array( cells * cells );
	// (smooth wandering numbers from -1 to 1)
	const n = ( x, z ) => { const i = Math.floor( x ), j = Math.floor( z ), f = x - i, g = z - j, u = f * f * ( 3 - 2 * f ), v = g * g * ( 3 - 2 * g ), at = ( a, b ) => table[ ( ( i + a ) * 73 + ( j + b ) * 1871 ) & 65535 ]; return ( at( 0, 0 ) * ( 1 - u ) + at( 1, 0 ) * u ) * ( 1 - v ) + ( at( 0, 1 ) * ( 1 - u ) + at( 1, 1 ) * u ) * v; };
	const { sea, high } = LANDS[ name ]( n );
	for ( let j = 0; j < cells; j ++ ) for ( let i = 0; i < cells; i ++ ) ground[ j * cells + i ] = high( ( i + 0.5 ) * 4 - side / 2, ( j + 0.5 ) * 4 - side / 2 );
	return new Land( { side, cells, ground, sea } );

}

function land() {

	const sunAt = ( hour ) => { const a = ( hour - 12 ) / 12 * Math.PI; return { x: - Math.sin( a ), y: Math.cos( a ) * 0.88, z: Math.cos( a ) * 0.47 }; }, how = { aspect: 2.39, sunAt, tries: 90 };
	const steps = ( flight ) => {

		// the closest it comes to anything, and how much its pace and its turn change from one frame to the next, against what they are
		const dt = 1 / 60, all = Array.from( { length: Math.floor( flight.long / dt ) }, ( _, k ) => flight.at( k * dt ) ), pace = [], turn = [];
		for ( let k = 1; k < all.length; k ++ ) {

			const a = all[ k - 1 ], b = all[ k ];
			pace.push( { x: ( b.position.x - a.position.x ) / dt, y: ( b.position.y - a.position.y ) / dt, z: ( b.position.z - a.position.z ) / dt } );
			turn.push( { a: ( b.yaw - a.yaw ) * Math.cos( b.pitch ) / dt, b: ( b.pitch - a.pitch ) / dt } );

		}
		const fast = Math.max( ...pace.map( ( v ) => Math.hypot( v.x, v.y, v.z ) ), 1 );
		return { all, jerk: Math.max( ...pace.slice( 1 ).map( ( v, k ) => Math.hypot( v.x - pace[ k ].x, v.y - pace[ k ].y, v.z - pace[ k ].z ) ) ) / fast, twist: Math.max( ...turn.slice( 1 ).map( ( v, k ) => Math.hypot( v.a - turn[ k ].a, v.b - turn[ k ].b ) ) ) };

	};
	let made = 0, none = [], close = Infinity, jerk = 0, twist = 0, shown = 0, hides = 0, went = 0, lost = [], seenLeast = 1, jolt = 0, wrench = 0;
	for ( const name of Object.keys( LANDS ) ) {

		const ground = landFrom( name ), sights = scout( ground );
		const clear = ( flight, all ) => { for ( const [ k, { position: p } ] of all.entries() ) if ( k % 6 === 0 ) { const { clear: rooms } = flight.plan, room = ground.wet( p.x, p.z ) ? 2 : typeof rooms === 'number' ? rooms : Math.min( ...rooms ); close = Math.min( close, ground.free( p, room ) / room ); } };
		for ( const move of Object.keys( MOVES ) ) {

			if ( ! sights.some( ( s ) => MOVES[ move ].on.includes( s.kind ) ) ) continue;
			const film = shoot( ground, { move }, { ...how, sights } );
			if ( ! film ) { none.push( `${ move } on the ${ name }` ); continue; }
			made ++;
			const seen = steps( film.flight );
			clear( film.flight, seen.all );
			jerk = Math.max( jerk, seen.jerk );
			twist = Math.max( twist, seen.twist );
			if ( move === 'reveal' ) { hides ++; if ( film.looks[ 0 ].seen < 0.1 && film.looks[ 4 ].seen > 0.5 ) shown ++; }

		}
		for ( const how of Object.keys( WAYS ) ) {

			const film = follow( ground, { how, mover: { speed: 16, size: 2.4, over: [ 9, 60 ] } }, { aspect: 2.39, sunAt, tries: 150, sights } );
			if ( ! film ) { lost.push( `${ how } on the ${ name }` ); continue; }
			went ++;
			const { all, jerk: j, twist: t } = steps( film.flight );
			jolt = Math.max( jolt, j );
			wrench = Math.max( wrench, t );
			let seen = 0, near = 0;
			for ( const [ k, v ] of all.entries() ) {

				const p = film.mover.at( k / 60 ).position, dx = p.x - v.position.x, dy = p.y - v.position.y, dz = p.z - v.position.z, a = Math.atan2( - dx, - dz ) - v.yaw, half = Math.tan( v.fov / 2 );
				if ( Math.abs( Math.atan2( Math.sin( a ), Math.cos( a ) ) ) * Math.cos( v.pitch ) < Math.atan( half * 2.39 ) && Math.abs( Math.atan2( dy, Math.hypot( dx, dz ) ) + v.pitch ) < Math.atan( half ) ) seen ++;
				if ( Math.hypot( dx, dy, dz ) < 2.4 ) near ++;

			}
			seenLeast = Math.min( seenLeast, ( seen - near ) / all.length );

		}
		if ( name === 'hills' ) {

			const again = [ 1, 1, 2 ].map( ( seed ) => shoot( ground, { move: 'reveal', seed }, { ...how, sights } ).flight.at( 3 ).position );
			say( 'land', 'the same sentence and seed give the same film, another seed another one', again[ 0 ].x === again[ 1 ].x && again[ 0 ].y === again[ 1 ].y && again[ 0 ].x !== again[ 2 ].x );
			const journey = oneTake( ground, [ 'skim', 'reveal', 'arrive' ].map( ( move ) => ( { move } ) ), { ...how, sights } ), one = journey && steps( journey.flight );
			if ( journey ) clear( journey.flight, one.all );
			let slow = Infinity;
			if ( journey ) for ( let t = 1; t < journey.parts.at( - 1 ).from; t += 0.25 ) { const a = journey.flight.at( t ).position, b = journey.flight.at( t + 0.1 ).position; slow = Math.min( slow, Math.hypot( a.x - b.x, a.y - b.y, a.z - b.z ) * 10 ); }
			say( 'land', journey ? `one take of three moves goes ${ journey.flight.length.toFixed() } m in ${ journey.flight.long.toFixed() } s and never slower than ${ slow.toFixed( 1 ) } m/s until it comes down, its pace changes by at most ${ ( one.jerk * 100 ).toFixed( 1 ) } % in a frame` : 'one take of three moves finds no way', journey !== null && slow > 2 && one.jerk < 0.05 );
			// it hands over to someone's view
			if ( journey ) {

				const world = { distance: ( p, solids ) => solids & GROUND ? ( p.y - ground.top( p.x, p.z ) ) * 0.6 : Infinity }, camera = new CameraSystem( world ), { position: end, yaw } = journey.flight.at( journey.flight.long ), who = person( end.x - Math.sin( yaw ) * 2.6, end.z - Math.cos( yaw ) * 2.6, yaw + Math.PI, 0 );
				who.y = ground.ground( who.x, who.z );
				camera.play( { ...SHOTS.shoulder, arrive: 2 }, () => who );
				const flying = camera.show( { name: 'flight', point: 0, size: 0, fov: 40, way: journey.flight, arrive: 'cut' }, [], { priority: 1 } );
				let most = 0, cuts = 0, last = null, before = null;
				for ( let k = 0; k < 60 * 8; k ++ ) {

					if ( k === 60 ) flying.age = journey.flight.long - 1.5;
					if ( k === 60 * 3 ) camera.end( flying );
					const { position, cut } = camera.step( 1 / 60 ), v = last && { x: ( position.x - last.x ) * 60, y: ( position.y - last.y ) * 60, z: ( position.z - last.z ) * 60 };
					if ( k > 62 && cut ) cuts ++;
					if ( k > 62 && before ) { const j = Math.hypot( v.x - before.x, v.y - before.y, v.z - before.z ); if ( j > TELL ) console.log( k, j.toFixed( 2 ), camera.showing.shot.name, 'out', camera.out.at.toFixed( 3 ), camera.view.position, ground.top( position.x, position.z ) ); most = Math.max( most, j ); }
					before = k > 60 ? v : null;
					last = { ...position };

				}
				say( 'land', `a flight hands over to a view over someone's shoulder with ${ cuts } cuts, its pace changing by at most ${ most.toFixed( 2 ) } m/s in a frame`, cuts === 0 && most < 0.6 );

			}

		}

	}
	say( 'land', `${ made } films of four lands${ none.length ? `, but none for ${ none.join( ', ' ) }` : '' }`, made >= 8 && none.length < 3 );
	say( 'land', `who moves is followed over ${ went } of four lands${ lost.length ? `, but not ${ lost.join( ', ' ) }` : '' }, in the frame for ${ ( seenLeast * 100 ).toFixed() } % of the time or more, the camera's pace changing by at most ${ ( jolt * 100 ).toFixed( 1 ) } % in a frame and its turn by ${ ( wrench * 57.3 ).toFixed( 2 ) } degrees a second`, lost.length === 0 && seenLeast > 0.9 && jolt < 0.05 && wrench < 0.06 );
	say( 'land', `all of them keep ${ ( close * 100 ).toFixed() } % of the room they ask for, or more`, close > 0.7 );
	say( 'land', `their pace changes by at most ${ ( jerk * 100 ).toFixed( 1 ) } % in a frame, their turn by ${ ( twist * 57.3 ).toFixed( 2 ) } degrees a second`, jerk < 0.05 && twist < 0.05 );
	say( 'land', `what is to come as a surprise is hidden first and seen last in ${ shown } of ${ hides }`, shown >= hides * 0.7 );

}

const parts = { pictures, hand, rest, rate, changes, walls, landing, film, land };
if ( options.only && ! parts[ options.only ] ) throw new RangeError( `--only ${ options.only }: one of ${ Object.keys( parts ).join( ', ' ) }` );
for ( const [ name, part ] of Object.entries( parts ) ) if ( ! options.only || options.only === name ) part();
console.log( failures.length ? `verify-camera: ${ failures.length } failed` : 'verify-camera: all hold' );
process.exit( failures.length ? 1 : 0 );
