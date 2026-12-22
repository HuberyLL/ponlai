import type * as THREE from 'three/webgpu';
import type GUI from 'lil-gui';
import { type DayCycle, declareSceneEvents, type Weather } from '../render/index.ts';
import type { GameSettingsQuery } from './GameSettings.ts';
import { FIGURE_HEIGHT, type Villager as Figure, type LookColours, type ResourcePointing, type TrampleWalker } from '../island/index.ts';
import { parseBodies, type Body, type HeightFn, type IslandRecord, type LandLattice, type WorldGrids, type WorldName } from '../island/land.ts';
import { PlayerSettings } from './settings/PlayerSettings.ts';
import { GameUi } from './ui/GameUi.ts';
import { checkNames, knowsThing, newGame, startingNames, type NewGame } from './sim/Sim.ts';
import { IMPORT_LIMIT, REPLACED_KEY, backupKey, exportName, inspectSave, keepsSave, playsOn, readSlot, resumesSave, slotStorage, writeSlot, type SaveFailure, type SlotState } from './save.ts';
import { recordInput } from './sim/grid.ts';
import type { Sim } from './sim/Sim.ts';
import type { Agent, ToolResult } from './sim/agent.ts';
import type { SimEvent } from './sim/events.ts';
import { GameView, propSamples } from './view/GameView.ts';
import type { Fires } from './view/CampfireView.ts';
import { SECONDS_PER_GAME_DAY } from './sim/types.ts';
import { forecastTurns, weatherAt, type ForecastTurn, type WeatherNow } from './sim/weather.ts';
import { airAt, airForecast, dayAir, dayCurve } from './sim/warmth.ts';
import type { Chronicle, RecordSave } from './Chronicle.ts';
import { Session } from './Session.ts';
import { LiveMinds, livesMinds, type MindsDown } from './LiveMinds.ts';
import { PauseHold } from './PauseHold.ts';
import { StandInAgent } from './sim/standin.ts';
import { isAware } from './sim/senses.ts';
import { locale } from './ui/i18n/i18n.ts';
import { islandStock } from './sim/stock.ts';
import type { EntityId, Items } from './sim/types.ts';

