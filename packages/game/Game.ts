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
// The game itself runs in the session (Session.ts); this adds the view, the player's interface
// (ui/GameUi.ts), the scene events and the autosave. The console reaches the methods below as
// window.__PONLAI__.game.
//
// - The simulation's clock sets the time of day and the app's sky follows it, so pausing the game
//   stops the sky with it. Waves, wind and rain keep real time. After a change to how the weather
//   reaches the sky, run tools/game/verify-game-sky.mjs.
// - What happened reaches the interface as the simulation's events (`listen`), never by watching
//   the state for changes.
// - What changes the drawn scene at once raises one of the game's scene events (`gameEvent`), so
//   the temporal anti-aliasing cuts its history or converges a paused frame again.
// - The island is generated once, at load, and never changes in play: a new game and a load stand
//   on the island the page loaded. A new world is a new page: the app's `newWorld` reloads into it
//   (front/Front.ts).
// - Where the app keeps the save (`keepsSave`) a world the address names (`seed`, `size`) other
//   than the saved game's never saves over it, unless `new` asks for a new game there.

export interface GameContext {
	params: GameSettingsQuery;
	/** package.json's, written into its saves */
	version: string;
	world: WorldName;
	scene: THREE.Scene;
	camera: THREE.PerspectiveCamera;
	canvas: HTMLCanvasElement;
	/** the island's record (a save's, or made from the world as generated: sim/grid.ts
	 * `islandRecordOf`), and the version of the generator that made it (a save's `world.land`; this
	 * build's by default) */
	island: IslandRecord;
	islandVersion?: number;
	/** whether the game may write the slot (false on a world drawn without its plants,
	 * `plants=off`, whose record holds no resources: a save of it would keep an island without
	 * them) */
	saves?: boolean;
	/** the world's height map */
	land: LandLattice;
	grids: WorldGrids;
	height?: HeightFn;
	dayCycle: DayCycle;
	/** the sky the game shows, which shows the rules' weather (Weather `follow`) */
	weather: Weather;
	/** a skinned islander figure for a look index, with a body where the look takes one, its
	 * pipelines compiled (GameView "First draws") */
	loadLook( look: number, body: Body ): Promise<Figure>;
	/** for a stand-in figure (GameView) */
	lookColours( look: number ): LookColours;
	/** what the pointer meets of the island's resources, and what the highlight draws for them */
	pointing: ResourcePointing;
	/** draws the island's resources at the units left of each by id, an id not listed whole, and
	 * each tree growing back at its size, an id not listed grown */
	showResources?( left: Readonly<Record<string, number>>, size: Readonly<Record<string, number>> ): void;
	invalidateSunShadow(): void;
	/** where the campfires burn */
	fires: Fires;
	/** an opaque prop the game draws spans this box: the sun's shadow casters grow to hold it */
	holdOpaque( box: THREE.Box3 ): void;
	refreshEnvironment(): Promise<void>;
	compileDraws( objects: THREE.Object3D[] ): Promise<void>;
	/** the names the player gave the new game on the create page before the page reloaded into its
	 * world, as handed over: taken where they are names a new game takes, else the game's own */
	names: unknown;
	/** the development server's minds address, ending in a slash, and the page's network */
	minds: { base: string; fetch: typeof globalThis.fetch };
	/** as the app layer tells */
	page: { automated: boolean; testMode: boolean; development: boolean };
}

/** The names the player gives a new game on the create page: what the islanders call the player,
 * the island, and each islander's, in order. They are the game's for good. */
export interface GameNames { player: string; island: string; cast: string[] }

const named = ( names: GameNames | null ): Pick<NewGame, 'names' | 'cast'> => names ? { names: { player: names.player, island: names.island }, cast: names.cast } : {};

// names handed over through a reload, or null where a new game of these bodies does not take them
function namesOf( given: unknown, count: number ): GameNames | null {

	const g = ( typeof given === 'object' && given !== null ? given : {} ) as Partial<GameNames>;
	if ( typeof g.player !== 'string' || typeof g.island !== 'string' || ! Array.isArray( g.cast ) || g.cast.length !== count || ! g.cast.every( ( x ) => typeof x === 'string' ) ) return null;
	const names = { player: g.player, island: g.island, cast: g.cast };
	return checkNames( names ) === null ? names : null;

}

