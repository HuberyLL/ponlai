// What the player can do in the world, and the keys that do it.
//
// A key is a place on a keyboard (`KeyboardEvent.code`), a button of a mouse (`Mouse0`) or
// of a pad (`PadA`), all in one alphabet, so whatever reads a device says only which key went down. The
// standard ones are where games of this kind have them. No act has Ctrl or Alt: with W held they close
// a browser's tab or open its menu. The keys of a page (Q and E to turn it, Esc back, the arrows, Enter)
// are fixed, as a page must be left whatever was bound.
import type { Key } from '../../packages/ui/sentences.ts';
import { word } from './words.ts';

/** its section in the settings, and its keys: the first, a second, a pad's */
const ROWS = {
	forward: [ 'walk', 'KeyW', 'ArrowUp', 'PadLeftStickUp' ],
	back: [ 'walk', 'KeyS', 'ArrowDown', 'PadLeftStickDown' ],
	left: [ 'walk', 'KeyA', 'ArrowLeft', 'PadLeftStickLeft' ],
	right: [ 'walk', 'KeyD', 'ArrowRight', 'PadLeftStickRight' ],
	jump: [ 'walk', 'Space', '', 'PadA' ],
	sprint: [ 'walk', 'ShiftLeft', '', 'PadL3' ],
	dodge: [ 'fight', 'KeyC', 'Mouse3', 'PadB' ],
	attack: [ 'fight', 'Mouse0', '', 'PadRB' ],
	guard: [ 'fight', 'Mouse2', '', 'PadLB' ],
	lock: [ 'fight', 'KeyQ', 'Mouse1', 'PadR3' ],
	heal: [ 'fight', 'KeyR', '', 'PadY' ],
	interact: [ 'live', 'KeyE', 'KeyF', 'PadX' ],
	build: [ 'live', 'KeyB', '', 'PadUp' ],
	quick1: [ 'live', 'Digit1', '', '' ],
	quick2: [ 'live', 'Digit2', '', '' ],
	quick3: [ 'live', 'Digit3', '', '' ],
	quick4: [ 'live', 'Digit4', '', '' ],
	quick5: [ 'live', 'Digit5', '', '' ],
	quick6: [ 'live', 'Digit6', '', '' ],
	quickBefore: [ 'live', '', '', 'PadLeft' ],
	quickAfter: [ 'live', '', '', 'PadRight' ],
	bag: [ 'see', 'Tab', 'KeyI', '' ],
	map: [ 'see', 'KeyM', '', 'PadView' ],
	glance: [ 'see', 'KeyV', '', 'PadDown' ],
} as const satisfies Record<string, readonly [ string, string, string, string ]>;

export type Action = keyof typeof ROWS;
export type Keys = [ first: string, second: string, pad: string ];
export const ACTIONS = Object.keys( ROWS ) as Action[];
export const sectionOf = ( a: Action ): string => ROWS[ a ][ 0 ];
export const standardKeys = ( a: Action ): Keys => [ ROWS[ a ][ 1 ], ROWS[ a ][ 2 ], ROWS[ a ][ 3 ] ];
export const ofPad = ( code: string ): boolean => code.startsWith( 'Pad' );

/** Those a browser or a system keeps for itself, and the one that always leads back. */
export const bindable = ( code: string ): boolean => ! /^(Escape|PadMenu|CapsLock|ContextMenu|Meta|OS|Control|Alt|F\d+$|Fn|Lang\d|Convert|NonConvert|KanaMode|Print|Audio|Media|Browser|Launch|Power|$)/.test( code );

const SIGNS: Readonly<Record<string, string>> = { Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: '\'', Backquote: '`', Comma: ',', Period: '.', Slash: '/', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
const MOUSE: Readonly<Record<string, string>> = { Mouse0: 'mouseLeft', Mouse1: 'mouseMiddle', Mouse2: 'mouseRight' };
const PAD: Readonly<Record<string, string>> = { PadUp: '↑', PadDown: '↓', PadLeft: '←', PadRight: '→', PadLeftStickUp: 'L↑', PadLeftStickDown: 'L↓', PadLeftStickLeft: 'L←', PadLeftStickRight: 'L→' };

/** What is written on it: what a US keyboard prints there, or its name. */
export function sealOf( code: string ): Key {

	if ( MOUSE[ code ] ) return { text: '', picture: MOUSE[ code ] };
	if ( /^Pad[ABXY]$/.test( code ) ) return { text: code.slice( 3 ), round: true };
	return { text: SIGNS[ code ] ?? PAD[ code ] ?? /^(?:Key|Digit)(.)$/.exec( code )?.[ 1 ] ?? word( `key.${ code }`, code.replace( /^(Pad|Numpad)/, '' ) ) };

}
