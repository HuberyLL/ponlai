// The adepts' page: one adept in the player's hand, another who fights against them, over an arena of hills and stone pillars.
//
// It is where the adepts' motion (packages/adept/) is tried by hand: the keys and the mouse say what is wanted (Command.ts), the
// camera system follows over the shoulder, and a simple mind (Mind.ts) says the same few things for the other one. Nothing is played
// back, so there is no time to seek to, but the same address shows the same moment: with `adeptPlays=duel` two minds fight, and
// `?paused&t=12` is what they have come to after twelve seconds (docs/reference/url-options.md, The adepts' page).
//
// It lives in the app layer because only the app builds across the packages.
import * as THREE from 'three/webgpu';
import { ACTS, Adept, MAN, STEP, WOMAN, newCommand, type ActName, type Command, type Ease, type Move, type Spell } from '../../packages/adept/index.ts';
import { CameraSystem, BUILT, GROUND, Hand, SHOTS, meet, type Shot, type SubjectPose, type Vec3 as Vec } from '../../packages/camera/index.ts';
import { HandInput } from '../../packages/camera/browser.ts';
import type { FigureBody } from '../../packages/figure/index.ts';
import { plainWorld } from '../../packages/world/index.ts';
import { settings } from '../AppSettings.ts';
import { Folk, MAN as THE_MAN } from '../stage/Folk.ts';
import { openPage } from '../stage/page.ts';
import { lookBy } from '../stage/seen.ts';
import { AdeptPanel, PEOPLE, type AdeptState } from './AdeptPanel.ts';
import { LEVEL, REACH, arena, landAt } from './arena.ts';
import { ArenaView, arenaSolids } from './ArenaView.ts';
import { Duel } from './Duel.ts';
import { DuelView } from './DuelView.ts';
import { Fencer } from './Fencer.ts';
import { Idler } from './Idler.ts';
import { Mind } from './Mind.ts';

const DEG = Math.PI / 180;
/** where the two begin (m, rad) */
const BEGIN = [ { x: 0, z: 0, up: 0, turn: 0 }, { x: 0, z: 17, up: 5, turn: Math.PI } ] as const;
/** how each of the two (AdeptPanel.ts, `PEOPLE`) bears himself */
const MANNERS = [ MAN, WOMAN ] as const;
const EASES: Readonly<Record<AdeptState[ 'hands' ], Ease | undefined>> = { 'as is their way': undefined, 'folded before': 'folded', 'one on the back': 'one', 'both on the back': 'behind', 'one back, one at the belt': 'belt', 'at the sides': 'low', 'two fingers up': 'seal' };
/** how far down the camera looks when whoever it follows looks level (rad) */
const LEVELS = 9 * DEG;
/** how much of a walk it is to be at leisure */
const STROLLS = 0.66;
/** a button held for longer than this draws a greater one together, and Shift for longer is a run that a cut may come out of (s) */
const HELD = 0.26;
/** who has done nothing for so long begins his row of strikes anew (s) */
const ANEW = 1.4;
/** how quickly the view comes round behind whoever goes elsewhere than it looks, at a walk, at a run and in fast flight (rad/s, of one who goes right across it), and how long after a
 * hand has turned it that begins, and is whole (s) */
const COMES_ROUND = [ 0.35, 0.8, 1.5 ] as const, RESTS = [ 0.6, 1.6 ] as const;
/** how the view stands to two who fight: how much farther off it is, and how much more when they are close or the other is high over him; how far to the side he stands in it, and how far
 * round it is turned for the other to be across from him (rad), each from afar and close by, where he would hide the other; how soon it follows the other (1/s, critically damped), and how steeply it looks up or down at the most (rad) */
const FRAMES = { far: 0.22, close: 0.5, high: 0.35, aside: [ - 0.3, - 0.24 ], round: [ 4.5 * DEG, 25 * DEG ], follows: 7.5, steep: [ - 42 * DEG, 34 * DEG ] } as const;
/** what a moment does to the picture: how far it shakes (shares of its height) as he is hit, as he hits, as he lets a great one go, and as one is turned back; and how much wider it is for a
 * moment as he slips away, and how much narrower as he draws a spell together and as time lingers (degrees) */