// The island as a game (the page at `/`): the headless session hosted in the app, with its view and UI.
//
// The island as a game (the page at `/`; `?review` is the art-review scene instead): the game around its simulation runs headless in a session
// (Session.ts: the simulation of packages/game/sim, which runs the islanders' bodies, their needs and the
// places they act at; its record, Chronicle.ts; the agent in its slot: the islanders' real body and
// brain, asked through the development server, in a player's page, else the stand-in of plain rules,
// sim/standin.ts, as the `minds` URL option says (LiveMinds.ts); the leader's words; the save's
// contents), and the app hosts it here: GameView draws the islanders and the chest into the scene.
// The player's interface is 蜃光 (ui/GameUi.ts, docs/design/ui.md): the top row (day and time, pause and play,
// the weather and its forecast, the island's stock, the record), the cards, the islanders' marks, the
// speak bar, the build bar (which hands a building the simulation knows to the placement in the
// scene, Placement.ts) and the record (日志), whose history the session keeps. The debug panel's Game folder (GameDebug.ts) and
// the methods below, reached from the console as window.__PONLAI__.game, drive the rest. The
// simulation's clock sets the time of day; the app's sky follows it, so pausing the game stops the
// sky with it. The weather is the rules' (sim/weather.ts): each frame the app's weather shows the
// front under way at the simulation's time between its ticks (Weather `follow`), so a load, a pause
// or a jump shows what the rules hold, and the forecast (`forecast`, in game hours) and the air
// (`air`, `airForecast`, `dayAir`) read the rules. While the page holds a weather of its own (the
// `weather`, `wind` or `windDir` URL option, the debug panel's weather folder: the app's weather
// neither on auto nor led), the sky shows that and the rules run on beneath it. Waves, wind and
// rain keep real time. The player speaks to the islanders through `speak` (Session.speak:
// heard by them wherever they are, sim/chat.ts, and kept in the record; the islanders' minds answer
// them, the stand-in has none). When the minds cannot be asked (unreachable, or the server's
// spending limit) the game holds its pause until they can (`mindsDown`; LiveMinds.ts), apart from
// the pause the player wants (`setPaused`, `wantsPaused`; PauseHold.ts), and the interface says
// why. What happened reaches the interface as the simulation's
// events, which the session hands to whoever listens (`listen`, Session.listen; sim/events.ts),
// never by watching the state for changes.
//
// A frame: `update` advances the session (its ticks: Session.advance), shows its weather and
// returns the day clock's seconds the app steps the sky by; `render` draws the islanders, and the
// record notes the sky the weather then shows (Session.look). The sky shown is checked on a running
// page by tools/game/verify-game-sky.mjs: run it after a change to how the weather reaches it. The
// land's resources are drawn at the amounts the rules leave of them: at a simulation's install and
// after a frame whose ticks changed an amount (the rules' Resources `version`), the island's view is
// handed every amount not whole and the size of each tree growing back (GameContext
// `showResources`), so a gathered stone or a felled pine is gone from the scene, one grown back
// stands again, and a pine growing back stands at its size.
//
// URL options: hour (start hour, default 8), paused (start paused), load (resume the saved game),
// new (start a new game), autosave (on, off), dayLength (real seconds per game day at 1x),
// scriptedMinds (the dev server's islanders speak and think from a script); see
// docs/reference/url-options.md.
//
// Rules: under `?review` the app stays the art-review scene, unchanged. The game follows
// docs/design/game-design.md: nothing is built ahead of that design. The agent's
// tools are the four actions (sim/actions.ts). Thinking is asynchronous to the world: a mind is
// asked with the islander's perception, the simulation never waits for the answer, the
// body goes on with what it is doing meanwhile, and the answer's tool calls run on the body when it
// arrives; one mind at a time writes (sim/Sim.ts `wakeMinds`). The console may have a mind think
// with `think`, in its turn. Walking is the body's motor, reached by the `go` action (walkTo is
// the debug panel's). The save is the simulation's state and the record as JSON under a format
// number, in one slot (Session.save, save.ts, which says what is saved and how a save carries over
// to the next build). Where the app keeps it (`keepsSave`: not in an automated browser) the game resumes it at
// start and saves the player's game every few minutes (the player's setting; a crash loses at most that much play) while the page shows (only when something changed), and
// when the page is hidden or left; a save it cannot read, or one carried from an older format, is
// copied aside before the first save over it. The player's game is one resumed or begun by the player (`resumed`): the game behind
// the title before the player plays (a new game on the world the page loaded) is never saved. A
// world the address names (`seed`, `size`) other than the saved game's never saves over it, unless
// `new` asks for a new game there, which is saved at once. The debug panel and the console save, load and start over by hand anywhere. The ground
// comes from the world generator's own exports: the land (its walkable grid, sim/grid.ts, spans the
// land lattice's extent anchored to the world). What changes the drawn scene at once (a simulation
// installed at start or load, the pause, a placed blueprint or a resource's amount, the placement
// ring the pointer moves) raises one of the game's scene events (`gameEvent`, declared below with
// post/SceneEvents.ts), so the temporal anti-aliasing cuts its history or converges a paused frame
// again.
//
// The island is generated once, at load, and never changes in play (docs/design/game-design.md,
// The island): a new game and a load stand on the island the page loaded, and the save names that
// world (`world`), which the app generates again before it loads the save. A new world is a new
// page: the app's `newWorld` reloads into it (front/Front.ts).

export interface GameContext {
	params: GameSettingsQuery;
	/** the game's version (package.json), written into its saves */
	version: string;
	/** the world the page loaded, by name (its seed's text and its size) */
	world: WorldName;
	scene: THREE.Scene;
	camera: THREE.PerspectiveCamera;
	/** the canvas, for the debug panel's send-to-click */
	canvas: HTMLCanvasElement;
	/** the island's record (a save's, or made from the world as generated: sim/grid.ts
	 * `islandRecordOf`), which the rules stand on and the saves keep, and the version of the
	 * generator that made it (a save's `world.land`; this build's by default) */
	island: IslandRecord;
	islandVersion?: number;
	/** whether the game may write the slot (false on a world drawn without its plants, `plants=off`,
	 * whose record holds no resources: a save of it would keep an island without them) */
	saves?: boolean;
	/** the land and its grids (the island's), and the land's height (the world's height map) */
	land: LandLattice;
	grids: WorldGrids;
	height?: HeightFn;
	dayCycle: DayCycle;
	/** the app's weather: the sky the game shows, which shows the rules' weather (Weather `follow`) */
	weather: Weather;
	/** a skinned islander figure for a look index, with a body where the look takes one (Villagers.ts
	 * loadVillager), its pipelines compiled (GameView "First draws") */
	loadLook( look: number, body: Body ): Promise<Figure>;
	/** the colours of a look index, for a stand-in figure (GameView) */
	lookColours( look: number ): LookColours;
	/** what the pointer meets of the island's resources, and what the highlight draws for them (the
	 * island's world/ResourceHighlight.ts) */
	pointing: ResourcePointing;
	/** draws the island's resources at the units left of each by id, an id not listed whole, and each
	 * tree growing back at its size, an id not listed grown (the island's world/ResourceView.ts
	 * IslandResources `show`) */
	showResources?( left: Readonly<Record<string, number>>, size: Readonly<Record<string, number>> ): void;
	invalidateSunShadow(): void;
	/** where the campfires burn: the render pipeline's (view/CampfireView.ts) */
	fires: Fires;
	/** an opaque prop the game draws spans this box: the sun's shadow casters grow to hold it */
	holdOpaque( box: THREE.Box3 ): void;
	refreshEnvironment(): Promise<void>;
	/** compile the pipelines these objects will draw with (the scene's pass, the sun's shadow map) off the frame */
	compileDraws( objects: THREE.Object3D[] ): Promise<void>;
	/** the names the player gave the new game on the create page before the page reloaded into its
	 * world (the `new` URL option's game), as handed over: taken where they are names a new game
	 * takes (sim/Sim.ts `checkNames`), else the game's own */
	names: unknown;
	/** where the islanders' minds are asked (the development server's minds address, ending in a
	 * slash) and the page's network, for LiveMinds.ts */
	minds: { base: string; fetch: typeof globalThis.fetch };
	/** what the page is, as the app layer tells: an automated browser's (a capture, a check), the
	 * test mode's, a development build's (LiveMinds.ts `livesMinds`, its paid tier) */
	page: { automated: boolean; testMode: boolean; development: boolean };
}

