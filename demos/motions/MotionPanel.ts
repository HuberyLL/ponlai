// The motion preview's controls and readout: the panel, the time and frame shown, and the timeline.
//
// The panel is hidden in the test mode, so a capture holds the figure, the readout and the timeline. It
// is a developer's tool: its words are English and not the player's interface.
import GUI from 'lil-gui';
import { HAND_SHAPES, type ShapeName } from '../../packages/motion/index.ts';
import { FRAME_RATE, frameOf, type MotionPlayer } from './MotionPlayer.ts';
import { THINGS } from './things.ts';

export const VIEWS = [ 'front', 'side', 'top', 'three-quarter' ] as const;
export type MotionView = typeof VIEWS[ number ];

export interface MotionState {
	/** the way of moving shown */
	motion: string;
	/** the motion's time (s) */
	time: number;
	playing: boolean;
	/** the playing speed, a share of the motion's own */
	speed: number;
	view: MotionView;
	joints: boolean;
}

export interface MotionPanelHooks {
	motions: readonly string[];
	player(): MotionPlayer;
	setMotion( motion: string ): void;
	setView( view: MotionView ): void;
	setJoints( on: boolean ): void;
	/** starts the motion over with the player's settings changed */
	setPlayer( to: Partial<Pick<MotionPlayer, 'walkSpeed' | 'stays' | 'body' | 'holds' | 'walking' | 'shapes'>> ): void;
	/** false in the test mode */
	gui: boolean;
}

const STYLE = `
#motion-readout { position: fixed; left: 12px; top: 10px; z-index: 5; color: #f2f2ee; font: 13px/1.35 ui-monospace, Menlo, monospace;
	padding: 4px 9px 5px; border-radius: 4px; background: #1a1c1ca8; pointer-events: none; white-space: pre; }
#motion-readout b { font-size: 16px; }
#motion-timeline { position: fixed; left: 12px; right: 12px; bottom: 12px; z-index: 5; font: 12px/1.35 ui-monospace, Menlo, monospace; color: #f2f2ee; }
#motion-bar { position: relative; height: 18px; background: #0008; border: 1px solid #fff6; cursor: pointer; }
#motion-bar .tick { position: absolute; top: 0; bottom: 0; width: 1px; background: #fff3; }
#motion-bar .cursor { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: #fff; }
`;

export class MotionPanel {

	private readonly state: MotionState;
	private readonly hooks: MotionPanelHooks;
	private readonly readout: HTMLElement;
	private readonly bar: HTMLElement;
	private readonly cursor: HTMLElement;
	private readonly controls: { time: number; walkSpeed: number; stays: number; body: number };
	private readonly timeControl: ReturnType<GUI[ 'add' ]>;
	private last = '';

