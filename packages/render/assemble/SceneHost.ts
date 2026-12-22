// What a running scene takes from the page it runs in: the canvas's place, the window, the loading screen.
//
// The render pipeline reads no browser global itself (ARCHITECTURE.md, rule 13): a page in a
// browser gets this object from `browserHost` (BrowserHost.ts, behind render/browser.ts); a test or
// another host writes its own.

/**
 * The part of the browser's `Storage` the dynamic render scale uses (post/DynamicResolution.ts).
 */
export interface SceneStore {
	getItem( key: string ): string | null;
	setItem( key: string, value: string ): void;
}

/** The stages a load passes, in the order `startScene` reaches them. */
export const LOAD_STAGES = [ 'renderer', 'sky', 'ground', 'world', 'plants', 'water', 'haze', 'warm-up', 'loop' ] as const;
export type LoadStage = typeof LOAD_STAGES[ number ];
/** Steps of the stage under way. */
export interface LoadPart { done: number; total: number }

export interface SceneHost {
	readonly canvasHost: HTMLElement;
	size(): { width: number; height: number };
	pixelRatio(): number;
	/** returns the call that stops it */
	onResize( f: () => void ): () => void;
	/** called on each change; returns the call that stops it */
	onVisibility( f: ( hidden: boolean ) => void ): () => void;
	/** the document three's Timer follows to restart its clock when the page shows again */
	readonly timerDocument: Document | null;
	/** where the dynamic render scale remembers its scales, or null */
	readonly store: SceneStore | null;
	/** whether a tool drives the browser (the remembered scale is then off: post/DynamicResolution.ts) */
	readonly automated: boolean;
	status( text: string ): void;
	/** the load has passed `stage`; with `part`, the stage is under way (the warm-up's compiles) */
	progress?( stage: LoadStage, part?: LoadPart ): void;
	/** lifts the loading screen, at once when `instant` (a paused page), or with its fade */
	liftLoading( instant: boolean ): void;
	/** true too where there is no loading screen; else once its fade has ended */
	loadingGone(): boolean;
	/** puts `value` on the page as the global `name`, for the tools and the console (debug pages) */
	publish( name: string, value: unknown ): void;
	/** the clip tools' stepped clip is one (post/Pipeline.ts) */
	hasGlobal( name: string ): boolean;
	/** stops what the host started (its listeners stay with the caller of onResize and onVisibility) */
	dispose?(): void;
}
