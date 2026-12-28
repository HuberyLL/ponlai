// The camera page: two people in a yard full of obstacles, seen through every kind of view the camera
// system has, one switch from the next.
//
// It is where the camera system (packages/camera/) is tried by hand. The views a game is played in are
// `camera.play`, a talk cuts between its shots with it too, and the film's moves are shown over them with
// `camera.show` and end by themselves. The address can hold one shot for a still (`shot`, `shotAt`, `t`:
// docs/reference/url-options.md, The camera page).
//
// It lives in the app layer because only the app builds across the packages.
import * as THREE from 'three/webgpu';
import { startScene, bakeRainCollision, createMovingShadows, defaultPlant, neutralFields, neutralLattice, placeVegetation, renderEvent, Vegetation, type SceneContent } from '../../packages/render/index.ts';
import { browserHost } from '../../packages/render/browser.ts';
import type { Look } from '../../packages/render/setup.ts';
import { BUILT, CameraSystem, GROUND, Hand, SHOTS, THIN, meet, together, travelling, type Shot, type Subject } from '../../packages/camera/index.ts';
import { HandInput, PAN_KEYS, TURN_KEYS } from '../../packages/camera/browser.ts';
import { loadFigures, type Figures } from '../../packages/figure/index.ts';
import { settings } from '../AppSettings.ts';
import { CameraPanel, type Choice } from './CameraPanel.ts';
import { RUN, WALK, Walker, angleTo } from './Walker.ts';
import { LEVEL, ROUND, yard } from './yard.ts';
import { YardView } from './YardView.ts';

type ShotName = keyof typeof SHOTS;

const VIEWS: readonly Choice[] = [
	{ key: '1', name: 'tactical', label: 'From above' }, { key: '2', name: 'shoulder', label: 'Over the shoulder' },
	{ key: '3', name: 'eyes', label: 'Own eyes' }, { key: '4', name: 'talk', label: 'A talk' },
];
const MOVES: readonly Choice[] = [
	{ key: '5', name: 'pushIn', label: 'Push in' }, { key: '6', name: 'orbit', label: 'Round someone' }, { key: '7', name: 'crane', label: 'Up and away' },
	{ key: '8', name: 'vertigo', label: 'Dolly zoom' }, { key: '9', name: 'rackFocus', label: 'Focus passes' }, { key: '0', name: 'travel', label: 'Along a way' },
];
const HELP: Record<string, string> = {
	tactical: 'left click: walk there · right drag: hold the ground · middle drag or Option + drag, Q E: turn · wheel, pinch: closer · W A S D: over the ground · H: back to the person',
	shoulder: 'W A S D: walk, Shift: run · drag: look round · wheel, pinch: closer · M: the mouse looks · H: behind the person',
	eyes: 'W A S D: walk, Shift: run · drag: look round · M: the mouse looks',
	talk: 'the shots change by themselves · Space: the next one',
};
/** how long each of the film's moves is shown (s) */
const LONG: Partial<Record<ShotName, number>> = { pushIn: 7, orbit: 9.5, crane: 9, vertigo: 6, rackFocus: 7.5, travel: 16 };
/** a talk: which shot, and whether it is on the friend or on the player */
const TALK: readonly { shot: ShotName; on: 'both' | 'friend' | 'player'; long: number }[] = [
	{ shot: 'twoShot', on: 'both', long: 3.2 }, { shot: 'overShoulder', on: 'friend', long: 3.6 }, { shot: 'overShoulderBack', on: 'player', long: 3.4 },
	{ shot: 'closeUp', on: 'friend', long: 2.8 }, { shot: 'closeUpBack', on: 'player', long: 2.8 }, { shot: 'overShoulder', on: 'friend', long: 3.2 },
];
/** the way of the travelling view: into the rock, through its hall, out and up over the yard */
const WAY = [ [ 34, 5, 6 ], [ 43, 3.6, - 8 ], [ 44, 3.5, - 20 ], [ 43.4, 3.5, - 31 ], [ 34, 3.5, - 34.6 ], [ 19, 3.6, - 38.3 ], [ 6, 5, - 40 ], [ - 14, 12, - 26 ], [ - 22, 13, - 2 ] ].map( ( [ x, y, z ] ) => ( { x, y, z } ) );
/** how far beside the player the friend walks, and how near two stand who talk (m) */
const BESIDE = 1.5, TALKING = 1.15;
const BODIES = GROUND | BUILT | THIN;
const GREY = 0.18;