/** The names the player gives a new game on the create page (sim/Sim.ts `checkNames`): what the
 * islanders call the player, the island, and each islander's, in order. They are the game's for
 * good: nothing changes them once it begins. */
export interface GameNames { player: string; island: string; cast: string[] }

// a new game's options beyond the hour, the bodies and the language: the names given
const named = ( names: GameNames | null ): Pick<NewGame, 'names' | 'cast'> => names ? { names: { player: names.player, island: names.island }, cast: names.cast } : {};

// names handed over through a reload, where they are names a new game of these bodies takes
function namesOf( given: unknown, count: number ): GameNames | null {

	const g = ( typeof given === 'object' && given !== null ? given : {} ) as Partial<GameNames>;
	if ( typeof g.player !== 'string' || typeof g.island !== 'string' || ! Array.isArray( g.cast ) || g.cast.length !== count || ! g.cast.every( ( x ) => typeof x === 'string' ) ) return null;
	const names = { player: g.player, island: g.island, cast: g.cast };
	return checkNames( names ) === null ? names : null;

}

// a stalled frame (a background tab, a debugger stop) resumes without running hours at once
// The game's scene events (post/SceneEvents.ts), and whether each cuts the temporal history: a
// simulation installed (start, load), its speed or pause, an order that changes what stands on the
// island (a placed blueprint, a resource's amount), and an overlay the player's input moves (the placement ring
// following the pointer, Placement.ts).
const gameEvent = declareSceneEvents( {
	'game begin': true,
	'game pause': false,
	'game order': false,
	'game input': false,
} );

const MAX_FRAME = 0.25;

export class Game {

	static async start( context: GameContext ): Promise<Game> {

		const game = new Game( context );
		// a new game starts at the app's hour (the `hour` URL option), on the island loaded
		const saved = resumesSave( context.params ) ? game.savedGame() : null;
		const sim = saved?.sim ?? newGame( game.session.island, { startHour: game.startHour, bodies: game.bodies, language: locale, ...named( context.params.has( 'new' ) ? namesOf( context.names, game.startingNames().length ) : null ) } );
		if ( context.params.has( 'paused' ) ) sim.paused = true;
		// `new` is the player's new game (the create page's, or the address's), saved over the slot at once
		const fresh = context.params.has( 'new' );
		game.resumed = saved !== null || fresh;
		await game.begin( sim, saved?.record );
		// (the dev server's islanders may speak and think from a script: ScriptedMinds.ts; inside the
		// build's switch, so a player's build drops the import and the script's lines)
		if ( import.meta.env.DEV && context.params.has( 'scriptedMinds' ) ) game.setAgent( new ( await import( './ScriptedMinds.ts' ) ).ScriptedMinds() );
		if ( fresh && game.keeps ) game.autosave();
		if ( game.keeps ) {

			// a page hidden (another tab, a minimised window, a phone's app switch) may never show again
			document.addEventListener( 'visibilitychange', () => {

				if ( document.visibilityState === 'hidden' ) game.autosave();

			} );
			addEventListener( 'pagehide', () => game.autosave() );

		}
		return game;

	}

