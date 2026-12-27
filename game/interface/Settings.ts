// What the player has set: the settings' values, the keys and the graphics, as one record that is kept.
//
// The settings are data: a row in SETTINGS and its words are a new line of the page (settingsPages.ts).
// The graphics' are the render pipeline's own (`GraphicsModel`), so a new option of it needs only its
// words. A kept record is read value by value: what it lacks or holds out of its range stays standard,
// so what a player set before outlives a new setting.
import type { GraphicsModel, GraphicsRecord, QualityTier } from '../../packages/render/setup.ts';
import { ACTIONS, bindable, ofPad, standardKeys, type Action, type Keys } from './keys.ts';

export type SettingPage = 'display' | 'controls' | 'sound' | 'game';
interface Row { readonly id: string; readonly page: SettingPage; readonly section: string }
export interface Slider extends Row { readonly most: number; readonly least: number; readonly step: number; readonly standard: number; readonly unit?: string }
export interface Switch extends Row { readonly choices: readonly string[]; readonly standard: string }
export type Setting = Slider | Switch;

const slider = ( page: SettingPage, section: string, id: string, standard: number, o: { least?: number; most?: number; step?: number; unit?: string } = {} ): Slider => ( { page, section, id, standard, least: 0, most: 100, step: 1, ...o } );
const switched = ( page: SettingPage, section: string, id: string, choices: readonly string[], standard = choices[ 0 ] ): Switch => ( { page, section, id, choices, standard } );
const ONOFF = [ 'off', 'on' ], HOW = [ 'hold', 'toggle' ];

/** In the pages' order. */
export const SETTINGS: readonly Setting[] = [
	slider( 'display', 'picture', 'brightness', 50 ),
	switched( 'display', 'picture', 'stats', [ 'off', 'fps', 'full' ] ),
	slider( 'controls', 'mouse', 'lookSpeed', 50, { least: 1 } ),
	slider( 'controls', 'mouse', 'aimSpeed', 50, { least: 1 } ),
	switched( 'controls', 'mouse', 'invertX', ONOFF ),
	switched( 'controls', 'mouse', 'invertY', ONOFF ),
	slider( 'controls', 'pad', 'padLookSpeed', 50, { least: 1 } ),
	slider( 'controls', 'pad', 'padAimSpeed', 50, { least: 1 } ),
	switched( 'controls', 'pad', 'padInvertY', ONOFF ),
	switched( 'controls', 'pad', 'vibration', ONOFF, 'on' ),
	switched( 'controls', 'acts', 'sprintHow', HOW ),
	switched( 'controls', 'acts', 'guardHow', HOW ),
	slider( 'sound', 'volume', 'volume', 80 ),
	slider( 'sound', 'volume', 'music', 70 ),
	slider( 'sound', 'volume', 'ambience', 80 ),
	slider( 'sound', 'volume', 'sounds', 80 ),
	slider( 'sound', 'volume', 'voices', 80 ),
	// which of the player's state is seen: what matters now, all of it, or none
	switched( 'game', 'interface', 'hud', [ 'auto', 'always', 'off' ] ),
	switched( 'game', 'interface', 'compass', ONOFF, 'on' ),
	slider( 'game', 'interface', 'uiScale', 100, { least: 80, most: 140, step: 5, unit: '%' } ),
	switched( 'game', 'accessibility', 'cameraShake', ONOFF, 'on' ),
	switched( 'game', 'accessibility', 'colourVision', [ 'off', 'protan', 'deutan', 'tritan' ] ),
];

type Values = Record<string, number | string>;
const fits = ( s: Setting, v: unknown ): v is number | string => 'choices' in s ? typeof v === 'string' && s.choices.includes( v ) : typeof v === 'number' && v >= s.least && v <= s.most;

export class Settings {

	/** called after a change, with the setting's id, `keys`, `graphics`, or null when all of them may have */
	changed: ( id: string | null ) => void = () => {};
	readonly model: GraphicsModel;
	graphics: GraphicsRecord;
	private readonly standard: GraphicsRecord;
	private readonly values: Values = {};
	private readonly keys = new Map<Action, Keys>();

