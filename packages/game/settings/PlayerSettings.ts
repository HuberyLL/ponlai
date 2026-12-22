import { CAMERA_KEYS, type CameraAction } from '../../island/index.ts';
import { MODELS, defaultChoice } from '../brain/Waking.ts';

// The player's settings besides the graphics: the display's, the controls', the keys' and the game's.
//
// The player's settings besides the graphics options (which are the render pipeline's:
// packages/render/GraphicsOptions.ts): a table of sliders and choices with their standard values,
// the keys each action is bound to, and `PlayerSettings`, the values as they stand. The settings
// menu (front/SettingsPage.ts) lists them by page and section, the game and its interface read them
// where they act, and the app (app/PlayerControl.ts) stores them and applies those that are the
// camera's and the image's. Their names are in the catalogue by id (`front.option.<id>`,
// `front.key.action.<id>`).
//
// Rules:
// - The standard values are the game as it was without them: a page that stores nothing (a capture,
//   a check) behaves and draws exactly as the code's own constants say.
// - Every setting acts at once, the language too.
// - A speed or a sensitivity is 1 to 100 with 50 the standard, each 25 more or less twice or half of
//   it (`scale`).
// - A key is a `KeyboardEvent.code` (a place on the keyboard, whatever its layout prints there). An
//   action holds up to two; a key belongs to one action, so binding it takes it from the other. Esc
//   is always the way back, and the modifiers, Tab and the function keys are the browser's.
// - A stored record is read value by value: a setting it lacks or holds out of its range keeps its
//   standard value, so adding a setting keeps what a player set before. A record holds only the
//   settings that differ from the standard, so a standard that changes reaches every player who had
//   not chosen otherwise.

export type SettingPage = 'display' | 'controls' | 'game';

interface SettingBase {
	readonly id: string;
	readonly page: SettingPage;
	readonly section: string;
}

export interface SliderSetting extends SettingBase {
	readonly kind: 'slider';
	readonly min: number;
	readonly max: number;
	readonly step: number;
	readonly standard: number;
}

export interface ChoiceSetting extends SettingBase {
	readonly kind: 'choice';
	readonly choices: readonly string[];
	readonly standard: string;
}

export type PlayerSetting = SliderSetting | ChoiceSetting;

function slider( page: SettingPage, section: string, id: string, range: readonly [ number, number ], step: number, standard: number ): SliderSetting {

	return { kind: 'slider', page, section, id, min: range[ 0 ], max: range[ 1 ], step, standard };

}

function choice( page: SettingPage, section: string, id: string, choices: readonly string[], standard: string ): ChoiceSetting {

	return { kind: 'choice', page, section, id, choices, standard };

}

const speed = ( section: string, id: string ) => slider( 'controls', section, id, [ 1, 100 ], 1, 50 );
const toggle = ( page: SettingPage, section: string, id: string, standard: 'off' | 'on' ) => choice( page, section, id, [ 'off', 'on' ], standard );

/** The settings, in the menu's order. */
export const PLAYER_SETTINGS: readonly PlayerSetting[] = [
	slider( 'display', 'picture', 'brightness', [ 0, 100 ], 1, 50 ),
	// an HDR display's (render/post/HdrOutput.ts): HDR itself (a load setting: the page reloads), the
	// peak the highlights rise to in tenths of SDR white and the paper white in % of it; the menu
	// shows them on a display that reports a high dynamic range
	toggle( 'display', 'picture', 'hdr', 'off' ),
	slider( 'display', 'picture', 'hdrPeak', [ 10, 160 ], 1, 40 ),
	slider( 'display', 'picture', 'paperWhite', [ 50, 200 ], 1, 100 ),
	choice( 'display', 'picture', 'stats', [ 'off', 'fps', 'full' ], 'off' ),
	// (the move's by the keys and the screen's edge, the turn's by the drag and the keys)
	speed( 'camera', 'moveSpeed' ),
	speed( 'camera', 'turnSpeed' ),
	speed( 'camera', 'zoomSpeed' ),
	toggle( 'controls', 'camera', 'invertTurn', 'off' ),
	toggle( 'controls', 'camera', 'edgePan', 'off' ),
	// (minutes)
	choice( 'game', 'play', 'autosave', [ '1', '2', '5', '10' ], '1' ),
	toggle( 'game', 'play', 'pauseOnBlur', 'off' ),
	// the language model the island's minds think with (brain/Waking.ts MODELS); the menu
	// offers those the development server has a key for
	choice( 'game', 'play', 'model', Object.keys( MODELS ), defaultChoice() ),
	// (a share of the interface's own scale, %)
	slider( 'game', 'interface', 'uiScale', [ 80, 120 ], 5, 100 ),
	choice( 'game', 'interface', 'clock', [ '24', '12' ], '24' ),
	// (the interface's state colours for red-green or blue-yellow colour vision: ui/Palette.ts)
	choice( 'game', 'accessibility', 'colourVision', [ 'off', 'protan', 'deutan', 'tritan' ], 'off' ),
];

/** A speed's factor over the standard: 50 is 1, 75 twice, 25 half. */
export function scale( value: number ): number {

	return 2 ** ( ( value - 50 ) / 25 );

}

export type GameAction = 'pause' | 'resetView' | 'build' | 'search' | 'talk' | 'record';
export type KeyAction = CameraAction | GameAction;
/** An action's two keys (`KeyboardEvent.code`; '' none). */
export type KeyPair = readonly [ string, string ];

const pair = ( codes: readonly string[] ): KeyPair => [ codes[ 0 ] ?? '', codes[ 1 ] ?? '' ];

export interface KeyRow { readonly action: KeyAction; readonly section: 'camera' | 'game'; readonly standard: KeyPair }

