import { mergeSettings, RENDER_SETTINGS, settingsFor, type SettingsQuery, type SettingsTable } from '../packages/render/setup.ts';

// The pages' own URL options, every layer's options merged, and the pages' reader.
//
// The rules of every layer's table are in render/Settings.ts; docs/reference/url-options.md
// explains each option (tools/repo/verify-settings.mjs holds the two together).

export const APP_SETTINGS = {
	// the test scenes (scenes.html)
	scene: { type: 'choice', default: 'none', values: [ 'ball', 'empty', 'sea', 'plants', 'instances', 'campfire', 'detail', 'wood', 'cove', 'glade', 'sky', 'people', 'ui' ], about: 'the test scene `scenes.html` shows' },
	place: { type: 'text', default: 'none', about: 'the address the `detail`, `wood`, `cove`, `glade` and `sky` scenes read what they draw from and send their pictures to; for `ui`, the interface it shows, as `town`' },
	who: { type: 'list', default: 'seven of all ages', about: 'who stands in the test scene `people`, by the names of their files' },
	// the motion preview (motions.html)
	motion: { type: 'text', default: 'free', about: 'the way of moving `motions.html` shows, one of the motion library\'s (`tools/motion/library.json`)' },
	motionThing: { type: 'text', default: '', about: 'the thing the figure holds on `motions.html`, one of `demos/motions/things.ts` (none: what the way of moving is shown with)' },
	motionSex: { type: 'choice', default: 'male', values: [ 'male', 'female' ], about: 'the sex of the figure on `motions.html`' },
	motionAge: { type: 'number', default: '30', range: [ 2, 100 ], about: 'the age of the figure on `motions.html` (years)' },
	motionView: { type: 'choice', default: 'three-quarter', values: [ 'front', 'side', 'top', 'three-quarter' ], about: 'the side `motions.html` looks at the figure from' },
	joints: { type: 'switch', default: 'off', about: 'shows the figure\'s joints on `motions.html`' },
	// the camera page (cameras.html)
	shot: { type: 'text', default: 'none', about: 'the shot `cameras.html` holds, by its name in packages/camera/shots.ts, `t` seconds after it began' },
	shotAt: { type: 'text', default: '0,2,0', about: 'where the person stands whom that shot is on: x and z (m) and the way they face (degrees)' },
	// the page where a person is made (create.html)
	person: { type: 'text', default: 'the last one made', about: 'the person `create.html` begins with, by the code it hands on' },
	making: { type: 'choice', default: 'face', values: [ 'face', 'features', 'body', 'skin', 'hair', 'clothes' ], about: 'the page of `create.html` that lies open' },
	round: { type: 'number', default: 'the page\'s own', range: [ - 180, 180 ], about: 'from where `create.html` looks at the person, round from straight ahead toward their left (degrees)' },
	afar: { type: 'number', default: 'the page\'s own', range: [ 0, 1 ], about: 'how much of the person `create.html` shows: 0 their face, 1 all of them' },
} as const satisfies SettingsTable;

export const PAGE_SETTINGS = mergeSettings( RENDER_SETTINGS, APP_SETTINGS );

export type PageSettingName = Extract<keyof typeof PAGE_SETTINGS, string>;

export const settings = settingsFor( PAGE_SETTINGS );

/** A query read by every layer's names. */
export type PageSettingsQuery = SettingsQuery<PageSettingName>;
