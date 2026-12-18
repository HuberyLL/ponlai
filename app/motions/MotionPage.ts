// The motion preview: one islander playing its clips on plain lit ground, for reading them up close.
//
// The motion preview, which motions.html loads behind its entry (MotionsBoot.ts): one of the game's
// islanders (a man of 30 in the first of the game's looks, characters/looks.ts `bareLook`, in the
// look's own build) on level grey ground under an open sky, playing one of its clips or a sequence
// the game joins (MotionPlayer.ts), with an orbiting camera, a panel to play, pause and step it, and
// marks on its timeline where a motion check flagged it (MotionPanel.ts). It is assembled as the test
// scenes are (app/scenes/ScenePage.ts: the render pipeline's assembly on its neutral inputs) with
// the island's figure and the game's view in it, so it lives in the app layer, the one place that
// builds across the packages (ARCHITECTURE.md, rule 12).
// - The address chooses what it shows (docs/reference/url-options.md, The motion preview): `motion`
//   (a clip or a sequence), `motionView` (the side the camera stands on), `joints` and
//   `motionReport`; the time is the scene's (`t`), so `?paused&motion=Sit&t=4.2` is a still of
//   Sit at 4.2 s in the test mode, and a scene jump to another `t` or motion draws what a fresh
//   load of it draws (the tools capture any frame: tools/island/motion-sheet.mjs).
// - While the scene clock runs, the motion plays on by the scene's step times the panel's speed,
//   in a loop; a pause, a step or a seek sets its time. A change of pose that playing does not make
//   is a scene event (`motion seek`), so a paused page settles again on the new frame.
// - The ground is drawn with a grid (lines every 10 cm, stronger every metre, the axes through the
//   islander's start tinted), so a foot that slides or a body that drifts shows against it. The
//   camera frames the box of every joint over the whole motion (`frame`), so the whole figure
//   stays in view as large as it can be; in the sequences in which the islander walks off it
//   follows the islander, the box taken about its root.
// - It keeps the island page's contract with the tools: `window.__PONLAI__` (with `motionPage`,
//   its own handles) and `window.__THREE_GAME_DIAGNOSTICS__` with its `settled` signal, on the dev
//   server or with `?debug`.
import * as THREE from 'three/webgpu';
import { abs, float, fract, fwidth, max, min, mix, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { startScene, bakeRainCollision, createMovingShadows, declareSceneEvents, defaultPlant, neutralBounceGround, neutralFields, neutralLattice, placeVegetation, renderEvent, Vegetation, type SceneContent } from '../../packages/render/index.ts';
import { browserHost } from '../../packages/render/browser.ts';
import type { Look } from '../../packages/render/setup.ts';
import { bareLook, loadVillager, PROPORTIONS } from '../../packages/island/index.ts';
import { settings } from '../AppSettings.ts';
import { groundDisc, surface } from '../scenes/TestScene.ts';
import { MOTIONS, MotionPlayer, frameOf, type Motion } from './MotionPlayer.ts';
import { MotionPanel, VIEWS, type MotionState, type MotionView } from './MotionPanel.ts';

/** the ground's height over the sea (m) and its albedo (linear) */
const GROUND = 2, GREY = 0.2;
/** the camera's vertical field of view (degrees) */
const FOV = 30;
/** how far the camera's frame reaches beyond the joints (m): the top of the head, the feet's soles */
const MARGIN = 0.16;
/** what a jump may change on this page: the render pipeline's scene options and the motion's */
const SCENE_OPTIONS = [ 'weather', 'wind', 'windDir', 'preset', 'hour', 'moon', 't', 'clouds', 'dayLength', 'paused', 'clock', 'motion', 'motionView', 'motionClose' ];

// the directions the camera looks from, toward the islander (it faces +z, its left is +x)
const SIDES: Record<MotionView, THREE.Vector3> = {
	'front': new THREE.Vector3( 0, 0.18, 1 ).normalize(),
	'side': new THREE.Vector3( 1, 0.18, 0 ).normalize(),
	// (a hair off straight down, so the orbit keeps its up)
	'top': new THREE.Vector3( 0, 1, 0.02 ).normalize(),
	'three-quarter': new THREE.Vector3( 0.62, 0.42, 0.66 ).normalize(),
};

const motionEvent = declareSceneEvents( {
	// the pose set to another time or motion, not by playing: a jump of the scene
	'motion seek': true,
} );

const motionOf = ( name: string | null ): Motion => ( MOTIONS as readonly string[] ).includes( name ?? '' ) ? name as Motion : 'Idle';
const viewOf = ( name: string | null ): MotionView => ( VIEWS as readonly string[] ).includes( name ?? '' ) ? name as MotionView : 'three-quarter';

/** The ground's grid on a lit grey surface: thin lines every 10 cm (faded out where they would
 * crowd), strong ones every metre, the x axis reddish and the z axis bluish. */
function gridGround(): THREE.MeshStandardNodeMaterial {

	const material = surface( 'motion ground', [ GREY, GREY, GREY ] );
	const p = positionWorld.xz;
	// a line's coverage at spacing `s`: about a pixel wide, whatever the distance
	const lines = ( s: number, width: number ) => {

		const q = p.div( s );
		const d = abs( fract( q.sub( 0.5 ) ).sub( 0.5 ) ).div( max( fwidth( q ), 1e-6 ) );
		return float( 1 ).sub( min( min( d.x, d.y ).div( width ), 1 ) );

	};
	const fine = lines( 0.1, 1 ).mul( float( 1 ).sub( smoothstep( 0.15, 0.35, fwidth( p.div( 0.1 ) ).x ) ) );
	const metre = lines( 1, 1.6 );
	const axis = ( v: THREE.Node<'float'> ) => float( 1 ).sub( min( abs( v ).div( max( fwidth( v ), 1e-6 ) ).div( 2 ), 1 ) );
	let colour: THREE.Node<'vec3'> = vec3( GREY, GREY, GREY );
	colour = mix( colour, vec3( 0.13, 0.13, 0.13 ), fine );
	colour = mix( colour, vec3( 0.05, 0.05, 0.05 ), metre );
	colour = mix( colour, vec3( 0.4, 0.07, 0.05 ), axis( p.y ) );
	colour = mix( colour, vec3( 0.05, 0.1, 0.4 ), axis( p.x ) );
	material.colorNode = colour;
	return material;

}

/** The joints of a figure's skeleton as dots, and its bones as sticks, drawn over the figure. */
class Joints {

	readonly group = new THREE.Group();
	private readonly bones: THREE.Bone[] = [];
	private readonly dots: THREE.Mesh[] = [];
	private readonly sticks: { mesh: THREE.Mesh; bone: THREE.Bone; parent: THREE.Bone }[] = [];

	constructor( figure: THREE.Object3D ) {

		this.group.name = 'joints';
		const dot = new THREE.SphereGeometry( 0.012, 10, 6 ), stick = new THREE.CylinderGeometry( 0.004, 0.004, 1, 6 );
		stick.translate( 0, 0.5, 0 );
		const red = surface( 'joint', [ 0.85, 0.12, 0.08 ] ), yellow = surface( 'bone', [ 0.85, 0.7, 0.1 ] );
		for ( const m of [ red, yellow ] ) {

			m.depthTest = false;
			m.depthWrite = false;

		}
		figure.traverse( ( o ) => {

			if ( ! ( o as THREE.Bone ).isBone ) return;
			const bone = o as THREE.Bone;
			this.bones.push( bone );
			const d = new THREE.Mesh( dot, red );
			d.renderOrder = 11;
			this.dots.push( d );
			this.group.add( d );
			// (no stick from the rig's root bone, on the ground, to the bones it places: the body and the feet)
			if ( ( bone.parent?.parent as THREE.Bone | null )?.isBone ) {

				const s = new THREE.Mesh( stick, yellow );
				s.renderOrder = 10;
				this.sticks.push( { mesh: s, bone, parent: bone.parent as THREE.Bone } );
				this.group.add( s );

			}

		} );
		for ( const o of this.group.children ) {

			o.castShadow = false;
			o.receiveShadow = false;
			o.frustumCulled = false;

		}

	}

	/** Put the dots and sticks where the bones are now (world). */
	update(): void {

		const a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3( 0, 1, 0 );
		this.bones.forEach( ( bone, i ) => bone.getWorldPosition( this.dots[ i ].position ) );
		for ( const { mesh, bone, parent } of this.sticks ) {

			parent.getWorldPosition( a );
			bone.getWorldPosition( b );
			mesh.position.copy( a );
			b.sub( a );
			const length = b.length();
			mesh.scale.set( 1, Math.max( length, 1e-4 ), 1 );
			if ( length > 1e-6 ) mesh.quaternion.setFromUnitVectors( up, b.divideScalar( length ) );

		}
		this.group.updateMatrixWorld( true );

	}

}

/** Builds the preview and starts its frame loop, drawn with `look`. */
export async function startMotionPage( look: Look ): Promise<void> {

	const host = browserHost( { canvasHost: document.getElementById( 'app' )!, loading: document.getElementById( 'loading' ) } );
	// the game's view, loaded with the game's code (its lazy entry point)
	const game = await import( '../../packages/game/index.ts' );

	const state: MotionState = {
		motion: motionOf( settings.get( 'motion' ) ),
		time: 0,
		playing: true,
		speed: 1,
		view: viewOf( settings.get( 'motionView' ) ),
		joints: settings.has( 'joints' ),
		close: settings.has( 'motionClose' ),
		follow: false,
	};
	const FIELD_HALF = 64;
	let neutral!: ReturnType<typeof neutralFields>;
	let player!: MotionPlayer;
	let joints: Joints | null = null;
	let panel!: MotionPanel;
	let controls!: OrbitControls;
	const stage = new THREE.Group();
	stage.name = 'motion';
	stage.position.y = GROUND;
	let ground!: THREE.Mesh;
	// what the pose shows (motion and time), and the frame's target the camera follows from
	let shown = '';
	const followed = new THREE.Vector3();
	let reportPending = false;
	let camera!: THREE.PerspectiveCamera;
	// the scene clock (s), and where it stood at the last frame
	let sceneTime = () => 0;
	let clockAt = 0;
	let scene!: THREE.Scene;

	// The camera at the motion's side, the orbit's target at the middle of the motion's box.
	const target = new THREE.Vector3();
	function frame(): void {

		// the box of every joint over the whole motion (relative to the islander's root where the
		// camera follows it), a head's height and a hand's breadth beyond them
		state.follow = player.moves;
		const box = new THREE.Box3(), at = new THREE.Vector3(), root = new THREE.Vector3();
		const bones: THREE.Object3D[] = [];
		player.figure.group.traverse( ( o ) => { if ( ( o as THREE.Bone ).isBone ) bones.push( o ); } );
		// (close: the joints as they are at the shown time alone, so a still fills the frame)
		const steps = state.close ? 0 : Math.max( 1, Math.ceil( player.length * 10 ) );
		for ( let i = 0; i <= steps; i ++ ) {

			player.show( state.close ? state.time : player.length * i / steps * 0.9999 );
			if ( state.follow ) player.root.getWorldPosition( root );
			for ( const bone of bones ) box.expandByPoint( bone.getWorldPosition( at ).sub( root ) );

		}
		player.show( state.time );
		box.expandByScalar( MARGIN );
		box.getCenter( target );
		if ( state.follow ) target.add( player.root.getWorldPosition( root ) );
		// the nearest distance along the side's direction from which every corner of the box is in
		// the frame, horizontally and vertically
		const back = SIDES[ state.view ];
		const right = new THREE.Vector3().crossVectors( new THREE.Vector3( 0, 1, 0 ), back ).normalize();
		const up = new THREE.Vector3().crossVectors( back, right );
		const tanV = Math.tan( THREE.MathUtils.degToRad( FOV / 2 ) ), tanH = tanV * camera.aspect;
		const centre = box.getCenter( new THREE.Vector3() );
		let distance = 0;
		for ( let k = 0; k < 8; k ++ ) {

			at.set( k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z ).sub( centre );
			distance = Math.max( distance, at.dot( back ) + Math.abs( at.dot( right ) ) / tanH, at.dot( back ) + Math.abs( at.dot( up ) ) / tanV );

		}
		camera.fov = FOV;
		camera.up.set( 0, 1, 0 );
		camera.position.copy( target ).addScaledVector( back, distance );
		camera.lookAt( target );
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
		controls.target.copy( target );
		controls.update();
		followed.copy( followPoint( at ) );
		renderEvent( 'view jump' );

	}
	// the point the camera follows as the islander walks off: its root, at hip height
	function followPoint( out: THREE.Vector3 ): THREE.Vector3 {

		return player.root.getWorldPosition( out ).add( new THREE.Vector3( 0, 0.85, 0 ) );

	}

	function setMotion( motion: Motion ): void {

		state.motion = motion;
		player.set( motion );
		state.time = player.wrap( state.time );
		frame();
		panel.motionChanged();

	}

	const content: SceneContent = {
		afterScenes( { render } ) {

			camera = render.camera;
			scene = render.scene;
			sceneTime = () => render.simTime;

		},
		afterLight: ( { render } ) => createMovingShadows( render, { low: GROUND, high: GROUND, top: GROUND + 2.5 } ),
		passes: () => ( { rainCeiling: GROUND + 8, extraPasses: [] } ),
		ground( { shared } ) {

			neutral = neutralFields( { half: FIELD_HALF, shore: - 1000, floor: GROUND, xform: shared.shoreXform.value } );
			return { fields: neutral.fields, bounceGround: neutralBounceGround( { ground: GROUND, albedo: [ GREY, GREY, GREY ] } ), shoreData: neutral.shoreData };

		},
		afterBounce( { render } ) {

			ground = groundDisc( GROUND, gridGround() );
			render.scene.add( ground, stage );
			stage.updateMatrixWorld( true );

		},
		ambient: () => ( { ambientData: neutralLattice( { ground: GROUND, albedo: [ GREY, GREY, GREY ] } ), world: { group: stage } } ),
		async afterAmbient( { render, shared } ) {

			// the first of the game's looks, a man of 30, in the look's build (as the game's islanders load: app/main.ts)
			const dress = bareLook( 0 );
			const figure = await loadVillager( dress.base, dress.parts, PROPORTIONS[ dress.build ?? 'real' ], { sex: 'male', age: 30 } );
			const root = new THREE.Group();
			root.name = 'islander';
			stage.add( root );
			player = new MotionPlayer( root, figure, game );
			// (a clip the motions file lacks shows the stand)
			if ( ! player.motions.includes( state.motion ) ) state.motion = 'Idle';
			player.set( state.motion );
			state.time = player.wrap( render.simTime );
			clockAt = render.simTime;
			player.show( state.time );
			if ( state.joints ) showJoints( true );
			// no plant kinds; the registry closes on none
			const vegetation = new Vegetation( ( sites, kindName ) => defaultPlant( shared, sites, kindName ) );
			placeVegetation( render, vegetation, { ground: [ ground ] } );
			// (the islander casts into the map of what moves only; the sun's map is given a box to fit)
			render.sunShadow.setCasters( new THREE.Box3( new THREE.Vector3( - 3, GROUND, - 3 ), new THREE.Vector3( 3, GROUND + 2, 3 ) ) );
			bakeRainCollision( render, vegetation, { ground: [ ground ], area: neutral.bounds } );

		},
		water: () => ( { fields: neutral.fields, landBox: { x0: - 3, z0: - 3, x1: 3, z1: 3 } } ),
		afterWater( { render, sizing } ) {

			render.water!.mesh.visible = false;
			sizing.resize();
			controls = new OrbitControls( render.camera, render.renderer.domElement );
			controls.enableDamping = false;
			controls.addEventListener( 'change', () => renderEvent( 'view jump' ) );
			panel = new MotionPanel( state, {
				motions: player.motions,
				player: () => player,
				setMotion,
				setView: ( view ) => {

					state.view = view;
					frame();

				},
				setJoints: showJoints,
				setWalkSpeed: ( speed ) => {

					player.walkSpeed = speed;
					if ( player.sequence ) setMotion( state.motion );

				},
				gui: ! render.paused,
			} );
			frame();
			const report = settings.get( 'motionReport' );
			if ( report ) {

				reportPending = true;
				panel.loadReport( report ).finally( () => {

					reportPending = false;

				} );

			}

		},
		frame: () => ( {
			// (no rain or wet ground: the motion's ground stays as it is in every weather)
			weatherEffects: { rain: false, wetness: false },
			content: () => ( {
				afterRelight() {

					// the scene clock's step (none while it is paused, nor across a jump or a seek of it)
					const dt = Math.max( sceneTime() - clockAt, 0 );
					clockAt = sceneTime();
					if ( state.playing && dt > 0 ) state.time = player.wrap( state.time + dt * state.speed );
					const key = `${ state.motion } ${ state.time }`;
					if ( key !== shown ) {

						player.show( state.time );
						// a pose that playing did not make is a jump of the scene
						if ( ! ( state.playing && dt > 0 ) ) motionEvent( 'motion seek' );
						shown = key;
						if ( state.follow ) {

							// the camera keeps its offset from the walker
							const now = followPoint( new THREE.Vector3() ), by = now.clone().sub( followed );
							camera.position.add( by );
							controls.target.add( by );
							camera.updateMatrixWorld();
							followed.copy( now );

						}

					}
					joints?.update();
					panel.update();

				},
				pending( reasons: string[] ) {

					if ( reportPending ) reasons.push( 'motion report' );

				},
			} ),
		} ),
		revealWait: ( { render }, until ) => ! render.ambientRelight.ready &&
			// eslint-disable-next-line ponlai/scene-clock -- the loading screen's longest wait: when it lifts, not what is drawn
			performance.now() < until,
		jump: ( { render } ) => ( {
			sceneOptions: SCENE_OPTIONS,
			jump( query ) {

				state.view = viewOf( query.get( 'motionView' ) );
				state.close = query.has( 'motionClose' );
				state.motion = motionOf( query.get( 'motion' ) );
				if ( ! player.motions.includes( state.motion ) ) state.motion = 'Idle';
				player.set( state.motion );
				state.time = player.wrap( render.simTime );
				clockAt = render.simTime;
				shown = '';
				frame();
				panel.motionChanged();

			},
		} ),
		handles: () => ( {
			everyFrame: () => ( { motion: state.motion, motionTime: state.time, motionFrame: frameOf( state.time ) } ),
			handles: () => ( {
				motionPage: {
					get motions() { return player.motions; },
					get state() { return { ...state, length: player.length, frame: frameOf( state.time ), shares: player.shares() }; },
					/** shows a motion at a time (s), paused there */
					show( motion: Motion, time: number ) {

						state.playing = false;
						if ( motion !== state.motion ) setMotion( motion );
						state.time = player.wrap( time );

					},
					setView: ( view: MotionView ) => {

						state.view = view;
						frame();

					},
				},
			} ),
		} ),
	};

	function showJoints( on: boolean ): void {

		state.joints = on;
		if ( on && ! joints ) {

			joints = new Joints( player.figure.group );
			scene.add( joints.group );

		}
		if ( joints ) joints.group.visible = on;
		joints?.update();

	}

	await startScene( host, { look, defaults: { hour: 10, dayLength: 86400, weather: 'clear' }, dynamicScale: false }, content );

}
