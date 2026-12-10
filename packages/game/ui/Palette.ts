// The interface's colours, Chinese traditional colours, the one place they are written.
//
// The interface's colours, Chinese traditional colours (docs/design/ui.md, Palette), the one place they are
// written: GameUi and the front end set each as a CSS variable on their roots (`--gao`, ...,
// `paint`), and code that blends them (a need's bar running low) reads them here.
//
// The colour-vision modes (the settings' 色盲模式, docs/design/ui.md, Colour vision) replace the
// state colours that a dichromat would confuse: 朱 (alerts, a bar running low) against the need bars'
// 琥珀 and 天水碧. Red-green vision (protan, deutan) takes 雪青 for alerts and 碧色 for hydration;
// blue-yellow vision (tritan) takes 缃色 for satiety. Each pair of state colours stays at least
// MIN_STATE_DIFFERENCE apart (CIEDE2000) under the simulation of that vision and under normal
// vision (tools/game/verify-palette.mjs). The other colours (the whites, 黛, 苍, 金) are told apart
// by lightness and stay.

export const PALETTE = {
	/** 缟: the main white, text and icons */
	gao: '#F2ECDE',
	/** 月白: the sheen inside a white */
	yuebai: '#D6ECF0',
	/** 精白: the player's words only */
	jingbai: '#FFFFFF',
	/** 黛: the mist shadow under text */
	dai: '#0F1E21',
	/** 苍: labels, inactive choices */
	cang: '#8A9D9E',
	/** 金: selection only */
	jin: '#EACD76',
	/** 琥珀: the satiety bar */
	hupo: '#CA6924',
	/** 天水碧: the hydration bar */
	tianshuibi: '#5AA4AE',
	/** 朱: alerts, shortages */
	zhu: '#ED5736',
	/** 象牙: the map's sand */
	xiangya: '#EEDEB0',
	/** 竹青: the map's meadow */
	zhuqing: '#789262',
} as const;

export type PaletteColour = keyof typeof PALETTE;
export type Palette = Readonly<Record<PaletteColour, string>>;

/** The colour-vision modes, in the menu's order. */
export const COLOUR_VISION = [ 'off', 'protan', 'deutan', 'tritan' ] as const;
export type ColourVision = typeof COLOUR_VISION[ number ];

// (red-green: 雪青 #B0A4E3 for alerts, 碧色 #1BD1A5 for hydration; blue-yellow: 缃色 #F0C239 for satiety)
const RED_GREEN = { zhu: '#B0A4E3', tianshuibi: '#1BD1A5' };
const VISION: Readonly<Record<ColourVision, Palette>> = {
	off: PALETTE,
	protan: { ...PALETTE, ...RED_GREEN },
	deutan: { ...PALETTE, ...RED_GREEN },
	tritan: { ...PALETTE, hupo: '#F0C239' },
};

/** The state colours that must be told apart: alerts against the need bars and the text, and the bars from each other. */
export const STATE_PAIRS: readonly ( readonly [ PaletteColour, PaletteColour ] )[] = [
	[ 'zhu', 'hupo' ], [ 'zhu', 'tianshuibi' ], [ 'zhu', 'gao' ], [ 'zhu', 'jin' ], [ 'hupo', 'tianshuibi' ],
];
/** The least CIEDE2000 difference between a pair of state colours in a colour-vision mode. */
export const MIN_STATE_DIFFERENCE = 20;

/** The palette of a colour-vision mode (the settings' `colourVision`; anything else: normal vision). */
export function palette( vision: string ): Palette {

	return Object.hasOwn( VISION, vision ) ? VISION[ vision as ColourVision ] : PALETTE;

}

/** Sets a palette's colours as CSS variables on an element (`--gao`, ...). */
export function paint( element: HTMLElement, colours: Palette ): void {

	for ( const [ name, colour ] of Object.entries( colours ) ) element.style.setProperty( `--${ name }`, colour );

}

/** A colour's channels (0..255). */
export function channels( hex: string ): [ number, number, number ] {

	const n = parseInt( hex.slice( 1 ), 16 );
	return [ ( n >> 16 ) & 255, ( n >> 8 ) & 255, n & 255 ];

}

/** The blend of two colours (t 0: a, 1: b), as a CSS colour. */
export function mix( a: string, b: string, t: number ): string {

	const ca = channels( a ), cb = channels( b ), k = Math.min( Math.max( t, 0 ), 1 );
	const c = ca.map( ( v, i ) => Math.round( v + ( cb[ i ] - v ) * k ) );
	return `rgb(${ c[ 0 ] }, ${ c[ 1 ] }, ${ c[ 2 ] })`;

}
