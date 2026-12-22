import { DEFAULT_HAZE_GRID, type HazeGrid } from '../weather/VolumetricHaze.ts';
import { settings, type SettingsQuery } from '../Settings.ts';

// The frame graph's structural choices, read once when the pipeline builds its graph.
//
// The quality tier sets them, and the address over it (`?post=`, declared in Settings.ts).

/**
 * The defaults are high's. `?post=legacy` is the graph without them, for A/B timing; `?post=` also
 * takes a comma list of single switches.
 */
export interface PostOptions {
	// the haze's froxel grid (VolumetricHaze.ts)
	hazeGrid: HazeGrid;
	// the composite evaluated once into a texture the bloom and the sharp image read (else each
	// re-evaluates it)
	compositeOnce: boolean;
	// FSR 1 from FSR.ts (EASU pass, sharpening folded into the canvas pass), or three's FSR1Node
	fsrPort: boolean;
}

export const DEFAULT_POST_OPTIONS: Readonly<PostOptions> = {
	hazeGrid: DEFAULT_HAZE_GRID, compositeOnce: true, fsrPort: true,
};

// (`post=store-scene` sets no option here: it picks the attachment ops' `store` table,
// graph/AttachmentOps.ts)
const LEGACY_SWITCHES: Record<string, Partial<PostOptions>> = {
	'inline-composite': { compositeOnce: false },
	'three-fsr': { fsrPort: false },
	'store-scene': {},
};

/** The defaults (with a tier's options over them), with `?post=` applied. */
export function postOptionsFromURL( params: SettingsQuery = settings, base: Partial<PostOptions> = {} ): PostOptions {

	const options = { ...DEFAULT_POST_OPTIONS, ...base };
	for ( const name of ( params.get( 'post' ) ?? '' ).split( ',' ) ) Object.assign( options, ...( name === 'legacy' ? Object.values( LEGACY_SWITCHES ) : [ LEGACY_SWITCHES[ name ] ?? {} ] ) );
	return options;

}
