import { settingsFor, type SettingsQuery, type SettingsTable } from '../packages/render/setup.ts';

// The pages' options in the address, and the pages' reader of them.
//
// The rules of the table are in packages/render/Settings.ts; docs/reference/url-options.md
// explains each option (tools/repo/verify-settings.mjs holds the two together).

export const PAGE_SETTINGS = {
	// view and capture (motions.html, cameras.html)
	paused: { type: 'switch', default: 'running', about: 'holds the page still, for a capture' },
	t: { type: 'number', default: '0', range: [ 0, Infinity ], about: 'the time that is shown (s)' },
	// the parts' own pages (scenes.html)
	scene: { type: 'choice', default: 'none', values: [ 'detail', 'wood', 'cove', 'glade', 'sky', 'ui' ], about: 'the part `scenes.html` shows' },
	place: { type: 'text', default: 'none', about: 'the address the `detail`, `wood`, `cove`, `glade` and `sky` scenes read what they draw from and send their pictures to; for `ui`, the interface it shows, as `town`' },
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
} as const satisfies SettingsTable;

export type PageSettingName = keyof typeof PAGE_SETTINGS;

export const settings = settingsFor( PAGE_SETTINGS );

/** A query read by the pages' names. */
export type PageSettingsQuery = SettingsQuery<PageSettingName>;