	/** the game around the simulation, headless (Session.ts): the simulation, its record, the agent,
	 * the leader's words */
	readonly session: Session;
	/** the islanders' real body and brain, where they think with them (LiveMinds.ts: the `minds` URL
	 * option); null: the stand-in decides for them */
	readonly minds: LiveMinds | null;
	// the pause the player wants and the minds' hold (PauseHold.ts), over the simulation installed
	private pause: PauseHold | null = null;
	// the minds' hold before a simulation is installed
	private holding = false;
	private view: GameView | null = null;
	// the resources' amounts last handed to the island's view: the simulation's and their version
	private shownResources: { of: Sim[ 'resources' ]; version: number } | null = null;
	private readonly context: GameContext;
	private debug: { update(): void; reset(): void } | null = null;
	/** the player's interface (null until the first simulation is installed) */
	ui: GameUi | null = null;
	// the ticks the last frame ran
	private gameDt = 0;
	// frames rendered so far, and whether the props' pipelines are compiling (render)
	private framesDrawn = 0;
	private compiling = false;

	/** the player's settings besides the graphics (settings/PlayerSettings.ts): the standard ones until
	 * the app loads the stored */
	readonly settings = new PlayerSettings();
	/** whether the app keeps the save itself: resumes it at start and saves as the game runs (save.ts) */
	readonly keeps: boolean;
	/** whether the game is the player's: a saved game resumed, or one the player began since (the
	 * title's 继续, front/Front.ts); only the player's game is saved */
	resumed = false;
	// whether the app may write the slot: not while it holds a game of another world than the one
	// the address named (until the player starts a new game here), nor once a save is imported
	private mayWrite: boolean;
	// the save this page imported (importSave), which nothing on the page writes over: its next
	// load plays it
	private imported: string | null = null;
	/** when the game was last saved (ms since the epoch), by hand or by the app; null: not since the page loaded */
	savedAt: number | null = null;
	// why the last save was not written (null: it was, or none was tried)
	private failed: SaveFailure | null = null;
	// the hour a new game starts at: the app's (the `hour` URL option)
	private readonly startHour: number;
	// the next autosave (performance.now ms), the game as last saved (to skip a save of no change),
	// and whether the last one failed (said once, not every minute)
	private nextSave = 0;
	private lastSaved = '';
	// the slot's text when loading it failed: the slot then holds a save this build cannot read,
	// kept aside before a save over it as any other
	private unloadable: string | null = null;
	// the sexes and ages a new game's islanders start at instead of the simulation's three (the
	// `bodies` URL option, Ages.ts parseBodies)
	private readonly bodies: Body[];

	private constructor( context: GameContext ) {

		this.context = context;
		// (a dev server's page whose islanders speak from a script asks no model)
		this.minds = livesMinds( context.params, context.page ) && ! ( import.meta.env.DEV && context.params.has( 'scriptedMinds' ) ) ? new LiveMinds( { ...context.minds, paid: context.page.development, chosen: () => this.settings.choice( 'model' ), changed: ( down ) => this.mindsChanged( down ) } ) : null;
		this.session = new Session( { ...recordInput( context.island, context.land, context.grids, context.height ), world: context.world, island: context.island, version: context.islandVersion }, this.minds?.brain ?? new StandInAgent() );
		// (a talk that ran to the most lines it may have: for whoever develops the game, sim/talk.ts)
		if ( context.page.development ) this.listen( ( e ) => e.kind === 'parted' && e.how === 'most' && console.warn( `A talk of ${ e.of.join( ', ' ) } was ended after ${ e.lines } lines` ) );
		this.keeps = keepsSave( context.params );
		const slot = this.slotOf( readSlot() );
		this.mayWrite = ( context.saves ?? true ) && ( context.params.has( 'new' ) || slot.kind !== 'readable' || playsOn( slot.save, context.world, context.island ) );
		this.startHour = context.dayCycle.hour;
		this.bodies = parseBodies( context.params.get( 'bodies' ) );

	}

	/** The simulation installed (Session.sim). */
	get sim(): Sim {

		return this.session.sim;

	}

	/** The island's record (日志): what happened since the simulation was installed (Chronicle.ts). */
	get record(): Chronicle {

		return this.session.record;

	}

	/** A new islander near the island's middle (the debug panel's population bump); returns its id. */
	addIslander(): EntityId {

		const id = this.sim.addIslander();
		gameEvent( 'game order' );
		return id;

	}

	/** The world the page loaded, by name. */
	get world(): WorldName {

		return this.context.world;

	}

	/** The saved game as a file to keep or take to another browser (save.ts `exportName`): the game
	 * played saved first where the page may write the slot, so the file holds it and its island;
	 * null with why where the slot holds no save this build reads, or one without its island (from
	 * before the island was saved: the next save writes it in). */
	exportSave(): { name: string; text: string } | { why: string } {

		if ( this.resumed && this.mayWrite ) this.save();
		const text = readSlot(), slot = this.slotOf( text );
		if ( slot.kind !== 'readable' ) return { why: slot.kind === 'empty' ? 'No saved game' : `The saved game cannot be read here (${ slot.why })` };
		if ( ! slot.save.world.island ) return { why: 'The saved game holds no island yet: play it once, and it is saved with it' };
		return { name: exportName( slot.save ), text: text! };

	}

