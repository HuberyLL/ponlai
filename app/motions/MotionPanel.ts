// The motion preview's controls and readout: the panel, the time and frame shown, the timeline and a check's flags.
//
// The motion preview's controls (MotionPage.ts): a lil-gui panel, as the island page's (Gui.ts), to
// choose the motion, play it in a loop or pause it, step a frame back or forward, set the speed
// (0.1 to 1), the camera's side, the joints and the sequences' walk; keys for the same (space:
// play or pause, the left and right arrows: a frame back or forward). Over the canvas, always: the
// motion's name, its time (s) and frame (MotionPlayer.ts FRAME_RATE), the clips a sequence shows
// with their shares, and a timeline of the motion, which a click seeks along. A motion check's
// report (`motionReport`: JSON, its `flags` each a clip, a time, a bone, a rule, the value measured
// and its limit) marks its flags' times on the timeline of their clip and lists the current
// clip's under it, the ones within a frame of the time shown first; a page without one shows none.
// The panel is hidden in the test mode, so a capture holds the islander, the readout and the
// timeline. It is a developer's tool: its words are English and not the player's interface.
import GUI from 'lil-gui';
import { FRAME_RATE, frameOf, type Motion, type MotionPlayer } from './MotionPlayer.ts';

/** The sides the camera looks from. */
export const VIEWS = [ 'front', 'side', 'top', 'three-quarter' ] as const;
export type MotionView = typeof VIEWS[ number ];

/** What the preview shows, which the panel and the page both change. */
export interface MotionState {
	motion: Motion;
	/** the motion's time (s) */
	time: number;
	playing: boolean;
	/** the playing speed, a share of the motion's own */
	speed: number;
	view: MotionView;
	joints: boolean;
	/** whether the camera frames the islander as it is at the shown time, not the whole motion */
	close: boolean;
	/** whether the camera follows the islander (the sequences in which it walks off) */
	follow: boolean;
}

/** A flag of a motion check's report: a clip, a time in it (s), a bone, the rule broken, the value measured and its limit. */
export interface MotionFlag { clip: string; time: number; bone: string; rule: string; value: number; limit: number }

export interface MotionPanelHooks {
	motions: readonly Motion[];
	player(): MotionPlayer;
	setMotion( motion: Motion ): void;
	setView( view: MotionView ): void;
	setJoints( on: boolean ): void;
	setWalkSpeed( speed: number ): void;
	/** whether to show the panel (not in the test mode) */
	gui: boolean;
}

const STYLE = `
#motion-readout { position: fixed; left: 12px; top: 10px; z-index: 5; color: #f2f2ee; font: 13px/1.35 ui-monospace, Menlo, monospace;
	text-shadow: 0 1px 2px #000a; pointer-events: none; white-space: pre; }
#motion-readout b { font-size: 16px; }
#motion-timeline { position: fixed; left: 12px; right: 12px; bottom: 12px; z-index: 5; font: 12px/1.35 ui-monospace, Menlo, monospace; color: #f2f2ee; }
#motion-bar { position: relative; height: 18px; background: #0008; border: 1px solid #fff6; cursor: pointer; }
#motion-bar .tick { position: absolute; top: 0; bottom: 0; width: 1px; background: #fff3; }
#motion-bar .flag { position: absolute; top: -4px; bottom: -4px; width: 3px; margin-left: -1px; background: #ff4a3a; }
#motion-bar .cursor { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: #fff; }
#motion-flags { margin-top: 4px; max-height: 7.5em; overflow: auto; background: #0008; white-space: pre; }
#motion-flags:empty { display: none; }
#motion-flags .near { color: #ff8a7a; }
`;

export class MotionPanel {

	private readonly state: MotionState;
	private readonly hooks: MotionPanelHooks;
	private readonly readout: HTMLElement;
	private readonly bar: HTMLElement;
	private readonly cursor: HTMLElement;
	private readonly list: HTMLElement;
	private readonly controls: { time: number; walkSpeed: number };
	private readonly timeControl: ReturnType<GUI[ 'add' ]>;
	private flags: MotionFlag[] = [];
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
		this.list = Object.assign( document.createElement( 'div' ), { id: 'motion-flags' } );
		timeline.append( this.bar, this.list );
		document.body.append( this.readout, timeline );
		this.bar.addEventListener( 'pointerdown', ( e ) => {

			const box = this.bar.getBoundingClientRect();
			this.seek( ( e.clientX - box.left ) / box.width * this.player.length );

		} );

