// The beasts' page: beasts on an open field, each going about by itself, one of them followed and steered by hand.
//
// It is where their motion ( packages/beasts/ ) and what grows on them ( packages/render/coat/ ) are tried: nothing is played
// back, so there is no time to seek to, but the same address shows the same moment: `?paused&t=12` is what they have come to
// after twelve seconds ( docs/reference/url-options.md, The beasts' page ).
//
// It lives in the app layer because only the app builds across the packages.
import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PACES, type BeastBody, type BeastBuild, type Steered } from '../../packages/beasts/index.ts';
import { plainWorld, Ruled } from '../../packages/world/index.ts';
import { settings } from '../AppSettings.ts';
import { BUILDS, CREATURES } from '../../game/content/index.ts';
import { failed, openPage } from '../stage/page.ts';
import { lookBy } from '../stage/seen.ts';
import { BeastPanel, type BeastState } from './BeastPanel.ts';
import { Bout, movesOf, type Blow } from './Bout.ts';
import { heightAt, LAST, LEVEL } from './field.ts';
import { beside } from './Beside.ts';
import { Lights } from './Lights.ts';
import { BEASTS, bodiesOf, Herd, STEP, type Living } from './Herd.ts';

/** the height of what is seen, in degrees */
const FOV = 34;
/** how far the ground's lines go ( m ), and how strong they are */
const LINES = { reach: 72, strong: 0.3 };
/** the camera's place from a beast of a tiger's size as the page opens, and beside one whose gait is looked at ( m ) */
const BACK = new THREE.Vector3( 4.6, 1.5, 3.4 ), BESIDE = 6.4;
/** and from between two that fight, over how far apart they stand */
const BETWEEN = new THREE.Vector3( 1.3, 0.3, 0.25 );
/** the keys of a fight: its three spells, what it does to whoever is right before it, how it gets out of the way, how it guards itself, and how it is hit */
const BLOWS: Readonly<Record<string, Blow>> = { KeyJ: 0, KeyK: 1, KeyL: 2, KeyH: 3, KeyU: 'slips', KeyO: 'wards', KeyI: 'reels' };
/** how near the ground the camera comes ( m ) */
const LOW = 0.25;