	/** A save read from a file put in the slot, for the next load to resume (it is never this page's
	 * game: the page saves no more over it); the slot's save is kept aside first (save.ts
	 * REPLACED_KEY). Says what happened. */
	importSave( text: string ): string {

		if ( text.length > IMPORT_LIMIT ) return 'Not a saved game: the file is too large';
		const slot = this.slotOf( text );
		if ( slot.kind !== 'readable' ) return `Not a saved game this build can read (${ slot.kind === 'empty' ? 'empty' : slot.why })`;
		// (the slot's save is kept, not one this page imported before: that one came from a file;
		// nothing is written unless it is)
		const old = readSlot();
		const done = writeSlot( slotStorage(), text, old !== null && old !== this.imported ? { key: REPLACED_KEY, text: old } : null, { asideFirst: true } );
		if ( ! done.saved ) return done.why === 'full' ? 'Could not import: the browser\'s storage is full' : 'Could not import: this browser does not allow storage here';
		this.mayWrite = false;
		this.imported = text;
		return `Imported ${ slot.save.world.seed } (${ slot.save.world.size }): open the game without a seed or size in the address to play it`;

	}

	/** What the save slot holds now (save.ts inspectSave): the title and the create page say so. */
	slot(): SlotState {

		return this.slotOf( readSlot() );

	}

	// what a slot's text holds to this game: its kinds of thing known, and a save it failed to load
	// unreadable
	private slotOf( json: string | null ): SlotState {

		return json !== null && json === this.unloadable ? { kind: 'unreadable', why: 'broken' } : inspectSave( json, { knows: knowsThing } );

	}

	/** The saved game on the world shown, or null when there is none, it cannot be read or it is of
	 * another world. */
	private savedGame(): { sim: Sim; record: RecordSave } | null {

		const json = readSlot();
		if ( json === null ) return null;
		try {

			return this.session.read( json );

		} catch ( error ) {

			console.error( 'Could not load the saved game', error );
			this.unloadable = json;
			return null;

		}

	}

	/** Install a simulation (and its record, for a saved game) in the session (Session.install: its
	 * agent, the record, its events so far), a fresh view, and the day clock set to its hour at
	 * once. */
	private async begin( sim: Sim, record?: RecordSave ): Promise<void> {

		const c = this.context;
		// (while the minds are down, a game loaded or begun waits too, as the player set it)
		if ( this.pause ) this.pause.install( sim );
		else {

			this.pause = new PauseHold( sim );
			this.pause.hold( this.holding );

		}
		this.minds?.forget();
		this.session.install( sim, record );
		this.showResources();
		this.view?.dispose();
		this.view = new GameView( { sim, scene: c.scene, camera: c.camera, invalidateSunShadow: c.invalidateSunShadow, holdOpaque: c.holdOpaque, fires: c.fires, loadLook: c.loadLook, lookColours: c.lookColours,
			body: ( v ) => ( { sex: v.sex, age: sim.age( v ) } ),
			ticksPerSecond: () => SECONDS_PER_GAME_DAY / c.dayCycle.dayLength } );
		this.lastSaved = '';
		// eslint-disable-next-line ponlai/scene-clock -- the autosave's interval: when a save is written, not what it holds
		this.nextSave = performance.now() + this.settings.number( 'autosave' ) * 60000;
		gameEvent( 'game begin' );
		this.debug?.reset();
		if ( this.ui ) this.ui.reset();
		else this.ui = new GameUi( this, { canvas: c.canvas, camera: c.camera, scene: c.scene, sceneEvent: gameEvent, pointing: c.pointing } );
		// the simulation owns the time of day; the day clock only follows it
		c.dayCycle.paused = false;
		const before = c.dayCycle.hour;
		c.dayCycle.setHour( sim.hour() );
		c.invalidateSunShadow();
		const sky = c.weather.snapshot();
		this.showWeather();
		// at start the app has just lit the sky for this hour and weather
		if ( c.dayCycle.hour !== before || JSON.stringify( c.weather.snapshot() ) !== JSON.stringify( sky ) ) await c.refreshEnvironment();

	}

	/** Advance the session by a frame (Session.advance: the simulation) and show its weather;
	 * returns the day clock's seconds to advance the sky by. */
	update( rawDt: number ): number {

		const secondsPerDay = this.context.dayCycle.dayLength;
		this.gameDt = this.session.advance( Math.min( Math.max( rawDt, 0 ), MAX_FRAME ), secondsPerDay );
		this.showWeather();
		this.showResources();
		return this.gameDt * secondsPerDay / SECONDS_PER_GAME_DAY;

	}

