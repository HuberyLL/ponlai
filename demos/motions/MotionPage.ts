// The motion preview: one figure on plain lit ground, moving in one of the library's ways, or two at something
// they do together, for reading it up close.
//
// It lives in the app layer because only the app builds across the packages (ARCHITECTURE.md, rule
// 12). The address chooses what it shows (docs/reference/url-options.md, The motion preview); `t`
// is the motion's time, so `?paused&motion=sit&t=6` is a still (tools/motion/motion-sheet.mjs captures any frame).
//
// The page keeps the pages' contract with the tools: `window.__PONLAI__` (with `motionPage`) and
// `window.__THREE_GAME_DIAGNOSTICS__`.
import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HAND_SHAPES, type ShapeName } from '../../packages/motion/index.ts';
import { plainWorld, Ruled } from '../../packages/world/index.ts';
import { settings } from '../AppSettings.ts';
import { Folk, MAN } from '../stage/Folk.ts';
import { openPage } from '../stage/page.ts';
import { lookBy } from '../stage/seen.ts';
import { Joints } from './Joints.ts';
import { MotionPlayer, frameOf } from './MotionPlayer.ts';
import { isThing } from './things.ts';
import { MotionPanel, VIEWS, type MotionState, type MotionView } from './MotionPanel.ts';

/** the ground's height (m), and how far its lines go and how strong they are */
const GROUND = 2, LINES = { reach: 40, strong: 0.7, fine: true };
const FOV = 30;
/** what the camera's frame holds: the figure on its feet, its arms up or a leg out (m, half its
 * width and its height) */
const WIDE = 0.75, TALL = 2.1;

// the directions the camera looks from, toward the figure (it faces +z, its left is +x)
const SIDES: Record<MotionView, THREE.Vector3> = {
	'front': new THREE.Vector3( 0, 0.18, 1 ).normalize(),
	'side': new THREE.Vector3( 1, 0.18, 0 ).normalize(),
	// (a hair off straight down, so the orbit keeps its up)
	'top': new THREE.Vector3( 0, 1, 0.02 ).normalize(),
	'three-quarter': new THREE.Vector3( 0.62, 0.42, 0.66 ).normalize(),
};

const viewOf = ( name: string | null ): MotionView => ( VIEWS as readonly string[] ).includes( name ?? '' ) ? name as MotionView : 'three-quarter';

/** what the settings say of the hands: one shape for both, or the left one's and the right one's */
const shapesOf = ( names: string | null | undefined ): MotionPlayer[ 'shapes' ] => {

	const [ left = null, right = left ] = ( names || '' ).split( ',' ).map( ( name ) => name in HAND_SHAPES ? name as ShapeName : null );
	return [ left, right ];

};
const thingOf = ( name: string | null | undefined ): MotionPlayer[ 'holds' ] => isThing( name ) ? name : null;

export async function startMotionPage(): Promise<void> {

	const { stage: { kit, canvas }, world, look, run, shows } = await openPage( { hour: 10, weather: 'clear' }, ( kit, sky, upscaler ) => plainWorld( kit, { level: GROUND }, sky, upscaler ) );
	const folk = await Folk.open( kit, world, settings.get( 'motionWho' ) ?? MAN, settings.get( 'motionWith' ), 'all' ), stage = new THREE.Group(), root = new THREE.Group(), camera = new THREE.PerspectiveCamera( FOV, 1, 0.1, 1000 );
	world.guests.push( new Ruled( kit, GROUND, LINES ) );
	stage.position.y = GROUND;
	root.name = 'figure';
	stage.add( root );
	stage.updateMatrixWorld( true );
	const player = new MotionPlayer( root, folk, kit, world );

	const state: MotionState = {
		motion: settings.get( 'motion' ) ?? 'free',
		time: 0,
		playing: true,
		speed: 1,
		view: viewOf( settings.get( 'motionView' ) ),
		joints: settings.has( 'joints' ),
	};
	let joints: Joints | null = null;
	// what the pose shows (motion and time), and the frame's target the camera follows from
	let shown = '';
	const followed = new THREE.Vector3(), target = new THREE.Vector3(), controls = new OrbitControls( camera, canvas );
	controls.enableDamping = false;

	function frame(): void {

		player.show( state.time );
		followPoint( target );
		const back = SIDES[ state.view ], tanV = Math.tan( THREE.MathUtils.degToRad( FOV / 2 ) );
		camera.aspect = canvas.clientWidth / Math.max( canvas.clientHeight, 1 );
		const wide = player.two ? WIDE * 2 : WIDE, distance = Math.max( TALL / 2 / tanV, wide / tanV / camera.aspect ) + wide;
		camera.up.set( 0, 1, 0 );
		camera.position.copy( target ).addScaledVector( back, distance );
		camera.lookAt( target );
		camera.updateMatrixWorld();
		controls.target.copy( target );
		controls.update();
		followed.copy( target );
		run.leapt();

	}
	// the point the camera follows as the figure walks: its root, at hip height
	function followPoint( out: THREE.Vector3 ): THREE.Vector3 {

		return player.middle( out ).add( new THREE.Vector3( 0, 0.85, 0 ) );

	}

	// (a way the library lacks shows the stand and the walk)
	function setMotion( motion: string ): void {

		state.motion = player.motions.includes( motion ) ? motion : 'free';
		player.set( state.motion );
		state.time = player.wrap( state.time );
		frame();
		panel.motionChanged();

	}
	function setView( view: MotionView ): void {

		state.view = view;
		frame();

	}
	function showJoints( on: boolean ): void {

		state.joints = on;
		if ( on ) joints ??= new Joints( player.figure.group );
		joints?.see( on );

	}

	if ( ! player.motions.includes( state.motion ) ) state.motion = 'free';
	player.holds = thingOf( settings.get( 'motionThing' ) );
	player.walking = settings.has( 'motionWalking' );
	player.shapes = shapesOf( settings.get( 'motionHands' ) );
	player.set( state.motion );
	state.time = player.wrap( run.time );
	const panel = new MotionPanel( state, {
		motions: player.motions,
		player: () => player,
		setMotion, setView, setJoints: showJoints,
		setPlayer: ( to ) => {

			Object.assign( player, to );
			setMotion( state.motion );

		},
		gui: ! run.paused,
	} );
	if ( state.joints ) showJoints( true );
	frame();

	function step( dt: number ): void {

		if ( state.playing && dt > 0 ) state.time = player.wrap( state.time + dt * state.speed );
		const key = `${ state.motion } ${ state.time }`;
		if ( key !== shown ) {

			player.show( state.time );
			// a pose that playing did not make is no way on from the last one
			if ( ! ( state.playing && dt > 0 ) ) run.leapt();
			shown = key;
			const now = followPoint( new THREE.Vector3() ), by = now.clone().sub( followed );
			camera.position.add( by );
			controls.target.add( by );
			followed.copy( now );

		}
		camera.updateMatrixWorld();
		lookBy( look, camera.position, camera.quaternion, FOV );
		joints?.draw( look, canvas );
		panel.update();

	}
	shows( {
		step,
		tells: () => ( { motion: state.motion, motionTime: state.time, motionFrame: frameOf( state.time ) } ),
		handles: {
			motionPage: {
				get motions() { return player.motions; },
				get state() { return { ...state, length: player.length, frame: frameOf( state.time ), shows: player.shows }; },
				show( motion: string, time: number ) {

					state.playing = false;
					if ( motion !== state.motion ) setMotion( motion );
					state.time = player.wrap( time );

				},
				setView,
			},
		},
	} );

}