	constructor( state: MotionState, hooks: MotionPanelHooks ) {

		this.state = state;
		this.hooks = hooks;
		const style = document.createElement( 'style' );
		style.textContent = STYLE;
		document.head.append( style );
		this.readout = Object.assign( document.createElement( 'div' ), { id: 'motion-readout' } );
		const timeline = Object.assign( document.createElement( 'div' ), { id: 'motion-timeline' } );
		this.bar = Object.assign( document.createElement( 'div' ), { id: 'motion-bar' } );
		this.cursor = Object.assign( document.createElement( 'div' ), { className: 'cursor' } );
		timeline.append( this.bar );
		document.body.append( this.readout, timeline );
		this.bar.addEventListener( 'pointerdown', ( e ) => {

			const box = this.bar.getBoundingClientRect();
			this.seek( ( e.clientX - box.left ) / box.width * this.player.length );

		} );

		const gui = new GUI( { title: 'Motion preview' } );
		const { walkSpeed, stays, body } = this.player;
		this.controls = { time: state.time, walkSpeed, stays, body };
		gui.add( state, 'motion', [ ...hooks.motions ] ).name( 'motion' ).listen().onChange( ( m: string ) => hooks.setMotion( m ) );
		// (lil-gui keys its choices by name: null is the way's own)
		gui.add( { holds: this.player.holds }, 'holds', { 'as the motion has it': null, ...Object.fromEntries( Object.keys( THINGS ).map( ( name ) => [ name, name ] ) ) } ).name( 'holds' ).onChange( ( holds: MotionPlayer[ 'holds' ] ) => hooks.setPlayer( { holds } ) );
		gui.add( { walking: this.player.walking }, 'walking' ).name( 'as it walks on' ).onChange( ( walking: boolean ) => hooks.setPlayer( { walking } ) );
		for ( const [ i, side ] of [ 'left', 'right' ].entries() ) gui.add( { shape: this.player.shapes[ i ] }, 'shape', { 'as captured': null, ...Object.fromEntries( Object.keys( HAND_SHAPES ).map( ( name ) => [ name, name ] ) ) } ).name( `${ side } hand` ).onChange( ( shape: ShapeName | null ) => hooks.setPlayer( { shapes: i ? [ this.player.shapes[ 0 ], shape ] : [ shape, this.player.shapes[ 1 ] ] } ) );
		gui.add( state, 'playing' ).name( 'play (space)' ).listen();
		gui.add( { back: () => this.stepFrames( - 1 ) }, 'back' ).name( 'frame back (left)' );
		gui.add( { forward: () => this.stepFrames( 1 ) }, 'forward' ).name( 'frame forward (right)' );
		gui.add( state, 'speed', 0.1, 1, 0.05 ).name( 'speed' );
		this.timeControl = gui.add( this.controls, 'time', 0, this.player.length, 1 / FRAME_RATE ).name( 'time (s)' ).onChange( ( t: number ) => this.seek( t ) );
		gui.add( state, 'view', [ ...VIEWS ] ).name( 'camera side' ).listen().onChange( ( v: MotionView ) => hooks.setView( v ) );
		gui.add( state, 'joints' ).name( 'joints' ).listen().onChange( ( on: boolean ) => hooks.setJoints( on ) );
		gui.add( this.controls, 'walkSpeed', 0.5, 3, 0.1 ).name( 'walk (m/s)' ).onFinishChange( ( v: number ) => hooks.setPlayer( { walkSpeed: v } ) );
		gui.add( this.controls, 'body', 1, 24, 1 ).name( 'which body' ).onFinishChange( ( v: number ) => hooks.setPlayer( { body: v } ) );
		gui.add( this.controls, 'stays', 10, 180, 5 ).name( 'stays (s)' ).onFinishChange( ( v: number ) => hooks.setPlayer( { stays: v } ) );
		if ( ! hooks.gui ) gui.hide();
		window.addEventListener( 'keydown', ( e ) => {

			if ( ( e.target as HTMLElement | null )?.closest?.( '.lil-gui' ) ) return;
			if ( e.code === 'Space' ) state.playing = ! state.playing;
			else if ( e.code === 'ArrowLeft' ) this.stepFrames( - 1 );
			else if ( e.code === 'ArrowRight' ) this.stepFrames( 1 );
			else return;
			e.preventDefault();

		} );
		this.motionChanged();

	}

	private get player(): MotionPlayer {

		return this.hooks.player();

	}

	seek( time: number ): void {

		this.state.playing = false;
		this.state.time = this.player.wrap( time );

	}

	stepFrames( n: number ): void {

		this.seek( ( frameOf( this.state.time ) + n ) / FRAME_RATE );

	}

	/** Rebuilds the timeline: the motion or its length changed. */
	motionChanged(): void {

		const length = this.player.length;
		this.timeControl.max( length );
		this.bar.replaceChildren();
		for ( let s = 1; s < length; s ++ ) {

			const tick = Object.assign( document.createElement( 'div' ), { className: 'tick' } );
			tick.style.left = `${ s / length * 100 }%`;
			this.bar.append( tick );

		}
		this.bar.append( this.cursor );
		this.last = '';

	}

	update(): void {

		const { state, player } = this;
		const frame = frameOf( state.time ), length = player.length;
		const key = `${ state.motion } ${ frame } ${ state.playing }`;
		if ( key === this.last ) return;
		this.last = key;
		this.controls.time = state.time;
		this.timeControl.updateDisplay();
		const { way, take, frame: moment, mirrored } = player.shows;
		const text = `  ${ state.time.toFixed( 3 ) } s / ${ length.toFixed( 3 ) } s   frame ${ frame } / ${ frameOf( length ) }${ state.playing ? '' : '   paused' }\n${ way ?? 'between' }   ${ take }${ mirrored ? ' (mirrored)' : '' }, library frame ${ moment }`;
		this.readout.replaceChildren( Object.assign( document.createElement( 'b' ), { textContent: state.motion } ), text );
		this.cursor.style.left = `${ state.time / length * 100 }%`;
	}

}