	// the island's resources drawn at the rules' amounts, when they changed (the header)
	private showResources(): void {

		const r = this.sim.resources, shown = this.shownResources;
		if ( shown && shown.of === r && shown.version === r.version ) return;
		this.shownResources = { of: r, version: r.version };
		// (the view raises its own scene event and draws the shadows again when what stands changed)
		this.context.showResources?.( r.leftAll(), r.sizeAll() );

	}

	// the app's weather shows the rules' at the simulation's time between its ticks, unless the page
	// holds one of its own (the header)
	private showWeather(): void {

		const w = this.context.weather;
		if ( ! w.auto && ! w.followed ) return;
		const now = this.weatherNow();
		w.follow( now.from, now.fromWind, now.to, now.toWind, now.progress );

	}

	/** The islanders drawn, which part the meadow (world/Trample.ts). */
	walkers(): readonly TrampleWalker[] {

		return this.view?.walkers() ?? [];

	}

	/** The time of day to draw: the simulation's hour, between its ticks. */
	hour(): number {

		return this.sim.hour() + this.sim.alpha / 3600;

	}

	/** After the scene's own updates: the islanders, the record's look at the frame with the sky now
	 * shown, the HUD and the debug panel. */
	render( rawDt: number ): void {

		// (the figures' clock is the game's: a stalled frame runs no more of it than the rules do)
		this.view?.update( Math.min( Math.max( rawDt, 0 ), MAX_FRAME ) );
		// Once a frame has drawn the scene, what can first show mid-game builds its pipelines, off
		// the frame, rather than in the frame it appears in (GameView "First draws"). Not sooner:
		// compiled during startup, the chest's main pass did not match the draw it was for (its
		// pipeline was built again when it appeared), and the sun's map is built by the first frame.
		if ( ! this.compiling && ++ this.framesDrawn > 1 ) {

			this.compiling = true;
			const props = propSamples();
			this.context.compileDraws( [ ...props, ...this.ui!.samples() ] ).then( () => this.ui!.focus.compile( props ) )
				.catch( ( error: unknown ) => console.error( 'Could not compile the game\'s props', error ) );

		}
		this.session.look();
		this.ui?.update();
		this.debug?.update();
		// eslint-disable-next-line ponlai/scene-clock -- the autosave's interval: when a save is written, not what it holds
		if ( this.keeps && performance.now() >= this.nextSave ) this.autosave();

	}

	togglePause(): void {

		this.setPaused( ! this.wantsPaused );

	}

	/** Pauses or resumes the game: while the minds are down it stays paused, and goes on as last set
	 * once they are back (LiveMinds.ts, PauseHold.ts). */
	setPaused( paused: boolean ): void {

		this.pause!.want( paused );
		gameEvent( 'game pause' );

	}

	/** The pause the player wants, which the game keeps once the minds are back: what a menu or the
	 * record reads to put the player's pause back, never the simulation's own `paused`. */
	get wantsPaused(): boolean {

		return this.pause?.wanted ?? this.sim.paused;

	}

	/** Why the islanders' minds cannot be asked now (LiveMinds.ts), or null: while not, the game holds
	 * its pause, and the interface says why. */
	get mindsDown(): MindsDown | null {

		return this.minds?.down ?? null;

	}

	// the minds went down (the game held paused), came back (it goes on as the player last set it),
	// or are down for another reason
	private mindsChanged( down: MindsDown | null ): void {

		this.holding = down !== null;
		this.pause?.hold( this.holding );
		gameEvent( 'game pause' );

	}

	/** Saves the game and its record; says whether it was saved. Storage can be off (private
	 * windows, blocked site data) or full, and then the game goes on unsaved instead of throwing. */
	save(): string {

		if ( this.imported !== null ) return 'Not saved: an imported game waits in the slot, reload to play it';
		// what happened since the frame's look goes in too (the panel's click comes between frames)
		return this.write( this.session.save( this.context.version ) );

	}

	// the slot written with a save's JSON; says whether it was
	private write( json: string ): string {

		// a save this build cannot read, or one carried from an older format, is kept aside as it was
		// read, never lost unseen (save.ts backupKey, the slot's one backup, let go before the save
		// is: `writeSlot`); the slot as this page last wrote it is neither, and is not read again (a
		// save holds its island: up to some 0.9 million characters to check)
		const old = readSlot(), key = old === null || old === this.lastSaved ? null : backupKey( this.slotOf( old ) );
		const done = writeSlot( slotStorage(), json, key === null ? null : { key, text: old! } );
		if ( ! done.saved ) {

			if ( this.failed === null ) console.error( `Could not save the game (${ done.why })` );
			this.failed = done.why;
			return done.why === 'full' ? 'Could not save: the browser\'s storage is full' : 'Could not save: this browser does not allow storage here';

		}
		if ( key !== null ) console.warn( done.kept === null ? `The saved game was not kept as ${ key }: no room beside this save` : `The saved game was kept as ${ key } before this save over it` );
		// eslint-disable-next-line ponlai/scene-clock -- the save's time stamp, shown to the player; play does not read it
		this.savedAt = Date.now();
		this.lastSaved = json;
		this.failed = null;
		return 'Saved';

	}

