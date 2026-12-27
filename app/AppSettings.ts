import { mergeSettings, RENDER_SETTINGS, settingsFor, type SettingsQuery, type SettingsTable } from '../packages/render/setup.ts';
import { ISLAND_SETTINGS } from '../packages/island/land.ts';
import { GAME_SETTINGS } from '../packages/game/sim/index.ts';

// The app's own URL options, every layer's options merged, and the app's reader.
//
// The rules of every layer's table are in render/Settings.ts; docs/reference/url-options.md
// explains each option (tools/repo/verify-settings.mjs holds the two together).

export const APP_SETTINGS = {
	// view and capture
	polar: { type: 'number', default: '45', about: 'the island view\'s tilt from straight down (degrees), fixed while the hand moves it' },
	az: { type: 'number', default: '180', about: 'the island view\'s heading (degrees)' },
	dist: { type: 'number', default: 'frames the land', range: [ 0, Infinity ], about: 'the island view\'s distance from the default pivot (m)' },
	gui: { type: 'switch', default: 'hidden', about: 'shows the GUI' },
	camera: { type: 'choice', default: 'orbit', values: [ 'orbit', 'free' ], about: 'the island camera or the free flight' },
	// the island
	soil: { type: 'choice', default: 'on', values: [ '0', '1' ], about: '`0`: the ground without its soil layer' },
	// quality, anti-aliasing and the frame
	autoQuality: { type: 'choice', default: 'a first visit times the GPU', values: [ 'detect', 'off' ], about: '`detect` times the GPU again to choose the tier, `off` keeps the default tier' },
	graphicsStore: { type: 'choice', default: 'on (off in an automated browser)', values: [ 'on', 'off' ], about: 'whether the page reads and writes the player\'s settings and language' },
	autoQualitySlow: { type: 'number', default: '1', range: [ 0.01, Infinity ], about: 'scales the GPU timing\'s measured time' },
	// debug
	renderLook: { type: 'choice', default: 'the app\'s own', values: [ 'neutral', 'ponlai' ], debug: true, about: 'the look the render pipeline draws with, over the app\'s own: `neutral` (the render pipeline\'s) on the island\'s page, `ponlai` (the island\'s) on the test scenes\'' },
	scene: { type: 'choice', default: 'none', values: [ 'ball', 'empty', 'sea', 'plants', 'instances', 'campfire', 'detail', 'wood', 'cove', 'glade', 'sky', 'people', 'ui' ], about: 'the test scene `scenes.html` shows' },
	place: { type: 'text', default: 'none', about: 'the address the `detail`, `wood`, `cove`, `glade` and `sky` scenes read what they draw from and send their pictures to; for `ui`, the interface it shows, as `town`' },
	who: { type: 'list', default: 'seven of all ages', about: 'who stands in the test scene `people`, by the names of their files' },
	// the motion preview (motions.html)
	motion: { type: 'choice', default: 'Idle', values: [ 'Idle', 'Walk', 'Jog', 'Reach', 'KneelDown', 'Kneel', 'KneelUp', 'SitDown', 'Sit', 'StandUp', 'LieDown', 'GetUp', 'sit', 'lie', 'walk', 'kneel', 'wake' ], about: 'what `motions.html` plays: one of the islanders\' clips, or a sequence the game joins (`sit`, `lie`, `walk`, `kneel`, `wake`)' },
	motionView: { type: 'choice', default: 'three-quarter', values: [ 'front', 'side', 'top', 'three-quarter' ], about: 'the side `motions.html` looks at the islander from' },
	joints: { type: 'switch', default: 'off', about: 'shows the islander\'s joints on `motions.html`' },
	motionClose: { type: 'switch', default: 'off', about: 'frames the islander as it is at the shown time on `motions.html`, not the whole motion' },
	motionReport: { type: 'text', default: 'none', about: 'the address of a motion check\'s report, whose flags `motions.html` marks' },
	// the camera page (cameras.html)
	shot: { type: 'text', default: 'none', about: 'the shot `cameras.html` holds, by its name in packages/camera/shots.ts, `t` seconds after it began' },
	shotAt: { type: 'text', default: '0,2,0', about: 'where the person stands whom that shot is on: x and z (m) and the way they face (degrees)' },
	// the page: the game, or the art-review scene
	review: { type: 'switch', default: 'off (the game)', about: 'the art-review scene (one islander walking a loop, the GUI) instead of the game' },
	opening: { type: 'choice', default: 'the title alone, or over the world one names', values: [ 'sea', 'title', 'play' ], about: 'where the game opens: the title alone before any world (`sea`), the title over the world (`title`), or straight into play' },
	loadingView: { type: 'number', default: 'off', range: [ 0, 1 ], debug: true, about: 'shows the loading screen again over the loaded page as it stood at this share of the bar, for a capture' },
} as const satisfies SettingsTable;

export const PAGE_SETTINGS = mergeSettings( RENDER_SETTINGS, ISLAND_SETTINGS, GAME_SETTINGS, APP_SETTINGS );

export type PageSettingName = Extract<keyof typeof PAGE_SETTINGS, string>;

export const settings = settingsFor( PAGE_SETTINGS );

/** A query read by every layer's names: the address, or a scene jump's. */
export type PageSettingsQuery = SettingsQuery<PageSettingName>;