	/** `tier`: the graphics this machine begins with. */
	constructor( model: GraphicsModel, tier: QualityTier ) {

		this.model = model;
		this.graphics = this.standard = model.presetRecord( tier );
		for ( const s of SETTINGS ) this.values[ s.id ] = s.standard;
		for ( const a of ACTIONS ) this.keys.set( a, standardKeys( a ) );

	}

	number( id: string ): number { return this.values[ id ] as number; }
	choice( id: string ): string { return this.values[ id ] as string; }

	set( id: string, value: number | string ): void {

		const s = SETTINGS.find( ( q ) => q.id === id );
		if ( ! s || ! fits( s, value ) || this.values[ id ] === value ) return;
		this.values[ id ] = value;
		this.changed( id );

	}

	setGraphics( record: GraphicsRecord ): void {

		this.graphics = record;
		this.changed( 'graphics' );

	}

	keysOf( a: Action ): Readonly<Keys> { return this.keys.get( a )!; }
	/** The one a hand on this device would press for it. */
	keyFor( a: Action, pad: boolean ): string {

		const [ first, second, button ] = this.keys.get( a )!;
		return pad && button || first || second || button;

	}
	/** What the key does; a key does one thing. */
	actionOf( code: string ): Action | null { return ACTIONS.find( ( a ) => this.keys.get( a )!.includes( code ) ) ?? null; }

	/** Gives the act this key in that column, and takes it from whatever had it. False for a key that cannot be given, or not there. */
	bind( a: Action, column: number, code: string ): boolean {

		if ( ! bindable( code ) || ofPad( code ) !== ( column === 2 ) ) return false;
		for ( const [ other, keys ] of this.keys ) this.keys.set( other, keys.map( ( k ) => k === code ? '' : k ) as Keys );
		this.keys.get( a )![ column ] = code;
		this.changed( 'keys' );
		return true;

	}

	/** All that stands on one page of the settings, as it was at first. */
	reset( page: string ): void {

		if ( page === 'keys' ) for ( const a of ACTIONS ) this.keys.set( a, standardKeys( a ) );
		for ( const s of SETTINGS ) if ( s.page === page ) this.values[ s.id ] = s.standard;
		if ( page === 'graphics' ) this.graphics = { ...this.standard, options: { ...this.standard.options, ...this.own( this.graphics, true ) } };
		if ( page === 'display' ) this.graphics = { ...this.graphics, options: { ...this.graphics.options, ...this.own( this.standard, true ) } };
		this.changed( null );

	}

	private own( record: GraphicsRecord, display: boolean ): Record<string, string> {

		return Object.fromEntries( this.model.options.filter( ( o ) => o.group === 'display' === display ).map( ( o ) => [ o.id, record.options[ o.id ] ] ) );

	}

	/** All of it, to be kept between visits; and what was kept. */
	kept(): string { return JSON.stringify( { values: this.values, keys: Object.fromEntries( this.keys ), graphics: this.graphics } ); }
	restore( kept: string | null ): void {

		if ( ! kept ) return;
		let r: { values?: Values; keys?: Record<string, unknown>; graphics?: unknown };
		try { r = JSON.parse( kept ) as typeof r; } catch { return; } // (what cannot be read is as if nothing had been kept)
		for ( const s of SETTINGS ) { const v = r.values?.[ s.id ]; if ( fits( s, v ) ) this.values[ s.id ] = v; }
		for ( const a of ACTIONS ) { const k = r.keys?.[ a ]; if ( Array.isArray( k ) && k.length === 3 && k.every( ( c, i ) => c === '' || typeof c === 'string' && bindable( c ) && ofPad( c ) === ( i === 2 ) ) ) this.keys.set( a, k as Keys ); }
		this.graphics = this.model.readGraphicsRecord( r.graphics ) ?? this.graphics;

	}

}