const SHAKES = { hit: 0.02, hits: 0.008, great: 0.012, back: 0.014 } as const, WIDER = 6, NARROWER = 6, LINGERS = 7;
/** how far a view's middle may miss the other for what is let go to be meant for them (rad) */
const MEANT = 7 * DEG;

const spell = ( cast: Spell[ 'cast' ], draw: Spell[ 'draw' ], time: number, size: number, hand: Spell[ 'hand' ] = 'right' ): Spell => ( { name: cast, cast, draw, time, size, hand } );
/** what is drawn together for as long as the button is held, and the quick casts of who is on his way or in the air, one after another */
const CHARGED: Spell = spell( 'push', 'hip', 0.55, 0.4 ), QUICK: readonly Spell[] = [ spell( 'point', null, 0.36, 0.35 ), spell( 'point', null, 0.36, 0.35, 'left' ), spell( 'push', null, 0.42, 0.5 ), spell( 'point', null, 0.36, 0.35, 'left' ) ];
const SPELLS: Readonly<Record<string, Spell>> = {
	Digit1: spell( 'push', 'hip', 0.95, 0.8 ), Digit2: spell( 'raise', 'rise', 1.6, 0.9 ), Digit3: spell( 'spread', 'between', 1.8, 1, 'both' ),
	Digit4: spell( 'lift', 'rise', 1.6, 0.8 ), Digit5: spell( 'seal', 'breast', 0.8, 0.4 ), Digit6: spell( 'sweep', 'hip', 1, 0.7 ),
};
/** what he does with his whole body, at a key: the great spells, two kicks, and two ways out of the way of a blow */
const MOVES: Readonly<Record<string, Move>> = {
	Digit7: { name: 'presses' }, Digit8: { name: 'slams' }, Digit9: { name: 'calls' }, Digit0: { name: 'plants' }, Minus: { name: 'heaves' },
	KeyN: { name: 'kicks' }, KeyM: { name: 'sweeps' }, KeyJ: { name: 'ducks' }, KeyK: { name: 'bends' },
};
/** the strikes of who stands, one after another, with his hands and with a blade; the cut of one who comes running, and the heavy one of a button that is held */
const STRIKES: readonly Move[] = [ { name: 'dots' }, { name: 'palms' }, { name: 'flicks' }, { name: 'shoves' }, { name: 'lifts' }, { name: 'presses' } ];
const CUTS: readonly Move[] = [ { name: 'slash' }, { name: 'returns' }, { name: 'sever' }, { name: 'hacks' }, { name: 'rakes' } ], RUNS: Move = { name: 'thrust' }, HEAVY: Move = { name: 'cleave' };
/** what he does once at a key, and how he stands, one after another */
const DOES: Readonly<Record<string, ActName>> = { KeyE: 'greets', KeyB: 'bows', KeyV: 'invites', KeyG: 'gathers', KeyR: 'swallows' };
const STANDS: readonly ( ActName | null )[] = [ null, 'folds', 'waits', 'thinks', 'studies', 'watches', 'clutches', 'kneels' ];

