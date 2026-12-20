// The interface's colours, Chinese traditional colours, the one place they are written.
//
// The interface's colours, Chinese traditional colours (docs/design/ui.md, Palette), the one place they are
// written: GameUi and the front end set each as a CSS variable on their roots (`--gao`, ...,
// `paint`), and code that blends them (a need's bar running low) reads them here.
//
// What happens is graded by what it asks of the player, each grade its colour (docs/design/ui.md,
// Principles): 朱 someone in danger now (the alerts over a head, a bar run down to its danger line,
// the record's entries of it), 墨 what cannot be undone (a death in the record: an ink ground under
// 缟), 金 what the islanders achieved (a building finished, in the record), 缟 the rest. Nothing is
// coloured for running low.
//
// The colour-vision modes (the settings' 色盲模式, docs/design/ui.md, Colour vision) replace the
// state colours that a dichromat would confuse: 朱 and the need bars' 杏黄, 霁青 and 丁香, which are
// equally light. Red-green vision (protan, deutan) takes 雪青 for 朱, 琥珀 for satiety, 碧色 for
// hydration and 蕈紫 for energy, and 琥珀 again for the temperature scale's hot end; blue-yellow
// vision (tritan) takes 缃色 for satiety and 雪青 for energy. Each pair of state colours stays at
// least MIN_STATE_DIFFERENCE apart (CIEDE2000) under the simulation of that vision and under normal
// vision (tools/game/verify-palette.mjs). 墨, 金 and 缟 are told apart by lightness and by form, not
// hue: each pair of them stays MIN_LIGHTNESS_DIFFERENCE apart in lightness under every vision
// (`LIGHTNESS_PAIRS`). 金 has two uses that never meet: the stroke under what is chosen, and a feat.
// The other colours (the whites, 黛, 苍) are told apart by lightness and place and stay.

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
	/** 金: the stroke under what is chosen, and what the islanders achieved (a feat) */
	jin: '#EACD76',
	/** 杏黄: the satiety bar */
	xinghuang: '#FFA631',
	/** 霁青: the hydration bar */
	jiqing: '#63BBD0',
	/** 丁香: the energy bar */
	dingxiang: '#CCA4E3',
	/** 晴蓝 and 丹: a body gone cold and gone hot, the ends of the temperature's scale */
	qinglan: '#5698C3',
	dan: '#FF4E20',
	/** 朱: someone in danger now (the alerts over a head, a bar at its danger line, the record's entries of it), shortages */
	zhu: '#ED5736',
	/** 墨 (漆黑): what cannot be undone, a death: the ink ground under 缟 */
	mo: '#161823',
	/** 天水碧: the map's shallows */
	tianshuibi: '#5AA4AE',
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

// (red-green: 雪青 #B0A4E3 for 朱, 琥珀 #CA6924 for satiety, 碧色 #1BD1A5 for hydration, 蕈紫 #815C94 for energy, 琥珀 again for the hot end; blue-yellow: 缃色 #F0C239 for satiety, 雪青 for energy)
const RED_GREEN = { zhu: '#B0A4E3', xinghuang: '#CA6924', jiqing: '#1BD1A5', dingxiang: '#815C94', dan: '#CA6924' };
const VISION: Readonly<Record<ColourVision, Palette>> = {
	off: PALETTE,
	protan: { ...PALETTE, ...RED_GREEN },
	deutan: { ...PALETTE, ...RED_GREEN },
	tritan: { ...PALETTE, xinghuang: '#F0C239', dingxiang: '#B0A4E3' },
};

/** The state colours that must be told apart by hue: danger against the grades' other colours and
 * against the need bars it turns them to, the bars from each other, and cold from hot. */
export const STATE_PAIRS: readonly ( readonly [ PaletteColour, PaletteColour ] )[] = [
	[ 'zhu', 'gao' ], [ 'zhu', 'jin' ], [ 'zhu', 'mo' ],
	[ 'zhu', 'xinghuang' ], [ 'zhu', 'jiqing' ], [ 'zhu', 'dingxiang' ],
	[ 'xinghuang', 'jiqing' ], [ 'xinghuang', 'dingxiang' ], [ 'jiqing', 'dingxiang' ],
	[ 'qinglan', 'dan' ], [ 'qinglan', 'xinghuang' ], [ 'qinglan', 'gao' ],
];
/** The grades' colours told apart by lightness (and form), not hue: a death's ink, a feat's gold and
 * the rest's white. */
export const LIGHTNESS_PAIRS: readonly ( readonly [ PaletteColour, PaletteColour ] )[] = [ [ 'mo', 'jin' ], [ 'mo', 'gao' ], [ 'jin', 'gao' ] ];
/** The least CIELAB lightness difference (L*) between a pair of `LIGHTNESS_PAIRS` under any vision. */
export const MIN_LIGHTNESS_DIFFERENCE = 8;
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
