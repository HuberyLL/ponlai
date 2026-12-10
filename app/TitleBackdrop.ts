// The title's backdrop before any world: one replaceable part behind the title alone.
//
// What stands behind the title before any world is loaded (TitlePage.ts): one part, behind one
// interface (`TitleBackdrop`), so what draws it can change without the title knowing. Today it is the
// live open sea (SeaBackdrop.ts): the render pipeline's sea and sky alone, no island, drawn with the
// island's look. A pre-rendered loop video is meant to replace it as the usual backdrop: it plugs in
// here, in `startTitleBackdrop`, as a second implementation of the interface tried first, with the
// live sea kept as its fallback (a browser that cannot play it, a file that fails to load).
//
// A backdrop gives the title the graphics menu's control (game/front/Front.ts `GraphicsControl`:
// the player's choices stored, the live ones applied to what it draws where it draws with the render
// pipeline, the rest waiting for the next load), takes the player's picture settings, and calls `onFrame`
// once per frame it shows (the front end's own per-frame work). It calls `ready` once, before it
// first shows, so the loading screen lifts onto the title.
import type { GraphicsControl, PlayerSettings } from '../packages/game/index.ts';
import { startSeaBackdrop } from './SeaBackdrop.ts';

/** What stands behind the title before any world. */
export interface TitleBackdrop {
	/** the graphics menu's control while the title shows */
	readonly graphics: GraphicsControl;
	/** applies the player's picture settings (the brightness, HDR's) to the backdrop's image */
	picture( settings: PlayerSettings ): void;
	/** called once per frame the backdrop shows */
	onFrame: () => void;
}

/** Starts the title's backdrop; `ready` runs once it exists, before it first shows. */
export function startTitleBackdrop( ready: ( backdrop: TitleBackdrop ) => Promise<void> | void ): Promise<TitleBackdrop> {

	return startSeaBackdrop( ready );

}