export async function startAdeptPage(): Promise<void> {

	const solids = arenaSolids(), { stage: { kit, canvas }, world, look, run, shows } = await openPage( { hour: 9.5, weather: 'clear' }, ( kit, sky, upscaler ) => plainWorld( kit, { level: LEVEL, reach: REACH, high: landAt, solids }, sky, upscaler ) );
	// (`who`: the man, and after a comma the woman, by their files' names)
	const [ he = THE_MAN, she = null ] = new URLSearchParams( location.search ).get( 'who' )?.split( ',' ) ?? [], folk = await Folk.open( kit, world, he, she, 'none' ), view = new ArenaView( kit, world, solids ), flies = new DuelView( kit, world );
	const still = run.paused, state: AdeptState = { faces: false, you: 'the man', rival: 'fights', hands: 'as is their way', time: 1, far: 1, turnRate: 2.2, keys: false };
	const hand = new Hand(), camera = new CameraSystem( arena, hand ), input = new HandInput( hand, canvas, () => false );
	input.keyMap = {};
	let two!: FigureBody[], duel!: Duel, minds!: Mind[], idler!: Idler, fencers!: Fencer[], left = 0;
	const plays = () => settings.get( 'adeptPlays' );
	let watched = false;

	// ---- the hand at the keys

	const down = new Set<string>();
	let shift = 0, rides = false, sits = false, strolls = false, locks = true, quick = 0, struck = - 1, since = 9, holds = 0, charges = false, rested = 9, casts: Spell | null = null, darts = false, does: ActName | null = null, stands = 0, moves: Move | null = null, armed = false;
	const held = ( ...codes: string[] ) => Number( codes.some( ( c ) => down.has( c ) ) );

	const GOES = [ 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC' ];

	/** A key or a button goes down (a button's code is `Mouse` and its number). */
	function press( code: string ): void {

		down.add( code );
		if ( code in SPELLS ) casts = SPELLS[ code ];
		else if ( code in MOVES ) moves = MOVES[ code ];
		else if ( code === 'KeyT' ) armed = ! armed, struck = - 1;
		else if ( code in DOES ) does = DOES[ code ], stands = 0;
		else if ( code === 'KeyQ' ) stands = ( stands + 1 ) % STANDS.length;
		else if ( code === 'KeyP' ) state.rival = state.rival === 'fights' ? 'fences' : state.rival === 'fences' ? 'stands about' : 'fights', panel.follows();
		else if ( code === 'Mouse0' ) strikes();
		else if ( code === 'KeyF' ) rides = ! rides, sits = false;
		else if ( code === 'KeyX' ) sits = ! sits, rides = false;
		else if ( code === 'KeyZ' ) strolls = ! strolls;
		else if ( code === 'Tab' ) locks = ! locks;
		else if ( code === 'KeyH' ) state.keys = ! state.keys;
		else if ( code === 'ShiftLeft' ) {

			// (he slips away at once, and runs or flies fast out of that for as long as the key is held: to wait and see which it was to be would be felt)
			shift = 1e-6;
			darts = true;

		}
		// (whoever sits gets up to go)
		if ( code === 'ShiftLeft' || GOES.includes( code ) ) sits = false;
		const at = STANDS[ stands ];
		if ( at && ( code in SPELLS || code in MOVES || code === 'Space' || code === 'KeyX' || code === 'KeyF' || code.startsWith( 'Mouse' ) || GOES.includes( code ) && ! ( ACTS[ at ] as { walks?: number } ).walks ) ) stands = 0;

	}

	function release( code: string ): void {

		down.delete( code );
		if ( code === 'ShiftLeft' ) shift = 0;
		if ( code === 'Mouse0' ) holds = 0, charges = false;

	}

	/** The button that strikes: with all of his body if he stands, and over his legs if they are at something else. */
	function strikes(): void {

		const { carried } = duel.fighters[ 0 ].adept, stands = carried === 'feet' && ! held( ...GOES );
		if ( since > ANEW ) quick = 0, struck = - 1;
		since = 0;
		holds = 1e-6;
		if ( armed && carried === 'feet' ) moves = shift > HELD ? RUNS : CUTS[ ( struck + 1 ) % CUTS.length ];
		else if ( stands ) moves = STRIKES[ ( struck + 1 ) % STRIKES.length ];
		else casts = QUICK[ quick ++ % QUICK.length ];

	}

	// (and held, it goes on to something greater. Which one of a row comes next goes by the one he is at: a button that is pressed faster than he strikes skips none of them)
	function holding( dt: number ): void {

		const { name } = duel.fighters[ 0 ].adept.moving, at = name ? ( armed ? CUTS : STRIKES ).findIndex( ( move ) => move.name === name ) : - 1;
		if ( at >= 0 ) struck = at;
		if ( holds <= 0 ) return;
		const was = holds;
		holds += dt;
		if ( was >= HELD || holds < HELD ) return;
		if ( armed && duel.fighters[ 0 ].adept.carried === 'feet' ) moves = HEAVY; else casts = CHARGED, charges = true;

	}

	function listen(): void {

		const codeOf = ( e: KeyboardEvent ) => e.code === 'ShiftRight' ? 'ShiftLeft' : e.code;
		window.addEventListener( 'keydown', ( e ) => {

			if ( e.metaKey || ( e.target as HTMLElement | null )?.closest?.( '.lil-gui' ) ) return;
			if ( [ 'Space', 'Tab' ].includes( e.code ) || e.code.startsWith( 'Arrow' ) ) e.preventDefault();
			if ( ! e.repeat ) press( codeOf( e ) );

		} );
		window.addEventListener( 'keyup', ( e ) => release( codeOf( e ) ) );
		window.addEventListener( 'blur', () => { down.clear(); shift = 0; } );
		canvas.addEventListener( 'pointerdown', ( e ) => {

			if ( input.locked ) press( `Mouse${ e.button }` ); else if ( e.button === 0 ) input.lock( true );

		} );
		window.addEventListener( 'pointerup', ( e ) => release( `Mouse${ e.button }` ) );
		window.addEventListener( 'pointermove', ( e ) => { if ( input.locked || e.buttons ) rested = 0; } );
		canvas.addEventListener( 'wheel', ( e ) => { state.far = Math.min( Math.max( state.far * Math.exp( e.deltaY * 0.0012 ), 0.4 ), 2.4 ), panel.follows(); }, { passive: true } );

	}

	/** whether the two fight, and he keeps his eyes on the other */
	const fights = () => state.rival === 'fights' || state.rival === 'fences', keeps = () => locks && fights() || watched;
	const _v = new THREE.Vector3();
	/** the way the view looks, and what it looks at */
	const ahead = () => _v.set( 0, 0, - 1 ).applyQuaternion( camera.view.quaternion as THREE.Quaternion );
	let meant = false;
	function aimed( ofOther: Vec ): Vec {

		const way = ahead(), from = camera.view.position, o = { x: ofOther.x - from.x, y: ofOther.y - from.y, z: ofOther.z - from.z }, d = Math.hypot( o.x, o.y, o.z );
		meant = Math.acos( Math.min( ( o.x * way.x + o.y * way.y + o.z * way.z ) / d, 1 ) ) < MEANT;
		if ( meant ) return ofOther;
		const far = meet( arena, from, way, 90, GROUND | BUILT ) ?? 90;
		return { x: from.x + way.x * far, y: from.y + way.y * far, z: from.z + way.z * far };

	}

	/** Where in the picture something is (shares of its width and its height). */
	function placeOf( { x, y, z }: Vec ): readonly [ number, number ] | null {

		const { position: p, quaternion: q, fov } = camera.view, at = new THREE.Vector3( x - p.x, y - p.y, z - p.z ).applyQuaternion( new THREE.Quaternion( - q.x, - q.y, - q.z, q.w ) ), high = - at.z * 2 * Math.tan( fov * DEG / 2 );
		return high > 0 ? [ 0.5 + at.x / high / wide(), 0.5 - at.y / high ] : null;

	}

	/** What the keys and the mouse want now. */
	function steered(): Command {

		const c = newCommand(), way = ahead(), other = duel.fighters[ 1 ].middle;
		c.look.yaw = Math.atan2( way.x, way.z );
		// (the view looks down on whom it follows; they look level then)
		c.look.pitch = Math.min( Math.asin( Math.min( Math.max( way.y, - 1 ), 1 ) ) + LEVELS, 1.3 );
		c.aim = aimed( other );
		if ( keeps() && ! state.faces ) {

			// (he looks at whom he fights, and not where the view does)
			const { x, y, z } = duel.fighters[ 0 ].middle, far = Math.hypot( other.x - x, other.z - z );
			c.look.yaw = Math.atan2( other.x - x, other.z - z );
			c.look.pitch = Math.min( Math.max( Math.atan2( other.y - y, far ), - 1.3 ), 1.3 );
			c.aim = other;
			c.faces = meant = true;

		}
		c.go = { x: held( 'KeyD', 'ArrowRight' ) - held( 'KeyA', 'ArrowLeft' ), y: held( 'Space' ) - held( 'KeyC' ), z: held( 'KeyW', 'ArrowUp' ) - held( 'KeyS', 'ArrowDown' ) };
		if ( strolls && duel.fighters[ 0 ].adept.carried === 'feet' ) c.go.x *= STROLLS, c.go.z *= STROLLS;
		if ( state.faces ) {

			// (the keys still say which way over the picture they go)
			const { look, go } = c, { x, y, z } = duel.fighters[ 0 ].middle;
			look.yaw += Math.PI;
			look.pitch = 0;
			go.x *= - 1;
			go.z *= - 1;
			c.aim = { x: x + 20 * Math.sin( look.yaw ), y, z: z + 20 * Math.cos( look.yaw ) };

		}
		c.fast = shift > 0;
		c.guard = down.has( 'Mouse2' );
		c.charge = charges;
		c.ride = rides;
		c.sit = sits;
		c.act = STANDS[ stands ];
		c.armed = armed;
		return c;

	}

	// ---- the two

	function begin( seconds: number ): void {

		watched = plays() === 'duel';
		minds = [ new Mind( 7 ), new Mind( 11 ) ];
		idler = new Idler();
		fencers = [ new Fencer( 5 ), new Fencer( 13 ) ];
		rides = sits = strolls = armed = false;
		stands = 0;
		duel.begin( BEGIN.map( ( { x, z, up, turn } ) => ( { x, y: landAt( x, z ) + ( watched ? Math.max( up, 4 ) : up ), z, turn: turn + ( state.faces ? Math.PI : 0 ) } ) ) );
		for ( let n = Math.round( seconds / STEP ); n > 0; n -- ) step( null );
		left = 0;

	}

	function step( mine: Command | null ): void {

		const [ me, other ] = duel.fighters;
		me.command = watched ? minds[ 0 ].wants( me, duel ) : mine ?? { ...newCommand(), look: me.command.look };
		other.command = watched || state.rival === 'fights' ? minds[ 1 ].wants( other, duel ) : state.rival === 'fences' ? fencers[ 1 ].wants( other, duel ) : idler.wants( other, duel );
		duel.step();

	}

	const poses: SubjectPose[] = BEGIN.map( () => ( { x: 0, y: 0, z: 0, height: 1.75, facing: 0 } ) ), places = BEGIN.map( () => ( { x: 0, y: 0, z: 0, turn: 0 } ) );
	function show( share: number ): void {

		duel.fighters.forEach( ( { adept }, i ) => {

			const shown = adept.show( share ), { place } = shown, { group, rig } = two[ i ];
			rig.pose( shown );
			group.position.set( place.x, place.y, place.z );
			group.rotation.y = place.turn;
			Object.assign( places[ i ], place );
			Object.assign( poses[ i ], { x: place.x, y: place.y, z: place.z, facing: place.turn } );

		} );
		folk.show();
		flies.show( duel, share, places );

	}

	// ---- the camera: over the shoulder, farther off and wider the faster it goes, and into its turns a little

	const SIDE = - 0.13, near = SHOTS.shoulder.size, keys = [ { at: 0, size: near } ], over: Shot & { fov: number; roll: number; x: number } = { ...SHOTS.shoulder, hand: { ...SHOTS.shoulder.hand!, zoom: undefined, tilt: { up: 78, down: 74 } }, fov: 52, roll: 0, keys, x: SIDE, follow: { along: 0.13, rise: 0.15 }, blocked: { through: BUILT } };
	const eased = { fast: 0, roll: 0, far: 0, close: 0, high: 0, x: 0, z: 0, kick: 0, draws: 0, lingers: 0, yaw: 0, pitch: 0 }, was = { x: NaN, z: 0 }, smooth = ( t: number ) => { const u = Math.min( Math.max( t, 0 ), 1 ); return u * u * ( 3 - 2 * u ); };
	function follows( dt: number ): void {

		const [ { adept }, other ] = duel.fighters, k = ( time: number ) => 1 - Math.exp( - dt / time ), { flight } = adept, inAir = adept.carried !== 'feet';
		eased.fast += ( ( inAir ? Math.min( Math.max( flight.pace - 9, 0 ) / 22, 1 ) : 0 ) - eased.fast ) * k( 0.45 );
		eased.roll += ( ( inAir ? flight.bank.at[ 0 ] : 0 ) - eased.roll ) * k( 0.4 );
		const at = other.middle, me = adept.at, d = Math.hypot( at.x - me.x, at.y - me.y - 1.3, at.z - me.z ), locked = keeps();
		eased.far += ( ( locked ? 1 : 0 ) - eased.far ) * k( 0.5 );
		eased.close += ( ( locked ? smooth( ( 7 - d ) / 5 ) : 0 ) - eased.close ) * k( 0.6 );
		eased.high += ( ( locked ? smooth( Math.abs( at.y - me.y - 1 ) / Math.max( d, 1 ) ) : 0 ) - eased.high ) * k( 0.6 );
		keys[ 0 ].size = near * state.far * ( 1 + 0.45 * eased.fast + FRAMES.far * eased.far + FRAMES.close * eased.close + FRAMES.high * eased.high );
		// (what he does is in the lens, too)
		eased.kick *= Math.exp( - dt / 0.16 );
		eased.draws += ( Math.min( adept.casting.charged / 1.2, 1 ) * ( charges ? 1 : 0 ) - eased.draws ) * k( charges ? 0.25 : 0.06 );
		eased.lingers += ( ( duel.pace( 0 ) < 1 ? 1 : 0 ) - eased.lingers ) * k( 0.08 );
		over.fov = 52 + 14 * eased.fast + eased.kick - NARROWER * eased.draws - LINGERS * eased.lingers;
		// (it leans with whom it follows, and whom it follows comes to the middle)
		over.roll = eased.roll / DEG * 0.2;
		over.x = ( SIDE + ( FRAMES.aside[ 0 ] + ( FRAMES.aside[ 1 ] - FRAMES.aside[ 0 ] ) * eased.close - SIDE ) * eased.far ) * ( 1 - 0.7 * eased.fast );
		if ( dt === 0 ) return;
		// (how he goes over the ground, unless he was put elsewhere)
		const { x: mx, z: mz } = me, went = Math.hypot( mx - was.x, mz - was.z ) / dt < 200;
		eased.x += ( ( went ? ( mx - was.x ) / dt : 0 ) - eased.x ) * k( 0.12 );
		eased.z += ( ( went ? ( mz - was.z ) / dt : 0 ) - eased.z ) * k( 0.12 );
		Object.assign( was, { x: mx, z: mz } );
		if ( ! locked ) {

			eased.yaw = eased.pitch = 0;
			// (it comes round behind whoever goes elsewhere than it looks, as long as no hand turns it: not at all behind who comes straight toward it, and the more the
			// farther across it he goes)
			const { x, z } = eased, pace = Math.hypot( x, z ), [ walks, runs, flown ] = COMES_ROUND, rate = inAir ? walks + ( flown - walks ) * smooth( ( pace - 5 ) / 15 ) : smooth( pace / 1.5 ) * ( walks + ( runs - walks ) * smooth( ( pace - 1.8 ) / 2 ) );
			hand.turn( - Math.sin( Math.atan2( - x, - z ) - camera.view.yaw ) * rate * smooth( ( rested - RESTS[ 0 ] ) / ( RESTS[ 1 ] - RESTS[ 0 ] ) ) * smooth( pace / 1 ) * dt / hand.turnRate, 0 );
			return;

		}
		// (it is turned after the other as a hand would turn it, and stops with them: slower where they pass close over him, where a step is half a turn)
		const way = ahead(), wrapped = ( a: number ) => Math.atan2( Math.sin( a ), Math.cos( a ) ), to = Math.atan2( - ( at.x - me.x ), - ( at.z - me.z ) ) + FRAMES.round[ 0 ] + ( FRAMES.round[ 1 ] - FRAMES.round[ 0 ] ) * eased.close, tilt = Math.asin( Math.min( Math.max( way.y, - 1 ), 1 ) );
		const wish = Math.min( Math.max( Math.atan2( at.y - me.y - 1.3, Math.max( Math.hypot( at.x - me.x, at.z - me.z ), 1 ) ) * 0.8 - 0.1, FRAMES.steep[ 0 ] ), FRAMES.steep[ 1 ] ), w = FRAMES.follows * Math.min( d / 5, 1 );
		eased.yaw += ( w * w * wrapped( to - camera.view.yaw ) - 2 * w * eased.yaw ) * Math.min( dt, 0.03 );
		eased.pitch += ( w * w * ( wish - tilt ) - 2 * w * eased.pitch ) * Math.min( dt, 0.03 );
		hand.turn( - eased.yaw * dt / hand.turnRate, - eased.pitch * dt / hand.turnRate );

	}

	let slipped = false;
	/** What has just happened, as the picture has it. */
	function tells(): void {

		const [ me ] = duel.fighters, { untouched } = me.adept;
		if ( untouched && ! slipped ) eased.kick = WIDER;
		slipped = untouched;
		for ( const { what, on, hard } of duel.told ) {

			if ( what === 'hit' ) camera.shake( ( on === me ? SHAKES.hit : SHAKES.hits ) * Math.min( 0.4 + hard, 1.3 ) );
			else if ( what === 'turned back' ) camera.shake( SHAKES.back );
			else if ( what === 'let go' && on === me && hard > 0.9 ) camera.shake( SHAKES.great * hard );
			else if ( what === 'stopped' && on === me ) camera.shake( SHAKES.hit * 0.4 );

		}
		duel.told.length = 0;

	}

	function draw( dt: number ): void {

		const v = camera.view;
		lookBy( look, v.position, v.quaternion, v.fov );
		view.open( v.position, v.anchor, dt );
		// (a camera inside someone does not see them)
		folk.see( two[ 0 ], ! camera.within( poses[ 0 ], poses[ 0 ].height, 0.35 ) );
		folk.show();
		if ( v.cut ) run.leapt();

	}

	const wide = () => canvas.clientWidth / Math.max( canvas.clientHeight, 1 );
	function frame( dt: number, time: number ): void {

		hand.turnRate = state.turnRate;
		input.update( time );
		if ( shift > 0 ) shift += dt;
		holding( dt );
		since += dt;
		rested += dt;
		const c = watched ? null : steered();
		if ( c ) {

			c.spell = casts;
			c.move = moves;
			moves = null;
			c.dodge = darts;
			c.act = does ?? c.act;
			casts = null;
			darts = false;

		}
		left += dt * state.time * duel.pace( dt );
		// (what is asked for once waits for a step)
		if ( c && left < STEP ) casts = c.spell, moves = c.move, darts = c.dodge;
		else does = null;
		while ( left >= STEP ) {

			step( c );
			if ( c ) c.spell = c.move = null, c.dodge = false;
			left -= STEP;

		}
		show( left / STEP );
		tells();
		follows( dt );
		camera.aspect = wide();
		camera.step( dt );
		draw( dt );
		const [ me, other ] = duel.fighters;
		panel.show( `${ me.adept.carried.padEnd( 7 ) } ${ me.adept.pace.toFixed( 1 ).padStart( 5 ) } m/s\nhits    ${ other.hits } given   ${ me.hits } taken\nhealth  ${ Math.round( me.health * 100 ) } %${ locks ? '\nkeeps the other in sight' : '' }`, input.locked || still, meant, c?.faces ? placeOf( other.middle ) : null );

	}

	/** The two meet, whoever is at the keys the one or the other of them. */
	function meets(): void {

		const you = PEOPLE.indexOf( state.you );
		two = [ you, 1 - you ].map( ( i ) => folk.figures[ i ] );
		for ( const one of two ) folk.see( one, true );
		const [ a, b ] = two.map( ( { rig }, i ) => new Adept( rig.body, { seed: 3 + i, manner: MANNERS[ i ? 1 - you : you ], ease: i ? undefined : EASES[ state.hands ] } ) );
		duel = new Duel( a, b );

	}

	function again(): void {

		begin( 0 );
		run.leapt();
		settle();

	}

	/** The view as it is once it has come to rest. */
	function settle(): void {

		show( 0 );
		eased.fast = eased.roll = 0;
		over.arrive = 'cut';
		camera.play( over, () => poses[ 0 ] );
		camera.aspect = wide();
		camera.step( 0 );
		for ( let i = 0; i < 90; i ++ ) {

			follows( 1 / 60 );
			camera.step( 1 / 60 );

		}
		camera.view.cut = true;
		draw( 1e3 );

	}

	meets();
	begin( run.time );
	const panel = new AdeptPanel( state, {
		you() { meets(); again(); },
		hands() { const { adept } = duel.fighters[ 0 ]; adept.ease = EASES[ state.hands ] ?? adept.manner.ease; },
		hurt() { duel.fighters[ 0 ].health = 0.2; },
		again,
	}, ! still );
	if ( ! still ) listen();
	settle();
	let begun = false;
	shows( {
		step: ( dt ) => { if ( dt > 0 || ! begun ) frame( dt, run.now ); begun = true; },
		tells: () => ( { adept: duel.fighters[ 0 ].adept.carried } ),
		handles: { adeptPage: { get duel() { return duel; }, get fencers() { return fencers; }, state, camera, hand, press, release, begin() { begin( 0 ); settle(); }, meets() { meets(); again(); } } },
	} );

}