export async function startBeastPage(): Promise<void> {

	const { stage: { kit, canvas }, world, look, run, shows } = await openPage( { hour: 10, weather: 'clear' }, ( kit, sky, upscaler ) => plainWorld( kit, { level: LEVEL, reach: LAST, high: heightAt }, sky, upscaler ) );
	// (`beastGoes`: the followed one goes straight on, for a picture of a gait, and nobody else is there)
	const straight = PACES.find( ( p ) => p === settings.get( 'beastGoes' ) ) ?? null, asked = settings.get( 'beast' ) ?? '';
	// ( of the animals only the one that is asked for is here, with as many as go together )
	const animal = asked in CREATURES ? CREATURES[ asked ] : null;
	const state: BeastState = { beast: animal ? asked : BEASTS.find( ( b ) => b === asked ) ?? 'baihu', byItself: true, pace: 'walk', time: 1 };
	// ( and of several asked for by name only those )
	const named = asked.split( ',' ).filter( ( n ) => n in CREATURES || n in BUILDS );
	if ( named.length > 1 ) state.beast = named[ 0 ];
	const here: readonly string[] = named.length > 1 ? named : straight ? [ state.beast ] : animal ? Array<string>( Number( settings.get( 'beastMany' ) ) || animal.together[ 1 ] ).fill( asked ) : BEASTS, bodies: BeastBody[] = await bodiesOf( here ).catch( failed );
	const herd = new Herd( kit, world, bodies, { ground: heightAt } ), who = settings.get( 'beastBeside' ), person = who ? await beside( kit, world, who ).catch( failed ) : null;
	world.guests.push( new Ruled( kit, heightAt, LINES ), ...herd.guests, ...person ? [ person ] : [] );
	const begins = straight ? [ { x: 0, z: 0, heading: 0.6, home: { x: 0, z: 0 } } ] : herd.homes( 0, 0 );
	herd.begin( begins );
	const fight = settings.has( 'beastFights' ) && here.length > 1;
	if ( fight ) {

		// ( the first two stand before each other, and how far apart that is they tell themselves )
		const apart = Bout.apart( herd.living[ 0 ], herd.living[ 1 ] ) / 2;
		[ - 1, 1 ].forEach( ( side, i ) => { begins[ i ] = { x: 0, z: side * apart, heading: side < 0 ? 0 : Math.PI, home: { x: 0, z: 0 } }; } );
		herd.begin( begins );

	}
	const { living } = herd, bout = new Bout( living, heightAt );
	world.guests.push( new Lights( kit, () => bout.spells.lights() ) );
	if ( fight ) bout.begin( [ living[ 0 ], living[ 1 ] ] );
	const one = (): Living => living.find( ( b ) => b.name === state.beast )!;

	const keys = new Set<string>(), camera = new THREE.PerspectiveCamera( FOV, 1, 0.1, 1000 ), controls = new OrbitControls( camera, canvas ), followed = new THREE.Vector3();
	let left = 0, goal: THREE.Vector3 | null = null;
	Object.assign( controls, { enableDamping: false, enablePan: false, minDistance: 2, maxDistance: 90, maxPolarAngle: 1.62 } );

	const held = ( ...codes: string[] ): number => Number( codes.some( ( c ) => keys.has( c ) ) );
	/** What the hand at the keys wants of the one it steers, or nothing. */
	function steered(): Steered | null {

		const right = held( 'KeyD', 'ArrowRight' ) - held( 'KeyA', 'ArrowLeft' ), ahead = held( 'KeyW', 'ArrowUp' ) - held( 'KeyS', 'ArrowDown' ), up = held( 'KeyE' ) - held( 'KeyQ' ), pace = held( 'ShiftLeft', 'ShiftRight' ) ? 'run' : state.pace;
		if ( right || ahead || up ) {

			goal = null;
			state.byItself = false;
			// (up or down alone: on the way it is going)
			const d = camera.getWorldDirection( new THREE.Vector3() ), yaw = right || ahead ? Math.atan2( d.x, d.z ) - Math.atan2( right, ahead ) : one().life.heading();
			return { way: [ Math.sin( yaw ), 0.6 * up, Math.cos( yaw ) ], pace, goal: null };

		}
		return state.byItself ? null : { way: null, pace, goal: goal && [ goal.x, goal.y, goal.z ] };

	}

	/** One step of everybody's: the one that is followed goes as the hand at the keys has it, and two that fight as that wants it. */
	function goOn(): void {

		bout.step( STEP );
		herd.goOn( ( who ) => {

			const { life } = who, hand = ( who === one() && ! straight ? steered() : null ) ?? bout.goes( who );
			if ( straight ) life.straight( STEP, straight ); else if ( hand ) life.goes( STEP, hand );
			return !! ( straight ?? hand );

		} );

	}

	/** The place of the one followed, as it is drawn; of two that fight, between them. */
	function followPoint( out: THREE.Vector3 ): THREE.Vector3 {

		out.fromArray( one().shown );
		const other = bout.pair && living.find( ( b ) => b !== one() && bout.pair!.includes( b ) );
		return other ? out.lerp( new THREE.Vector3( ...other.shown ), 0.5 ) : out;

	}

	function frame(): void {

		const { life: { size } } = one();
		const { heading } = begins[ here.indexOf( state.beast ) ];
		followPoint( followed );
		controls.target.copy( followed );
		// (a gait is looked at from its side)
		camera.position.copy( straight ? new THREE.Vector3( - Math.cos( heading ) * BESIDE, 0.5, Math.sin( heading ) * BESIDE ) : fight ? BETWEEN : BACK ).multiplyScalar( fight ? Bout.apart( living[ 0 ], living[ 1 ] ) : size ).add( followed );
		controls.update();
		stands();
		run.leapt();

	}

	/** The person stands on the ground before the one that is followed, a little to its right, and looks the way it does. */
	function stands(): void {

		const { life, shown: [ x, , z ] } = one(), yaw = life.heading(), side = 0.3 * life.size, ahead = 1 + Math.max( ...life.bones.at.map( ( p ) => ( p[ 0 ] - x ) * Math.sin( yaw ) + ( p[ 2 ] - z ) * Math.cos( yaw ) ) ), px = x - Math.cos( yaw ) * side + Math.sin( yaw ) * ahead, pz = z + Math.sin( yaw ) * side + Math.cos( yaw ) * ahead;
		person?.stands( [ px, heightAt( px, pz ), pz ], yaw );

	}

	/** The one that is followed and the nearest to it fight by themselves, or leave off. */
	function fights(): void {

		const other = bout.pair ? null : bout.nearest( one() );
		bout.begin( other && [ one(), other ] );
		if ( other ) state.byItself = true;

	}
	const strikes = ( blow: Blow ): boolean => bout.strikes( one(), blow ) || blow === 'slips' && bout.strikes( one(), 'dodge' );

	function follow( name: string ): void {

		const by = camera.position.clone().sub( controls.target ).divideScalar( one().life.size );
		state.beast = name;
		if ( ! bout.pair?.includes( one() ) ) bout.begin( null );
		goal = null;
		state.byItself = true;
		followPoint( followed );
		controls.target.copy( followed );
		camera.position.copy( followed ).addScaledVector( by, one().life.size );
		controls.update();
		stands();
		run.leapt();

	}

	/** Where the ground is under a point of the picture. */
	function pointed( x: number, y: number ): THREE.Vector3 | null {

		camera.aspect = canvas.clientWidth / Math.max( canvas.clientHeight, 1 );
		camera.updateProjectionMatrix();
		const ray = new THREE.Vector3( x / canvas.clientWidth * 2 - 1, 1 - y / canvas.clientHeight * 2, 0.5 ).unproject( camera ).sub( camera.position ).normalize(), p = camera.position.clone();
		for ( let d = 0; d < 150; d += 0.1 ) { p.addScaledVector( ray, 0.1 ); if ( p.y <= heightAt( p.x, p.z ) ) return p; }
		return null;

	}

	function listen(): void {

		let down: { x: number; y: number } | null = null;
		canvas.addEventListener( 'pointerdown', ( e ) => { down = e.button === 0 ? { x: e.clientX, y: e.clientY } : null; } );
		canvas.addEventListener( 'pointerup', ( e ) => {

			if ( down && Math.hypot( e.clientX - down.x, e.clientY - down.y ) < 5 ) { goal = pointed( e.clientX, e.clientY ); if ( goal ) state.byItself = false; }
			down = null;

		} );
		window.addEventListener( 'keydown', ( e ) => {

			if ( e.metaKey || e.ctrlKey || e.altKey || ( e.target as HTMLElement | null )?.closest?.( '.lil-gui' ) ) return;
			keys.add( e.code );
			if ( e.code === 'KeyE' || e.code === 'KeyQ' ) return;
			if ( e.code in BLOWS && ! e.repeat ) strikes( BLOWS[ e.code ] ); else if ( e.code === 'KeyF' && ! e.repeat ) fights();
			else if ( /^Digit[123]$/.test( e.code ) ) state.pace = PACES[ Number( e.code[ 5 ] ) - 1 ];
			else if ( e.code === 'Space' ) { state.byItself = true; goal = null; } else if ( e.code === 'Tab' ) follow( living[ ( living.indexOf( one() ) + 1 ) % living.length ].name );
			else if ( ! e.code.startsWith( 'Arrow' ) ) return;
			e.preventDefault();

		} );
		window.addEventListener( 'keyup', ( e ) => keys.delete( e.code ) );
		window.addEventListener( 'blur', () => keys.clear() );

	}

	for ( let n = Math.round( run.time / STEP ); n > 0; n -- ) goOn();
	herd.show( 0 );
	const panel = new BeastPanel( state, here, { follow, strikes, fights, moves: () => movesOf( state.beast ).map( ( { does } ) => does ) }, ! run.paused );
	if ( ! run.paused ) listen();
	frame();
	// ( a picture that stands still is a picture of all of them )
	const dressed = herd.dress( () => camera.position.toArray() );
	if ( run.paused ) await dressed;

	function step( dt: number ): void {

		left += dt * state.time;
		while ( left >= STEP ) { goOn(); left -= STEP; }
		herd.show( left / STEP );
		const now = followPoint( new THREE.Vector3() );
		// (the camera goes along evenly, and minds the ground)
		now.y = followed.y + ( now.y - followed.y ) * ( 1 - Math.exp( - 5 * dt * state.time ) );
		const by = now.clone().sub( followed );
		followed.copy( now );
		camera.position.add( by );
		controls.target.add( by );
		camera.position.y = Math.max( camera.position.y, heightAt( camera.position.x, camera.position.z ) + LOW );
		camera.lookAt( controls.target );
		camera.updateMatrixWorld();
		lookBy( look, camera.position, camera.quaternion, FOV );
		const { life } = one(), move = life.fighting();
		panel.show( `${ state.beast }   ${ move ? `${ move.does }: ${ move.phase }` : life.does() }   ${ life.speed().toFixed( 1 ) } m/s\n${ bout.pair ? 'fights' : state.byItself ? 'goes by itself' : 'steered' }` );

	}
	shows( {
		step,
		tells: () => ( { beast: state.beast } ),
		handles: { beastPage: { bout, strikes, stands, person, build: ( name: string, build?: BeastBuild ) => herd.rebuild( name, build ), get state() { const { life, shown } = one(); return { ...state, does: life.does(), speed: life.speed(), at: shown }; }, follow, living, camera, controls } },
	} );

}
