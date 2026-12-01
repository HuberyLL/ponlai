import { lookup, t } from '../ui/i18n/i18n.ts';

// A key's name as the settings show it, from its code.
//
// A bound key is a `KeyboardEvent.code`, a place on the keyboard; its name here is what a US
// keyboard prints there (the letters and digits as they are, the marks by their sign), and the
// catalogue's word for a key that prints none (`front.key.name`).

const SIGNS: Readonly<Record<string, string>> = {
	Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', IntlBackslash: '\\', Semicolon: ';', Quote: "'", Backquote: '`', Comma: ',', Period: '.', Slash: '/',
	ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
};
const PAD: Readonly<Record<string, string>> = { Add: '+', Subtract: '-', Multiply: '*', Divide: '/', Decimal: '.', Equal: '=', Comma: ',' };

export function keyName( code: string ): string {

	if ( /^Key[A-Z]$/.test( code ) ) return code.slice( 3 );
	if ( /^Digit\d$/.test( code ) ) return code.slice( 5 );
	if ( SIGNS[ code ] ) return SIGNS[ code ];
	const pad = /^Numpad(.+)$/.exec( code )?.[ 1 ];
	const name = lookup( `front.key.name.${ code }`, '' );
	if ( name ) return name;
	return pad ? t( 'front.key.numpad', { key: PAD[ pad ] ?? pad } ) : code;

}