	/** How the game's saving stands, for the interface to say: when it was last saved (ms since the
	 * epoch; null: not since the page loaded) and why the last save, the app's own or by hand, was
	 * not written (null: it was, or none was tried): the storage full, or refused. */
	get saveState(): { savedAt: number | null; failed: SaveFailure | null } {

		return { savedAt: this.savedAt, failed: this.failed };

	}

	/** The app's own save of the player's game, as the game runs and as the page is hidden or left:
	 * skipped when nothing changed since the last, and for a game the player has not taken up. */
	autosave(): void {

		// eslint-disable-next-line ponlai/scene-clock -- the autosave's interval: when a save is written, not what it holds
		this.nextSave = performance.now() + this.settings.number( 'autosave' ) * 60000;
		if ( ! this.resumed || ! this.mayWrite ) return;
		// the same game saves to the same text (save.ts)
		const json = this.session.save( this.context.version );
		if ( json !== this.lastSaved ) this.write( json );

	}

	/** Resume the saved game; says whether it was loaded. */
	async load(): Promise<string> {

		const saved = this.savedGame();
		if ( ! saved ) return 'No saved game was loaded';
		await this.begin( saved.sim, saved.record );
		this.resumed = true;
		return 'Loaded';

	}

	/** The player's new game on the island shown, at the app's start hour, with the names the player
	 * gave it (the create page's; none: the game's own); where the app keeps the save it replaces the
	 * saved game at once. */
	async startOver( names: GameNames | null = null ): Promise<string> {

		await this.begin( newGame( this.session.island, { startHour: this.startHour, bodies: this.bodies, language: locale, ...named( names ) } ) );
		this.resumed = true;
		this.mayWrite = ( this.context.saves ?? true ) && this.imported === null;
		if ( this.keeps ) this.autosave();
		return this.keeps ? 'New game, saved over the old one' : 'New game';

	}

	/** The names a new game's islanders have unless the player writes others (the create page's). */
	startingNames(): string[] {

		return startingNames( { bodies: this.bodies, language: locale } );

	}

	/** Whether an islander is asleep (sim/senses.ts `isAware`): words to them go unheard. */
	asleep( id: EntityId ): boolean {

		return this.session.talkStatus().asleep.includes( id );

	}

	/** The agent that decides for the islanders (sim/agent.ts Agent; null: none), kept across a load
	 * (Session.setAgent). */
	setAgent( agent: Agent | null ): void {

		this.session.setAgent( agent );

	}

	/** Have an islander's mind think (the console): it waits for its turn to write as when its body
	 * chose to (Sim.ts `callMind`), so one mind at a time writes still; false for no mind to ask or
	 * one asleep. */
	think( villager: EntityId ): boolean {

		const v = this.sim.villager( villager );
		if ( ! v || ! this.sim.agent?.think || ! isAware( v ) ) return false;
		this.sim.callMind( v, 'think' );
		this.sim.wakeMinds();
		return true;

	}

	/** Walk an islander's body to a point of the ground (world metres): null when it sets off, else why not. */
	walkTo( villager: EntityId, x: number, z: number ): string | null {

		return this.sim.walkTo( villager, { x, z } );

	}

	/** Place a building of a kind (sim/registry.ts BuildingDef: today's chest in sim/content/chest.ts) at a point of the ground (world metres): null when it stands there, else why not. */
	placeBlueprint( kind: string, x: number, z: number ): string | null {

		const refusal = this.session.place( kind, x, z );
		if ( refusal === null ) gameEvent( 'game order' );
		return refusal;

	}

	/** Mark a resource of the land (by its id) to be taken by a way of taking (Session.mark): null
	 * when marked, else why not. The mark stands over it in the interface (ui/Marks.ts), which is DOM:
	 * the scene drawn does not change, so it is no scene event. */
	mark( place: string, action?: string ): string | null {

		return this.session.mark( place, action );

	}

	/** Clear a resource's mark for a way of taking (every way, when none is named: Session.unmark):
	 * null when cleared, else why not. */
	unmark( place: string, action?: string ): string | null {

		return this.session.unmark( place, action );

	}

