import { settingsFor, type SettingName, type SettingsQuery, type SettingsTable } from '../render/setup.ts';

// The island's URL options, and the reader the island's modules take them by.
//
// The island's own URL options (the world, the islanders), declared as the render
// pipeline declares its own (render/Settings.ts, which holds the rules of every table): the app
// merges the layers' tables (app/AppSettings.ts) and installs the URL's options before anything
// reads them. `settings` here is the app's one installed reader, typed for the render pipeline's names and the
// island's; docs/reference/url-options.md explains each option (tools/repo/verify-settings.mjs).

/** The island's options. */
export const ISLAND_SETTINGS = {
	// view and capture
	cameraInput: { type: 'choice', default: 'on', values: [ 'on', 'off', '' ], about: '`off`: the hand does not move the island camera; named bare, as `on`' },
	// the island
	seed: { type: 'text', default: '1', about: 'the world\'s seed: a whole number, or any text (hashed)' },
	size: { type: 'choice', default: 'medium', values: [ 'small', 'medium', 'large' ], about: 'the island\'s size: 3,000, 5,000 or 8,000 m² of flat land' },
	worldCache: { type: 'choice', default: 'on', values: [ 'on', 'off', '0', '' ], about: '`off` or `0`: generates every chunk instead of reading the browser\'s cache' },
	bamboo: { type: 'list', default: 'the default groves', about: 'another look of the bamboo: `cover,height`' },
	plants: { type: 'choice', default: 'on', values: [ 'off' ], debug: true, about: '`off`: the land without its bamboo and yunpeng, nor the sky they hide from the ambient light' },
	birds: { type: 'choice', default: 'on', values: [ 'off' ], about: '`off`: the island without its seabirds' },
	crabs: { type: 'choice', default: 'on', values: [ 'off' ], about: '`off`: the island without its crabs and lobsters' },
	plantBed: { type: 'switch', default: 'off', about: 'the plant bed: one plant and a patch of each kind on an open stretch of the land' },
	hamlet: { type: 'switch', default: 'off', about: 'the test hamlet: three houses round a yard on the plant bed\'s stretch of the land, for the light round buildings' },
	amounts: { type: 'text', default: 'every resource whole', debug: true, about: 'the resources drawn at these amounts from the load: `<id>=<left>[@<size>]`, `;` between them (a tree\'s or a shrub\'s size while it grows back, 0 to 1)' },
	plantStand: { type: 'choice', default: 'off', values: [ 'broadleaf', 'fern', 'banana', 'palm', '' ], debug: true, about: 'the plant bed, and one of its kinds (named bare, all four) over the island\'s groves in place of their bamboo: a load to measure the kinds by' },
	// quality, anti-aliasing and the frame
	terrainHex: { type: 'choice', default: 'on', values: [ '0' ], about: '`0`: the cliff\'s plain triplanar tiling' },
	// debug
	chunkBorders: { type: 'switch', default: 'off', about: 'shows the world\'s chunks as lines' },
	// islanders
	islander: { type: 'choice', default: 'the look\'s own', values: [ 'stock', 'subtle', 'medium', 'strong', 'real' ], about: 'the islanders\' proportions' },
	body: { type: 'text', default: 'M30', about: 'the scene\'s walker\'s sex and age' },
	look: { type: 'text', default: '0', debug: true, about: 'the scene\'s walker\'s look, by its number among the game\'s (hair, beard, skin)' },
	dress: { type: 'choice', default: 'none', values: [ 'feather', 'shorts', 'shorts-hat', 'hat' ], debug: true, about: 'the scene\'s walker in other dress, for comparison: the feather top and shorts under the hat, the fitted feather shorts, the hat' },
} as const satisfies SettingsTable;

/** The island's option names, beside the render pipeline's. */
export type IslandSettingName = keyof typeof ISLAND_SETTINGS;

/** The installed settings, read by the render pipeline's names and the island's. */
export const settings = settingsFor( ISLAND_SETTINGS );

/** A query read by the render pipeline's names and the island's. */
export type IslandSettingsQuery = SettingsQuery<SettingName | IslandSettingName>;