/** The actions a key can be bound to, in the menu's order. */
export const KEY_ROWS: readonly KeyRow[] = [
	...( Object.keys( CAMERA_KEYS ) as CameraAction[] ).map( ( action ): KeyRow => ( { action, section: 'camera', standard: pair( CAMERA_KEYS[ action ] ) } ) ),
	{ action: 'resetView', section: 'camera', standard: [ 'KeyR', '' ] },
	{ action: 'pause', section: 'game', standard: [ 'Space', '' ] },
	{ action: 'build', section: 'game', standard: [ 'KeyB', '' ] },
	{ action: 'search', section: 'game', standard: [ 'Slash', '' ] },
	{ action: 'talk', section: 'game', standard: [ 'Enter', 'NumpadEnter' ] },
	{ action: 'record', section: 'game', standard: [ 'KeyJ', '' ] },
];

const RESERVED = /^(Escape|Tab|CapsLock|ContextMenu|Meta|OS|Control|Alt|F\d+$|Fn|Lang\d|IntlRo|Convert|NonConvert|KanaMode|Print|Audio|Media|Browser|Launch|Power|$)/;

/** Whether an action may be bound to the key. */
export function bindable( code: string ): boolean {

	return ! RESERVED.test( code );

}

type Values = Record<string, number | string>;
export interface PlayerRecord { values: Values; keys: Record<string, KeyPair> }

function valid( s: PlayerSetting, value: unknown ): value is number | string {

	if ( s.kind === 'choice' ) return typeof value === 'string' && s.choices.includes( value );
	return typeof value === 'number' && value >= s.min && value <= s.max && Math.abs( ( value - s.min ) / s.step - Math.round( ( value - s.min ) / s.step ) ) < 1e-6;

}

/** The player's settings as they stand. */
export class PlayerSettings {

	/** called after a change, with the setting's id (`keys` for a binding, null for all of them) */
	onChange: ( id: string | null ) => void = () => {};
	private values: Values = {};
	private keys = new Map<KeyAction, KeyPair>();

	constructor() {

		this.standard();

	}

	private standard(): void {

		for ( const s of PLAYER_SETTINGS ) this.values[ s.id ] = s.standard;
		for ( const row of KEY_ROWS ) this.keys.set( row.action, row.standard );

	}

	number( id: string ): number {

		return Number( this.values[ id ] );

	}

	choice( id: string ): string {

		return String( this.values[ id ] );

	}

	/** Whether a setting that is on or off is on. */
	on( id: string ): boolean {

		return this.values[ id ] === 'on';

	}

	set( id: string, value: number | string ): void {

		const s = PLAYER_SETTINGS.find( ( x ) => x.id === id );
		if ( ! s || ! valid( s, value ) || this.values[ id ] === value ) return;
		this.values[ id ] = value;
		this.onChange( id );

	}

	/** A page's settings back to their standard values. */
	reset( page: SettingPage ): void {

		for ( const s of PLAYER_SETTINGS ) if ( s.page === page ) this.set( s.id, s.standard );

	}

	/** The keys an action is bound to. */
	bound( action: KeyAction ): KeyPair {

		return this.keys.get( action )!;

	}

	/** Whether a key event is an action's key. */
	isKey( action: KeyAction, code: string ): boolean {

		return code !== '' && this.bound( action ).includes( code );

	}

	/** Binds a key to an action's slot ('' clears it), taking it from the action that had it. */
	bind( action: KeyAction, slot: 0 | 1, code: string ): void {

		if ( code !== '' && ! bindable( code ) ) return;
		if ( code !== '' ) for ( const [ other, keys ] of this.keys ) if ( keys.includes( code ) ) this.keys.set( other, keys.map( ( k ) => k === code ? '' : k ) as unknown as KeyPair );
		const now = [ ...this.bound( action ) ] as [ string, string ];
		now[ slot ] = code;
		this.keys.set( action, now );
		this.onChange( 'keys' );

	}

	resetKeys(): void {

		for ( const row of KEY_ROWS ) this.keys.set( row.action, row.standard );
		this.onChange( 'keys' );

	}

	/** What the app stores: the settings that are not at their standard value, and the keys. */
	save(): PlayerRecord {

		return { values: Object.fromEntries( PLAYER_SETTINGS.filter( ( s ) => this.values[ s.id ] !== s.standard ).map( ( s ) => [ s.id, this.values[ s.id ] ] ) ), keys: Object.fromEntries( this.keys ) };

	}

	/** A stored record's values, as far as each is one of this build's. */
	load( stored: unknown ): void {

		this.standard();
		const { values, keys } = ( stored !== null && typeof stored === 'object' ? stored : {} ) as Partial<PlayerRecord>;
		for ( const s of PLAYER_SETTINGS ) {

			const value = values?.[ s.id ];
			if ( valid( s, value ) ) this.values[ s.id ] = value;

		}
		// the stored keys first, then the standard ones of the actions it lacks where they are free
		const used = new Set<string>();
		const take = ( code: unknown ): string => {

			if ( typeof code !== 'string' || ! bindable( code ) || used.has( code ) ) return '';
			used.add( code );
			return code;

		};
		const known = KEY_ROWS.filter( ( r ) => Array.isArray( keys?.[ r.action ] ) );
		for ( const r of known ) this.keys.set( r.action, [ take( keys![ r.action ][ 0 ] ), take( keys![ r.action ][ 1 ] ) ] );
		for ( const r of KEY_ROWS ) if ( ! known.includes( r ) ) this.keys.set( r.action, [ take( r.standard[ 0 ] ), take( r.standard[ 1 ] ) ] );
		this.onChange( null );

	}

}