	/** The rules' weather now, between ticks too (sim/weather.ts): the sky and wind the front under
	 * way left and those it moves to, how far along it is (0..1; 1 at rest), and the sky shown (the
	 * nearer of the two). */
	weatherNow(): WeatherNow {

		const { weather, clock } = this.sim.state.systems;
		return weatherAt( weather, clock.tick + this.sim.alpha );

	}

	/** The weather's turns over the next `hours` game hours, the rules' weather read ahead
	 * (sim/weather.ts `forecastTurns`): each front's start and length in game hours from now (the
	 * front under way first, its start negative), the skies it moves between and the wind it brings. */
	forecast( hours: number ): ForecastTurn[] {

		const { weather, clock } = this.sim.state.systems;
		return forecastTurns( weather, clock.tick, hours );

	}

	/** The air's temperature now (°C; sim/warmth.ts `airAt`: the island's, the same everywhere). */
	air(): number {

		return airAt( this.sim, { x: 0, z: 0 } );

	}

	/** The air over the next `hours` game hours, every `every` hours (sim/warmth.ts `airForecast`). */
	airForecast( hours: number, every = 1 ): { at: number; air: number }[] {

		return airForecast( this.sim, hours, every );

	}

	/** A day's coldest and warmest air and their hours, today's or one the forecast reaches
	 * (sim/warmth.ts `dayAir`; days counted from 0). */
	dayAir( day: number ): ReturnType<typeof dayAir> {

		return dayAir( this.sim, day );

	}
	/** A day's air at every `every` game hours of it (sim/warmth.ts `dayCurve`). */
	dayCurve( day: number, every = 0.5 ): ReturnType<typeof dayCurve> {

		return dayCurve( this.sim, day, every );

	}


	/** What lies on the island for anyone to fetch, by kind: its stores and its piles (sim/stock.ts islandStock). */
	stock(): Items {

		return islandStock( this.sim.state );

	}

	/** The player speaks: words to one or more islanders (their ids; none named is everyone) or to
	 * everyone (Session.speak, sim/chat.ts). Null when held to be said, else why not. */
	speak( words: string, to: EntityId[] | 'all' ): string | null {

		return this.session.speak( words, to );

	}

	/** The speak bar says the player is writing words, or stopped (Session.typing). */
	typing( on: boolean ): void {

		this.session.typing( on );

	}

	/** Hear the simulation's events, in order (Session.listen); returns the call that stops it. */
	listen( listener: ( event: SimEvent ) => void ): () => void {

		return this.session.listen( listener );

	}

	/** Tool calls for an islander, `[ { tool, args } ]` (sim/agent.ts TOOLS: the
	 * console's), through the entrance an agent's answer takes (Session.act): each call's result. */
	act( id: EntityId, calls: unknown ): ToolResult[] {

		return this.session.act( id, calls );

	}

	/** An islander says words to everyone beside it (its mind's `say`, through the entrance an
	 * agent's calls take: the debug panel's and the console's). Null when said, else why not. */
	say( id: EntityId, words: string ): string | null {

		const [ result ] = this.session.act( id, [ { tool: 'speak', args: { to: 'all', words } } ] );
		return result.ok ? null : result.reason;

	}

	/** Set an islander's need by hand (the debug panel's: to see the interface's ramps and alerts). */
	setNeed( id: EntityId, need: string, value: number ): void {

		this.sim.setNeed( id, need, value );

	}

	/** Where an islander stands as drawn (its feet, world metres), into `out`; false while not drawn. */
	anchor( id: EntityId, out: THREE.Vector3 ): boolean {

		return this.view?.anchor( id, out ) ?? false;

	}

	/** The top of an islander's head as drawn, wherever its pose puts it, into `out`; false while not drawn. */
	crown( id: EntityId, out: THREE.Vector3 ): boolean {

		return this.view?.crown( id, out ) ?? false;

	}

	/** An islander's height as drawn (m, feet to crown), which the interface's marks are sized by. */
	figureHeight( id: EntityId ): number {

		return this.view?.figureHeight( id ) ?? FIGURE_HEIGHT;

	}

	/** Whether every islander shows on screen and the interface's fonts are in: the app keeps its
	 * loading screen until then. */
	ready(): boolean {

		return ( this.view?.ready ?? false ) && ( this.ui?.ready ?? false );

	}

	/** An islander's or a building's root as drawn (GameView), which the highlight copies; null
	 * while nothing is drawn for it. */
	drawn( id: EntityId ): THREE.Object3D | null {

		return this.view?.drawn( id ) ?? null;

	}

	/** The Game folder in the scene's debug panel (H). */
	async addDebugFolder( gui: GUI ): Promise<void> {

		const { GameDebug } = await import( './GameDebug.ts' );
		this.debug = new GameDebug( this, gui, this.context.camera, this.context.canvas );

	}

}
