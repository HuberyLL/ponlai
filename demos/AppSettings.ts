import { settingsFor, type SettingsQuery, type SettingsTable } from '../packages/render/setup.ts';

// The pages' options in the address, and the pages' reader of them.
//
// The rules of the table are in packages/render/Settings.ts; docs/reference/url-options.md
// explains each option (tools/repo/verify-settings.mjs holds the two together).

export const PAGE_SETTINGS = {
	// view and capture (motions.html, cameras.html, create.html)
	paused: { type: 'switch', default: 'running', about: 'holds the page still, for a capture' },
	t: { type: 'number', default: '0', range: [ 0, Infinity ], about: 'the time that is shown (s)' },
	hour: { type: 'number', default: 'the page\'s own', about: 'the hour of the day' },
	weather: { type: 'choice', default: 'clear', values: [ 'clear', 'fair', 'cloudy', 'mist', 'overcast', 'rain', 'storm' ], about: 'the weather; clear without the grown clouds' },
	dpr: { type: 'number', default: 'the display\'s ratio', range: [ 0, Infinity ], about: 'the finished picture\'s pixels to each of the page\'s' },
	// the parts' own pages (scenes.html)
	scene: { type: 'choice', default: 'none', values: [ 'detail', 'wood', 'cove', 'glade', 'sky', 'ui' ], about: 'the part `scenes.html` shows' },
	place: { type: 'text', default: 'none', about: 'the address the `detail`, `wood`, `cove`, `glade` and `sky` scenes read what they draw from and send their pictures to; for `ui`, the interface it shows, as `town`' },
	// the motion preview (motions.html)
	motion: { type: 'text', default: 'free', about: 'the way of moving `motions.html` shows, one of the motion library\'s (`tools/motion/library.json`)' },
	motionThing: { type: 'text', default: '', about: 'the thing the figure holds on `motions.html`, one of `demos/motions/things.ts` (none: what the way of moving is shown with)' },
	motionWalking: { type: 'switch', default: 'off', about: 'the figure on `motions.html` walks on as it moves as asked, over its hips alone' },
	motionHands: { type: 'list', default: 'as captured', about: 'the shape of its hands while they are empty, or the left one\'s and the right one\'s, of `packages/motion/Shapes.ts`' },
	motionWho: { type: 'text', default: 'p10', about: 'who moves on `motions.html`, by the name of their file' },
	motionWith: { type: 'text', default: 'p03, or p10 beside a woman', about: 'who does with them there what two do together' },
	motionView: { type: 'choice', default: 'three-quarter', values: [ 'front', 'side', 'top', 'three-quarter' ], about: 'the side `motions.html` looks at the figure from' },
	joints: { type: 'switch', default: 'off', about: 'shows the figure\'s joints on `motions.html`' },
	// the beasts' page (beasts.html)
	beast: { type: 'text', default: 'baihu', about: 'the beast `beasts.html` follows, or those that are there alone, with commas' },
	beastGoes: { type: 'choice', default: 'none', values: [ 'walk', 'trot', 'run' ], about: 'how the followed beast goes straight on, instead of going about by itself' },
	beastMany: { type: 'number', default: 'as many as go together', about: 'how many there are of an animal that goes in herds' },
	beastFights: { type: 'switch', default: 'off', about: 'has the first two of those that `beast` names fight each other by themselves' },
	beastBeside: { type: 'text', default: 'none', about: 'who stands beside the followed beast, to see how large it is: a person by the name of their file' },
	// the camera page (cameras.html)
	shot: { type: 'text', default: 'none', about: 'the shot `cameras.html` holds, by its name in packages/camera/shots.ts, `t` seconds after it began' },
	shotAt: { type: 'text', default: '0,2,0', about: 'where the person stands whom that shot is on: x and z (m) and the way they face (degrees)' },
	// the page where a person is made (create.html)
	person: { type: 'text', default: 'the last one made', about: 'the person `create.html` begins with, by the code it hands on' },
	making: { type: 'choice', default: 'face', values: [ 'face', 'features', 'body', 'skin', 'hair', 'clothes' ], about: 'the page of `create.html` that lies open' },
	round: { type: 'number', default: 'the page\'s own', range: [ - 180, 180 ], about: 'from where `create.html` looks at the person, round from straight ahead toward their left (degrees)' },
	afar: { type: 'number', default: 'the page\'s own', range: [ 0, 1 ], about: 'how much of the person `create.html` shows: 0 their face, 1 all of them' },
	// the adepts' page (adept.html)
	adeptPlays: { type: 'choice', default: 'hand', values: [ 'hand', 'duel' ], about: 'who moves the nearer adept on `adept.html`: the hand at the keys, or a mind as the other one\'s' },
} as const satisfies SettingsTable;

export type PageSettingName = keyof typeof PAGE_SETTINGS;

export const settings = settingsFor( PAGE_SETTINGS );

/** A query read by the pages' names. */
export type PageSettingsQuery = SettingsQuery<PageSettingName>;
