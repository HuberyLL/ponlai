// The motion preview: one islander on plain lit ground, moving in one of the library's ways, or two at something
// they do together, for reading it up close.
//
// It lives in the app layer because only the app builds across the packages (ARCHITECTURE.md, rule
// 12). The address chooses what it shows (docs/reference/url-options.md, The motion preview); `t`
// is the motion's time, so `?paused&motion=sit&t=6` is a still, and a scene jump draws what a fresh load
// of it draws (tools/island/motion-sheet.mjs captures any frame).
//
// A change of pose that playing does not make is a scene event (`motion seek`), so a paused page
// settles again on the new frame. The page keeps the island page's contract with the tools:
// `window.__PONLAI__` (with `motionPage`) and `window.__THREE_GAME_DIAGNOSTICS__`, on the dev
// server or with `?debug`.
import * as THREE from 'three/webgpu';
import { abs, float, fract, fwidth, max, min, mix, positionWorld, smoothstep, vec3 } from 'three/tsl';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { startScene, bakeRainCollision, createMovingShadows, declareSceneEvents, defaultPlant, neutralFields, neutralLattice, placeVegetation, renderEvent, Vegetation, type SceneContent } from '../../packages/render/index.ts';
import { browserHost } from '../../packages/render/browser.ts';
import type { Look } from '../../packages/render/setup.ts';
import { bareLook, loadMotions, loadVillager, PROPORTIONS } from '../../packages/island/index.ts';
import { settings } from '../AppSettings.ts';
import { groundDisc, surface } from '../scenes/TestScene.ts';
import { MotionPlayer, frameOf } from './MotionPlayer.ts';
import { isThing } from './things.ts';
import { MotionPanel, VIEWS, type MotionState, type MotionView } from './MotionPanel.ts';

/** the ground's height over the sea (m) and its albedo (linear) */
const GROUND = 2, GREY = 0.2;
const FOV = 30;
/** what the camera's frame holds: the islander on its feet, its arms up or a leg out (m, half its
 * width and its height) */
const WIDE = 0.75, TALL = 2.1;
/** what a jump may change on this page: the render pipeline's scene options and the motion's */
const SCENE_OPTIONS = [ 'weather', 'wind', 'windDir', 'preset', 'hour', 'moon', 't', 'clouds', 'dayLength', 'paused', 'clock', 'motion', 'motionThing', 'motionView' ];

// the directions the camera looks from, toward the islander (it faces +z, its left is +x)
const SIDES: Record<MotionView, THREE.Vector3> = {
	'front': new THREE.Vector3( 0, 0.18, 1 ).normalize(),
	'side': new THREE.Vector3( 1, 0.18, 0 ).normalize(),
	// (a hair off straight down, so the orbit keeps its up)
	'top': new THREE.Vector3( 0, 1, 0.02 ).normalize(),
	'three-quarter': new THREE.Vector3( 0.62, 0.42, 0.66 ).normalize(),
};

const motionEvent = declareSceneEvents( {
	'motion seek': true,
} );

const viewOf = ( name: string | null ): MotionView => ( VIEWS as readonly string[] ).includes( name ?? '' ) ? name as MotionView : 'three-quarter';

const thingOf = ( name: string | null | undefined ): MotionPlayer[ 'holds' ] => isThing( name ) ? name : null;

/** Thin lines every 10 cm (faded out where they would crowd), strong ones every metre, the x axis
 * reddish and the z axis bluish, so a foot that slides or a body that drifts shows against it. */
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
			// (no stick from the rig's root bone, on the ground, to the bones it places: the body and
			// the feet)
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

export async function startMotionPage( look: Look ): Promise<void> {

	const host = browserHost( { canvasHost: document.getElementById( 'app' )!, loading: document.getElementById( 'loading' ) } );

	const state: MotionState = {
		motion: settings.get( 'motion' ) ?? 'free',
		time: 0,
		playing: true,
		speed: 1,
		view: viewOf( settings.get( 'motionView' ) ),
		joints: settings.has( 'joints' ),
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
	let camera!: THREE.PerspectiveCamera;
	// the scene clock (s) at the last frame
	let sceneTime = () => 0;
	let clockAt = 0;
	let scene!: THREE.Scene;

	const target = new THREE.Vector3();
	function frame(): void {

		player.show( state.time );
		followPoint( target );
		const back = SIDES[ state.view ], tanV = Math.tan( THREE.MathUtils.degToRad( FOV / 2 ) );
		const wide = player.two ? WIDE * 2 : WIDE, distance = Math.max( TALL / 2 / tanV, wide / tanV / camera.aspect ) + wide;
		camera.fov = FOV;
		camera.up.set( 0, 1, 0 );
		camera.position.copy( target ).addScaledVector( back, distance );
		camera.lookAt( target );
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
		controls.target.copy( target );
		controls.update();
		followed.copy( target );
		renderEvent( 'view jump' );

	}
	// the point the camera follows as the islander walks: its root, at hip height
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
			return { fields: neutral.fields, shoreData: neutral.shoreData };

		},
		afterGround( { render } ) {

			ground = groundDisc( GROUND, gridGround() );
			render.scene.add( ground, stage );
			stage.updateMatrixWorld( true );

		},
		ambient: () => ( { ambientData: neutralLattice( { ground: GROUND, albedo: [ GREY, GREY, GREY ] } ), world: { group: stage } } ),
		async afterAmbient( { render, shared } ) {

			// (as the game's islanders load: app/main.ts)
			const dress = bareLook( 0 ), sex = settings.get( 'motionSex' ) === 'female' ? 'female' : 'male', years = Number( settings.get( 'motionAge' ) ?? 30 );
			const figure = await loadVillager( dress.base, dress.parts, PROPORTIONS[ dress.build ?? 'real' ], { sex, age: years } );
			const root = new THREE.Group();
			root.name = 'islander';
			stage.add( root );
			const theirs = sex === 'male' ? 'female' : 'male', partner = { figure: await loadVillager( dress.base, dress.parts, PROPORTIONS[ dress.build ?? 'real' ], { sex: theirs, age: 30 } ), further: await loadMotions( theirs, true ) };
			player = new MotionPlayer( root, figure, await loadMotions( sex, true ), { sex, years }, partner );
			if ( ! player.motions.includes( state.motion ) ) state.motion = 'free';
			player.holds = thingOf( settings.get( 'motionThing' ) );
			player.set( state.motion );
			state.time = player.wrap( render.simTime );
			clockAt = render.simTime;
			player.show( state.time );
			if ( state.joints ) showJoints( true );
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
				setPlayer: ( to ) => {

					Object.assign( player, to );
					setMotion( state.motion );

				},
				gui: ! render.paused,
			} );
			frame();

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
						const now = followPoint( new THREE.Vector3() ), by = now.clone().sub( followed );
						camera.position.add( by );
						controls.target.add( by );
						camera.updateMatrixWorld();
						followed.copy( now );

					}
					joints?.update();
					panel.update();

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
				const motion = query.get( 'motion' ) ?? '';
				state.motion = player.motions.includes( motion ) ? motion : 'free';
				player.holds = thingOf( query.get( 'motionThing' ) );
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
					get state() { return { ...state, length: player.length, frame: frameOf( state.time ), shows: player.shows }; },
					show( motion: string, time: number ) {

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
