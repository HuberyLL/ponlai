// The title's backdrop before any world: one replaceable part behind the title alone.
//
// A pre-rendered loop video is meant to replace the live open sea as the usual backdrop: it plugs
// in at `startTitleBackdrop`, tried first, with the live sea kept as its fallback (a browser that
// cannot play it, a file that fails to load).
import type { GraphicsControl, PlayerSettings } from '../packages/game/index.ts';
import { startSeaBackdrop } from './SeaBackdrop.ts';

export interface TitleBackdrop {
	/** the player's choices stored, the live ones applied to what it draws, the rest waiting for
	 * the next load */
	readonly graphics: GraphicsControl;
	picture( settings: PlayerSettings ): void;
	/** called once per frame the backdrop shows (the front end's own per-frame work) */
	onFrame: () => void;
}

/** `ready` runs once it exists, before it first shows, so the loading screen lifts onto the
 * title. */
export function startTitleBackdrop( ready: ( backdrop: TitleBackdrop ) => Promise<void> | void ): Promise<TitleBackdrop> {

	return startSeaBackdrop( ready );

}