// Whether each scene event cuts the temporal history.
const gameEvent = declareSceneEvents( {
	'game begin': true,
	'game pause': false,
	'game order': false,
	'game input': false,
} );

// s: a stalled frame (a background tab, a debugger stop) resumes without running hours at once
const MAX_FRAME = 0.25;

export class Game {

	static async start( context: GameContext ): Promise<Game> {

		const game = new Game( context );
		const saved = resumesSave( context.params ) ? game.savedGame() : null;
		const sim = saved?.sim ?? newGame( game.session.island, { startHour: game.startHour, bodies: game.bodies, language: locale, ...named( context.params.has( 'new' ) ? namesOf( context.names, game.startingNames().length ) : null ) } );
		if ( context.params.has( 'paused' ) ) sim.paused = true;
		// `new` is the player's new game, saved over the slot at once
		const fresh = context.params.has( 'new' );
		game.resumed = saved !== null || fresh;
		await game.begin( sim, saved?.record );
		// inside the build's switch, so a player's build drops the import and the script's lines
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

	readonly session: Session;
	/** null: the stand-in decides for the islanders */
	readonly minds: LiveMinds | null;
	// over the simulation installed
	private pause: PauseHold | null = null;
	// the minds' hold before a simulation is installed
	private holding = false;
	private view: GameView | null = null;
	private shownResources: { of: Sim[ 'resources' ]; version: number } | null = null;
	private readonly context: GameContext;
	private debug: { update(): void; reset(): void } | null = null;
	/** null until the first simulation is installed */
	ui: GameUi | null = null;
	// the ticks the last frame ran
	private gameDt = 0;
	// frames rendered so far, and whether the props' pipelines are compiling
	private framesDrawn = 0;
	private compiling = false;

	readonly settings = new PlayerSettings();
	readonly keeps: boolean;
	/** whether the game is the player's: a saved game resumed, or one the player began since; the
	 * game behind the title before that is never saved */
	resumed = false;
	// whether the app may write the slot: not while it holds a game of another world than the one
	// the address named (until the player starts a new game here), nor once a save is imported
	private mayWrite: boolean;
	// the save this page imported, which nothing on the page writes over: its next load plays it
	private imported: string | null = null;
	/** ms since the epoch, by hand or by the app; null: not since the page loaded */
	savedAt: number | null = null;
	// null: the last save was written, or none was tried
	private failed: SaveFailure | null = null;
	// the `hour` URL option
	private readonly startHour: number;
	// the next autosave (performance.now ms), and the game as last saved (to skip a save of no
	// change)
	private nextSave = 0;
	private lastSaved = '';
	// the slot's text when loading it failed: the slot then holds a save this build cannot read,
	// kept aside before a save over it as any other
	private unloadable: string | null = null;
	// the `bodies` URL option
	private readonly bodies: Body[];

	private constructor( context: GameContext ) {

		this.context = context;
		// a dev server's page whose islanders speak from a script asks no model
		this.minds = livesMinds( context.params, context.page ) && ! ( import.meta.env.DEV && context.params.has( 'scriptedMinds' ) ) ? new LiveMinds( { ...context.minds, paid: context.page.development, chosen: () => this.settings.choice( 'model' ), changed: ( down ) => this.mindsChanged( down ) } ) : null;
		this.session = new Session( { ...recordInput( context.island, context.land, context.grids, context.height ), world: context.world, island: context.island, version: context.islandVersion }, this.minds?.brain ?? new StandInAgent() );
		// a talk that ran to the most lines it may have (sim/talk.ts): for whoever develops the
		// game
		if ( context.page.development ) this.listen( ( e ) => e.kind === 'parted' && e.how === 'most' && console.warn( `A talk of ${ e.of.join( ', ' ) } was ended after ${ e.lines } lines` ) );
		this.keeps = keepsSave( context.params );
		const slot = this.slotOf( readSlot() );
		this.mayWrite = ( context.saves ?? true ) && ( context.params.has( 'new' ) || slot.kind !== 'readable' || playsOn( slot.save, context.world, context.island ) );
		this.startHour = context.dayCycle.hour;
		this.bodies = parseBodies( context.params.get( 'bodies' ) );

	}

	get sim(): Sim {

		return this.session.sim;

	}

	get record(): Chronicle {

		return this.session.record;

	}

	/** Near the game's start (the debug panel's population bump). */
	addIslander(): EntityId {

		const id = this.sim.addIslander();
		gameEvent( 'game order' );
		return id;

	}

	get world(): WorldName {

		return this.context.world;

	}

	/** The saved game as a file: the game played saved first where the page may write the slot, so
	 * the file holds it and its island; why not, where the slot holds no save this build reads, or
	 * one without its island (from before the island was saved: the next save writes it in). */
	exportSave(): { name: string; text: string } | { why: string } {

		if ( this.resumed && this.mayWrite ) this.save();
		const text = readSlot(), slot = this.slotOf( text );
		if ( slot.kind !== 'readable' ) return { why: slot.kind === 'empty' ? 'No saved game' : `The saved game cannot be read here (${ slot.why })` };
		if ( ! slot.save.world.island ) return { why: 'The saved game holds no island yet: play it once, and it is saved with it' };
		return { name: exportName( slot.save ), text: text! };

	}

	/** A save read from a file put in the slot, for the next load to resume (never this page's
	 * game: the page saves no more over it). Says what happened. */
	importSave( text: string ): string {

		if ( text.length > IMPORT_LIMIT ) return 'Not a saved game: the file is too large';
		const slot = this.slotOf( text );
		if ( slot.kind !== 'readable' ) return `Not a saved game this build can read (${ slot.kind === 'empty' ? 'empty' : slot.why })`;
		// the slot's save is kept, not one this page imported before: that one came from a file
		const old = readSlot();
		const done = writeSlot( slotStorage(), text, old !== null && old !== this.imported ? { key: REPLACED_KEY, text: old } : null, { asideFirst: true } );
		if ( ! done.saved ) return done.why === 'full' ? 'Could not import: the browser\'s storage is full' : 'Could not import: this browser does not allow storage here';
		this.mayWrite = false;
		this.imported = text;
		return `Imported ${ slot.save.world.seed } (${ slot.save.world.size }): open the game without a seed or size in the address to play it`;

	}

	/** Said by the title and the create page. */
	slot(): SlotState {

		return this.slotOf( readSlot() );

	}

	// its kinds of thing known, and a save it failed to load unreadable
	private slotOf( json: string | null ): SlotState {

		return json !== null && json === this.unloadable ? { kind: 'unreadable', why: 'broken' } : inspectSave( json, { knows: knowsThing } );

	}

	/** Null when there is none, it cannot be read or it is of another world. */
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

	/** Install a simulation (and its record, for a saved game), with a fresh view and the day clock
	 * set to its hour. */
	private async begin( sim: Sim, record?: RecordSave ): Promise<void> {

		const c = this.context;
		// while the minds are down, a game loaded or begun waits too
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

	/** Advance the session by a frame; returns the day clock's seconds to advance the sky by. */
	update( rawDt: number ): number {

		const secondsPerDay = this.context.dayCycle.dayLength;
		this.gameDt = this.session.advance( Math.min( Math.max( rawDt, 0 ), MAX_FRAME ), secondsPerDay );
		this.showWeather();
		this.showResources();
		return this.gameDt * secondsPerDay / SECONDS_PER_GAME_DAY;

	}

	// the island's resources drawn at the rules' amounts, when they changed
	private showResources(): void {

		const r = this.sim.resources, shown = this.shownResources;
		if ( shown && shown.of === r && shown.version === r.version ) return;
		this.shownResources = { of: r, version: r.version };
		// the view raises its own scene event and draws the shadows again when what stands changed
		this.context.showResources?.( r.leftAll(), r.sizeAll() );

	}

	// the app's weather shows the rules' at the simulation's time between its ticks, so a load, a
	// pause or a jump shows what the rules hold; not while the page holds one of its own (the
	// `weather`, `wind` or `windDir` URL option, the debug panel's weather folder), beneath which
	// the rules run on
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

	/** The simulation's hour, between its ticks. */
	hour(): number {

		return this.sim.hour() + this.sim.alpha / 3600;

	}

	/** After the scene's own updates. */
	render( rawDt: number ): void {

		// the figures' clock is the game's: a stalled frame runs no more of it than the rules do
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

	/** While the minds are down the game stays paused, and goes on as last set once they are
	 * back. */
	setPaused( paused: boolean ): void {

		this.pause!.want( paused );
		gameEvent( 'game pause' );

	}

	/** What a menu or the record reads to put the player's pause back, never the simulation's own
	 * `paused`, which the minds' hold makes true. */
	get wantsPaused(): boolean {

		return this.pause?.wanted ?? this.sim.paused;

	}

	/** Null while they can be asked. */
	get mindsDown(): MindsDown | null {

		return this.minds?.down ?? null;

	}

	// the minds went down, came back up, or are down for another reason
	private mindsChanged( down: MindsDown | null ): void {

		this.holding = down !== null;
		this.pause?.hold( this.holding );
		gameEvent( 'game pause' );

	}

	/** Storage can be off (private windows, blocked site data) or full, and then the game goes on
	 * unsaved instead of throwing. Says whether it was saved. */
	save(): string {

		if ( this.imported !== null ) return 'Not saved: an imported game waits in the slot, reload to play it';
		// what happened since the frame's look goes in too: the panel's click comes between frames
		return this.write( this.session.save( this.context.version ) );

	}

	private write( json: string ): string {

		// a save this build cannot read, or one carried from an older format, is kept aside as it
		// was read (save.ts `backupKey`); the slot as this page last wrote it is neither, and is
		// not read again (a save holds its island: up to some 0.9 million characters to check)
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

	/** For the interface: when the game was last saved (ms since the epoch; null: not since the
	 * page loaded) and why the last save was not written (null: it was, or none was tried). */
	get saveState(): { savedAt: number | null; failed: SaveFailure | null } {

		return { savedAt: this.savedAt, failed: this.failed };

	}

	/** As the game runs and as the page is hidden or left: skipped when nothing changed since the
	 * last, and for a game the player has not taken up. */
	autosave(): void {

		// eslint-disable-next-line ponlai/scene-clock -- the autosave's interval: when a save is written, not what it holds
		this.nextSave = performance.now() + this.settings.number( 'autosave' ) * 60000;
		if ( ! this.resumed || ! this.mayWrite ) return;
		// the same game saves to the same text (save.ts)
		const json = this.session.save( this.context.version );
		if ( json !== this.lastSaved ) this.write( json );

	}

	/** Says whether it was loaded. */
	async load(): Promise<string> {

		const saved = this.savedGame();
		if ( ! saved ) return 'No saved game was loaded';
		await this.begin( saved.sim, saved.record );
		this.resumed = true;
		return 'Loaded';

	}

	/** The player's new game on the island shown, at the app's start hour; where the app keeps the
	 * save it replaces the saved game at once. */
	async startOver( names: GameNames | null = null ): Promise<string> {

		await this.begin( newGame( this.session.island, { startHour: this.startHour, bodies: this.bodies, language: locale, ...named( names ) } ) );
		this.resumed = true;
		this.mayWrite = ( this.context.saves ?? true ) && this.imported === null;
		if ( this.keeps ) this.autosave();
		return this.keeps ? 'New game, saved over the old one' : 'New game';

	}

	/** The names a new game's islanders have unless the player writes others. */
	startingNames(): string[] {

		return startingNames( { bodies: this.bodies, language: locale } );

	}

	/** Words to them go unheard. */
	asleep( id: EntityId ): boolean {

		return this.session.talkStatus().asleep.includes( id );

	}

	/** Kept across a load; null: none decides. */
	setAgent( agent: Agent | null ): void {

		this.session.setAgent( agent );

	}

	/** Have an islander's mind think (the console): it waits for its turn as when its body chose
	 * to; false for no mind to ask or one asleep. */
	think( villager: EntityId ): boolean {

		const v = this.sim.villager( villager );
		if ( ! v || ! this.sim.agent?.think || ! isAware( v ) ) return false;
		this.sim.callMind( v, 'think' );
		this.sim.wakeMinds();
		return true;

	}

	/** To a point of the ground (world metres): null when it sets off, else why not. */
	walkTo( villager: EntityId, x: number, z: number ): string | null {

		return this.sim.walkTo( villager, { x, z } );

	}

	/** At a point of the ground (world metres): null when it stands there, else why not. */
	placeBlueprint( kind: string, x: number, z: number ): string | null {

		const refusal = this.session.place( kind, x, z );
		if ( refusal === null ) gameEvent( 'game order' );
		return refusal;

	}

	/** Null when marked, else why not. The mark stands over the resource in the interface, which is
	 * DOM: the scene drawn does not change, so it is no scene event. */
	mark( place: string, action?: string ): string | null {

		return this.session.mark( place, action );

	}

	/** Every way, when none is named; null when cleared, else why not. */
	unmark( place: string, action?: string ): string | null {

		return this.session.unmark( place, action );

	}

	/** Between ticks too. */
	weatherNow(): WeatherNow {

		const { weather, clock } = this.sim.state.systems;
		return weatherAt( weather, clock.tick + this.sim.alpha );

	}

	/** Over the next `hours` game hours; the front under way first, its start negative. */
	forecast( hours: number ): ForecastTurn[] {

		const { weather, clock } = this.sim.state.systems;
		return forecastTurns( weather, clock.tick, hours );

	}

	/** °C. */
	air(): number {

		return airAt( this.sim, { x: 0, z: 0 } );

	}

	airForecast( hours: number, every = 1 ): { at: number; air: number }[] {

		return airForecast( this.sim, hours, every );

	}

	/** Today's or one the forecast reaches; days counted from 0. */
	dayAir( day: number ): ReturnType<typeof dayAir> {

		return dayAir( this.sim, day );

	}
	dayCurve( day: number, every = 0.5 ): ReturnType<typeof dayCurve> {

		return dayCurve( this.sim, day, every );

	}


	stock(): Items {

		return islandStock( this.sim.state );

	}

	/** Null when held to be said, else why not. */
	speak( words: string, to: EntityId[] | 'all' ): string | null {

		return this.session.speak( words, to );

	}

	/** The speak bar says the player is writing words, or stopped. */
	typing( on: boolean ): void {

		this.session.typing( on );

	}

	listen( listener: ( event: SimEvent ) => void ): () => void {

		return this.session.listen( listener );

	}

	/** Tool calls for an islander, `[ { tool, args } ]`, through the entrance an agent's answer
	 * takes (the console's): each call's result. */
	act( id: EntityId, calls: unknown ): ToolResult[] {

		return this.session.act( id, calls );

	}

	/** An islander says words to everyone beside it (the debug panel's and the console's). Null
	 * when said, else why not. */
	say( id: EntityId, words: string ): string | null {

		const [ result ] = this.session.act( id, [ { tool: 'speak', args: { to: 'all', words } } ] );
		return result.ok ? null : result.reason;

	}

	/** By hand (the debug panel's: to see the interface's ramps and alerts). */
	setNeed( id: EntityId, need: string, value: number ): void {

		this.sim.setNeed( id, need, value );

	}

	/** Its feet as drawn (world metres), into `out`; false while not drawn. */
	anchor( id: EntityId, out: THREE.Vector3 ): boolean {

		return this.view?.anchor( id, out ) ?? false;

	}

	/** The top of its head as drawn, wherever its pose puts it, into `out`; false while not
	 * drawn. */
	crown( id: EntityId, out: THREE.Vector3 ): boolean {

		return this.view?.crown( id, out ) ?? false;

	}

	/** As drawn (m, feet to crown). */
	figureHeight( id: EntityId ): number {

		return this.view?.figureHeight( id ) ?? FIGURE_HEIGHT;

	}

	/** Whether every islander shows on screen and the interface's fonts are in: the app keeps its
	 * loading screen until then. */
	ready(): boolean {

		return ( this.view?.ready ?? false ) && ( this.ui?.ready ?? false );

	}

	/** An islander's or a building's root as drawn, which the highlight copies; null while nothing
	 * is drawn for it. */
	drawn( id: EntityId ): THREE.Object3D | null {

		return this.view?.drawn( id ) ?? null;

	}

	async addDebugFolder( gui: GUI ): Promise<void> {

		const { GameDebug } = await import( './GameDebug.ts' );
		this.debug = new GameDebug( this, gui, this.context.camera, this.context.canvas );

	}

}