export async function startCameraPage( look: Look ): Promise<void> {

	const host = browserHost( { canvasHost: document.getElementById( 'app' )!, loading: document.getElementById( 'loading' ) } );
	const options = { mouseLook: false, round: false, unrest: 1, turnRate: 2.4 };
	// the shots as this page has them: the sliders change these
	const shots = structuredClone( { ...SHOTS } ) as Record<ShotName, Shot>;
	const hand = new Hand(), camera = new CameraSystem( yard, hand ), view = new YardView();
	const people = new THREE.Group();
	people.name = 'people';
	let neutral!: ReturnType<typeof neutralFields>;
	let figures!: Figures, player!: Walker, friend!: Walker, input!: HandInput, panel!: CameraPanel;
	let eye!: THREE.PerspectiveCamera;
	const sharp = new THREE.Vector3();

	// ---- what is on

	// (`posed`: the two stand as a still put them)
	let moving: ReturnType<CameraSystem[ 'show' ]> | null = null, posed = false, base = 'tactical', shown = 'tactical', turn = 0, turnLeft = 0, leg = 0, travelled = 0;
	const them: Subject = () => player.pose, other: Subject = () => friend.pose, both = together( [ them, other ] ), way = travelling( WAY, () => travelled );
	const subjectsOf = ( name: ShotName, on: 'both' | 'friend' | 'player' = 'player' ): Subject[] => name === 'travel' ? [ way ] : name === 'twoShot' ? [ both ] : on === 'friend' ? [ other, them ] : [ them, other ];

	function play( name: string ): void {

		if ( moving ) camera.end( moving );
		moving = null;
		posed = false;
		base = shown = name;
		if ( name === 'talk' ) {

			turn = - 1;
			turnLeft = 0;

		} else {

			camera.play( shots[ name as ShotName ], ...subjectsOf( name as ShotName ) );
			panel.show( name, HELP[ name ] );

		}
		input.keyMap = name === 'tactical' ? PAN_KEYS : TURN_KEYS;
		if ( name === 'tactical' || name === 'talk' ) input.lock( false );

	}

	function nextOfTalk(): void {

		turn = ( turn + 1 ) % TALK.length;
		const { shot, on, long } = TALK[ turn ];
		turnLeft = long;
		camera.play( shots[ shot ], ...subjectsOf( shot, on ) );
		shown = shot;
		panel.show( 'talk', HELP.talk );

	}

	function move( name: ShotName ): void {

		posed = false;
		travelled = 0;
		shown = name;
		if ( moving ) camera.end( moving );
		moving = camera.show( shots[ name ], subjectsOf( name, name === 'rackFocus' ? 'friend' : 'player' ), { seconds: LONG[ name ] } );
		panel.show( name, 'a move of a film: it ends by itself' );

	}

	const choose = ( name: string ): void => MOVES.some( ( m ) => m.name === name ) ? move( name as ShotName ) : play( name );

	// ---- the people

	function steer( dt: number ): void {

		const talking = base === 'talk', walks = base === 'shoulder' || base === 'eyes';
		let wish = { x: 0, z: 0 }, face: number | null = null;
		if ( walks ) {

			const right = Number( input.pressed( 'KeyD', 'ArrowRight' ) ) - Number( input.pressed( 'KeyA', 'ArrowLeft' ) ), ahead = Number( input.pressed( 'KeyW', 'ArrowUp' ) ) - Number( input.pressed( 'KeyS', 'ArrowDown' ) );
			const l = Math.hypot( right, ahead ), { yaw } = camera.view;
			if ( l > 0 ) {

				const pace = ( input.pressed( 'ShiftLeft', 'ShiftRight' ) ? RUN : WALK ) / l, s = Math.sin( yaw ), c = Math.cos( yaw );
				wish = { x: ( right * c - ahead * s ) * pace, z: ( - right * s - ahead * c ) * pace };
				options.round = false;

			}
			// (whose eyes one looks through looks where the view does)
			if ( base === 'eyes' ) face = camera.view.yaw + Math.PI;

		}
		if ( options.round && ! talking && ! player.goal ) {

			const [ x, z ] = ROUND[ leg % ROUND.length ];
			leg ++;
			player.goal = { x, z, pace: WALK, near: 0.1 };

		}
		if ( talking ) player.goal = null;
		player.step( dt, wish, face );
		// the friend comes along at the player's left, out of the picture over their right shoulder, and
		// stands before them to talk
		const s = Math.sin( player.facing ), c = Math.cos( player.facing ), x = player.at.x + ( talking ? 0 : c * BESIDE - s * 0.4 ), z = player.at.z + ( talking ? 0 : - s * BESIDE - c * 0.4 );
		const off = Math.hypot( friend.at.x - x, friend.at.z - z );
		const leaves = talking ? off > TALKING + 0.1 : off > ( player.pace > 0.3 ? 0.4 : 1.8 ) || friend.goal;
		if ( leaves && ! posed ) friend.goal = { x, z, pace: Math.min( Math.max( player.pace, WALK ) + Math.max( off - 0.5, 0 ), RUN * 1.3 ), near: talking ? TALKING : 0.1 };
		friend.step( dt, { x: 0, z: 0 } );
		if ( talking ) player.turnTo( angleTo( player.at, friend.at ), dt );
		if ( ( talking || shown === 'rackFocus' ) && ! friend.goal ) friend.turnTo( angleTo( friend.at, player.at ), dt );
		player.show( dt );
		friend.show( dt );
		figures.pass( dt );

	}

	// ---- the frame

	let clockAt = 0, simTime = () => 0;
	function step( dt: number, time: number ): void {

		hand.turnRate = options.turnRate;
		input.update( time );
		steer( dt );
		if ( base === 'talk' ) {

			turnLeft -= dt;
			if ( turnLeft <= 0 ) nextOfTalk();

		}
		travelled = Math.min( travelled + dt / LONG.travel!, 1 );
		camera.aspect = eye.aspect;
		const v = camera.step( dt );
		// (a move that ended leaves the view it was shown over)
		if ( base !== 'talk' && shown !== base && camera.showing?.shot === shots[ base as ShotName ] ) panel.show( shown = base, HELP[ base ] );
		draw( dt );
		if ( v.focus === null ) sharp.set( 0, 0, - 1e4 ).applyQuaternion( eye.quaternion ).add( eye.position );
		else sharp.set( 0, 0, - v.focus ).applyQuaternion( eye.quaternion ).add( eye.position );

	}

	function draw( dt: number ): void {

		const v = camera.view;
		eye.position.copy( v.position );
		eye.quaternion.copy( v.quaternion as THREE.Quaternion );
		if ( eye.fov !== v.fov ) {

			eye.fov = v.fov;
			eye.updateProjectionMatrix();

		}
		eye.updateMatrixWorld();
		if ( v.cut ) view.settle( v.position, v.anchor, v.through ); else view.open( v.position, v.anchor, v.through, dt );
		// (a camera inside someone does not see them)
		for ( const w of [ player, friend ] ) w.figure.group.visible = ! camera.within( w.pose, w.pose.height, 0.35 );
		if ( v.cut ) renderEvent( 'view jump' );

	}
	/** Holds a shot `seconds` after it began, with the two at ( x, z ), the player facing `facing` degrees. */
	function still( name: string, [ x, z, facing = 0 ]: number[], seconds: number ): void {

		const turned = facing * Math.PI / 180;
		player.place( x, z, turned );
		// (the friend stands before them)
		friend.place( player.at.x + Math.sin( turned ) * TALKING, player.at.z + Math.cos( turned ) * TALKING, turned + Math.PI );
		player.show( 0 );
		friend.show( 0 );
		travelled = 0;
		const shot = name as ShotName, on = TALK.find( ( t ) => t.shot === shot )?.on ?? ( shot === 'rackFocus' ? 'friend' : 'player' );
		posed = true;
		base = shown = shot;
		camera.play( { ...shots[ shot ], arrive: 'cut' }, ...subjectsOf( shot, on ) );
		camera.aspect = eye.aspect;
		camera.step( 0 );
		// (not as the view before was turned)
		const { turn: turns } = shots[ shot ].hand ?? {};
		if ( turns ) hand.turn( ( camera.view.yaw - ( turns === 'behind' ? turned + Math.PI : 0 ) ) / hand.turnRate, 0 );
		for ( let i = 0; i < Math.round( seconds * 60 ); i ++ ) {

			travelled = Math.min( travelled + 1 / 60 / LONG.travel!, 1 );
			camera.step( 1 / 60 );

		}
		camera.view.cut = true;
		draw( 0 );

	}

	const asked = () => ( { shot: settings.get( 'shot' ) ?? '', at: ( settings.get( 'shotAt' ) ?? '0,2,0' ).split( ',' ).map( Number ) } );

	const content: SceneContent = {
		afterScenes( { render } ) {

			eye = render.camera;
			// (a camera that stands a hand's breadth from a wall sees it)
			eye.near = 0.1;
			eye.updateProjectionMatrix();
			simTime = () => render.simTime;
			render.focusTarget = () => sharp;
			render.lensOpening = () => camera.view.opening;
			// (a film's shutter is open half of a frame's time; a view one plays in stays sharp)
			render.shutter = () => shown !== base && base !== 'talk' ? 0.5 : 0;
			render.turnedFrom = () => camera.view.was ?? undefined;

		},
		afterLight: ( { render } ) => createMovingShadows( render, { low: LEVEL - 0.2, high: LEVEL + 14, top: LEVEL + 17 } ),
		passes: () => ( { rainCeiling: LEVEL + 20, extraPasses: [] } ),
		ground( { shared } ) {

			neutral = neutralFields( { half: 128, shore: - 1000, floor: LEVEL, xform: shared.shoreXform.value } );
			return { fields: neutral.fields, shoreData: neutral.shoreData };

		},
		afterGround: ( { render } ) => { render.scene.add( view.group, people ); },
		ambient: () => ( { ambientData: neutralLattice( { ground: LEVEL, albedo: [ GREY, GREY, GREY ] } ), world: { group: view.group } } ),
		async afterAmbient( { render, shared } ) {

			// (running is of the further ways)
			figures = await loadFigures( [ 'p10', 'p03' ], true );
			[ player, friend ] = figures.figures.map( ( figure ) => new Walker( figure ) );
			people.add( player.figure.group, friend.figure.group );
			player.place( 0, 2, 0 );
			friend.place( 1.2, 3.4, - 2.4 );
			player.show( 0 );
			friend.show( 0 );
			const vegetation = new Vegetation( ( sites, kindName ) => defaultPlant( shared, sites, kindName ) ), ground = [ view.group ];
			placeVegetation( render, vegetation, { ground } );
			render.sunShadow.setCasters( new THREE.Box3().setFromPoints( [ new THREE.Vector3( - 76, LEVEL - 2, - 68 ), new THREE.Vector3( 74, LEVEL + 15, 62 ) ] ) );
			bakeRainCollision( render, vegetation, { ground, area: neutral.bounds } );

		},
		water: () => ( { fields: neutral.fields, landBox: { x0: - 60, z0: - 60, x1: 60, z1: 60 } } ),
		afterWater( { render, sizing } ) {

			render.water!.mesh.visible = false;
			sizing.resize();
			const canvas = render.renderer.domElement;
			input = new HandInput( hand, canvas, () => camera.showing?.shot.hand?.pan ?? false );
			panel = new CameraPanel( { views: VIEWS, moves: MOVES, choose, shot: () => shots[ ( shown === 'talk' ? 'twoShot' : shown ) as ShotName ], changed: () => camera.home(), options, setMouseLook: ( on ) => input.lock( on ), shown: ! render.paused } );
			document.addEventListener( 'pointerlockchange', () => { options.mouseLook = input.locked; } );
			// a click in the view from above sends the player there
			canvas.addEventListener( 'click', ( e ) => {

				if ( base !== 'tactical' || shown !== base || e.altKey || e.ctrlKey ) return;
				const ray = new THREE.Vector3( e.clientX / canvas.clientWidth * 2 - 1, 1 - e.clientY / canvas.clientHeight * 2, 0.5 ).unproject( eye ).sub( eye.position ).normalize();
				const far = meet( yard, eye.position, ray, 200, BODIES & ~ camera.view.through );
				if ( far === null ) return;
				options.round = false;
				player.goal = { x: eye.position.x + ray.x * far, z: eye.position.z + ray.z * far, pace: RUN, near: 0.05 };

			} );
			window.addEventListener( 'keydown', ( e ) => {

				if ( e.repeat || e.metaKey || e.ctrlKey || e.altKey || ( e.target as HTMLElement | null )?.closest?.( '.lil-gui' ) ) return;
				const choice = [ ...VIEWS, ...MOVES ].find( ( c ) => e.code === `Digit${ c.key }` );
				if ( choice ) choose( choice.name );
				else if ( e.code === 'KeyH' ) camera.home();
				else if ( e.code === 'KeyR' ) options.round = ! options.round;
				else if ( e.code === 'KeyM' ) input.lock( ! input.locked && base !== 'tactical' );
				else if ( e.code === 'Space' && base === 'talk' ) turnLeft = 0;

			} );
			const { shot, at } = asked();
			if ( shot in shots ) still( shot, at, render.simTime ); else play( 'tactical' );
			clockAt = render.simTime;
			step( 0, 0 );

		},
		frame: () => ( {
			weatherEffects: { rain: false, wetness: false },
			content: () => ( {
				afterDay( time ) {

					const dt = Math.max( simTime() - clockAt, 0 );
					clockAt = simTime();
					step( dt, time );

				},
			} ),
		} ),
		jump: ( { render } ) => ( {
			sceneOptions: [ 'weather', 'wind', 'windDir', 'preset', 'hour', 'moon', 't', 'clouds', 'dayLength', 'paused', 'clock', 'shot', 'shotAt' ],
			jump( query ) {

				still( query.get( 'shot' ) ?? 'tactical', ( query.get( 'shotAt' ) ?? '0,2,0' ).split( ',' ).map( Number ), render.simTime );
				clockAt = render.simTime;
				step( 0, 0 );

			},
		} ),
		handles: () => ( {
			everyFrame: () => ( { view: shown } ),
			handles: () => ( { cameraPage: { camera, hand, shots, options, choose, still, get player() { return player; }, get friend() { return friend; } } } ),
		} ),
	};

	await startScene( host, { look, defaults: { hour: 9.5, dayLength: 86400, weather: 'clear' }, dynamicScale: true }, content );

}