		const gui = new GUI( { title: 'Motion preview' } );
		this.controls = { time: state.time, walkSpeed: this.player.walkSpeed };
		gui.add( state, 'motion', [ ...hooks.motions ] ).name( 'motion' ).listen().onChange( ( m: Motion ) => hooks.setMotion( m ) );
		gui.add( state, 'playing' ).name( 'play (space)' ).listen();
		gui.add( { back: () => this.stepFrames( - 1 ) }, 'back' ).name( 'frame back (left)' );
		gui.add( { forward: () => this.stepFrames( 1 ) }, 'forward' ).name( 'frame forward (right)' );
		gui.add( state, 'speed', 0.1, 1, 0.05 ).name( 'speed' );
		this.timeControl = gui.add( this.controls, 'time', 0, this.player.length, 1 / FRAME_RATE ).name( 'time (s)' ).onChange( ( t: number ) => this.seek( t ) );
		gui.add( state, 'view', [ ...VIEWS ] ).name( 'camera side' ).listen().onChange( ( v: MotionView ) => hooks.setView( v ) );
		gui.add( state, 'joints' ).name( 'joints' ).listen().onChange( ( on: boolean ) => hooks.setJoints( on ) );
		gui.add( state, 'follow' ).name( 'follow the islander' ).listen();
		gui.add( this.controls, 'walkSpeed', 0.5, 3, 0.1 ).name( 'sequence walk (m/s)' ).onFinishChange( ( v: number ) => hooks.setWalkSpeed( v ) );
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

	/** Pause at a time of the motion (s). */
	seek( time: number ): void {

		this.state.playing = false;
		this.state.time = this.player.wrap( time );

	}

	/** Pause and move by whole frames from the frame shown. */
	stepFrames( n: number ): void {

		this.seek( ( frameOf( this.state.time ) + n ) / FRAME_RATE );

	}

	/** Fetch a motion check's report and keep its flags (none where it cannot be read). */
	async loadReport( url: string ): Promise<void> {

		try {

			const response = await fetch( url );
			if ( ! response.ok ) throw new Error( `${ response.status } ${ response.statusText }` );
			const json = await response.json() as MotionFlag[] | { flags?: MotionFlag[] };
			this.flags = ( Array.isArray( json ) ? json : json.flags ?? [] ).filter( ( f ) => typeof f?.clip === 'string' && Number.isFinite( f.time ) );

		} catch ( error ) {

			console.warn( `[motion] the report at ${ url } could not be read: ${ error }` );
			this.flags = [];

		}
		this.motionChanged();

	}

	/** The motion changed (or its length, or the flags): the timeline again. */
	motionChanged(): void {

		const length = this.player.length;
		this.timeControl.max( length );
		this.bar.replaceChildren();
		// a tick each second
		for ( let s = 1; s < length; s ++ ) {

			const tick = Object.assign( document.createElement( 'div' ), { className: 'tick' } );
			tick.style.left = `${ s / length * 100 }%`;
			this.bar.append( tick );

		}
		for ( const flag of this.flagsShown() ) {

			const mark = Object.assign( document.createElement( 'div' ), { className: 'flag', title: describe( flag ) } );
			mark.style.left = `${ flag.time / length * 100 }%`;
			this.bar.append( mark );

		}
		this.bar.append( this.cursor );
		this.last = '';

	}

	/** The readout, the cursor and the list for the frame shown. */
	update(): void {

		const { state, player } = this;
		const frame = frameOf( state.time ), length = player.length;
		const key = `${ state.motion } ${ frame } ${ state.playing } ${ player.sequence ? state.time : '' }`;
		if ( key === this.last ) return;
		this.last = key;
		this.controls.time = state.time;
		this.timeControl.updateDisplay();
		let text = `  ${ state.time.toFixed( 3 ) } s / ${ length.toFixed( 3 ) } s   frame ${ frame } / ${ frameOf( length ) }${ state.playing ? '' : '   paused' }`;
		if ( player.sequence ) text += '\n' + player.shares().map( ( s ) => `${ s.clip } ${ s.share.toFixed( 2 ) } at ${ s.time.toFixed( 3 ) } s (frame ${ frameOf( s.time ) })` ).join( '\n' );
		this.readout.replaceChildren( Object.assign( document.createElement( 'b' ), { textContent: state.motion } ), text );
		this.cursor.style.left = `${ state.time / length * 100 }%`;
		// the clip's flags, those within a frame of the time shown first
		const near = ( f: MotionFlag ) => Math.abs( f.time - state.time ) <= 1 / FRAME_RATE + 1e-6;
		const flags = [ ...this.flagsListed() ].sort( ( a, b ) => Number( near( b ) ) - Number( near( a ) ) || a.time - b.time );
		this.list.replaceChildren( ...flags.map( ( f ) => Object.assign( document.createElement( 'div' ), { className: near( f ) ? 'near' : '', textContent: describe( f ) } ) ) );

	}

	// the flags marked on the timeline: the clip's own (a sequence's time is not its clips')
	private flagsShown(): MotionFlag[] {

		return this.player.sequence ? [] : this.flags.filter( ( f ) => f.clip === this.state.motion );

	}

	// the flags listed: the clip's, or in a sequence those of the clips it shows now
	private flagsListed(): MotionFlag[] {

		if ( ! this.player.sequence ) return this.flagsShown();
		const showing = new Set( this.player.shares().map( ( s ) => s.clip ) );
		return this.flags.filter( ( f ) => showing.has( f.clip ) );

	}

}

const describe = ( f: MotionFlag ) => `${ f.clip } ${ f.time.toFixed( 3 ) } s (frame ${ Math.round( f.time * FRAME_RATE ) })  ${ f.bone }  ${ f.rule }  ${ fmt( f.value ) } > ${ fmt( f.limit ) }`;
const fmt = ( v: number ) => Number.isFinite( v ) ? String( Math.round( v * 1000 ) / 1000 ) : String( v );
